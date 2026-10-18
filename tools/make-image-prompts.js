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

// What the physical object looks like, so the picture reads as a real sign close-up rather than a street scene
const OBJECT = {
  sign: 'a real Korean shop or facility sign: a backlit acrylic lightbox or projecting sign with a metal frame, mounted on the building',
  notice: 'a real Korean notice sign: an acrylic plate or laminated printed notice fixed to a wall, door or post',
  label: 'a real Korean product label or price tag on a store shelf, shot close up',
  menu: 'a real Korean restaurant menu board on the wall, with this item written larger than the others',
};
/* What makes the place recognisable at a glance, even for someone who cannot read Korean */
const CUES = {
  'food-001':'a snack bar counter at the front with a steaming pan of red tteokbokki, gimbap rolls and fish-cake skewers on display',
  'food-002':'a Korean restaurant entrance with photos of dishes on the window and diners eating at low tables inside',
  'food-003':'a café with an espresso machine and coffee cups visible through the window and small chairs outside',
  'food-004':'a bakery window full of bread loaves and pastries on trays',
  'food-005':'a bubbling pot of red kimchi stew on the table in front of the menu',
  'food-006':'a colourful bowl of bibimbap with vegetables and a fried egg in front of the menu',
  'food-007':'a bowl of cold buckwheat noodles with ice and sliced egg in front of the menu',
  'food-008':'thick pork belly slices sizzling on a table-top grill',
  'food-009':'a box of crispy fried chicken and a glass of beer',
  'food-010':'a self-service water dispenser with stacked metal cups in a restaurant corner',
  'food-011':'takeout containers and paper bags waiting on the counter',
  'food-012':'empty display trays in a shop window where everything has been sold',
  'food-013':'a single portion of food on a plate next to the menu',
  'food-014':'a big flat pan of glossy red tteokbokki at a street stall',
  'food-015':'gimbap rolls sliced on a wooden board',
  'food-016':'an order counter with a cashier and a short queue of customers',
  'food-017':'milk cartons lined up in a convenience-store fridge',
  'food-018':'beer cans and bottles in a convenience-store fridge',
  'transport-001':'a subway station entrance with stairs going down underground and a coloured line-number circle',
  'transport-002':'a subway corridor where people walk towards stairs leading up to the street, with an exit number',
  'transport-003':'a bus shelter with a city bus pulling in and a route map',
  'transport-004':'a line of taxis waiting at a taxi stand',
  'transport-005':'a railway station building with trains and a platform',
  'transport-006':'a subway transfer corridor with coloured line arrows on the floor and walls',
  'transport-007':'a subway platform with glass screen doors and a train arriving',
  'transport-008':'open train doors with passengers stepping off onto the platform',
  'transport-009':'a transit card being tapped on a ticket gate reader',
  'transport-010':'a ticket and card top-up machine in a station',
  'transport-011':'an airport terminal with travellers pulling suitcases and planes visible through the glass',
  'transport-012':'a station timetable board at dawn',
  'transport-013':'a station timetable board late at night',
  'transport-014':'a zebra crossing with a pedestrian traffic light',
  'transport-015':'a large subway route map on a station wall',
  'transport-016':'the rear door of a city bus with the red stop button',
  'transport-017':'a platform direction sign with a train arriving',
  'shopping-001':'a convenience store front with snacks and drinks behind the glass and plastic tables outside',
  'shopping-002':'a traditional market alley with fruit and vegetable stalls',
  'shopping-003':'a shop window full of sale tags with percent numbers',
  'shopping-004':'red spicy ramen packages with chilli pictures on a store shelf',
  'shopping-005':'a lit shop door showing the shop is open for business',
  'shopping-006':'a checkout counter with a cashier, a card reader and shopping baskets',
  'shopping-007':'a receipt printing out at a shop counter',
  'shopping-008':'two products taped together as a free bonus offer on a shelf',
  'shopping-009':'a duty-free shop with cosmetics displays and travellers holding passports',
  'shopping-010':'a customer service desk with returned shopping bags',
  'shopping-011':'a customer service desk where a customer hands back a shoe box',
  'shopping-012':'new products on a shelf marked with a ribbon tag',
  'shopping-013':'a cosmetics shop with shelves of lipsticks and skincare bottles',
  'shopping-014':'a clothing store with a rack of discounted clothes',
  'shopping-015':'an empty shelf space with a tag where a product has run out',
  'shopping-016':'a tray of free food samples on a counter',
  'shopping-017':'a large department store entrance with shoppers carrying bags',
  'health-001':'a pharmacy with a big green cross and shelves of medicine boxes behind the counter',
  'health-002':'a hospital entrance with a red cross, an ambulance parked outside, a person in a wheelchair seen from behind and staff in medical scrubs',
  'health-003':'a hospital emergency entrance at night with an ambulance and flashing lights',
  'health-004':'a clinic in a building with a medical cross and a waiting room seen through the glass',
  'health-005':'a dental clinic with a tooth symbol and a dental chair visible through the window',
  'health-006':'an orthopedic clinic with a bone and joint symbol and a person on crutches',
  'health-007':'a children\'s clinic with cartoon decorations and a parent pushing a stroller',
  'health-008':'a box of cold medicine on a pharmacy counter',
  'health-009':'a box of painkillers on a pharmacy counter',
  'health-010':'a bottle of digestive medicine on a pharmacy counter',
  'health-011':'a box of adhesive bandages on a pharmacy shelf',
  'health-012':'an ambulance with flashing siren lights',
  'health-013':'a police station with a patrol car parked outside',
  'health-014':'a green emergency exit sign with a running figure in a corridor',
  'health-015':'a box of fever-reducing syrup next to a thermometer',
  'health-016':'a food package with a highlighted allergy warning box',
  'health-017':'a red fire extinguisher in a box mounted on a wall',
  'facilities-001':'a public restroom entrance with man and woman pictograms',
  'facilities-002':'a bank branch with ATM machines and customers inside',
  'facilities-003':'a building entrance with open doors and an arrow pointing in',
  'facilities-004':'a men\'s restroom door with a blue man pictogram',
  'facilities-005':'a women\'s restroom door with a red woman pictogram',
  'facilities-006':'elevator doors with call buttons',
  'facilities-007':'a staircase with a handrail',
  'facilities-008':'an elevator floor indicator and floor directory',
  'facilities-009':'a glass door with a pulling-hand icon on the handle',
  'facilities-010':'a glass door with a pushing-hand icon',
  'facilities-011':'a Wi-Fi fan symbol on a café window',
  'facilities-012':'a crossed-out cigarette symbol on a wall',
  'facilities-013':'a fitting room or toilet stall with a red occupied indicator',
  'facilities-014':'a trash bin on a street',
  'facilities-015':'a rope barrier and caution tape with a no-entry symbol',
  'facilities-016':'a parking lot with cars and a large P symbol',
  'facilities-017':'an ATM machine with a screen and card slot',
  'sightseeing-001':'a tourist information booth with a red "i" symbol, maps and brochures',
  'sightseeing-002':'a ticket booth window with a queue of visitors at a tourist site',
  'sightseeing-003':'a museum entrance with exhibition banners',
  'sightseeing-004':'a royal palace gate with a curved tiled roof and guards in traditional costume',
  'sightseeing-005':'an admission price board at a ticket booth',
  'sightseeing-006':'an admission price board with adult and child pictograms',
  'sightseeing-007':'a crossed-out camera symbol in a gallery',
  'sightseeing-008':'an observation deck with a wide city view and coin binoculars',
  'sightseeing-009':'an alley of traditional hanok houses with tiled roofs',
  'sightseeing-010':'a beach with parasols and the sea',
  'sightseeing-011':'a wooden walking trail through trees in a park',
  'sightseeing-012':'a city park with trees, benches and a lawn',
  'sightseeing-013':'a night market with food stalls, lights and steam',
  'sightseeing-014':'an opening-hours board with a clock at a museum entrance',
  'sightseeing-015':'a closed museum gate with a calendar notice',
  'sightseeing-016':'a souvenir shop with keychains, fans and fridge magnets',
  'sightseeing-017':'a decorated photo frame with flowers where visitors pose',
  'stay-001':'a hotel entrance with a revolving door and a luggage cart',
  'stay-002':'a small guesthouse entrance with backpackers and their bags',
  'stay-003':'a hotel reception desk with a bell and key cards',
  'stay-004':'a traveller with a suitcase checking in at a hotel desk',
  'stay-005':'a guest with a suitcase handing back a key card',
  'stay-006':'a hotel corridor with numbered room doors',
  'stay-007':'a hotel breakfast buffet with plates of food',
  'stay-008':'a small inn entrance at night with a lit sign',
  'stay-009':'a coin laundry room with washing machines and dryers',
  'stay-010':'stacked white towels on a shelf',
  'stay-011':'a tap with a red hot-water mark',
  'stay-012':'an air conditioner with a snowflake symbol',
  'stay-013':'an inn building at night with lit windows',
  'stay-014':'a hotel lobby with sofas and a chandelier',
  'stay-015':'colour-coded recycling bins',
  'stay-016':'a general waste bin with a garbage bag',
  'stay-017':'rows of coin lockers in a station',
};
function prompt(c) {
  const kind = c.kind || 'sign', ctx = PROMPT_CTX[c.id];
  return 'A casual snapshot taken with a smartphone by a tourist walking in South Korea, vertical 9:16, not a professional photo. '
    + `Subject: ${OBJECT[kind]}. It fills about 60% of the frame, seen from below at a slight tilt. `
    + `The Korean text "${c.ko}" is the largest text: bold, perfectly spelled Hangul, in the upper half of the frame. `
    + `Anyone, even a foreigner who cannot read Korean, must recognise the place at a glance: in the lower part of the frame show ${CUES[c.id] || ctx}. `
    + 'Add the usual symbol for this kind of place on or next to the sign if there is one (for example a red cross for a hospital, a green cross for a pharmacy, a cup for a cafe, a coloured line-number circle for the subway). '
    + `Setting: ${ctx}. Make it look like a real Korean street: other shop signs crowd the building around it, stacked floor by floor and vertical, but they are out of focus so their text cannot be read; small numbers such as a floor number or a phone number are fine. `
    + 'Everyday imperfection: uneven sunlight, faded colours, dust and stains on the sign, electric wires or pipes, a slightly crooked framing. '
    + 'No English words, no brand logos, no recognizable faces.';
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
