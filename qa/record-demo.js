// Records the 60-second demo on the emulator: launcher icon → splash → language pick + tutorial → swipe study → album photo read on the phone → quiz miss → AI tutor.
// usage (emulator running, puppeteer-core installed): node qa/record-demo.js rec C:/path/demo.webm   — taps in the photo picker and app drawer are Pixel 7 emulator positions
const puppeteer = require('puppeteer-core'); const { execFileSync, spawn } = require('child_process');
const ADB = process.env.LOCALAPPDATA + '/Android/Sdk/platform-tools/adb.exe';
const adb = (...a) => execFileSync(ADB, a, { encoding: 'utf8' }); const sleep = ms => new Promise(r => setTimeout(r, ms));
const REC = process.argv[2] === 'rec', OUT = process.argv[3];
(async () => {
  adb('shell', 'pm', 'clear', 'kr.signswipe.app');   // first launch: language pick + tutorial, no progress
  adb('shell', 'input', 'keyevent', 'HOME'); await sleep(1500);
  if (REC) { adb('emu', 'screenrecord', 'start', '--time-limit', '120', OUT); await sleep(1500); }   // host-side recording: the in-device screenrecord freezes on the emulator
  adb('shell', 'input', 'swipe', '540', '2000', '540', '700', '350'); await sleep(1300);
  adb('shell', 'input', 'tap', '910', '2140');
  let pid = ''; for (let i = 0; i < 40 && !pid; i++) { await sleep(500); try { pid = adb('shell', 'pidof', 'kr.signswipe.app').trim(); } catch (e) {} }
  await sleep(800); adb('forward', 'tcp:9333', 'localabstract:webview_devtools_remote_' + pid);
  let b; for (let i = 0; i < 20 && !b; i++) { try { b = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9333', defaultViewport: null }); } catch (e) { await sleep(300); } } let p; for (let i = 0; i < 20 && !p; i++) { p = (await b.pages()).find(x => x.url().includes('index.html')); if (!p) await sleep(300); }
  const cdp = await p.target().createCDPSession();
  const swipe = async (dir) => {
    const r = await p.evaluate(() => { const b = topCard().getBoundingClientRect(); return {x: b.x + b.width / 2, y: b.y + b.height / 2}; });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x, y: r.y }] });
    for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: r.x + dir * 26 * i, y: r.y + 2 * i }] }); await sleep(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await p.waitForSelector('[data-act="ob-lang"]', { timeout: 20000 }); await sleep(3000);
  await p.tap('[data-act="ob-lang"][data-arg="en"]');
  for (let i = 0; i < 4; i++) { await sleep(2600); await p.tap('[data-act="ob-next"]'); }
  await sleep(3200); await p.tap('.ob-card [data-act="ob-done"], .btn.primary[data-act="ob-done"]'); await sleep(1800);
  await p.tap('.hc-start'); await sleep(1800);
  await swipe(1); await sleep(2800);          // know → answer + voice
  await swipe(1); await sleep(1300);          // next card
  await swipe(-1); await sleep(2800);         // learn → answer
  adb('shell', 'input', 'keyevent', 'BACK'); await sleep(1300);
  await (await p.$$('#layer button')).pop().tap(); await sleep(1200);   // Leave this session? → Leave
  await p.tap('.tab.scan'); await sleep(1500);
  await p.tap('.album-btn'); await sleep(2500);
  adb('shell', 'input', 'tap', '540', '1416'); await sleep(7000);   // 면세점 photo, 2nd row middle of the picker
  console.log(await p.evaluate(() => TU && TU.cur && JSON.stringify({ word: TU.cur.word, items: TU.cur.items.map(i => i.word) })));
  adb('shell', 'input', 'keyevent', 'BACK'); await sleep(800);
  await p.evaluate(() => { if (route !== 'home') go('home'); }); await sleep(1000);
  await (await p.evaluateHandle(() => [...document.querySelectorAll('.hc-row')].find(e => /quiz|퀴즈/i.test(e.textContent)))).tap(); await sleep(2200);
  const wrong = await p.evaluate(() => { const it = QZ.items[QZ.idx]; return it.opts.findIndex(o => o !== it.ans); });
  await p.tap(`.qz-opt[data-arg="${wrong}"]`); await sleep(2800);
  await p.tap('.btn.ai-soft'); await sleep(6000);
  if (REC) { adb('emu', 'screenrecord', 'stop'); await sleep(2500); }
  b.disconnect();
})().catch(e => { console.error(e.message); try { adb('shell', 'pkill', '-INT', 'screenrecord'); } catch (x) {} process.exit(1); });
