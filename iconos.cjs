// Dibuja los iconos de la web instalable. Solo hace falta si cambia el dibujo.
const { chromium } = require('playwright'), fs = require('fs');
(async () => { fs.mkdirSync('web/iconos', { recursive: true }); const b = await chromium.launch(), p = await b.newPage();
  for (const [n, t, esc, r] of [['192', 192, .68, .2], ['512', 512, .68, .2], ['512-relleno', 512, .54, 0], ['180', 180, .64, 0]]) { await p.setViewportSize({ width: t, height: t }); await p.setContent(`<body style="margin:0;background:transparent"><div style="width:${t}px;height:${t}px;background:#0f2a30;border-radius:${t * r}px;display:grid;place-items:center"><svg viewBox="3.5 1.5 16 20" height="${t * esc}"><path fill="#fff" d="M7 21h11v-2.2c-1.5-1.4-1.5-3.6-1-5.8C18.5 8 16 4.5 11.5 3.5L11 2 9.5 4 6.5 8.5 5 12l2.2 1.5L10.5 11.5c.3 2-3 3.5-3.2 7.3z"/><circle cx="10.6" cy="7.6" r=".9" fill="#d93a1c"/></svg></div>`); await p.screenshot({ path: `web/iconos/${n}.png`, omitBackground: true }); }
  await b.close(); })();
