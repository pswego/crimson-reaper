# AI 티 문구 검사 결과 (lint)

만든 도구: `node tools/ai-check/lint.mjs`. 규칙은 docs/ai-check/rules/, 예외는 tools/ai-check/allow.json.

검사한 소스: game/src (커밋 8d725c4)

## 요약

| 항목 | 값 |
|---|---|
| 문구 점수 (S1×5 + S2×2 + S3×1, 낮을수록 좋음) | **218** |
| S1 위반 | 3 |
| S2 위반 | 85 |
| S3 위반 | 33 |
| 코드 신호 점수 (걸린 코드 규칙마다 S1×5 + S2×2 + S3×1) | **39** |
| 예외로 뺀 것 | 8 |
| 화면 문자열 수 | 502 |
| 한국어 문자열 수 | 485 |
| 설명문(desc/sub 등) 수 | 77 |
| 설명문 평균 길이(글자) | 17.3 |
| 설명문 길이 표준편차 | 12.9 |
| 설명문 중 괄호 포함 비율 | 0.09 |
| 띄운 가운뎃점(" · ") 총수 | 55 |
| 붙인 가운뎃점("A·B") 총수 | 7 |
| 쌍점(:) 포함 문자열 수 | 11 |
| 느낌표 포함 문자열 수 | 0 |

## 규칙별 위반 수

| ID | 심각도 | 이름 | 개수 |
|---|---|---|---|
| C-01 | S2 | 띄운 가운뎃점으로 이은 메타 문자열 ("A · B · C") | 47 |
| C-02 | S2 | 쌍점 라벨 뒤 설명문 ("라벨: 문장") | 1 |
| C-05 | S3 | 무엇을 안 하는지 밝히는 설명 ("~하지 않음", "~받지 않음") | 5 |
| C-23 | S1 | 템플릿 장식 문자 (앞뒤에 붙은 →, ALL-CAPS 라벨, 01/02/03) | 1 |
| C-32 | S2 | 값 사이 화살표 ("현재 A → B", "Lv1 → Lv2") | 4 |
| E-02 | S2 | AI 어휘 (delve, tapestry, showcase, quietly …) | 1 |
| G-04 | S2 | 생성형 이름 어휘 (피·핏빛·진홍·그림자·망령·심연·공허·서약 / Crimson·Void·Echo) | 8 |
| G-07 | S1 | 계산식·계산값을 그대로 노출 (√, 긴 소수) | 1 |
| K-04 | S3 | "~할 수 있다" 가능 표현 | 4 |
| K-05 | S1 | 한 화면 안에서 문체 섞기 | 1 |
| K-07 | S2 | 셋씩 나열 (A·B·C / A, B, C) | 1 |
| K-08 | S3 | 조사 없는 명사 나열 (전보식) | 2 |
| K-09 | S2 | 명사형 종결 남발 (~함/~음/~짐/~됨) | 21 |
| K-11b | S3 | 같은 용어의 띄어쓰기 흔들림 | 4 |
| K-18 | S3 | 괄호 보충 설명 | 12 |
| K-19 | S2 | 연결어미 뒤 쉼표 (~고, ~며, ~지만,) | 2 |
| K-21 | S3 | 키 이름 뒤 조사 띄어 씀 ("R 을", "A/D 로") | 6 |

## 코드 신호

판정이 아니라 신호다. 0 이 목표인 것(A-01, A-06, U-01, P-02, P-02b, C-23)과 기준선보다 줄이는 것(나머지)이 있다. docs/ai-check/README.md 참고.

| ID | 심각도 | 이름 | 수 | 위치 |
|---|---|---|---|---|
| A-01 | S1 | 오실레이터 합성음 (createOscillator / sTone 호출) | 10 | 01_core.js 9회, 07_skills.js 1회 |
| A-06 | S1 | 배경음악 없음 (music 재생 코드·파일) | 1 | (프로젝트) game/assets/music/ 에 음악 파일 없음 |
| C-20 | S2 | 생성물에 흔한 기본 글꼴 (Inter/Playfair/Cinzel/Space Grotesk/Roboto) | 2 | ../index.html 1회, 02b_ui.js 1회 |
| U-01 | S1 | 보라·남색 액센트 색 (색상 250~290°) | 13 | 05_enemies.js 1회, 06_levelup.js 5회, 09_player.js 1회, 11_render.js 6회 |
| U-04 | S2 | 장식 그라데이션 (createLinearGradient/RadialGradient) | 52 | 02_sprites.js 2회, 02b_ui.js 11회, 06_levelup.js 7회, 07_skills.js 5회, 10_menus.js 5회, 11_render.js 22회 |
| U-05 | S2 | 글로우·소프트 그림자 (shadowBlur > 0) | 14 | 02b_ui.js 5회, 06_levelup.js 1회, 07_skills.js 2회, 10_menus.js 2회, 11_render.js 4회 |
| C-22 | S2 | 둥근 모서리 일괄 (roundRect) | 77 | 02b_ui.js 13회, 06_levelup.js 12회, 07_skills.js 3회, 10_menus.js 15회, 11_render.js 32회, 12_main.js 2회 |
| C-27 | S2 | 맥박처럼 깜빡이는 배지·글자 (Math.sin(time*k) 크기/투명도) | 29 | 06_levelup.js 5회, 07_skills.js 4회, 11_render.js 19회, 12_main.js 1회 |
| C-23 | S1 | 틴트 검정·고정폭 글꼴 라벨 (#0b0b0b, #111, monospace) | 0 |  |
| P-02 | S1 | 픽셀아트 스무딩·비정수 배율 (imageSmoothingEnabled = true / zoom 소수) | 7 | 03_state.js 1회, 04_combat.js 2회, 10_menus.js 2회, 11_render.js 2회 |
| P-02b | S1 | 빌드에서 픽셀아트를 부드러운 보간으로 축소 (build.py 의 LANCZOS/BICUBIC/BILINEAR) | 6 | game/build.py 6회 |
| P-08 | S2 | 반투명 페이드 파티클·빛 원 (globalAlpha 대입) | 75 | 02_sprites.js 4회, 02b_ui.js 4회, 04_combat.js 3회, 06_levelup.js 11회, 07_skills.js 2회, 10_menus.js 15회, 11_render.js 35회, 12_main.js 1회 |
| P-09 | S3 | 스프라이트 크기 트윈·회전 (ctx.scale/rotate) | 31 | 02_sprites.js 3회, 02b_ui.js 1회, 04_combat.js 1회, 06_levelup.js 8회, 07_skills.js 4회, 10_menus.js 2회, 11_render.js 12회 |
| G-02 | S3 | 등차 수열 수치표 (예: [30, 40, 50, 60, 70]) | 6 | 04_combat.js:167 [0.3, 0.4, 0.5, 0.6, 0.7], 07_skills.js:18 [30, 40, 50, 60, 70], 07_skills.js:22 [25, 30, 35, 40, 45], 07_skills.js:24 [30, 40, 50, 60, 70], 07_skills.js:60 [0.25, 0.30, 0.35, 0.40, 0.45], 07_skills.js:166 [30, 40, 50, 60, 70] |

## 화면 묶음(파일)별 문체 분포 (K-05 근거)

| 파일 | 문체 |
|---|---|
| 03_state.js | 명사형 종결 11 |
| 06_levelup.js | 명사형 종결 8 |
| 10_menus.js | 명사형 종결 2 |
| 11_render.js | 명사형 종결 1, 해요체 1 |
| 12_main.js | 명사형 종결 1 |

## 같은 뜻 다른 말 (K-11 근거)

| 묶음 | 쓰인 횟수 |
|---|---|
| 레벨 업 / 레벨업 | 레벨업 6, 레벨 업 4 |

## 위반 목록

### C-01 띄운 가운뎃점으로 이은 메타 문자열 ("A · B · C") (S2) — 47건

| 위치 | 걸린 부분 | 문자열 |
|---|---|---|
| 03_state.js:66 | · | 레벨업 화면에서 R 을 누르면 카드를 모두 새로 뽑음 · 판마다 이 횟수만큼 |
| 03_state.js:68 | · | 레벨업 화면에서 Q 를 두 번 누르면 고른 카드가 새 카드로 바뀌고, 이번 판에는 다시 나오지 않음 · 판마다 이 횟수만큼 |
| 03_state.js:70 | · | 레벨업 화면에서 E 를 두 번 누르면 카드 대신 체력 20 회복 · 판마다 이 횟수만큼 |
| 03_state.js:72 | · | 타이틀의 출격에서 A/D 로 시작 웨이브를 고름 · 건너뛴 웨이브의 혈정은 절반 |
| 03_state.js:73 | · | 적 +{}% · 혈정 +{}% |
| 03_state.js:74 | · | 단계마다 적의 체력과 수 +10%, 경험치 +10%, 혈정 +15% · 무료이며 언제든 바꿀 수 있음 |
| 03_state.js:121 | · | 균형형 · 가장 다루기 쉬움 |
| 05_enemies.js:408 | · | {}   ·   이번 웨이브 처치 {} |
| 06_levelup.js:172 | · | 새 기술 · {} |
| 06_levelup.js:172 | · | 새 기술 · 바로 Lv{} · {} |
| 06_levelup.js:174 | · | {}  ·  레벨 +{} |
| 06_levelup.js:182 | · | {}  ·  효과 +{}% |
| 06_levelup.js:355 | · | 레벨 {}  ·  카드 한 장 고르기 |
| 06_levelup.js:376 | · | 체력 {} 회복 · 이번 레벨의 카드는 받지 않음 |
| 06_levelup.js:376 | · | 체력이 가득 차 있어 회복되지 않음 · 이번 레벨의 카드는 받지 않음 |
| 07_skills.js:8 | · | 3타에 검기 {}발 · 피해 {} · {} |
| 07_skills.js:9 | · | 낫 8개 · 벨 때 가끔 체력 회복 |
| 07_skills.js:10 | · |  · 반경 확대 |
| 07_skills.js:10 | · | 주위를 도는 낫 {}개 · 피해 {}{} |
| 07_skills.js:11 | · | 적 5명에게 더 자주 · 항상 치명타 |
| 07_skills.js:12 | · | {}초마다 적 {}명에게 낙뢰 · 피해 {} |
| 07_skills.js:14 | · | 체력 {}% 이하인 적 즉사 · 보스 제외 |
| 07_skills.js:16 | · |  · 연쇄 |
| 07_skills.js:16 | · | 처치 시 {}% 확률로 폭발 · 피해 {}{} |
| 07_skills.js:20 | · |  · 대시 쿨타임 -30% |
| 07_skills.js:21 | · | 웅덩이 2배 · 밟고 있으면 체력 회복 |
| 07_skills.js:22 | · |  · 넓고 적 둔화 |
| 07_skills.js:22 | · | 처치 시 {}% 확률로 웅덩이 · 초당 피해 {}{} |
| 07_skills.js:24 | · | 맞을 때마다 주변에 충격파{} · 피해 {} |
| 07_skills.js:249 | · | {} 진화 · {} |
| 07_skills.js:350 | · | 멈춘 숫자만큼 보상  ·  진화할 수 있는 기술이 있으면 진화부터 |
| 10_menus.js:4 | · | 카드 · 출격 설정 |
| 10_menus.js:194 | · | 조건 달성 · 혈정 {} 부족 |
| 10_menus.js:270 | · | 조건 달성 · 혈정 {} 부족 |
| 10_menus.js:294 | · | 선택 · 해금 |
| 10_menus.js:306 | · | {}  ·  최대 |
| 10_menus.js:330 | · | {}/{}단계  ·  무료 |
| 10_menus.js:354 | · | Enter · 다시 클릭: {} |
| 10_menus.js:355 | · | X · 우클릭: {} |
| 10_menus.js:363 | · | 영구 강화  ·  언제든 전액 환불 가능 |
| 10_menus.js:366 | · | 최고 기록  웨이브 {}  ·  {}점 |
| 11_render.js:722 | · | 최고 기록  웨이브 {}  ·  {}점 |
| 11_render.js:760 | · | 웨이브 {}   ·   {}   ·   레벨 {}   ·   처치 {}   ·   {} |
| 11_render.js:858 | · | 웨이브 {}   ·   레벨 {}   ·   처치 {}   ·   {} |
| 12_main.js:43 | · | 웨이브 {}부터  ·  A/D 로 바꾸기 |
| 12_main.js:178 | · | J 를 이어 누르면 1타 · 2타 · 3타로 이어지고, 3타가 가장 셈 |
| 12_main.js:179 | · | 필살 게이지는 때리고 처치할수록 참  ·  가득 차면 L |

### C-02 쌍점 라벨 뒤 설명문 ("라벨: 문장") (S2) — 1건

| 위치 | 걸린 부분 | 문자열 |
|---|---|---|
| 12_main.js:177 | K 대시: | K 대시: 대시하는 동안은 맞지 않음 |

### C-05 무엇을 안 하는지 밝히는 설명 ("~하지 않음", "~받지 않음") (S3) — 5건

| 위치 | 걸린 부분 | 문자열 |
|---|---|---|
| 03_state.js:68 |  다시 나오지 않음 | 레벨업 화면에서 Q 를 두 번 누르면 고른 카드가 새 카드로 바뀌고, 이번 판에는 다시 나오지 않음 · 판마다 이 횟수만큼 |
| 06_levelup.js:376 |  카드는 받지 않음 | 체력 {} 회복 · 이번 레벨의 카드는 받지 않음 |
| 06_levelup.js:376 | 있어 회복되지 않음 \|  카드는 받지 않음 | 체력이 가득 차 있어 회복되지 않음 · 이번 레벨의 카드는 받지 않음 |
| 06_levelup.js:425 |  다시 나오지 않음 | 이번 판에는 다시 나오지 않음 |
| 12_main.js:177 |  동안은 맞지 않음 | K 대시: 대시하는 동안은 맞지 않음 |

### C-23 템플릿 장식 문자 (앞뒤에 붙은 →, ALL-CAPS 라벨, 01/02/03) (S1) — 1건

| 위치 | 걸린 부분 | 문자열 |
|---|---|---|
| 10_menus.js:337 | → | →   다음 단계  {} |

### C-32 값 사이 화살표 ("현재 A → B", "Lv1 → Lv2") (S2) — 4건

| 위치 | 걸린 부분 | 문자열 |
|---|---|---|
| 06_levelup.js:172 | → | 기술 강화  Lv{} → Lv{} |
| 06_levelup.js:186 | → | 현재 {}{} → {} |
| 11_render.js:775 | → | 최고 웨이브 {} → {} |
| 11_render.js:775 | → | 최고 점수 {} → {} |

### E-02 AI 어휘 (delve, tapestry, showcase, quietly …) (S2) — 1건

| 위치 | 걸린 부분 | 문자열 |
|---|---|---|
| ../index.html:6 | unleash | A dark gothic hack-and-slash arena game where a silver-haired swordsman in a crimson coat cuts through endless hordes of ghouls, bats, floating skulls, horned brutes and an armored wraith knight boss. Move with WASD, chain a three-hit sword combo, dash through enemies and unleash a leaping crimson ground slam. Pixel-art sprites, slash effects, hit-stop, screen shake, blood splatter and a combo counter in a candlelit graveyard. A wave-survival beat 'em up in the spirit of horde brawlers. |

### G-04 생성형 이름 어휘 (피·핏빛·진홍·그림자·망령·심연·공허·서약 / Crimson·Void·Echo) (S2) — 8건

| 위치 | 걸린 부분 | 문자열 |
|---|---|---|
| ../index.html:5 | Crimson | Crimson Reaper |
| 03_state.js:121 | 진홍 | 진홍의 사신 |
| 03_state.js:123 | 혈 | 혈랑 광전사 |
| 03_state.js:129 | 그림자 | 그림자 무희 |
| 03_state.js:132 | 망령 | 망령 기사 |
| 07_skills.js:17 | 그림자 | 그림자 군단 |
| 07_skills.js:17 | 그림자 | 그림자 분신 |
| 07_skills.js:21 | 피의 | 피의 웅덩이 |

### G-07 계산식·계산값을 그대로 노출 (√, 긴 소수) (S1) — 1건

| 위치 | 걸린 부분 | 문자열 |
|---|---|---|
| 09_player.js:184 | √ | √점수 × 1.2 |

### K-04 "~할 수 있다" 가능 표현 (S3) — 4건

| 위치 | 걸린 부분 | 문자열 |
|---|---|---|
| 03_state.js:74 | 꿀 수 있음 | 단계마다 적의 체력과 수 +10%, 경험치 +10%, 혈정 +15% · 무료이며 언제든 바꿀 수 있음 |
| 07_skills.js:350 | 할 수 있는 | 멈춘 숫자만큼 보상  ·  진화할 수 있는 기술이 있으면 진화부터 |
| 11_render.js:839 | 살 수 있는 | 살 수 있는 강화 {}개 |
| 12_main.js:45 | 살 수 있는 | 살 수 있는 강화 {}개 |

### K-05 한 화면 안에서 문체 섞기 (S1) — 1건

| 위치 | 걸린 부분 | 문자열 |
|---|---|---|
| 11_render.js:443 | 해요체 (이 파일 다수: 명사형 종결) | 보스 상자를 여세요 |

### K-07 셋씩 나열 (A·B·C / A, B, C) (S2) — 1건

| 위치 | 걸린 부분 | 문자열 |
|---|---|---|
| 11_render.js:505 | 공격 (1·2·3타) | 공격 (1·2·3타) |

### K-08 조사 없는 명사 나열 (전보식) (S3) — 2건

| 위치 | 걸린 부분 | 문자열 |
|---|---|---|
| 10_menus.js:194 | 조건 달성 혈정 부족 | 조건 달성 · 혈정 {} 부족 |
| 10_menus.js:270 | 조건 달성 혈정 부족 | 조건 달성 · 혈정 {} 부족 |

### K-09 명사형 종결 남발 (~함/~음/~짐/~됨) (S2) — 21건

| 위치 | 걸린 부분 | 문자열 |
|---|---|---|
| 03_state.js:27 |  15%에 더함 | 기본 치명타 확률 15%에 더함 |
| 03_state.js:29 | 180%에 더함 | 기본 치명타 피해 180%에 더함 |
| 03_state.js:31 |  동작이 빨라짐 | 베기 동작이 빨라짐 (카드와 합쳐 최대 +60%) |
| 03_state.js:40 |  번 더 곱해짐 | 치명타 확률이 100%를 넘으면 넘은 만큼의 확률로 치명타 피해가 한 번 더 곱해짐 |
| 03_state.js:42 |  100에 더함 | 기본 체력 100에 더함 |
| 03_state.js:54 |  멀리서 끌어옴 | 경험치 구슬을 더 멀리서 끌어옴 |
| 03_state.js:62 | 이만큼 차 있음 | 판을 시작할 때 필살 게이지가 이만큼 차 있음 |
| 03_state.js:64 | 대신 4장 나옴 | 레벨업 때 카드가 3장 대신 4장 나옴 |
| 03_state.js:66 | 모두 새로 뽑음 | 레벨업 화면에서 R 을 누르면 카드를 모두 새로 뽑음 · 판마다 이 횟수만큼 |
| 03_state.js:68 | 시 나오지 않음 | 레벨업 화면에서 Q 를 두 번 누르면 고른 카드가 새 카드로 바뀌고, 이번 판에는 다시 나오지 않음 · 판마다 이 횟수만큼 |
| 03_state.js:74 |  바꿀 수 있음 | 단계마다 적의 체력과 수 +10%, 경험치 +10%, 혈정 +15% · 무료이며 언제든 바꿀 수 있음 |
| 06_levelup.js:17 |  동작이 빨라짐 | 베기 동작이 빨라짐 |
| 06_levelup.js:18 |  더 자주 터짐 | 치명타가 더 자주 터짐 |
| 06_levelup.js:21 | 더 빨리 움직임 | 더 빨리 움직임 |
| 06_levelup.js:24 | 높을수록 강해짐 | 연타가 높을수록 강해짐 (최대 +60%) |
| 06_levelup.js:26 | 는 피해를 줄임 | 받는 피해를 줄임 |
| 06_levelup.js:28 | 벨 업이 빨라짐 | 레벨 업이 빨라짐 |
| 06_levelup.js:376 | 드는 받지 않음 | 체력 {} 회복 · 이번 레벨의 카드는 받지 않음 |
| 06_levelup.js:376 |  회복되지 않음 \| 드는 받지 않음 | 체력이 가득 차 있어 회복되지 않음 · 이번 레벨의 카드는 받지 않음 |
| 06_levelup.js:425 | 시 나오지 않음 | 이번 판에는 다시 나오지 않음 |
| 12_main.js:177 | 안은 맞지 않음 | K 대시: 대시하는 동안은 맞지 않음 |

### K-11b 같은 용어의 띄어쓰기 흔들림 (S3) — 4건

| 위치 | 걸린 부분 | 문자열 |
|---|---|---|
| 02_sprites.js:102 | 레벨 업 (주로 쓰는 말: 레벨업) | 레벨 업 |
| 06_levelup.js:28 | 레벨 업 (주로 쓰는 말: 레벨업) | 레벨 업이 빨라짐 |
| 06_levelup.js:79 | 레벨 업 (주로 쓰는 말: 레벨업) | 레벨 업 |
| 06_levelup.js:351 | 레벨 업 (주로 쓰는 말: 레벨업) | 레벨 업 ×{} |

### K-18 괄호 보충 설명 (S3) — 12건

| 위치 | 걸린 부분 | 문자열 |
|---|---|---|
| 03_state.js:31 | (카드와 합쳐 최대 +60%) | 베기 동작이 빨라짐 (카드와 합쳐 최대 +60%) |
| 03_state.js:33 | (카드와 합쳐 최대 +60%) | 연타 100마다 이만큼 피해 증가 (카드와 합쳐 최대 +60%) |
| 03_state.js:37 | (머리 위에 체력 막대가 보이는 큰 적) | 보스와 엘리트(머리 위에 체력 막대가 보이는 큰 적)에게 주는 피해 증가 |
| 03_state.js:46 | (방어 4: -7%, 방어 20: -29%) | 받는 피해 감소 (방어 4: -7%, 방어 20: -29%) |
| 06_levelup.js:24 | (최대 +60%) | 연타가 높을수록 강해짐 (최대 +60%) |
| 06_levelup.js:186 | (최대 {}) |   (최대 {}) |
| 06_levelup.js:383 | (두 번) | 건너뛰기 (두 번) |
| 06_levelup.js:383 | (두 번) | 지우기 (두 번) |
| 09_player.js:185 | (건너뛴 {}웨이브는 절반) | {}  (건너뛴 {}웨이브는 절반) |
| 09_player.js:187 | (최대 50) | 연타 10당 1 (최대 50) |
| 10_menus.js:195 | (혈정 {}) | 한 번 더 누르면 해금 (혈정 {}) |
| 11_render.js:505 | (1·2·3타) | 공격 (1·2·3타) |

### K-19 연결어미 뒤 쉼표 (~고, ~며, ~지만,) (S2) — 2건

| 위치 | 걸린 부분 | 문자열 |
|---|---|---|
| 03_state.js:68 | 뀌고,  | 레벨업 화면에서 Q 를 두 번 누르면 고른 카드가 새 카드로 바뀌고, 이번 판에는 다시 나오지 않음 · 판마다 이 횟수만큼 |
| 12_main.js:178 | 지고,  | J 를 이어 누르면 1타 · 2타 · 3타로 이어지고, 3타가 가장 셈 |

### K-21 키 이름 뒤 조사 띄어 씀 ("R 을", "A/D 로") (S3) — 6건

| 위치 | 걸린 부분 | 문자열 |
|---|---|---|
| 03_state.js:66 | R 을 | 레벨업 화면에서 R 을 누르면 카드를 모두 새로 뽑음 · 판마다 이 횟수만큼 |
| 03_state.js:68 | Q 를 | 레벨업 화면에서 Q 를 두 번 누르면 고른 카드가 새 카드로 바뀌고, 이번 판에는 다시 나오지 않음 · 판마다 이 횟수만큼 |
| 03_state.js:70 | E 를 | 레벨업 화면에서 E 를 두 번 누르면 카드 대신 체력 20 회복 · 판마다 이 횟수만큼 |
| 03_state.js:72 | A/D 로 | 타이틀의 출격에서 A/D 로 시작 웨이브를 고름 · 건너뛴 웨이브의 혈정은 절반 |
| 12_main.js:43 | A/D 로 | 웨이브 {}부터  ·  A/D 로 바꾸기 |
| 12_main.js:178 | J 를 | J 를 이어 누르면 1타 · 2타 · 3타로 이어지고, 3타가 가장 셈 |

## 예외로 뺀 것 (allow.json)

| 규칙 | 위치 | 문자열 | 이유 |
|---|---|---|---|
| C-23 | 11_render.js:702 | CRIMSON | 위와 같음. 대문자 로고는 장식 라벨(eyebrow)이 아니다. |
| C-23 | 11_render.js:702 | REAPER | 위와 같음. 대문자 로고는 장식 라벨(eyebrow)이 아니다. |
| C-23 | 11_render.js:704 | CRIMSON | 위와 같음. 대문자 로고는 장식 라벨(eyebrow)이 아니다. |
| C-23 | 11_render.js:704 | REAPER | 위와 같음. 대문자 로고는 장식 라벨(eyebrow)이 아니다. |
| K-12 | 11_render.js:702 | CRIMSON | 타이틀 로고 글자. 한국어판 게임도 로고는 원어를 두는 경우가 많다(레퍼런스 확인 필요). 이름 자체는 G-04 로 따로 본다. |
| K-12 | 11_render.js:702 | REAPER | 타이틀 로고 글자. 한국어판 게임도 로고는 원어를 두는 경우가 많다(레퍼런스 확인 필요). 이름 자체는 G-04 로 따로 본다. |
| K-12 | 11_render.js:704 | CRIMSON | 타이틀 로고 글자. 한국어판 게임도 로고는 원어를 두는 경우가 많다(레퍼런스 확인 필요). 이름 자체는 G-04 로 따로 본다. |
| K-12 | 11_render.js:704 | REAPER | 타이틀 로고 글자. 한국어판 게임도 로고는 원어를 두는 경우가 많다(레퍼런스 확인 필요). 이름 자체는 G-04 로 따로 본다. |

## 검사한 화면 문자열 전체

<details><summary>502개</summary>

| 위치 | 키 | 문자열 |
|---|---|---|
| 02_sprites.js:101 | w_wave | 웨이브 |
| 02_sprites.js:101 | w_clear | 완료 |
| 02_sprites.js:101 | w_hits | 연타 |
| 02_sprites.js:101 | w_crit | 치명타 |
| 02_sprites.js:101 | w_nice | 맹공 |
| 02_sprites.js:101 | w_brutal | 잔혹 |
| 02_sprites.js:101 | w_frenzy | 광란 |
| 02_sprites.js:102 | w_massacre | 학살 |
| 02_sprites.js:102 | w_levelup | 레벨 업 |
| 02_sprites.js:102 | w_execute | 처형 |
| 02_sprites.js:102 | w_mega | 삼중 치명타 |
| 02_sprites.js:102 | w_record | 신기록 |
| 02_sprites.js:102 | w_evolution | 진화 |
| 02_sprites.js:102 | w_chest | 보스 상자 |
| 03_state.js:20 |  | 타락한 성기사 |
| 03_state.js:24 | name | 공격력 |
| 03_state.js:24 |  | 공격력 +{} |
| 03_state.js:25 | desc | 모든 공격과 기술의 피해 증가 |
| 03_state.js:26 | name | 치명타 확률 |
| 03_state.js:26 |  | 치명타 확률 +{} |
| 03_state.js:27 | desc | 기본 치명타 확률 15%에 더함 |
| 03_state.js:28 | name | 치명타 피해 |
| 03_state.js:28 |  | 치명타 피해 +{} |
| 03_state.js:29 | desc | 기본 치명타 피해 180%에 더함 |
| 03_state.js:30 | name | 공격 속도 |
| 03_state.js:30 |  | 공격 속도 +{} |
| 03_state.js:31 | desc | 베기 동작이 빨라짐 (카드와 합쳐 최대 +60%) |
| 03_state.js:32 | name | 연타 피해 |
| 03_state.js:32 |  | 연타 피해 +{} |
| 03_state.js:33 | desc | 연타 100마다 이만큼 피해 증가 (카드와 합쳐 최대 +60%) |
| 03_state.js:34 | name | 필살기 피해 |
| 03_state.js:34 |  | 필살기 피해 +{} |
| 03_state.js:35 | desc | 필살기(L) 베기의 피해 증가 |
| 03_state.js:36 | name | 보스·엘리트 피해 |
| 03_state.js:36 |  | 보스·엘리트 피해 +{} |
| 03_state.js:37 | desc | 보스와 엘리트(머리 위에 체력 막대가 보이는 큰 적)에게 주는 피해 증가 |
| 03_state.js:38 | name | 이중 치명타 |
| 03_state.js:39 |  | 이중 치명타 {} |
| 03_state.js:39 |  | 보유 |
| 03_state.js:39 |  | 없음 |
| 03_state.js:40 | desc | 치명타 확률이 100%를 넘으면 넘은 만큼의 확률로 치명타 피해가 한 번 더 곱해짐 |
| 03_state.js:41 | name | 최대 체력 |
| 03_state.js:41 |  | 최대 체력 +{} |
| 03_state.js:42 | desc | 기본 체력 100에 더함 |
| 03_state.js:43 | name | 체력 재생 |
| 03_state.js:43 |  | 체력 재생 10초마다 +{} |
| 03_state.js:44 | desc | 전투 중 10초마다 이만큼 체력 회복 |
| 03_state.js:45 | name | 방어 |
| 03_state.js:45 |  | 방어 +{} |
| 03_state.js:46 | desc | 받는 피해 감소 (방어 4: -7%, 방어 20: -29%) |
| 03_state.js:47 | name | 대시 쿨타임 |
| 03_state.js:47 |  | 대시 쿨타임 {} |
| 03_state.js:48 | desc | 대시(K)를 더 자주 사용 |
| 03_state.js:49 | name | 부활 |
| 03_state.js:49 |  | 부활 {}회 |
| 03_state.js:50 | desc | 한 판에 이 횟수만큼, 쓰러지면 체력 절반으로 다시 일어나 주변 적을 밀쳐 냄 |
| 03_state.js:51 | name | 경험치 |
| 03_state.js:51 |  | 경험치 +{} |
| 03_state.js:52 | desc | 경험치 구슬에서 얻는 경험치 증가 |
| 03_state.js:53 | name | 줍기 반경 |
| 03_state.js:53 |  | 줍기 반경 +{} |
| 03_state.js:54 | desc | 경험치 구슬을 더 멀리서 끌어옴 |
| 03_state.js:55 | name | 탐욕 |
| 03_state.js:55 |  | 혈정 +{} |
| 03_state.js:56 | desc | 판이 끝날 때 받는 혈정 증가 |
| 03_state.js:57 | name | 행운 |
| 03_state.js:57 |  | 행운 +{}% |
| 03_state.js:58 | desc | 레벨업 카드가 고급 이상 등급으로 나올 확률 증가 |
| 03_state.js:59 | name | 시작 카드 |
| 03_state.js:59 |  | 시작 카드 {}장 |
| 03_state.js:60 | desc | 판을 시작하자마자 레벨업 카드를 이 장수만큼 고름 |
| 03_state.js:61 | name | 시작 필살 게이지 |
| 03_state.js:61 |  | 시작 필살 게이지 {} |
| 03_state.js:62 | desc | 판을 시작할 때 필살 게이지가 이만큼 차 있음 |
| 03_state.js:63 | name | 카드 선택지 |
| 03_state.js:63 |  | 레벨업 카드 {}장 |
| 03_state.js:64 | desc | 레벨업 때 카드가 3장 대신 4장 나옴 |
| 03_state.js:65 | name | 다시 뽑기 |
| 03_state.js:65 |  | 다시 뽑기 {}회 |
| 03_state.js:66 | desc | 레벨업 화면에서 R 을 누르면 카드를 모두 새로 뽑음 · 판마다 이 횟수만큼 |
| 03_state.js:67 | name | 지우기 |
| 03_state.js:67 |  | 지우기 {}회 |
| 03_state.js:68 | desc | 레벨업 화면에서 Q 를 두 번 누르면 고른 카드가 새 카드로 바뀌고, 이번 판에는 다시 나오지 않음 · 판마다 이 횟수만큼 |
| 03_state.js:69 | name | 건너뛰기 |
| 03_state.js:69 |  | 건너뛰기 {}회 |
| 03_state.js:70 | desc | 레벨업 화면에서 E 를 두 번 누르면 카드 대신 체력 20 회복 · 판마다 이 횟수만큼 |
| 03_state.js:71 | name | 시작 웨이브 |
| 03_state.js:71 |  | 웨이브 {}까지 선택 |
| 03_state.js:71 |  | 없음 |
| 03_state.js:72 | desc | 타이틀의 출격에서 A/D 로 시작 웨이브를 고름 · 건너뛴 웨이브의 혈정은 절반 |
| 03_state.js:73 | name | 저주 |
| 03_state.js:73 |  | 적 +{}% · 혈정 +{}% |
| 03_state.js:73 |  | 저주 없음 |
| 03_state.js:74 | desc | 단계마다 적의 체력과 수 +10%, 경험치 +10%, 혈정 +15% · 무료이며 언제든 바꿀 수 있음 |
| 03_state.js:121 | name | 진홍의 사신 |
| 03_state.js:121 |  | 균형형 · 가장 다루기 쉬움 |
| 03_state.js:121 |  | 체력 100 |
| 03_state.js:121 |  | 치명타 확률 15% |
| 03_state.js:123 | name | 혈랑 광전사 |
| 03_state.js:123 |  | 공격 속도 +25% |
| 03_state.js:123 |  | 최대 체력 -30% |
| 03_state.js:123 |  | 체력이 낮을수록 공격력 증가 |
| 03_state.js:124 |  | 최고 연타 {}/100 |
| 03_state.js:126 | name | 묘지기 |
| 03_state.js:126 |  | 넉백·공격 범위 +30% |
| 03_state.js:126 |  | 이동 속도 -15% |
| 03_state.js:126 |  | 3타가 땅을 내리쳐 주변 적을 띄움 |
| 03_state.js:127 |  | 엘리트 처치 {}/100 |
| 03_state.js:129 | name | 그림자 무희 |
| 03_state.js:129 |  | 치명타 확률 +15% |
| 03_state.js:129 |  | 대시를 연속 2번 사용 |
| 03_state.js:129 |  | 최대 체력 -20% |
| 03_state.js:130 |  | 최고 웨이브 {}/15 |
| 03_state.js:132 | name | 망령 기사 |
| 03_state.js:132 |  | 방어 +10 |
| 03_state.js:132 |  | 대시로 지나간 적에게 피해 18 |
| 03_state.js:132 |  | 3타 돌진 거리 1.7배 |
| 03_state.js:133 |  | 보스 처치 {}/10 |
| 05_enemies.js:5 | name | 구울 |
| 05_enemies.js:6 | name | 박쥐 |
| 05_enemies.js:7 | name | 해골 |
| 05_enemies.js:8 | name | 거한 |
| 05_enemies.js:66 | txt | 부활 |
| 05_enemies.js:92 | name | 성기사단장 |
| 05_enemies.js:93 | name | 각성한 성기사단장 |
| 05_enemies.js:106 | txt | 분노 |
| 05_enemies.js:341 | text | 웨이브 {} |
| 05_enemies.js:356 |  | 보스 {} |
| 05_enemies.js:358 |  | 엘리트 |
| 05_enemies.js:359 |  | 새 적 {} |
| 05_enemies.js:360 |  | 적 {} |
| 05_enemies.js:361 |  | 다음 웨이브 보스 |
| 05_enemies.js:361 |  | 보스까지 {}웨이브 |
| 05_enemies.js:408 | text | 웨이브 {} 완료 |
| 05_enemies.js:408 | sub | {}   ·   이번 웨이브 처치 {} |
| 05_enemies.js:408 |  | 체력 +{} |
| 05_enemies.js:408 |  | 체력 가득 |
| 06_levelup.js:4 | name | 일반 |
| 06_levelup.js:5 | name | 고급 |
| 06_levelup.js:6 | name | 희귀 |
| 06_levelup.js:7 | name | 영웅 |
| 06_levelup.js:8 | name | 전설 |
| 06_levelup.js:16 | name | 벼린 칼날 |
| 06_levelup.js:16 | lab | 공격력 |
| 06_levelup.js:16 | note | 모든 공격과 기술의 피해 |
| 06_levelup.js:17 | name | 속공 |
| 06_levelup.js:17 | lab | 공격 속도 |
| 06_levelup.js:17 | note | 베기 동작이 빨라짐 |
| 06_levelup.js:18 | name | 약점 간파 |
| 06_levelup.js:18 | lab | 치명타 확률 |
| 06_levelup.js:18 | note | 치명타가 더 자주 터짐 |
| 06_levelup.js:19 | name | 치명상 |
| 06_levelup.js:19 | lab | 치명타 피해 |
| 06_levelup.js:19 | note | 치명타가 터질 때의 피해 |
| 06_levelup.js:20 | name | 강인함 |
| 06_levelup.js:20 | lab | 최대 체력 |
| 06_levelup.js:20 | note | 얻은 만큼 체력도 회복 |
| 06_levelup.js:21 | name | 질주 |
| 06_levelup.js:21 | lab | 이동 속도 |
| 06_levelup.js:21 | note | 더 빨리 움직임 |
| 06_levelup.js:22 | name | 넓은 베기 |
| 06_levelup.js:22 | lab | 공격 범위 |
| 06_levelup.js:22 | note | 베기와 기술의 범위 |
| 06_levelup.js:23 | name | 연타 유지 |
| 06_levelup.js:23 | lab | 연타 유지 시간 |
| 06_levelup.js:23 | note | 연타가 끊기기까지의 시간 |
| 06_levelup.js:24 | name | 기세 |
| 06_levelup.js:24 | lab | 연타 100마다 피해 |
| 06_levelup.js:24 | note | 연타가 높을수록 강해짐 (최대 +60%) |
| 06_levelup.js:25 | name | 흡혈 |
| 06_levelup.js:25 | lab | 흡혈 확률 |
| 06_levelup.js:25 | note | 때릴 때마다 이 확률로 체력 1 회복 |
| 06_levelup.js:26 | name | 철갑 |
| 06_levelup.js:26 | lab | 방어 |
| 06_levelup.js:26 | totLab | 받는 피해 |
| 06_levelup.js:26 | note | 받는 피해를 줄임 |
| 06_levelup.js:27 | name | 끌어당김 |
| 06_levelup.js:27 | lab | 줍기 반경 |
| 06_levelup.js:27 | note | 경험치 구슬을 끌어오는 거리 |
| 06_levelup.js:28 | name | 성장 |
| 06_levelup.js:28 | lab | 경험치 획득 |
| 06_levelup.js:28 | note | 레벨 업이 빨라짐 |
| 06_levelup.js:29 | name | 분노 |
| 06_levelup.js:29 | lab | 필살 게이지 충전 |
| 06_levelup.js:29 | note | 공격·처치로 차는 필살 게이지 양 |
| 06_levelup.js:30 | name | 묵직한 일격 |
| 06_levelup.js:30 | lab | 넉백 거리 |
| 06_levelup.js:30 | note | 맞은 적이 더 멀리 밀려남 |
| 06_levelup.js:79 | txt | 레벨 업 |
| 06_levelup.js:171 |  | 칸 {}/6 |
| 06_levelup.js:172 |  | 기술 강화  Lv{} → Lv{} |
| 06_levelup.js:172 |  | 새 기술 · 바로 Lv{} · {} |
| 06_levelup.js:172 |  | 새 기술 · {} |
| 06_levelup.js:174 |  | {}  ·  레벨 +{} |
| 06_levelup.js:181 |  | 능력치 |
| 06_levelup.js:182 |  | {}  ·  효과 +{}% |
| 06_levelup.js:185 |  | 없음 |
| 06_levelup.js:186 | t | 현재 {}{} → {} |
| 06_levelup.js:186 |  |   (최대 {}) |
| 06_levelup.js:190 | pre | 진화 재료:  |
| 06_levelup.js:351 |  | 레벨 업 ×{} |
| 06_levelup.js:351 |  | 레벨 업 |
| 06_levelup.js:355 |  | 레벨 {}  ·  카드 한 장 고르기 |
| 06_levelup.js:370 |  | R  다시 뽑기  {}회 |
| 06_levelup.js:371 |  | Q  한 번 더 누르면 지우기 |
| 06_levelup.js:371 |  | Q  지우기  {}회 |
| 06_levelup.js:372 |  | E  한 번 더 누르면 건너뛰기 |
| 06_levelup.js:372 |  | E  건너뛰기 ({})  {}회 |
| 06_levelup.js:372 |  | 체력 가득 |
| 06_levelup.js:372 |  | 체력 +20 |
| 06_levelup.js:376 |  | 체력이 가득 차 있어 회복되지 않음 · 이번 레벨의 카드는 받지 않음 |
| 06_levelup.js:376 |  | 체력 {} 회복 · 이번 레벨의 카드는 받지 않음 |
| 06_levelup.js:382 |  | 바로 고르기 |
| 06_levelup.js:382 |  | 이동 |
| 06_levelup.js:382 |  | 고르기 |
| 06_levelup.js:383 |  | 다시 뽑기 |
| 06_levelup.js:383 |  | 지우기 (두 번) |
| 06_levelup.js:383 |  | 건너뛰기 (두 번) |
| 06_levelup.js:424 |  | Q 한 번 더 누르면 지움 |
| 06_levelup.js:425 |  | 이번 판에는 다시 나오지 않음 |
| 06_levelup.js:499 | pre | 진화: Lv5 +  |
| 06_levelup.js:499 | t | {} 카드 3장 ({}/3) |
| 07_skills.js:7 | name | 검기 |
| 07_skills.js:7 | evoName | 폭풍 검기 |
| 07_skills.js:7 | evoDesc | 모든 베기에서 검기 발사 |
| 07_skills.js:8 |  | 3타에 검기 {}발 · 피해 {} · {} |
| 07_skills.js:8 |  | 무한 관통 |
| 07_skills.js:8 |  | {}명 관통 |
| 07_skills.js:9 | name | 회전 낫 |
| 07_skills.js:9 | evoName | 사신의 원무 |
| 07_skills.js:9 | evoDesc | 낫 8개 · 벨 때 가끔 체력 회복 |
| 07_skills.js:10 |  | 주위를 도는 낫 {}개 · 피해 {}{} |
| 07_skills.js:10 |  |  · 반경 확대 |
| 07_skills.js:11 | name | 낙뢰 |
| 07_skills.js:11 | evoName | 심판 |
| 07_skills.js:11 | evoDesc | 적 5명에게 더 자주 · 항상 치명타 |
| 07_skills.js:12 |  | {}초마다 적 {}명에게 낙뢰 · 피해 {} |
| 07_skills.js:13 | name | 처형 |
| 07_skills.js:13 | evoName | 단죄 |
| 07_skills.js:13 | evoDesc | 처형한 적 주변이 폭발 |
| 07_skills.js:14 |  | 체력 {}% 이하인 적 즉사 · 보스 제외 |
| 07_skills.js:15 | name | 시체 폭발 |
| 07_skills.js:15 | evoName | 대폭발 |
| 07_skills.js:15 | evoDesc | 연타 50 이상이면 처치마다 폭발 |
| 07_skills.js:16 |  | 처치 시 {}% 확률로 폭발 · 피해 {}{} |
| 07_skills.js:16 |  |  · 연쇄 |
| 07_skills.js:17 | name | 그림자 분신 |
| 07_skills.js:17 | evoName | 그림자 군단 |
| 07_skills.js:17 | evoDesc | 분신 3명이 같은 위력으로 공격 |
| 07_skills.js:18 |  | 분신{}이 {}% 위력으로 따라 베기 |
| 07_skills.js:18 |  |  2명 |
| 07_skills.js:19 | name | 대시 베기 |
| 07_skills.js:19 | evoName | 섬광 |
| 07_skills.js:19 | evoDesc | 대시를 연속 2번 사용 |
| 07_skills.js:20 |  | 대시로 지나간 적에게 피해 {}{} |
| 07_skills.js:20 |  |  · 대시 쿨타임 -30% |
| 07_skills.js:21 | name | 피의 웅덩이 |
| 07_skills.js:21 | evoName | 흡혈 늪 |
| 07_skills.js:21 | evoDesc | 웅덩이 2배 · 밟고 있으면 체력 회복 |
| 07_skills.js:22 |  | 처치 시 {}% 확률로 웅덩이 · 초당 피해 {}{} |
| 07_skills.js:22 |  |  · 넓고 적 둔화 |
| 07_skills.js:23 | name | 반격의 고리 |
| 07_skills.js:23 | evoName | 가시 갑주 |
| 07_skills.js:23 | evoDesc | 3초마다 저절로 주변에 충격파 |
| 07_skills.js:24 |  | 맞을 때마다 주변에 충격파{} · 피해 {} |
| 07_skills.js:24 |  |  3번 |
| 07_skills.js:25 | name | 거인 사냥꾼 |
| 07_skills.js:25 | evoName | 처단자 |
| 07_skills.js:25 | evoDesc | 필살 게이지가 차면 필살기 자동 발동 |
| 07_skills.js:26 |  | 보스·엘리트에게 피해 +{}% |
| 07_skills.js:249 | sub | {} 진화 · {} |
| 07_skills.js:253 | title | {} Lv{} |
| 07_skills.js:276 |  | {} 카드 {}/3 |
| 07_skills.js:277 |  | 진화 조건 미충족: {} ({}) |
| 07_skills.js:332 |  | 보스 |
| 07_skills.js:332 |  | 상자 |
| 07_skills.js:333 |  | 보스 |
| 07_skills.js:333 |  | 상자 |
| 07_skills.js:334 |  | 보스 상자 |
| 07_skills.js:350 |  | 멈춘 숫자만큼 보상  ·  진화할 수 있는 기술이 있으면 진화부터 |
| 07_skills.js:376 |  | 계속 |
| 09_player.js:184 |  | 점수 |
| 09_player.js:184 |  | √점수 × 1.2 |
| 09_player.js:185 |  | 도달 웨이브 |
| 09_player.js:185 |  | {}  (건너뛴 {}웨이브는 절반) |
| 09_player.js:185 |  | 웨이브당 5 |
| 09_player.js:186 |  | 보스 처치 |
| 09_player.js:186 |  | 보스당 30 |
| 09_player.js:187 |  | 최고 연타 |
| 09_player.js:187 |  | 연타 10당 1 (최대 50) |
| 09_player.js:191 |  | 탐욕 |
| 09_player.js:192 |  | 저주 {}단계 |
| 10_menus.js:4 |  | 공격 |
| 10_menus.js:4 |  | 생존 |
| 10_menus.js:4 |  | 성장 |
| 10_menus.js:4 |  | 카드 · 출격 설정 |
| 10_menus.js:5 |  | 뒤로 |
| 10_menus.js:5 |  | 전액 환불 |
| 10_menus.js:5 |  | 출격 |
| 10_menus.js:39 |  | 최대 단계 |
| 10_menus.js:40 |  | 웨이브 {} 도달 시 해금 |
| 10_menus.js:42 |  | 혈정 {} 부족 |
| 10_menus.js:45 |  | {} 구매 |
| 10_menus.js:45 |  | {} {}단계 구매 |
| 10_menus.js:53 |  | {} 1단계 환불: 혈정 +{} |
| 10_menus.js:59 |  | 전액 환불: 혈정 +{} |
| 10_menus.js:69 |  | 한 번 더 누르면 전액 환불 |
| 10_menus.js:80 |  | 전액 환불 취소 |
| 10_menus.js:111 | name | 피해 숫자 |
| 10_menus.js:111 |  | 전부 |
| 10_menus.js:111 |  | 치명타만 |
| 10_menus.js:111 |  | 끄기 |
| 10_menus.js:111 | note | 숫자가 화면을 가리면 줄이기 |
| 10_menus.js:112 | name | 이펙트 세기 |
| 10_menus.js:112 |  | 보통 |
| 10_menus.js:112 |  | 약하게 |
| 10_menus.js:112 |  | 아주 약하게 |
| 10_menus.js:112 | note | 베기·폭발이 적을 가리면 줄이기 |
| 10_menus.js:113 | name | 소리 |
| 10_menus.js:113 |  | 보통 |
| 10_menus.js:113 |  | 작게 |
| 10_menus.js:113 |  | 끄기 |
| 10_menus.js:113 | note | 효과음 크기 |
| 10_menus.js:114 | name | 화면 흔들림 |
| 10_menus.js:114 |  | 보통 |
| 10_menus.js:114 |  | 약하게 |
| 10_menus.js:114 |  | 끄기 |
| 10_menus.js:114 | note | 멀미가 나면 줄이기 |
| 10_menus.js:150 | title | 설정 |
| 10_menus.js:173 |  | 뒤로 |
| 10_menus.js:174 |  | 항목 |
| 10_menus.js:174 |  | 바꾸기 |
| 10_menus.js:174 |  | Esc |
| 10_menus.js:174 |  | 뒤로 |
| 10_menus.js:179 |  | 뒤로 |
| 10_menus.js:179 |  | 출격 |
| 10_menus.js:191 |  | 준비 중인 캐릭터 |
| 10_menus.js:192 |  | 해금 조건: {} |
| 10_menus.js:194 |  | 조건 달성 · 혈정 {} 부족 |
| 10_menus.js:195 |  | 한 번 더 누르면 해금 (혈정 {}) |
| 10_menus.js:197 |  | {} 해금 |
| 10_menus.js:238 |  | 캐릭터 |
| 10_menus.js:238 |  | 조건을 채운 뒤 혈정으로 해금 |
| 10_menus.js:270 |  | 해금 가능 |
| 10_menus.js:270 |  | 조건 달성 · 혈정 {} 부족 |
| 10_menus.js:279 |  | 선택됨 |
| 10_menus.js:280 |  | 보유 |
| 10_menus.js:281 |  | 준비 중 |
| 10_menus.js:291 |  | 뒤로 |
| 10_menus.js:292 |  | 출격 |
| 10_menus.js:293 |  | 버튼 고르기 |
| 10_menus.js:293 |  | 캐릭터 목록으로 |
| 10_menus.js:293 |  | 결정 |
| 10_menus.js:293 |  | Esc |
| 10_menus.js:293 |  | 뒤로 |
| 10_menus.js:294 |  | 고르기 |
| 10_menus.js:294 |  | 선택 · 해금 |
| 10_menus.js:294 |  | 출격으로 이동 |
| 10_menus.js:294 |  | 뒤로 |
| 10_menus.js:305 |  | {}단계: {} |
| 10_menus.js:306 |  | 보유 |
| 10_menus.js:306 |  | {}  ·  최대 |
| 10_menus.js:307 |  | 웨이브 {} 도달 시 해금 |
| 10_menus.js:308 |  | 없음 |
| 10_menus.js:309 |  | 있음 |
| 10_menus.js:309 |  | 보유 |
| 10_menus.js:309 |  | 구매 시 적용 |
| 10_menus.js:310 |  | 현재 {} |
| 10_menus.js:330 |  | {}/{}단계  ·  무료 |
| 10_menus.js:330 |  | {}/{}단계 |
| 10_menus.js:334 |  | 없음 |
| 10_menus.js:336 |  | 현재  {} |
| 10_menus.js:337 |  | 현재  {} |
| 10_menus.js:337 |  | →   다음 단계  {} |
| 10_menus.js:339 |  | 웨이브 {} 도달 시 해금 |
| 10_menus.js:343 |  | 무료 |
| 10_menus.js:344 |  | 보유 |
| 10_menus.js:344 |  | 최대 단계 |
| 10_menus.js:345 |  | 잠김 |
| 10_menus.js:352 |  | 단계 올리기 |
| 10_menus.js:352 |  | 구매 |
| 10_menus.js:352 |  | 혈정 {} 부족 |
| 10_menus.js:354 |  | 구매 |
| 10_menus.js:354 |  | 단계 올리기 |
| 10_menus.js:354 |  | Enter · 다시 클릭: {} |
| 10_menus.js:355 |  | X · 우클릭: {} |
| 10_menus.js:355 |  | 1단계 내리기 |
| 10_menus.js:355 |  | 1단계 환불 (+{}) |
| 10_menus.js:363 |  | 혈정 상점 |
| 10_menus.js:363 |  | 영구 강화  ·  언제든 전액 환불 가능 |
| 10_menus.js:366 |  | 최고 기록  웨이브 {}  ·  {}점 |
| 10_menus.js:366 |  | 아직 기록 없음 |
| 10_menus.js:401 |  | 무료 |
| 10_menus.js:402 |  | 최대 |
| 10_menus.js:428 |  | 정산 화면으로 |
| 10_menus.js:428 |  | 타이틀로 |
| 10_menus.js:428 | refundAll | 모든 강화를 되돌리고 쓴 혈정을 전부 돌려받기 |
| 10_menus.js:428 | start | 새 판 시작 |
| 10_menus.js:434 |  | 한 번 더 누르면 환불 |
| 10_menus.js:439 |  | WASD |
| 10_menus.js:439 |  | 이동 |
| 10_menus.js:439 |  | 구매 |
| 10_menus.js:439 |  | 1단계 환불 |
| 10_menus.js:439 |  | Esc |
| 10_menus.js:439 |  | 뒤로 |
| 11_render.js:86 |  | 보스 상자 |
| 11_render.js:351 |  | 레벨 |
| 11_render.js:382 |  | 경험치 {}% |
| 11_render.js:414 |  | {}초 |
| 11_render.js:416 |  | 필살기 |
| 11_render.js:430 |  | 대시 |
| 11_render.js:434 |  | 웨이브 |
| 11_render.js:438 |  | 보스 상자를 열면 다음 웨이브 |
| 11_render.js:438 |  | 다음 웨이브까지 {}초 |
| 11_render.js:438 |  | 남은 적 {} |
| 11_render.js:443 |  | 보스 상자를 여세요 |
| 11_render.js:448 |  | 처치 |
| 11_render.js:448 |  | 점수 |
| 11_render.js:467 |  | 연타 |
| 11_render.js:468 |  | 학살 |
| 11_render.js:468 |  | 광란 |
| 11_render.js:468 |  | 잔혹 |
| 11_render.js:468 |  | 맹공 |
| 11_render.js:501 |  | 진화 |
| 11_render.js:501 |  | Lv {} |
| 11_render.js:505 |  | WASD |
| 11_render.js:505 |  | 이동 |
| 11_render.js:505 |  | 공격 (1·2·3타) |
| 11_render.js:505 |  | 대시 |
| 11_render.js:505 |  | 필살기 |
| 11_render.js:505 |  | 일시정지 |
| 11_render.js:702 |  | CRIMSON |
| 11_render.js:702 |  | REAPER |
| 11_render.js:704 |  | CRIMSON |
| 11_render.js:704 |  | REAPER |
| 11_render.js:709 |  | 불러오는 중… |
| 11_render.js:722 |  | 최고 기록  웨이브 {}  ·  {}점 |
| 11_render.js:722 |  | 아직 기록 없음 |
| 11_render.js:724 |  | 저주 {}단계 |
| 11_render.js:728 |  | 시작 웨이브 |
| 11_render.js:750 |  | 포기 |
| 11_render.js:750 |  | 사망 |
| 11_render.js:760 |  | 웨이브 {}   ·   {}   ·   레벨 {}   ·   처치 {}   ·   {} |
| 11_render.js:768 |  | 신기록 |
| 11_render.js:771 |  | 신기록 |
| 11_render.js:775 |  | 최고 웨이브 {} → {} |
| 11_render.js:775 |  | 최고 점수 {} → {} |
| 11_render.js:799 | title | 정산 |
| 11_render.js:811 |  | 포기 |
| 11_render.js:821 |  | 획득한 혈정 |
| 11_render.js:828 |  | 보유 혈정 {} |
| 11_render.js:839 |  | 살 수 있는 강화 {}개 |
| 11_render.js:841 |  | 버튼 고르기 |
| 11_render.js:841 |  | Esc |
| 11_render.js:841 |  | 타이틀로 |
| 11_render.js:841 |  | 선택 |
| 11_render.js:841 |  | 결정 |
| 11_render.js:841 |  | Esc |
| 11_render.js:841 |  | 타이틀로 |
| 11_render.js:843 |  | 건너뛰기 |
| 11_render.js:850 |  | 포기할까요? |
| 11_render.js:850 |  | 일시정지 |
| 11_render.js:858 |  | 웨이브 {}   ·   레벨 {}   ·   처치 {}   ·   {} |
| 11_render.js:860 |  | 선택 |
| 11_render.js:860 |  | 결정 |
| 11_render.js:860 |  | Esc |
| 11_render.js:860 |  | 뒤로 |
| 11_render.js:860 |  | P/Esc |
| 11_render.js:860 |  | 계속 |
| 11_render.js:860 |  | 선택 |
| 11_render.js:860 |  | 결정 |
| 12_main.js:43 | label | 출격 |
| 12_main.js:43 |  | 웨이브 {}부터  ·  A/D 로 바꾸기 |
| 12_main.js:43 |  | 캐릭터: {} |
| 12_main.js:44 | label | 캐릭터 |
| 12_main.js:44 | sub | 보유 {}/{} |
| 12_main.js:44 |  | 해금 가능 |
| 12_main.js:45 | label | 혈정 상점 |
| 12_main.js:45 | sub | 영구 강화 |
| 12_main.js:45 |  | 살 수 있는 강화 {}개 |
| 12_main.js:46 | label | 설정 |
| 12_main.js:51 |  | 선택 |
| 12_main.js:51 |  | 결정 |
| 12_main.js:52 |  | 시작 웨이브 |
| 12_main.js:80 | label | 포기하고 정산 |
| 12_main.js:80 | sub | 혈정 {}%만 받고 이번 판 종료 |
| 12_main.js:80 | label | 뒤로 |
| 12_main.js:80 | sub | 계속 싸우기 |
| 12_main.js:81 | label | 계속하기 |
| 12_main.js:81 | label | 설정 |
| 12_main.js:81 | label | 포기하고 정산 |
| 12_main.js:81 | sub | 지금까지 기록으로 혈정 {}% 받기 |
| 12_main.js:95 |  | 포기 |
| 12_main.js:130 |  | 다시 출격 |
| 12_main.js:130 |  | 혈정 상점 |
| 12_main.js:130 |  | 타이틀로 |
| 12_main.js:177 |  | K 대시: 대시하는 동안은 맞지 않음 |
| 12_main.js:178 |  | J 를 이어 누르면 1타 · 2타 · 3타로 이어지고, 3타가 가장 셈 |
| 12_main.js:179 |  | 필살 게이지는 때리고 처치할수록 참  ·  가득 차면 L |
| 12_main.js:180 |  | 적이 떨어뜨린 경험치 구슬은 가까이 가면 주움 |
| ../index.html:5 | title | Crimson Reaper |
| ../index.html:6 | meta | A dark gothic hack-and-slash arena game where a silver-haired swordsman in a crimson coat cuts through endless hordes of ghouls, bats, floating skulls, horned brutes and an armored wraith knight boss. Move with WASD, chain a three-hit sword combo, dash through enemies and unleash a leaping crimson ground slam. Pixel-art sprites, slash effects, hit-stop, screen shake, blood splatter and a combo counter in a candlelit graveyard. A wave-survival beat 'em up in the spirit of horde brawlers. |

</details>
