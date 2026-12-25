// Vuelta del navegador después de dar permiso: un servidor mínimo en este ordenador que recibe una sola visita con el código.
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use sha2::{Digest, Sha256};
use std::{collections::HashMap, sync::Arc, time::Duration};
use tauri::{AppHandle, State};
use tauri_plugin_opener::OpenerExt;
use tokio::{io::{AsyncReadExt, AsyncWriteExt}, net::TcpListener, sync::Notify};

#[derive(Default)]
pub struct Espera(pub Arc<Notify>);
pub fn azar() -> String { let mut b = [0u8; 32]; getrandom::fill(&mut b).expect("sin números al azar"); URL_SAFE_NO_PAD.encode(b) }
pub fn reto(v: &str) -> String { URL_SAFE_NO_PAD.encode(Sha256::digest(v.as_bytes())) }
pub async fn escucha() -> Result<(TcpListener, u16), String> { let l = TcpListener::bind(("127.0.0.1", 0)).await.map_err(|e| e.to_string())?; let p = l.local_addr().map_err(|e| e.to_string())?.port(); Ok((l, p)) }

const PAGINA: &str = "<!DOCTYPE html><html lang=es><meta charset=utf-8><title>Maestro de Ajedrez</title><style>body{font:18px/1.5 system-ui;display:grid;place-content:center;min-height:90vh;text-align:center;background:#0f2a30;color:#fff}</style>";
async fn atiende(l: &TcpListener, ruta: &str, estado: &str) -> Result<HashMap<String, String>, String> {
    loop {
        let Ok((mut s, _)) = l.accept().await else { continue }; let mut b = Vec::new(); let mut t = [0u8; 4096];
        // Solo interesa la primera línea: GET /ruta?code=… HTTP/1.1
        while !b.windows(2).any(|w| w == b"\r\n") && b.len() < 32768 { match tokio::time::timeout(Duration::from_secs(5), s.read(&mut t)).await { Ok(Ok(n)) if n > 0 => b.extend_from_slice(&t[..n]), _ => break } }
        let linea = String::from_utf8_lossy(&b); let destino = linea.lines().next().and_then(|x| x.strip_prefix("GET ")).and_then(|x| x.split(' ').next()).unwrap_or("").to_string();
        let q: HashMap<String, String> = url::Url::parse(&format!("http://127.0.0.1{destino}")).ok().filter(|u| u.path() == ruta).map(|u| u.query_pairs().into_owned().collect()).unwrap_or_default();
        // Lo que no trae nuestro propio código de ida se ignora: podría venir de otra página.
        let buena = q.get("state").is_some_and(|x| x == estado); let bien = buena && q.contains_key("code");
        let (cod, texto) = if bien { ("200 OK", "<h1>Conectado</h1><p>Ya puedes cerrar esta pestaña y volver a Maestro de Ajedrez.</p>") } else if buena { ("200 OK", "<h1>No se ha conectado</h1><p>Puedes cerrar esta pestaña.</p>") } else { ("404 Not Found", "<p>Aquí no hay nada.</p>") };
        let c = format!("{PAGINA}<div>{texto}</div></html>"); let _ = s.write_all(format!("HTTP/1.1 {cod}\r\ncontent-type: text/html; charset=utf-8\r\ncontent-length: {}\r\ncache-control: no-store\r\nreferrer-policy: no-referrer\r\nconnection: close\r\n\r\n{c}", c.len()).as_bytes()).await; let _ = s.shutdown().await;
        if buena { return Ok(q); }
    }
}
pub async fn espera(l: TcpListener, ruta: &str, estado: &str, corta: Arc<Notify>) -> Result<HashMap<String, String>, String> {
    tokio::select! { r = atiende(&l, ruta, estado) => r, _ = corta.notified() => Err("cancelado".into()), _ = tokio::time::sleep(Duration::from_secs(600)) => Err("cancelado".into()) }
}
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
    abre(&app, u.as_str())?; let mut q = espera(l, "/callback", &estado, corta).await?; Ok(Permiso { code: q.remove("code").ok_or("rechazado")?, verifica })
}
