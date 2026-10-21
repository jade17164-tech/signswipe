const puppeteer = require('puppeteer-core'); const OUT = process.argv[2];
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const p = await b.newPage(); const d = puppeteer.KnownDevices['iPhone 13'];
  await p.emulate({ ...d, viewport: { ...d.viewport, deviceScaleFactor: 2 } });
  await p.goto('http://127.0.0.1:8765/SignSwipe_prototype.html');
  await p.evaluate(() => localStorage.setItem('signswipe.v1', JSON.stringify({ version: 1, progress: {}, bookmarks: [], settings: { lang: 'en' }, onboardingDone: true })));
  await p.goto('http://127.0.0.1:8765/SignSwipe_prototype.html', { waitUntil: 'networkidle0' });
  const id = await p.evaluate(() => CARDS.find(c => /순한맛/.test(c.desc)).id);
  await p.evaluate(id => openDetail(id), id); await new Promise(r => setTimeout(r, 800));
  const lines = await p.evaluate(() => { const el = document.querySelector('.bsheet .ans-desc'); const r = document.createRange(); const i = el.textContent.indexOf('순한맛'); r.setStart(el.firstChild, i); r.setEnd(el.firstChild, i + 3); return r.getClientRects().length; });
  console.log('순한맛 rects:', lines);
  await p.screenshot({ path: OUT + '/fix7-en-detail-keepall.jpg', type: 'jpeg', quality: 78 });
  await p.evaluate(() => { closeLayer(); openTutor({ cardId: 'health-001', from: 'scan', instant: true }); });
  await new Promise(r => setTimeout(r, 800)); await p.evaluate(() => document.querySelector('.tu-scroll').scrollTop = 640);
  await new Promise(r => setTimeout(r, 300)); await p.screenshot({ path: OUT + '/fix12-en-tutor-close.jpg', type: 'jpeg', quality: 78 });
  await b.close();
})();
