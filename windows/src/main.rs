// Maestro de Ajedrez para Windows: la misma app de la web, con Stockfish nativo y lo que un navegador no deja hacer.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod chatgpt; mod motor; mod vuelta;
use std::{path::{Path, PathBuf}, sync::{Mutex, atomic::{AtomicBool, Ordering}}};
use tauri::{AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindowBuilder, WindowEvent, ipc::{InvokeBody, Request}, menu::{Menu, MenuItem}, tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent}, webview::NewWindowResponse};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_window_state::StateFlags;

#[derive(Default)]
struct Programa { fondo: AtomicBool, pgn: Mutex<Vec<String>> }

// Ganchos de las pruebas automáticas. El programa que se publica se compila sin ellos.
pub fn prueba(k: &str) -> Option<String> { if cfg!(feature = "prueba") { std::env::var(k).ok() } else { None } }
fn muestra(app: &AppHandle) { if let Some(v) = app.get_webview_window("principal") { let _ = v.unminimize(); let _ = v.show(); let _ = v.set_focus(); } }
// Partidas de los .pgn que se abren con el programa. Muchos PGN antiguos no están en UTF-8.
fn lee_pgn(args: &[String], cwd: &Path) -> Vec<String> {
    args.iter().skip(1).map(PathBuf::from).filter(|p| p.extension().is_some_and(|e| e.eq_ignore_ascii_case("pgn"))).filter_map(|p| std::fs::read(cwd.join(p)).ok())
        .map(|b| String::from_utf8(b).unwrap_or_else(|e| e.into_bytes().iter().map(|&x| x as char).collect())).collect()
}
#[tauri::command]
fn pgn_abiertos(p: State<Programa>) -> Vec<String> { std::mem::take(&mut p.pgn.lock().unwrap()) }

// Guarda un fichero donde diga la persona. Devuelve si lo ha guardado.
#[tauri::command]
async fn guarda_fichero(app: AppHandle, request: Request<'_>) -> Result<bool, String> {
    let InvokeBody::Raw(datos) = request.body() else { return Err("sin datos".into()) }; let nombre = request.headers().get("nombre").and_then(|x| x.to_str().ok()).unwrap_or("maestro").to_string(); let ext = nombre.rsplit('.').next().unwrap_or("").to_string();
    if let Some(d) = prueba("MAESTRO_GUARDA") { return std::fs::write(PathBuf::from(d).join(&nombre), datos).map(|_| true).map_err(|e| e.to_string()); } // en las pruebas no hay quien conteste al cuadro
    let (tx, rx) = tokio::sync::oneshot::channel(); let mut d = app.dialog().file().set_file_name(&nombre).add_filter("Maestro de Ajedrez", &[ext.as_str()]); if let Some(v) = app.get_webview_window("principal") { d = d.set_parent(&v); }
    d.save_file(move |f| { let _ = tx.send(f); }); let Some(f) = rx.await.map_err(|e| e.to_string())? else { return Ok(false) };
    std::fs::write(f.into_path().map_err(|e| e.to_string())?, datos).map(|_| true).map_err(|e| e.to_string())
}
#[derive(serde::Serialize)]
struct Ajustes { fondo: bool, inicio: bool }
#[tauri::command]
fn ajustes(app: AppHandle, p: State<Programa>) -> Ajustes { Ajustes { fondo: p.fondo.load(Ordering::Relaxed), inicio: app.autolaunch().is_enabled().unwrap_or(false) } }
// Seguir en la bandeja al cerrar la ventana, y arrancar con Windows. Lo segundo no tiene sentido sin lo primero.
#[tauri::command]
fn pon_ajustes(app: AppHandle, p: State<Programa>, fondo: bool, inicio: bool) -> Result<Ajustes, String> {
    p.fondo.store(fondo, Ordering::Relaxed); if let Some(t) = app.tray_by_id("bandeja") { let _ = t.set_visible(fondo); }
    if let Ok(d) = app.path().app_local_data_dir() { let _ = std::fs::create_dir_all(&d); let _ = if fondo { std::fs::write(d.join("fondo"), "") } else { std::fs::remove_file(d.join("fondo")) }; }
    let a = app.autolaunch(); let esta = a.is_enabled().unwrap_or(false); if fondo && inicio && !esta { a.enable().map_err(|e| e.to_string())?; } else if !(fondo && inicio) && esta { a.disable().map_err(|e| e.to_string())?; }
    Ok(ajustes(app.clone(), p))
}
#[tauri::command]
fn a_la_vista(app: AppHandle) -> bool { app.get_webview_window("principal").is_some_and(|v| v.is_visible().unwrap_or(true) && v.is_focused().unwrap_or(true)) }
// Aviso de Windows. Al tocarlo se abre la app en la pantalla que toca.
#[tauri::command]
fn avisa(app: AppHandle, titulo: String, texto: String, ruta: String) -> Result<(), String> {
    #[cfg(windows)] {
        use tauri_winrt_notification::Toast; let id = app.config().identifier.clone(); let otra = app.clone();
        let hace = |id: &str| Toast::new(id).title(&titulo).text1(&texto).on_activated({ let (app, ruta) = (otra.clone(), ruta.clone()); move |_| { muestra(&app); let _ = app.emit("ir", &ruta); Ok(()) } }).show();
        hace(&id).or_else(|_| hace(Toast::POWERSHELL_APP_ID)).map_err(|e| e.to_string())
    }
    #[cfg(not(windows))] { let _ = (app, titulo, texto, ruta); Ok(()) }
}
// Descarga la versión nueva, comprueba su huella y la instala. Solo vale el instalador que publica el proyecto.
#[tauri::command]
async fn actualiza(app: AppHandle, url: String, huella: String) -> Result<(), String> {
    use sha2::Digest; let u = tauri::Url::parse(&url).map_err(|e| e.to_string())?;
    if u.scheme() != "https" || u.host_str() != Some("github.com") || !u.path().starts_with("/lvanaclocha/maestro-ajedrez/releases/download/") || !u.path().ends_with(".exe") || huella.len() != 64 { return Err("dirección no válida".into()); }
    let b = reqwest::get(u).await.and_then(|r| r.error_for_status()).map_err(|e| e.to_string())?.bytes().await.map_err(|e| e.to_string())?;
    if sha2::Sha256::digest(&b).iter().map(|x| format!("{x:02x}")).collect::<String>() != huella.to_lowercase() { return Err("la descarga no coincide con su huella".into()); }
    let f = std::env::temp_dir().join("maestro-ajedrez-instalador.exe"); std::fs::write(&f, &b).map_err(|e| e.to_string())?;
    motor::cierra_todos(&app); std::process::Command::new(f).args(["/P", "/R", "/UPDATE"]).spawn().map_err(|e| e.to_string())?; app.exit(0); Ok(())
}
// La barra de título, del color de la app (Windows 11; en Windows 10 se queda la normal).
#[cfg(windows)]
fn pinta_barra(v: &tauri::WebviewWindow) { use windows_sys::Win32::Graphics::Dwm::{DWMWA_CAPTION_COLOR, DWMWA_TEXT_COLOR, DwmSetWindowAttribute};
    if let Ok(h) = v.hwnd() { for (k, c) in [(DWMWA_CAPTION_COLOR, 0x0030_2a0f_u32), (DWMWA_TEXT_COLOR, 0x00ff_ffff)] { unsafe { DwmSetWindowAttribute(h.0 as _, k as u32, (&raw const c).cast(), 4); } } } }
#[cfg(not(windows))]
fn pinta_barra(_: &tauri::WebviewWindow) {}
fn fuera(app: &AppHandle, u: &tauri::Url) { if matches!(u.scheme(), "https" | "mailto") { let _ = vuelta::abre(app, u.as_str()); } }

fn main() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, cwd| { let l = lee_pgn(&args, Path::new(&cwd)); muestra(app); if !l.is_empty() { app.state::<Programa>().pgn.lock().unwrap().extend(l); let _ = app.emit("pgn", ()); } }))
        .plugin(tauri_plugin_dialog::init())
        // Los enlaces los abre on_new_window: el guion que trae este complemento los intercepta y necesitaría otro permiso.
        .plugin(tauri_plugin_opener::Builder::new().open_js_links_on_click(false).build())
        .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, Some(vec!["--oculto"])))
        .plugin(tauri_plugin_window_state::Builder::default().with_state_flags(StateFlags::all() & !StateFlags::VISIBLE & !StateFlags::DECORATIONS).build())
        .manage(Programa::default()).manage(motor::Motores::default()).manage(vuelta::Espera::default()).manage(chatgpt::Plan::default())
        .invoke_handler(tauri::generate_handler![pgn_abiertos, guarda_fichero, ajustes, pon_ajustes, a_la_vista, avisa, actualiza, motor::motor_prueba, motor::motor_abre, motor::motor_envia, motor::motor_cierra, vuelta::conexion_cancela, vuelta::openrouter_entra, chatgpt::chatgpt_estado, chatgpt::chatgpt_entra, chatgpt::chatgpt_sale, chatgpt::chatgpt_modelos, chatgpt::chatgpt_pide, chatgpt::chatgpt_corta])
        .setup(|app| {
            let h = app.handle().clone(); let args: Vec<String> = std::env::args().collect(); let p = app.state::<Programa>();
            p.pgn.lock().unwrap().extend(lee_pgn(&args, &std::env::current_dir().unwrap_or_default())); let fondo = app.path().app_local_data_dir().is_ok_and(|d| d.join("fondo").exists()); p.fondo.store(fondo, Ordering::Relaxed);
            let (h1, h2) = (h.clone(), h.clone());
            let v = WebviewWindowBuilder::new(app, "principal", WebviewUrl::App("index.html".into())).title("Maestro de Ajedrez").inner_size(1280.0, 860.0).min_inner_size(400.0, 480.0).prevent_overflow().center().visible(false)
                // Con la ventana en segundo plano el análisis tiene que seguir a su ritmo.
                .additional_browser_args("--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows")
                .on_navigation(move |u| { let propia = u.scheme() == "tauri" || u.host_str() == Some("tauri.localhost"); if !propia { fuera(&h1, u); } propia })
                .on_new_window(move |u, _| { fuera(&h2, &u); NewWindowResponse::Deny }).build()?;
            pinta_barra(&v); if !(fondo && args.iter().any(|a| a == "--oculto")) { v.show()?; v.set_focus()?; }
            let menu = Menu::with_items(app, &[&MenuItem::with_id(app, "abrir", "Abrir Maestro de Ajedrez", true, None::<&str>)?, &MenuItem::with_id(app, "salir", "Salir", true, None::<&str>)?])?;
            let t = TrayIconBuilder::with_id("bandeja").tooltip("Maestro de Ajedrez").icon(app.default_window_icon().cloned().ok_or("sin icono")?).menu(&menu).show_menu_on_left_click(false)
                .on_menu_event(|app, e| if e.id() == "salir" { app.exit(0) } else { muestra(app) })
                .on_tray_icon_event(|t, e| if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e { muestra(t.app_handle()) }).build(app)?;
            t.set_visible(fondo)?; Ok(())
        })
        .on_window_event(|v, e| if let WindowEvent::CloseRequested { api, .. } = e && v.state::<Programa>().fondo.load(Ordering::Relaxed) { api.prevent_close(); let _ = v.hide(); })
        .build(tauri::generate_context!()).expect("no se ha podido abrir Maestro de Ajedrez");
    app.run(|app, e| if let tauri::RunEvent::Exit = e { motor::cierra_todos(app); });
}
