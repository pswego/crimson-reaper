# E. 글 일반 (언어 무관, 영어 문구 포함)

대상: 영어 문구(페이지 제목·메타 설명, 스토어 소개, README), 그리고 한국어에도 그대로 옮겨지는 언어 무관 습관.
뼈대는 위키백과 WP:AISIGNS 2026-12 판 [출처 1] 과 FeedHive 120 패턴 [출처 7, 8].

---

### E-01 셋의 법칙 (S2) [auto: K-07]
- 무엇: 형용사·명사·구를 늘 셋으로 묶음("fast, fluid, and brutal").
- 왜 AI 티: [출처 1 Rule of three] [출처 8 S 계열].
- 시대: 2023~ 지속.
- 검사: 한국어는 K-07 auto. 영어는 eye.
- 나쁜 예 → 고친 예: "Slash, dash, and survive." → "Survive 20 waves of the dead."
- 예외: 실제로 셋인 것.

### E-02 AI 어휘 (S2) [auto: E-02]
- 무엇: delve, tapestry, testament, showcase, underscore, pivotal, intricate, vibrant, seamless, robust, elevate, unleash, embark, realm, foster, leverage; 2026 클로드: quietly, genuinely, honest, load-bearing, settles, surfaces, lands.
- 왜 AI 티: 시기별 어휘 목록 [출처 1 vocabulary by era], 클로드 낱말 빈도(load-bearing 은 Stack Overflow 대비 7,500배 이상, genuinely 224배) [출처 21], banlist [출처 14].
- 시대: delve·tapestry 는 **옛 시대**(GPT-4, 2023~2024). quietly·load-bearing·honest 는 2025~2026 클로드.
- 검사: auto. 현재 index.html 메타 설명의 "unleash" 1건.
- 나쁜 예 → 고친 예: "unleash a leaping crimson ground slam" → "jump and slam the ground".
- 예외: 고유명사.

### E-03 부정 병렬 (S1) [auto: E-03]
- 무엇: "단순한 X가 아니라 Y", "X가 아니라 Y", "not just X, but Y", "No X. No Y. Just Z."
- 왜 AI 티: [출처 1 Negative parallelisms], [출처 12] 실측: 한국어 "A가 아니라 B" 가 AI/사람 9.2배로 가장 강한 신호, 2회 이상이면 확정에 가깝다. [출처 14 "No X. No Y. Just Z."].
- 시대: 2023~ 지속 / 2025~ 클로드에서 특히.
- 검사: auto. 보정 0 / 0 / 1.9.
- 나쁜 예 → 고친 예: "단순히 강해지는 것이 아니라 전투의 흐름을 바꿉니다" → "베기가 두 번 나갑니다".
- 예외: 정말 대조가 필요한 규칙 설명("보스는 즉사하지 않습니다")은 부정문이지 병렬이 아니다.

### E-04 계사 피하기 (S3) [eye]
- 무엇: is 대신 serves as, stands as, represents, boasts.
- 왜 AI 티: [출처 1 copula avoidance]. 사람 글은 is/has 를 그냥 쓴다 [출처 1 human signs].
- 시대: 2023~.
- 검사: eye(영어 문구만).
- 예외: 없음.

### E-05 의의 부풀리기 (S2) [eye]
- 무엇: "a testament to", "plays a pivotal role", "marks a new chapter". 한국어: "새 지평", "이정표".
- 왜 AI 티: [출처 1 significance] [출처 11 D-8].
- 시대: 2023~, 2026 모델은 줄었다.
- 검사: eye. 스토어 소개·패치 노트를 쓸 때 본다.

### E-06 줄표 (S2) [auto: E-06]
- 무엇: —, –.
- 왜 AI 티: 2026-07 Economist 조사에서 프로 작가보다 줄표를 많이 쓴 모델은 클로드뿐이었다 [출처 1]. Opus 5 → 5.5 에서 1,000 낱말당 15.2 → 0.8 로 줄었다 [출처 15]. 위키백과는 이제 "역사적 신호(2022~2026-09)" 로 분류 [출처 1].
- 시대: 2022~2026-09. 지금은 반대로 **줄표가 전혀 없고 쉼표·마침표만 있는 것**이 신호(E-07).
- 검사: auto. 기준선 0.
- 예외: 숫자 범위(3–5)는 하이픈으로.

### E-07 짧은 문장 연타와 한 줄 마무리 (S2) [eye]
- 무엇: 4개 이상 짧은 문장을 쌓고 한 줄로 끝맺음("No mercy. No retreat. Only the reaper."). 한국어: "끝이 없다. 피 냄새를 맡았다."
- 왜 AI 티: [출처 14 stacked staccato, one-liner close] [출처 19 "short punchy sentences and eyeball kicks"]. Opus 5.5 평균 문장 길이 12.14 → 10.03 낱말 [출처 15]. 줄표가 사라진 뒤 그 자리를 마침표가 채운다 [출처 1].
- 시대: 2026 클로드.
- 검사: eye. 로어·플레이버 문구를 쓸 때 본다. 한국어 명령조·단정조는 K-06, K-13 이 auto 로 잡는다.
- 예외: 보스 대사 한 줄.

### E-08 굵은 머리말 + 쌍점 목록 (S2) [auto: C-02]
- 무엇: "**대시:** 무적 상태가 됩니다" 꼴 목록.
- 왜 AI 티: 줄표를 금지하자 클로드 답변의 굵은 머리말 목록이 4.9% → 26.4% 로 늘었다, 1,000 낱말당 쌍점 37.8 → 61.3 [출처 16]. [출처 1 inline-header lists] [출처 11 J-1].
- 시대: 2025~, 2026 클로드에서 늘어남.
- 검사: 화면 문구는 C-02 auto. 문서는 eye.

### E-09 굽은 따옴표 (S3) [auto: E-09]
- 무엇: “ ” ‘ ’.
- 왜 AI 티: [출처 1 curly quotes] [출처 11 J-2].
- 시대: 2023~. 기준선 0.

### E-10 챗봇 응대 잔재 (S1) [auto: E-10]
- 무엇: "도움이 되었으면", "물론이죠", "Certainly!", "I hope this helps".
- 왜 AI 티: [출처 1] [출처 11 K-1].
- 시대: 옛 시대에 흔함, 지금도 S1.
- 검사: auto. 기준선 0.

### E-11 구조 예고와 요약 마무리 (S2) [eye]
- 무엇: "Here's what you need to know", 글 끝 요약 반복("tell 'em what you'll tell 'em").
- 왜 AI 티: [출처 14 announcing structure] [출처 24].
- 시대: 2025~ 클로드.
- 검사: eye(튜토리얼, 패치 노트).

### E-12 사물 주어 의인화 (S2) [eye]
- 무엇: 사물이 기억하고 품고 견딤("The blade remembers every kill", "피는 기억한다").
- 왜 AI 티: 2026-11 위키 토론에서 클로드 고유 항목으로 제안된 "Agentification of inanimate nouns", 선호 동사 hold/carry/remember [출처 2]. [출처 11 D-5].
- 시대: 2026 클로드.
- 검사: eye. 플레이버·로어를 쓸 때.
- 나쁜 예 → 고친 예: "피는 기억한다. 그리고 결코 잊지 않는다." → 쓰지 않거나 구체 사건으로("성기사는 첫 사냥에서 동생을 베었다").

### E-13 '영화 속 멋진 사람' 식 과정 묘사 (S3) [eye]
- 무엇: 짧은 공식 같은 문장으로 과정을 말하고 무엇을 안 하는지도 덧붙임("Nothing is saved unless you confirm.").
- 왜 AI 티: [출처 2 Cool guy in a movie]. 한국어 화면에서는 C-05 auto 가 비슷한 꼴을 잡는다.
- 시대: 2026 클로드.

### E-14 드러내기 쌍점·가짜 통찰 (S2) [auto: E-14]
- 무엇: "Here's the thing:", "The truth is", "핵심은", "이유는 간단하다".
- 왜 AI 티: [출처 14] [출처 8 R 계열] [출처 21 "the tell"].
- 시대: 2024~.
- 검사: auto. 기준선 0.
