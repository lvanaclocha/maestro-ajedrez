// Sube dist/web a la rama gh-pages, que es la que sirve GitHub Pages. Antes: node armar.mjs
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pages-')), env = { ...process.env, GIT_INDEX_FILE: path.join(tmp, 'indice') };
const git = (...a) => execFileSync('git', a, { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
if (!fs.existsSync('dist/web/index.html')) throw new Error('Falta dist/web: ejecuta antes node armar.mjs');
fs.writeFileSync('dist/web/.nojekyll', ''); let padre = [];
if (git('ls-remote', 'origin', 'refs/heads/gh-pages')) { git('fetch', '-q', 'origin', 'gh-pages'); padre = ['-p', git('rev-parse', 'FETCH_HEAD')]; }
git('--work-tree=dist/web', 'add', '-A', '-f', '.'); const arbol = git('write-tree');
const c = git('commit-tree', arbol, ...padre, '-m', process.argv[2] ?? `Versión publicada desde ${git('rev-parse', '--short', 'HEAD')}`);
git('push', 'origin', `${c}:refs/heads/gh-pages`); fs.rmSync(tmp, { recursive: true }); console.log('Publicado', c.slice(0, 7), padre.length ? '' : '(rama nueva)');
