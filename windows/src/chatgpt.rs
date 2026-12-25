// Usar el plan de ChatGPT de la persona, como permite OpenAI a los programas abiertos que corren en su ordenador:
// https://developers.openai.com/siwc/token-sharing-open-source
// Las credenciales no llegan nunca a la ventana: se guardan aquí, cifradas por Windows para este usuario, y las peticiones salen de aquí.
use crate::vuelta::{Espera, Vuelta, abre, azar, dice, escucha, espera, reto};
use futures_util::StreamExt;
use jsonwebtoken::{Algorithm, DecodingKey, Validation, decode, decode_header, jwk::Jwk};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{collections::HashMap, path::PathBuf, sync::{Arc, Mutex}, time::{Duration, SystemTime, UNIX_EPOCH}};
use tauri::{AppHandle, Manager, State, ipc::Channel};
use tokio::sync::Notify;

const EMISOR: &str = "https://auth.openai.com"; const API: &str = "https://api.openai.com/v1"; const PERMISO: &str = "chatgpt.tokens.use.direct";
fn emisor() -> String { crate::prueba("MAESTRO_OPENAI").unwrap_or_else(|| EMISOR.into()) }
fn api() -> String { crate::prueba("MAESTRO_OPENAI").map(|x| x + "/v1").unwrap_or_else(|| API.into()) }

#[derive(Serialize, Deserialize, Clone, Default)]
struct Cuenta { correo: String, sub: String, client_id: String, id_token: String, access_token: String, refresh_token: String, caduca: u64, permisos: String }
#[derive(Default)]
pub struct Plan { renueva: tokio::sync::Mutex<()>, cortes: Mutex<HashMap<u32, Arc<Notify>>> }
#[derive(Serialize)]
pub struct Estado { correo: String, activo: bool }
impl Cuenta { fn con_plan(&self) -> bool { self.permisos.split(' ').any(|p| p == PERMISO) } }
impl From<&Cuenta> for Estado { fn from(c: &Cuenta) -> Self { Estado { correo: c.correo.clone(), activo: !c.access_token.is_empty() && c.con_plan() } } }

fn ahora() -> u64 { SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs()) }
fn sitio(app: &AppHandle, f: &str) -> Result<PathBuf, String> { let d = app.path().app_local_data_dir().map_err(|e| e.to_string())?; std::fs::create_dir_all(&d).map_err(|e| e.to_string())?; Ok(d.join(f)) }
fn guarda(app: &AppHandle, c: &Cuenta) -> Result<(), String> { let f = sitio(app, "chatgpt.dat")?; let t = f.with_extension("tmp"); std::fs::write(&t, cifra(&serde_json::to_vec(c).unwrap(), true)?).and_then(|_| std::fs::rename(&t, &f)).map_err(|e| e.to_string()) }
fn lee(app: &AppHandle) -> Option<Cuenta> { serde_json::from_slice(&cifra(&std::fs::read(sitio(app, "chatgpt.dat").ok()?).ok()?, false).ok()?).ok() }
#[cfg(windows)]
fn cifra(d: &[u8], cierra: bool) -> Result<Vec<u8>, String> {
    use windows_sys::Win32::{Foundation::LocalFree, Security::Cryptography::{CRYPT_INTEGER_BLOB, CRYPTPROTECT_UI_FORBIDDEN, CryptProtectData, CryptUnprotectData}};
    let e = CRYPT_INTEGER_BLOB { cbData: d.len() as u32, pbData: d.as_ptr() as *mut u8 }; let mut s = CRYPT_INTEGER_BLOB { cbData: 0, pbData: std::ptr::null_mut() };
    // SAFETY: `e` apunta a `d`, que vive toda la llamada; Windows reserva `s`, que se copia y se libera una sola vez.
    unsafe {
        let ok = if cierra { CryptProtectData(&e, std::ptr::null(), std::ptr::null(), std::ptr::null(), std::ptr::null(), CRYPTPROTECT_UI_FORBIDDEN, &mut s) } else { CryptUnprotectData(&e, std::ptr::null_mut(), std::ptr::null(), std::ptr::null(), std::ptr::null(), CRYPTPROTECT_UI_FORBIDDEN, &mut s) };
        if ok == 0 { return Err("Windows no ha podido cifrar los datos".into()); } let v = std::slice::from_raw_parts(s.pbData, s.cbData as usize).to_vec(); LocalFree(s.pbData as _); Ok(v)
    }
}
#[cfg(not(windows))]
fn cifra(d: &[u8], _: bool) -> Result<Vec<u8>, String> { Ok(d.to_vec()) } // solo para desarrollar fuera de Windows
// Identificador de este ordenador para OpenAI: al azar, no dice nada de la persona, y es siempre el mismo.
fn equipo(app: &AppHandle) -> Result<String, String> {
    let f = sitio(app, "equipo.txt")?; if let Ok(t) = std::fs::read_to_string(&f) && t.starts_with("urn:uuid:") { return Ok(t); }
    let mut b = [0u8; 16]; getrandom::fill(&mut b).map_err(|e| e.to_string())?; b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80; let h: String = b.iter().map(|x| format!("{x:02x}")).collect();
    let t = format!("urn:uuid:{}-{}-{}-{}-{}", &h[..8], &h[8..12], &h[12..16], &h[16..20], &h[20..]); std::fs::write(&f, &t).map_err(|e| e.to_string())?; Ok(t)
}
fn red() -> reqwest::Client { reqwest::Client::builder().connect_timeout(Duration::from_secs(20)).user_agent("maestro-ajedrez").build().unwrap() }

// Sin permiso para usar el plan pueden faltar fichas: nada se da por seguro.
#[derive(Deserialize)]
struct Fichas { access_token: Option<String>, refresh_token: Option<String>, id_token: Option<String>, expires_in: Option<u64>, scope: Option<String> }
#[derive(Deserialize)]
struct Dicho { sub: String, email: Option<String>, nonce: Option<String> }
async fn canjea(q: &[(&str, &str)]) -> Result<Fichas, String> {
    let r = red().post(format!("{}/api/accounts/oauth/token", emisor())).form(q).timeout(Duration::from_secs(30)).send().await.map_err(|_| "red".to_string())?;
    if r.status().is_success() { return r.json().await.map_err(|_| "respuesta".into()); }
    let s = r.status(); let v: Value = r.json().await.unwrap_or_default(); if s.is_server_error() { return Err("red".into()); }
    let c = v["error"].as_str().or(v["error"]["code"].as_str()).unwrap_or("rechazado"); Err(match v["error_description"].as_str().or(v["error"]["message"].as_str()) { Some(d) => format!("{c}: {}", d.chars().take(160).collect::<String>()), None => c.to_string() })
}
// Comprueba que el documento de identidad lo firma OpenAI, es para esta app y responde a esta petición.
async fn comprueba(id: &str, client: &str, nonce: &str) -> Result<Dicho, String> {
    let conf: Value = red().get(format!("{}/.well-known/openid-configuration", emisor())).timeout(Duration::from_secs(30)).send().await.map_err(|_| "red")?.json().await.map_err(|_| "respuesta")?;
    let llaves: Value = red().get(conf["jwks_uri"].as_str().ok_or("respuesta")?).timeout(Duration::from_secs(30)).send().await.map_err(|_| "red")?.json().await.map_err(|_| "respuesta")?;
    let cab = decode_header(id).map_err(|_| "identidad: cabecera")?; if matches!(cab.alg, Algorithm::HS256 | Algorithm::HS384 | Algorithm::HS512) { return Err("identidad: firma".into()); }
    // Solo se lee la llave que hace falta: entre las demás puede haber alguna de un tipo que aún no se conoce.
    let k: Jwk = llaves["keys"].as_array().into_iter().flatten().find(|k| k["kid"].is_string() && k["kid"].as_str() == cab.kid.as_deref()).and_then(|k| serde_json::from_value(k.clone()).ok()).ok_or("identidad: llave")?; let mut v = Validation::new(cab.alg); v.set_audience(&[client]); v.set_issuer(&[conf["issuer"].as_str().ok_or("respuesta")?]); v.leeway = 120;
    let d = decode::<Dicho>(id, &DecodingKey::from_jwk(&k).map_err(|_| "identidad: llave")?, &v).map_err(|e| format!("identidad: {:?}", e.kind()))?.claims; if d.nonce.as_deref() != Some(nonce) { return Err("identidad: nonce".into()); } Ok(d)
}

#[tauri::command]
pub async fn chatgpt_estado(app: AppHandle, plan: State<'_, Plan>) -> Result<Option<Estado>, String> { let _turno = plan.renueva.lock().await; Ok(lee(&app).as_ref().map(Estado::from).filter(|e| e.activo)) }
#[tauri::command]
pub async fn chatgpt_entra(app: AppHandle, e: State<'_, Espera>, nueva: bool) -> Result<Estado, String> {
    e.0.notify_waiters(); let corta = e.0.clone(); let mut vieja = lee(&app).filter(|c| !nueva && !c.client_id.is_empty()); let alta = vieja.is_none(); let host = equipo(&app)?;
    let (l, puerto) = escucha().await?; let vuelta = format!("http://127.0.0.1:{puerto}/auth/callback"); let mut navegador: Option<Vuelta> = None;
    loop {
        let (verifica, estado, nonce) = (azar(), azar(), azar()); let cc = reto(&verifica);
        let mut q: Vec<(&str, &str)> = vec![("response_type", "code"), ("redirect_uri", &vuelta), ("scope", "openid profile email offline_access resource.invoke chatgpt.tokens.use.direct"), ("resource", API), ("state", &estado), ("nonce", &nonce), ("code_challenge_method", "S256"), ("code_challenge", &cc), ("ext_agent_host_id", &host)];
        match &vieja { Some(c) => { q.push(("client_id", &c.client_id)); if !c.id_token.is_empty() { q.push(("id_token_hint", &c.id_token)); } } None => q.extend([("client_id", "dynamic_agent_client"), ("agent_name_hint", "Maestro de Ajedrez")]) }
        // OpenAI solo pregunta la primera vez. Si entonces no se permitió usar el plan, hay que pedirle que lo pregunte de nuevo.
        if vieja.as_ref().is_some_and(|c| !c.sub.is_empty() && !c.con_plan()) { q.push(("prompt", "consent")); }
        let ida = url::Url::parse_with_params(&format!("{}/api/accounts/authorize", emisor()), &q).unwrap(); let segunda = navegador.is_some();
        match navegador.take() { Some(n) => { dice(&app, "otra"); n.sigue(ida.as_str()).await } None => abre(&app, ida.as_str())? }
        let v = espera(&l, "/auth/callback", &estado, &corta).await?; dice(&app, "fin");
        match entra(&app, &v.q, &vieja, &verifica, &nonce, &vuelta).await {
            // Al darse de alta, OpenAI puede rechazar el primer código. Lo que pide entonces es volver a entrar una vez con la ficha de cliente que acaba de dar: https://developers.openai.com/siwc/token-sharing-open-source/sign-in
            // Si el problema es el plan de la cuenta, en esa segunda vuelta lo explica su propia página.
            Err(e) if e.starts_with("invalid_grant") && alta && !segunda => { vieja = lee(&app); navegador = Some(v); }
            r => { v.acaba(r.is_ok()).await; crate::muestra(&app); let sin_plan = vieja.as_ref().is_some_and(|c| c.sub.is_empty()); return r.map_err(|e| if sin_plan && e == "rechazado" { "cuenta".into() } else { e }); }
        }
    }
}
// Cambia el código de la vuelta por las fichas, comprueba de quién son y las guarda.
async fn entra(app: &AppHandle, v: &HashMap<String, String>, vieja: &Option<Cuenta>, verifica: &str, nonce: &str, vuelta: &str) -> Result<Estado, String> {
    let code = v.get("code").ok_or_else(|| match v.get("error").map(String::as_str) { None | Some("access_denied") => "rechazado".to_string(), Some(x) => format!("OpenAI: {x}") })?;
    let client = match (vieja, v.get("client_id")) { (Some(c), Some(n)) if &c.client_id != n => return Err("otra cuenta".into()), (Some(c), _) => c.client_id.clone(), (None, Some(n)) if n != "dynamic_agent_client" => n.clone(), _ => return Err("registro incompleto".into()) };
    // La ficha de cliente se guarda ya: si algo falla después, el siguiente intento la reutiliza en vez de darse de alta otra vez.
    if vieja.is_none() { guarda(app, &Cuenta { client_id: client.clone(), ..Default::default() })?; }
    let f = canjea(&[("grant_type", "authorization_code"), ("client_id", &client), ("code", code), ("code_verifier", verifica), ("redirect_uri", vuelta), ("resource", API)]).await?;
    let id_token = f.id_token.ok_or("identidad: falta")?; let d = comprueba(&id_token, &client, nonce).await?; if vieja.as_ref().is_some_and(|c| !c.sub.is_empty() && c.sub != d.sub) { return Err("otra cuenta".into()); }
    let permisos = f.scope.or_else(|| v.get("scope").cloned()).unwrap_or_default();
    let c = Cuenta { correo: d.email.unwrap_or_default(), sub: d.sub, client_id: client, id_token, access_token: f.access_token.unwrap_or_default(), refresh_token: f.refresh_token.unwrap_or_default(), caduca: ahora() + f.expires_in.unwrap_or(0), permisos }; guarda(app, &c)?;
    let e = Estado::from(&c); if e.activo { Ok(e) } else { Err("sin permiso".into()) }
}
// Devuelve una ficha de acceso en vigor. Las renovaciones van de una en una, porque cada una cambia la siguiente.
async fn ficha(app: &AppHandle, plan: &Plan, fuerza: Option<&str>) -> Result<String, String> {
    let _turno = plan.renueva.lock().await; let mut c = lee(app).filter(|c| !c.access_token.is_empty()).ok_or("sesion")?;
    if fuerza.is_none_or(|v| v != c.access_token) && ahora() + 120 < c.caduca { return Ok(c.access_token); }
    if c.refresh_token.is_empty() { return Err("sesion".into()); }
    match canjea(&[("grant_type", "refresh_token"), ("client_id", &c.client_id), ("refresh_token", &c.refresh_token), ("resource", API)]).await {
        Ok(f) => { c.access_token = f.access_token.ok_or("sesion")?; c.caduca = ahora() + f.expires_in.unwrap_or(0); c.refresh_token = f.refresh_token.unwrap_or(c.refresh_token); c.id_token = f.id_token.unwrap_or(c.id_token); c.permisos = f.scope.unwrap_or(c.permisos); guarda(app, &c)?; Ok(c.access_token) }
        Err(e) if e == "red" || e == "respuesta" => Err("red".into()),
        Err(_) => { c.access_token.clear(); c.refresh_token.clear(); guarda(app, &c)?; Err("sesion".into()) }
    }
}
#[tauri::command]
pub async fn chatgpt_sale(app: AppHandle, plan: State<'_, Plan>) -> Result<bool, String> {
    let _turno = plan.renueva.lock().await; let Some(mut c) = lee(&app) else { return Ok(true) }; let mut avisado = c.refresh_token.is_empty();
    if !avisado { let conf: Value = async { red().get(format!("{}/.well-known/openid-configuration", emisor())).send().await.ok()?.json().await.ok() }.await.unwrap_or_default();
        if let Some(u) = conf["revocation_endpoint"].as_str() { avisado = red().post(u).form(&[("token", c.refresh_token.as_str()), ("token_type_hint", "refresh_token"), ("client_id", &c.client_id)]).send().await.is_ok_and(|r| r.status().is_success()); } }
    c.access_token.clear(); c.refresh_token.clear(); c.id_token.clear(); guarda(&app, &c)?; Ok(avisado)
}
#[tauri::command]
pub async fn chatgpt_modelos(app: AppHandle, plan: State<'_, Plan>) -> Result<Vec<(String, String)>, String> {
    let t = ficha(&app, &plan, None).await?; let r = red().get(format!("{}/models", api())).bearer_auth(t).timeout(Duration::from_secs(30)).send().await.map_err(|_| "red")?;
    match r.status().as_u16() { 200..=299 => {} 401 => return Err("sesion".into()), 403 => return Err("cuenta".into()), _ => return Err("respuesta".into()) } let v: Value = r.json().await.map_err(|_| "respuesta")?;
    Ok(v["models"].as_array().into_iter().flatten().filter(|m| m["visibility"] == "list").filter_map(|m| { let s = m["slug"].as_str()?; Some((s.to_string(), m["display_name"].as_str().unwrap_or(s).to_string())) }).collect())
}
// Pregunta y entrega la respuesta según llega. Si OpenAI la rechaza, devuelve el código y el motivo.
#[tauri::command]
pub async fn chatgpt_pide(app: AppHandle, plan: State<'_, Plan>, id: u32, cuerpo: Value, canal: Channel<String>) -> Result<Value, String> {
    let corta = Arc::new(Notify::new()); plan.cortes.lock().unwrap().insert(id, corta.clone());
    let va = async {
        let mut t = ficha(&app, &plan, None).await?;
        for vez in 0..2 {
            let r = red().post(format!("{}/responses", api())).bearer_auth(&t).json(&cuerpo).send().await.map_err(|_| "red".to_string())?; let s = r.status().as_u16();
            if s == 401 && vez == 0 { t = ficha(&app, &plan, Some(&t)).await?; continue; }
            if !r.status().is_success() { let x = r.text().await.unwrap_or_default(); return Ok(json!({ "estado": s, "cuerpo": serde_json::from_str::<Value>(&x).unwrap_or(Value::String(x.chars().take(400).collect())) })); }
            // Los trozos pueden cortar una letra por la mitad: se guarda el resto para el siguiente.
            let mut st = r.bytes_stream(); let mut b: Vec<u8> = Vec::new(); let mut trozos = 0; while let Some(x) = st.next().await { b.extend_from_slice(&x.map_err(|_| "red".to_string())?); let n = match std::str::from_utf8(&b) { Ok(_) => b.len(), Err(e) => e.valid_up_to() }; if n > 0 { let resto = b.split_off(n); trozos += 1; let _ = canal.send(String::from_utf8(std::mem::replace(&mut b, resto)).unwrap()); } }
            return Ok(json!({ "estado": s, "trozos": trozos }));
        }
        Err("sesion".to_string())
    };
    let r = tokio::select! { r = va => r, _ = corta.notified() => Err("cancelado".into()) }; plan.cortes.lock().unwrap().remove(&id); r
}
#[tauri::command]
pub async fn chatgpt_corta(plan: State<'_, Plan>, id: u32) -> Result<(), String> { if let Some(c) = plan.cortes.lock().unwrap().get(&id) { c.notify_one(); } Ok(()) }
