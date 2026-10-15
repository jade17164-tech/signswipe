// Builds docs/image-prompts.md and docs/image-prompts.csv from the card data inside the prototype.
// Usage: node tools/make-image-prompts.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'design/SignSwipe_prototype.html'), 'utf8');
const js = html.slice(html.indexOf('const CATS'), html.indexOf('const byId'));
const m = { exports: {} };
new Function('module', js + '\nmodule.exports={CATS,CARDS,PROMPT_CTX,PHOTO_CREDITS};')(m);
const { CATS, CARDS, PROMPT_CTX, PHOTO_CREDITS } = m.exports;

const OBJECT = { sign: 'sign', notice: 'notice', label: 'package label', menu: 'menu (make this item stand out)' };
function prompt(c) {
  const kind = c.kind || 'sign', ctx = PROMPT_CTX[c.id];
  const base = 'Photorealistic vertical smartphone photo, 9:16 aspect ratio, taken in South Korea. ';
  const tail = ' Natural light, realistic textures, background slightly out of focus, no logos or brand names; any people are turned away or out of focus so no face is recognizable.';
  return base + `Scene: ${ctx}. The Korean text "${c.ko}" is written large, sharp and correctly spelled in Hangul on the ${OBJECT[kind]}, placed in the upper half of the frame. No English translation and no other readable text.` + tail;
}

const hasFile = c => ['.jpg', '.png', '.jpeg', '.webp'].some(ext => fs.existsSync(path.join(root, 'design/photos', c.id + ext)));
const has = c => hasFile(c) || !!PHOTO_CREDITS[c.id];   // own photo file, or a Wikimedia Commons photo
const kindKo = { sign: '간판', menu: '메뉴판', label: '상품 라벨', notice: '안내문' };
let md = `# 카드 이미지 생성 프롬프트 (${CARDS.length}장)

> 이 문서는 \`node tools/make-image-prompts.js\`로 자동 생성돼요. 카드를 고친 뒤 다시 실행하세요. 같은 내용의 CSV: [image-prompts.csv](image-prompts.csv)

## 사용 방법
1. 프롬프트를 이미지 생성 AI(ChatGPT 이미지 생성, Gemini 등)에 붙여 넣어요. 세로 9:16 비율을 고르세요.
2. **한글이 정확한지 꼭 확인해요.** 글자가 틀리면 다시 생성하거나, 글자 없이 만든 뒤 편집 도구로 한글을 넣어요.
3. 만든 이미지를 **저장할 파일명** 그대로 \`design/photos/\` 폴더에 저장해요. 앱이 자동으로 그 사진을 써요.
   - 파일명은 **앞으로 저장할 이름**이에요. 이미지를 넣기 전에는 파일이 없어서 열리지 않는 게 정상이에요.
4. 나중에 직접 찍은 실사진으로 바꿀 때도 같은 파일명으로 덮어쓰면 끝이에요. 자세한 기준은 [photo-guide.md](photo-guide.md)를 보세요.
5. 이미지를 넣은 뒤 이 문서를 다시 만들면 ⬜가 ✅로 바뀌어요.

## 진행 현황 (문서를 만든 시점 기준)
| 카테고리 | 이미지 있음 / 전체 |
|---|---|
${CATS.map(cat => { const cs = CARDS.filter(c => c.cat === cat.id); return `| ${cat.emoji} ${cat.ko} | ${cs.filter(has).length} / ${cs.length} |`; }).join('\n')}
| **합계** | **${CARDS.filter(has).length} / ${CARDS.length}** |
`;
for (const cat of CATS) {
  md += `\n## ${cat.emoji} ${cat.ko} (${cat.name})\n`;
  for (const c of CARDS.filter(x => x.cat === cat.id)) {
    md += `\n### ${has(c) ? '✅' : '⬜'} ${c.id} · ${c.ko} — ${c.en}\n- 종류: ${kindKo[c.kind || 'sign']} · 저장할 파일명: ${c.id}.jpg 또는 .png (design/photos 폴더) · ${hasFile(c) ? '**이미지 있음**' : PHOTO_CREDITS[c.id] ? '**커먼즈 실사진 있음** (직접 찍은 사진으로 바꿀 때만 필요)' : '아직 없음'}\n\n\`\`\`text\n${prompt(c)}\n\`\`\`\n`;
  }
}
fs.writeFileSync(path.join(root, 'docs/image-prompts.md'), md);

const q = s => '"' + String(s).replace(/"/g, '""') + '"';
const csv = ['id,category,kind,korean,english,file,prompt']
  .concat(CARDS.map(c => [c.id, c.cat, c.kind || 'sign', c.ko, c.en, `design/photos/${c.id}.jpg`, prompt(c)].map(q).join(',')))
  .join('\n');
fs.writeFileSync(path.join(root, 'docs/image-prompts.csv'), '﻿' + csv);
console.log('wrote', CARDS.length, 'prompts');
