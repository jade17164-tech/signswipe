// Draws every card photo with its PHOTO_BOX and a 10% grid; saves sheets of 6.
const puppeteer = require('puppeteer-core'); const OUT = process.argv[2]; const only = process.argv[3] ? process.argv[3].split(',') : null;
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const p = await b.newPage();
  await p.goto('http://127.0.0.1:8765/SignSwipe_prototype.html', { waitUntil: 'networkidle0' });
  const data = await p.evaluate(() => CARDS.filter(c => !c.id.startsWith('my-')).map(c => ({ id: c.id, ko: c.ko, box: PHOTO_BOX[c.id] || null })));
  const list = only ? data.filter(d => only.includes(d.id)) : data;
  const per = only ? 2 : 6, cols = only ? 2 : 3, w = only ? 520 : 330;
  for (let s = 0; s < list.length; s += per) {
    const items = list.slice(s, s + per);
    const html = `<html><body style="margin:0;background:#222;font:14px sans-serif;color:#fff;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:8px;padding:8px">` + items.map(d => {
      const [x, y, bw, bh, sk] = d.box || [0, 0, 0, 0, 0];
      let grid = ''; for (let i = 1; i < 10; i++) grid += `<i style="position:absolute;left:${i*10}%;top:0;bottom:0;border-left:1px solid rgba(0,255,255,${i==5?.9:.45})"></i><i style="position:absolute;top:${i*10}%;left:0;right:0;border-top:1px solid rgba(0,255,255,${i==5?.9:.45})"></i><b style="position:absolute;left:${i*10}%;top:0;font-size:10px;color:#0ff">${i}</b><b style="position:absolute;top:${i*10}%;left:0;font-size:10px;color:#0ff">${i}</b>`;
      return `<div><div>${d.id} ${d.ko} [${d.box}]</div><div style="position:relative;width:${w}px"><img src="http://127.0.0.1:8765/photos/${d.id}.jpg" style="width:100%;display:block">${grid}${d.box ? `<i style="position:absolute;left:${x}%;top:${y}%;width:${bw}%;height:${bh}%;border:2px solid #f0f;transform:${sk ? `skewY(${sk}deg)` : ''}"></i>` : ''}</div></div>`;
    }).join('') + '</body></html>';
    await p.setViewport({ width: cols * (w + 8) + 8, height: 900, deviceScaleFactor: 1 });
    await p.setContent(html, { waitUntil: 'load', timeout: 60000 });
    await p.screenshot({ path: `${OUT}/sheet-${String(s / per + 1).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 80, fullPage: true });
  }
  console.log(list.length, 'photos,', list.filter(d => !d.box).map(d => d.id).join(' ') || 'all have boxes');
  await b.close();
})();
