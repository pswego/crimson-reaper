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
```

| 파일 | 내용 |
|---|---|
| `01_core.js` | 캔버스·화면 크기, 입력, 소리 재생(효과음·음악, 아래 '소리') |
| `02_sprites.js` | 아틀라스 로드(여러 장), `drawA` / `drawNum` / `drawWord` / `drawIcon`, 월드 배경 |
| `02b_ui.js` | UI 키트: 폰트, 이징·`anim()` 보간, `panel` / `uiButton` / `vMenu` / `pill` / `hintRow`, 화면 전환 페이드 |
| `03_state.js` | 게임 상태 변수, 저장(`SAVE`), 상점 강화(`UPG`), 캐릭터(`CHARS`), `newPlayer` / `resetGame` |
| `04_combat.js` | 이펙트, 공격 판정(`COMBO`, `SPECIAL`, `doHit`, `damageEnemy`, `killEnemy`), 대시·필살기 |
| `05_enemies.js` | 몬스터 정의(`MT`), 성장 곡선(`hpCurve`, `dmgCurve`, `BAL`), 몬스터 AI, 웨이브 |
| `06_levelup.js` | 경험치 결정, 등급·카드(`RAR`, `CARDS`), 레벨업 화면 |
| `07_skills.js` | 기술 10종(`SKILLS`), 진화, 보스 상자 룰렛 |
| `08_debug.js` | 디버그 패널, 자동 플레이 봇, 밸런스 시뮬레이터 |
| `09_player.js` | 플레이어 이동·상태, 파티클 갱신, 사망 정산 |
| `10_menus.js` | 상점, 설정, 캐릭터 선택 화면 |
| `11_render.js` | 월드·HUD 그리기 |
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
   - 캐릭터: `CHARS` 에 `ready: !!ATLAS.xx_idle, map: sheetMap('xx'), scale: 1, portrait: ['xx_idle', 0, 1.6]` (`03_state.js`)
   - 아이콘: `sprites.json` 의 `ids` 순서가 카드·기술 `id` 와 같으면 자동으로 `ic_<id>` 가 쓰인다
   - 단어·이펙트: 그림이 없으면 글꼴·도형으로 그리는 대체 코드가 있으니, 새 이름을 쓰는 곳만 `ATLAS.이름` 으로 확인하고 그린다

다운로드는 ChatGPT의 다운로드 버튼으로만 된다(페이지 보안 정책 때문에 자동 전송은 막힘). 이미지마다 저장 창에서 "저장"을 눌러야 한다. 무료 계정은 하루에 이미지 5장 정도로 제한된다.

## 밸런스 조절

- `BAL` (`05_enemies.js`): 보스 체력 `bossHp`, 경직 저항 `poise`, 적 공격력 `dmgBase` / `dmgEarly` / `dmgExp`, 적 체력 `hpEarly` / `hpExp`, 공격 준비 `windup`, 강화 가격 지수 `priceExp`
- 조작감 (`04_combat.js`, `09_player.js`): 대시 쿨 `DASH_CD`, 필살기 쿨 `SPC_CD` · 게이지 `GAUGE_HIT` / `GAUGE_KILL`, 공속 상한 `aspdEff`, 3타 후딜 `comboRecover`
- 상점 강화 `UPG` (`03_state.js`), 카드 `CARDS` (`06_levelup.js`), 기술 `SKILLS` (`07_skills.js`), 몬스터 `MT` (`05_enemies.js`)
- 혈정 공식: `buildTally` (`09_player.js`)
- 게임 중 ` 키: 디버그 패널. 패널이 열린 상태에서 B = 봇이 플레이, N = 4배속
- 브라우저 콘솔: `simRun(defSave())` 한 판, `simCampaign(40)` 강화를 사며 40판 연속. 저장 데이터는 건드리지 않는다
- 기획서의 목표 곡선(누적 판 수별 사망 웨이브)과 봇 실측 차트를 기준으로 맞춘다. 2026-12-13 대시·필살기 너프 후 `dmgBase` 1.4, `bossHp` 0.75, `priceExp` 2.2 로 다시 맞춤
- 2026-12-15 블라인드 플레이테스트 반영: 캐릭터 해금가 500/800/1,200/2,000, `dmgEarly` 1.085, 큰 피해 직후 긴 무적 `MERCY` (`05_enemies.js`), 엘리트(브루트) 동시 수 상한 1+웨이브/4. 봇 캠페인 1~5판 7.0 · 6~10판 11.4 · 11~20판 15.1 웨이브(이전 7.9 · 9.4 · 12.4)
- 2026-12-15 2차: 웨이브 5 보스 `KNIGHT` (`05_enemies.js`: 체력 ×1.45, 분노 페이즈, 공격력 `MT.knight.dmg` 14), 마지막 적 추적 `HUNT`, 스폰 최소 거리 `SPAWN_MIN`, 포기 정산 ×0.75. 봇 캠페인 7.5 · 12.3 · 15.2 웨이브
- 2026-12-16 3차: 강화 가격은 단계별 배수 표(기본가 20 → 40 → 120 → 320 → 720, `03_state.js`), `dmgBase` 1.4 · `dmgEarly` 1.10, 웨이브 1~2 완화 표 `EARLY`, 웨이브 사이 휴식 5초 + 최대 체력 15% 회복, 보스 웨이브 졸개 8+4w. 웨이브 10 보스 '성기사단장', 15 이후 '각성한 성기사단장'. 봇 캠페인 8.2 · 12.0 · 15.6 웨이브

## 저장 데이터

- `localStorage` 키 `crimsonReaper.save.v1`, 구조는 `defSave()` (`03_state.js`)
- 새 필드는 `defSave()` 에 기본값만 추가하면 된다. `loadSave()` 가 기존 저장에 기본값을 섞는다(객체는 한 단계 깊이까지)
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
- 버스 음량(`SFX_BASE` 등)은 봇 플레이 녹음으로 맞췄다: 전투 통합 약 -18 LUFS, 트루피크 -2 dBTP 아래, 리미터가 1 dB 넘게 일하는 시간 0.5% 미만. 콘솔에서 `AUD.stats` 로 재생·생략·끊김 수와 리미터 작동을 볼 수 있다.
- 설정의 '효과음'(sfx + ui 버스)과 '음악'(음악 버스)은 따로 조절된다(`audioOpts()`).

## 배포

Artifact 는 여러 파일로 올린다: `index.html` + `assets/atlas.js` + `assets/atlas*.png` + `assets/sfx.js` + `assets/music/*` + `src/*.js`.
파일당 한도 15MB(그림), 16MB(텍스트), 한 버전 전체 256MB. 아틀라스는 페이지로 나뉘므로 그림이 늘어도 파일당 한도에 걸리지 않는다.
아틀라스 장 수가 바뀌면 없어진 장은 배포에서도 지운다.

## GitHub Pages

Settings → Pages 는 "Deploy from a branch / main / (root)" 로 둔다. 저장소 루트의 `index.html` 이 `game/` 으로 넘겨주고, `.nojekyll` 이 Jekyll 처리를 끈다. `main` 에 푸시하면 몇 분 안에 반영된다. 주소: `https://pswego.github.io/crimson-reaper/`
