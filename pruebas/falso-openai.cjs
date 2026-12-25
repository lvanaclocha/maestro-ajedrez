// Un OpenAI de mentira en este ordenador: entrar, renovar, modelos y respuestas, con las comprobaciones que hace el de verdad.
const http = require('http'), net = require('net'), C = require('crypto');
const { publicKey, privateKey } = C.generateKeyPairSync('rsa', { modulusLength: 2048 }), b64 = x => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
exports.arranca = async () => {
  const s = http.createServer(), O = { pedidos: [], canjes: [], falla: null, vale: null, v: 0, rechaza: 0, permisos: 'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct', n: 0 }; s.listen(0, '127.0.0.1'); await new Promise(o => s.once('listening', o)); const yo = O.url = `http://127.0.0.1:${s.address().port}`, idas = new Map();
  const identidad = (aud, nonce) => { const t = Math.floor(Date.now() / 1000), c = `${b64({ alg: 'RS256', kid: 'k1', typ: 'JWT' })}.${b64({ iss: yo, aud, sub: 'user-1', email: 'maria@example.com', nonce: O.nonceMalo ? 'otro' : nonce, iat: t, exp: t + 3600 })}`; return `${c}.${C.sign('sha256', Buffer.from(c), privateKey).toString('base64url')}`; };
  s.on('request', async (q, r) => {
    let t = ''; for await (const x of q) t += x; const u = new URL(q.url, yo), j = (o, e = 200) => { r.writeHead(e, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); };
    if (u.pathname === '/.well-known/openid-configuration') return j({ issuer: yo, jwks_uri: yo + '/llaves', revocation_endpoint: yo + '/revoca' });
    if (u.pathname === '/llaves') return j({ keys: [{ kty: 'AKP', kid: 'k0', alg: 'ML-DSA-65', use: 'sig', pub: 'x' }, { ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' }] });
    if (u.pathname === '/revoca') { O.revocada = Object.fromEntries(new URLSearchParams(t)); r.writeHead(200); return r.end(); }
    if (u.pathname === '/api/accounts/oauth/token') { const f = Object.fromEntries(new URLSearchParams(t)); O.canjes.push(f);
      if (f.grant_type === 'refresh_token') { if (f.refresh_token !== O.renueva || O.caducada) return j({ error: 'invalid_grant' }, 400); }
      else { const i = idas.get(f.code); idas.delete(f.code); if (O.rechaza > 0 && O.rechaza--) return j({ error: 'invalid_grant' }, 400); if (!i || C.createHash('sha256').update(f.code_verifier).digest('base64url') !== i.code_challenge || f.redirect_uri !== i.redirect_uri || f.client_id !== 'oaiapp_1' || f.resource !== 'https://api.openai.com/v1') return j({ error: 'invalid_grant' }, 400); O.id = identidad('oaiapp_1', i.nonce); }
      O.vale = 'vale-' + ++O.n; O.renueva = 'renueva-' + O.n; return j({ access_token: O.vale, refresh_token: O.renueva, id_token: O.id, expires_in: O.dura ?? 3600, scope: O.permisos, earliest_refresh_at: 1, ...(!O.permisos.includes('offline') && { refresh_token: null }) }); }
    if (q.headers.authorization !== `Bearer ${O.vale}`) return j({ error: { code: 'subscription_sharing_invalid_user', message: 'no' } }, 401);
    if (u.pathname === '/v1/models') return j({ models: [{ slug: 'gpt-6.2-sol', display_name: 'GPT-6.2 Sol', visibility: 'list' }, { slug: 'gpt-6-luna', display_name: 'GPT-6 Luna', visibility: 'list' }, { slug: 'oculto', display_name: 'Oculto', visibility: 'hide' }] });
    if (u.pathname === '/v1/responses') { const c = JSON.parse(t); O.pedidos.push(c); if (O.falla) return j(...O.falla); r.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8' }); const di = e => r.write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`);
      if (!c.input.some(x => x.type === 'function_call_output')) { di({ type: 'response.output_item.done', item: { type: 'reasoning', id: 'r1', encrypted_content: 'zzz' } }); di({ type: 'response.output_item.done', item: { type: 'function_call', id: 'f1', call_id: 'c1', namespace: 'maestro', name: 'buscar_errores', arguments: '{"ultimas":5}' } }); di({ type: 'response.completed', response: {} }); return r.end(); }
      for (const delta of 'Mira **1.e4 e5 2.Cf3**: ahí está la señal. Lo práctico: ¿qué deja de defender tu rival?'.match(/.{1,9}/gs)) { di({ type: 'response.output_text.delta', delta }); if (O.lento) await new Promise(o => setTimeout(o, O.lento)); }
      // Una eñe partida en dos envíos no tiene que romperse.
      const b = Buffer.from(`data: ${JSON.stringify({ type: 'response.output_text.delta', delta: ' Mañana, otra.' })}\n\n`), k = b.indexOf(0xc3) + 1; r.write(b.subarray(0, k)); await new Promise(o => setTimeout(o, 60)); r.write(b.subarray(k)); di({ type: 'response.completed', response: {} }); return r.end(); }
    j({ error: 'ruta' }, 404);
  });
  // Lo que haría la persona en su navegador: abrir la dirección, aceptar (o no) y volver al programa.
  O.acepta = async (dir, no) => { const i = Object.fromEntries(new URL(dir).searchParams), code = 'codigo-' + ++O.v; idas.set(code, i); O.ida = i; const v = new URL(i.redirect_uri), mudo = net.connect(+v.port, '127.0.0.1').on('error', () => {}), t0 = Date.now(), mal = await fetch(`${v}?code=robado&state=otro`).then(r => r.status); // `mudo` es la conexión de más que abren los navegadores y no usan
    v.search = new URLSearchParams(no ? { error: 'access_denied', state: i.state } : { code, state: i.state, client_id: 'oaiapp_1' }); const r = await fetch(v, { redirect: 'manual', headers: { cookie: 'x='.padEnd(12000, 'y') } }), texto = await r.text(); mudo.destroy(); return { mal, estado: r.status, texto, sigue: r.headers.get('location'), ms: Date.now() - t0 }; };
  O.cierra = () => s.close(); return O;
};
