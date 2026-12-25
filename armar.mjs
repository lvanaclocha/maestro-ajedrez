// Deja listas las dos entregas a partir de app/:
//   dist/claude  página privada para Claude, con tus partidas ya analizadas (semilla.txt) y sin clave de API
//   dist/web     web instalable, sin datos de nadie
//   dist/windows lo que va dentro del programa de Windows: como la web, sin lo que hace falta para instalarla
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import zlib from 'node:zlib';
const lista = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? lista(path.join(d, e.name)) : [path.join(d, e.name)]);
fs.rmSync('dist', { recursive: true, force: true });
const copia = (dest, fuera) => { for (const f of lista('app')) { const r = path.relative('app', f); if (fuera(r)) continue; fs.mkdirSync(path.join(dest, path.dirname(r)), { recursive: true }); fs.copyFileSync(f, path.join(dest, r)); } };
const cabeza = (dest, extra) => { const f = path.join(dest, 'index.html'), s = fs.readFileSync(f, 'utf8'); fs.writeFileSync(f, s.replace('</head>', extra + '\n</head>')); };
copia('dist/claude', f => /^(semilla\.txt|lib\/anthropic\.js|js\/ia\/(api|otras|ronda)\.js)$/.test(f));
// La semilla sale de historial.mjs (partidas analizadas) y libro.mjs (aperturas comprobadas). Va comprimida y en texto, que es lo que se puede servir en una página de Claude.
const usuario = process.argv[2], sem = `datos/${usuario}.fichas.jsonl`, lib = `datos/${usuario}.libro.json`;
if (usuario && fs.existsSync(sem)) { const fichas = fs.readFileSync(sem, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)), libro = fs.existsSync(lib) ? JSON.parse(fs.readFileSync(lib, 'utf8')) : {}; fs.writeFileSync('dist/claude/semilla.txt', zlib.gzipSync(JSON.stringify({ fichas, libro }), { level: 9 }).toString('base64')); cabeza('dist/claude', '<link rel="preload" href="semilla.txt" as="fetch" crossorigin>'); console.log('semilla', fichas.length, 'partidas'); }
copia('dist/web', f => f === 'semilla.txt'); copia('dist/windows', f => f === 'semilla.txt');
cabeza('dist/web', ['<link rel="manifest" href="manifest.webmanifest">', '<link rel="icon" href="iconos/192.png">', '<link rel="apple-touch-icon" href="iconos/180.png">', '<meta name="apple-mobile-web-app-capable" content="yes">', '<meta name="mobile-web-app-capable" content="yes">', '<meta name="apple-mobile-web-app-title" content="Maestro">', '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">'].join('\n'));
fs.cpSync('web', 'dist/web', { recursive: true });
// Las colecciones grandes no se bajan al instalar: cada trozo se guarda la primera vez que hace falta.
const GRANDE = /^(maia|problemas|maestros)\//, todos = lista('dist/web').map(f => path.relative('dist/web', f)).filter(f => f !== 'sw.js' && !/LICENCIA/.test(f)).sort(), fs1 = todos.filter(f => !GRANDE.test(f)), sello = l => { const x = crypto.createHash('sha256'); l.forEach(f => x.update(f).update(fs.readFileSync('dist/web/' + f))); return x.digest('hex').slice(0, 12); };
const sw = fs.readFileSync('dist/web/sw.js', 'utf8').replace('__VERSION__', 'maestro-' + sello(fs1)).replace('__DATOS__', 'maestro-datos-' + sello(todos.filter(f => GRANDE.test(f)))).replace('__FICHEROS__', JSON.stringify(['./', ...fs1.filter(f => f !== 'index.html')])); fs.writeFileSync('dist/web/sw.js', sw);
for (const d of ['claude', 'web', 'windows']) { const l = lista('dist/' + d); console.log(d, l.length, 'ficheros,', Math.round(l.reduce((a, f) => a + fs.statSync(f).size, 0) / 1024), 'KB'); }
