# Crimson Reaper 개발 안내

캔버스 2D 핵앤슬래시 웨이브 게임. 빌드 도구 없이 브라우저에서 바로 돈다.
배포본: https://claude.ai/artifact/74GWdQneJrtS81rx43rgAd · 기획서: https://claude.ai/artifact/8TGiDH8Um8PJvpUWXmESHS

## 실행

- `sprites/.claude/launch.json` 의 `game` 설정(`py -m http.server 8765 --directory game`)으로 띄우고 http://localhost:8765 를 연다.
- 파일을 더블클릭(`file://`)으로 열면 캔버스가 그림을 읽지 못해 안 된다. 반드시 로컬 서버로 연다.
- 코드(`src/*.js`)를 고치면 새로고침(캐시 무시: Ctrl+Shift+R)만 하면 된다. 그림을 바꿨을 때만 `py -I build.py` 를 돌린다.
- 배포 전에는 `py -I build.py --stamp` 로 `index.html` 의 스크립트 주소에 내용 해시를 붙인다(전체 빌드도 자동으로 붙인다). 안 하면 브라우저가 옛 코드를 캐시에서 쓸 수 있다.

## 폴더 구조

```
sprites/                  원본 시트 PNG (ChatGPT 생성본 포함)
sprites/game/
  index.html              껍데기: 캔버스 + 스크립트 로드 순서만 있다
  src/                    게임 코드 (아래 순서대로 로드, 전역을 공유)
  assets/atlas.js         build.py 생성: ATLAS_SRC(그림 주소) + ATLAS(프레임 좌표)
  assets/atlas0.png …     build.py 생성: 아틀라스 그림 (2048x2048 넘으면 다음 장으로)
  build.py                시트를 잘라 아틀라스로 묶는다
  assets/sfx.js           build_sfx.py 생성: 효과음 (SFX_DATA, base64 mp3)
  assets/music/           build_sfx.py 생성: 음악·바람 소리 mp3 + music.json(반복 구간)
  build_sfx.py            CC0 효과음·음악을 잘라 겹치고 음량을 맞춘다 (출처: assets/SFX_CREDITS.txt)
  sprites.json            생성 시트 목록 (캐릭터·아이콘·아이템·이펙트·단어)
  assets/palette.json     마스터 팔레트 48색 (build.py 가 읽음. 02b_ui.js 의 PAL 은 여기서 고른 색)
  assets/fonts/           Galmuri(본문 픽셀 글꼴), Jacquard 24(로고) — 둘 다 OFL, FONTS.txt 에 출처
```

| 파일 | 내용 |
|---|---|
| `01_core.js` | 캔버스·화면 크기, 입력, 소리 재생(효과음·음악, 아래 '소리') |
| `01b_touch.js` | 터치(폰·태블릿): 싸우는 중에는 왼쪽 가상 스틱과 오른쪽 버튼(공격·대시·필살기·일시정지), 그 밖의 화면에서는 탭이 마우스 클릭. 첫 터치부터 보이고, 버튼은 키보드와 같은 키를 누른다 |
| `02_sprites.js` | 아틀라스 로드(여러 장), `drawA` / `drawNum` / `drawWord` / `drawIcon`, 월드 배경 |
| `02b_ui.js` | UI 키트: 팔레트 `PAL`, 픽셀 글꼴 `setFont`(10/12/15/20/24/30/36px로 맞춤), 픽셀 테두리 `pframe`, 정수 좌표 글자 `ptext`·`plines`, `pxEllipse`·`dither`, 메뉴·버튼, 화면 전환 |
| `03_state.js` | 게임 상태 변수, 저장(`SAVE`), 상점 강화(`UPG`), 캐릭터(`CHARS`), `newPlayer` / `resetGame` |
| `04_combat.js` | 이펙트, 공격 판정(`COMBO`, `SPECIAL`, `doHit`, `damageEnemy`, `killEnemy`), 대시·필살기 |
| `05_enemies.js` | 몬스터 정의(`MT`), 성장 곡선(`hpCurve`, `dmgCurve`, `BAL`), 몬스터 AI, 웨이브 |
| `06_levelup.js` | 경험치 결정, 등급·카드(`RAR`, `CARDS`), 레벨업 화면 |
| `07_skills.js` | 기술 10종(`SKILLS`), 진화, 보스 상자(`CHEST`: 셋 중 하나 고르기) |
| `08_debug.js` | 디버그 패널, 자동 플레이 봇, 밸런스 시뮬레이터 |
| `09_player.js` | 플레이어 이동·상태, 파티클 갱신, 사망 정산 |
| `10_menus.js` | 상점, 설정, 캐릭터 선택 화면 |
| `10b_achieve.js` | 도전 과제(`ACH`) 목록·판정·보상 수령 화면, 달성 알림 |
| `10c_gacha.js` | 무기 소환(뽑기): 등급 `GRADES`, 무기 `WEAPONS`, 확률·천장, 소환 연출 화면, 무기고, 무기 특성의 전투 처리 |
| `11_render.js` | 월드·HUD 그리기, 정산·승리 화면(피해 출처 표 `run.dmg`) |
| `12_main.js` | 타이틀·일시정지 메뉴 로직, 매 프레임 `tick()` 과 `frame()` |

모든 파일은 일반 `<script>` 라서 맨 위 `const` / `let` / `function` 이 서로 보인다. 단, 파일이 로드되는 순간에 바로 실행되는 코드는 앞 파일에 있는 것만 쓸 수 있다.

## 그림(스프라이트) 추가

1. ChatGPT에 시트를 만들게 한다. 지금까지 잘 된 규칙:
   - 배경은 진짜 투명, 안 되면 단색 순수 녹색 `#00FF00`(크로마키). 이펙트는 순수 검정(밝기를 알파로 바꾼다)
   - 캐릭터는 오른쪽을 보는 정측면, 머리가 키의 1/3, 줄마다 6프레임, 프레임·줄 사이는 빈 공간
   - 캐릭터 줄 순서: 대기, 달리기, 1타, 2타, 3타, (필살기), 대시 4 + 피격 2, 사망
   - 그려 넣은 체커보드 배경도 `strip_bg` 가 지우지만, 처음부터 투명이 가장 좋다
2. 파일을 `sprites/` 에 두고 `sprites.json` 에 한 줄 추가한다. 줄 수가 요청과 다르게 나오면 `layout` 을 실제 줄에 맞춘다.
3. `py -I build.py --preview C:/임시/pv` 로 프레임이 제대로 잘렸는지(노란 십자가 = 기준점) 확인하고, `py -I build.py` 로 아틀라스를 만든다.
4. 게임에 연결한다.
   - 캐릭터: `CHARS` 에 `ready: !!ATLAS.xx_idle, map: sheetMap('xx'), scale: 1, portrait: ['xx_idle', 0, PORTRAIT_S]` (`03_state.js`)
   - 아이콘: `sprites.json` 의 `ids` 순서가 카드·기술 `id` 와 같으면 자동으로 `ic_<id>` 가 쓰인다
   - 단어·이펙트: 그림이 없으면 글꼴·도형으로 그리는 대체 코드가 있으니, 새 이름을 쓰는 곳만 `ATLAS.이름` 으로 확인하고 그린다

### 픽셀아트 규칙 (2026-12-22)

ChatGPT 시트는 가짜 픽셀(격자가 없는 그림, 수만 색, 반투명 가장자리)이라 `build.py` 가 진짜 픽셀아트로 다시 찍는다.

- 텍셀 하나 = 월드 1.6 단위(`ATLAS_PX`, `atlas.js` 맨 위). `cam.zoom = 2 / ATLAS_PX` 라 텍셀 하나가 화면 2px. 모든 캐릭터·몬스터가 같은 텍셀 크기다.
- 축소는 칸마다 팔레트 색의 가중 최빈값(LANCZOS 같은 부드러운 보간 금지), 알파는 0/255 두 값, 바깥에 1텍셀 외곽선 `#060608`.
- 줄인 뒤 `_despeckle` 가 1~2 텍셀짜리 얼룩(주변과 다른 낱개 점, 같은 계열 이웃 칸이 섞인 점)을 이웃 색으로 메운다. 칙칙한 둘레 속 강조색 점(눈)은 남긴다. 상자는 줄이기 전에 금테를 조금 넓힌다(`thicken_gold`).
- 색은 `assets/palette.json` 48색만 쓴다(AAP-64 + Endesga 64 회색 램프). 보라는 팔레트에 없다. 적 마법은 ghost(청록) 램프.
- 프레임 = `[x, y, 월드폭, 월드높이, 기준x, 기준y, 장, k]`. `k` 는 텍셀 하나의 월드 크기(월드 스프라이트 1.6, 아이콘은 칸 크기/24 또는 /16). 아틀라스 안의 원본 칸 크기는 `월드폭 / k`.
- `drawA` 는 배율을 '텍셀당 정수 화면 px' 로 반올림하고 위치를 그 격자에 맞춘다. 화면 공간에서 텍셀당 n px 로 그리려면 `{ s: n / ATLAS_PX }`. 0.97배 같은 미세 배율(찌그러짐·숨쉬기)은 효과가 없거나 픽셀이 튀니 쓰지 않는다. 회전은 그대로 그린다(투사체·검기만).
- 아이콘은 24텍셀판 `ic_` 와 16텍셀판 `ics_` 두 벌. `drawIcon` 이 크기 40px 이하면 16텍셀판을 정수배로 고른다.
- 상점 항목은 자기 아이콘 `ic_u_<상점 id>` 를 쓴다(`build.py SHOP_ICONS`, `_HAND`). 카드와 뜻이 같으면 같은 물건을 금빛으로(`GILD`), 뜻이 다르면 다른 그림(타일셋·아이템 시트의 물건, 시트에 없는 것은 텍셀을 직접 찍은 그림). 카드·기술 아이콘을 상점에 돌려쓰지 않는다.
- 바닥 타일은 보스 구간마다(웨이브 1~5, 6~10, 11~15, 16~) 색 한 벌씩(`02_sprites.js FLOORS`, `floorTilesFor(wave)`): 잿빛 돌, 푸른 점판암, 갈색 사암, 검붉은 바닥.
- 색만 바꾼 적 변종은 `ramp_swap` 으로 만든다(팔레트 교체: 원래 색을 밝기 단계별로 다른 램프의 색으로). 지금 있는 것: `ghoulC_*`(돌진형, 녹슨 주황), `batX_*`(자폭형, 청록·노랑), `knightP_*`(최종 보스, 잿빛·뼈 색). 변종 타입('ghoulC') 이나 보스 단계의 `skin: 'P'` 가 있으면 `11_render.js skinAnim` 이 그 그림을 고른다.
- 반복 동작(구울·브루트·보스 걷기, 추가 캐릭터 대기·달리기·피격)은 `register_x` 가 몸통이 제자리에 오도록 가로 기준점을 다시 잡는다(시트 칸마다 그림 위치가 달라 몸이 좌우로 튀던 것).
- 확인: `python3 -I ../tools/ai-check/pixel_stats.py` (아틀라스 색 48, 반투명 0 이어야 함). 아틀라스는 1:1 이라 격자 맞음은 0 으로 나온다. 2배 최근접으로 키운 사본이나 게임 캡처로 재면 0.9 이상.

다운로드는 ChatGPT의 다운로드 버튼으로만 된다(페이지 보안 정책 때문에 자동 전송은 막힘). 이미지마다 저장 창에서 "저장"을 눌러야 한다. 무료 계정은 하루에 이미지 5장 정도로 제한된다.

## 밸런스 조절

- `BAL` (`05_enemies.js`): 보스 체력 `bossHp`, 경직 저항 `poise`, 적 공격력 `dmgBase` / `dmgEarly` / `dmgExp`, 적 체력 `hpEarly` / `hpExp`, 공격 준비 `windup`
- 조작감 (`04_combat.js`, `09_player.js`): 대시 쿨 `DASH_CD`, 필살기 쿨 `SPC_CD` · 게이지 `GAUGE_HIT` / `GAUGE_KILL`, 공속 상한 `aspdEff`, 3타 후딜 `comboRecover`
- 상점 강화 `UPG` (`03_state.js`): 항목마다 효과 `per`, 단계 수 `max`, 단계별 가격 목록 `cost`
- 카드 `CARDS` (`06_levelup.js`): 카드마다 등급별 값 `t: [일반, 고급, 희귀, 영웅, 전설]`. 아직 없는 기술 카드는 등급 없이 Lv1, 가진 기술 카드만 등급(`SKILL_RAR`)으로 1~3레벨. 마지막 화면에 나왔다가 안 고른 카드는 다음 화면에서 뽑힐 무게 `REPEAT_W`
- 기술 `SKILLS`, 레벨표 `SKL` (`07_skills.js`): 기술마다 Lv1~5 값 배열. 한 레벨에 한두 값만 오른다
- 웨이브 (`05_enemies.js`): 1~20 적 수 `WAVE_N`(보스 웨이브는 함께 나오는 졸개 수), 물량 웨이브 `HORDE`(7·8 중 하나, 12·13 중 하나를 판마다 뽑음), 21부터는 40+8(w-1). 몬스터 `MT`
- 혈정 공식: `buildTally` (`09_player.js`)
- 보스 상자 `CHEST` (`07_skills.js`): 셋 중 하나 고르기. 진화가 되면 그중 하나가 진화, 보유 기술 +`skillLv` 레벨, 나머지는 `statR` 등급 능력치 카드
- 최종 보스·승리 (`05_enemies.js`): 웨이브 `FINAL_WAVE`(20) 보스는 `BOSS_TIERS` 넷째 줄, 체력과 지진 공격은 `FINAL`. 이기면 `WIN`(대기 시간, 승리 보너스 혈정) 뒤 정산 또는 계속하기(21부터 무한). 저주 N단계에서 이기면 N+1단계가 열린다(`curseMax`, `03_state.js`)
- 변종 (`05_enemies.js`): 돌진 구울 `CHARGER`(웨이브 9부터), 자폭 박쥐 `BOMBER`(13부터). `share` 는 [웨이브, 섞이는 비율] 표
- 처음 하는 판 보정 (`05_enemies.js`): 웨이브 4까지 엘리트 피해·준비 시간 `BRUTE_EARLY`, 웨이브 3까지 정리 회복 `WAVE_HEAL_EARLY`, 마지막 몇 마리 끌어오기 `HUNT`, 첫 판은 첫 입력 전까지 적이 나오지 않는다(`FIRST_KEYS`)
- 도전 과제 `ACH` (`10b_achieve.js`): 조건 `goal`, 보상 혈정 `reward`
- 무기 소환 (`10c_gacha.js`)
  - 등급 15단계 `GRADES`: d, c, b, a, s, pikachu, usagi_x, jjangu, sumin, doraimon, ruphie, conan, naruto, kimbujang, david. **david 는 등급을 더 추가해도 늘 최고 등급이다(사용자 지정). 새 등급은 배열에서 david 앞에 넣고 `FUSE` 에도 한 칸 넣는다. david 무기와 전용 연출은 `G_TOP`(마지막 등급)을 따라간다.** 등급마다 확률 `rate`(합 100), 공격력 배수 `mul`(0.85 ~ 5), 강화 한도를 넘은 사본을 돌려주는 혼석 `back`
  - 무기 `WEAPONS`: 공격 속도 `spd`, 사거리 `reach`, 넉백 `kb`, 치명타 확률 `crit`·피해 `cdm`, 특성 `trait.k`(frost 둔화, leech 흡혈, burn 화상, chain 번개 연쇄, wave 검기, boom 폭발, quake 땅 찧기, vortex 끌어모으기, rain 피의 비, cannon 관통 포탄, horn 뿔 돌진, spiral 소용돌이 구슬, cqc 굳히기+메치기, sande 잔상+3타 질주(플레이어 상태 `sande`: 무적, 적 사이를 한 명당 0.06초로 내달리며 표시한 뒤 멈출 때 한꺼번에 베기. `sandeMove`·`sandeBurst`), gatling 연타+충격파). 무기 배수는 기본 공격과 필살기에만 붙고 기술에는 붙지 않는다
  - 값: 1회 `PULL_COST` 100, 10회 `PULL10_COST` 1,000 (10회는 B 이상 1장 확정), 100회 `PULL100_COST` 10,000 (작은 카드 100장을 빠르게 연속으로 뒤집는다, 약 5초. 탭 = 더 빨리, Esc = 모두 열기), 첫 방문 선물 `GIFT_GEMS` 3,000, S 이상 소프트 천장 `PITY_SOFT` 50회부터 회당 +6%, 확정 `PITY_HARD` 70회. 같은 무기는 +1~+5 강화(공격력 +10%씩)
  - 합성 `FUSE` (무기고, F 한 등급 / R 모두): 같은 등급의 남는 사본(무기마다 첫 1개를 뺀 나머지) 여러 개 → 다음 등급 무기 1개. 필요한 수는 d 12, c 10, b 9, a 8, s 8, pikachu 7, usagi_x 7, jjangu 6, sumin 6, doraimon 5(→ ruphie 1), ruphie 4, conan 4, naruto 3, kimbujang 3(→ david 1). 인접 등급의 확률 차이(1.4~2.5배)보다 늘 1.9~8.5배 비싸게 잡아 소환이 주된 길이고 합성은 중복이 가는 곳이다. 낮은 등급일수록 손해가 크다
  - 높은 등급 무기 이름: pikachu 백만 볼트 낫, usagi_x 우나야하, jjangu 씰룩씰룩 엉덩이 망치, sumin 현우, doraimon 공기포, ruphie 고무고무, conan 미란이의 뿔, naruto 나선환, kimbujang CQC, david 싼데비슷한(사용자 지정)
  - 소환 레벨 `LV_PULLS`: 20레벨. 누적 50회에 2레벨, 3,600회 10레벨, 50,000회 20레벨. 레벨마다(상대 증가) conan 이상 +8%, S~ruphie +2.5%, B·A +1%, 그만큼 D·C 가 준다(`ratesAt`). S 이상 합계 8.0% → 12%, david 0.005% → 0.0126%. 레벨이 오르면 혼석 `lvGift` 500×(레벨-1). 참고: 메이플 키우기 무기 소환(18레벨, 레벨 보상, 표: idle.maplestorywiki.net/w/Weapon_Summon), 버섯커 키우기 램프(25레벨, 희귀 등급일수록 가파르게 상승, 표: theriagames.com/legend-of-mushroom/guides/lom-magic-lamp), 디지몬 UP(2레벨 50회, 뒤로 갈수록 필요 횟수 증가: gamewith.net/digimonup/76284)
  - 혼석: 판이 끝날 때 25×웨이브 + 100×보스 + 처치/8 (+500 승리), `gachaPayout`
  - 기본 무기 '사신의 낫'(C, 모든 값 1배). 봇·`simRun` 은 늘 기본 무기라 밸런스 곡선은 그대로다. 높은 등급 무기를 쥐면 그만큼 쉬워진다(의도)
  - 연출: 전체 화면에 등급 이름이 뜨는 연출은 `G_NEW`(conan) 이상에만 나온다(사용자 지정). 건너뛰기로도 지나치지 않는다. S~ruphie 는 제단 색과 카드 자리의 충격파·불꽃만. 제단에 '???' 가 뜨면 conan 이상 예고다. david 는 전용 장면(암전 속 심장 박동 → 잔상 질주 → 폭발, `DAVID_PRE`). 흔들림·번쩍임은 설정 값을 따른다
  - 참고한 게임: 확률 공개·10회 확정·소프트/하드 천장(원신, 붕괴: 스타레일), 결과보다 먼저 빛 색으로 등급 예고(원신 유성, 블루 아카이브), 탭할 때마다 색이 한 단계씩 오르다 멈칫하는 연출(브롤스타즈 스타 드롭), 한 장씩 뒤집기와 고등급 전체 화면(FGO, 니케), 중복은 강화로(원신 재련), 무기마다 다른 공격 특성(하데스 무기, 뱀서·브로타토)
- 게임 중 ` 키: 디버그 패널. 패널이 열린 상태에서 B = 봇이 플레이, N = 4배속
- 브라우저 콘솔: `simRun(defSave())` 한 판, `simCampaign(40)` 강화를 사며 40판 연속. 저장 데이터는 건드리지 않는다
- 기획서의 목표 곡선(누적 판 수별 사망 웨이브)과 봇 실측 차트를 기준으로 맞춘다. 2026-12-13 대시·필살기 너프 후 `dmgBase` 1.4, `bossHp` 0.75, `priceExp` 2.2 로 다시 맞춤
- 2026-12-15 블라인드 플레이테스트 반영: 캐릭터 해금가 500/800/1,200/2,000, `dmgEarly` 1.085, 큰 피해 직후 긴 무적 `MERCY` (`05_enemies.js`), 엘리트(브루트) 동시 수 상한 1+웨이브/4. 봇 캠페인 1~5판 7.0 · 6~10판 11.4 · 11~20판 15.1 웨이브(이전 7.9 · 9.4 · 12.4)
- 2026-12-15 2차: 웨이브 5 보스 `KNIGHT` (`05_enemies.js`: 체력 ×1.45, 분노 페이즈, 공격력 `MT.knight.dmg` 14), 마지막 적 추적 `HUNT`, 스폰 최소 거리 `SPAWN_MIN`, 포기 정산 ×0.75. 봇 캠페인 7.5 · 12.3 · 15.2 웨이브
- 2026-12-16 3차: 강화 가격은 단계별 배수 표(기본가 20 → 40 → 120 → 320 → 720, `03_state.js`), `dmgBase` 1.4 · `dmgEarly` 1.10, 웨이브 1~2 완화 표 `EARLY`, 웨이브 사이 휴식 5초 + 최대 체력 15% 회복, 보스 웨이브 졸개 8+4w. 웨이브 10 보스 '성기사단장', 15 이후 '각성한 성기사단장'. 봇 캠페인 8.2 · 12.0 · 15.6 웨이브
- 2026-12-22 4차(공식으로 채운 표를 손으로 짠 표로, 규칙 G-01·G-02, docs/reference/patterns.md P-N1~P-N3). 상점은 모든 항목이 같이 쓰던 배율표(10단계에 377배)를 버리고 항목마다 가격 목록 `cost` 와 단계 수(1~8)를 따로 둔다. 효과는 단계당 +5%·+10%·+25% 처럼 크게, 옛 저장은 전액 환불. 카드는 등급 배율(1/1.3/1.6/2/3) 대신 카드마다 등급별 값, 기술은 레벨마다 한두 값만 오르는 표 `SKL`, 웨이브 1~20 은 표 `WAVE_N`(보스 뒤 쉬는 웨이브, 물량 웨이브 두 번, 16부터 20 까지 오르막). 화면의 % 수치 중 5의 배수 58% → 88%, 등차 레벨표 6 → 0. 봇 캠페인(156회) 7.9, 12.6, 15.7 웨이브(바꾸기 전 84회 8.0, 12.6, 15.7). 강화 없는 첫 판 봇 6.2, 사람 흉내 봇 4.7(각 180판). 40판 캠페인의 21~40판 19.2(전 18.2). 상점 전부 사는 값 236,650 → 65,395 혈정

## 저장 데이터

- `localStorage` 키 `crimsonReaper.save.v1`, 구조는 `defSave()` (`03_state.js`)
- 새 필드는 `defSave()` 에 기본값만 추가하면 된다. `loadSave()` 가 기존 저장에 기본값을 섞는다(객체는 한 단계 깊이까지)
- `upV`: 상점 가격표 판. 없으면(2026-12-22 전 저장) `refundOldShop` 이 옛 가격표로 쓴 혈정을 모두 돌려주고 강화를 비운다. 상점을 처음 열 때 한 번 알린다(`refund`)
- `totals`: 누적 기록(도전 과제와 캐릭터 해금 조건이 읽는다. `ghoulC`·`batX`·`evos`·`cleanBoss`·`wins` 는 판 중에 바로 오른다), `ach`: 받은 도전 과제 보상, `best.winCurse`·`best.winChars`: 이긴 저주 단계와 캐릭터
- `gacha`: 무기 소환. `gems` 혼석, `owned` 무기별 보유 수(1 = 기본, 2 이상은 강화), `eq` 장착 무기, `pity` 천장 카운트, `pulls` 누적 소환 수, `fused` 누적 합성 수, `gift` 첫 선물 받음. `defSave()` 에는 없고 `gachaSave()` 가 처음 쓸 때 만든다
- `opt`: 설정. 효과음·음악은 0~10 단계, `flash` 는 화면 번쩍임(보통/약하게/끄기)
- 구조를 크게 바꿀 때만 키 버전을 올리고 옛 데이터를 옮기는 코드를 넣는다

## 소리

- 효과음은 전부 녹음 샘플이다(오실레이터 합성 없음). `build_sfx.py` 의 `SOUNDS` 표가 소리마다 변주(2~6개)와 층(파일·자를 길이·음량·지연·피치)을 정하고, 겹친 결과를 분류별 목표 음량(EBU R128 순간 최대, LUFS)에 맞춘 뒤 트루피크 -1.5 dBTP 아래로 눌러 44.1kHz 모노 mp3 로 굽는다.
  - 목표: 메뉴 -24~-30 · 자주 나는 소리(휘두르기·결정·투사체) -20~-25 · 타격·처치 -17~-21 · 피격 -15 · 큰 사건(필살기·보스·웨이브) -12~-16
  - 노트북·폰 스피커에서도 들려야 하는 소리(피격·사망·보스 공격 예고)는 150Hz 아래를 깎아(`shelf`) 중역이 올라오게 한다. 모든 소리는 35Hz 아래를 자른다.
- 다시 굽기: `python3 -I build_sfx.py <원본 폴더> [--fetch] [--only sfx|music]`. `--fetch` 는 없는 팩을 받아 푼다(curl, unzip).
- 재생(`01_core.js`)
  - `SOUND` 표: 소리마다 음량, 매번 피치(±반음)·음량(±dB) 흔들기, 동시에 울릴 수 있는 수, 다시 울리기까지 최소 간격, 우선순위, 버스(sfx / ui)
  - 같은 변주를 연달아 고르지 않는다(변주 4개 이상이면 최근 2개 제외). 같은 소리가 겹치면 새로 울리는 쪽을 조금씩 작게 한다.
  - 효과음 버스 전체 동시 재생은 24개까지, 넘으면 우선순위가 낮고 오래된 것부터 끊는다.
  - 적·보스 소리는 화면 위치에 따라 좌우로 살짝 치우친다(최대 55%).
  - 일시정지·레벨업·상자 창에서는 효과음 버스를 저역통과(650Hz)로 먹먹하게 하고 음악을 줄인다. 웨이브 사이 쉬는 시간에는 음악을 낮추고 바람 소리를 올린다.
  - 음악: 타이틀·상점·캐릭터 화면은 title, 전투는 battle, 보스가 살아 있으면 boss (1.4초 교차). 죽으면 음악을 끄고 3초 뒤 title.
  - 마지막에 안전 리미터(-3 dBFS). 크롬의 압축기가 스스로 붙이는 보정 이득(+1.7 dB)은 뒤의 게인으로 되돌려 둔다.
- 그리기 비용(아이패드): 원과 빛은 `pxEllipse`, 테두리·그림자 글자는 `ptext` 가 한 번 그린 그림을 보관해 재사용한다. 바닥은 640×360 에 모아 한 번에 깐다. 공격 예고 모양은 `teleField` 로 한 번만 계산한다. 새 효과를 넣을 때 프레임마다 `fillRect` 를 수백 번 부르거나 `createPattern` 으로 칠하지 않는다
- 시작 웨이브: 치트 주소(`game/?money`, `CHEAT`)에서만 타이틀에서 1~50(`START_MAX`)을 자유롭게 고른다(사용자 지정). 일반 주소는 상점에서 연 웨이브만 고른다. 상점 '시작 웨이브'가 허용하는 범위(1·4·7·11)를 넘기면 `run.free`: 건너뛴 웨이브의 혈정·혼석 0, 최고 웨이브·점수, 승리 기록, 웨이브 도전 과제에 안 남는다. 건너뛴 만큼 레벨을 받고 시작한다(`estLevel`)
- 버스 음량(`SFX_BASE` 등)은 봇 플레이 녹음으로 맞췄다: 전투 통합 약 -18 LUFS, 트루피크 -2 dBTP 아래, 리미터가 1 dB 넘게 일하는 시간 0.5% 미만. 콘솔에서 `AUD.stats` 로 재생·생략·끊김 수와 리미터 작동을 볼 수 있다.
- 설정의 '효과음'(sfx + ui 버스)과 '음악'(음악 버스)은 따로 조절된다(`audioOpts()`).

## 배포

Artifact 는 여러 파일로 올린다: `index.html` + `assets/atlas.js` + `assets/atlas*.png` + `assets/sfx.js` + `assets/music/*` + `src/*.js`.
파일당 한도 15MB(그림), 16MB(텍스트), 한 버전 전체 256MB. 아틀라스는 페이지로 나뉘므로 그림이 늘어도 파일당 한도에 걸리지 않는다.
아틀라스 장 수가 바뀌면 없어진 장은 배포에서도 지운다.

## GitHub Pages

Settings → Pages 는 "Deploy from a branch / main / (root)" 로 둔다. 저장소 루트의 `index.html` 이 `game/` 으로 넘겨주고, `.nojekyll` 이 Jekyll 처리를 끈다. `main` 에 푸시하면 몇 분 안에 반영된다. 주소: `https://pswego.github.io/crimson-reaper/`

## AI 티 점검 (`tools/ai-check/`, 기준 문서 `docs/ai-check/`)

문구·화면·그림이 'AI 가 만든 티' 를 내는지 사람이 만든 게임과 대조해 재는 도구. 규칙과 근거는 `docs/ai-check/`(규칙 문서, 판정 기준), 실제 게임 문구는 `docs/reference/`(한국어 원작 게임 말뭉치 `ko-corpus.tsv`, 원어 표 `ko-origin.tsv`).

- `node tools/ai-check/lint.mjs`: 게임 문구를 뽑아(`out/strings.tsv`) 규칙과 대조한다. 문구 점수 목표 5 이하(S1 0). 정당한 예외는 `allow.json` 에 근거와 함께
- `python3 -I tools/ai-check/pixel_stats.py`: 아틀라스 색 수·반투명 비율
- `node tools/ai-check/blindmix.mjs make --seed N --real ko`: 우리 문구, 한국어 원작 게임 문구, 클로드 대조군을 섞은 블라인드 세트(줄 단위). `score 답.tsv …` 로 채점
- `node tools/ai-check/blindmix.mjs make-src --seed N` / `score-src 답.tsv …`: 출처(게임)별로 묶어 보여 주고 묶음마다 AI 확률을 매기는 판정. 줄 단위에서는 우리 문구만 한 게임이라 덩어리로 알아보이는 문제를 막는다
- 판정자는 저장소를 모르는 에이전트로 띄우고 `out/blind/set*.md` 한 파일만 읽게 한다. 정답(`key*.tsv`)은 판정자에게 주지 않는다. 절차와 합격 기준은 `docs/ai-check/blind-test.md`
