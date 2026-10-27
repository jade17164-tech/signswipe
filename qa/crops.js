// Zoomed crops around each card's word box with a 1% grid (labels every 5%), 8 per sheet, for exact box measurement.
// usage: node crops.js <outDir> [ids]
const puppeteer = require('puppeteer-core');
const OUT = process.argv[2], only = process.argv[3] ? process.argv[3].split(',') : null;
(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const p = await b.newPage();
  await p.goto('http://127.0.0.1:8765/SignSwipe_prototype.html', { waitUntil: 'networkidle0' });
  let data = await p.evaluate(() => CARDS.filter(c => !c.id.startsWith('my-')).map(c => ({ id: c.id, ko: c.ko, box: PHOTO_BOX[c.id] })));
  if (only) data = data.filter(d => only.includes(d.id));
  const html = data.map(d => {
    const [x, y, w, h, sk = 0] = d.box;
    const x0 = Math.max(0, Math.floor(x - 12)), x1 = Math.min(100, Math.ceil(x + w + 12));
    const y0 = Math.max(0, Math.floor(y - 10)), y1 = Math.min(100, Math.ceil(y + h + 10));
    return `<div class="cell" data-id="${d.id}" data-r="${x0},${y0},${x1},${y1}" data-box="${d.box}"><div class="lbl">${d.id} ${d.ko} [${d.box}] view x${x0}-${x1} y${y0}-${y1}</div><div class="win"><img src="photos/${d.id}.jpg"></div></div>`;
  }).join('');
  await p.setContent(`<html><head><base href="http://127.0.0.1:8765/"><style>
    body{margin:0;background:#111;color:#fff;font:13px sans-serif;display:grid;grid-template-columns:repeat(2,640px);gap:10px;padding:8px}
    .lbl{margin-bottom:3px}.win{position:relative;width:640px;overflow:hidden;background:#000}
    .win img{position:absolute;max-width:none}
    .g{position:absolute;pointer-events:none}
  </style></head><body>${html}</body></html>`, { waitUntil: 'load', timeout: 90000 });
  await p.evaluate(() => Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))));
  await p.evaluate(() => {
    for (const cell of document.querySelectorAll('.cell')) {
      const img = cell.querySelector('img'), win = cell.querySelector('.win');
      const [x0, y0, x1, y1] = cell.dataset.r.split(',').map(Number), [x, y, w, h, sk = 0] = cell.dataset.box.split(',').map(Number);
      const nw = img.naturalWidth, nh = img.naturalHeight;
      const s = 640 / ((x1 - x0) / 100 * nw);                     // px per image px
      const W = 640, H = (y1 - y0) / 100 * nh * s;
      win.style.height = H + 'px';
      Object.assign(img.style, { width: nw * s + 'px', height: nh * s + 'px', left: -x0 / 100 * nw * s + 'px', top: -y0 / 100 * nh * s + 'px' });
      const px = v => (v - x0) / 100 * nw * s, py = v => (v - y0) / 100 * nh * s;
      let g = '';
      for (let i = x0; i <= x1; i++) g += `<i class="g" style="left:${px(i)}px;top:0;bottom:0;border-left:1px solid rgba(0,255,255,${i % 5 ? .22 : .7})"></i>${i % 5 ? '' : `<b class="g" style="left:${px(i) + 2}px;top:1px;color:#0ff;font-size:14px;font-weight:700;text-shadow:0 0 3px #000">${i}</b>`}`;
      for (let i = y0; i <= y1; i++) g += `<i class="g" style="top:${py(i)}px;left:0;right:0;border-top:1px solid rgba(0,255,255,${i % 5 ? .22 : .7})"></i>${i % 5 ? '' : `<b class="g" style="top:${py(i) + 1}px;left:2px;color:#0ff;font-size:14px;font-weight:700;text-shadow:0 0 3px #000">${i}</b>`}`;
      g += `<i class="g" style="left:${px(x)}px;top:${py(y)}px;width:${px(x + w) - px(x)}px;height:${py(y + h) - py(y)}px;border:2px solid #f0f;transform:${sk ? `skewY(${sk}deg)` : 'none'}"></i>`;
      win.insertAdjacentHTML('beforeend', g);
    }
  });
  const cells = await p.$$('.cell');
  for (let s = 0; s < cells.length; s += 4) {
    await p.evaluate((a, b) => document.querySelectorAll('.cell').forEach((c, i) => c.style.display = i >= a && i < b ? '' : 'none'), s, s + 4);
    await p.setViewport({ width: 1310, height: 800 });
    await p.screenshot({ path: `${OUT}/crop-${String(s / 4 + 1).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 85, fullPage: true });
  }
  console.log(cells.length, 'crops');
  await b.close();
})();
