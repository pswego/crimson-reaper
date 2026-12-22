# AI 티 판별 기준

이 게임은 클로드가 만들었다. 클로드가 자기 결과물의 AI 티를 '느낌으로' 잡기는 어렵다. 그래서 판단을 세 가지 근거로만 한다.

1. 외부 문서의 규칙 번호: 위키백과 WP:AISIGNS, 한국어 AI 문체 분류(k-skill, im-not-ai), Anthropic 이 클로드에게 주는 디자인 지침, 픽셀아트·생성 게임 비평. 목록은 [sources.md](sources.md).
2. 도구가 잰 숫자: 문구 lint, 규칙 보정표, 픽셀·소리 측정.
3. 실제 게임과의 비교: 레퍼런스 담당의 [docs/reference/](../reference/) (한국어판 문구 말뭉치 등).

"느낌상" 은 근거가 아니다. eye 검사도 "어디에 몇 개" 로 적는다.

## 파일

| 파일 | 내용 |
|---|---|
| [CHECKLIST.md](CHECKLIST.md) | 규칙 전체 한 장 표(ID, 이름, 심각도, 검사 방법, 대상). `tools/ai-check/checklist.mjs` 가 만든다 |
| rules/[K-ko-text.md](rules/K-ko-text.md) | 한국어 문구 |
| rules/[E-en-general.md](rules/E-en-general.md) | 글 일반, 영어 |
| rules/[C-claude.md](rules/C-claude.md) | 클로드 고유(문구, 화면 디자인, 문서) |
| rules/[U-ui-visual.md](rules/U-ui-visual.md) | 화면·시각 일반 |
| rules/[P-pixel-art.md](rules/P-pixel-art.md) | 픽셀아트 |
| rules/[A-audio.md](rules/A-audio.md) | 소리 |
| rules/[G-game-design.md](rules/G-game-design.md) | 게임 설계 |
| [blind-test.md](blind-test.md), [blind-control.tsv](blind-control.tsv), [blind-mask.tsv](blind-mask.tsv) | 블라인드 판별 절차, 대조군 문구, 세트에서 뺄 고유명사 목록 |
| [baseline.md](baseline.md) | 첫 진단(2026-12-22). 다음 단계의 작업 목록 |
| [sources.md](sources.md) | 출처 번호표 |
| `_raw/` | 받은 원문(커밋 안 함) |

심각도: S1 = 한 번만 보여도 AI 가 만든 것으로 읽힘, S2 = 쌓이면 티, S3 = 다듬기.

## 도구 (tools/ai-check/)

| 명령 | 하는 일 | 결과 |
|---|---|---|
| `node tools/ai-check/lint.mjs` | game/src 의 화면 문자열을 뽑아 auto 규칙 적용, 코드 신호 집계 | out/lint.md, lint.json, strings.tsv |
| `node tools/ai-check/lint.mjs --text "문장"` | 새 문구 한 줄 검사(S1 이 있으면 종료 코드 1) | 콘솔 |
| `node tools/ai-check/lint.mjs --calibrate` | 규칙별 적중률을 우리 / 실제 게임 / 대조군으로 비교 | out/calibration.md |
| `node tools/ai-check/shots.mjs <포트>` | 화면 17장 캡처(타이틀부터 사망 정산까지) | out/shots/*.png, index.md |
| `python3 -I tools/ai-check/pixel_stats.py` | 시트·아틀라스의 격자 맞음, 색 수, 반투명, 그라데이션 | out/pixel.md |
| `python3 -I tools/ai-check/audio_stats.py` | 효과음·음악 길이, 피크, 음량(LUFS), 무게중심, 변형 수, 합성음 호출 | out/audio.md, audio.json |
| `node tools/ai-check/blindmix.mjs make --seed N` / `score 답a.tsv 답b.tsv` | 블라인드 판별 세트 만들기(자리표시자 채우기, 고유명사 빼기, 분류 비율 맞추기)와 채점(판정자 여럿 합산) | out/blind/set.md, meta.md, score.md (key.tsv 는 커밋 안 함) |
| `node tools/ai-check/checklist.mjs` | rules/ 에서 CHECKLIST.md 다시 만들기 | docs/ai-check/CHECKLIST.md |

예외는 `tools/ai-check/allow.json` 에 규칙 ID, 정규식, 이유(근거 번호)를 적는다. 근거 없는 예외는 넣지 않는다.
캡처용 서버: `python3 -m http.server <포트> --directory game` 을 직접 띄우고 끝나면 그 PID 만 끈다. Windows 는 `.claude/launch.json` 의 game.

## 언제 무엇을 돌리나

| 바꾼 것 | 돌릴 것 | 볼 규칙 |
|---|---|---|
| 화면 문구 | `lint.mjs` (한 줄이면 `--text`) | K, E, C-01~C-09, G-04, G-07, G-08 |
| 문구를 많이(20줄 넘게) 바꿈 | 위 + `blindmix.mjs make` 후 판정자에게 판정 | blind-test.md 합격 기준 |
| 규칙이나 예외를 고침 | `lint.mjs --calibrate`, `checklist.mjs` | 보정표에서 실제 게임 적중이 늘지 않았는지 |
| 화면 디자인(색, 글꼴, 패널, 연출) | `shots.mjs`, `lint.mjs`(코드 신호) | C-20~C-31, U |
| 그림(시트, build.py) | `pixel_stats.py`, `shots.mjs` | P |
| 소리(sfx, 음악, 01_core.js) | `audio_stats.py` | A |
| 새 기능, 새 화면 | 전부. 새 화면은 shots.mjs 의 장면 목록에 추가 | G + 해당 영역 |

## 판정 절차

1. 자동: `lint.mjs` 의 S1 위반 수, 문구 점수, 코드 신호를 이전 기준선(baseline.md, out/lint.json)과 비교한다.
2. 측정: 바꾼 영역의 측정 도구를 돌려 규칙 문서의 기준값과 비교한다.
3. 눈: 캡처를 Read 로 열어 CHECKLIST 의 eye 규칙을 한 줄씩 본다. 걸리면 "규칙 ID, 캡처 파일, 위치, 개수" 를 적는다.
4. 비교: 의심 가는 항목은 docs/reference/ 에서 같은 장르 게임이 어떻게 하는지 확인한다. 장르 관례면 규칙 문서의 '예외' 에 근거와 함께 적고 allow.json 에 넣는다.
5. 블라인드: 문구나 화면을 크게 바꿨으면 blind-test.md 대로 이 저장소를 모르는 판정자에게 판정을 받는다.
6. 결과를 baseline.md 와 같은 표 형식으로 남긴다(규칙 ID, 위치, 무엇, 심각도).

## 합격 기준

| 영역 | 기준 |
|---|---|
| 문구 | lint S1 0건. 보정표에서 '판별력 있음' 규칙(C-01, K-06, G-04)의 우리 적중률이 실제 게임 적중률 + 1%p 이하. 블라인드 판별 합격(blind-test.md) 2회 |
| 화면 | eye S1 규칙(C-23, C-25, U-01, U-08, U-10, P-10, P-11) 0건. S2 는 기준선보다 줄고, 남긴 것은 예외 근거가 있음 |
| 그림 | 픽셀아트로 간다면 P-01 격자 맞음 ≥ 0.9, P-03 캐릭터당 64색 이하, P-07 반투명 ≤ 0.01. 픽셀아트를 버리고 다른 화풍으로 간다면 P-04, P-11(그림체 통일)만 |
| 소리 | A-01 합성음 0, A-06 음악 있음, A-04 같은 이름 변형 간 차 ≤ 3 LU, A-05 피크 ≤ −1 dBFS |
| 설계 | G-01 화면 % 수치 5의 배수 ≥ 80%, G-04 ≤ 5%, G-07 0건 |

통과하지 못한 항목은 지우지 말고 baseline.md 처럼 남겨 다음 작업 목록으로 쓴다.
