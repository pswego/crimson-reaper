# 비주얼 작업 지시서 (2026-12-29)

**A 와 B 를 모두 끝냈다(2026-12-29).** 남은 것은 `C` 의 다섯 장과, 집행인과 역병의의 내려찍기 두 장이다(B6). 다른 이미지 AI 에 줄 글은 `atk2-prompts.md`.

그림을 새로 받아 넣는 세션(이 PC의 클로드, 브라우저에서 ChatGPT 를 쓸 수 있는 쪽)이 이 문서만 보고 끝까지 갈 수 있게 적었다. 게임 그림을 전부 펼쳐 보고, 모든 화면과 보스 넷, 무기 효과를 찍어서 고른 목록이다. 문제 장면은 `shots/` 의 그림 세 장에 번호로 모았다.

- `shots/code_side.png`: A1~A8, 코드만 고치면 되는 곳
- `shots/screens.png`: B1~B13, 게임 화면에서 본 문제
- `shots/sprites.png`: B3, B6, B9, 그림 낱장에서 본 문제

확인하지 못한 것: 아래 프롬프트는 이 문서를 쓴 세션이 ChatGPT 에 보내 보지 못했다. 이미 잘 나온 프롬프트(`knight-prompt.md`, `dir-prompt.md`)의 문장 틀을 그대로 썼지만, 결과가 다르면 고쳐서 다시 보내고 고친 글을 여기에 남긴다.

## 일하는 순서

1. 최신 `main` 을 받는다. `CLAUDE.md` 와 `game/README.md` 의 '그림(스프라이트) 추가', '픽셀아트 규칙' 을 읽는다.
2. 'A. 코드만 고치면 되는 곳' 을 먼저 끝낸다. 그림이 필요 없으니 한도와 상관없다.
3. 'B. 새 그림' 을 번호 순서대로 한다. 앞 번호일수록 한 장으로 눈에 띄게 좋아진다. 무료 계정은 하루 5장쯤이니, 한도가 차면 받은 그림을 넣는 일을 한다.
4. 항목 하나가 끝날 때마다 아래 확인을 하고, 이 문서의 네모 칸에 표시하고, 커밋해서 `main` 에 푸시한다. 여러 항목을 묶지 않는다.

### ChatGPT 로 그림 받기

- 그림마다 새 채팅을 연다. 적힌 참고 그림을 첨부하고 프롬프트를 통째로 보낸다.
- 받은 그림은 넣기 전에 눈으로 본다: 줄 수와 칸 수, 무기 개수와 모양이 칸마다 같은지, 배경이 체커보드가 아닌지, 글자가 끼지 않았는지. 틀리면 같은 채팅에서 틀린 곳만 짚어 한두 번 다시 부탁한다. 그래도 안 되면 다음 항목으로 가고 이 문서에 적어 둔다.
- 내려받기는 ChatGPT 의 다운로드 버튼으로만 된다. 저장 창의 "저장" 은 사용자가 누른다.
- 해 보고 알게 된 것(2026-12-29): 배경은 처음부터 `flat pure green #00FF00` 으로 부탁한다(투명으로 부탁하면 체커보드가 그려져 온다). 참고 그림의 틀린 칸은 새 그림에도 그대로 따라오니, 몇째 줄 몇째 칸인지 짚어 고쳐 달라고 한다. 여러 탭을 쓰면 쓰다 만 글이 다른 탭 입력창에 남으니 비우고 적는다.
- 받은 원본은 저장소 루트에 적힌 이름으로 두고 바로 커밋한다. 예전 시트는 지우거나 이름을 바꾸지 않는다.

### 화질을 지키는 법

- 원본이 텍셀 하나에 2px 이상이어야 깨끗하다. 지금 보스가 돌덩이처럼 지저분한 까닭은 원본이 텍셀당 1.2px 쯤이기 때문이다. 그래서 큰 적은 한 장에 12칸만 받는다.
- 게임의 색은 48색이고 보라, 분홍, 파랑이 없다. 등급 색은 카드 테두리가 내니 그림에는 넣지 않는다.
- 월드의 그림은 모두 화면에서 텍셀 하나가 2px 다. 1.5배로 키우면 3px 가 되어 튄다. 크게 보여야 하면 배율이 아니라 텍셀 수를 늘린다.
- 등급 이름(pikachu, conan 등)은 글자일 뿐이다. 그 작품의 인물이나 물건을 그리게 하지 않는다.
- `atlas0`, `atlas1` 은 거의 찼다. 아이패드 메모리를 위해 공용 장은 세 장까지만 쓰고, 새 그림으로 바뀐 옛 프레임은 `build.py` 에서 등록을 빼며(원본 PNG 는 둔다), 새 캐릭터 시트는 지금처럼 캐릭터마다 제 장에 담는다.

### 넣은 뒤 확인

1. `game/` 에서 `py -I build.py --preview <임시 폴더>` 로 칸이 제대로 잘렸는지 본다. 그다음 `py -I build.py`.
2. `py -I ../tools/ai-check/pixel_stats.py`: 색 48, 반투명 0.
3. 게임을 띄워 바뀐 화면을 직접 보고, 찍어서 전과 비교한다.
4. `node tools/smoke.js` 통과, `node tools/ai-check/lint.mjs` 의 건수가 고치기 전보다 늘지 않을 것.

## A. 코드만 고치면 되는 곳

- [x] **A1 도전 과제 아이콘이 모기장처럼 보인다.** `10b_achieve.js` 의 `achIcon` 이 아직 못 깬 항목에 격자 점(`dither`)을 덮어서 무슨 그림인지 알 수 없다. 격자를 빼고, 어두운 색으로 미리 다시 칠한 그림을 쓰거나 그림은 그대로 두고 글자만 어둡게 한다.
- [x] **A2 도전 과제의 세로 붉은 줄.** `10b_achieve.js:219` 의 장부 여백 줄이 아이콘과 제목 사이에 끼어 화면이 깨진 것처럼 보인다. 뺀다.
- [x] **A3 해금 알림의 얼굴이 구석에 있다.** `10b_achieve.js:102` 가 발 기준 좌표로 그려서 얼굴이 오른쪽 아래로 밀린다. 얼굴이 칸 가운데 오게 캐릭터마다 맞춘다. 도전 과제 칸의 캐릭터 그림도 같은 문제다. 메뉴 화면에서는 알림이 상점과 캐릭터 칸을 덮으니 오른쪽 아래로 내린다.
- [x] **A4 최고 등급 연출에서 무기 이름이 안 보인다.** `10c_gacha.js` 의 `drawDavidBack` 에서 아래 줄로 달리는 그림이 이름과 설명 글을 덮는다. 달리는 줄을 글 밖으로 옮기거나 글 뒤에 어두운 띠를 깐다.
- [x] **A5 캐릭터 고르는 칸에서 무기 끝이 잘린다.** `10_menus.js` 의 캐릭터 칸이 좁아 흑기사, 집행인, 태엽 인형, 도박꾼의 무기가 테두리에서 끊기고, '숙련 1' 이 머리 위에 겹친다. 몸을 왼쪽으로 옮기고 숙련 글은 그림이 없는 자리로 뺀다.
- [x] **A6 일시정지 화면의 '공격 범위 +0%' 가 창 밖에 떠 있다.** `11_render.js:1020`. 피해 표 창 안으로 넣는다.
- [x] **A7 황금 구울 알림판이 황금 구울을 가린다.** `10f_arcade.js:30` 이 웨이브용 큰 검은 판을 싸움 한가운데 띄운다. 화면 위쪽에 얇은 띠로 띄운다.
- [x] **A8 타이틀에서 기둥이 주인공 머리 뒤에 꽂혀 있다.** `02_sprites.js` 의 `buildWorld` 가 소품을 무작위로 놓는다. 타이틀에서는 주인공 둘레의 소품을 그리지 않는다. B14 를 넣으면 함께 없어진다.
- [x] **A9 묘지기의 깨진 칸을 임시로 가린다.** `sprites.json` 의 `gk` 줄에 `"fix": [[4,3,2],[4,4,5],[5,1,0],[5,2,3],[6,4,5]]` 를 넣으면 겹친 삽날과 머리 둘 달린 삽이 사라진다. 복사본에서 만들어 확인했다. 필살기의 들어 올리는 동작이 빠지니, B9 의 새 시트가 오면 지운다.

## B. 새 그림 (39장)

| 번호 | 무엇 | 장수 | 왜 |
|---|---|---|---|
| B1 | 무기 21종 | 2 | 뽑기 게임인데 무기 그림이 없다. 모두 능력치 아이콘을 빌려 쓴다 |
| B2 | 상자와 아이템 | 1 | 소환 화면의 상자가 보석 파편 더미로 보인다 |
| B3 | 기술 아이콘 25개 | 1 | 줄이면 뭉개져 절반은 못 알아본다. 상점 아이콘까지 같이 좋아진다 |
| B4 | 보스 둘 | 4 | 보스가 모두 한 몸의 색 바꿈이고, 최종 보스는 픽셀이 혼자 크다 |
| B5 | 황금 구울, 돌진 구울, 자폭 박쥐 | 3 | 노란 칠이나 색 바꿈뿐이다 |
| B6 | 앞·대각·뒤 공격 | 10 | 팔 없이 무기만 떠다니고 얼굴을 가린다 |
| B7 | 새 캐릭터 다섯의 옆모습 | 5 | 다른 캐릭터를 다시 칠한 임시본이다 |
| B8 | 새 캐릭터 다섯의 방향 | 5 | 위와 같다 |
| B9 | 광전사, 묘지기, 칼춤꾼 옆모습 | 3 | 무기가 칸마다 생겼다 없어졌다 한다 |
| B10 | 떨어지고 날아가는 무기 효과 | 1 | 종과 망치의 픽셀이 다른 그림의 5배다 |
| B11 | 바닥 | 1 | 네모 칸이 끝없이 되풀이된다 |
| B12 | 배경 소품 | 1 | 네 구역의 소품이 모두 같다 |
| B13 | 오락실 | 1 | 글자와 색칠한 네모뿐이다 |
| B14 | 타이틀 배경 | 1 | 어두운 바닥뿐이다 |

프롬프트의 배경은 투명을 먼저 부탁하고, 안 되면 녹색이다. 둘 다 `strip_bg` 가 처리한다.

### B1 무기 21종

무기고, 소환 결과, 등급 연출이 모두 `WEAPONS`(`10c_gacha.js`)의 `ic` 로 그림을 고르는데, 지금은 `dmg`, `u_crit` 같은 능력치 아이콘이다. 가장 귀한 등급이 나와도 가운데에 조준선이 뜬다.

넣는 법
1. `sprites.json` 의 `icons` 에 두 줄을 더한다. 이 방식은 복사본에서 돌려 보고 `ic_w_*` 와 `ics_w_*` 가 생기는 것을 확인했다.
   - `{"file": "weapons_1.png", "rows": 3, "cols": 4, "ids": ["w_rustyHoe", "w_boneClub", "w_reaper", "w_twinSickle", "w_longScythe", "w_frostHook", "w_leechBlade", "w_emberAxe", "w_chainFlail", "w_moonCleaver", "w_gravebell", "w_millionVolt"]}`
   - `{"file": "weapons_2.png", "rows": 3, "cols": 3, "ids": ["w_moonPestle", "w_wiggleHammer", "w_dawnUmbrella", "w_pocketHammer", "w_rubberScythe", "w_miranHorn", "w_rasengan", "w_cqc", "w_sandevistan"]}`
2. `WEAPONS` 의 `ic` 를 `'w_' + id` 로 바꾼다. 무기 id 와 이름은 바꾸지 않는다(저장 데이터가 쓴다).
3. 등급 연출은 아이콘을 160px 로 키워 픽셀이 굵다. `build.py` 의 `make_icon` 이 `w_` 로 시작하는 것만 48텍셀판 `icb_` 를 하나 더 만들고, `drawIcon`(`02_sprites.js`)이 크기 96px 이상이면 그것을 쓰게 한다.
4. 무기고 21칸, 10+1회 결과, conan 이상의 전체 화면 연출을 눈으로 본다.

- [x] 첨부: `ref_style_items.png`. 받은 파일 이름: `weapons_1.png`

```text
Generate one image: a 2D game sprite sheet, landscape 1536x1024, genuine transparent background (if impossible, one flat pure green #00FF00). REFERENCE: the attached image shows three heroes and four icons of my game. Match exactly that style: the chunky pixels, the near-black outline, the flat colours. SUBJECT: 12 weapon icons for a dark gothic action game. STYLE RULES: true chunky low-resolution pixel art that still reads at 24x24 pixels, 1-pixel near-black outline all around, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no scattered bright pixels, no painterly shading, no glow, no smoke. Use only these colour families: near-black, grey steel, cream bone, brown wood, crimson red, gold and orange, pale teal. No purple, no pink, no blue, no green on the objects. Every weapon lies on the same diagonal, handle at the lower left, head at the upper right, and each one has a clearly different outline. LAYOUT: exactly 3 rows and exactly 4 objects in every row, evenly spaced on an invisible grid of 4 equal columns and 3 equal rows, every one centred in its own cell and filling about 75% of it, wide empty gaps, nothing touching or crossing into a neighbour. ROW 1: (1) a farmer's hoe with a rusty orange-brown iron head and a plain wood handle; (2) a heavy club made of one big cream shin bone, leather wrapped around the grip; (3) a reaper's scythe with one long curved steel blade and a crimson edge, dark wood shaft; (4) two small crossed hand sickles with steel blades. ROW 2: (5) a very long pole scythe, thin shaft, small blade far at the tip, teal cloth tied under the blade; (6) an iron hook on a short chain, covered in pale teal ice crystals; (7) a curved dagger with a round leech-like toothed mouth where the blade starts, crimson blade; (8) a one-handed axe with a black iron head whose edge is glowing orange ember. ROW 3: (9) a flail: wood handle, short chain, spiked steel ball; (10) a huge scythe whose blade is a golden crescent moon with a dark disc in front of it; (11) a war hammer whose head is a golden church bell; (12) a scythe whose blade is a jagged yellow lightning bolt. Do NOT draw text, letters, numbers, frame lines, a checkerboard, shadows, ground or a background scene.
```

- [x] 첨부: `ref_style_items.png`. 받은 파일 이름: `weapons_2.png`

```text
Generate one image: a 2D game sprite sheet, square 1024x1024, genuine transparent background (if impossible, one flat pure green #00FF00). REFERENCE: the attached image shows three heroes and four icons of my game. Match exactly that style: the chunky pixels, the near-black outline, the flat colours. SUBJECT: 9 legendary weapon icons for a dark gothic action game, funny but well made, original designs only, no characters and no faces. STYLE RULES: true chunky low-resolution pixel art that still reads at 24x24 pixels, 1-pixel near-black outline all around, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no scattered bright pixels, no painterly shading, no glow, no smoke. Use only these colour families: near-black, grey steel, cream bone, brown wood, crimson red, gold and orange, pale teal. No purple, no pink, no blue, no green on the objects. LAYOUT: exactly 3 rows and exactly 3 objects in every row, evenly spaced on an invisible grid of 3 equal columns and 3 equal rows, every one centred in its own cell and filling about 75% of it, wide empty gaps, nothing touching or crossing into a neighbour. ROW 1: (1) a big wooden rice-cake mallet with a lump of soft white rice dough stuck to its head; (2) an oversized round red toy mallet with golden yellow end caps, tilted as if it wobbles; (3) a cream envelope closed with a crimson wax seal, two small teal feather wings on its sides. ROW 2: (4) a short fat brass hand cannon with a very wide muzzle, a pale teal ring of pressed air in front of it; (5) a tan leather boxing glove on a long stretched rubber band coiled like a spring; (6) one huge spiral horn of cream bone with a golden ring at its base. ROW 3: (7) a ball of pale teal wind twisted into a tight spiral, with a white core; (8) a pair of black fingerless combat gloves with steel knuckle plates; (9) a short curved black blade followed by three offset copies of itself in teal, yellow and red, like afterimages. Do NOT draw text, letters, numbers, frame lines, a checkerboard, shadows, ground or a background scene.
```

받은 `weapons_1.png` 의 1번(녹슨 괭이)이 도끼처럼 생겼다. 괭이만 따로 받는다. 파일을 루트에 두고 빌드하면 그 칸만 바뀐다.

- [x] 첨부: `ref_style_items.png`. 받은 파일 이름: `weapon_hoe.png`

```text
Generate one image: ONE single game icon, square 1024x1024, background one flat pure green #00FF00. REFERENCE: the attached image shows three heroes and four icons of my game. Match exactly that style: the chunky pixels, the near-black outline, the flat colours. SUBJECT: an old farmer's hoe, a garden tool and NOT an axe: one long thin straight wooden handle on a diagonal from the lower left to the upper right, and at its top a FLAT narrow rectangular iron plate that bends back at a right angle to the handle like the digit 7, the plate pointing down to the right, rusty orange-brown with chipped lower edge. STYLE RULES: true chunky low-resolution pixel art that still reads at 24x24 pixels, 1-pixel near-black outline all around, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no glow. The hoe is centred and fills about 75% of the image. Do NOT draw text, a frame, shadows, ground or a second object.
```

### B2 상자와 아이템

같은 상자를 소환 화면(크게), 보스 상자, 바닥의 상자가 함께 쓴다. 넣는 법: `sprites.json` 의 `items` 파일 이름만 `items_v2.png` 로 바꾼다. 칸 순서(닫힌 상자, 열린 상자, 회복 구슬, 자석)가 같아서 코드는 그대로다. 소환 화면의 검은 타원 받침도 함께 보고, 새 상자와 어울리지 않으면 돌 제단으로 바꾼다.

- [x] 첨부: `ref_style_items.png`, 고칠 그림으로 루트의 `items.png`. 받은 파일 이름: `items_v2.png`

```text
Generate one image: a 2D game sprite sheet, square 1024x1024, genuine transparent background (if impossible, one flat pure green #00FF00). REFERENCE: the first attached image shows three heroes and four icons of my game. Match exactly that style: the chunky pixels, the near-black outline, the flat colours. (The second attached image is my current item sheet, the one to redraw: keep the same four items in the same cells, but not its noisy texture.) SUBJECT: 4 items of a dark gothic action game. STYLE RULES: true chunky low-resolution pixel art that still reads at 24x24 pixels, 1-pixel near-black outline all around, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no scattered bright pixels, no painterly shading, no glow, no smoke. Use only these colour families: near-black, grey steel, cream bone, brown wood, crimson red, gold and orange, pale teal. No purple, no pink, no blue, no green on the objects. The objects must read by their OUTLINE and by big flat planes, not by many small jewels. LAYOUT: exactly 2 rows and exactly 2 objects in every row, evenly spaced on an invisible grid of 2 equal columns and 2 equal rows, every one centred in its own cell and filling about 75% of it, wide empty gaps, nothing touching or crossing into a neighbour. TOP LEFT: a CLOSED treasure chest seen slightly from above, three-quarter front view: simple box of dark crimson wood, a rounded lid, three wide plain gold bands, one big gold skull lock in the middle, clearly a chest at first sight, with a lighter wood top so it stands out on a black background. TOP RIGHT: the SAME chest at the same size and position, lid thrown wide open, a solid golden light and a few big gold coins inside, no fire. BOTTOM LEFT: a round healing orb of crimson glass in a thin gold ring, one white highlight. BOTTOM RIGHT: a horseshoe magnet, crimson body with two steel tips, a small drop of blood between the tips. Do NOT draw text, letters, numbers, frame lines, a checkerboard, shadows, ground or a background scene.
```

### B3 기술 아이콘 25개

레벨업 카드, 상점, 도전 과제, 싸움 화면의 기술 칸에 모두 쓰인다. 넣는 법: `sprites.json` 의 `icons` 첫 줄에서 파일 이름만 `icons_v2.png` 로 바꾼다. 상점의 금빛 아이콘(`SHOP_ICONS`)은 여기서 자동으로 다시 칠해진다. 24텍셀판과 16텍셀판을 둘 다 본다.

- [x] 첨부: 루트의 `icons.png` 먼저, 그다음 `ref_style_items.png`. 받은 파일 이름: `icons_v2.png`

```text
Generate one image: a 2D game sprite sheet, square 1024x1024, genuine transparent background (if impossible, one flat pure green #00FF00). REFERENCES: the FIRST attached image is my current sheet of 25 skill icons: keep the ORDER and the idea of every icon. The SECOND attached image is the STYLE to match exactly: chunky pixels, near-black outline, flat colours. SUBJECT: redraw all 25 icons as simple bold objects. The current ones are too detailed and turn into mud when shrunk. STYLE RULES: true chunky low-resolution pixel art that still reads at 24x24 pixels, 1-pixel near-black outline all around, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no scattered bright pixels, no painterly shading, no glow, no smoke. Use only these colour families: near-black, grey steel, cream bone, brown wood, crimson red, gold and orange, pale teal. No purple, no pink, no blue, no green on the objects. One single object per icon, a bold outline shape that is recognisable at 16x16 pixels. LAYOUT: exactly 5 rows and exactly 5 icons in every row, evenly spaced on an invisible grid of 5 equal columns and 5 equal rows, every one centred in its own cell and filling about 75% of it, wide empty gaps, nothing touching or crossing into a neighbour. ROW 1: a butcher's cleaver with a red edge; three curved wind strokes around a small blade; a red crosshair; one wide-open bloodshot eye; a red ox heart. ROW 2: a leather boot with a white wing; a wide crimson crescent slash; an hourglass with red sand; a skull on fire; two white fangs with a drop of blood. ROW 3: a steel shield with a red cross; a red horseshoe magnet with steel tips; a golden third eye in a diamond; a clenched fist in a black glove; a heavy square hammer with impact lines. ROW 4: a flying crescent blade wave; a scythe; a red lightning bolt; a guillotine with a slanted steel blade; a bursting red explosion star. ROW 5: two identical hooded figures, one dark and one pale teal; a dagger with three speed lines; a bubbling dark red pool; a crown of black thorns; a steel bear trap with a red centre. Do NOT draw text, letters, numbers, frame lines, a checkerboard, shadows, ground or a background scene.
```

### B4 보스 둘

웨이브 5, 10, 15, 20 의 보스가 모두 같은 몸이다. 웨이브 20 은 돌색으로 바꿔 1.5배로 키운 것이라 픽셀이 혼자 3px 다. 웨이브 5 의 파문 기사는 지금 그림을 그대로 쓰고, 10과 15(성기사단장)는 단장 시트, 20과 35(총장)는 총장 시트를 쓴다.

넣는 법
1. `build.py` 에 칸을 읽는 순서대로 6칸씩 `walk`, `atk`, `dash`, `death` 로 나누는 함수를 만든다. 파일 두 장, 한 장에 4칸 3줄이다. `strip_bg`, `sheet_rows(G, 3)`, `pixelate`, 걷기는 `register_x` 를 쓴다. 키는 총장 150텍셀, 단장 125텍셀쯤(지금 보스가 115). `sprites.json` 에 `mobs` 목록을 새로 두면 B5 도 같은 함수로 넣을 수 있다.
2. 이름은 총장 `knightF_*`, 단장 `knightC_*`. `05_enemies.js` 의 `BOSS_TIERS`, `END_BOSSES` 에서 `skin: 'F'`, `skin: 'C'` 로 적으면 `skinAnim` 이 알아서 고른다. 단장의 `tint: 'red'` 는 빼고, 두 번째와 세 번째 목숨의 금빛 테두리(`tint: 'gold'`)는 남긴다.
3. 총장은 그림 자체가 크므로 `drawEnemy` 와 `drawShade`(`11_render.js`)에서 `bt.scale` 로 다시 키우지 않는다. 맞는 범위(`boss.r`, `hgt`)의 배율은 그대로 둔다. 밸런스가 바뀌면 안 된다.
4. `node tools/balance/boss.js` 의 값이 전과 같은지 보고, 공격 그림의 넷째 칸이 실제로 맞는 순간에 나오는지 본다.

- [x] 첨부: `ref_bosses_v2.png`. 받은 파일 이름: `boss_final_1.png`

```text
Generate one image: a 2D game sprite sheet, landscape 1536x1024, genuine transparent background (if impossible, one flat pure green #00FF00). REFERENCE: the TOP row of the attached image shows three heroes of my game and is the STYLE to match exactly. The BOTTOM row shows the current enemies: they are too noisy and rocky, so do not copy their texture. SUBJECT: one boss, the grand master, the final boss. STYLE RULES: true chunky low-resolution pixel art, heavy stylised body with a large head (one quarter of total height), 1-pixel near-black outline, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no scattered bright pixels, no painterly shading, no glow, no purple, no green. About 16 colours. He must look clean and readable at 150 pixels tall and be recognisable by the outline alone. DESIGN, identical in every frame: the grand master of a fallen holy order: a tall old knight in smooth plates of pale bone-white armour with wide gold trim, a closed white helmet with a tall five-pointed golden crown and two glowing red eye slits, a long torn crimson cape, and one gigantic straight two-handed sword with a cream-white blade and a gold crossguard. LAYOUT: exactly 3 rows and exactly 4 frames in every row, evenly spaced on an invisible grid of 4 equal columns and 3 equal rows, every one centred in its own cell and filling about 75% of it, wide empty gaps, nothing touching or crossing into a neighbour. Reading order is left to right, top to bottom, 12 frames: frames 1-6 are a slow heavy WALK cycle with clear left and right steps; frames 7-12 are ONE ATTACK: 7 ready, 8 raising the weapon, 9 weapon at its highest point overhead, 10 full-force strike stretched out to the right, 11 weapon low after the blow, 12 back to ready. Side view facing RIGHT in every frame, same character size in every frame, feet on the same baseline within each row, the whole weapon inside its cell. Do NOT draw slash trails, magic, dust, blood, shadows, ground, text, numbers, frame lines or a checkerboard.
```

- [x] 첨부: `ref_bosses_v2.png` 와 방금 받은 `boss_final_1.png`. 받은 파일 이름: `boss_final_2.png`

```text
Generate one image: a 2D game sprite sheet, landscape 1536x1024, genuine transparent background (if impossible, one flat pure green #00FF00). REFERENCE: the TOP row of the attached image shows three heroes of my game and is the STYLE to match exactly. Its BOTTOM row shows the current enemies: they are too noisy and rocky, so do not copy their texture. The SECOND attached image is the first sheet of this boss: draw THE SAME character, same size, same crown, same armour, same cape, same sword. SUBJECT: one boss, the grand master, the final boss. STYLE RULES: true chunky low-resolution pixel art, heavy stylised body with a large head (one quarter of total height), 1-pixel near-black outline, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no scattered bright pixels, no painterly shading, no glow, no purple, no green. About 16 colours. He must look clean and readable at 150 pixels tall and be recognisable by the outline alone. DESIGN, identical in every frame: the grand master of a fallen holy order: a tall old knight in smooth plates of pale bone-white armour with wide gold trim, a closed white helmet with a tall five-pointed golden crown and two glowing red eye slits, a long torn crimson cape, and one gigantic straight two-handed sword with a cream-white blade and a gold crossguard. LAYOUT: exactly 3 rows and exactly 4 frames in every row, evenly spaced on an invisible grid of 4 equal columns and 3 equal rows, every one centred in its own cell and filling about 75% of it, wide empty gaps, nothing touching or crossing into a neighbour. Reading order is left to right, top to bottom, 12 frames: frames 1-6 are a CHARGE: 1 crouching low, 2-6 rushing to the right with the body bent forward, the weapon in front and the cape trailing; frames 7-12 are his DEATH, the weapon is NEVER raised: 7 hit and staggering backwards with the weapon hanging down, 8 dropped to one knee with the head bowed, 9 on both knees leaning on the weapon planted upright in the ground, 10 falling forward with the weapon slipping out of his hands, 11 lying flat face down with the weapon beside him, 12 the same lying pose, still. Side view facing RIGHT in every frame, same character size in every frame, feet on the same baseline within each row, the whole weapon inside its cell. Do NOT draw slash trails, magic, dust, blood, shadows, ground, text, numbers, frame lines or a checkerboard.
```

- [x] 첨부: `ref_bosses_v2.png`. 받은 파일 이름: `boss_commander_1.png`

```text
Generate one image: a 2D game sprite sheet, landscape 1536x1024, genuine transparent background (if impossible, one flat pure green #00FF00). REFERENCE: the TOP row of the attached image shows three heroes of my game and is the STYLE to match exactly. The BOTTOM row shows the current enemies: they are too noisy and rocky, so do not copy their texture. SUBJECT: one boss, the commander, a mid-game boss. STYLE RULES: true chunky low-resolution pixel art, heavy stylised body with a large head (one quarter of total height), 1-pixel near-black outline, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no scattered bright pixels, no painterly shading, no glow, no purple, no green. About 16 colours. He must look clean and readable at 150 pixels tall and be recognisable by the outline alone. DESIGN, identical in every frame: the commander of a fallen holy order: a broad knight in smooth dark steel plate with a big crimson tabard and a golden cross on the chest, a winged steel helmet with a red plume and one red eye slit, a short crimson cape, and one long halberd with a wide steel axe head. LAYOUT: exactly 3 rows and exactly 4 frames in every row, evenly spaced on an invisible grid of 4 equal columns and 3 equal rows, every one centred in its own cell and filling about 75% of it, wide empty gaps, nothing touching or crossing into a neighbour. Reading order is left to right, top to bottom, 12 frames: frames 1-6 are a slow heavy WALK cycle with clear left and right steps; frames 7-12 are ONE ATTACK: 7 ready, 8 raising the weapon, 9 weapon at its highest point overhead, 10 full-force strike stretched out to the right, 11 weapon low after the blow, 12 back to ready. Side view facing RIGHT in every frame, same character size in every frame, feet on the same baseline within each row, the whole weapon inside its cell. Do NOT draw slash trails, magic, dust, blood, shadows, ground, text, numbers, frame lines or a checkerboard.
```

- [x] 첨부: `ref_bosses_v2.png` 와 방금 받은 `boss_commander_1.png`. 받은 파일 이름: `boss_commander_2.png`

```text
Generate one image: a 2D game sprite sheet, landscape 1536x1024, genuine transparent background (if impossible, one flat pure green #00FF00). REFERENCE: the TOP row of the attached image shows three heroes of my game and is the STYLE to match exactly. Its BOTTOM row shows the current enemies: they are too noisy and rocky, so do not copy their texture. The SECOND attached image is the first sheet of this boss: draw THE SAME character, same size, same winged helmet, same plume, same tabard, same cape, same halberd. SUBJECT: one boss, the commander, a mid-game boss. STYLE RULES: true chunky low-resolution pixel art, heavy stylised body with a large head (one quarter of total height), 1-pixel near-black outline, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no scattered bright pixels, no painterly shading, no glow, no purple, no green. About 16 colours. He must look clean and readable at 150 pixels tall and be recognisable by the outline alone. DESIGN, identical in every frame: the commander of a fallen holy order: a broad knight in smooth dark steel plate with a big crimson tabard and a golden cross on the chest, a winged steel helmet with a red plume and one red eye slit, a short crimson cape, and one long halberd with a wide steel axe head. LAYOUT: exactly 3 rows and exactly 4 frames in every row, evenly spaced on an invisible grid of 4 equal columns and 3 equal rows, every one centred in its own cell and filling about 75% of it, wide empty gaps, nothing touching or crossing into a neighbour. Reading order is left to right, top to bottom, 12 frames: frames 1-6 are a CHARGE: 1 crouching low, 2-6 rushing to the right with the body bent forward, the weapon in front and the cape trailing; frames 7-12 are his DEATH, the weapon is NEVER raised: 7 hit and staggering backwards with the weapon hanging down, 8 dropped to one knee with the head bowed, 9 on both knees leaning on the weapon planted upright in the ground, 10 falling forward with the weapon slipping out of his hands, 11 lying flat face down with the weapon beside him, 12 the same lying pose, still. Side view facing RIGHT in every frame, same character size in every frame, feet on the same baseline within each row, the whole weapon inside its cell. Do NOT draw slash trails, magic, dust, blood, shadows, ground, text, numbers, frame lines or a checkerboard.
```

### B5 황금 구울, 돌진 구울, 자폭 박쥐

황금 구울은 보통 구울에 노란 칠을 덮은 것이라 얼굴도 몸도 안 보인다. 나머지 둘은 색만 바꿨다.

넣는 법: B4 의 함수로 `ghoulG`(`walk` 6, `death` 6), `ghoulC` 와 `batX`(`walk` 6, `atk` 6, `death` 6, `hurt` 2)를 만든다. 키는 황금 구울 64텍셀, 돌진 구울 50텍셀, 박쥐 몸 32텍셀쯤. 새 시트가 있으면 `ramp_swap` 을 건너뛴다. 황금 구울은 `ghoulG_hurt` 와 `ghoulG_atk` 자리에 걷기 첫 칸을 넣어 두고(없으면 보통 구울 그림이 나온다), `skinAnim` 이 `e.gold` 일 때 `ghoulG` 를 고르게 하고, `drawEnemy` 의 1.5배와 금칠 두 줄(`atlasGold`)을 뺀다. 박쥐는 떠 있으니 기준점을 발이 아니라 가운데로 잡는다.

- [x] 첨부: `ref_enemies_v3.png`. 받은 파일 이름: `mob_golden.png`

```text
Generate one image: a 2D game sprite sheet, landscape 1536x1024, genuine transparent background (if impossible, one flat pure green #00FF00). REFERENCE: the TOP row of the attached image shows three heroes of my game and the MIDDLE row its basic monsters: this is the STYLE to match exactly. The BOTTOM row shows monsters that are only recoloured copies: replace them with a design of their own. SUBJECT: one small monster, a golden treasure ghoul that runs away from the player. STYLE RULES: true chunky low-resolution pixel art, chibi with a big round head (one third of total height), short simple body, 1-pixel near-black outline, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no scattered bright pixels, no painterly shading, no glow, no purple, no green. About 16 colours. It must read clearly at 50 pixels tall and be recognisable by the outline alone, clearly different from the basic monsters. DESIGN, identical in every frame: a small hunched ghoul made of shiny solid gold with a big round golden skull head, black eye holes, a huge bulging brown loot sack on its back overflowing with gold coins and one red gem, short legs. Gold has 3 flat tones: dark bronze, gold, pale yellow. LAYOUT: exactly 3 rows and exactly 4 frames in every row, evenly spaced on an invisible grid of 4 equal columns and 3 equal rows, every one centred in its own cell and filling about 75% of it, wide empty gaps, nothing touching or crossing into a neighbour. Reading order is left to right, top to bottom: frames 1-6 running away in panic, sack bouncing, 6 distinct leg poses; frames 7-12 death: hit, sack bursting, falling, then lying flat among a few coins in frames 11 and 12. Side view facing RIGHT in every frame, same size in every frame, feet on the same baseline within each row. Do NOT draw motion effects, dust, blood, shadows, ground, text, numbers, frame lines or a checkerboard.
```

- [x] 첨부: `ref_enemies_v3.png`. 받은 파일 이름: `mob_charger.png`

```text
Generate one image: a 2D game sprite sheet, portrait 1024x1536, genuine transparent background (if impossible, one flat pure green #00FF00). REFERENCE: the TOP row of the attached image shows three heroes of my game and the MIDDLE row its basic monsters: this is the STYLE to match exactly. The BOTTOM row shows monsters that are only recoloured copies: replace them with a design of their own. SUBJECT: one small monster, a charging ghoul. STYLE RULES: true chunky low-resolution pixel art, chibi with a big round head (one third of total height), short simple body, 1-pixel near-black outline, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no scattered bright pixels, no painterly shading, no glow, no purple, no green. About 16 colours. It must read clearly at 50 pixels tall and be recognisable by the outline alone, clearly different from the basic monsters. DESIGN, identical in every frame: a stocky ghoul with a rusty orange iron bucket helmet that has one thick ram horn on the front, a dark brown hunched body, heavy shoulders, big fists, orange eyes. LAYOUT: exactly 5 rows and exactly 4 frames in every row, evenly spaced on an invisible grid of 4 equal columns and 5 equal rows, every one centred in its own cell and filling about 75% of it, wide empty gaps, nothing touching or crossing into a neighbour. Reading order is left to right, top to bottom: frames 1-6 walking; frames 7-12 attack: 7 scraping the ground with one foot, 8 head lowered, 9-11 charging head first, 12 skidding to a stop; frames 13-18 death: hit, falling, lying flat in 17 and 18; frames 19-20 being hit, leaning back. Side view facing RIGHT in every frame, same size in every frame, feet on the same baseline within each row. Do NOT draw motion effects, dust, blood, shadows, ground, text, numbers, frame lines or a checkerboard.
```

- [x] 첨부: `ref_enemies_v3.png`. 받은 파일 이름: `mob_bomber.png`

```text
Generate one image: a 2D game sprite sheet, portrait 1024x1536, genuine transparent background (if impossible, one flat pure green #00FF00). REFERENCE: the TOP row of the attached image shows three heroes of my game and the MIDDLE row its basic monsters: this is the STYLE to match exactly. The BOTTOM row shows monsters that are only recoloured copies: replace them with a design of their own. SUBJECT: one small monster, an exploding bat. STYLE RULES: true chunky low-resolution pixel art, chibi with a big round head (one third of total height), short simple body, 1-pixel near-black outline, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no scattered bright pixels, no painterly shading, no glow, no purple, no green. About 16 colours. It must read clearly at 50 pixels tall and be recognisable by the outline alone, clearly different from the basic monsters. DESIGN, identical in every frame: a fat round bat whose belly is a swollen pale teal sac glowing from inside, small dark teal wings, yellow eyes, a short burning fuse tail with an orange tip. LAYOUT: exactly 5 rows and exactly 4 frames in every row, evenly spaced on an invisible grid of 4 equal columns and 5 equal rows, every one centred in its own cell and filling about 75% of it, wide empty gaps, nothing touching or crossing into a neighbour. Reading order is left to right, top to bottom: frames 1-6 flying with clear wing beats: up, middle, down, middle; frames 7-12 attack: hovering while the belly swells bigger and brighter every frame; frames 13-18 death: hit, falling, deflated flat on the ground in 17 and 18; frames 19-20 being hit. Side view facing RIGHT in every frame, same size in every frame, feet on the same baseline within each row. Do NOT draw motion effects, dust, blood, shadows, ground, text, numbers, frame lines or a checkerboard.
```

### B6 앞·대각·뒤 공격

지금은 `dir_attack.py` 가 선 자세에 무기만 각도대로 붙인다. 그래서 팔이 없고, 칼날이 얼굴을 지나가거나 뒤통수에서 솟는다. 게임의 절반은 위아래로 싸우는 장면이라 자주 보인다.

캐릭터마다 두 장(가로 베기, 내려찍기)이다. **주인공 두 장부터 넣어 보고**, 지금보다 확실히 나을 때만 나머지를 한다. 낫지 않으면 멈추고 이 문서에 적는다.

아래 두 프롬프트에서 `HERO:` 뒤만 표의 설명으로 바꾼다.

| 캐릭터 | 첨부 | 받은 파일 이름 | HERO |
|---|---|---|---|
| reaper | `ref_atk_reaper.png` | `char_reaper_atk1.png`, `char_reaper_atk2.png` | a boy with messy silver-white hair and red eyes, long black coat with a torn crimson lining, holding ONE slim straight sword with a light grey steel blade and a dark handle |
| berserker | `ref_atk_berserker.png` | `char_berserker_atk1.png`, `char_berserker_atk2.png` | a berserker under a brown bear-head hood with red eyes, short crimson cape, brown leather body, holding TWO short axes with round steel blades, one in each hand, in every frame |
| gravekeeper | `ref_atk_gravekeeper.png` | `char_gravekeeper_atk1.png`, `char_gravekeeper_atk2.png` | a gravekeeper in a blue-grey hooded robe with two round white eyes in a black face, small lantern on the belt, holding ONE long grave shovel with a steel head at one end only |
| dancer | `ref_atk_dancer.png` | `char_dancer_atk1.png`, `char_dancer_atk2.png` | a girl with long black hair, a crimson bow at the back of the head, white face mask below red eyes, dark clothes with a crimson sash, holding TWO short curved knives, one in each hand, in every frame |
| knight | `ref_atk_knight.png` | `char_knight_atk1.png`, `char_knight_atk2.png` | a small stocky knight in blue-grey plate armour, round helmet with two black horns and one red eye, crimson cape, holding ONE broad sword with a gold crossguard |
| headsman | `ref_atk_headsman.png` | `char_headsman_atk1.png`, `char_headsman_atk2.png` | an executioner in a tall pointed dark blood-red hood covering the whole head, black face opening with two round yellow eyes, short blood-red robe with a brown leather belt, small dark red cape, dark boots, holding ONE short-handled axe with a big broad silver steel blade |
| plague | `ref_atk_plague.png` | `char_plague_atk1.png`, `char_plague_atk2.png` | a plague doctor with a wide-brimmed flat black hat, dark brown leather hood, long curved ivory beak mask with round teal eye lenses, long very dark brown coat with teal lining at the hem, holding ONE short silver bone saw; the other hand is an empty dark glove |
| doll | `ref_atk_doll.png` | `char_doll_atk1.png`, `char_doll_atk2.png` | a clockwork porcelain doll with a big round head, short ivory bob hair, pale face, slate-grey cape, ivory jointed arms, a big golden wind-up key in the middle of the back, holding ONE straight ivory sword with a wide flat blade |
| gambler | `ref_atk_gambler.png` | `char_gambler_atk1.png`, `char_gambler_atk2.png` | a fox gambler with wild orange hair and two big fox ears, a white fox mask with red markings tilted on the forehead, pale face, dark grey jacket over a cream shirt, one big fluffy orange tail with a cream tip, holding ONE short curved cream-white sabre with a brown grip |
| witch | `ref_atk_witch.png` | `char_witch_atk1.png`, `char_witch_atk2.png` | a young witch with a big navy blue pointed hat with a bent tip and a teal band, very long reddish-brown hair, pale face, short navy blue dress, dark boots, holding ONE short dark wood wand with a round red gem on top |

- [x] 주인공 - [x] 광전사 - [x] 묘지기 - [x] 칼춤꾼 - [x] 흑기사
- [x] 태엽 인형 - [x] 여우 도박꾼 - [x] 마녀 - [ ] 집행인(첫째 장만) - [ ] 역병의(첫째 장만)

새 다섯은 2026-12-29 에 더했다. 집행인과 역병의는 첫째 장만 받고 한도가 찼다(2027-01-05 에 풀린다). 3타도 첫째 장의 칸으로 만들어 두었다. 둘째 장 `char_headsman_atk2.png`, `char_plague_atk2.png` 가 오면 `sprites.json` 의 `atk` 에 더하고 `take` 에서 `atk3_` 로 시작하는 줄을 지운다. 집행인은 뒤를 치는 줄의 도끼가 아래를 향해 와서 뒤대각 줄을 대신 쓴다(`take` 의 `row`).

주인공 두 장은 지금보다 확실히 나아서(2026-12-29) 나머지 넷도 받는다. 주인공 그림에서 앞·뒤 줄의 칼이 옆으로 누워, 아래 두 프롬프트에 무기 방향 문장을 더했다.

첫째 장, 가로 베기:

```text
Generate one image: a 2D game sprite sheet, landscape 1536x1024, background one flat pure green #00FF00. REFERENCE: the attached image is my game hero. TOP row: side view, standing and attacking. BOTTOM row: the same hero standing, seen from the front, three-quarter front, three-quarter back and back. Draw THE SAME HERO, same proportions, same colours, same chunky pixel size, 1-pixel near-black outline, 3 flat tones per material. HERO: (캐릭터 설명). ACTION in every row: one wide HORIZONTAL SLASH: frame 1 standing upright and ready, frame 2 weapon drawn far back over one shoulder, frame 3 weapon swinging, frame 4 full-force strike with both arms stretched out in the facing direction; in frames 3, 4 and 5 the weapon points the way the hero is attacking: Row 1 straight DOWN toward the bottom of the image, Row 2 down-right, Row 3 up-right, Row 4 straight UP toward the top of the image, never sideways; frame 5 follow-through on the other side of the body, frame 6 returning to ready. LAYOUT: exactly 4 rows and exactly 6 frames in every row, evenly spaced on an invisible grid of 6 equal columns and 4 equal rows, wide empty gaps, nothing touching or crossing into a neighbour. Row 1: attacking TOWARD THE CAMERA (front view, face visible). Row 2: attacking DIAGONALLY DOWN-RIGHT (three-quarter front view). Row 3: attacking DIAGONALLY UP-RIGHT (three-quarter BACK view, no face). Row 4: attacking AWAY FROM THE CAMERA (full BACK view, no face). IMPORTANT: both arms and hands are clearly drawn and really hold the weapon in every frame; the weapon never covers the face; the weapon keeps the same length and shape in all 24 frames. Same character size in every frame, feet on the same baseline within each row, body centred in its cell. Do NOT draw side views, slash trails, motion effects, dust, shadows, ground, text, arrows, numbers, frame lines or a checkerboard.
```

둘째 장, 내려찍기:

```text
Generate one image: a 2D game sprite sheet, landscape 1536x1024, background one flat pure green #00FF00. REFERENCE: the attached image is my game hero. TOP row: side view, standing and attacking. BOTTOM row: the same hero standing, seen from the front, three-quarter front, three-quarter back and back. Draw THE SAME HERO, same proportions, same colours, same chunky pixel size, 1-pixel near-black outline, 3 flat tones per material. HERO: (캐릭터 설명). ACTION in every row: one heavy OVERHEAD CHOP: frame 1 standing upright and ready, frame 2 weapon raised high above the head with both hands, frame 3 leaning back at the highest point, frame 4 weapon coming down in the facing direction, frame 5 full-force hit, knees bent; in frames 4 and 5 the weapon points the way the hero is attacking: Row 1 straight DOWN, Row 2 down-right, Row 3 up-right, Row 4 straight UP, never sideways. In rows 3 and 4 the hero hits something FAR AWAY behind the top edge of the image, so in frames 4 and 5 both arms and the weapon are stretched toward the TOP of the image, the weapon tip above the head, never toward the ground; frame 6 pulling it back up. LAYOUT: exactly 4 rows and exactly 6 frames in every row, evenly spaced on an invisible grid of 6 equal columns and 4 equal rows, wide empty gaps, nothing touching or crossing into a neighbour. Row 1: attacking TOWARD THE CAMERA (front view, face visible). Row 2: attacking DIAGONALLY DOWN-RIGHT (three-quarter front view). Row 3: attacking DIAGONALLY UP-RIGHT (three-quarter BACK view, no face). Row 4: attacking AWAY FROM THE CAMERA (full BACK view, no face). IMPORTANT: both arms and hands are clearly drawn and really hold the weapon in every frame; the weapon never covers the face; the weapon keeps the same length and shape in all 24 frames. Same character size in every frame, feet on the same baseline within each row, body centred in its cell. Do NOT draw side views, slash trails, motion effects, dust, shadows, ground, text, arrows, numbers, frame lines or a checkerboard.
```

넣는 법: 다섯 캐릭터의 파일 이름을 `sprites.json` 의 `dirs` 에 `atk` 로 적는다. 적힌 장이 다 있어야 쓴다.
둘째 타는 첫째 장에서 만든다(앞과 뒤는 좌우로 뒤집고, 대각은 칸 순서를 거꾸로). 판정은 1·2타가 셋째 칸, 3타가 셋째와 넷째 칸이다. 그 순간에 칼을 뻗은 그림이 오지 않으면 `take` 로 칸을 바꾼다(주인공의 `take` 참고).

### B7 새 캐릭터 다섯의 옆모습

집행인, 역병의, 태엽 인형, 여우 도박꾼, 마녀. 프롬프트와 첨부 그림은 `hero-prompts.md` 에 다 있다. 받은 파일 이름도 거기 적힌 대로 한다.

- [x] 집행인 - [x] 역병의 - [x] 태엽 인형 - [x] 여우 도박꾼 - [x] 마녀

### B8 새 캐릭터 다섯의 방향

옆모습이 정해지면 그 시트의 선 자세 1칸과 달리기 2칸으로 `ref_dir_<이름>.png` 를 만들고(지금 있는 `ref_dir_*.png` 와 같은 모양) `dir-prompt.md` 로 받는다. 옆모습과 방향이 둘 다 온 캐릭터부터 게임에 넣는다. `game/sprites.json` 의 `heroes` 에 다섯이 이미 적혀 있어서, 두 파일을 루트에 두고 전체 빌드만 하면 캐릭터마다 제 장(`hero_*.png`)에 담긴다. 앞·뒤 공격은 `dir_attack.py` 의 `SPECS` 에 그 캐릭터의 무기를 적어 우선 만들고, B6 이 좋았으면 나중에 같은 방식으로 받는다.

- [x] 집행인 - [x] 역병의 - [x] 태엽 인형 - [x] 여우 도박꾼 - [x] 마녀

역병의 방향 시트는 톱을 양손에 하나씩 들고 와서, 왼손 톱을 빌드할 때 지운다(`dir_attack.py` 의 `drop_left`).

`dir-prompt.md` 의 `HERO:` 자리에 넣을 말이다. 참고 그림은 `ref_dir_<이름>.png`, 받은 파일 이름은 `char_<이름>_dir.png`.

| 이름 | HERO |
|---|---|
| headsman | an executioner: tall pointed dark blood-red hood covering the whole head, black face opening with two round glowing yellow eyes, short blood-red robe with a brown leather belt, a small dark red cape, dark boots, holding ONE short-handled headsman's axe with a big broad silver steel blade in one hand. From behind only the plain red hood and cape are visible, no eyes, no face opening. |
| plague | a plague doctor: wide-brimmed flat black hat, dark brown leather hood, a long curved ivory beak mask with round bright teal eye lenses, a long very dark brown coat with teal lining at the hem, dark boots, holding exactly ONE short silver bone saw in the hand on the RIGHT side of the image in every frame of every row; the other hand is an empty dark glove. In the front view the beak points down toward the viewer and both teal lenses are visible. From behind only the hat, the dark hood and the back of the coat are visible: no beak, no lenses. |
| doll | a clockwork porcelain doll exactly as in the attached image: big round head with short ivory bob hair, pale face, small slate-grey cape and clothes, a big golden wind-up key sticking out of the middle of the back, holding ONE long thin ivory needle sword in the hand on the RIGHT side of the image. In the front view the key is hidden or only its edge is visible behind the body. In the full back view the golden key is in the exact middle of the back and there is no face and no eyes. |
| gambler | a fox gambler exactly as in the attached image: wild orange hair with two big fox ears, a white fox mask with red markings worn tilted on the forehead, pale face, dark grey jacket over a cream shirt, one big fluffy orange tail with a cream tip, holding ONE short curved cream-white sabre in the hand on the RIGHT side of the image. From behind only the orange hair, the ears, the jacket and the tail are visible, no mask, no face. |
| witch | a young witch exactly as in the attached image: big navy blue pointed hat with a bent tip and a teal band, very long reddish-brown hair, pale face, short navy blue dress, dark boots, holding ONE short dark wood wand with a red gem on top in the hand on the RIGHT side of the image. From behind only the hat, the long hair and the dress are visible, no face. |

### B9 광전사, 묘지기, 칼춤꾼 옆모습 다시

- 광전사: 서 있을 때는 도끼가 둘인데 달리기와 1타는 하나, 2타 1~2칸과 3타 3칸은 없다. 털에 얼룩이 많다.
- 묘지기: 3타 4~5칸은 삽날이 겹치고, 필살기 2~3칸은 삽 양쪽에 날이 있고, 피격 1칸은 삽이 부서졌다. 1타에서 자루 길이가 늘었다 줄었다 한다.
- 칼춤꾼: 달리기 1~3칸은 칼이 하나, 대시는 하나도 없다. 1타 4칸에서 칼 모양이 달라진다. 몸이 바닥만큼 어둡다.

받아 보니(2026-12-29) 첨부한 시트의 칸 수를 따라가 줄마다 7칸으로 왔고, 처음에는 도끼가 하나인 칸이 많았다. 같은 채팅에서 "In EVERY frame of EVERY row both axes must be clearly visible: the near hand holds one axe in front of the body, the far hand holds the other axe behind the body, sticking out past the cape on the left" 라고 다시 부탁한 것이 `char_berserker_v3.png` 다.

넣는 법: `*_v3.png` 를 루트에 두고 전체 빌드하면 v2 대신 쓴다(`sprites.json` 의 `v3`. 줄마다 6칸이 아니면 `v3cols`, 틀린 칸은 `v3fix`). 광전사는 7칸이라 `v3cols` 가 7이다. 새 그림의 생김새가 방향 시트(`char_*_dir.png`)와 다르면 방향 시트도 다시 받아야 하니, 원래 모습에서 벗어나면 다시 부탁한다.

- [x] 첨부: 루트의 `char_berserker_v2.png`. 받은 파일 이름: `char_berserker_v3.png`

```text
Generate one image: a 2D game sprite sheet, landscape 1536x1024, genuine transparent background (if impossible, one flat pure green #00FF00). REFERENCE: the attached image is my current sprite sheet of this hero. Keep THE SAME HERO, the same style, proportions and colours, and the same order of rows. It has mistakes: the weapons change number, size and shape between frames. Redraw the whole sheet without those mistakes. STYLE RULES: true chunky low-resolution pixel art, chibi with a big round head (one third of total height), short simple body, 1-pixel near-black outline, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no scattered bright pixels, no painterly shading, no glow, no purple, no green. About 16 colours. DESIGN, identical in every frame: a berserker under a plain brown bear-head hood with red eyes, short crimson cape, simple brown leather body without fur texture, ALWAYS TWO short axes with round steel blades, one in each hand, both visible in every single frame. LAYOUT: exactly 8 rows and exactly 6 frames in every row on an invisible grid of 6 equal columns and 8 equal rows, clear empty gaps, nothing touching. Row 1: idle breathing. Row 2: running, 6 distinct leg poses. Row 3: attack 1, right axe swings forward, full extension in frame 4. Row 4: attack 2, left axe swings upward. Row 5: attack 3, both axes raised overhead, then chopped down together. Row 6: special attack, spinning with both arms stretched out. Row 7: frames 1-4 low forward dash, frames 5-6 being hit, leaning back. Row 8: death: stagger, kneel, fall forward, last two frames lying flat. Side view facing RIGHT in every frame, same character size in every frame, feet on the same baseline within each row, the weapon keeps the same length and shape in all frames and stays inside its cell. Do NOT draw slash trails, magic, motion effects, blood, shadows, ground, text, numbers, frame lines or a checkerboard.
```

- [x] 첨부: 루트의 `char_gravekeeper_v2.png`. 받은 파일 이름: `char_gravekeeper_v3.png`

```text
Generate one image: a 2D game sprite sheet, landscape 1536x1024, genuine transparent background (if impossible, one flat pure green #00FF00). REFERENCE: the attached image is my current sprite sheet of this hero. Keep THE SAME HERO, the same style, proportions and colours, and the same order of rows. It has mistakes: the weapons change number, size and shape between frames. Redraw the whole sheet without those mistakes. STYLE RULES: true chunky low-resolution pixel art, chibi with a big round head (one third of total height), short simple body, 1-pixel near-black outline, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no scattered bright pixels, no painterly shading, no glow, no purple, no green. About 16 colours. DESIGN, identical in every frame: a gravekeeper in a flat blue-grey hooded robe, black face with two round white eyes, small lantern on the belt, short dark red scarf, ONE grave shovel with a wood shaft and a steel head at ONE end only, never two heads, the shaft always the same length. LAYOUT: exactly 8 rows and exactly 6 frames in every row on an invisible grid of 6 equal columns and 8 equal rows, clear empty gaps, nothing touching. Row 1: idle breathing. Row 2: running, 6 distinct leg poses. Row 3: attack 1, shovel thrust forward, full extension in frame 4. Row 4: attack 2, shovel swept upward. Row 5: attack 3, shovel raised overhead, then slammed down in front. Row 6: special attack, shovel stabbed straight down into the ground with both hands and pulled out again. Row 7: frames 1-4 low forward dash, frames 5-6 being hit, leaning back. Row 8: death: stagger, kneel, fall forward, last two frames lying flat. Side view facing RIGHT in every frame, same character size in every frame, feet on the same baseline within each row, the weapon keeps the same length and shape in all frames and stays inside its cell. Do NOT draw slash trails, magic, motion effects, blood, shadows, ground, text, numbers, frame lines or a checkerboard.
```

- [x] 첨부: 루트의 `char_dancer_v2.png`. 받은 파일 이름: `char_dancer_v3.png`

```text
Generate one image: a 2D game sprite sheet, landscape 1536x1024, genuine transparent background (if impossible, one flat pure green #00FF00). REFERENCE: the attached image is my current sprite sheet of this hero. Keep THE SAME HERO, the same style, proportions and colours, and the same order of rows. It has mistakes: the weapons change number, size and shape between frames. Redraw the whole sheet without those mistakes. STYLE RULES: true chunky low-resolution pixel art, chibi with a big round head (one third of total height), short simple body, 1-pixel near-black outline, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no scattered bright pixels, no painterly shading, no glow, no purple, no green. About 16 colours. DESIGN, identical in every frame: a dancer: girl with long straight black hair with 3 flat tones of blue-black, a crimson bow at the back of the head with two trailing ribbons, white mask under red eyes, dark grey clothes clearly lighter than the hair, crimson sash, ALWAYS TWO short curved steel knives, one in each hand, both visible in every single frame. LAYOUT: exactly 7 rows and exactly 6 frames in every row on an invisible grid of 6 equal columns and 7 equal rows, clear empty gaps, nothing touching. Row 1: idle breathing. Row 2: running, 6 distinct leg poses. Row 3: attack 1, quick forward cut, full extension in frame 4. Row 4: attack 2, rising cut with a turn. Row 5: attack 3, both knives crossed and slashed apart. Row 6: frames 1-4 low forward dash with both knives, frames 5-6 being hit, leaning back. Row 7: death: stagger, kneel, fall forward, last two frames lying flat. Side view facing RIGHT in every frame, same character size in every frame, feet on the same baseline within each row, the weapon keeps the same length and shape in all frames and stays inside its cell. Do NOT draw slash trails, magic, motion effects, blood, shadows, ground, text, numbers, frame lines or a checkerboard.
```

### B10 떨어지고 날아가는 무기 효과

`10d_weaponfx.js` 의 `PIX` 는 글자로 찍은 작은 그림을 2~5배로 키워 쓴다. 종과 떡메는 픽셀 하나가 화면 10px 라 레고처럼 보인다.

넣는 법: `build.py` 에서 물건마다 폭을 정해 `px_<이름>` 으로 찍는다. 폭은 지금 화면에 나오는 크기(글자 수 × 배율 `s`)와 같게 한다. 예: 종과 떡메는 75텍셀. `drawPix` 는 `ATLAS['px_' + name]` 이 있으면 그 그림을 배율 1로 돌려 그린다(회전은 지금처럼 32단계로 구워 둔다). 그리는 크기가 바뀌면 안 된다. 시트의 칸 순서와 이름: `bell`, `hammer`, `pestle`, `fist` / `letter`, `coffin`, `shield`, `bone` / `ice`, `horn`, `air`, `moon`. `horn` 은 `PIX` 가 아니라 `10d_weaponfx.js` 의 `k: 'horn'` 에서 도형으로 그린다. 작은 불꽃, 피, 동전, 주사위는 그대로 둔다.

- [x] 첨부: `ref_style_items.png`. 받은 파일 이름: `fx_weapons.png`

```text
Generate one image: a 2D game sprite sheet, landscape 1536x1024, genuine transparent background (if impossible, one flat pure green #00FF00). REFERENCE: the attached image shows three heroes and four icons of my game. Match exactly that style: the chunky pixels, the near-black outline, the flat colours. SUBJECT: 12 big objects that fall or fly during attacks in a dark gothic action game. STYLE RULES: true chunky low-resolution pixel art that still reads at 24x24 pixels, 1-pixel near-black outline all around, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no scattered bright pixels, no painterly shading, no glow, no smoke. Use only these colour families: near-black, grey steel, cream bone, brown wood, crimson red, gold and orange, pale teal. No purple, no pink, no blue, no green on the objects. LAYOUT: exactly 3 rows and exactly 4 objects in every row, evenly spaced on an invisible grid of 4 equal columns and 3 equal rows, every one centred in its own cell and filling about 75% of it, wide empty gaps, nothing touching or crossing into a neighbour. ROW 1: (1) a heavy golden church bell, front view, dark clapper visible under the rim; (2) an oversized red toy mallet with golden end caps, standing upright, head at the bottom, wood handle up; (3) a big wooden rice-cake mallet standing upright, head at the bottom with a flat lump of white dough under it; (4) a clenched bare fist punching to the RIGHT, side view, short wrist. ROW 2: (5) a cream envelope with a crimson wax seal, front view; (6) a closed dark wood coffin with a gold cross, standing upright, front view; (7) a steel kite shield with a red cross, front view; (8) a sharp splinter of cream bone pointing to the RIGHT.  ROW 3: (9) a cluster of three pale teal ice spikes growing up from a flat base; (10) a huge cream spiral horn pointing to the RIGHT with a golden ring at its base; (11) a round ball of pressed air: white rim, pale teal inside, one bright highlight; (12) a crescent blade of golden light bulging to the RIGHT. Do NOT draw text, letters, numbers, frame lines, a checkerboard, shadows, ground or a background scene.
```

### B11 바닥

`02_sprites.js` 의 `makeFloorTile` 이 네모 네 칸에 점을 찍는다. 어느 구역이든 같은 격자이고, 붉은 'I' 무늬가 일정한 간격으로 되풀이된다.

넣는 법: 시트를 4×4 로 똑같이 잘라 칸마다 60×60 텍셀로 찍는다(외곽선 없음, 불투명). `buildWorld` 의 `floorSets` 를 `floor_<구역>_<번호>` 로 채우고, 그림이 없으면 지금 코드로 돌아가게 둔다. 평범한 칸이 대부분이고 무늬 있는 칸은 드물게 나와야 한다(`floorTiles` 에 평범한 칸을 여러 번 넣는다). 가장 중요한 확인: 네 구역에서 어두운 캐릭터(칼춤꾼, 주인공)와 적의 공격 예고가 지금만큼 또렷한지 본다. 덜 보이면 바닥을 더 어둡게 한다.

- [x] 첨부: 없음. 받은 파일 이름: `floor_tiles.png`

```text
Generate one image: a texture sheet of 16 stone floor tiles for a top-down 2D pixel art game, square 1024x1024. LAYOUT: exactly 4 columns and 4 rows of square tiles of 256x256 pixels that fill the whole image edge to edge, no gaps between the tiles and no border around the image. Every tile is seen STRAIGHT FROM ABOVE, flat, no perspective. STYLE: true chunky low-resolution pixel art, each tile designed on a 60x60 pixel grid, flat colours, 3 tones per stone, very low contrast, very dark, no bright pixels, no outlines around the tile, because bright characters stand on top of it. Every tile has a dark mortar line of the same width along all four edges, so any tile fits next to any other. ROW 1, grey crypt floor (near-black grey): (1) four square slabs, (2) one big slab with a worn corner, (3) six small bricks, (4) four slabs, one of them cracked. ROW 2, cold blue-black slate: (1) long staggered planks of slate, (2) one big slab with a thin crack, (3) small cobbles, (4) slabs with a faint engraved circle. ROW 3, dark brown sandstone catacomb: (1) uneven sandstone blocks, (2) blocks half covered with dust, (3) blocks with two small bones set in the mortar, (4) one slab with a worn engraved cross. ROW 4, dark wine-red vault: (1) small square red bricks, (2) one big slab with a faint gold line around it, (3) bricks with a dark dried stain, (4) slab with a worn engraved sword. Do NOT draw text, numbers, characters, objects, light, shadows of objects or purple.
```

### B12 배경 소품

넣는 법: 4칸 4줄을 `prop2` 0~15 로 찍는다(키 60~78텍셀, 발 기준). `propList` 에 넣을 때는 구역과 상관없는 번호 0~3 만 정하고, 그릴 때 `floorSeg(wave) * 4 + 번호` 를 쓴다. 넷째 칸은 불이 있는 소품이니 지금 촛대(4, 5번)가 받는 불빛을 이쪽에 준다. 그 불빛 코드는 `11_render.js` 에서 `k` 가 4, 5 인 소품을 찾는 곳이다.

- [x] 첨부: `ref_scenery.png`. 받은 파일 이름: `props_v2.png`

```text
Generate one image: a 2D game sprite sheet, landscape 1536x1024, genuine transparent background (if impossible, one flat pure green #00FF00). REFERENCE: the TOP row of the attached image shows two heroes of my game: this is the STYLE and the size to match. The BOTTOM row shows the current scenery: grey, noisy and the same everywhere. Replace it. SUBJECT: 16 standing scenery objects for four areas of a dark gothic game. STYLE RULES: true chunky low-resolution pixel art that still reads at 24x24 pixels, 1-pixel near-black outline all around, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no scattered bright pixels, no painterly shading, no glow, no smoke. Use only these colour families: near-black, grey steel, cream bone, brown wood, crimson red, gold and orange, pale teal. No purple, no pink, no blue, no green on the objects. Muted and darker than the heroes, but clearly readable. LAYOUT: exactly 4 rows and exactly 4 objects in every row, evenly spaced on an invisible grid of 4 equal columns and 4 equal rows, every one centred in its own cell and filling about 75% of it, wide empty gaps, nothing touching or crossing into a neighbour. Slightly seen from above, front view, flat bottom edge. ROW 1, crypt: a plain rounded gravestone; a stone cross on a base; an open stone coffin; an iron candle stand with three lit candles. ROW 2, cold cloister: a broken pillar; a headless stone angel; a frozen stone fountain; a tall iron lantern with a pale teal flame. ROW 3, catacomb: a pile of skulls; a clay urn, cracked; a wooden support beam with a rope; a bone candle holder with lit candles. ROW 4, blood vault: a torn crimson banner on an iron pole; a stone altar with a red cloth; an iron cage; a brazier with orange fire. Do NOT draw text, letters, numbers, frame lines, a checkerboard, shadows, ground or a background scene.
```

### B13 오락실

넣는 법: B10 의 함수로 찍는다. 순서는 `hRock`, `hPaper`, `hScis`, `medal` / `ticket`, `ticketOpen`, `cardBack`, `coinSlot`. 손 셋은 `RPS.pic`(`10f_arcade.js`)이 부르는 이름과 맞춘다. 종이뽑기 칸 60개는 `ticket` 과 `ticketOpen` 으로 바꾸되 번호 글자가 읽혀야 한다. `cardBack` 은 소환 결과에서 아직 안 뒤집은 카드(`?`)의 뒷면으로 쓴다.

- [x] 첨부: `ref_style_items.png`. 받은 파일 이름: `arcade.png`

```text
Generate one image: a 2D game sprite sheet, landscape 1536x1024, genuine transparent background (if impossible, one flat pure green #00FF00). REFERENCE: the attached image shows three heroes and four icons of my game. Match exactly that style: the chunky pixels, the near-black outline, the flat colours. SUBJECT: 8 pieces for a small carnival arcade inside a dark gothic game. STYLE RULES: true chunky low-resolution pixel art that still reads at 24x24 pixels, 1-pixel near-black outline all around, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no scattered bright pixels, no painterly shading, no glow, no smoke. Use only these colour families: near-black, grey steel, cream bone, brown wood, crimson red, gold and orange, pale teal. No purple, no pink, no blue, no green on the objects. LAYOUT: exactly 2 rows and exactly 4 objects in every row, evenly spaced on an invisible grid of 4 equal columns and 2 equal rows, every one centred in its own cell and filling about 75% of it, wide empty gaps, nothing touching or crossing into a neighbour. ROW 1: a hand making a FIST seen from the side, pointing RIGHT; the same hand OPEN and flat, five fingers, pointing RIGHT; the same hand with TWO fingers stretched out like scissors, pointing RIGHT; a round bronze medal with a skull.  ROW 2: a square crimson paper ticket with a scalloped edge and a plain empty centre; the same ticket torn open, cream paper inside, empty; the back of a tall playing card: crimson with a gold frame and a gold crescent scythe in the middle; an old coin slot plate of brass with a red button. Do NOT draw text, letters, numbers, frame lines, a checkerboard, shadows, ground or a background scene.
```

### B14 타이틀 배경

넣는 법: 가운데 16:9 를 640×360 텍셀로 찍어 `game/assets/title_bg.png` 로 따로 둔다(공용 장에 넣지 않는다). 타이틀에서만 화면 전체에 2배로 그리고, 서 있는 주인공은 지금 그림 그대로 오른쪽 바닥에 세운다. 왼쪽 메뉴 글이 또렷해야 하고, 그림이 아직 안 읽혔으면 지금 배경을 보여 준다.

- [x] 첨부: 없음. 받은 파일 이름: `title_bg_src.png`

```text
Generate one image: a pixel art title screen background for a dark gothic action game, landscape 1536x1024, the important part inside the middle 1536x864. STYLE: true chunky low-resolution pixel art as if made at 640x360, flat colour areas, 3 to 4 tones per material, hard pixel edges, no painterly shading, no glow, no gradients. SCENE: a ruined cathedral hall at night, seen from the front at eye level. The LEFT 40% of the picture is almost black and empty (a menu goes there). On the right a big broken round window with a pale moon behind it, tall pillars, hanging torn crimson banners, rows of gravestones and candles, a wide flat stone floor in the lower quarter where my hero will stand at 70% of the width. COLOURS: near-black, blue-grey stone, dark brown, crimson red, small spots of warm candle orange. No purple, no green. Do NOT draw any person, creature, text, logo, frame or user interface.
```

## C. 게임을 모르는 검수자가 짚은 그림 (2026-12-29, 5장)

게임을 처음 보는 테스터가 열 명과 보스를 확대해 보고 고른 것 가운데, 새 그림이 있어야 풀리는 것만 남겼다. 위에서부터 급한 순서다. 파일을 적힌 이름으로 루트에 두고 전체 빌드하면 들어간다. 코드로 풀리는 것(칼춤꾼의 방향별 색, 인형과 집행인 둘레의 점선, 오스발트의 밝기와 테두리)은 이미 고쳤다.

### C1 주인공 옆모습

주인공만 옆모습이 처음 받은 시트라 방향 그림과 딴사람이다. 옆은 머리가 작고 몸이 길며, 서고 달릴 때 빈손이다가 공격할 때만 가는 칼이 나온다. 칼을 든 것은 그대로 둔다(아래 '건드리지 않는 것').

- [ ] 첨부: `ref_dir_reaper.png` 와 루트의 `char_reaper_dir.png`. 받은 파일 이름: `char_reaper_v3.png`. 줄마다 6칸이 아니면 `sprites.json` 의 `reaper` 에 `cols`, 틀린 칸은 `fix`

```text
Generate one image: a 2D game sprite sheet, landscape 1536x1024, background one flat pure green #00FF00. REFERENCE: the attached images are my current hero; the sheet with many directions has the RIGHT proportions. Draw THE SAME HERO in SIDE VIEW with those proportions: big head, short body. STYLE RULES: true chunky low-resolution pixel art, chibi with a big round head (one third of total height), short simple body, 1-pixel near-black outline, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no scattered bright pixels, no painterly shading, no glow, no purple, no green. About 16 colours. DESIGN, identical in every frame: a boy with messy silver-white hair and red eyes, long black coat with a torn crimson lining, holding ONE slim straight sword with a light grey steel blade and a dark handle. The sword is in his hand and fully visible in EVERY frame of EVERY row, also when standing, running and being hit, always the same length and width. LAYOUT: exactly 8 rows and exactly 6 frames in every row on an invisible grid of 6 equal columns and 8 equal rows, clear empty gaps, nothing touching. Row 1: idle breathing. Row 2: running, 6 distinct leg poses. Row 3: attack 1, forward cut, full extension in frame 4. Row 4: attack 2, rising cut from low to high. Row 5: attack 3, sword raised overhead, then chopped down in front. Row 6: special attack, spinning cut with the arm stretched out. Row 7: frames 1-4 low forward dash, frames 5-6 being hit, leaning back. Row 8: death: stagger, kneel, fall forward, last two frames lying flat. Side view facing RIGHT in every frame, same character size in every frame, feet on the same baseline within each row, the weapon stays inside its cell. Do NOT draw slash trails, magic, motion effects, blood, shadows, ground, text, numbers, frame lines or a checkerboard.
```

### C2 첫 보스 오스발트

10웨이브와 20웨이브 보스를 새로 받고 나니 5웨이브 보스만 화풍이 다르다. 얼룩이 많고 테두리가 가늘다. 모두가 처음 만나는 보스라 눈에 잘 띈다.

- [ ] 첨부: `ref_bosses_v2.png` 와 루트의 `boss_commander_1.png`. 받은 파일 이름: `boss_oswald_1.png`

```text
Generate one image: a 2D game sprite sheet, landscape 1536x1024, background one flat pure green #00FF00. REFERENCE: the SECOND attached image is another boss of my game and is the STYLE to match exactly: same outline, same flat shading. In the FIRST image the BOTTOM row shows the crowned knight I want redrawn: keep his idea, not his noisy rocky texture. SUBJECT: one boss, the excommunicated knight, the first boss. STYLE RULES: true chunky low-resolution pixel art, heavy stylised body with a large head (one quarter of total height), 1-pixel near-black outline, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no scattered bright pixels, no painterly shading, no glow, no purple, no green. About 16 colours. He must look clean and readable at 120 pixels tall and be recognisable by the outline alone. DESIGN, identical in every frame: an excommunicated knight: a big broad knight in smooth dark iron-grey plate clearly lighter than black, a tall closed box-shaped helmet with a jagged five-pointed iron crown and one glowing red eye slit, a torn crimson cape, no cross, no gold, and one long broad sword with a chipped light steel blade. LAYOUT: exactly 3 rows and exactly 4 frames in every row, evenly spaced on an invisible grid of 4 equal columns and 3 equal rows, every one centred in its own cell and filling about 75% of it, wide empty gaps, nothing touching or crossing into a neighbour. Reading order is left to right, top to bottom, 12 frames: frames 1-6 are a slow heavy WALK cycle with clear left and right steps; frames 7-12 are ONE ATTACK: 7 ready, 8 raising the weapon, 9 weapon at its highest point overhead, 10 full-force strike stretched out to the right, 11 weapon low after the blow, 12 back to ready. Side view facing RIGHT in every frame, same character size in every frame, feet on the same baseline within each row, the whole weapon inside its cell. Do NOT draw slash trails, magic, dust, blood, shadows, ground, text, numbers, frame lines or a checkerboard.
```

- [ ] 첨부: 방금 받은 `boss_oswald_1.png`. 받은 파일 이름: `boss_oswald_2.png`

```text
Generate one image: a 2D game sprite sheet, landscape 1536x1024, background one flat pure green #00FF00. REFERENCE: the attached image is the first sheet of this boss: draw THE SAME character, same size, same crown, same armour, same cape, same sword, same style. SUBJECT: one boss, the excommunicated knight, the first boss. STYLE RULES: true chunky low-resolution pixel art, heavy stylised body with a large head (one quarter of total height), 1-pixel near-black outline, large flat areas of colour with only 3 tones per material, one clear light from the upper right, no texture, no scratches, no dithering, no scattered bright pixels, no painterly shading, no glow, no purple, no green. About 16 colours. He must look clean and readable at 120 pixels tall and be recognisable by the outline alone. DESIGN, identical in every frame: an excommunicated knight: a big broad knight in smooth dark iron-grey plate clearly lighter than black, a tall closed box-shaped helmet with a jagged five-pointed iron crown and one glowing red eye slit, a torn crimson cape, no cross, no gold, and one long broad sword with a chipped light steel blade. LAYOUT: exactly 3 rows and exactly 4 frames in every row, evenly spaced on an invisible grid of 4 equal columns and 3 equal rows, every one centred in its own cell and filling about 75% of it, wide empty gaps, nothing touching or crossing into a neighbour. Reading order is left to right, top to bottom, 12 frames: frames 1-6 are a CHARGE: 1 crouching low, 2-6 rushing to the right with the body bent forward, the weapon in front and the cape trailing; frames 7-12 are his DEATH, the weapon is NEVER raised: 7 hit and staggering backwards with the weapon hanging down, 8 dropped to one knee with the head bowed, 9 on both knees leaning on the weapon planted upright in the ground, 10 falling forward with the weapon slipping out of his hands, 11 lying flat face down with the weapon beside him, 12 the same lying pose, still. Side view facing RIGHT in every frame, same character size in every frame, feet on the same baseline within each row, the whole weapon inside its cell. Do NOT draw slash trails, magic, dust, blood, shadows, ground, text, numbers, frame lines or a checkerboard.
```

### C3 태엽 인형과 광전사의 방향 시트

인형은 등의 태엽이 뒷모습에서 네 갈래로 겹치고 왼쪽에 하나가 더 붙어 있다. 광전사는 오른쪽 위로 달릴 때 뒷손 도끼가 망토 밑의 흰 조각으로만 남는다. 새 파일을 두고 `sprites.json` 에서 이름만 바꾼다: 인형은 `heroes` 의 `dl` 의 `dir`, 광전사는 `dirs` 의 `bz_` 의 `file`. 옛 파일은 지우지 않는다.

- [ ] 첨부: `ref_dir_doll.png`. 받은 파일 이름: `char_doll_dir_v2.png`

```text
Generate one image: a 2D game sprite sheet, landscape 1536x1024, background one flat pure green #00FF00. The attached image is my game hero in SIDE VIEW (standing, then two running frames). Draw THE SAME HERO, same proportions, same colours, same chunky low-resolution pixel art style with 1-pixel near-black outline and 3 flat tones per material, running in the OTHER DIRECTIONS for a top-down action game with 8-direction movement. HERO: a clockwork porcelain doll exactly as in the attached image: big round head with short ivory bob hair, pale face, small slate-grey cape, holding ONE ivory sword in the hand on the RIGHT side of the image, and exactly ONE golden wind-up key in the middle of the back. The key is one short stem with TWO round rings side by side, like a figure eight lying down: never four rings, never a second key, never a butterfly shape. In the front view the key is hidden. In the full back view it is in the exact middle of the back and there is no face. LAYOUT: exactly 5 rows and exactly 6 frames in every row, evenly spaced on an invisible grid of 6 equal columns and 5 equal rows, wide empty gaps, nothing touching or crossing into a neighbour. Same character size in every frame, feet on the same baseline within each row, body centred in its cell. Row 1: running TOWARD THE CAMERA (front view, face and both eyes visible), 6-frame run cycle, legs alternate left and right, both legs visible in every frame. Row 2: running DIAGONALLY DOWN-RIGHT (three-quarter front view), 6-frame run cycle. Row 3: running DIAGONALLY UP-RIGHT (three-quarter BACK view, no face), 6-frame run cycle. Row 4: running AWAY FROM THE CAMERA (full BACK view, NO face, NO eyes), 6-frame run cycle. Row 5: standing still, calm: frames 1-2 front view, frame 3 three-quarter front view facing lower right, frame 4 three-quarter back view facing upper right, frames 5-6 full back view. Do NOT draw side views, motion effects, dust, shadows, ground, text, arrows, numbers, frame lines or a checkerboard.
```

- [ ] 첨부: `ref_dir_berserker.png`. 받은 파일 이름: `char_berserker_dir_v2.png`

```text
Generate one image: a 2D game sprite sheet, landscape 1536x1024, background one flat pure green #00FF00. The attached image is my game hero in SIDE VIEW (standing, then two running frames). Draw THE SAME HERO, same proportions, same colours, same chunky low-resolution pixel art style with 1-pixel near-black outline and 3 flat tones per material, running in the OTHER DIRECTIONS for a top-down action game with 8-direction movement. HERO: a berserker under a brown bear-head hood with red eyes, short crimson cape, brown leather body, ALWAYS holding TWO short axes with round steel blades, one in each hand. In EVERY frame of EVERY row both axes are fully visible, one on the left side of the body and one on the right side, sticking out past the cape, never hidden behind it. LAYOUT: exactly 5 rows and exactly 6 frames in every row, evenly spaced on an invisible grid of 6 equal columns and 5 equal rows, wide empty gaps, nothing touching or crossing into a neighbour. Same character size in every frame, feet on the same baseline within each row, body centred in its cell. Row 1: running TOWARD THE CAMERA (front view, face and both eyes visible), 6-frame run cycle, legs alternate left and right, both legs visible in every frame. Row 2: running DIAGONALLY DOWN-RIGHT (three-quarter front view), 6-frame run cycle. Row 3: running DIAGONALLY UP-RIGHT (three-quarter BACK view, no face), 6-frame run cycle. Row 4: running AWAY FROM THE CAMERA (full BACK view, NO face, NO eyes), 6-frame run cycle. Row 5: standing still, calm: frames 1-2 front view, frame 3 three-quarter front view facing lower right, frame 4 three-quarter back view facing upper right, frames 5-6 full back view. Do NOT draw side views, motion effects, dust, shadows, ground, text, arrows, numbers, frame lines or a checkerboard.
```

## 건드리지 않는 것

펼쳐 봤을 때 멀쩡했던 것들이다. 한도를 여기에 쓰지 않는다.

- 보통 구울, 박쥐, 해골, 거한(`monsters_v2.png`, `bosses_v2.png` 의 위쪽)
- 흑기사 옆모습, 다섯 캐릭터의 방향별 달리기와 서기
- 베기, 불꽃, 피, 번개, 폭발 효과(`fx_*`, `sk_*`)와 핏자국
- 숫자와 단어 그림
- 주인공이 낫이 아니라 칼을 든 것. 사용자가 처음부터 고른 모습이다. 바꾸려면 기준 시트부터 다시 받아야 하니 사용자가 말할 때만 한다.
