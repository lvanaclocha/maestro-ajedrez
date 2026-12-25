// Recorre la ayuda: la guía, el «?» de cada pantalla y las preguntas sobre la propia app. node pruebas/ayuda.cjs [ancho] [alto]
const { abre } = require('./base.cjs'), { J } = require('./partidas.cjs');
// La Inmortal, vista por Kieseritzky: tiene errores tan grandes que el motor los ve siempre.
const pgn = `[White "Anderssen, Adolf"]\n[Black "Kieseritzky, Lionel"]\n[Date "1851.06.21"]\n[Result "1-0"]\n\n${J[1]} 1-0\n`;
let mal = 0; const bien = (t, ok, extra = '') => { console.log(ok ? '  bien ' : '  MAL  ', t, ok ? '' : extra); if (!ok) mal++; };
(async () => {
  const [w = 1280, h = 860] = process.argv.slice(2).map(Number), p = await abre({ w, h }), cabe = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  await p.click('.como'); await p.waitForSelector('.guia'); bien('la portada lleva a la guía', (await p.txt('h1'))[0] === 'Cómo funciona');
  bien('sin partidas hay un ejemplo', (await p.txt('.muestra')).join().includes('Légal')); bien('la guía cabe de ancho', await cabe()); bien('explica quién encuentra los errores y qué hace la IA', /no interviene ninguna IA[\s\S]*conversa contigo/.test((await p.txt('.papeles')).join()));
  bien('las secciones, abiertas solo si hay sitio', await p.evaluate(a => [...document.querySelectorAll('.secc')].length === 6 && [...document.querySelectorAll('.secc')].every(d => d.open === a), w >= 760));
  await p.evaluate(() => document.querySelectorAll('.guia details').forEach(d => { d.open = true; })); bien('y con todo abierto también cabe', await cabe());
  bien('los enlaces llevan a pantallas que existen', await p.evaluate(() => [...document.querySelectorAll('.secc a')].map(a => a.hash).join() === [...document.querySelectorAll('.barra-nav a')].map(a => a.hash).join()));
  await p.click('.empieza button'); await p.waitForSelector('dialog[open] #usuario'); bien('se puede importar desde la guía', true);
  await p.click('dialog[open] [data-v=pgn]'); await p.click('dialog[open] details summary'); await p.fill('#pegar', pgn); await p.click('text=Analizar lo pegado'); await p.click('text=Kieseritzky, Lionel');
  await p.waitForFunction(() => location.hash === '#partidas'); await p.waitForSelector('.partida .res b', { timeout: 40000 }); await p.waitForFunction(() => document.querySelector('.avance')?.hidden !== false, null, { timeout: 45000 });
  for (const [k, t] of [['partidas', 'Partidas'], ['patrones', 'Patrones'], ['entrenar', 'Entrenar'], ['jugar', 'Jugar'], ['analizar', 'Analizar']]) { await p.va('#' + k); await p.click('.interr:visible, .ayu:visible'); await p.waitForSelector('dialog[open]'); const x = (await p.txt('dialog[open] h2'))[0]; bien(`el «?» de ${t} explica ${t}`, x === `Ayuda: ${t}` && await p.evaluate(k => location.hash === '#' + k, k), x); await p.keyboard.press('Escape'); await p.waitForSelector('dialog[open]', { state: 'detached' }); }
  await p.va('#entrenar-repaso'); const antes = (await p.txt('.rev2')).join(); await p.click('.interr'); await p.waitForSelector('dialog[open]'); await p.keyboard.press('Escape'); bien('pedir ayuda no corta el ejercicio', antes.length > 20 && (await p.txt('.rev2')).join() === antes);
  await p.click('.interr'); await p.click('text=Ver la guía completa'); await p.waitForSelector('.guia'); bien('de la ventana a la guía', await p.evaluate(() => !document.querySelector('dialog[open]')));
  bien('con partidas, el ejemplo es tuyo', /Anderssen/.test((await p.txt('.muestra')).join())); bien('y dice cuántas llevas', (await p.txt('.empieza')).join().includes('Ya tienes 1 partida.'));
  await p.click('.chip >> text=¿Repito este error?'); await p.waitForFunction(() => location.hash.startsWith('#analizar')); await p.waitForSelector('.msj .texto', { timeout: 20000 }); bien('una pregunta de la guía se contesta en Analizar', (await p.txt('.mio'))[0]?.includes('Repito'));
  for (const [q, r] of [['¿Cómo funciona la app?', /Patrones.*Entrenar/s], ['¿Cómo importo mis partidas?', /Lichess/]]) { const n = await p.locator('.msj .texto').count(); await p.fill('#pregunta', q); await p.click('.enviar'); await p.waitForFunction(n => document.querySelectorAll('.msj .texto').length > n, n, { timeout: 20000 }); const t = (await p.txt('.msj .texto')).at(-1); bien(q, r.test(t), t.slice(0, 200)); }
  await p.context().browser().close(); console.log(mal ? `${mal} FALLOS` : 'Todo bien'); process.exit(mal ? 1 : 0);
})().catch(e => { console.log('FALLO', e.message.slice(0, 900)); process.exit(1); });
