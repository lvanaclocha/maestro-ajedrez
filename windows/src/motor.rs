// Stockfish nativo. Cada motor es un proceso; la app le habla en UCI y recibe, por cada búsqueda, las últimas variantes y la mejor jugada en un solo mensaje.
use std::{collections::{BTreeMap, HashMap}, io::{BufRead, BufReader, Write}, path::PathBuf, process::{Child, ChildStdin, Command, Stdio}, sync::{Mutex, atomic::{AtomicU32, Ordering}, mpsc}, time::Duration};
use tauri::{AppHandle, Manager, State, ipc::Channel, path::BaseDirectory};

#[derive(Default)]
pub struct Motores { vivos: Mutex<HashMap<u32, (Child, ChildStdin)>>, sigue: AtomicU32 }

fn ruta(app: &AppHandle) -> Option<PathBuf> {
    let r = app.path().resolve(if cfg!(windows) { "motor/stockfish.exe" } else { "motor/stockfish" }, BaseDirectory::Resource).ok()?;
    r.exists().then_some(r)
}
// Sin ventana de consola y, si es para analizar partidas enteras, con menos prioridad: así el ordenador sigue ágil. La normal también se pide, porque si no se hereda la de quien abrió el programa.
fn lanza(app: &AppHandle, fondo: bool) -> Result<Child, String> {
    let r = ruta(app).ok_or("no hay motor")?;
    // Windows no admite el prefijo \\?\ como carpeta de trabajo de un proceso.
    let limpia = PathBuf::from(r.to_string_lossy().trim_start_matches(r"\\?\").to_string());
    let mut c = Command::new(&limpia);
    c.stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null());
    #[cfg(windows)] { use std::os::windows::process::CommandExt; c.creation_flags(0x0800_0000 | if fondo { 0x0000_4000 } else { 0x0000_0020 }); }
    #[cfg(not(windows))] let _ = fondo;
    c.spawn().map_err(|e| e.to_string())
}
fn numero(l: &str, k: &str) -> Option<u32> { let mut p = l.split(' '); p.find(|x| *x == k)?; p.next()?.parse().ok() }

#[derive(serde::Serialize)]
pub struct Info { nombre: String, nucleos: usize }
// Comprueba que el motor arranca y piensa en este procesador. Si no, la app usa el que lleva dentro. También cierra los que quedaran de antes de recargar.
#[tauri::command]
pub async fn motor_prueba(app: AppHandle) -> Result<Info, String> {
    app.state::<Motores>().vivos.lock().unwrap().drain().for_each(|(_, (mut p, _))| { let _ = p.kill(); let _ = p.wait(); });
    tauri::async_runtime::spawn_blocking(move || {
        let mut p = lanza(&app, false)?; let (tx, rx) = mpsc::channel(); let sale = p.stdout.take().unwrap(); let mut entra = p.stdin.take().unwrap();
        std::thread::spawn(move || { let mut nombre = String::new(); for l in BufReader::new(sale).lines().map_while(Result::ok) { if let Some(n) = l.strip_prefix("id name ") { nombre = n.trim().into(); } if l.starts_with("bestmove") { let _ = tx.send(nombre); return; } } });
        entra.write_all(b"uci\nposition startpos\ngo nodes 5000\n").map_err(|e| e.to_string())?;
        let r = rx.recv_timeout(Duration::from_secs(20)); let _ = p.kill(); let _ = p.wait();
        r.map(|nombre| Info { nombre: nombre.split(" by ").next().unwrap_or("Stockfish").into(), nucleos: std::thread::available_parallelism().map_or(2, |n| n.get()) }).map_err(|_| "el motor no responde".into())
    }).await.map_err(|e| e.to_string())?
}
#[tauri::command]
pub async fn motor_abre(app: AppHandle, motores: State<'_, Motores>, canal: Channel<String>, fondo: bool) -> Result<u32, String> {
    let mut p = lanza(&app, fondo)?; let sale = p.stdout.take().unwrap(); let entra = p.stdin.take().unwrap(); let id = motores.sigue.fetch_add(1, Ordering::Relaxed);
    motores.vivos.lock().unwrap().insert(id, (p, entra));
    std::thread::spawn(move || {
        let mut ult: BTreeMap<u32, String> = BTreeMap::new();
        for l in BufReader::new(sale).lines().map_while(Result::ok) {
            if l.starts_with("bestmove") { let mut m: Vec<String> = std::mem::take(&mut ult).into_values().collect(); m.push(l.trim().into()); if canal.send(m.join("\n")).is_err() { break; } }
            else if l.starts_with("info ") && l.contains(" pv ") && !l.contains("bound ") { ult.insert(numero(&l, "multipv").unwrap_or(1), l.trim().into()); }
        }
        let _ = canal.send("cerrado".into());
    });
    Ok(id)
}
#[tauri::command]
pub async fn motor_envia(motores: State<'_, Motores>, id: u32, texto: String) -> Result<(), String> {
    match motores.vivos.lock().unwrap().get_mut(&id) { Some((_, e)) => e.write_all(texto.as_bytes()).and_then(|_| e.write_all(b"\n")).map_err(|e| e.to_string()), None => Err("motor cerrado".into()) }
}
#[tauri::command]
pub async fn motor_cierra(motores: State<'_, Motores>, id: u32) -> Result<(), String> {
    let p = motores.vivos.lock().unwrap().remove(&id); if let Some((mut p, _)) = p { let _ = p.kill(); let _ = p.wait(); } Ok(())
}
pub fn cierra_todos(app: &AppHandle) { app.state::<Motores>().vivos.lock().unwrap().drain().for_each(|(_, (mut p, _))| { let _ = p.kill(); }); }
