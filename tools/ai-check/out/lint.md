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
| 예외로 뺀 것 | 0 |
| 화면 문자열 수 | 469 |
| 한국어 문자열 수 | 457 |
| 설명문(desc/sub 등) 수 | 66 |
| 설명문 평균 길이(글자) | 15.1 |
| 설명문 길이 표준편차 | 9.4 |
| 설명문 중 괄호 포함 비율 | 0.03 |
| 띄운 가운뎃점(" · ") 총수 | 0 |
| 붙인 가운뎃점("A·B") 총수 | 0 |
| 쌍점(:) 포함 문자열 수 | 13 |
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
| 03_state.js | 명사형 종결 3 |
| 10_menus.js | 명사형 종결 2 |
| 11_render.js | 명사형 종결 1 |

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

## 검사한 화면 문자열 전체

<details><summary>469개</summary>

| 위치 | 키 | 문자열 |
|---|---|---|
| 02_sprites.js:141 | w_wave | 웨이브 |
| 02_sprites.js:141 | w_clear | 완료 |
| 02_sprites.js:141 | w_hits | 연타 |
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
| 03_state.js:41 |  | 타락한 성기사 |
| 03_state.js:45 | name | 공격력 |
| 03_state.js:45 |  | 공격력 +{} |
| 03_state.js:46 | desc | 모든 공격과 기술에 적용 |
| 03_state.js:47 | name | 치명타 확률 |
| 03_state.js:47 |  | 치명타 확률 +{} |
| 03_state.js:48 | desc | 기본 치명타 확률 15%에 추가 |
| 03_state.js:49 | name | 치명타 피해 |
| 03_state.js:49 |  | 치명타 피해 +{} |
| 03_state.js:50 | desc | 기본 치명타 피해 180%에 추가 |
| 03_state.js:51 | name | 공격 속도 |
| 03_state.js:51 |  | 공격 속도 +{} |
| 03_state.js:52 | desc | 카드와 합쳐 최대 +60% |
| 03_state.js:53 | name | 연타 피해 |
| 03_state.js:53 |  | 연타 피해 +{} |
| 03_state.js:54 | desc | 연타 100마다 적용⏎카드와 합쳐 최대 +60% |
| 03_state.js:55 | name | 필살기 피해 |
| 03_state.js:55 |  | 필살기 피해 +{} |
| 03_state.js:56 | desc | 필살기(L)에 적용 |
| 03_state.js:57 | name | 강적 피해 |
| 03_state.js:57 |  | 강적 피해 +{} |
| 03_state.js:58 | desc | 보스와 엘리트에게 주는 피해 증가 |
| 03_state.js:59 | name | 이중 치명타 |
| 03_state.js:60 |  | 이중 치명타 {} |
| 03_state.js:60 |  | 보유 |
| 03_state.js:60 |  | 없음 |
| 03_state.js:61 | desc | 100%를 넘는 치명타 확률은⏎이중 치명타 확률로 전환 |
| 03_state.js:62 | name | 최대 체력 |
| 03_state.js:62 |  | 최대 체력 +{} |
| 03_state.js:63 | desc | 기본 체력 100에 추가 |
| 03_state.js:64 | name | 체력 재생 |
| 03_state.js:64 |  | 체력 재생 10초마다 +{} |
| 03_state.js:65 | desc | 전투 중에 조금씩 체력 회복 |
| 03_state.js:66 | name | 방어 |
| 03_state.js:66 |  | 방어 +{} |
| 03_state.js:67 | desc | 받는 피해 감소⏎방어 20일 때 피해 -29% |
| 03_state.js:68 | name | 대시 쿨타임 |
| 03_state.js:68 |  | 대시 쿨타임 {} |
| 03_state.js:69 | desc | 대시(K)를 더 자주 사용 |
| 03_state.js:70 | name | 부활 |
| 03_state.js:70 |  | 부활 {}회 |
| 03_state.js:71 | desc | 쓰러지면 체력 절반으로 부활⏎부활 시 주변 적 넉백 |
| 03_state.js:72 | name | 경험치 |
| 03_state.js:72 |  | 경험치 +{} |
| 03_state.js:73 | desc | 경험치 구슬에서 얻는 경험치 증가 |
| 03_state.js:74 | name | 줍기 반경 |
| 03_state.js:74 |  | 줍기 반경 +{} |
| 03_state.js:75 | desc | 경험치 구슬을 끌어오는 거리 증가 |
| 03_state.js:76 | name | 탐욕 |
| 03_state.js:76 |  | 혈정 +{} |
| 03_state.js:77 | desc | 판이 끝날 때 받는 혈정 증가 |
| 03_state.js:78 | name | 행운 |
| 03_state.js:78 |  | 행운 +{}% |
| 03_state.js:79 | desc | 카드가 고급 이상 등급으로 나올 확률 증가 |
| 03_state.js:80 | name | 시작 카드 |
| 03_state.js:80 |  | 시작 카드 {}장 |
| 03_state.js:81 | desc | 판을 시작할 때 레벨 업 카드 선택 |
| 03_state.js:82 | name | 시작 필살 게이지 |
| 03_state.js:82 |  | 시작 필살 게이지 {} |
| 03_state.js:83 | desc | 판을 시작할 때 필살 게이지가 이만큼 찬 상태 |
| 03_state.js:84 | name | 카드 선택지 |
| 03_state.js:84 |  | 레벨 업 카드 {}장 |
| 03_state.js:85 | desc | 레벨 업 카드 3장 대신 4장 |
| 03_state.js:86 | name | 다시 뽑기 |
| 03_state.js:86 |  | 다시 뽑기 {}회 |
| 03_state.js:87 | desc | R 키로 레벨 업 카드를 모두 다시 뽑기⏎판마다 이 횟수만큼 |
| 03_state.js:88 | name | 지우기 |
| 03_state.js:88 |  | 지우기 {}회 |
| 03_state.js:89 | desc | Q 키 두 번으로 고른 카드를 새 카드로 교체⏎지운 카드는 그 판에서 제외 |
| 03_state.js:90 | name | 건너뛰기 |
| 03_state.js:90 |  | 건너뛰기 {}회 |
| 03_state.js:91 | desc | E 키 두 번으로 카드 대신 체력 20 회복⏎판마다 이 횟수만큼 |
| 03_state.js:92 | name | 시작 웨이브 |
| 03_state.js:92 |  | 웨이브 {}까지 선택 |
| 03_state.js:92 |  | 없음 |
| 03_state.js:93 | desc | 타이틀의 출격에서 A/D로 시작할 웨이브를 선택⏎건너뛴 웨이브의 혈정은 절반 |
| 03_state.js:94 | name | 저주 |
| 03_state.js:94 |  | 적 +{}%, 혈정 +{}% |
| 03_state.js:94 |  | 저주 없음 |
| 03_state.js:95 | desc | 단계마다 적의 체력과 수 +10%⏎경험치 +10%, 혈정 +15% |
| 03_state.js:143 | name | 사신 |
| 03_state.js:143 |  | 체력 100 |
| 03_state.js:143 |  | 치명타 확률 15% |
| 03_state.js:145 | name | 광전사 |
| 03_state.js:145 |  | 공격 속도 +25% |
| 03_state.js:145 |  | 최대 체력 -30% |
| 03_state.js:145 |  | 체력이 낮을수록 공격력 증가 |
| 03_state.js:146 |  | 최고 연타 {}/100 |
| 03_state.js:148 | name | 묘지기 |
| 03_state.js:148 |  | 넉백과 공격 범위 +30% |
| 03_state.js:148 |  | 이동 속도 -15% |
| 03_state.js:148 |  | 3타에 주변 적 띄우기 |
| 03_state.js:149 |  | 엘리트 처치 {}/100 |
| 03_state.js:151 | name | 칼춤꾼 |
| 03_state.js:151 |  | 치명타 확률 +15% |
| 03_state.js:151 |  | 대시 연속 2회 |
| 03_state.js:151 |  | 최대 체력 -20% |
| 03_state.js:152 |  | 최고 웨이브 {}/15 |
| 03_state.js:154 | name | 흑기사 |
| 03_state.js:154 |  | 방어 +10 |
| 03_state.js:154 |  | 대시로 지나간 적에게 피해 18 |
| 03_state.js:154 |  | 3타 돌진 거리 1.7배 |
| 03_state.js:155 |  | 보스 처치 {}/10 |
| 05_enemies.js:5 | name | 구울 |
| 05_enemies.js:6 | name | 박쥐 |
| 05_enemies.js:7 | name | 해골 |
| 05_enemies.js:8 | name | 거한 |
| 05_enemies.js:66 | txt | 부활 |
| 05_enemies.js:92 | name | 성기사단장 |
| 05_enemies.js:93 | name | 각성한 성기사단장 |
| 05_enemies.js:106 | txt | 분노 |
| 05_enemies.js:353 | text | 웨이브 {} |
| 05_enemies.js:368 |  | 보스 {} |
| 05_enemies.js:369 |  | 대규모 습격 |
| 05_enemies.js:371 |  | 엘리트 |
| 05_enemies.js:372 |  | 새 적: {} |
| 05_enemies.js:373 |  | 다음 웨이브 보스 |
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
| 06_levelup.js:18 | note | 모든 공격과 기술에 적용 |
| 06_levelup.js:19 | name | 칼바람 |
| 06_levelup.js:19 | lab | 공격 속도 |
| 06_levelup.js:20 | name | 해부학 도감 |
| 06_levelup.js:20 | lab | 치명타 확률 |
| 06_levelup.js:21 | name | 충혈된 눈 |
| 06_levelup.js:21 | lab | 치명타 피해 |
| 06_levelup.js:22 | name | 황소 심장 |
| 06_levelup.js:22 | lab | 최대 체력 |
| 06_levelup.js:22 | note | 오른 만큼 체력도 회복 |
| 06_levelup.js:23 | name | 깃털 장화 |
| 06_levelup.js:23 | lab | 이동 속도 |
| 06_levelup.js:24 | name | 넓은 베기 |
| 06_levelup.js:24 | lab | 공격 범위 |
| 06_levelup.js:24 | note | 기술 범위에도 적용 |
| 06_levelup.js:25 | name | 멈춘 모래시계 |
| 06_levelup.js:25 | lab | 연타 유지 시간 |
| 06_levelup.js:25 | note | 연타가 끊기기까지의 시간 |
| 06_levelup.js:26 | name | 불붙은 해골 |
| 06_levelup.js:26 | lab | 연타 100마다 피해 |
| 06_levelup.js:26 | note | 최대 +60% |
| 06_levelup.js:27 | name | 박쥐 송곳니 |
| 06_levelup.js:27 | lab | 흡혈 확률 |
| 06_levelup.js:27 | note | 적중 시 이 확률로 체력 1 회복 |
| 06_levelup.js:28 | name | 사슬 방패 |
| 06_levelup.js:28 | lab | 방어 |
| 06_levelup.js:28 | totLab | 받는 피해 |
| 06_levelup.js:29 | name | 말굽 자석 |
| 06_levelup.js:29 | lab | 줍기 반경 |
| 06_levelup.js:29 | note | 경험치 구슬을 끌어오는 거리 |
| 06_levelup.js:30 | name | 제3의 눈 |
| 06_levelup.js:30 | lab | 경험치 획득 |
| 06_levelup.js:31 | name | 움켜쥔 주먹 |
| 06_levelup.js:31 | lab | 필살 게이지 충전 |
| 06_levelup.js:31 | note | 때리거나 처치할 때 차는 양 |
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
| 06_levelup.js:343 |  | Q  한 번 더 누르면 지우기 |
| 06_levelup.js:343 |  | Q  지우기 {}회 |
| 06_levelup.js:344 |  | E  한 번 더 누르면 건너뛰기 |
| 06_levelup.js:344 |  | E  건너뛰기 {}회 |
| 06_levelup.js:346 |  | 체력이 가득 차 있어 카드만 넘기기 |
| 06_levelup.js:346 |  | 카드 없이 체력 {} 회복 |
| 06_levelup.js:349 |  | 바로 고르기 |
| 06_levelup.js:349 |  | 이동 |
| 06_levelup.js:349 |  | 고르기 |
| 06_levelup.js:350 |  | 다시 뽑기 |
| 06_levelup.js:350 |  | 두 번 눌러 지우기 |
| 06_levelup.js:350 |  | 두 번 눌러 건너뛰기 |
| 06_levelup.js:369 |  | Q를 한 번 더 누르면 지우기 |
| 06_levelup.js:370 |  | 이번 판에서 제외 |
| 06_levelup.js:405 | pre | 진화: Lv5 +  |
| 07_skills.js:22 | name | 초승달 검기 |
| 07_skills.js:22 | evoName | 폭풍 검기 |
| 07_skills.js:22 | evoDesc | 모든 베기에서 검기 발사 |
| 07_skills.js:23 |  | 3타에 검기 {}발⏎피해 {}, {} |
| 07_skills.js:23 |  | 모든 적 관통 |
| 07_skills.js:23 |  | {}명 관통 |
| 07_skills.js:24 | name | 회전 낫 |
| 07_skills.js:24 | evoName | 사신의 원무 |
| 07_skills.js:24 | evoDesc | 낫 8개, 적중 시 15% 확률로 체력 1 회복 |
| 07_skills.js:25 |  | 주위를 도는 낫 {}개⏎피해 {}{} |
| 07_skills.js:25 |  | , 반경 확대 |
| 07_skills.js:26 | name | 붉은 번개 |
| 07_skills.js:26 | evoName | 심판의 번개 |
| 07_skills.js:26 | evoDesc | 0.7초마다 적 5명에게 번개, 항상 치명타 |
| 07_skills.js:27 |  | {}초마다 적 {}명에게 번개⏎피해 {} |
| 07_skills.js:28 | name | 단두대 |
| 07_skills.js:28 | evoName | 공개 처형 |
| 07_skills.js:28 | evoDesc | 처형한 적 주변 폭발 |
| 07_skills.js:29 |  | 체력 {}% 이하인 적 즉사⏎보스 제외 |
| 07_skills.js:30 | name | 시체 폭발 |
| 07_skills.js:30 | evoName | 화약고 |
| 07_skills.js:30 | evoDesc | 연타 50 이상이면 처치마다 폭발 |
| 07_skills.js:31 |  | 처치 시 {}% 확률로 폭발⏎피해 {}{} |
| 07_skills.js:31 |  | , 연쇄 폭발 |
| 07_skills.js:32 | name | 도플갱어 |
| 07_skills.js:32 | evoName | 거울의 방 |
| 07_skills.js:32 | evoDesc | 분신 3명이 같은 위력으로 공격 |
| 07_skills.js:33 |  | 분신{}이 {}% 위력으로 따라 베기 |
| 07_skills.js:33 |  |  2명 |
| 07_skills.js:34 | name | 대시 베기 |
| 07_skills.js:34 | evoName | 제비 베기 |
| 07_skills.js:34 | evoDesc | 대시 연속 2회 |
| 07_skills.js:35 |  | 대시로 지나간 적에게 피해 {}{} |
| 07_skills.js:35 |  | ⏎대시 쿨타임 -30% |
| 07_skills.js:36 | name | 썩은 웅덩이 |
| 07_skills.js:36 | evoName | 거머리 늪 |
| 07_skills.js:36 | evoDesc | 웅덩이 크기 2배, 위에 서 있으면 체력 회복 |
| 07_skills.js:37 |  | 처치 시 {}% 확률로 {}웅덩이⏎초당 피해 {}{} |
| 07_skills.js:37 |  | 넓은  |
| 07_skills.js:37 |  | , 적 둔화 |
| 07_skills.js:38 | name | 가시 화관 |
| 07_skills.js:38 | evoName | 가시 갑주 |
| 07_skills.js:38 | evoDesc | 3초마다 주변에 충격파 |
| 07_skills.js:39 |  | 맞을 때마다 주변에 충격파{}⏎피해 {} |
| 07_skills.js:39 |  |  3번 |
| 07_skills.js:40 | name | 거인 사냥꾼 |
| 07_skills.js:40 | evoName | 왕 사냥꾼 |
| 07_skills.js:40 | evoDesc | 필살 게이지가 차면 필살기 자동 발동 |
| 07_skills.js:41 |  | 보스와 엘리트에게 피해 +{}% |
| 07_skills.js:263 | sub | {} 진화⏎{} |
| 07_skills.js:267 | title | {} Lv{} |
| 07_skills.js:291 |  | {} 진화까지 {} |
| 07_skills.js:333 |  | 보스 상자 |
| 07_skills.js:342 |  | 멈춘 숫자만큼 보상 |
| 07_skills.js:357 |  | 계속 |
| 09_player.js:184 |  | 점수 |
| 09_player.js:185 |  | 도달 웨이브 |
| 09_player.js:185 |  | {}, 건너뛴 {}웨이브는 절반 |
| 09_player.js:186 |  | 보스 처치 |
| 09_player.js:187 |  | 최고 연타 |
| 09_player.js:191 |  | 탐욕 |
| 09_player.js:192 |  | 저주 {}단계 |
| 10_menus.js:4 |  | 공격 |
| 10_menus.js:4 |  | 생존 |
| 10_menus.js:4 |  | 성장 |
| 10_menus.js:4 |  | 카드와 출격 |
| 10_menus.js:5 |  | 뒤로 |
| 10_menus.js:5 |  | 전액 환불 |
| 10_menus.js:5 |  | 출격 |
| 10_menus.js:26 |  | 상점 개편으로 강화 초기화: 혈정 +{} 반환 |
| 10_menus.js:43 |  | 최대 단계 |
| 10_menus.js:44 |  | 웨이브 {} 도달 시 해금 |
| 10_menus.js:46 |  | 혈정 {} 부족 |
| 10_menus.js:49 |  | {} 구매 |
| 10_menus.js:49 |  | {} {}단계 구매 |
| 10_menus.js:57 |  | {} 1단계 환불: 혈정 +{} |
| 10_menus.js:63 |  | 전액 환불: 혈정 +{} |
| 10_menus.js:73 |  | 한 번 더 누르면 전액 환불 |
| 10_menus.js:84 |  | 전액 환불 취소 |
| 10_menus.js:115 | name | 피해 숫자 |
| 10_menus.js:115 |  | 전부 |
| 10_menus.js:115 |  | 치명타만 |
| 10_menus.js:115 |  | 끄기 |
| 10_menus.js:116 | name | 이펙트 세기 |
| 10_menus.js:116 |  | 보통 |
| 10_menus.js:116 |  | 약하게 |
| 10_menus.js:116 |  | 아주 약하게 |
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
| 10_menus.js:119 | note | 멀미가 나면 줄이기 |
| 10_menus.js:155 |  | 설정 |
| 10_menus.js:173 |  | 뒤로 |
| 10_menus.js:174 |  | 항목 |
| 10_menus.js:174 |  | 바꾸기 |
| 10_menus.js:174 |  | Esc |
| 10_menus.js:174 |  | 뒤로 |
| 10_menus.js:179 |  | 뒤로 |
| 10_menus.js:179 |  | 출격 |
| 10_menus.js:191 |  | 준비 중인 캐릭터 |
| 10_menus.js:192 |  | 해금 조건: {} |
| 10_menus.js:194 |  | 혈정 {} 부족 |
| 10_menus.js:195 |  | 한 번 더 누르면 해금, 혈정 {} 사용 |
| 10_menus.js:197 |  | {} 해금 |
| 10_menus.js:235 |  | 캐릭터 |
| 10_menus.js:235 |  | 조건을 채운 뒤 혈정으로 해금 |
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
| 10_menus.js:287 |  | 웨이브 {} 도달 시 해금 |
| 10_menus.js:288 |  | 없음 |
| 10_menus.js:289 |  | 있음 |
| 10_menus.js:289 |  | 보유 |
| 10_menus.js:289 |  | 구매 시 적용 |
| 10_menus.js:308 |  | {}/{}단계 |
| 10_menus.js:311 |  | 없음 |
| 10_menus.js:313 |  | 현재 {} |
| 10_menus.js:314 |  | 다음 단계 {} |
| 10_menus.js:316 |  | 웨이브 {} 도달 시 해금 |
| 10_menus.js:319 |  | 무료 |
| 10_menus.js:320 |  | 보유 |
| 10_menus.js:320 |  | 최대 단계 |
| 10_menus.js:321 |  | 잠김 |
| 10_menus.js:326 |  | 단계 올리기 |
| 10_menus.js:326 |  | 구매 |
| 10_menus.js:326 |  | 혈정 {} 부족 |
| 10_menus.js:328 |  | 구매 |
| 10_menus.js:328 |  | 단계 올리기 |
| 10_menus.js:328 |  | Enter 또는 클릭 두 번으로 {} |
| 10_menus.js:329 |  | X 또는 우클릭으로 {} |
| 10_menus.js:329 |  | 1단계 내리기 |
| 10_menus.js:329 |  | 1단계 환불, 혈정 +{} |
| 10_menus.js:336 |  | 혈정 상점 |
| 10_menus.js:336 |  | 영구 강화 |
| 10_menus.js:338 |  | 최고 기록: 웨이브 {}, {}점 |
| 10_menus.js:338 |  | 아직 기록 없음 |
| 10_menus.js:364 |  | 무료 |
| 10_menus.js:365 |  | 최대 |
| 10_menus.js:386 |  | 정산 화면으로 |
| 10_menus.js:386 |  | 타이틀로 |
| 10_menus.js:386 | refundAll | 모든 강화를 되돌리고 쓴 혈정을 전부 돌려받기 |
| 10_menus.js:386 | start | 새 판 시작 |
| 10_menus.js:392 |  | 한 번 더 누르면 환불 |
| 10_menus.js:395 |  | WASD |
| 10_menus.js:395 |  | 이동 |
| 10_menus.js:395 |  | 구매 |
| 10_menus.js:395 |  | 1단계 환불 |
| 10_menus.js:395 |  | Esc |
| 10_menus.js:395 |  | 뒤로 |
| 11_render.js:90 |  | 보스 상자 |
| 11_render.js:344 |  | {}초 |
| 11_render.js:349 |  | 필살기 |
| 11_render.js:359 |  | 대시 |
| 11_render.js:362 |  | 웨이브  |
| 11_render.js:364 |  | 웨이브  |
| 11_render.js:367 |  | 보스 상자를 열면 다음 웨이브 |
| 11_render.js:367 |  | 다음 웨이브까지 {}초 |
| 11_render.js:367 |  | 남은 적 {} |
| 11_render.js:370 |  | 보스 상자 열기 |
| 11_render.js:372 |  | 처치 |
| 11_render.js:372 |  | 점수 |
| 11_render.js:389 |  | 연타 |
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
| 11_render.js:623 |  | 아직 기록 없음 |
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
| 12_main.js:43 |  | 웨이브 {}부터 |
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
| 12_main.js:177 |  | 대시(K) 중에는 무적 |
| 12_main.js:178 |  | 공격(J)을 연달아 누르면 3타까지, 3타가 가장 강력 |
| 12_main.js:179 |  | 필살 게이지가 가득 차면 L로 필살기 발동 |
| 12_main.js:180 |  | 경험치 구슬은 가까이 가면 자동으로 획득 |
| ../index.html:5 | title | Crimson Reaper |

</details>
