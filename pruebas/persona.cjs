// Juega contra el rival que imita a una persona y comprueba que mueve, que tarda como alguien y que la partida se guarda.
const { abre } = require('./base.cjs'), { juega } = require('./remate.cjs'); let mal = 0; const di = (ok, t) => { if (!ok) mal++; console.log(ok ? '  bien' : '  MAL', t); };
(async () => {
  const p = await abre({ w: +(process.argv[2] ?? 1280), h: +(process.argv[3] ?? 860) }); let pide = 0; p.on('request', r => { if (/\/maia\/\d+\.txt/.test(r.url())) pide++; });
  await p.va('#jugar'); di((await p.txt('.ajus')).join().includes('Una persona'), 'deja elegir entre una persona y la máquina'); await p.locator('#persona').fill('1300'); di((await p.txt('.ajus .tenue')).join().includes('1.300'), 'cambia el nivel'); await p.click('text=Blancas'); if (await p.locator('#avisos').isChecked()) await p.click('#avisos'); await p.click('text=Empezar'); await p.waitForTimeout(500);
  di((await p.txt('h1')).join().includes('1.300'), (await p.txt('h1')).join()); const n = await juega(p, { hasta: 8 }); await p.waitForTimeout(2600); const js = (await p.txt('.corridas')).join(); di(n >= 8 && js.split(' ').length >= 15, js); di(pide === 1, `descarga su red una vez (${pide})`);
  await p.click('text=Abandonar'); await p.waitForTimeout(400); await p.click('text=Analizar la partida'); await p.waitForFunction(() => location.hash.startsWith('#partida-'), null, { timeout: 60000 }); await p.waitForTimeout(600); di((await p.txt('.revision .cab')).join().includes('Maia 1300'), `guardada: ${(await p.txt('.revision .cab')).join().replace(/\s+/g, ' ')}`);
  await p.context().browser().close(); console.log(mal ? `${mal} fallos` : 'Todo bien'); process.exit(mal ? 1 : 0);
})().catch(e => { console.log('FALLO', e.message.slice(0, 500)); process.exit(1); });
