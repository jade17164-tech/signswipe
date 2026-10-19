// Checks the prototype's pronunciation engine against known standard pronunciations.
// Usage: node tools/test-pronounce.js
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'design/SignSwipe_prototype.html'), 'utf8');
const js = html.slice(html.indexOf('const HB = 0xAC00'), html.indexOf('/* Word families'));
const { pronounce, romanizeSound } = new Function(js + '\nreturn {pronounce, romanizeSound};')();

// [written, expected sound, rule the learner should see (optional)]
const CASES = [
  ['약국', '약꾹', 'tense'],
  ['식당', '식땅', 'tense'],
  ['입구', '입꾸', 'tense'],
  ['박물관', '방물관', 'nasal'],
  ['국물', '궁물', 'nasal'],
  ['앞문', '암문', 'nasal'],
  ['정류장', '정뉴장', 'nasal-r'],
  ['종로', '종노', 'nasal-r'],
  ['관람', '괄람', 'liquid'],
  ['신라', '실라', 'liquid'],
  ['설날', '설랄', 'liquid'],
  ['1인분', '이린분', 'liaison'],
  ['음악', '으막', 'liaison'],
  ['앉아', '안자', 'liaison'],
  ['같이', '가치', 'palatal'],
  ['굳이', '구지', 'palatal'],
  ['축하', '추카', 'aspirate'],
  ['백화점', '배콰점', 'aspirate'],
  ['좋다', '조타', 'aspirate'],
  ['놓아', '노아', 'h-drop'],
  ['편의점', '펴니점', 'ui'],
  ['첫차', '첟차', 'final'],
  ['꽃', '꼳', 'final'],
  ['출구', '출구'],
  ['화장실', '화장실'],
  ['버스 정류장', '버스 정뉴장'],
];
const ROMAN = [['약국', 'yak-kkuk'], ['박물관', 'bang-mul-gwan'], ['편의점', 'pyeo-ni-jeom']];

let fail = 0;
for (const [w, want, rule] of CASES) {
  const { pron, rules } = pronounce(w);
  const ruleOk = !rule || rules.some(r => r.id === rule);
  if (pron !== want || !ruleOk) { fail++; console.log(`✗ ${w} → [${pron}] (rules: ${rules.map(r => r.id).join(',') || '-'}), expected [${want}]${rule ? ' with ' + rule : ''}`); }
}
for (const [w, want] of ROMAN) {
  const got = romanizeSound(pronounce(w).pron);
  if (got !== want) { fail++; console.log(`✗ ${w} romanized ${got}, expected ${want}`); }
}
const total = CASES.length + ROMAN.length;
console.log(`${total - fail} / ${total} passed`);
process.exit(fail ? 1 : 0);
