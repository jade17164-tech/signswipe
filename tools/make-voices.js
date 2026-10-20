// Makes the Typecast pronunciation file for every card word and saves it to design/audio/typecast/<word>.mp3.
// The app plays it when 설정 → 목소리 → Typecast is chosen and falls back to the browser voice for a missing file.
// The key is read from TYPECAST_API_KEY in the environment or in .env.local (never committed).
//
// Usage:
//   node tools/make-voices.js --list                  print every card word and whether its file exists
//   node tools/make-voices.js --limit 3               make the first 3 words that have no file yet (try this first)
//   node tools/make-voices.js                         make every word that has no file yet
//   node tools/make-voices.js --words 약국,출구        make only these words
//   node tools/make-voices.js --voices                list the Korean-named Typecast voices (free)
// Options: --voice <voice id>, --model <name> (default ssfm-v30), --force (overwrite), --delay <ms> (default 300)
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const OUT = path.join(root, 'design/audio/typecast');
const VOICE = 'tc_691d49ccc47926d741f15913';   // 효은: young-adult e-learning/explainer voice, chosen by the user over 서현

function readKey() {
  if (process.env.TYPECAST_API_KEY) return process.env.TYPECAST_API_KEY.trim();
  const f = path.join(root, '.env.local');
  if (fs.existsSync(f)) {
    const m = fs.readFileSync(f, 'utf8').match(/^\s*TYPECAST_API_KEY\s*=\s*"?([^"\r\n]+)"?/m);
    if (m) return m[1].trim();
  }
  return null;
}
function arg(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  return i < 0 ? fallback : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true);
}
function readWords() {   // the card words, straight from the prototype's CARDS list
  const html = fs.readFileSync(path.join(root, 'design/SignSwipe_prototype.html'), 'utf8');
  const more = html.indexOf('MORE.forEach(');   // the MORE list is pushed onto CARDS right after its definition
  const js = html.slice(html.indexOf('const CARDS = ['), html.indexOf('\n});', more) + 4);
  const cards = new Function(js + '\nreturn CARDS;')();
  return [...new Set(cards.map(c => c.ko))];
}
const fileOf = w => path.join(OUT, w + '.mp3');
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function synth(key, model, voice, text) {
  const res = await fetch('https://api.typecast.ai/v1/text-to-speech', {
    method: 'POST',
    headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, model, voice_id: voice, language: 'kor', output: { audio_format: 'mp3', target_lufs: -14 } }),
  });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error(`${res.status} ${j.message || (typeof j.detail === 'string' ? j.detail : JSON.stringify(j.detail || j)) || res.statusText}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());   // the body is the mp3 itself
  if (buf.length < 1000 || !(buf.toString('ascii', 0, 3) === 'ID3' || buf[0] === 0xff)) throw new Error('response is not an mp3 file');
  return buf;
}

async function main() {
  const words = readWords();
  if (arg('list')) {
    for (const w of words) console.log(`${fs.existsSync(fileOf(w)) ? '✓' : '·'} ${w}`);
    console.log(`${words.filter(w => fs.existsSync(fileOf(w))).length}/${words.length} made`);
    return;
  }
  const key = readKey();
  if (!key) { console.error('TYPECAST_API_KEY is missing. Put TYPECAST_API_KEY=... in .env.local'); process.exit(1); }
  if (arg('voices')) {
    const res = await fetch('https://api.typecast.ai/v3/voices?model=ssfm-v30', { headers: { 'X-API-KEY': key } });
    const list = await res.json();
    for (const v of list.filter(v => v.voice_name && v.voice_name.kor)) console.log(v.voice_id, v.voice_name.kor, v.gender, v.age, (v.use_cases || []).join('/'));
    return;
  }
  const model = arg('model', 'ssfm-v30'), voice = arg('voice', VOICE);
  const force = !!arg('force'), delay = +arg('delay', 300);
  const only = arg('words') ? String(arg('words')).split(',').map(s => s.trim()) : null;
  let todo = (only || words).filter(w => force || !fs.existsSync(fileOf(w)));
  if (arg('limit')) todo = todo.slice(0, +arg('limit'));
  fs.mkdirSync(OUT, { recursive: true });
  console.log(`${todo.length} to make with ${model} / ${voice}`);
  let ok = 0;
  for (const w of todo) {
    try {
      fs.writeFileSync(fileOf(w), await synth(key, model, voice, w));
      ok++; console.log(`✓ ${w}`);
    } catch (e) {
      console.error(`✗ ${w}: ${e.message}`);
      if (/^(400|401|402|403|404|429)\b/.test(e.message)) break;   // bad key/voice or credits used up: every other word would fail the same way
    }
    await sleep(delay);
  }
  console.log(`done: ${ok}/${todo.length}`);
}
main();
