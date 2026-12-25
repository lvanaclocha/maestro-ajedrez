// Prepara app/lib con las bibliotecas abiertas que usa la app. Solo hace falta al actualizar una de ellas.
import { build } from 'esbuild';
import fs from 'node:fs';
const lib = 'app/lib', nm = 'node_modules';
fs.rmSync(lib, { recursive: true, force: true }); fs.mkdirSync(lib + '/tablero', { recursive: true });
const une = (codigo, fuera, extra = {}) => build({ stdin: { contents: codigo, resolveDir: '.', loader: 'js' }, bundle: true, format: 'esm', platform: 'browser', target: 'safari16', outfile: `${lib}/${fuera}`, legalComments: 'inline', logLevel: 'warning', ...extra });
await une(`export { Chess } from 'chess.js'; import { ChessTactics } from 'chess-tactics'; export default { ChessTactics };`, 'ajedrez.js', { alias: { 'chess.js': './node_modules/chess.js/dist/esm/chess.js' } });
await une(`export * from 'cm-chessboard/src/Chessboard.js'; export * from 'cm-chessboard/src/extensions/markers/Markers.js'; export * from 'cm-chessboard/src/extensions/arrows/Arrows.js'; export * from 'cm-chessboard/src/extensions/promotion-dialog/PromotionDialog.js';`, 'tablero.js');
await une(`export { default } from '@anthropic-ai/sdk';`, 'anthropic.js', { minify: true });
const a = nm + '/cm-chessboard/assets/';
for (const f of ['pieces/standard.svg', 'extensions/markers/markers.svg', 'extensions/arrows/arrows.svg']) { fs.mkdirSync(`${lib}/tablero/${f}`.replace(/\/[^/]+$/, ''), { recursive: true }); fs.copyFileSync(a + f, `${lib}/tablero/${f}`); }
fs.writeFileSync(lib + '/tablero/tablero.css', ['chessboard.css', 'extensions/markers/markers.css', 'extensions/arrows/arrows.css', 'extensions/promotion-dialog/promotion-dialog.css'].map(f => fs.readFileSync(a + f, 'utf8').replace(/\/\*# source.*?\*\//g, '')).join('\n'));
fs.copyFileSync(nm + '/stockfish/bin/stockfish-19-lite-single.js', lib + '/stockfish.js'); fs.copyFileSync(nm + '/stockfish/bin/stockfish-19-lite-single.wasm', lib + '/stockfish.wasm');
fs.copyFileSync(nm + '/@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2', lib + '/archivo.woff2');
fs.copyFileSync(nm + '/stockfish/Copying.txt', lib + '/LICENCIA-GPL3.txt');
const licencia = m => { const d = `${nm}/${m}`, f = fs.readdirSync(d).find(x => /^(LICEN|Copying)/i.test(x)), { version, license } = JSON.parse(fs.readFileSync(d + '/package.json')); return `${'='.repeat(70)}\n${m} ${version} (${license})\n${'='.repeat(70)}\n${/^GPL/.test(license) ? 'Texto completo en LICENCIA-GPL3.txt' : fs.readFileSync(`${d}/${f}`, 'utf8').trim()}\n`; };
const DATOS = `${'='.repeat(70)}\nDatos incluidos\n${'='.repeat(70)}\napp/maia: redes Maia-1 (1100 a 1900), de Reid McIlroy-Young, Siddhartha Sen, Jon Kleinberg y Ashton Anderson. https://github.com/CSSLab/maia-chess (GPL-3.0). Cambiadas de formato para ejecutarlas en el navegador.\napp/problemas: seleccion de la base de problemas de Lichess. https://database.lichess.org (CC0).\napp/maestros/nombres.txt: nombres de aperturas. https://github.com/lichess-org/chess-openings (CC0).\napp/maestros, lo demas: arbol de aperturas y partidas sacados de las retransmisiones de Lichess. https://database.lichess.org/#broadcasts (CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/). Filtradas por nivel y resumidas; estos ficheros se comparten con esa misma licencia.\n`;
fs.writeFileSync(lib + '/LICENCIAS.txt', 'Bibliotecas incluidas en Maestro de Ajedrez y sus licencias.\nLas piezas del tablero son de Colin M. L. Burnett (CC BY-SA 3.0).\n\n' + ['stockfish', 'chess-tactics', 'chess.js', 'cm-chessboard', '@anthropic-ai/sdk', '@fontsource-variable/archivo'].map(licencia).join('\n') + '\n' + DATOS);
for (const f of fs.readdirSync(lib)) console.log(f, (fs.statSync(`${lib}/${f}`).size / 1024).toFixed(0) + ' KB');
