# AI 티 문구 검사 결과 (lint)

만든 도구: `node tools/ai-check/lint.mjs`. 규칙은 docs/ai-check/rules/, 예외는 tools/ai-check/allow.json.

검사한 소스: game/src

## 요약

| 항목 | 값 |
|---|---|
| 문구 점수 (S1×5 + S2×2 + S3×1, 낮을수록 좋음) | **3** |
| S1 위반 | 0 |
| S2 위반 | 1 |
| S3 위반 | 1 |
| 코드 신호 점수 (걸린 코드 규칙마다 S1×5 + S2×2 + S3×1) | **5** |
| 예외로 뺀 것 | 19 |
| 화면 문자열 수 | 472 |
| 한국어 문자열 수 | 460 |
| 설명문(desc/sub 등) 수 | 62 |
| 설명문 평균 길이(글자) | 19.5 |
| 설명문 길이 표준편차 | 12.9 |
| 설명문 중 괄호 포함 비율 | 0.05 |
| 띄운 가운뎃점(" · ") 총수 | 0 |
| 붙인 가운뎃점("A·B") 총수 | 0 |
| 쌍점(:) 포함 문자열 수 | 10 |
| 느낌표 포함 문자열 수 | 0 |

## 규칙별 위반 수

| ID | 심각도 | 이름 | 개수 |
|---|---|---|---|
| G-04 | S2 | 생성형 이름 어휘 (피·핏빛·진홍·그림자·망령·심연·공허·서약 / Crimson·Void·Echo) | 1 |
| K-08 | S3 | 조사 없는 명사 나열 (전보식) | 1 |

## 코드 신호

판정이 아니라 신호다. 0 이 목표인 것(A-01, A-06, U-01, P-02, P-02b, C-23)과 기준선보다 줄이는 것(나머지)이 있다. docs/ai-check/README.md 참고.

| ID | 심각도 | 이름 | 수 | 위치 |
|---|---|---|---|---|
| A-01 | S1 | 오실레이터 합성음 (createOscillator / sTone 호출) | 0 |  |
| A-06 | S1 | 배경음악 없음 (music 재생 코드·파일) | 0 |  |
| C-20 | S2 | 생성물에 흔한 기본 글꼴 (Inter/Playfair/Cinzel/Space Grotesk/Roboto) | 0 |  |
| U-01 | S1 | 보라·남색 액센트 색 (색상 250~290°) | 0 |  |
| U-04 | S2 | 장식 그라데이션 (createLinearGradient/RadialGradient) | 0 |  |
| U-05 | S2 | 글로우·소프트 그림자 (shadowBlur > 0) | 0 |  |
| C-22 | S2 | 둥근 모서리 일괄 (roundRect) | 0 |  |
| C-27 | S2 | 맥박처럼 깜빡이는 배지·글자 (Math.sin(time*k) 크기/투명도) | 1 | 12_main.js 1회 |
| C-23 | S1 | 틴트 검정·고정폭 글꼴 라벨 (#0b0b0b, #111, monospace) | 0 |  |
| P-02 | S1 | 픽셀아트 스무딩·비정수 배율 (imageSmoothingEnabled = true / zoom 소수) | 0 |  |
| P-02b | S1 | 빌드에서 픽셀아트를 부드러운 보간으로 축소 (build.py 의 LANCZOS/BICUBIC/BILINEAR) | 0 |  |
| P-08 | S2 | 반투명 페이드 파티클·빛 원 (globalAlpha 대입) | 30 | 02_sprites.js 4회, 02b_ui.js 2회, 04_combat.js 3회, 10_menus.js 4회, 11_render.js 17회 |
| P-09 | S3 | 스프라이트 크기 트윈·회전 (ctx.scale/rotate) | 8 | 02_sprites.js 3회, 02b_ui.js 1회, 04_combat.js 1회, 07_skills.js 1회, 11_render.js 2회 |
| G-02 | S3 | 등차 수열 수치표 (예: [30, 40, 50, 60, 70]) | 0 |  |

## 화면 묶음(파일)별 문체 분포 (K-05 근거)

| 파일 | 문체 |
|---|---|
| 03_state.js | 합쇼체 27, 명사형 종결 2 |
| 05_enemies.js | 합쇼체 1 |
| 06_levelup.js | 합쇼체 8 |
| 07_skills.js | 합쇼체 13 |
| 10_menus.js | 합쇼체 21, 명사형 종결 1 |
| 11_render.js | 합쇼체 2 |
| 12_main.js | 합쇼체 7 |

## 같은 뜻 다른 말 (K-11 근거)

| 묶음 | 쓰인 횟수 |
|---|---|

## 위반 목록

### G-04 생성형 이름 어휘 (피·핏빛·진홍·그림자·망령·심연·공허·서약 / Crimson·Void·Echo) (S2) — 1건

| 위치 | 걸린 부분 | 문자열 |
|---|---|---|
| ../index.html:5 | Crimson | Crimson Reaper |

### K-08 조사 없는 명사 나열 (전보식) (S3) — 1건

| 위치 | 걸린 부분 | 문자열 |
|---|---|---|
| 11_render.js:728 | 웨이브 레벨 처치 시간 | 웨이브 {}⏎레벨 {}⏎처치 {}⏎시간 {} |

## 예외로 뺀 것 (allow.json)

| 규칙 | 위치 | 문자열 | 이유 |
|---|---|---|---|
| K-05 | 03_state.js:72 | 대시 쿨타임 | 상점·설정 항목 이름(라벨)이다. K-05 규칙 문서의 예외에 따라 라벨은 문체가 없다. '쿨타임'·'흔들림'이 명사형 어미(임/림)로 잘못 읽혔다. '화면 흔들림'은 Brotato 메뉴 라벨과 같다(ko-corpus.tsv). |
| K-05 | 03_state.js:72 | 대시 쿨타임 {} | 상점·설정 항목 이름(라벨)이다. K-05 규칙 문서의 예외에 따라 라벨은 문체가 없다. '쿨타임'·'흔들림'이 명사형 어미(임/림)로 잘못 읽혔다. '화면 흔들림'은 Brotato 메뉴 라벨과 같다(ko-corpus.tsv). |
| K-05 | 10_menus.js:119 | 화면 흔들림 | 상점·설정 항목 이름(라벨)이다. K-05 규칙 문서의 예외에 따라 라벨은 문체가 없다. '쿨타임'·'흔들림'이 명사형 어미(임/림)로 잘못 읽혔다. '화면 흔들림'은 Brotato 메뉴 라벨과 같다(ko-corpus.tsv). |
| K-10 | 02_sprites.js:141 | 콤보 | K-10 규칙 문서의 예외 조항(장르 관례 음차는 허용, 한 가지로 통일). 3차 블라인드 판정자 4명이 '연타 유지 시간', '연타 100마다 피해'를 용어 대신 풀어 쓴 라벨로 지적했다(t4/judge2, judge3 score_ab.md). 그래서 통합 결정으로 게임 전체를 '콤보'로 통일했다. 말뭉치(VS, Brotato, Diablo)에는 콤보 개념이 없으므로 레퍼런스 근거는 보강이 필요하다. |
| K-10 | 03_state.js:57 | 콤보 피해 | K-10 규칙 문서의 예외 조항(장르 관례 음차는 허용, 한 가지로 통일). 3차 블라인드 판정자 4명이 '연타 유지 시간', '연타 100마다 피해'를 용어 대신 풀어 쓴 라벨로 지적했다(t4/judge2, judge3 score_ab.md). 그래서 통합 결정으로 게임 전체를 '콤보'로 통일했다. 말뭉치(VS, Brotato, Diablo)에는 콤보 개념이 없으므로 레퍼런스 근거는 보강이 필요하다. |
| K-10 | 03_state.js:57 | 콤보 피해 +{} | K-10 규칙 문서의 예외 조항(장르 관례 음차는 허용, 한 가지로 통일). 3차 블라인드 판정자 4명이 '연타 유지 시간', '연타 100마다 피해'를 용어 대신 풀어 쓴 라벨로 지적했다(t4/judge2, judge3 score_ab.md). 그래서 통합 결정으로 게임 전체를 '콤보'로 통일했다. 말뭉치(VS, Brotato, Diablo)에는 콤보 개념이 없으므로 레퍼런스 근거는 보강이 필요하다. |
| K-10 | 03_state.js:58 | 콤보 100마다 피해가 이만큼 늘어납니다(최대 +60%). | K-10 규칙 문서의 예외 조항(장르 관례 음차는 허용, 한 가지로 통일). 3차 블라인드 판정자 4명이 '연타 유지 시간', '연타 100마다 피해'를 용어 대신 풀어 쓴 라벨로 지적했다(t4/judge2, judge3 score_ab.md). 그래서 통합 결정으로 게임 전체를 '콤보'로 통일했다. 말뭉치(VS, Brotato, Diablo)에는 콤보 개념이 없으므로 레퍼런스 근거는 보강이 필요하다. |
| K-10 | 03_state.js:150 | 콤보 100 달성 ({}/100) | K-10 규칙 문서의 예외 조항(장르 관례 음차는 허용, 한 가지로 통일). 3차 블라인드 판정자 4명이 '연타 유지 시간', '연타 100마다 피해'를 용어 대신 풀어 쓴 라벨로 지적했다(t4/judge2, judge3 score_ab.md). 그래서 통합 결정으로 게임 전체를 '콤보'로 통일했다. 말뭉치(VS, Brotato, Diablo)에는 콤보 개념이 없으므로 레퍼런스 근거는 보강이 필요하다. |
| K-10 | 06_levelup.js:25 | 콤보 유지 시간 | K-10 규칙 문서의 예외 조항(장르 관례 음차는 허용, 한 가지로 통일). 3차 블라인드 판정자 4명이 '연타 유지 시간', '연타 100마다 피해'를 용어 대신 풀어 쓴 라벨로 지적했다(t4/judge2, judge3 score_ab.md). 그래서 통합 결정으로 게임 전체를 '콤보'로 통일했다. 말뭉치(VS, Brotato, Diablo)에는 콤보 개념이 없으므로 레퍼런스 근거는 보강이 필요하다. |
| K-10 | 06_levelup.js:26 | 콤보 100마다 오릅니다(최대 +60%). | K-10 규칙 문서의 예외 조항(장르 관례 음차는 허용, 한 가지로 통일). 3차 블라인드 판정자 4명이 '연타 유지 시간', '연타 100마다 피해'를 용어 대신 풀어 쓴 라벨로 지적했다(t4/judge2, judge3 score_ab.md). 그래서 통합 결정으로 게임 전체를 '콤보'로 통일했다. 말뭉치(VS, Brotato, Diablo)에는 콤보 개념이 없으므로 레퍼런스 근거는 보강이 필요하다. |
| K-10 | 06_levelup.js:26 | 콤보 피해 | K-10 규칙 문서의 예외 조항(장르 관례 음차는 허용, 한 가지로 통일). 3차 블라인드 판정자 4명이 '연타 유지 시간', '연타 100마다 피해'를 용어 대신 풀어 쓴 라벨로 지적했다(t4/judge2, judge3 score_ab.md). 그래서 통합 결정으로 게임 전체를 '콤보'로 통일했다. 말뭉치(VS, Brotato, Diablo)에는 콤보 개념이 없으므로 레퍼런스 근거는 보강이 필요하다. |
| K-10 | 07_skills.js:30 | 콤보가 50 이상이면 처치한 적이 모두 폭발합니다. | K-10 규칙 문서의 예외 조항(장르 관례 음차는 허용, 한 가지로 통일). 3차 블라인드 판정자 4명이 '연타 유지 시간', '연타 100마다 피해'를 용어 대신 풀어 쓴 라벨로 지적했다(t4/judge2, judge3 score_ab.md). 그래서 통합 결정으로 게임 전체를 '콤보'로 통일했다. 말뭉치(VS, Brotato, Diablo)에는 콤보 개념이 없으므로 레퍼런스 근거는 보강이 필요하다. |
| K-10 | 09_player.js:187 | 최고 콤보 | K-10 규칙 문서의 예외 조항(장르 관례 음차는 허용, 한 가지로 통일). 3차 블라인드 판정자 4명이 '연타 유지 시간', '연타 100마다 피해'를 용어 대신 풀어 쓴 라벨로 지적했다(t4/judge2, judge3 score_ab.md). 그래서 통합 결정으로 게임 전체를 '콤보'로 통일했다. 말뭉치(VS, Brotato, Diablo)에는 콤보 개념이 없으므로 레퍼런스 근거는 보강이 필요하다. |
| K-10 | 11_render.js:389 | 콤보 | K-10 규칙 문서의 예외 조항(장르 관례 음차는 허용, 한 가지로 통일). 3차 블라인드 판정자 4명이 '연타 유지 시간', '연타 100마다 피해'를 용어 대신 풀어 쓴 라벨로 지적했다(t4/judge2, judge3 score_ab.md). 그래서 통합 결정으로 게임 전체를 '콤보'로 통일했다. 말뭉치(VS, Brotato, Diablo)에는 콤보 개념이 없으므로 레퍼런스 근거는 보강이 필요하다. |
| K-18 | 03_state.js:58 | 콤보 100마다 피해가 이만큼 늘어납니다(최대 +60%). | K-18 규칙 문서의 예외: 한도·최대치 괄호는 장르 관례다. 근거는 ko-corpus.tsv 의 Vampire Survivors 강화 설명 '랭크당 최대 체력이 10% 증가합니다(최대 +30%).'. 정의·해설 괄호는 계속 잡는다. |
| K-18 | 06_levelup.js:26 | 콤보 100마다 오릅니다(최대 +60%). | K-18 규칙 문서의 예외: 한도·최대치 괄호는 장르 관례다. 근거는 ko-corpus.tsv 의 Vampire Survivors 강화 설명 '랭크당 최대 체력이 10% 증가합니다(최대 +30%).'. 정의·해설 괄호는 계속 잡는다. |
| K-20 | 03_state.js:72 | 대시 쿨타임 | 위와 같은 라벨이다. 라벨에는 마침표를 찍지 않는다(실제 게임 메뉴 97% 명사형). |
| K-20 | 03_state.js:72 | 대시 쿨타임 {} | 위와 같은 라벨이다. 라벨에는 마침표를 찍지 않는다(실제 게임 메뉴 97% 명사형). |
| K-20 | 10_menus.js:119 | 화면 흔들림 | 위와 같은 라벨이다. 라벨에는 마침표를 찍지 않는다(실제 게임 메뉴 97% 명사형). |

## 검사한 화면 문자열 전체

<details><summary>472개</summary>

| 위치 | 키 | 문자열 |
|---|---|---|
| 02_sprites.js:141 | w_wave | 웨이브 |
| 02_sprites.js:141 | w_clear | 완료 |
| 02_sprites.js:141 | w_hits | 콤보 |
| 02_sprites.js:141 | w_crit | 치명타 |
| 02_sprites.js:141 | w_nice | 맹공 |
| 02_sprites.js:141 | w_brutal | 잔혹 |
| 02_sprites.js:141 | w_frenzy | 광란 |
| 02_sprites.js:142 | w_massacre | 학살 |
| 02_sprites.js:142 | w_levelup | 레벨 업 |
| 02_sprites.js:142 | w_execute | 처형 |
| 02_sprites.js:142 | w_mega | 삼중 치명타 |
| 02_sprites.js:142 | w_record | 신기록 |
| 02_sprites.js:142 | w_evolution | 진화 |
| 02_sprites.js:142 | w_chest | 보스 상자 |
| 03_state.js:45 |  | 타락한 성기사 |
| 03_state.js:49 | name | 공격력 |
| 03_state.js:49 |  | 공격력 +{} |
| 03_state.js:50 | desc | 모든 공격과 기술에 적용됩니다. |
| 03_state.js:51 | name | 치명타 확률 |
| 03_state.js:51 |  | 치명타 확률 +{} |
| 03_state.js:52 | desc | 기본 치명타 확률 15%에 더해집니다. |
| 03_state.js:53 | name | 치명타 피해 |
| 03_state.js:53 |  | 치명타 피해 +{} |
| 03_state.js:54 | desc | 치명타 피해는 기본 180%에서 시작합니다. |
| 03_state.js:55 | name | 공격 속도 |
| 03_state.js:55 |  | 공격 속도 +{} |
| 03_state.js:56 | desc | 레벨 업 카드와 합쳐 +60%까지 오릅니다. |
| 03_state.js:57 | name | 콤보 피해 |
| 03_state.js:57 |  | 콤보 피해 +{} |
| 03_state.js:58 | desc | 콤보 100마다 피해가 이만큼 늘어납니다(최대 +60%). |
| 03_state.js:59 | name | 필살기 피해 |
| 03_state.js:59 |  | 필살기 피해 +{} |
| 03_state.js:60 | desc | 필살기(L)에만 적용됩니다. |
| 03_state.js:61 | name | 엘리트 피해 |
| 03_state.js:61 |  | 엘리트 피해 +{} |
| 03_state.js:62 | desc | 보스에게도 효과가 있습니다. |
| 03_state.js:63 | name | 이중 치명타 |
| 03_state.js:64 |  | 이중 치명타 {} |
| 03_state.js:64 |  | 보유 |
| 03_state.js:64 |  | 없음 |
| 03_state.js:65 | desc | 치명타 확률이 100%를 넘으면 넘은 만큼의 확률로 치명타가 한 번 더 터집니다. |
| 03_state.js:66 | name | 최대 체력 |
| 03_state.js:66 |  | 최대 체력 +{} |
| 03_state.js:67 | desc | 기본 체력은 100입니다. |
| 03_state.js:68 | name | 체력 재생 |
| 03_state.js:68 |  | 체력 재생 10초마다 +{} |
| 03_state.js:69 | desc | 전투 중에 조금씩 회복합니다. |
| 03_state.js:70 | name | 방어력 |
| 03_state.js:70 |  | 방어력 +{} |
| 03_state.js:71 | desc | 받는 피해를 줄입니다.⏎방어력 20이면 피해를 29% 덜 받습니다. |
| 03_state.js:72 | name | 대시 쿨타임 |
| 03_state.js:72 |  | 대시 쿨타임 {} |
| 03_state.js:74 | name | 부활 |
| 03_state.js:74 |  | 부활 {}회 |
| 03_state.js:75 | desc | 쓰러지면 체력 절반으로 일어나고 주변 적을 밀쳐 냅니다. |
| 03_state.js:76 | name | 경험치 |
| 03_state.js:76 |  | 경험치 +{} |
| 03_state.js:77 | desc | 경험치 구슬에서 얻는 경험치가 늘어납니다. |
| 03_state.js:78 | name | 획득 범위 |
| 03_state.js:78 |  | 획득 범위 +{} |
| 03_state.js:79 | desc | 경험치 구슬을 더 먼 곳에서 끌어옵니다. |
| 03_state.js:80 | name | 탐욕 |
| 03_state.js:80 |  | 혈정 +{} |
| 03_state.js:81 | desc | 판이 끝날 때 받는 혈정이 늘어납니다. |
| 03_state.js:82 | name | 행운 |
| 03_state.js:82 |  | 행운 +{}% |
| 03_state.js:83 | desc | 레벨 업 카드가 고급 이상으로 더 자주 나옵니다. |
| 03_state.js:84 | name | 시작 카드 |
| 03_state.js:84 |  | 시작 카드 {}장 |
| 03_state.js:85 | desc | 판을 시작하자마자 레벨 업 카드를 고릅니다. |
| 03_state.js:86 | name | 시작 필살기 게이지 |
| 03_state.js:86 |  | 시작 필살기 게이지 {} |
| 03_state.js:87 | desc | 필살기 게이지가 이만큼 찬 채로 시작합니다. |
| 03_state.js:88 | name | 카드 선택지 |
| 03_state.js:88 |  | 레벨 업 카드 {}장 |
| 03_state.js:89 | desc | 레벨 업 때 카드가 3장 대신 4장 나옵니다. |
| 03_state.js:90 | name | 다시 뽑기 |
| 03_state.js:90 |  | 다시 뽑기 {}회 |
| 03_state.js:91 | desc | R을 누르면 레벨 업 카드를 모두 새로 뽑습니다.⏎횟수는 판마다 다시 채워집니다. |
| 03_state.js:92 | name | 지우기 |
| 03_state.js:92 |  | 지우기 {}회 |
| 03_state.js:93 | desc | Q를 두 번 눌러 고른 카드를 지웁니다.⏎지운 카드는 그 판 동안 사라집니다. |
| 03_state.js:94 | name | 건너뛰기 |
| 03_state.js:94 |  | 건너뛰기 {}회 |
| 03_state.js:95 | desc | 카드를 고르는 대신 체력을 20 회복합니다.⏎레벨 업 화면에서 E를 두 번 누르면 됩니다. |
| 03_state.js:96 | name | 시작 웨이브 |
| 03_state.js:96 |  | 웨이브 {}에서 시작 가능 |
| 03_state.js:96 |  | 없음 |
| 03_state.js:97 | desc | 출격할 때 A/D로 시작 웨이브를 고릅니다.⏎건너뛴 웨이브의 혈정은 절반만 받습니다. |
| 03_state.js:98 | name | 저주 |
| 03_state.js:98 |  | 적 +{}%, 혈정 +{}% |
| 03_state.js:98 |  | 꺼짐 |
| 03_state.js:99 | desc | 단계마다 적의 체력과 수가 10% 늘어납니다.⏎대신 경험치 +10%, 혈정 +15%를 받습니다. |
| 03_state.js:147 | name | 사신 |
| 03_state.js:147 |  | 체력 100 |
| 03_state.js:147 |  | 치명타 확률 15% |
| 03_state.js:149 | name | 광전사 |
| 03_state.js:149 |  | 공격 속도 +25% |
| 03_state.js:149 |  | 최대 체력 -30% |
| 03_state.js:149 |  | 체력이 낮을수록 공격력이 오릅니다. |
| 03_state.js:150 |  | 콤보 100 달성 ({}/100) |
| 03_state.js:152 | name | 묘지기 |
| 03_state.js:152 |  | 넉백과 공격 범위 +30% |
| 03_state.js:152 |  | 이동 속도 -15% |
| 03_state.js:152 |  | 3타가 땅을 내리쳐 주변 적을 띄웁니다. |
| 03_state.js:153 |  | 엘리트 100마리 처치 ({}/100) |
| 03_state.js:155 | name | 칼춤꾼 |
| 03_state.js:155 |  | 치명타 확률 +15% |
| 03_state.js:155 |  | 대시가 2회까지 충전됩니다. |
| 03_state.js:155 |  | 최대 체력 -20% |
| 03_state.js:156 |  | 웨이브 15 도달 ({}/15) |
| 03_state.js:158 | name | 흑기사 |
| 03_state.js:158 |  | 방어력 +10 |
| 03_state.js:158 |  | 대시가 닿은 적은 피해 18을 받습니다. |
| 03_state.js:158 |  | 3타 돌진 거리 1.7배 |
| 03_state.js:159 |  | 보스 10마리 처치 ({}/10) |
| 05_enemies.js:5 | name | 구울 |
| 05_enemies.js:6 | name | 박쥐 |
| 05_enemies.js:7 | name | 해골 |
| 05_enemies.js:8 | name | 거한 |
| 05_enemies.js:66 | txt | 부활 |
| 05_enemies.js:92 | name | 성기사단장 |
| 05_enemies.js:93 | name | 각성한 성기사단장 |
| 05_enemies.js:106 | txt | 분노 |
| 05_enemies.js:353 | text | 웨이브 {} |
| 05_enemies.js:368 |  | {} 나타납니다. |
| 05_enemies.js:368 |  | 이 |
| 05_enemies.js:368 |  | 가 |
| 05_enemies.js:369 |  | 대규모 습격 |
| 05_enemies.js:371 |  | 엘리트 |
| 05_enemies.js:372 |  | {} 나타납니다. |
| 05_enemies.js:372 |  | 이 |
| 05_enemies.js:372 |  | 가 |
| 05_enemies.js:373 |  | 다음 웨이브에 보스가 옵니다. |
| 05_enemies.js:373 |  | 보스까지 {}웨이브 |
| 05_enemies.js:419 | text | 웨이브 {} 완료 |
| 05_enemies.js:419 |  | 체력 +{} |
| 05_enemies.js:419 |  | 체력 가득 |
| 06_levelup.js:5 | name | 일반 |
| 06_levelup.js:6 | name | 고급 |
| 06_levelup.js:7 | name | 희귀 |
| 06_levelup.js:8 | name | 영웅 |
| 06_levelup.js:9 | name | 전설 |
| 06_levelup.js:18 | name | 백정의 칼 |
| 06_levelup.js:18 | lab | 공격력 |
| 06_levelup.js:18 | note | 기술 피해도 같이 오릅니다. |
| 06_levelup.js:19 | name | 칼바람 |
| 06_levelup.js:19 | lab | 공격 속도 |
| 06_levelup.js:20 | name | 해부학 도감 |
| 06_levelup.js:20 | lab | 치명타 확률 |
| 06_levelup.js:21 | name | 충혈된 눈 |
| 06_levelup.js:21 | lab | 치명타 피해 |
| 06_levelup.js:22 | name | 황소 심장 |
| 06_levelup.js:22 | lab | 최대 체력 |
| 06_levelup.js:22 | note | 늘어난 만큼 바로 회복합니다. |
| 06_levelup.js:23 | name | 깃털 장화 |
| 06_levelup.js:23 | lab | 이동 속도 |
| 06_levelup.js:24 | name | 넓은 베기 |
| 06_levelup.js:24 | lab | 공격 범위 |
| 06_levelup.js:24 | note | 기술 범위도 넓어집니다. |
| 06_levelup.js:25 | name | 멈춘 모래시계 |
| 06_levelup.js:25 | lab | 콤보 유지 시간 |
| 06_levelup.js:26 | name | 불붙은 해골 |
| 06_levelup.js:26 | lab | 콤보 피해 |
| 06_levelup.js:26 | note | 콤보 100마다 오릅니다(최대 +60%). |
| 06_levelup.js:27 | name | 박쥐 송곳니 |
| 06_levelup.js:27 | lab | 흡혈 확률 |
| 06_levelup.js:27 | note | 적중하면 이 확률로 체력이 1 찹니다. |
| 06_levelup.js:28 | name | 사슬 방패 |
| 06_levelup.js:28 | lab | 방어력 |
| 06_levelup.js:28 | totLab | 받는 피해 |
| 06_levelup.js:29 | name | 말굽 자석 |
| 06_levelup.js:29 | lab | 획득 범위 |
| 06_levelup.js:30 | name | 제3의 눈 |
| 06_levelup.js:30 | lab | 경험치 획득량 |
| 06_levelup.js:31 | name | 움켜쥔 주먹 |
| 06_levelup.js:31 | lab | 필살기 충전량 |
| 06_levelup.js:32 | name | 묵직한 일격 |
| 06_levelup.js:32 | lab | 넉백 거리 |
| 06_levelup.js:77 | txt | 레벨 업 |
| 06_levelup.js:166 |  | 새 기술 Lv{} |
| 06_levelup.js:166 |  | 새 기술 |
| 06_levelup.js:175 |  | 능력치 |
| 06_levelup.js:180 |  | 현재 {}{} |
| 06_levelup.js:180 |  | 최대 {} |
| 06_levelup.js:185 | pre | 진화 재료:  |
| 06_levelup.js:328 |  | 레벨 업 |
| 06_levelup.js:331 |  | 레벨 업 |
| 06_levelup.js:333 |  | 레벨 {} |
| 06_levelup.js:342 |  | R  다시 뽑기 {}회 |
| 06_levelup.js:343 |  | Q  지우기 확인 |
| 06_levelup.js:343 |  | Q  지우기 {}회 |
| 06_levelup.js:344 |  | E  건너뛰기 확인 |
| 06_levelup.js:344 |  | E  건너뛰기 {}회 |
| 06_levelup.js:346 |  | 체력이 가득 차 있어 회복은 없습니다. |
| 06_levelup.js:346 |  | 카드를 받지 않고 체력을 {} 회복합니다. |
| 06_levelup.js:349 |  | 바로 고르기 |
| 06_levelup.js:349 |  | 이동 |
| 06_levelup.js:349 |  | 고르기 |
| 06_levelup.js:350 |  | 다시 뽑기 |
| 06_levelup.js:350 |  | 지우기 |
| 06_levelup.js:350 |  | 건너뛰기 |
| 06_levelup.js:369 |  | 한 번 더 누르면 지웁니다. |
| 06_levelup.js:370 |  | 이번 판 동안 사라집니다. |
| 06_levelup.js:405 | pre | 진화: Lv5 +  |
| 07_skills.js:22 | name | 초승달 검기 |
| 07_skills.js:22 | evoName | 폭풍 검기 |
| 07_skills.js:22 | evoDesc | 모든 베기가 검기를 날립니다. |
| 07_skills.js:23 |  | 3타에 검기를 {}발 날립니다.⏎피해 {}, 관통 {} |
| 07_skills.js:23 |  | 무한 |
| 07_skills.js:24 | name | 회전 낫 |
| 07_skills.js:24 | evoName | 사신의 원무 |
| 07_skills.js:24 | evoDesc | 낫이 8개로 늘고 적을 벨 때 가끔 체력을 회복합니다. |
| 07_skills.js:25 |  | 낫 {}개가 {}주위를 돕니다.⏎피해 {} |
| 07_skills.js:25 |  | 넓게  |
| 07_skills.js:26 | name | 붉은 번개 |
| 07_skills.js:26 | evoName | 심판의 번개 |
| 07_skills.js:26 | evoDesc | 0.7초마다 번개가 적 5명을 칩니다. 번개는 모두 치명타입니다. |
| 07_skills.js:27 |  | {}초마다 번개가 적 {}명을 칩니다.⏎피해 {} |
| 07_skills.js:28 | name | 단두대 |
| 07_skills.js:28 | evoName | 공개 처형 |
| 07_skills.js:28 | evoDesc | 처형한 적이 터지며 주변 적도 휘말립니다. |
| 07_skills.js:29 |  | 보스가 아닌 적은 체력이 {}% 이하면 즉사합니다. |
| 07_skills.js:30 | name | 시체 폭발 |
| 07_skills.js:30 | evoName | 화약고 |
| 07_skills.js:30 | evoDesc | 콤보가 50 이상이면 처치한 적이 모두 폭발합니다. |
| 07_skills.js:31 |  | {}% 확률로 시체가 {}폭발합니다.⏎피해 {} |
| 07_skills.js:31 |  | 연쇄  |
| 07_skills.js:32 | name | 도플갱어 |
| 07_skills.js:32 | evoName | 거울의 방 |
| 07_skills.js:32 | evoDesc | 분신 셋이 본체와 같은 위력으로 공격합니다. |
| 07_skills.js:33 |  | 분신{}이 함께 베어 {}%의 피해를 줍니다. |
| 07_skills.js:33 |  |  둘 |
| 07_skills.js:34 | name | 대시 베기 |
| 07_skills.js:34 | evoName | 제비 베기 |
| 07_skills.js:34 | evoDesc | 대시가 2회까지 충전됩니다. |
| 07_skills.js:35 |  | 대시로 지나가며 적을 벱니다.⏎피해 {}{} |
| 07_skills.js:35 |  | , 대시 쿨타임 -30% |
| 07_skills.js:36 | name | 썩은 웅덩이 |
| 07_skills.js:36 | evoName | 거머리 늪 |
| 07_skills.js:36 | evoDesc | 웅덩이가 두 배로 커지고 그 위에 서 있으면 체력이 찹니다. |
| 07_skills.js:37 |  | {}% 확률로 시체가 웅덩이가 됩니다.⏎초당 피해 {}{} |
| 07_skills.js:37 |  | , 둔화 50% |
| 07_skills.js:38 | name | 가시 화관 |
| 07_skills.js:38 | evoName | 가시 갑주 |
| 07_skills.js:38 | evoDesc | 맞지 않아도 3초마다 충격파가 터집니다. |
| 07_skills.js:39 |  | 맞으면 {} 터집니다.⏎피해 {} |
| 07_skills.js:39 |  | 충격파가 3번 |
| 07_skills.js:39 |  | 주변에 충격파가 |
| 07_skills.js:40 | name | 거인 사냥꾼 |
| 07_skills.js:40 | evoName | 왕 사냥꾼 |
| 07_skills.js:40 | evoDesc | 필살기 게이지가 차면 필살기가 저절로 나갑니다. |
| 07_skills.js:41 |  | 보스와 엘리트에게 주는 피해 +{}% |
| 07_skills.js:263 | sub | {} 진화.⏎{} |
| 07_skills.js:267 | title | {} Lv{} |
| 07_skills.js:291 |  | {} 진화 조건: {} |
| 07_skills.js:333 |  | 보스 상자 |
| 07_skills.js:342 |  | 멈춘 숫자만큼 보상을 받습니다. |
| 07_skills.js:357 |  | 계속 |
| 09_player.js:184 |  | 점수 |
| 09_player.js:185 |  | 도달 웨이브 |
| 09_player.js:185 |  | {}, 건너뛴 {}웨이브는 절반 |
| 09_player.js:186 |  | 보스 처치 |
| 09_player.js:187 |  | 최고 콤보 |
| 09_player.js:191 |  | 탐욕 |
| 09_player.js:192 |  | 저주 {}단계 |
| 10_menus.js:4 |  | 공격 |
| 10_menus.js:4 |  | 생존 |
| 10_menus.js:4 |  | 성장 |
| 10_menus.js:4 |  | 카드와 출격 |
| 10_menus.js:5 |  | 뒤로 |
| 10_menus.js:5 |  | 전액 환불 |
| 10_menus.js:5 |  | 출격 |
| 10_menus.js:26 |  | 가격표가 바뀌어 강화를 초기화했습니다. 혈정 {} 돌려받았습니다. |
| 10_menus.js:26 |  | 을 |
| 10_menus.js:26 |  | 를 |
| 10_menus.js:43 |  | 이미 최대 단계입니다. |
| 10_menus.js:44 |  | 웨이브 {}에 도달하면 해금됩니다. |
| 10_menus.js:46 |  | 혈정이 {} 부족합니다. |
| 10_menus.js:49 |  | {} 구매했습니다. |
| 10_menus.js:49 |  | 을 |
| 10_menus.js:49 |  | 를 |
| 10_menus.js:49 |  | {} {}단계를 구매했습니다. |
| 10_menus.js:57 |  | {} 1단계를 환불해 혈정 {} 돌려받았습니다. |
| 10_menus.js:57 |  | 을 |
| 10_menus.js:57 |  | 를 |
| 10_menus.js:63 |  | 모든 강화를 환불해 혈정 {} 받았습니다. |
| 10_menus.js:63 |  | 을 |
| 10_menus.js:63 |  | 를 |
| 10_menus.js:73 |  | 한 번 더 누르면 모두 환불합니다. |
| 10_menus.js:84 |  | 전액 환불을 취소했습니다. |
| 10_menus.js:115 | name | 피해 숫자 |
| 10_menus.js:115 |  | 전부 |
| 10_menus.js:115 |  | 치명타만 |
| 10_menus.js:115 |  | 끄기 |
| 10_menus.js:116 | name | 이펙트 불투명도 |
| 10_menus.js:117 | name | 효과음 |
| 10_menus.js:117 |  | 보통 |
| 10_menus.js:117 |  | 작게 |
| 10_menus.js:117 |  | 끄기 |
| 10_menus.js:118 | name | 음악 |
| 10_menus.js:118 |  | 보통 |
| 10_menus.js:118 |  | 작게 |
| 10_menus.js:118 |  | 끄기 |
| 10_menus.js:119 | name | 화면 흔들림 |
| 10_menus.js:119 |  | 보통 |
| 10_menus.js:119 |  | 약하게 |
| 10_menus.js:119 |  | 끄기 |
| 10_menus.js:119 | note | 멀미가 나면 줄이는 편이 좋습니다. |
| 10_menus.js:155 |  | 설정 |
| 10_menus.js:173 |  | 뒤로 |
| 10_menus.js:174 |  | 항목 |
| 10_menus.js:174 |  | 바꾸기 |
| 10_menus.js:174 |  | Esc |
| 10_menus.js:174 |  | 뒤로 |
| 10_menus.js:179 |  | 뒤로 |
| 10_menus.js:179 |  | 출격 |
| 10_menus.js:191 |  | 아직 준비 중인 캐릭터입니다. |
| 10_menus.js:192 |  | 아직 잠긴 캐릭터입니다. |
| 10_menus.js:194 |  | 혈정이 {} 부족합니다. |
| 10_menus.js:195 |  | 한 번 더 누르면 해금합니다. |
| 10_menus.js:197 |  | {} 해금했습니다. |
| 10_menus.js:197 |  | 을 |
| 10_menus.js:197 |  | 를 |
| 10_menus.js:235 |  | 캐릭터 |
| 10_menus.js:235 |  | 조건을 채운 캐릭터는 혈정으로 해금합니다. |
| 10_menus.js:237 |  | 선택됨 |
| 10_menus.js:237 |  | 보유 |
| 10_menus.js:237 |  | 준비 중 |
| 10_menus.js:237 |  | 해금 가능 |
| 10_menus.js:237 |  | 혈정 {} 부족 |
| 10_menus.js:271 |  | 뒤로 |
| 10_menus.js:272 |  | 출격 |
| 10_menus.js:273 |  | 버튼 고르기 |
| 10_menus.js:273 |  | 캐릭터 목록으로 |
| 10_menus.js:273 |  | 결정 |
| 10_menus.js:273 |  | Esc |
| 10_menus.js:273 |  | 뒤로 |
| 10_menus.js:274 |  | 고르기 |
| 10_menus.js:274 |  | 결정 |
| 10_menus.js:274 |  | 출격으로 이동 |
| 10_menus.js:274 |  | 뒤로 |
| 10_menus.js:285 |  | {}단계: {} |
| 10_menus.js:286 |  | 보유 |
| 10_menus.js:287 |  | 웨이브 {}에서 해금 |
| 10_menus.js:288 |  | 없음 |
| 10_menus.js:289 |  | 있음 |
| 10_menus.js:289 |  | 보유 |
| 10_menus.js:289 |  | 없음 |
| 10_menus.js:308 |  | {}/{}단계 |
| 10_menus.js:311 |  | 없음 |
| 10_menus.js:313 |  | 현재 {} |
| 10_menus.js:314 |  | 다음 단계 {} |
| 10_menus.js:316 |  | 웨이브 {}에 도달하면 해금됩니다. |
| 10_menus.js:319 |  | 무료 |
| 10_menus.js:320 |  | 보유 |
| 10_menus.js:320 |  | 최대 단계 |
| 10_menus.js:321 |  | 잠김 |
| 10_menus.js:326 |  | 단계 올리기 |
| 10_menus.js:326 |  | 구매 |
| 10_menus.js:326 |  | 혈정 {} 부족 |
| 10_menus.js:329 |  | 구매 |
| 10_menus.js:330 |  | [X] 1단계 내리기 |
| 10_menus.js:330 |  | [X] 1단계 환불: 혈정 {} |
| 10_menus.js:337 |  | 혈정 상점 |
| 10_menus.js:337 |  | 영구 강화 |
| 10_menus.js:339 |  | 최고 기록: 웨이브 {}, {}점 |
| 10_menus.js:339 |  | 아직 기록이 없습니다. |
| 10_menus.js:365 |  | 무료 |
| 10_menus.js:366 |  | 최대 |
| 10_menus.js:387 |  | 정산 화면으로 돌아갑니다. |
| 10_menus.js:387 |  | 타이틀로 돌아갑니다. |
| 10_menus.js:387 | refundAll | 모든 강화를 되돌리고 쓴 혈정을 전부 돌려받습니다. |
| 10_menus.js:387 | start | 새 판을 시작합니다. |
| 10_menus.js:393 |  | 환불 확인 |
| 10_menus.js:396 |  | WASD |
| 10_menus.js:396 |  | 이동 |
| 10_menus.js:396 |  | 구매 |
| 10_menus.js:396 |  | 1단계 환불 |
| 10_menus.js:396 |  | Esc |
| 10_menus.js:396 |  | 뒤로 |
| 11_render.js:90 |  | 보스 상자 |
| 11_render.js:344 |  | {}초 |
| 11_render.js:349 |  | 필살기 |
| 11_render.js:359 |  | 대시 |
| 11_render.js:362 |  | 웨이브  |
| 11_render.js:364 |  | 웨이브  |
| 11_render.js:367 |  | 보스 상자를 열면 다음 웨이브가 시작됩니다. |
| 11_render.js:367 |  | 다음 웨이브까지 {}초 |
| 11_render.js:367 |  | 남은 적 {} |
| 11_render.js:370 |  | 보스 상자 열기 |
| 11_render.js:372 |  | 처치 |
| 11_render.js:372 |  | 점수 |
| 11_render.js:389 |  | 콤보 |
| 11_render.js:390 |  | 학살 |
| 11_render.js:390 |  | 광란 |
| 11_render.js:390 |  | 잔혹 |
| 11_render.js:390 |  | 맹공 |
| 11_render.js:418 |  | 진화 |
| 11_render.js:421 |  | WASD |
| 11_render.js:421 |  | 이동 |
| 11_render.js:421 |  | 공격 |
| 11_render.js:421 |  | 대시 |
| 11_render.js:421 |  | 필살기 |
| 11_render.js:421 |  | P/Esc |
| 11_render.js:421 |  | 일시정지 |
| 11_render.js:613 |  | 불러오는 중… |
| 11_render.js:623 |  | 최고 기록: 웨이브 {}, {}점 |
| 11_render.js:623 |  | 아직 기록이 없습니다. |
| 11_render.js:625 |  | 저주 {}단계 |
| 11_render.js:629 |  | 시작 웨이브 |
| 11_render.js:644 |  | 포기 |
| 11_render.js:644 |  | 사망 |
| 11_render.js:648 |  | 레벨 {}⏎처치 {}⏎시간 {} |
| 11_render.js:655 |  | 신기록 |
| 11_render.js:657 |  | 신기록 |
| 11_render.js:658 |  | 이전 기록: 웨이브 {} |
| 11_render.js:658 |  | 이전 기록: {}점 |
| 11_render.js:679 | title | 정산 |
| 11_render.js:690 |  | 포기 |
| 11_render.js:697 |  | 획득한 혈정 |
| 11_render.js:702 |  | 보유 혈정 {} |
| 11_render.js:712 |  | 구매 가능한 강화 {}개 |
| 11_render.js:714 |  | 버튼 고르기 |
| 11_render.js:714 |  | Esc |
| 11_render.js:714 |  | 타이틀로 |
| 11_render.js:714 |  | 선택 |
| 11_render.js:714 |  | 결정 |
| 11_render.js:714 |  | Esc |
| 11_render.js:714 |  | 타이틀로 |
| 11_render.js:715 |  | 건너뛰기 |
| 11_render.js:721 |  | 포기할까요? |
| 11_render.js:721 |  | 일시정지 |
| 11_render.js:728 |  | 웨이브 {}⏎레벨 {}⏎처치 {}⏎시간 {} |
| 11_render.js:730 |  | 선택 |
| 11_render.js:730 |  | 결정 |
| 11_render.js:730 |  | Esc |
| 11_render.js:730 |  | 뒤로 |
| 11_render.js:730 |  | P/Esc |
| 11_render.js:730 |  | 계속 |
| 11_render.js:730 |  | 선택 |
| 11_render.js:730 |  | 결정 |
| 12_main.js:43 | label | 출격 |
| 12_main.js:43 |  | 웨이브 {}에서 시작 |
| 12_main.js:43 |  | 캐릭터: {} |
| 12_main.js:44 | label | 캐릭터 |
| 12_main.js:44 | sub | 보유 {}/{} |
| 12_main.js:44 |  | 해금 가능 |
| 12_main.js:45 | label | 혈정 상점 |
| 12_main.js:45 | sub | 영구 강화 |
| 12_main.js:45 |  | 구매 가능한 강화 {}개 |
| 12_main.js:46 | label | 설정 |
| 12_main.js:51 |  | 선택 |
| 12_main.js:51 |  | 결정 |
| 12_main.js:52 |  | 시작 웨이브 |
| 12_main.js:80 | label | 포기하고 정산 |
| 12_main.js:80 | sub | 지금 정산하면 혈정을 {}%만 받습니다. |
| 12_main.js:80 | label | 뒤로 |
| 12_main.js:80 | sub | 전투로 돌아갑니다. |
| 12_main.js:81 | label | 계속하기 |
| 12_main.js:81 | label | 설정 |
| 12_main.js:81 | label | 포기하고 정산 |
| 12_main.js:81 | sub | 혈정을 {}%만 받고 이번 판을 끝냅니다. |
| 12_main.js:95 |  | 포기 |
| 12_main.js:130 |  | 다시 출격 |
| 12_main.js:130 |  | 혈정 상점 |
| 12_main.js:130 |  | 타이틀로 |
| 12_main.js:177 |  | K로 대시하는 동안은 무적입니다. |
| 12_main.js:178 |  | J를 연달아 누르면 3타까지 이어집니다. 3타가 가장 강합니다. |
| 12_main.js:179 |  | 게이지가 가득 차면 L로 필살기를 씁니다. |
| 12_main.js:180 |  | 경험치 구슬은 가까이 가면 저절로 빨려 옵니다. |
| ../index.html:5 | title | Crimson Reaper |

</details>
