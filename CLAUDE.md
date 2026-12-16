# Crimson Reaper

다크 고딕 핵앤슬래시 웨이브 게임(캔버스 2D, 빌드 도구 없음). 이 PC의 로컬 세션과 클라우드 세션이 이 저장소 하나로 이어서 작업한다.

- 개발 안내(폴더 구조, 스프라이트 추가, 밸런스, 저장 데이터, 배포): [game/README.md](game/README.md)
- 배포본: https://claude.ai/artifact/74GWdQneJrtS81rx43rgAd
- 기획서: https://claude.ai/artifact/8TGiDH8Um8PJvpUWXmESHS

## 작업 방식 (사용자 요청)

- 한국어로 답한다.
- 다음 단계를 일일이 묻지 말고 알아서 주도적으로 진행하고, 한 일을 보고한다. 되돌리기 어렵거나 밖으로 나가는 일(삭제, 결제, 공유 등)만 확인한다.
- 작업을 마치면 커밋하고 `main` 에 반영해 푸시한다. 시작할 때는 먼저 최신 `main` 을 받는다. 로컬과 클라우드가 같은 코드를 보려면 필요하다.

## 현재 상태 (2026-12-16)

- 기획서 1~6단계(레벨업, 상점·정산, 기술·진화·보스 상자, 엘리트·오버크리, 캐릭터 5종, 디버그·밸런스 시뮬레이터) 구현 완료.
- 이후 UI 전면 개편, 대시·공속·필살기 너프, 3타 후딜 추가까지 배포됨. 실제 플레이 감각은 아직 확인 전이고, 사용자가 피드백을 모아서 주기로 했다.
- 2026-12-15~16: 효과음을 오픈소스 CC0 샘플로 교체(`game/build_sfx.py`, `assets/sfx.js`). 저장소를 모르는 블라인드 테스터 에이전트로 3회 플레이테스트하며 입력·메뉴 흐름, 용어·문구(AI 티), 전투 가독성, 난이도를 고쳤다. 남은 지적: 몰린 적 위 피해 숫자 겹침, 진군·시작 카드 아이콘 유사, 캐릭터·몬스터 그림체 불일치(그림 재제작 필요).
- GitHub Pages: https://pswego.github.io/crimson-reaper/ (main 루트 `index.html` 이 `game/` 으로 넘긴다)
- 기획서의 목표 곡선 차트는 너프 전 실측치다. 이후 밸런스 값은 game/README.md '밸런스 조절'에 있다.

## 환경별 차이

| | 이 PC (Windows) | 클라우드 (Linux) |
|---|---|---|
| 파이썬 | `py -I` | `python3 -I` (`pip install -r requirements.txt`) |
| 실행 | `.claude/launch.json` 의 `game` | `python3 -m http.server 8765 --directory game` |
| 확인 | 데스크톱 앱 브라우저 패널 | 헤드리스 브라우저가 있으면 사용, 없으면 확인 못 했다고 말한다 |
| ChatGPT 이미지 생성 | 브라우저 패널에서 가능 | 불가. 이미지를 저장소 루트에 올려 달라고 한다 |

- 코드(`game/src/*.js`)를 고친 뒤 배포하기 전에 `build.py --stamp` 를 돌린다. 그림을 바꿨으면 전체 빌드 `build.py`.
- 원본 시트 PNG(저장소 루트)는 `game/build.py` 의 입력이다. 옮기거나 이름을 바꾸지 않는다.
- 브라우저 콘솔의 `simRun(defSave())` / `simCampaign(n)` 로 밸런스를 잰다.
