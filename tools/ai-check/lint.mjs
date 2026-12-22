#!/usr/bin/env node
// AI 티 문구 검사기. docs/ai-check/rules/ 의 auto 규칙을 game/src/*.js 의 화면 문자열에 적용한다.
//
//   node tools/ai-check/lint.mjs                 # 결과: tools/ai-check/out/lint.md, lint.json
//   node tools/ai-check/lint.mjs --src game/src --out tools/ai-check/out --include-debug
//   node tools/ai-check/lint.mjs --text "검사할 문장"   # 문장 하나만 검사(새 문구를 넣기 전에)
//   node tools/ai-check/lint.mjs --calibrate        # 규칙별 적중률을 실제 게임 문구(docs/reference/ko-corpus.tsv),
//                                                   # 클로드가 일부러 쓴 대조군(docs/ai-check/blind-control.tsv), 우리 문구로 나눠 비교 → out/calibration.md
//
// 같은 입력이면 같은 결과가 나온다(정렬 고정, 난수·시간 없음).
// 예외는 tools/ai-check/allow.json 에 규칙 ID, 정규식, 이유를 적는다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SRC = path.resolve(ROOT, opt('--src', 'game/src'));
const OUT = path.resolve(ROOT, opt('--out', 'tools/ai-check/out'));
const ALLOW = path.resolve(ROOT, opt('--allow', 'tools/ai-check/allow.json'));
const INCLUDE_DEBUG = args.includes('--include-debug');
const ONE_TEXT = opt('--text', null);
const CALIBRATE = args.includes('--calibrate');
const DEBUG_FILES = new Set(['08_debug.js']);   // 디버그 패널: 플레이어 화면이 아니다

// ------------------------------------------------------------------ JS 문자열 추출기
// 주석·정규식 리터럴을 건너뛰고 '…' "…" `…` 를 모두 뽑는다. 템플릿의 ${…} 는 {} 로 바꾸고, 그 안의 문자열도 따로 뽑는다.
function extractStrings(src) {
  const out = [], n = src.length;
  const lineStarts = [0];
  for (let i = 0; i < n; i++) if (src[i] === '\n') lineStarts.push(i + 1);
  const lineOf = pos => { let lo = 0, hi = lineStarts.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (lineStarts[m] <= pos) lo = m; else hi = m - 1; } return lo + 1; };
  const REGEX_PREV = new Set(['(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^', '']);
  const unesc = (c) => ({ n: '\n', t: '\t', r: '', '0': '' }[c] ?? c);
  function readQuoted(i, q) {          // i 는 여는 따옴표 위치. [끝 다음 위치, 내용]
    let j = i + 1, s = '';
    while (j < n && src[j] !== q) { if (src[j] === '\\') { s += unesc(src[j + 1]); j += 2; continue; } if (src[j] === '\n') break; s += src[j++]; }
    return [j + 1, s];
  }
  let lastExprs = [];                  // 마지막으로 읽은 템플릿의 \${…} 식(블라인드 세트가 자리표시자 종류를 알 때 쓴다)
  function readTemplate(i) {
    let j = i + 1, s = '';
    const exprs = [];
    while (j < n) {
      const c = src[j];
      if (c === '\\') { s += unesc(src[j + 1]); j += 2; continue; }
      if (c === '`') { lastExprs = exprs; return [j + 1, s]; }
      if (c === '$' && src[j + 1] === '{') { s += '{}'; const e = scanCode(j + 2, true); exprs.push(src.slice(j + 2, e - 1).replace(/\s+/g, ' ').trim()); j = e; continue; }
      s += c; j++;
    }
    lastExprs = exprs;
    return [j, s];
  }
  function push(start, end, text, kind) { out.push({ start, end, line: lineOf(start), text, kind, exprs: kind === 'tpl' ? lastExprs : [] }); }
  // 코드 구간을 훑는다. inExpr 이면 짝이 맞는 } 에서 멈추고 그 다음 위치를 돌려준다.
  function scanCode(i, inExpr) {
    let depth = 0, prev = '', prevWord = '';
    while (i < n) {
      const c = src[i];
      if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; continue; }
      if (c === '"' || c === "'") { const [e, s] = readQuoted(i, c); push(i, e, s, 'str'); i = e; prev = 'a'; continue; }
      if (c === '`') { const [e, s] = readTemplate(i); push(i, e, s, 'tpl'); i = e; prev = 'a'; continue; }
      if (c === '/' && (REGEX_PREV.has(prev) || /^(return|typeof|case|in|of|delete|void|throw|new)$/.test(prevWord))) {
        let j = i + 1, cls = false;
        while (j < n && src[j] !== '\n') { const d = src[j]; if (d === '\\') { j += 2; continue; } if (d === '[') cls = true; else if (d === ']') cls = false; else if (d === '/' && !cls) break; j++; }
        j++; while (j < n && /[a-z]/i.test(src[j])) j++;
        i = j; prev = 'a'; continue;
      }
      if (inExpr) { if (c === '{') depth++; else if (c === '}') { if (depth === 0) return i + 1; depth--; } }
      if (/\s/.test(c)) { i++; continue; }
      if (/[A-Za-z_$]/.test(c)) { let j = i; while (j < n && /[\w$]/.test(src[j])) j++; prevWord = src.slice(i, j); prev = 'a'; i = j; continue; }
      if (/[0-9]/.test(c)) { while (i < n && /[\w.]/.test(src[i])) i++; prev = 'a'; prevWord = ''; continue; }
      prev = c; prevWord = ''; i++;
    }
    return i;
  }
  scanCode(0, false);
  out.sort((a, b) => a.start - b.start);
  return out;
}

// ------------------------------------------------------------------ 화면 문자열 고르기
const HANGUL = /[가-힣]/;
const DISPLAY_CALLS = /\b(fillText|strokeText|pill|uiButton|titlePlate|panel|hintRow|koWord|vMenu|wrapText|measureText|banner|addNum|floatText|toast)\s*\([^()]*$/;
const DISPLAY_KEYS = /\b(label|name|sub|title|badge|txt|tag|desc|evoName|evoDesc|word|text|msg|hint|totLab|lab|info|note|line)\s*:\s*$/;
const NOT_TEXT = /^(Key[A-Z]|Digit\d|Arrow|Numpad|Mouse\d|Escape|Enter|Space|Backquote|Shift|Control)|^#[0-9a-f]{3,8}$|rgba?\(|hsla?\(|\bpx\b|serif|sans|Malgun|Noto|Cinzel|^w_|^ic_|^sk_|^[a-z][a-zA-Z0-9_]*$/;
function isDisplay(s, pre) {
  if (/console\.(log|warn|error)\s*\(/.test(pre)) return false;
  if (HANGUL.test(s.text)) return true;
  const t = s.text.replace(/\{\}/g, '').trim();
  if (!/[A-Za-z]{2,}/.test(t)) return false;
  if (NOT_TEXT.test(t)) return false;
  return DISPLAY_CALLS.test(pre) || DISPLAY_KEYS.test(pre);
}

// ------------------------------------------------------------------ 규칙
// sev: S1 = 보이면 바로 AI 의심, S2 = 쌓이면 티, S3 = 다듬기. 점수 S1=5, S2=2, S3=1.
// find(text) 는 걸린 부분 문자열 배열을 돌려준다(없으면 빈 배열).
const re = (r) => (t) => { const m = []; const g = new RegExp(r.source, r.flags.includes('g') ? r.flags : r.flags + 'g'); let x; while ((x = g.exec(t))) { m.push(x[0]); if (x[0] === '') g.lastIndex++; } return m; };
// 원래 명사인 낱말(동사를 명사형으로 바꾼 게 아님): 라벨로 흔히 쓴다
const NOUN_END = /(타임|게임|흔들림|이름|처음|다음|마음|얼음|걸음|울림|떨림|느낌|도움|무늬|그림|기쁨|슬픔|아픔|죽음|싸움|웃음|울음|꿈|잠|춤)$/;
const KO_PARTICLE_END = /(은|는|이|가|을|를|에|에서|에게|께|로|으로|와|과|의|도|만|까지|부터|보다|처럼|마다|고|며|면|서|지만|는데|다|요|함|음|됨|짐|임|기|게|도록|면서|려고|하고|하면|되면|던|ㄴ|ㄹ|한|된|할|될|는|을|인|든|라|야|씩|째|번|회|개|명|장|초|배)$/;

const STRING_RULES = [
  // ---- K: 한국어 문구
  { id: 'K-01', sev: 'S1', name: '번역투 조사 (~에 대해/~을 통해/~에 있어/~에 의해)', find: re(/에\s?대(해|한|하여)|[을를]\s?통(해|하여|한)|에\s?있어(서)?|에\s?의(해|한)|[와과]\s?관련(된|하여|해서|해)/) },
  { id: 'K-02', sev: 'S2', name: '"가지고 있다" 직역', find: re(/가지고\s?있|갖고\s?있|[을를]\s?갖(는|습|고)/) },
  { id: 'K-03', sev: 'S1', name: '이중 피동 (되어지다/보여지다)', find: re(/되어지|되어진|보여지|보여진|씌여지|쓰여지/) },
  { id: 'K-04', sev: 'S3', name: '"~할 수 있다" 가능 표현', find: re(/[가-힣]\s?수\s?있(다|습니다|음|어요|는|게)/) },
  { id: 'K-06', sev: 'S2', name: '한다체 설명문 (UI 안내에 ~한다/~된다)', find: (t) => { const s = t.replace(/\{\}/g, '').trim(); return /([가-힣](한|된|는|운|른|간|온|진|낸|든|친|린|킨|긴|인|ㄴ)다|없다|있다|않다|하다|부족하다|이다|였다|었다|았다)[.!]?$/.test(s) && !/(바다|하라|마라)$/.test(s) ? [s.slice(-6)] : []; } },
  { id: 'K-07', sev: 'S2', name: '셋씩 나열 (A·B·C / A, B, C)', find: (t) => { const s = t.replace(/\{\}/g, 'X'); const m = []; for (const part of s.split(/\s{2,}·\s{2,}|\s·\s/)) { const items = part.split(/·|,\s|\//).map(x => x.trim()).filter(Boolean); if (items.length === 3 && items.every(x => x.length <= 14) && !/^\d/.test(items[0])) m.push(items.join('·')); } return m; } },
  { id: 'K-08', sev: 'S3', name: '조사 없는 명사 나열 (전보식)', find: (t) => { const toks = t.replace(/\{\}/g, '').split(/[\s·,()]+/).filter(Boolean); let run = 0, best = 0, cur = [], hit = []; for (const w of toks) { if (/^[가-힣]+$/.test(w) && !KO_PARTICLE_END.test(w) && w.length >= 2) { run++; cur.push(w); if (run > best) { best = run; hit = cur.slice(); } } else { run = 0; cur = []; } } return best >= 4 ? [hit.join(' ')] : []; } },
  { id: 'K-09', sev: 'S2', name: '명사형 종결 남발 (~함/~음/~짐/~됨)', find: (t) => { const m = []; for (const part of t.replace(/\{\}/g, '').split(/\s·\s|·\s|\s·/)) { const p = part.trim().replace(/\s*\([^()]*\)$/, '').replace(/[).]+$/, ''); if (!/[가-힣](함|음|짐|됨|었음|았음|였음|없음|있음|않음|줌|옴|림|킴|김|냄|춤|임)$/.test(p) || !/\s/.test(p)) continue; if (NOUN_END.test(p)) continue; if (/없음$/.test(p) && [...p].length <= 8) continue; m.push(p.slice(-8)); } return m; } },
  { id: 'K-10', sev: 'S3', name: '영어 음차·약어 섞기 (크리/데미지/콤보/리롤/쿨/SP/DPS)', find: re(/크리(?!스)|데미지|대미지|콤보|리롤|(?<![가-힣])쿨(?!타임)|버프|디버프|스킬|어택|(?<![가-힣])딜(?![가-힣])|\bSP\b|\bDPS\b|\bEXP\b|\bXP\b/) },
  { id: 'K-12', sev: 'S1', name: '한국어 UI에 영어 연출 문구', find: (t) => { const s = t.replace(/\{\}/g, ' '); const words = s.match(/[A-Za-z][A-Za-z']+/g) || []; return words.filter(w => !/^(Lv|HP|Enter|Esc|Space|Shift|Tab|WASD|vs)$/.test(w) && !/^[A-Z]$/.test(w)); } },
  { id: 'K-13', sev: 'S2', name: '비장한 명령형 (~하라/~마라/~어라)', find: re(/([가-힣](하라|어라|아라|거라|워라|켜라|져라)|[가-힣]\s?마라)[.!]?(?=$|\s)/) },
  { id: 'K-15', sev: 'S3', name: '과장 어휘 (진정한/궁극의/압도적/완벽한)', find: re(/진정한|궁극(의|적)|압도적|전설적|무한한|완벽한|절대적|획기적|경이로운|놀라운|극대화|혁신/) },
  { id: 'K-16', sev: 'S2', name: '결산·요약 상투 (결론적으로/요컨대/이처럼/이를 통해)', find: re(/결론적으로|요컨대|요약하면|다시 말해|이처럼|이를 통해|이러한|해당\s/) },
  { id: 'K-17', sev: 'S3', name: '느낌표 남발', find: re(/!+/) },
  { id: 'K-18', sev: 'S3', name: '괄호 보충 설명', find: (t) => (t.match(/\([^()]*[가-힣][^()]*\)/g) || []) },
  { id: 'K-19', sev: 'S2', name: '연결어미 뒤 쉼표 (~고, ~며, ~지만,)', find: re(/[가-힣](고|며|지만|면서|아서|어서|는데|으면|면|자|니),\s/) },
  { id: 'K-21', sev: 'S3', name: '키 이름 뒤 조사 띄어 씀 ("R 을", "A/D 로")', find: re(/(?<![A-Za-z])[A-Z][A-Za-z/]{0,5}\s(을|를|로|으로|이|가|은|는|와|과|만|에)(?=\s|$)/) },
  { id: 'K-22', sev: 'S2', name: '읽다가 걸리는 낱말 (클로드식 은유 동사·형용사)', find: (t) => LEXICON.flatMap(([rx, ex]) => { const m = t.match(rx); return m && !(ex && ex.test(t)) ? [m[0]] : []; }) },
  // ---- E: 언어 무관 일반 습관
  { id: 'E-02', sev: 'S2', name: 'AI 어휘 (delve, tapestry, showcase, quietly …)', find: re(/\b(delve|tapestry|testament|showcas\w*|underscor\w*|pivotal|intricate|vibrant|seamless|robust|elevate|unleash|embark|realm|foster\w*|leverage|multifaceted|quietly|genuinely|load-bearing)\b/i) },
  { id: 'E-03', sev: 'S1', name: '부정 병렬 (X가 아니라 Y / 단순한 X를 넘어 / not just)', find: re(/[가-힣]+(이|가)\s아니라\s|것이\s아니라|단순(한|히)\s[가-힣]+(이|가|을|를)?\s?(아니라|넘어)|뿐만\s아니라|not (just|only|merely)\b|isn't (just|about)/i) },
  { id: 'E-10', sev: 'S1', name: '챗봇 응대 잔재 (도움이 되었으면/물론이죠/Certainly)', find: re(/도움이\s?되었으면|좋은\s?질문|물론이죠|궁금한\s?점|말씀해\s?주세요|Certainly!|I hope this helps|Let me know|Great question/i) },
  { id: 'E-06', sev: 'S2', name: '줄표 (— / –)', find: re(/[—–]/) },
  { id: 'E-09', sev: 'S3', name: '굽은 따옴표 (“ ” ‘ ’)', find: re(/[“”‘’]/) },
  { id: 'E-14', sev: 'S2', name: '드러내기 콜론·가짜 통찰 (핵심은 ~다/중요한 건/Here\'s the thing)', find: re(/핵심은|중요한\s?(건|것은)|이유는\s?간단|여기서\s?중요한|Here's the (thing|catch)|The truth is|the tell/i) },
  // ---- C: 클로드 고유
  { id: 'C-01', sev: 'S2', name: '띄운 가운뎃점으로 이은 메타 문자열 ("A · B · C")', find: (t) => (t.match(/\s·\s|\s{2,}·|·\s{2,}/g) || []).map(() => '·') },
  { id: 'C-02', sev: 'S2', name: '쌍점 라벨 뒤 설명문 ("라벨: 문장")', find: (t) => { const m = t.match(/^([^:：(]{1,14})[:：]\s?(.+)$/); if (!m || /\d:\d/.test(t)) return []; const body = m[2].replace(/\{\}/g, '').trim(); return /\s/.test(body) && /[가-힣](함|음|짐|됨|않음|다|요|니다|며|고)$/.test(body) ? [m[1] + ':'] : []; } },
  { id: 'C-23', sev: 'S1', name: '템플릿 장식 문자 (앞뒤에 붙은 →, ALL-CAPS 라벨, 01/02/03)', find: (t) => { const m = []; const s = t.trim(); if (/^[→›»]|[→›»]$/.test(s) || /→\s*[가-힣]{2,}/.test(s)) m.push('→'); const caps = (t.match(/\b[A-Z]{4,}\b/g) || []).filter(w => !KEY_NAMES.test(w)); if (caps.length) m.push(...caps); if (/(^|\s)0[1-9](\s|\.|$)/.test(t)) m.push('0N'); return m; } },
  { id: 'C-05', sev: 'S3', name: '무엇을 안 하는지 밝히는 설명 ("~하지 않음", "~받지 않음")', find: (t) => { const m = []; for (const part of t.replace(/\{\}/g, '').split(/\s·\s|·\s|\s·/)) { const p = part.trim().replace(/[.)]+$/, ''); if (p.split(/\s+/).length >= 3 && /(지\s?않(음|습니다|는다|아요)|지\s?못(함|합니다)|수\s?없(음|습니다|다)|되지\s?않|받지\s?않|나오지\s?않|맞지\s?않)$/.test(p)) m.push(p.slice(-10)); } return m; } },
  { id: 'C-32', sev: 'S2', name: '값 사이 화살표 ("현재 A → B", "Lv1 → Lv2")', find: (t) => /[가-힣]/.test(t) && /\S\s*→\s*\S/.test(t) && !/^[→›»]|[→›»]$/.test(t.trim()) ? ['→'] : [] },
  { id: 'C-06', sev: 'S2', name: '클로드 말버릇 낱말 (제대로/깔끔하게/온전히/조용히/솔직히)', find: re(/제대로|깔끔하게|말끔히|온전히|조용히|솔직히|진짜로|정말로|실제로는|오롯이|그대로\s?두/) },
  // ---- U: 화면 문자열의 시각 장식
  { id: 'U-10', sev: 'S1', name: '이모지·장식 기호', find: re(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2705}\u{274C}\u{2728}]/u) },
  // ---- G: 수치·명명
  { id: 'G-07', sev: 'S1', name: '계산식·계산값을 그대로 노출 (√, 긴 소수)', find: re(/√|\d+\.\d{2,}/) },
  { id: 'G-08', sev: 'S2', name: '체감 안 되는 미세 수치 (+1%, +0.3%)', find: re(/[+-]\s?(0?\.\d+|1)%(?!\d)/) },
  { id: 'G-04', sev: 'S2', name: '생성형 이름 어휘 (피·핏빛·진홍·그림자·망령·심연·공허·서약 / Crimson·Void·Echo)', scope: 'name', find: (t) => { const m = []; const k = t.match(/피의|핏빛|(?<![가-힣])혈(?!정)|진홍|그림자|망령|심연|공허|어둠의|영원의|잿빛|서약|맹약|메아리|잔불|칠흑|암흑/); if (k) m.push(k[0]); const e = t.match(/\b(Crimson|Void|Echo|Ember|Shadow|Abyss|Eclipse|Nova|Reaper|Soul|Blood|Requiem|Oath)\b/i); if (e) m.push(e[0]); return m; } },
];

const KEY_NAMES = /^(WASD|ESC|ENTER|SPACE|SHIFT|CTRL|TAB|HOME|PGUP|PGDN)$/;

// K-22 낱말 목록: [정규식, 문자 그대로 쓴 경우를 빼는 정규식]. 출처: im-not-ai lexicon.json (MIT, epoko77-ai) 에서 게임 문구에 걸릴 만한 것만 골라 줄이고,
// 이 저장소의 클로드 문구(git log)에서 본 것을 더했다. 자세한 근거는 docs/ai-check/rules/K-ko-text.md K-22.
const LEXICON = [
  [/(?<![가-힣])결(을|이|의)\s?(더|살|바꾸|다르)/, null], [/의\s결(?![가-힣])/, null],
  [/(?<![가-힣])겹(을|이|으로|겹)/, null], [/짚(어|고|는|었|을|다)/, null], [/벼리(다|고|는)|벼려/, /칼|검|날/],
  [/(?<![가-힣])얹(어|고|는|은|을|다)/, null], [/쥐(어|고|는|었|다)\s/, /(칼|검|무기|손|자루)/], [/붙들(어|고|다)/, null],
  [/버티(는|고)\s(논리|주장|구조)/, null], [/가닿|닿(는|아|았|을)\s(곳|지점|말|마음)/, null], [/선명(하게|한|히)/, null], [/또렷(하게|한|이)/, null],
  [/비로소/, null], [/까닭/, null], [/대목/, null], [/손보(다|고|는|기|아)/, null], [/먹히(다|는|고|지)/, /(먹히는\s적|잡아먹)/], [/녹여\s?(내|넣)/, null],
  [/걷어\s?(내|낸)/, null], [/맞물(려|리|린)/, null], [/들여다(보|봐)/, null], [/숨결|여백|울림/, null], [/(?<![가-힣])무게(를|가)\s?(더|싣|얹)/, null],
  [/서늘(하|한)/, null], [/렌즈|(?<![가-힣])레이어|궤적|나침반|태피스트리|여정/, null], [/(두|세)\s?(축|갈래|기둥)/, null], [/정곡|핵심을\s찔/, null],
  [/단단(한|히)\s(답|해답|구조|기반)/, null], [/매끄럽(게|다)|매끄러운/, null], [/촘촘(한|히)|탄탄(한|히)/, null], [/한\s?끗/, null],
];

// ------------------------------------------------------------------ 말뭉치 단위 규칙(파일·전체를 보고 판단)
const TERM_GROUPS = [
  ['치명타', '크리'], ['피해', '데미지', '대미지'], ['연타', '콤보'], ['체력', 'HP', '생명력'], ['경험치', 'EXP', 'XP'],
  ['다시 뽑기', '리롤', '새로고침'], ['엘리트', '정예', '브루트'], ['필살기', '궁극기', '스페셜', 'SP'], ['쿨타임', '쿨다운', '재사용 대기'],
  ['레벨 업', '레벨업'], ['혈정', '블러드'], ['해금', '잠금 해제'], ['포기', '항복'], ['출격', '시작하기', '게임 시작'],
];
function styleOf(t) {
  const s = t.replace(/\{\}/g, '').trim().replace(/[.!?)\]]+$/, '');
  if (!/[가-힣]/.test(s) || !/\s/.test(s)) return null;           // 라벨(한 낱말)은 문체가 없다
  if (/(니다|니까|십시오)$/.test(s)) return '합쇼체';
  if (/(요|세요|죠)$/.test(s)) return '해요체';
  if (/([가-힣](한|된|는|ㄴ|운|른|간|온|진|낸|친|린|킨|긴)다|없다|있다|않다|이다|였다|었다|았다|하라|마라|어라|아라)$/.test(s)) return '한다체';
  if (/[가-힣](함|음|짐|됨|없음|있음|않음|줌|옴|림|킴|냄|임)$/.test(s)) return '명사형 종결';
  return null;
}

// ------------------------------------------------------------------ 코드 신호(문자열이 아니라 코드에서 세는 것)
// 판정이 아니라 신호다. 숫자를 기준선과 비교한다.
const CODE_RULES = [
  { id: 'A-01', sev: 'S1', name: '오실레이터 합성음 (createOscillator / sTone 호출)', count: (src) => (src.match(/createOscillator\s*\(/g) || []).length + (src.match(/\bsTone\s*\(/g) || []).length - (src.match(/function\s+sTone\s*\(/g) || []).length },
  { id: 'A-06', sev: 'S1', name: '배경음악 없음 (music 재생 코드·파일)', project: () => { const d = path.join(SRC, '..', 'assets', 'music'); const has = fs.existsSync(d) && fs.readdirSync(d).some(f => /\.(ogg|mp3|m4a|opus|wav)$/i.test(f)); return has ? 0 : 1; } },
  { id: 'C-20', sev: 'S2', name: '생성물에 흔한 기본 글꼴 (Inter/Playfair/Cinzel/Space Grotesk/Roboto)', count: (src) => (src.match(/\b(Inter|Playfair|Cinzel|Space Grotesk|Roboto|Poppins|Montserrat)\b/g) || []).length },
  { id: 'U-01', sev: 'S1', name: '보라·남색 액센트 색 (색상 250~290°)', count: (src) => colors(src).filter(([h, s, l]) => h >= 250 && h <= 290 && s > 0.35 && l > 0.25 && l < 0.85).length },
  { id: 'U-04', sev: 'S2', name: '장식 그라데이션 (createLinearGradient/RadialGradient)', count: (src) => (src.match(/create(Linear|Radial)Gradient\s*\(/g) || []).length },
  { id: 'U-05', sev: 'S2', name: '글로우·소프트 그림자 (shadowBlur > 0)', count: (src) => (src.match(/shadowBlur\s*=\s*(?!0\b)[\w.]+/g) || []).length },
  { id: 'C-22', sev: 'S2', name: '둥근 모서리 일괄 (roundRect)', count: (src) => (src.match(/roundRect\s*\(|\brrect\s*\(/g) || []).length },
  { id: 'C-27', sev: 'S2', name: '맥박처럼 깜빡이는 배지·글자 (Math.sin(time*k) 크기/투명도)', count: (src) => (src.match(/Math\.sin\(\s*(time|titleT|t|now)\s*\*\s*\d+(\.\d+)?\s*\)/g) || []).length },
  { id: 'C-23', sev: 'S1', name: '틴트 검정·고정폭 글꼴 라벨 (#0b0b0b, #111, monospace)', count: (src) => (src.match(/#0b0b0b|#111(?![0-9a-f])|#111111|monospace/gi) || []).length },
  { id: 'P-02', sev: 'S1', name: '픽셀아트 스무딩·비정수 배율 (imageSmoothingEnabled = true / zoom 소수)', count: (src) => (src.match(/imageSmoothingEnabled\s*=\s*true/g) || []).length + (src.match(/zoom\s*:\s*\d*\.\d*[1-9]/g) || []).length },
  { id: 'P-02b', sev: 'S1', name: '빌드에서 픽셀아트를 부드러운 보간으로 축소 (build.py 의 LANCZOS/BICUBIC/BILINEAR)', project: () => { const f = path.join(SRC, '..', 'build.py'); return fs.existsSync(f) ? (fs.readFileSync(f, 'utf8').match(/Image\.(LANCZOS|BICUBIC|BILINEAR|ANTIALIAS)/g) || []).length : 0; }, projectWhere: 'game/build.py' },
  { id: 'P-08', sev: 'S2', name: '반투명 페이드 파티클·빛 원 (globalAlpha 대입)', count: (src) => (src.match(/globalAlpha\s*(\*=|=)/g) || []).length },
  { id: 'P-09', sev: 'S3', name: '스프라이트 크기 트윈·회전 (ctx.scale/rotate)', count: (src) => (src.match(/ctx\.(scale|rotate)\s*\(/g) || []).length },
  { id: 'G-02', sev: 'S3', name: '등차 수열 수치표 (예: [30, 40, 50, 60, 70])', list: (src) => { const m = []; const rx = /\[\s*(-?\d+(?:\.\d+)?(?:\s*,\s*-?\d+(?:\.\d+)?){3,})\s*\]/g; let x; while ((x = rx.exec(src))) { const v = x[1].split(',').map(Number); const d = v.slice(1).map((a, i) => +(a - v[i]).toFixed(6)); if (v.length >= 5 && d[0] !== 0 && Math.abs(d[0]) <= 50 && !(v[0] === 0 && d[0] === 1) && d.every(q => q === d[0])) m.push([x.index, x[0]]); } return m; } },
];
function colors(src) {
  const out = [];
  for (const m of src.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)) { let h = m[1]; if (h.length === 3) h = h.split('').map(c => c + c).join(''); out.push(hsl(parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16))); }
  for (const m of src.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)) out.push(hsl(+m[1], +m[2], +m[3]));
  return out;
}
function hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return [0, 0, l]; const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, s, l]; }

// ------------------------------------------------------------------ 실행
const SEV_W = { S1: 5, S2: 2, S3: 1 };
const allow = fs.existsSync(ALLOW) ? JSON.parse(fs.readFileSync(ALLOW, 'utf8')).allow || [] : [];
const allowed = (rule, text, file) => allow.find(a => a.rule === rule && (!a.file || a.file === file) && new RegExp(a.pattern).test(text));

function lintStrings(items) {
  const hits = [];   // {rule, sev, name, file, line, text, match}
  const supp = [];
  for (const s of items) {
    for (const r of STRING_RULES) {
      if (r.scope === 'name' && !s.isName) continue;
      const ko = HANGUL.test(s.text);
      if (!ko && /^(K|C)-/.test(r.id) && r.id !== 'K-12' && r.id !== 'C-23') continue;   // 한국어 규칙은 영어 문장에 적용하지 않는다
      if (s.file.endsWith('.html') && (r.id === 'K-12' || r.id === 'C-23')) continue;      // 페이지 메타 설명은 화면 문구가 아니다(영어 검색용)
      const m = r.find(s.text);
      if (!m.length) continue;
      const h = { rule: r.id, sev: r.sev, name: r.name, file: s.file, line: s.line, text: s.text, match: [...new Set(m)].join(' | '), n: m.length };
      const a = allowed(r.id, s.text, s.file);
      if (a) supp.push({ ...h, reason: a.reason }); else hits.push(h);
    }
  }
  // K-05 문체 혼용: 파일(대략 화면 묶음)마다 문장형 문자열의 문체를 세고, 다수가 아닌 문체를 위반으로 센다
  const byFile = {};
  for (const s of items) { const st = styleOf(s.text); if (!st) continue; (byFile[s.file] ||= {})[st] ||= []; byFile[s.file][st].push(s); }
  const styleTable = [];
  for (const f of Object.keys(byFile).sort()) {
    const g = byFile[f], kinds = Object.keys(g).sort((a, b) => g[b].length - g[a].length || a.localeCompare(b));
    styleTable.push([f, kinds.map(k => `${k} ${g[k].length}`).join(', ')]);
    if (kinds.length < 2) continue;
    for (const k of kinds.slice(1)) for (const s of g[k]) {
      const h = { rule: 'K-05', sev: 'S1', name: '한 화면 안에서 문체 섞기', file: s.file, line: s.line, text: s.text, match: `${k} (이 파일 다수: ${kinds[0]})`, n: 1 };
      const a = allowed('K-05', s.text, s.file); if (a) supp.push({ ...h, reason: a.reason }); else hits.push(h);
    }
  }
  // K-11 용어 흔들림: 같은 뜻의 낱말이 둘 이상 쓰이면, 덜 쓰인 쪽을 위반으로 센다
  const termTable = [];
  for (const grp of TERM_GROUPS) {
    const cnt = grp.map(w => { const rx = new RegExp(w === 'HP' || w === 'SP' || w === 'XP' || w === 'EXP' ? `\\b${w}\\b` : w.replace(/ /g, '\\s'), 'g'); return items.filter(s => rx.test(s.text)).map(s => ({ s, w })); });
    const used = cnt.map((c, i) => [grp[i], c.length]).filter(x => x[1] > 0);
    // '레벨 업' 과 '레벨업' 처럼 한쪽이 다른 쪽을 포함하지 않게 따로 센다
    if (used.length < 2) continue;
    used.sort((a, b) => b[1] - a[1]);
    termTable.push([grp.join(' / '), used.map(u => `${u[0]} ${u[1]}`).join(', ')]);
    const major = used[0][0];
    for (let i = 0; i < grp.length; i++) if (grp[i] !== major) for (const { s } of cnt[i]) {
      if (major.includes(grp[i]) && new RegExp(major.replace(/ /g, '\\s')).test(s.text)) continue;   // '필살기' 안의 '필살' 같은 겹침
      const spaceOnly = grp[i].replace(/ /g, '') === major.replace(/ /g, '');
      const h = spaceOnly
        ? { rule: 'K-11b', sev: 'S3', name: '같은 용어의 띄어쓰기 흔들림', file: s.file, line: s.line, text: s.text, match: `${grp[i]} (주로 쓰는 말: ${major})`, n: 1 }
        : { rule: 'K-11', sev: 'S1', name: '같은 개념을 다른 이름으로 (용어 흔들림)', file: s.file, line: s.line, text: s.text, match: `${grp[i]} (주로 쓰는 말: ${major})`, n: 1 };
      const a = allowed(h.rule, s.text, s.file); if (a) supp.push({ ...h, reason: a.reason }); else hits.push(h);
    }
  }
  // K-20 마침표 일관성: 문장형 문자열 중 마침표로 끝나는 것과 아닌 것이 섞이면 적은 쪽을 센다
  const sent = items.filter(s => styleOf(s.text));
  const dot = sent.filter(s => /\.$/.test(s.text.trim())), nodot = sent.filter(s => !/\.$/.test(s.text.trim()));
  if (dot.length && nodot.length) for (const s of (dot.length <= nodot.length ? dot : nodot)) {
    const h = { rule: 'K-20', sev: 'S3', name: '문장 끝 마침표 섞기', file: s.file, line: s.line, text: s.text, match: dot.length <= nodot.length ? '마침표 있음(소수)' : '마침표 없음(소수)', n: 1 };
    const a = allowed('K-20', s.text, s.file); if (a) supp.push({ ...h, reason: a.reason }); else hits.push(h);   // allow.json applies here too, like the other rules
  }
  return { hits, supp, styleTable, termTable };
}

function metrics(items) {
  const desc = items.filter(s => s.isDesc && HANGUL.test(s.text)).map(s => s.text.replace(/\{\}/g, '0'));
  const lens = desc.map(t => [...t].length);
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  const sd = a => { const m = mean(a); return a.length ? Math.sqrt(mean(a.map(x => (x - m) ** 2))) : 0; };
  const all = items.map(s => s.text);
  const ko = all.filter(t => HANGUL.test(t));
  return {
    '화면 문자열 수': items.length,
    '한국어 문자열 수': ko.length,
    '설명문(desc/sub 등) 수': desc.length,
    '설명문 평균 길이(글자)': +mean(lens).toFixed(1),
    '설명문 길이 표준편차': +sd(lens).toFixed(1),
    '설명문 중 괄호 포함 비율': desc.length ? +(desc.filter(t => /\(/.test(t)).length / desc.length).toFixed(2) : 0,
    '띄운 가운뎃점(" · ") 총수': all.reduce((a, t) => a + (t.match(/\s·\s|\s{2,}·|·\s{2,}/g) || []).length, 0),
    '붙인 가운뎃점("A·B") 총수': all.reduce((a, t) => a + (t.match(/\S·\S/g) || []).length, 0),
    '쌍점(:) 포함 문자열 수': all.filter(t => /[가-힣A-Za-z]\s?:\s/.test(t)).length,
    '느낌표 포함 문자열 수': all.filter(t => /!/.test(t)).length,
  };
}

function collect() {
  if (ONE_TEXT != null) return { items: [{ file: '(text)', line: 1, text: ONE_TEXT, isName: true, isDesc: true }], srcs: {} };
  const files = fs.readdirSync(SRC).filter(f => f.endsWith('.js')).sort();
  const items = [], srcs = {};
  for (const f of files) {
    const src = fs.readFileSync(path.join(SRC, f), 'utf8'); srcs[f] = src;
    if (!INCLUDE_DEBUG && DEBUG_FILES.has(f)) continue;
    for (const s of extractStrings(src)) {
      const ls = src.lastIndexOf('\n', s.start - 1) + 1;
      const pre = src.slice(Math.max(ls, s.start - 160), s.start);
      if (!isDisplay(s, pre)) continue;
      const key = (pre.match(/\b(\w+)\s*:\s*$/) || [])[1] || '';
      items.push({ file: f, line: s.line, text: s.text, key, exprs: s.exprs || [], isName: key === 'name' || key === 'evoName', isDesc: /^(desc|sub|evoDesc|info|note|hint|lab|totLab)$/.test(key) });
    }
  }
  // index.html 의 제목과 메타 설명도 사람이 읽는 글이다
  const idx = path.join(SRC, '..', 'index.html');
  if (ONE_TEXT == null && fs.existsSync(idx)) {
    const h = fs.readFileSync(idx, 'utf8'); srcs['../index.html'] = h;
    const lineOf = i => h.slice(0, i).split('\n').length;
    for (const m of h.matchAll(/<title>([^<]*)<\/title>|content="([^"]*\s[^"]{20,})"/g)) items.push({ file: '../index.html', line: lineOf(m.index), text: m[1] || m[2], key: m[1] ? 'title' : 'meta', isName: !!m[1], isDesc: !m[1] });
  }
  return { items, srcs };
}

function lintCode(srcs) {
  const rows = [];
  for (const r of CODE_RULES) {
    if (r.project) { const c = r.project(); rows.push({ ...r, total: c, where: c ? [[r.projectWhere || '(프로젝트)', 0, r.projectWhere ? `${c}회` : 'game/assets/music/ 에 음악 파일 없음']] : [] }); continue; }
    let total = 0; const where = [];
    for (const f of Object.keys(srcs).sort()) {
      if (f.endsWith('.html') && r.id !== 'C-20') continue;
      const src = srcs[f];
      if (r.list) { for (const [pos, txt] of r.list(src)) { total++; where.push([f, src.slice(0, pos).split('\n').length, txt]); } continue; }
      const c = r.count(src); if (c > 0) { total += c; where.push([f, 0, `${c}회`]); }
    }
    const a = allow.filter(x => x.rule === r.id && x.code);
    rows.push({ ...r, total, where, note: a.map(x => x.reason).join(' / ') });
  }
  return rows;
}

function readTsv(file, col, catCol) {
  if (!fs.existsSync(file)) return null;
  const lines = fs.readFileSync(file, 'utf8').split('\n').slice(1).filter(l => l.trim());
  return lines.map((l, i) => { const c = l.split('\t'); const cat = c[catCol] || ''; return { file: path.basename(file), line: i + 2, text: (c[col] || '').trim(), key: cat, isName: /아이템명|이름|name/.test(cat), isDesc: /설명|툴팁|desc/.test(cat), game: c[0] }; }).filter(x => x.text);
}
function calibrate() {
  const ours = collect().items.filter(s => HANGUL.test(s.text) && !s.file.endsWith('.html'));
  const ref = readTsv(path.join(ROOT, 'docs/reference/ko-corpus.tsv'), 2, 1);
  const ctl = readTsv(path.join(ROOT, 'docs/ai-check/blind-control.tsv'), 1, 0);
  const groups = [['우리 게임', ours], ['실제 게임(ko-corpus)', ref], ['대조군(클로드가 일부러 쓴 것)', ctl]].filter(g => g[1]);
  const rate = (list, r) => { const n = list.filter(s => !(r.scope === 'name' && !s.isName)).length; const k = list.filter(s => !(r.scope === 'name' && !s.isName) && r.find(s.text).length).length; return { n, k, pct: n ? 100 * k / n : 0 }; };
  let md = `# 규칙 보정표 (calibration)\n\n도구: \`node tools/ai-check/lint.mjs --calibrate\`\n\n`;
  md += `같은 규칙을 세 묶음에 돌려, 문자열 100개당 몇 개가 걸리는지 본다. 실제 게임에서도 자주 걸리면 이 장르에서는 AI 티가 아니라 관례다(규칙의 '예외'에 적는다). `;
  md += `대조군에서 많이 걸리고 실제 게임에서 거의 안 걸리면 쓸 만한 판별 규칙이다.\n\n`;
  md += `묶음 크기: ${groups.map(g => `${g[0]} ${g[1].length}개`).join(', ')}\n\n`;
  md += `| 규칙 | 심각도 | 이름 | ${groups.map(g => g[0]).join(' | ')} | 판정 |\n|---|---|---|${groups.map(() => '---|').join('')}---|\n`;
  const verdicts = [];
  for (const r of STRING_RULES) {
    const rs = groups.map(g => rate(g[1], r));
    const [o, f, c] = [rs[0], rs[1] || { pct: 0, n: 0 }, rs[2] || { pct: 0, n: 0 }];
    let v;
    if (!o.k && !f.k && !c.k) v = '이 묶음들에서는 안 걸림';
    else if (f.n && f.pct >= 5 && f.pct >= c.pct * 0.5) v = '장르 관례 쪽(실제 게임도 자주 씀)';
    else if (c.n && c.pct >= f.pct + 5) v = '판별력 있음(대조군 ≫ 실제 게임)';
    else v = '약함';
    verdicts.push([r.id, v]);
    md += `| ${r.id} | ${r.sev} | ${r.name.replace(/\|/g, '\\|')} | ${rs.map(x => `${x.pct.toFixed(1)} (${x.k}/${x.n})`).join(' | ')} | ${v} |\n`;
  }
  // 실제 게임에서 걸린 예(규칙마다 3개까지): 예외를 정할 때 본다
  if (ref) {
    md += `\n## 실제 게임에서 걸린 예 (규칙마다 3개)\n\n| 규칙 | 게임 | 문구 |\n|---|---|---|\n`;
    for (const r of STRING_RULES) { let k = 0; for (const s of ref) { if (r.scope === 'name' && !s.isName) continue; if (r.find(s.text).length) { md += `| ${r.id} | ${s.game} | ${s.text.replace(/\|/g, '\\|')} |\n`; if (++k >= 3) break; } } }
  }
  // 문체 분포: 문장형 문자열의 종결 문체
  md += `\n## 문장 끝 문체 분포\n\n| 묶음 | 합쇼체 | 해요체 | 한다체 | 명사형 종결 | 문장형 수 |\n|---|---|---|---|---|---|\n`;
  for (const [name, list] of groups) { const c = { 합쇼체: 0, 해요체: 0, 한다체: 0, '명사형 종결': 0 }; let n = 0; for (const s of list) { const st = styleOf(s.text); if (st) { c[st]++; n++; } } md += `| ${name} | ${c.합쇼체} | ${c.해요체} | ${c.한다체} | ${c['명사형 종결']} | ${n} |\n`; }
  if (ref) {
    md += `\n### 실제 게임별 문체\n\n| 게임 | 합쇼체 | 해요체 | 한다체 | 명사형 종결 |\n|---|---|---|---|---|\n`;
    const games = [...new Set(ref.map(s => s.game))].sort();
    for (const gname of games) { const c = { 합쇼체: 0, 해요체: 0, 한다체: 0, '명사형 종결': 0 }; for (const s of ref.filter(x => x.game === gname)) { const st = styleOf(s.text); if (st) c[st]++; } if (Object.values(c).some(Boolean)) md += `| ${gname} | ${c.합쇼체} | ${c.해요체} | ${c.한다체} | ${c['명사형 종결']} |\n`; }
  }
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'calibration.md'), md);
  console.log(md.split('\n').slice(0, 60).join('\n'));
}
if (CALIBRATE) { calibrate(); process.exit(0); }
const { items, srcs } = collect();
const { hits, supp, styleTable, termTable } = lintStrings(items);
const code = ONE_TEXT != null ? [] : lintCode(srcs);
const sortH = (a, b) => a.rule.localeCompare(b.rule) || a.file.localeCompare(b.file) || a.line - b.line || a.text.localeCompare(b.text);
hits.sort(sortH); supp.sort(sortH);

const byRule = {};
for (const h of hits) (byRule[h.rule] ||= { rule: h.rule, sev: h.sev, name: h.name, count: 0, list: [] }), byRule[h.rule].count++, byRule[h.rule].list.push(h);
const ruleRows = Object.values(byRule).sort((a, b) => a.rule.localeCompare(b.rule));
const textScore = hits.reduce((a, h) => a + SEV_W[h.sev], 0);
const codeScore = code.reduce((a, r) => a + (r.total > 0 ? SEV_W[r.sev] : 0), 0);
const sevCount = s => hits.filter(h => h.sev === s).length;
const met = metrics(items);

if (ONE_TEXT != null) {
  if (!hits.length) console.log('걸린 규칙 없음');
  for (const h of hits) console.log(`${h.rule} (${h.sev}) ${h.name}: ${h.match}`);
  process.exit(hits.some(h => h.sev === 'S1') ? 1 : 0);
}

const esc = t => String(t).replace(/\|/g, '\\|').replace(/\n/g, '⏎');
let md = `# AI 티 문구 검사 결과 (lint)\n\n`;
md += `만든 도구: \`node tools/ai-check/lint.mjs\`. 규칙은 docs/ai-check/rules/, 예외는 tools/ai-check/allow.json.\n\n검사한 소스: ${opt('--label', path.relative(ROOT, SRC))}\n\n`;
md += `## 요약\n\n| 항목 | 값 |\n|---|---|\n`;
md += `| 문구 점수 (S1×5 + S2×2 + S3×1, 낮을수록 좋음) | **${textScore}** |\n| S1 위반 | ${sevCount('S1')} |\n| S2 위반 | ${sevCount('S2')} |\n| S3 위반 | ${sevCount('S3')} |\n`;
md += `| 코드 신호 점수 (걸린 코드 규칙마다 S1×5 + S2×2 + S3×1) | **${codeScore}** |\n| 예외로 뺀 것 | ${supp.length} |\n`;
for (const [k, v] of Object.entries(met)) md += `| ${k} | ${v} |\n`;
md += `\n## 규칙별 위반 수\n\n| ID | 심각도 | 이름 | 개수 |\n|---|---|---|---|\n`;
for (const r of ruleRows) md += `| ${r.rule} | ${r.sev} | ${esc(r.name)} | ${r.count} |\n`;
md += `\n## 코드 신호\n\n판정이 아니라 신호다. 0 이 목표인 것(A-01, A-06, U-01, P-02, P-02b, C-23)과 기준선보다 줄이는 것(나머지)이 있다. docs/ai-check/README.md 참고.\n\n| ID | 심각도 | 이름 | 수 | 위치 |\n|---|---|---|---|---|\n`;
for (const r of code) md += `| ${r.id} | ${r.sev} | ${esc(r.name)} | ${r.total} | ${esc(r.where.map(w => w[1] ? `${w[0]}:${w[1]} ${w[2]}` : `${w[0]} ${w[2]}`).join(', '))} |\n`;
md += `\n## 화면 묶음(파일)별 문체 분포 (K-05 근거)\n\n| 파일 | 문체 |\n|---|---|\n`;
for (const [f, s] of styleTable) md += `| ${f} | ${s} |\n`;
md += `\n## 같은 뜻 다른 말 (K-11 근거)\n\n| 묶음 | 쓰인 횟수 |\n|---|---|\n`;
for (const [g, s] of termTable) md += `| ${g} | ${s} |\n`;
md += `\n## 위반 목록\n`;
for (const r of ruleRows) {
  md += `\n### ${r.rule} ${r.name} (${r.sev}) — ${r.count}건\n\n| 위치 | 걸린 부분 | 문자열 |\n|---|---|---|\n`;
  for (const h of r.list) md += `| ${h.file}:${h.line} | ${esc(h.match)} | ${esc(h.text)} |\n`;
}
if (supp.length) {
  md += `\n## 예외로 뺀 것 (allow.json)\n\n| 규칙 | 위치 | 문자열 | 이유 |\n|---|---|---|---|\n`;
  for (const h of supp) md += `| ${h.rule} | ${h.file}:${h.line} | ${esc(h.text)} | ${esc(h.reason)} |\n`;
}
md += `\n## 검사한 화면 문자열 전체\n\n<details><summary>${items.length}개</summary>\n\n| 위치 | 키 | 문자열 |\n|---|---|---|\n`;
for (const s of items) md += `| ${s.file}:${s.line} | ${s.key} | ${esc(s.text)} |\n`;
md += `\n</details>\n`;

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'lint.md'), md);
fs.writeFileSync(path.join(OUT, 'lint.json'), JSON.stringify({ textScore, codeScore, sev: { S1: sevCount('S1'), S2: sevCount('S2'), S3: sevCount('S3') }, metrics: met, rules: ruleRows.map(r => ({ id: r.rule, sev: r.sev, count: r.count })), code: code.map(r => ({ id: r.id, sev: r.sev, total: r.total })), hits: hits.map(h => ({ rule: h.rule, file: h.file, line: h.line, match: h.match, text: h.text })) }, null, 1));
// 열: 파일, 줄, 키, 문자열, 자리표시자({})마다 원래 식(' ‖ ' 로 구분)
fs.writeFileSync(path.join(OUT, 'strings.tsv'), items.map(s => `${s.file}\t${s.line}\t${s.key}\t${s.text.replace(/\t/g, ' ').replace(/\n/g, ' ⏎ ')}\t${(s.exprs || []).join(' ‖ ').replace(/\t|\n/g, ' ')}`).join('\n') + '\n');
console.log(`문구 점수 ${textScore} (S1 ${sevCount('S1')}, S2 ${sevCount('S2')}, S3 ${sevCount('S3')}), 코드 신호 점수 ${codeScore}, 문자열 ${items.length}개 → ${path.relative(ROOT, path.join(OUT, 'lint.md'))}`);
