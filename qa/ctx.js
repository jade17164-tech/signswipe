// Screenshots the word box of chosen cards in every screen that shows a photo, grouped per screen.
const puppeteer = require('puppeteer-core'); const fs = require('fs');
const OUT = process.argv[2], IDS = (process.argv[3] || 'food-004,stay-002,transport-007,food-015,facilities-016').split(',');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const p = await b.newPage(); const d = puppeteer.KnownDevices['iPhone 13'];
  await p.emulate({ ...d, viewport: { ...d.viewport, deviceScaleFactor: 1 } });
  await p.goto('http://127.0.0.1:8765/SignSwipe_prototype.html');
  await p.evaluate(() => localStorage.setItem('signswipe.v1', JSON.stringify({ version: 1, progress: {}, bookmarks: [], settings: { lang: 'ko' }, onboardingDone: true, hintSeen: true })));
  await p.goto('http://127.0.0.1:8765/SignSwipe_prototype.html', { waitUntil: 'networkidle0' });
  const shots = {};   // context -> [png base64]
  const grab = async (ctx, sel, all) => { await sleep(1200); const els = all ? await p.$$(sel) : [await p.$(sel)]; for (const e of els) if (e) { await e.evaluate(x => x.scrollIntoView({ block: 'center' })); await sleep(300); (shots[ctx] ||= []).push(await e.screenshot({ encoding: 'base64' })); } };
  for (const id of IDS) {
    await p.evaluate(id => { closeLayer(); startQuiz('home'); const it = QZ.items[0]; it.type = 'mean'; it.card = byId[id]; render(); }, id); await grab('퀴즈', '.qz-sign');
    await p.evaluate(id => { QZ = null; startSession('list', [id]); }, id); await grab('학습', '#deck .card:not(.under)');
    await p.evaluate(() => document.querySelector('#bZoom').click()); await grab('학습-확대버튼', '#deck .card:not(.under)');
    await p.evaluate(id => { go('home'); openDetail(id); }, id); await grab('상세', '.bs-photo');
    await p.evaluate(id => { closeLayer(); openTutor({ cardId: id, from: 'scan', instant: true }); }, id); await grab('AI선생님', '.tu-photo');
    await p.evaluate(id => { closeLayer(); store.progress = { [id]: { box: 1, seen: 1, know: 0, due: '2000-01-01' } }; go('home'); }, id); await grab('홈-다음카드', '.hc-front');
  }
  await p.evaluate(ids => { closeLayer(); const t = today(); store.progress = Object.fromEntries(ids.map(id => [id, { box: 1, seen: 1, know: 0, last: t, due: '2999-01-01' }])); store.bookmarks = ids; go('saved'); }, IDS); await grab('저장', '.grid-item .tb', true);
  await p.evaluate(() => go('home')); await grab('홈-오늘배운', '.rc .tb', true);
  await p.evaluate(ids => { lastResult = { know: 0, learn: ids.length, missed: ids, ms: 1000, ids, again: 'today' }; route = 'result'; render(); }, IDS); await grab('결과-썸네일', '.thumb .tb', true);
  for (const [ctx, list] of Object.entries(shots)) {
    await p.setViewport({ width: 1400, height: 600, deviceScaleFactor: 1 });
    await p.setContent(`<body style="margin:0;background:#333;color:#fff;font:16px sans-serif;padding:8px"><div>${ctx}</div><div style="display:flex;gap:8px;align-items:flex-start;flex-wrap:wrap">${list.map(s => `<img style="max-height:560px;max-width:440px" src="data:image/png;base64,${s}">`).join('')}</div></body>`, { waitUntil: 'load' });
    await p.screenshot({ path: `${OUT}/ctx-${ctx}.jpg`, type: 'jpeg', quality: 80, fullPage: true });
  }
  console.log(Object.entries(shots).map(([k, v]) => k + ':' + v.length).join(' '));
  await b.close();
})();
