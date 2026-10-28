// Runs the app's own readSign() (ML Kit on the phone) on all 120 card photos inside the installed app; reports hits.
const puppeteer = require('puppeteer-core'); const { execFileSync } = require('child_process');
const ADB = process.env.LOCALAPPDATA + '/Android/Sdk/platform-tools/adb.exe';
const adb = (...a) => execFileSync(ADB, a, { encoding: 'utf8' });
(async () => {
  adb('shell', 'am', 'force-stop', 'kr.signswipe.app');
  adb('shell', 'monkey', '-p', 'kr.signswipe.app', '-c', 'android.intent.category.LAUNCHER', '1');
  await new Promise(r => setTimeout(r, 3000));
  adb('forward', 'tcp:9333', 'localabstract:webview_devtools_remote_' + adb('shell', 'pidof', 'kr.signswipe.app').trim());
  const b = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9333', defaultViewport: null, protocolTimeout: 600000 });
  const p = (await b.pages()).find(x => x.url().includes('index.html'));
  const res = await p.evaluate(async () => {
    const out = [];
    for (const c of CARDS.filter(c => !c.id.startsWith('my-'))) {
      const blob = await (await fetch('photos/' + c.id + '.jpg')).blob();
      const t0 = performance.now();
      const r = await readSign(new File([blob], c.id + '.jpg', { type: 'image/jpeg' }));
      out.push({ id: c.id, ko: c.ko, first: r ? r.word : null, all: r ? r.items.map(i => i.word) : [], ms: Math.round(performance.now() - t0) });
    }
    return out;
  });
  const first = res.filter(r => r.first === r.ko).length, any = res.filter(r => r.all.includes(r.ko)).length, none = res.filter(r => !r.first).length;
  console.log(`photos ${res.length} | target word first: ${first} | target word anywhere: ${any} | nothing read: ${none} | avg ${Math.round(res.reduce((a, r) => a + r.ms, 0) / res.length)} ms`);
  for (const r of res.filter(r => r.first !== r.ko)) console.log(` ${r.id} ${r.ko} -> first:${r.first} all:${r.all.slice(0, 4).join('/')}`);
  b.disconnect();
})().catch(e => { console.error(e.message); process.exit(1); });
