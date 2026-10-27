// Captures every card as the app shows it (home "next card" and quiz sign), 12 per sheet.
// usage: node appsheet.js <outDir> [ids]
const puppeteer = require('puppeteer-core');
const OUT = process.argv[2], only = process.argv[3] ? process.argv[3].split(',') : null;
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const p = await b.newPage(); const d = puppeteer.KnownDevices['iPhone 13'];
  await p.emulate({ ...d, viewport: { ...d.viewport, deviceScaleFactor: 1 } });
  await p.goto('http://127.0.0.1:8765/SignSwipe_prototype.html');
  await p.evaluate(() => localStorage.setItem('signswipe.v1', JSON.stringify({ version: 1, progress: {}, bookmarks: [], settings: { lang: 'ko' }, onboardingDone: true, hintSeen: true })));
  await p.goto('http://127.0.0.1:8765/SignSwipe_prototype.html', { waitUntil: 'networkidle0' });
  await p.waitForFunction(() => !document.querySelector('#splash'), { timeout: 10000 });   // launch splash covers the home card
  const ids = only || await p.evaluate(() => CARDS.filter(c => !c.id.startsWith('my-')).map(c => c.id));
  const shots = { home: [], quiz: [] };
  for (const id of ids) {
    await p.evaluate(id => { QZ = null; closeLayer(); store.progress = { [id]: { box: 1, seen: 1, know: 0, due: '2000-01-01' } }; go('home'); }, id);
    await p.waitForFunction(() => { const i = document.querySelector('.hc-front img.ph-main'); return i && i.complete && document.querySelector('.hc-front .word-box'); }, { timeout: 10000 }).catch(() => {});
    await sleep(700);
    shots.home.push([id, await (await p.$('.hc-front')).screenshot({ encoding: 'base64' })]);
    await p.evaluate(id => { startQuiz('home'); const it = QZ.items[0]; it.type = 'mean'; it.card = byId[id]; render(); }, id);
    await p.waitForFunction(() => document.querySelector('.qz-sign .word-box'), { timeout: 10000 }).catch(() => {});
    await sleep(700);
    shots.quiz.push([id, await (await p.$('.qz-sign')).screenshot({ encoding: 'base64' })]);
  }
  const ko = await p.evaluate(ids => Object.fromEntries(ids.map(id => [id, byId[id].ko])), ids);
  for (const [ctx, list] of Object.entries(shots)) {
    const per = 12, h = ctx === 'home' ? 300 : 150;
    for (let s = 0; s < list.length; s += per) {
      await p.setViewport({ width: 1300, height: 600, deviceScaleFactor: 1 });
      await p.setContent(`<body style="margin:0;background:#333;color:#fff;font:15px sans-serif;padding:6px;display:grid;grid-template-columns:repeat(${ctx === 'home' ? 6 : 4},auto);gap:6px;justify-content:start">${list.slice(s, s + per).map(([id, png]) => `<div><div>${id} ${ko[id]}</div><img style="height:${h}px" src="data:image/png;base64,${png}"></div>`).join('')}</body>`, { waitUntil: 'load' });
      await p.screenshot({ path: `${OUT}/${ctx}-${String(s / per + 1).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 82, fullPage: true });
    }
  }
  console.log(ids.length, 'cards');
  await b.close();
})();
