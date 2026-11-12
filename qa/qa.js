// QA walk-through of SignSwipe_prototype.html on an emulated iPhone 13, per language.
// usage: node qa.js <outDir> <lang>
const puppeteer = require('puppeteer-core');
const fs = require('fs'), path = require('path');
const OUT = process.argv[2], LANG = process.argv[3] || 'ko';
const URL = 'http://127.0.0.1:8765/SignSwipe_prototype.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = { lang: LANG, steps: [], screens: [], console: [] };
let n = 0, page;

async function shot(name) {
  await sleep(250);
  const file = `${LANG}-${String(++n).padStart(2, '0')}-${name}.jpg`;
  await page.screenshot({ path: path.join(OUT, file), type: 'jpeg', quality: 78 });
  // automatic checks on what is visible: Hangul left in English UI, English left in Korean UI, clipped text
  const info = await page.evaluate((LANG) => {
    const vis = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
    const root = document.querySelector('#screen') || document.body;
    const texts = [], stray = [], clipped = [];
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let t; (t = w.nextNode());) {
      const s = t.textContent.trim(); if (!s) continue;
      const el = t.parentElement; if (!el || !vis(el) || el.closest('svg,style,script')) continue;
      texts.push(s);
      const inKo = el.closest('[lang=ko]');
      if (LANG === 'en' && /[가-힣]/.test(s) && !inKo) stray.push(s);
    }
    for (const el of root.querySelectorAll('*')) {
      if (!vis(el) || !el.childNodes.length || ![...el.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) continue;
      const s = getComputedStyle(el);
      if ((s.overflow.includes('hidden') || s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none') && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2))
        clipped.push(el.textContent.trim().slice(0, 60));
      const r = el.getBoundingClientRect();
      if (r.right > innerWidth + 1 || r.left < -1) clipped.push('OFFSCREEN: ' + el.textContent.trim().slice(0, 60));
    }
    const toast = [...document.querySelectorAll('.toast')].map(x => x.textContent);
    return { texts: [...new Set(texts)], stray: [...new Set(stray)], clipped: [...new Set(clipped)], toast, hscroll: document.documentElement.scrollWidth > innerWidth };
  }, LANG);
  log.screens.push({ file, ...info });
  return file;
}
function step(name, ok, note = '') { log.steps.push({ name, ok, note }); console.log((ok ? 'OK  ' : 'FAIL') + ' ' + name + (note ? ' — ' + note : '')); }
async function click(sel, i = 0) {
  const els = await page.$$(sel); const el = els[i];
  if (!el) throw new Error('not found: ' + sel + '[' + i + ']');
  await el.evaluate(e => e.scrollIntoView({ block: 'center' })); await sleep(150);
  const covered = await el.evaluate(e => { const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return t && !e.contains(t) && !t.contains(e) ? (t.className || t.tagName) + '' : ''; });
  if (covered) log.console.push('COVERED ' + sel + ' by ' + covered);
  await el.click(); await sleep(350);
}
const ev = (fn, ...a) => page.evaluate(fn, ...a);
const route = () => ev(() => route);
const toastText = () => ev(() => [...document.querySelectorAll('.toast')].map(x => x.textContent).join(' | '));
async function swipe(dx, dy = 0) {
  const b = await (await page.$('#deck .card:not(.under)')).boundingBox();
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y); await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 12 }); await page.mouse.up(); await sleep(600);
}
async function tryStep(name, fn) { try { const r = await fn(); step(name, r !== false, typeof r === 'string' ? r : ''); } catch (e) { step(name, false, e.message.split('\n')[0]); } }

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--autoplay-policy=no-user-gesture-required', '--lang=' + (LANG === 'ko' ? 'ko-KR' : 'en-US')] });
  page = await browser.newPage();
  await page.emulate({ ...puppeteer.KnownDevices['iPhone 13'], viewport: { ...puppeteer.KnownDevices['iPhone 13'].viewport, deviceScaleFactor: 2 } });
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) log.console.push(m.type() + ': ' + m.text()); });
  page.on('requestfailed', r => log.console.push('reqfail: ' + r.url()));
  page.on('response', r => { if (r.status() >= 400) log.console.push(r.status() + ' ' + r.url()); });
  page.on('pageerror', e => log.console.push('pageerror: ' + e.message));
  page.on('dialog', d => { log.console.push('native dialog: ' + d.message()); d.dismiss(); });
  await page.goto(URL);
  await ev(l => { localStorage.clear(); localStorage.setItem('signswipe.v1', JSON.stringify({ version: 1, progress: {}, bookmarks: [], settings: { lang: l, sessionSize: 10 }, langPicked: true })); }, LANG);
  await page.goto(URL, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => !document.querySelector('#splash'), { timeout: 10000 });   // launch splash covers the screen for ~3 s

  // --- S0 onboarding
  for (let i = 1; i <= 5; i++) {
    await sleep(1800);
    const aria = await ev(() => document.querySelector('.ob')?.getAttribute('aria-label'));
    await shot('onboarding' + i);
    step(`튜토리얼 ${i}장 aria`, !/3/.test(aria) || i <= 3, aria);
    if (i < 5) await click('[data-act=ob-next]');
  }
  await tryStep('튜토리얼 이전 버튼', async () => { await click('[data-act=ob-back]'); return (await ev(() => obStep)) === 3; });
  await tryStep('튜토리얼 건너뛰기', async () => { await click('[data-act=ob-done]'); return (await route()) === 'home'; });
  await sleep(1200); await shot('home');

  // --- Home
  await tryStep('홈 검색(일치)', async () => { await page.type('#homeSearch', LANG === 'ko' ? '약' : 'exit'); await sleep(300); const k = await ev(() => document.querySelectorAll('#searchRes .hc-row').length); await shot('home-search'); return k > 0 ? `${k}건` : false; });
  await tryStep('검색 결과 탭 → 상세', async () => { await click('#searchRes .hc-row'); await sleep(500); const ok = await ev(() => !!document.querySelector('.bsheet')); await shot('detail-from-search'); return ok; });
  await tryStep('상세 닫기(X)', async () => { await click('.bs-close'); return await ev(() => !document.querySelector('.bsheet')); });
  await tryStep('홈 검색(불일치)', async () => { await page.click('#homeSearch', { clickCount: 3 }); await page.type('#homeSearch', 'zzqq'); await sleep(300); await shot('home-search-none'); return await ev(() => !!document.querySelector('.hc-none')); });
  await ev(() => { const s = document.querySelector('#homeSearch'); s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.evaluate(() => scrollTo(0, 0)); await ev(() => document.querySelector('.page')?.scrollTo(0, 99999));
  await sleep(300); await shot('home-bottom');
  await tryStep('복습 타일(0장) → 안내 토스트', async () => { await click('[data-act=start][data-arg=review]'); const t = await toastText(); await shot('toast-noreview'); return t ? t : false; });
  await tryStep('내가 찍은 간판 타일(0장) → 안내 토스트', async () => { await sleep(2100); await click('[data-act=start][data-arg="cat:mine"]'); const t = await toastText(); return t ? t : false; });
  await tryStep('저장한 카드 타일 → 저장 탭', async () => { await click('.ctile[data-act=tab][data-arg=saved]'); const r = await route(); await shot('saved-empty'); return r === 'saved'; });
  await tryStep('저장(빈) → 학습 시작 버튼', async () => { await click('.empty [data-act=start]'); return (await route()) === 'study'; });
  await ev(() => go('home')); await sleep(300);
  await tryStep('카테고리 타일(음식) → 학습', async () => { await click('[data-act=start][data-arg="cat:food"]'); const r = await route(); const nm = await ev(() => document.querySelector('.tally-name')?.textContent); await ev(() => go('home')); return r === 'study' ? nm : false; });
  await tryStep('퀴즈 행 → 퀴즈', async () => { await click('.hc-row[data-act=quiz]'); const r = await route(); await ev(() => { QZ = null; go('home'); }); return r === 'quiz'; });
  await tryStep('AI 선생님 행 → 찍기 탭', async () => { await click('.hc-row[data-act=tab]'); const r = await route(); await ev(() => go('home')); return r === 'scan'; });
  await tryStep('다음 카드 큰 사진 → 학습', async () => { await click('.hc-deck'); const r = await route(); await ev(() => go('home')); return r === 'study'; });

  // --- Study session (10 cards)
  const homeNextId = await ev(() => document.querySelector('.hc-front .ph-main, .hc-front [data-id]')?.dataset.id);
  await tryStep('학습 시작 버튼', async () => { await click('.hc-start'); return (await route()) === 'study'; });
  await tryStep('홈 다음 카드 = 첫 카드 (#2)', async () => { const first = await ev(() => S.queue[0]); if (first !== homeNextId) throw new Error(`home=${homeNextId} first=${first}`); return first; });
  await sleep(1500); await shot('study-first-coach');
  await tryStep('확대 버튼', async () => { await click('#bZoom'); await sleep(500); const z = await ev(() => document.querySelector('#deck .card:not(.under)').view.z); await shot('study-zoomed'); return z > 1 ? 'z=' + z.toFixed(2) : false; });
  await tryStep('축소 버튼', async () => { await click('#bZoom'); await sleep(400); return (await ev(() => document.querySelector('#deck .card:not(.under)').view.z)) === 1; });
  await tryStep('저장 버튼(책갈피)', async () => { await click('#bSave'); const t = await toastText(); const on = await ev(() => store.bookmarks.length); return on === 1 ? t : false; });
  await tryStep('저장 버튼 다시 → 해제', async () => { await sleep(2100); await click('#bSave'); const t = await toastText(); return (await ev(() => store.bookmarks.length)) === 0 ? t : false; });
  await tryStep('위로 스와이프 → 저장', async () => { await sleep(2100); await swipe(0, -330); const t = await toastText(); await shot('study-swipe-up-save'); return (await ev(() => store.bookmarks.length)) === 1 ? t : false; });
  await tryStep('알아요(✓) 탈리 버튼 → 판정+정답', async () => { await click('#pKnow'); await sleep(900); const st = await ev(() => [S.judged, S.know, document.querySelector('#deck .card:not(.under)').classList.contains('revealed')]); await shot('study-answer-know'); return st[0] === 'know' && st[2] ? JSON.stringify(st) : false; });
  await tryStep('정답 패널 발음 버튼', async () => { await click('#deck .card:not(.under) .answer [data-act=tts]'); return true; });
  await tryStep('정답 패널 AI 버튼 → 선생님', async () => { await click('#deck .card:not(.under) .answer [data-act=tutor]'); await sleep(2200); const ok = await ev(() => !!document.querySelector('.tutor')); await shot('tutor-from-study'); return ok; });
  await tryStep('선생님 닫기 → 학습 복귀', async () => { await click('.tu-close'); return (await route()) === 'study' && await ev(() => !document.querySelector('.tutor')); });
  await tryStep('되돌리기(판정 직후)', async () => { await click('#bUndo'); const st = await ev(() => [S.idx, S.judged, S.know]); await shot('study-undo'); return st[1] === null && st[2] === 0 ? JSON.stringify(st) : false; });
  await tryStep('왼쪽 스와이프 → 알아요', async () => { await swipe(-250); return (await ev(() => S.judged)) === 'know'; });
  await tryStep('탭 → 다음 카드', async () => { const b = await (await page.$('#deck .card:not(.under) .photo')).boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + 120); await sleep(700); return (await ev(() => S.idx)) === 1; });
  await tryStep('오른쪽 스와이프 → 아직 몰라요', async () => { await swipe(250); await shot('study-answer-learn'); return (await ev(() => S.judged)) === 'learn'; });
  await tryStep('판정 후 ✗ 버튼 → 다음', async () => { await click('#pLearn'); await sleep(500); return (await ev(() => [S.idx, S.learn])).join() === '2,1'; });
  await tryStep('X(나가기) → 확인창', async () => { await click('[data-act=exit]'); await sleep(300); const ok = await ev(() => !!document.querySelector('.dialog')); await shot('study-leave-dialog'); return ok; });
  await tryStep('확인창 취소', async () => { const btns = await page.$$('.dialog button'); await btns[0].click(); await sleep(300); return (await route()) === 'study'; });
  for (let i = 0; i < 8; i++) { await ev(d => commit(d), i % 3 ? 'know' : 'learn'); await sleep(500); await ev(() => S && S.judged && advance()); await sleep(450); }
  await sleep(900);
  await tryStep('세션 완료 → 결과 화면', async () => (await route()) === 'result');
  await shot('streak-celebration');
  await tryStep('연속 학습 축하 → 계속', async () => { for (let i = 0; i < 3 && await ev(() => !!document.querySelector('.celebrate')); i++) { await click('.celebrate .btn'); await sleep(150); } return await ev(() => !document.querySelector('.celebrate'));   // goal, level-up and streak dialogs queue up });
  await shot('result'); await ev(() => document.querySelector('.page.result')?.scrollTo(0, 9999)); await shot('result-bottom');
  await tryStep('결과: 다시 볼 카드 썸네일 → 상세', async () => { await click('.thumb[data-act=detail]'); await sleep(400); await shot('detail-sheet'); return await ev(() => !!document.querySelector('.bsheet')); });
  await tryStep('상세: 카드 저장 버튼', async () => { await click('[data-act=bm-detail]'); const t = await toastText(); return t; });
  await tryStep('상세 바깥 탭 → 닫힘', async () => { await click('.thumb[data-act=detail]'); await sleep(300); await page.mouse.click(195, 60); await sleep(300); return await ev(() => !document.querySelector('.bsheet')); });
  await tryStep('결과: 모르는 카드 다시 하기', async () => { await click('[data-act=retry]'); const r = await route(); const q = await ev(() => S.queue.length); await ev(() => { lastResult.again = 'today'; route = 'result'; render(); }); return r === 'study' ? q + '장' : false; });
  await tryStep('결과: 퀴즈로 확인하기', async () => { await click('[data-act=quiz][data-arg=result]'); return (await route()) === 'quiz'; });

  // --- Quiz: answer every question, wrong on odd ones
  const types = new Set();
  for (let q = 0; q < 10; q++) {
    const info = await ev(() => { const it = QZ.items[QZ.idx]; return { type: it.type, ans: it.opts.indexOf(it.ans), n: it.opts.length, total: QZ.items.length }; });
    if (q >= info.total) break;
    if (!types.has(info.type)) { types.add(info.type); await shot('quiz-' + info.type); }
    const pick = q % 2 ? (info.ans + 1) % info.n : info.ans;
    await click('[data-act=q-pick]', pick); await sleep(300);
    if (q < 4) await shot(`quiz-${info.type}-${pick === info.ans ? 'ok' : 'no'}`);
    if (q === 1) await tryStep('퀴즈 오답 → AI 선생님 버튼', async () => { await click('[data-act=q-ai]'); await sleep(500); const ok = await ev(() => !!document.querySelector('.tutor')); await click('.tu-close'); return ok; });
    if (q === info.total - 1) { await click('[data-act=q-next]'); break; }
    await click('[data-act=q-next]');
  }
  step('퀴즈 문제 유형', types.size === 3, [...types].join(','));
  await tryStep('퀴즈 결과 화면', async () => (await route()) === 'quizResult');
  await shot('quiz-result'); await ev(() => document.querySelector('.page.result')?.scrollTo(0, 9999)); await shot('quiz-result-bottom');
  await tryStep('퀴즈 결과: 틀린 단어 학습하기', async () => { await click('[data-act=q-wrong]'); const r = await route(); await ev(() => { route = 'quizResult'; render(); }); return r === 'study'; });
  await tryStep('퀴즈 결과: 만점이면 한 번 더', async () => { await ev(() => { QZ.items.forEach(x => x.picked = x.opts.indexOf(x.ans)); render(); }); await click('.footer-actions [data-act=quiz]'); return (await route()) === 'quiz'; });
  await tryStep('퀴즈 X(답 없음) → 바로 홈', async () => { await click('[data-act=q-exit]'); return (await route()) === 'home'; });
  await tryStep('퀴즈 X(답 1개) → 확인창', async () => { await click('.hc-row[data-act=quiz]'); await click('[data-act=q-pick]', 0); await click('[data-act=q-exit]'); await sleep(300); await shot('quiz-leave-dialog'); const ok = await ev(() => !!document.querySelector('.dialog')); const b = await page.$$('.dialog button'); await b[1].click(); await sleep(300); return ok && (await route()) === 'home'; });
  await sleep(800); await shot('home-after-study');
  await tryStep('홈: 오늘 배운 간판 썸네일 → 상세', async () => { await click('.rc[data-act=detail]'); await shot('home-rc-click'); const ok = await ev(() => !!document.querySelector('.bsheet')); await click('.bs-close'); return ok; });

  // --- Scan / AI tutor
  await tryStep('탭바: 찍기', async () => { await click('.tabbar [data-arg=scan], nav [data-arg=scan]'); return (await route()) === 'scan'; });
  await shot('scan'); await ev(() => document.querySelector('.page')?.scrollTo(0, 9999)); await shot('scan-bottom');
  await tryStep('거리 사진 예시 → 읽는 중', async () => { await click('[data-act=sample]'); await sleep(400); await shot('tutor-reading'); return await ev(() => !!document.querySelector('.tu-photo.reading')); });
  await sleep(2000);
  await tryStep('선생님 하단 버튼 화면 안 (#5)', async () => { const r = await ev(() => [...document.querySelectorAll('.tu-foot .btn')].map(b => { const q = b.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.right), innerWidth]; })); return r.every(([l, rt, w]) => l >= 0 && rt <= w) ? JSON.stringify(r) : false; });
  await tryStep('AI 선생님 설명 표시', async () => { await shot('tutor'); return await ev(() => !!document.querySelector('.tu-body .tu-card')); });
  for (let i = 1; i <= 4; i++) { const more = await ev(i => { const s = document.querySelector('.tu-scroll'); const b = s.scrollTop; s.scrollTop = i * 640; return s.scrollTop > b; }, i); if (!more) break; await shot('tutor-scroll' + i); }
  await tryStep('선생님: 발음 버튼', async () => { await click('.tutor [data-act=tts]'); return true; });
  await tryStep('선생님: 내 카드에 저장', async () => { await click('[data-act=tu-save]'); const t = await toastText(); return t; });
  await tryStep('선생님: 단어 가족 칩 → 다른 단어', async () => { const k = await ev(() => document.querySelectorAll('[data-act=tu-word]').length); if (!k) return '칩 없음(해당 카드)'; await click('[data-act=tu-word]'); await sleep(400); await shot('tutor-word-push'); return await ev(() => TU.stack.length === 1); });
  await tryStep('선생님: 뒤로(스택)', async () => { if (!(await ev(() => TU && TU.stack.length))) return 'skip'; await click('.tu-close'); return await ev(() => TU.stack.length === 0 && !!document.querySelector('.tutor')); });
  await tryStep('선생님: 가족 단어 학습', async () => { const k = await ev(() => !!document.querySelector('[data-act=tu-study]')); if (!k) return '버튼 없음'; await click('[data-act=tu-study]'); const r = await route(); await ev(() => go('scan')); return r === 'study'; });
  await tryStep('최근에 물어본 단어 → 선생님', async () => { await click('[data-act=recent]'); await sleep(400); const ok = await ev(() => !!document.querySelector('.tu-body .tu-card')); await click('.tu-close'); return ok; });
  await tryStep('앨범에서 사진 고르기 → 단어 입력', async () => {
    const inp = await page.$('#scanAlbum');
    await inp.uploadFile(path.join(__dirname, 'sample.jpg')); await sleep(2200);
    await shot('tutor-own-photo-ask'); return await ev(() => !!document.querySelector('#tuIn'));
  });
  await ev(() => closeLayer());
  await tryStep('앨범 사진 다시 → 단어 입력창', async () => { const inp = await page.$('#scanAlbum'); await inp.uploadFile(path.join(__dirname, 'sample.jpg')); await sleep(2200); await shot('tutor-own-photo-ask-again'); return await ev(() => !!document.querySelector('#tuIn')); });
  await tryStep('입력: 한글 아님 → 경고', async () => { await page.type('#tuIn', 'abc'); await click('#tuForm button[type=submit]'); return await toastText(); });
  await tryStep('입력 추천 칩 → 설명', async () => { await ev(() => { const i = document.querySelector('#tuIn'); i.value = ''; i.dispatchEvent(new Event('input')); }); await shot('tutor-own-photo-suggest'); await click('[data-act=tu-pick]'); await sleep(600); await shot('tutor-own-photo-answer'); return await ev(() => !!document.querySelector('.tu-body .tu-card')); });
  await ev(() => { if (window.TU || document.querySelector('#layer')?.innerHTML) { tutorBack(); closeLayer(); } });
  await tryStep('앨범 사진 → 카드에 없는 단어', async () => { const inp = await page.$('#scanAlbum'); await inp.uploadFile(path.join(__dirname, 'sample.jpg')); await sleep(2200); await page.type('#tuIn', '김밥천국'); await click('#tuForm button[type=submit]'); await sleep(600); await shot('tutor-unknown-word'); const ok = await ev(() => !!document.querySelector('.tu-body .tu-card')); return ok; });
  await ev(() => { closeLayer(); go('scan'); });

  // --- Saved
  await tryStep('탭바: 저장', async () => { await click('nav [data-arg=saved], .tabbar [data-arg=saved]'); return (await route()) === 'saved'; });
  await shot('saved');
  await tryStep('저장: 카드 → 상세 → 저장 해제', async () => { const before = await ev(() => store.bookmarks.length); await click('.grid-item'); await click('[data-act=bm-detail]'); return (await ev(() => store.bookmarks.length)) === before - 1 ? await toastText() : false; });
  await tryStep('저장: 학습 버튼', async () => { await click('.topbar [data-act=start]'); const r = await route(); await ev(() => go('saved')); return r === 'study'; });

  // --- Progress
  await tryStep('탭바: 진행도', async () => { await click('nav [data-arg=progress], .tabbar [data-arg=progress]'); return (await route()) === 'progress'; });
  await shot('progress'); await ev(() => document.querySelector('.page')?.scrollTo(0, 9999)); await shot('progress-bottom');
  await tryStep('진행도: 카테고리 행 → 학습', async () => { await click('.rows .row[data-act=start]'); const r = await route(); await ev(() => go('progress')); return r === 'study'; });

  // --- Settings
  await tryStep('탭바: 설정', async () => { await click('nav [data-arg=settings], .tabbar [data-arg=settings]'); return (await route()) === 'settings'; });
  await shot('settings'); await ev(() => document.querySelector('.page')?.scrollTo(0, 9999)); await shot('settings-bottom'); await ev(() => document.querySelector('.page')?.scrollTo(0, 0));
  for (const v of [30, 20]) await tryStep('카드 수 ' + v, async () => { await click(`[data-act=size][data-arg="${v}"]`); return (await ev(() => store.settings.sessionSize)) === v; });
  for (const k of ['showRoman', 'autoPlay', 'sfx']) await tryStep('스위치 ' + k, async () => { const a = await ev(k => store.settings[k], k); await click(`[data-act=toggle][data-arg=${k}]`); const b = await ev(k => store.settings[k], k); await click(`[data-act=toggle][data-arg=${k}]`); return a !== b; });
  await tryStep('로마자 끄면 정답에서 사라짐', async () => { await click('[data-act=toggle][data-arg=showRoman]'); await ev(() => openDetail('health-001')); const has = await ev(() => !!document.querySelector('.bsheet .ans-rom')); await ev(() => closeLayer()); await click('[data-act=toggle][data-arg=showRoman]'); return !has; });
  await tryStep('목소리: 기기', async () => { await click('[data-act=voice][data-arg=device]'); await shot('settings-voice-device'); return (await ev(() => store.settings.ttsVoice)) === 'device'; });
  await tryStep('목소리: Typecast', async () => { await click('[data-act=voice][data-arg=typecast]'); return (await ev(() => store.settings.ttsVoice)) === 'typecast'; });
  await tryStep('한국어 음성 테스트', async () => { await click('.rows .row[data-act=tts]'); await sleep(300); return true; });
  await tryStep('튜토리얼 다시 보기', async () => { await click('[data-act=replay]'); const r = await route(); await ev(() => go('settings')); return r === 'onboarding'; });
  await tryStep('초기화 → 취소', async () => { await click('[data-act=reset]'); await sleep(300); await shot('settings-reset-dialog'); const b = await page.$$('.dialog button'); await b[0].click(); await sleep(300); return (await ev(() => Object.keys(store.progress).length)) > 0; });
  await tryStep('초기화 → 확인', async () => { await click('[data-act=reset]'); await sleep(300); const b = await page.$$('.dialog button'); await b[1].click(); await sleep(300); const t = await toastText(); return (await ev(() => Object.keys(store.progress).length)) === 0 ? t : false; });
  const other = LANG === 'ko' ? 'en' : 'ko';
  await tryStep('언어 전환 버튼', async () => { await click(`[data-act=lang][data-arg=${other}]`); const l = await ev(() => store.settings.lang); await shot('settings-lang-switched'); await click(`[data-act=lang][data-arg=${LANG}]`); return l === other; });
  await tryStep('탭바: 홈', async () => { await click('nav [data-arg=home], .tabbar [data-arg=home]'); return (await route()) === 'home'; });
  await shot('home-after-reset');

  fs.writeFileSync(path.join(OUT, `log-${LANG}.json`), JSON.stringify(log, null, 1));
  console.log('console:', log.console.slice(0, 20));
  await browser.close();
})().catch(e => { console.error(e); fs.writeFileSync(path.join(OUT, `log-${LANG}.json`), JSON.stringify(log, null, 1)); process.exit(1); });
