// Deja listas las dos entregas a partir de app/:
//   dist/claude  página privada para Claude, con tus partidas ya analizadas (semilla.json) y sin clave de API
//   dist/web     web instalable, sin datos de nadie
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const lista = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? lista(path.join(d, e.name)) : [path.join(d, e.name)]);
fs.rmSync('dist', { recursive: true, force: true });
const copia = (dest, fuera) => { for (const f of lista('app')) { const r = path.relative('app', f); if (fuera(r)) continue; fs.mkdirSync(path.join(dest, path.dirname(r)), { recursive: true }); fs.copyFileSync(f, path.join(dest, r)); } };
const cabeza = (dest, extra) => { const f = path.join(dest, 'index.html'), s = fs.readFileSync(f, 'utf8'); fs.writeFileSync(f, s.replace('</head>', extra + '\n</head>')); };
copia('dist/claude', f => /^(semilla\.json|lib\/anthropic\.js|js\/ia\/api\.js)$/.test(f));
const usuario = process.argv[2], sem = `datos/${usuario}.semilla.json`;
if (usuario && fs.existsSync(sem)) { fs.copyFileSync(sem, 'dist/claude/semilla.json'); cabeza('dist/claude', '<link rel="preload" href="semilla.json" as="fetch" crossorigin>'); }
copia('dist/web', f => f === 'semilla.json');
cabeza('dist/web', ['<link rel="manifest" href="manifest.webmanifest">', '<link rel="icon" href="iconos/192.png">', '<link rel="apple-touch-icon" href="iconos/180.png">', '<meta name="apple-mobile-web-app-capable" content="yes">', '<meta name="mobile-web-app-capable" content="yes">', '<meta name="apple-mobile-web-app-title" content="Maestro">', '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">'].join('\n'));
fs.cpSync('web', 'dist/web', { recursive: true });
const fs1 = lista('dist/web').map(f => path.relative('dist/web', f)).filter(f => f !== 'sw.js' && !/LICENCIA/.test(f)).sort(), huella = crypto.createHash('sha256'); fs1.forEach(f => huella.update(f).update(fs.readFileSync('dist/web/' + f)));
const sw = fs.readFileSync('dist/web/sw.js', 'utf8').replace('__VERSION__', 'maestro-' + huella.digest('hex').slice(0, 12)).replace('__FICHEROS__', JSON.stringify(['./', ...fs1.filter(f => f !== 'index.html')])); fs.writeFileSync('dist/web/sw.js', sw);
for (const d of ['claude', 'web']) { const l = lista('dist/' + d); console.log(d, l.length, 'ficheros,', Math.round(l.reduce((a, f) => a + fs.statSync(f).size, 0) / 1024), 'KB'); }
