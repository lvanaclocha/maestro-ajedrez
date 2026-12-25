// Vuelta del navegador después de dar permiso: un servidor mínimo en este ordenador que recibe una sola visita con el código.
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use sha2::{Digest, Sha256};
use std::{collections::HashMap, sync::Arc, time::Duration};
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_opener::OpenerExt;
use tokio::{io::{AsyncReadExt, AsyncWriteExt}, net::{TcpListener, TcpStream}, sync::{Notify, mpsc}};

#[derive(Default)]
pub struct Espera(pub Arc<Notify>);
pub fn azar() -> String { let mut b = [0u8; 32]; getrandom::fill(&mut b).expect("sin números al azar"); URL_SAFE_NO_PAD.encode(b) }
pub fn reto(v: &str) -> String { URL_SAFE_NO_PAD.encode(Sha256::digest(v.as_bytes())) }
pub async fn escucha() -> Result<(TcpListener, u16), String> { let l = TcpListener::bind(("127.0.0.1", 0)).await.map_err(|e| e.to_string())?; let p = l.local_addr().map_err(|e| e.to_string())?.port(); Ok((l, p)) }

const PAGINA: &str = "<!DOCTYPE html><html lang=es><meta charset=utf-8><title>Maestro de Ajedrez</title><style>body{font:18px/1.5 system-ui;display:grid;place-content:center;min-height:90vh;text-align:center;background:#0f2a30;color:#fff}</style>";
async fn responde(s: &mut TcpStream, cod: &str, mas: &str, texto: &str) {
    let c = if texto.is_empty() { String::new() } else { format!("{PAGINA}<div>{texto}</div></html>") };
    let _ = s.write_all(format!("HTTP/1.1 {cod}\r\n{mas}content-type: text/html; charset=utf-8\r\ncontent-length: {}\r\ncache-control: no-store\r\nreferrer-policy: no-referrer\r\nconnection: close\r\n\r\n{c}", c.len()).as_bytes()).await; let _ = s.shutdown().await;
}
// La vuelta que se esperaba. El navegador se queda aguardando hasta saber cómo ha ido, para no decir «conectado» antes de tiempo.
pub struct Vuelta { pub q: HashMap<String, String>, s: TcpStream }
impl Vuelta {
    pub async fn acaba(mut self, bien: bool) { responde(&mut self.s, "200 OK", "", if bien { "<h1>Conectado</h1><p>Ya puedes cerrar esta pestaña y volver a Maestro de Ajedrez.</p>" } else { "<h1>No se ha conectado</h1><p>Vuelve a Maestro de Ajedrez: ahí te explica por qué. Ya puedes cerrar esta pestaña.</p>" }).await; }
    pub async fn sigue(mut self, u: &str) { responde(&mut self.s, "302 Found", &format!("location: {u}\r\n"), "").await; }
}
// Lee una visita. Si no es la que se espera, contesta que ahí no hay nada.
async fn visita(mut s: TcpStream, ruta: &str, estado: &str) -> Option<Vuelta> {
    let mut b = Vec::new(); let mut t = [0u8; 4096];
    // Se leen todas las cabeceras, aunque solo interesa la primera línea (GET /ruta?code=… HTTP/1.1): si queda algo sin leer, Windows corta la conexión y el navegador enseña un error.
    while !b.windows(4).any(|w| w == b"\r\n\r\n") && b.len() < 262144 { match tokio::time::timeout(Duration::from_secs(5), s.read(&mut t)).await { Ok(Ok(n)) if n > 0 => b.extend_from_slice(&t[..n]), _ => break } }
    let linea = String::from_utf8_lossy(&b); let destino = linea.lines().next().and_then(|x| x.strip_prefix("GET ")).and_then(|x| x.split(' ').next()).unwrap_or("").to_string();
    let q: HashMap<String, String> = url::Url::parse(&format!("http://127.0.0.1{destino}")).ok().filter(|u| u.path() == ruta).map(|u| u.query_pairs().into_owned().collect()).unwrap_or_default();
    // Lo que no trae nuestro propio código de ida se ignora: podría venir de otra página.
    if q.get("state").is_some_and(|x| x == estado) { return Some(Vuelta { q, s }); } responde(&mut s, "404 Not Found", "", "<p>Aquí no hay nada.</p>").await; None
}
// Los navegadores abren a veces una conexión de más y no la usan: cada visita se atiende aparte para que ninguna haga esperar a la buena.
async fn atiende(l: &TcpListener, ruta: &str, estado: &str) -> Result<Vuelta, String> {
    let (tx, mut rx) = mpsc::channel(1);
    loop {
        tokio::select! {
            r = l.accept() => if let Ok((s, _)) = r { let (tx, ruta, estado) = (tx.clone(), ruta.to_string(), estado.to_string()); tokio::spawn(async move { if let Some(v) = visita(s, &ruta, &estado).await { let _ = tx.send(v).await; } }); },
            Some(v) = rx.recv() => return Ok(v),
        }
    }
}
pub async fn espera(l: &TcpListener, ruta: &str, estado: &str, corta: &Notify) -> Result<Vuelta, String> {
    tokio::select! { r = atiende(l, ruta, estado) => r, _ = corta.notified() => Err("cancelado".into()), _ = tokio::time::sleep(Duration::from_secs(600)) => Err("tiempo".into()) }
}
// Lo que va diciendo la ventanita mientras: «fin» al terminar de conectar, «otra» si hay que confirmar otra vez en el navegador.
pub fn dice(app: &AppHandle, que: &str) { let _ = app.emit("vuelta", que); }
pub fn abre(app: &AppHandle, u: &str) -> Result<(), String> {
    if let Some(f) = crate::prueba("MAESTRO_NAVEGADOR") { return std::fs::write(f, u).map_err(|e| e.to_string()); } // en las pruebas, la dirección se deja en un fichero
    app.opener().open_url(u, None::<&str>).map_err(|e| e.to_string())
}
#[tauri::command]
pub async fn conexion_cancela(e: State<'_, Espera>) -> Result<(), String> { e.0.notify_waiters(); Ok(()) }
#[derive(serde::Serialize)]
pub struct Permiso { code: String, verifica: String }
// OpenRouter: abre su página y devuelve el código que la app cambia por la clave.
#[tauri::command]
pub async fn openrouter_entra(app: AppHandle, e: State<'_, Espera>) -> Result<Permiso, String> {
    e.0.notify_waiters(); let corta = e.0.clone(); let (l, puerto) = escucha().await?; let (verifica, estado) = (azar(), azar());
    let u = url::Url::parse_with_params("https://openrouter.ai/auth", [("callback_url", format!("http://localhost:{puerto}/callback").as_str()), ("code_challenge", &reto(&verifica)), ("code_challenge_method", "S256"), ("state", &estado)]).unwrap();
    abre(&app, u.as_str())?; let mut v = espera(&l, "/callback", &estado, &corta).await?; let code = v.q.remove("code"); v.acaba(code.is_some()).await; crate::muestra(&app); Ok(Permiso { code: code.ok_or("rechazado")?, verifica })
}
