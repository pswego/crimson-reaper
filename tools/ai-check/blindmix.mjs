#!/usr/bin/env node
// 블라인드 판별 세트 만들기와 채점. 절차와 합격 기준은 docs/ai-check/blind-test.md.
//
//   node tools/ai-check/blindmix.mjs make [--n 30] [--seed 1] [--strings out/strings.tsv] [--src game/src] [--label 설명]
//       우리 문구(lint 가 뽑은 strings.tsv), 실제 게임 문구(docs/reference/ko-corpus.tsv),
//       대조군(docs/ai-check/blind-control.tsv: 클로드가 일부러 쓴 장르 문구)을 같은 방식으로 정리한 뒤
//       분류(설명, 이름, 메뉴, 시스템, 플레이버) 비율을 세 묶음이 똑같게 뽑아 섞는다.
//       → out/blind/set.md (판정자에게 주는 것: 지시문, 번호, 문구), out/blind/key.tsv (정답, 판정자에게 주지 않는다),
//         out/blind/meta.md (어떻게 뽑았는지: 분류별 수, 뺀 줄과 이유. 정답은 없다)
//       --strings 와 --src 는 같은 소스에서 나온 것이어야 한다(줄 번호로 원래 줄을 다시 읽는다).
//   node tools/ai-check/blindmix.mjs score 답.tsv [답2.tsv …]
//       답.tsv 는 "번호<TAB>AI 또는 사람<TAB>(선택) 이유" 줄. 여러 판정자의 답을 주면 합쳐서 본다. → out/blind/score.md
//
// 같은 seed, 같은 입력이면 같은 세트가 나온다.
//
// 정리(세 묶음 모두 같게):
//   1) 자리표시자({}, {0}, %d, %0)를 문맥에 맞는 숫자로 채운다. "Lv{} → Lv{}" 는 뒤가 크게, "{}/{}" 는 앞이 작거나 같게,
//      "%" 앞은 퍼센트 값으로. 우리 문구는 lint 가 남긴 원래 식(strings.tsv 5열)도 본다(이름, 시간, 조건식).
//   2) 실제 게임 서식 기호를 지운다: [20 - 30] → 범위 안의 값 하나, [x] [+] 는 삭제.
//   3) 출처를 알아볼 수 있는 줄을 뺀다: 게임 이름, 인물·지명, 플랫폼(스팀, DLC), 로마 숫자 번호,
//      허용 목록 밖의 영어 낱말, 우리 게임의 캐릭터·보스 이름과 제목. 목록은 docs/ai-check/blind-mask.tsv.
//   4) 조각 문자열(·, (, → 로 시작), 한글 4자 미만, 90자 넘는 줄, 채울 수 없는 자리표시자가 있는 줄을 뺀다.
//   5) 공백을 하나로 줄인다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT = path.join(HERE, 'out', 'blind');
const args = process.argv.slice(2);
const cmd = args[0] || 'make';
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const N = Number(opt('--n', 30));
const SEED = Number(opt('--seed', 1));
const STRINGS = path.resolve(opt('--strings', path.join(HERE, 'out', 'strings.tsv')));
const SRC = path.resolve(opt('--src', path.join(ROOT, 'game', 'src')));
const LABEL = opt('--label', path.relative(ROOT, STRINGS));
// 실제 게임 묶음을 어디서 뽑나: ko = 한국에서 한국어로 처음 쓴 게임만(docs/reference/ko-origin.tsv 의 원어 ko), 번역 = 외국 게임 한국어판만, all = 전부.
// 우리 게임은 한국어 원작이라 기준은 ko 다. 번역판만 쓰면 판정자가 '번역투 = 사람' 으로 갈라 버린다(2회차, t4/judge4·5).
const REAL = opt('--real', 'ko');

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rand = rng(SEED);                 // 뽑기와 섞기
const frand = rng(SEED * 7919 + 13);    // 숫자 채우기(뽑기 순서와 따로 움직이게)
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const ri = (lo, hi) => lo + Math.floor(frand() * (hi - lo + 1));
const pickF = (a) => a[Math.floor(frand() * a.length)];
const tsv = (f) => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(l => l.trim()).map(l => l.split('\t')) : null;
const hangul = (t) => [...t].filter(c => /[가-힣]/.test(c)).length;

// ---------- 분류 ----------
// 말뭉치·대조군 분류 → 공통 층
const STRATA = ['설명', '이름', '메뉴', '시스템', '플레이버'];
const CAT_MAP = { 강화설명: '설명', 툴팁: '설명', 아이템명: '이름', 메뉴: '메뉴', 시스템: '시스템', 결과: '시스템', 플레이버: '플레이버' };
// 우리 문구: lint 의 키 이름 + 원래 소스 줄 + 파일로 가른다
const srcLines = {};
const srcLine = (file, line) => { if (!srcLines[file]) { const f = path.join(SRC, file); srcLines[file] = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n') : []; } return srcLines[file][line - 1] || ''; };
function catOurs(file, line, key, text) {
  const short = !/\{\}|\d/.test(text) && [...text].length <= 12;
  if (/^(name|evoName)$/.test(key)) return file === '10_menus.js' ? '메뉴' : '이름';
  if (/^(desc|evoDesc|note|lab|totLab)$/.test(key)) return file === '10_menus.js' ? '메뉴' : '설명';
  if (/\b(desc|fmt|traits)\s*:/.test(srcLine(file, line))) return '설명';
  if (/^(label|sub|start|refundAll|title)$/.test(key) && /^(10_menus|12_main)\.js$/.test(file)) return '메뉴';
  if (/^(10_menus|06_levelup)\.js$/.test(file) && short) return '메뉴';
  return '시스템';
}

// ---------- 출처 단서 ----------
const LATIN_OK = /^(HP|XP|MP|DPS|FPS|ms|Lv|LV|Enter|Esc|WASD|UI)$/;
function maskList(oursNames) {
  const rows = tsv(path.join(ROOT, 'docs', 'ai-check', 'blind-mask.tsv')) || [];
  const res = rows.slice(1).filter(r => r[0] && !r[0].startsWith('#')).map(r => ({ re: new RegExp(r[0]), why: r[1] || '목록' }));
  for (const n of oursNames) res.push({ re: new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), why: '우리 게임 고유명사' });
  return res;
}
// 우리 게임의 캐릭터·보스 이름과 제목은 소스에서 직접 읽는다(이름이 바뀌어도 따라간다)
function oursProperNames() {
  const all = fs.existsSync(SRC) ? fs.readdirSync(SRC).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n') : '';
  const names = new Set();
  for (const block of ['CHARS', 'BOSS_TIERS']) {
    const m = all.match(new RegExp(`const\\s+${block}\\s*=\\s*\\[([\\s\\S]*?)\\n\\];`));
    if (m) for (const x of m[1].matchAll(/\bname:\s*(['"`])([^'"`]+)\1/g)) names.add(x[2]);
  }
  for (const x of all.matchAll(/const\s+BOSS_NAME\s*=\s*(['"`])([^'"`]+)\1/g)) names.add(x[2]);
  const idx = path.join(SRC, '..', 'index.html');
  if (fs.existsSync(idx)) { const t = (fs.readFileSync(idx, 'utf8').match(/<title>([^<]*)<\/title>/) || [])[1]; if (t) t.split(/\s[-–|:]\s/).forEach(x => names.add(x.trim())); }
  return [...names].filter(n => n.length >= 2);
}
function clue(text, masks) {
  for (const w of text.match(/[A-Za-z]{2,}/g) || []) if (!LATIN_OK.test(w)) return `영어 낱말(${w})`;
  for (const m of masks) if (m.re.test(text)) return m.why;
  return null;
}

// ---------- 서식 정리 ----------
function normReal(t) {
  t = t.replace(/\[\s*(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*\]/g, (_, a, b) => {
    const x = Number(a), y = Number(b), v = x + (y - x) * frand();
    const dec = /\.[1-9]/.test(a + b);
    return dec ? v.toFixed(1) : String(Math.round(v));
  });
  t = t.replace(/\[(x|X|\+)\]/g, '');
  t = t.replace(/\[(\{\d+\}|\d+(?:\.\d+)?)\]/g, '$1');
  return t.replace(/\{\d+\}|%[0-9]|%[ds]/g, '{}');
}
const squash = (t) => t.replace(/\s+/g, ' ').trim();

// ---------- 자리표시자 채우기 ----------
const PCT = [5, 10, 15, 20, 25, 30, 40, 50];
const fmtN = (v) => v >= 1000 ? v.toLocaleString('en-US') : String(v);
// 원래 식(우리 문구만)에서 종류를 읽는다. null = 문맥으로 정한다
// 조사 붙이기: 게임의 josa(값, '을', '를') 는 값 뒤에 조사를 붙인다. 값만 넣으면 '혈정 200 받았습니다' 처럼 조사가 빠진 문장이 된다.
const hasFinalK = w => { const ch = String(w).trim().slice(-1); if (/[0-9]/.test(ch)) return '013678'.includes(ch); const c = ch.charCodeAt(0) - 0xAC00; return c >= 0 && c < 11172 && c % 28 > 0; };
function exprKind(e, namePool) {
  if (!e) return null;
  const jm = e.match(/^josa\(([\s\S]+),\s*(['"])(.*?)\2,\s*(['"])(.*?)\4\)$/);
  if (jm) {
    const inner = exprKind(jm[1].trim(), namePool);
    if (inner && inner.drop) return inner;
    const v = inner && inner.lit != null ? inner.lit : fmtN(ri(2, 60) * 10);
    return { lit: `${v}${hasFinalK(v) ? jm[3] : jm[5]}` };
  }
  const tern = splitTernary(e);
  if (tern) {
    const opts = [tern[0], tern[1]].map(b => branchValue(b.trim(), namePool)).filter(x => x != null);
    return opts.length ? { lit: pickF(opts) } : null;
  }
  if (/condTxt|evoDesc|\.desc\b|desc\(/.test(e)) return { drop: true };
  if (/curChar|\bchar\b|Char\(/.test(e)) return { drop: true };     // 캐릭터 이름 = 고유명사
  const pool = /^R\.|\brar/i.test(e) ? namePool.rar : /^u\./.test(e) ? namePool.up : /fresh|enem|mob/i.test(e) ? namePool.enemy : namePool.skill;
  if (/\.join\(/.test(e)) { const sep = (e.match(/\.join\((['"`])(.*?)\1\)/) || [])[2] ?? ', '; const a = pickF(pool); let b = pickF(pool); if (b === a && pool.length > 1) b = pool.find(x => x !== a); return { lit: [a, b].join(sep) }; }
  if (/\.name\b|Name\b/.test(e)) return { lit: pickF(pool) };
  if (/fmtClock/.test(e)) return { lit: `${ri(2, 14)}:${String(ri(0, 59)).padStart(2, '0')}` };
  if (/fmtPct/.test(e)) return { lit: `${pickF(PCT)}%`, num: 'pct' };
  const arr = e.match(/^\[([\d.,\s]+)\]\s*\[/);
  if (arr) return { lit: pickF(arr[1].split(',').map(s => s.trim()).filter(Boolean)) };
  if (/toFixed\(2\)/.test(e)) return { lit: (1 + 0.15 * ri(1, 5)).toFixed(2) };
  if (/toLocaleString/.test(e)) {
    if (/score/i.test(e)) return { lit: fmtN(ri(12, 300) * 100) };
    if (/kills/i.test(e)) return { lit: fmtN(ri(40, 900)) };
    return { lit: fmtN(ri(2, 60) * 10) };     // 가격, 혈정
  }
  if (/^[A-Za-z_$][\w$]*$/.test(e) && !/^(wave|sw|lv|up|v|n|heal|kills|score|curse|total|owned|af|from|to|next|now|c|r)$/.test(e)) return { ctxOnly: true };
  return null;
}
function splitTernary(e) {       // 맨 바깥 a ? b : c 만 가른다
  let depth = 0, q = null, qi = -1, cnt = 0;
  for (let i = 0; i < e.length; i++) {
    const ch = e[i];
    if (q) { if (ch === '\\') { i++; continue; } if (ch === q) q = null; continue; }
    if (ch === "'" || ch === '"' || ch === '`') { q = ch; continue; }
    if ('([{'.includes(ch)) depth++; else if (')]}'.includes(ch)) depth--;
    else if (depth === 0 && ch === '?') { if (qi < 0) qi = i; else cnt++; }
    else if (depth === 0 && ch === ':' && qi >= 0) { if (cnt === 0) return [e.slice(qi + 1, i), e.slice(i + 1)]; cnt--; }
  }
  return null;
}
function branchValue(b, namePool) {
  const lit = b.match(/^(['"`])([^'"`]*)\1$/);
  if (lit && !lit[2].includes('${')) return lit[2];
  if (/^-?\d+(\.\d+)?$/.test(b)) return b;
  const inner = splitTernary(b);
  if (inner) { const o = [inner[0], inner[1]].map(x => branchValue(x.trim(), namePool)).filter(x => x != null); return o.length ? pickF(o) : null; }
  return null;    // 식이 섞인 가지는 고르지 않는다
}
// 문맥으로 종류와 값
function ctxValue(before, after) {
  const a = after, b = before;
  if (/^\s*%/.test(a)) return ['pct', pickF(PCT)];
  if (/확률(이|로|을|은)?\s*$/.test(b) || /^\s*확률/.test(a)) return ['pct', `${pickF([5, 10, 15, 20, 25])}%`];   // 값에 % 가 들어 있는 자리표시자
  if (/^\s*초/.test(a)) return ['sec', pickF([2, 3, 4, 5, 8, 10])];
  if (/^\s*단계/.test(a)) return ['lvl', ri(1, 5)];
  if (/^\s*배/.test(a)) return ['mult', ri(2, 3)];
  if (/^\s*마리/.test(a)) return ['n', ri(10, 80)];
  if (/^\s*(개|발|명|회(?!복|피|전)|장(?!착|비)|번(?!개|째)|칸|중첩)/.test(a)) return ['n', ri(2, 6)];
  if (/^\s*점/.test(a)) return ['score', ri(12, 300) * 100];
  if (/^\s*웨이브/.test(a)) return ['wave', ri(1, 10)];
  if (/^\s*만큼/.test(a)) return ['n', ri(5, 30)];
  if (/(Lv|LV|레벨)\s*\+?\s*$/.test(b)) return ['lvl', ri(1, 9)];
  if (/웨이브\s*$/.test(b)) return ['wave', ri(1, 20)];
  if (/처치\s*$/.test(b)) return ['kills', ri(20, 800)];
  if (/(혈정|골드|재료)\s*\+?\s*$|\(\+\s*$/.test(b)) return ['cur', ri(2, 60) * 10];
  if (/[×x]\s*$/.test(b)) return ['mult', ri(2, 5)];
  if (/(체력|피해|방어|공격력|HP|생명력)\s*[+-]?\s*$/.test(b)) return ['hp', ri(5, 60)];
  if (/(연타|콤보)\s*$/.test(b)) return ['n', ri(10, 150)];
  return ['n', ri(2, 30)];
}
const STEP = { pct: () => pickF([5, 10]), lvl: () => 1, wave: () => ri(1, 4), score: () => ri(1, 20) * 100, kills: () => ri(10, 200), cur: () => ri(1, 10) * 10 };
// 반환: 채운 문자열, 또는 null(채울 수 없음)
function fillText(t, exprs, namePool) {
  const parts = t.split('{}');
  if (parts.length === 1) return t;
  let out = parts[0], prev = null, pre = null;
  for (let i = 0; i < parts.length - 1; i++) {
    const before = out, after = parts[i + 1], sep = parts[i];
    const ek = exprKind(exprs[i], namePool);
    if (ek && ek.drop) return null;
    // 식을 모르는 자리표시자가 공백만 두고 붙어 있으면("{0} {1} {2}") 무엇인지 알 수 없다
    if (i > 0 && /^\s*$/.test(sep) && !exprs[i] && !exprs[i - 1]) return null;
    let val, kind = null;
    if (pre != null) { val = pre; pre = null; kind = 'n'; }
    else if (ek && ek.lit != null) { val = ek.lit; kind = ek.num || null; }
    else {
      const hasCue = /^\s*(%|초|단계|배|마리|개|발|명|회(?!복|피|전)|장(?!착|비)|번(?!개|째)|칸|중첩|점|웨이브|만큼|\/)/.test(after) || /(Lv|LV|레벨|웨이브|처치|혈정|골드|재료|체력|피해|방어|공격력|HP|생명력|연타|보유|최대|현재|[×x+\-(/→])\s*\+?\s*$/.test(before);
      if (ek && ek.ctxOnly && !hasCue) return null;
      [kind, val] = ctxValue(before, after);
      if (i > 0 && prev && typeof prev.v === 'number') {
        if (/^\s*%?\s*(→|->)\s*\+?\s*(Lv|LV)?\s*$/.test(sep)) { kind = prev.k; val = prev.v + (STEP[prev.k] || (() => ri(1, 10)))(); }
        else if (/^\s*-\s*$/.test(sep)) { kind = prev.k; val = prev.v + ri(1, Math.max(2, prev.v)); }
      }
      // "{}/{}" : 뒤(전체)를 먼저 정하고 앞을 그 이하로
      if (/^\/$/.test(after.trim()) && i + 1 < parts.length - 1) { const tot = pickF([3, 5, 10]); val = ri(1, tot); pre = tot; }
      const lim = after.match(/^\/(\d+)/);
      if (lim) { const L = Number(lim[1]); val = ri(Math.max(0, Math.floor(L * 0.1)), L); }
      if (typeof val === 'number' && kind === 'score') val = fmtN(val);
    }
    // 화살표 앞뒤는 뒤가 크게(식에서 바로 값을 정한 경우도)
    if (i > 0 && prev && prev.v != null && /^\s*%?\s*(→|->)\s*\+?\s*(Lv|LV)?\s*$/.test(sep) && /^[\d,]+%?$/.test(String(val))) {
      const nv = prev.v + (STEP[prev.k] || (() => ri(1, 10)))();
      val = (String(val).includes(',') || nv >= 1000 ? fmtN(nv) : String(nv)) + (String(val).endsWith('%') ? '%' : '');
    }
    prev = { k: kind || (/,/.test(String(val)) ? 'score' : 'n'), v: typeof val === 'number' ? val : Number(String(val).replace(/[,%]/g, '')) || null };
    out += String(val) + after;
  }
  return out;
}

// ---------- 세트 만들기 ----------
function buildPools() {
  const ours = tsv(STRINGS);
  const ref = tsv(path.join(ROOT, 'docs', 'reference', 'ko-corpus.tsv'));
  const ctl = tsv(path.join(ROOT, 'docs', 'ai-check', 'blind-control.tsv'));
  const ori = tsv(path.join(ROOT, 'docs', 'reference', 'ko-origin.tsv')) || [];
  const origin = Object.fromEntries(ori.slice(1).map(c => [c[0], (c[1] || '').trim()]));
  if (REAL !== 'all' && !ori.length) { console.error('docs/reference/ko-origin.tsv 가 없다. --real all 로 돌리거나 원어 표를 만든다.'); process.exit(2); }
  if (!ours) { console.error(`${STRINGS} 가 없다. 먼저 node tools/ai-check/lint.mjs 를 돌린다.`); process.exit(2); }
  if (!ref) { console.error('docs/reference/ko-corpus.tsv 가 없다(레퍼런스 담당이 만든다). 실제 게임 문구 없이는 세트를 만들지 않는다.'); process.exit(2); }
  if (!ctl) { console.error('docs/ai-check/blind-control.tsv 가 없다.'); process.exit(2); }
  const oursNames = oursProperNames();
  const masks = maskList(oursNames);
  // 자리표시자에 들어갈 이름: 등급(06_levelup 의 mul: 줄), 상점 강화(03_state 의 col: 줄), 그 밖의 기술·카드 이름
  const nm = (f) => [...new Set(ours.filter(c => /^(name|evoName)$/.test(c[2]) && f(c[0], srcLine(c[0], Number(c[1])))).map(c => c[3]))].filter(n => !oursNames.includes(n));
  const namePool = {
    rar: nm((f, l) => f === '06_levelup.js' && /\bmul\s*:/.test(l)),
    up: nm((f, l) => f === '03_state.js' && /\bcol\s*:/.test(l)),
    skill: nm((f, l) => (f === '06_levelup.js' && !/\bmul\s*:/.test(l)) || f === '07_skills.js'),
    enemy: nm((f) => f === '05_enemies.js'),
  };
  for (const k of Object.keys(namePool)) if (!namePool[k].length) namePool[k] = ['이름'];
  const dropped = { ours: {}, real: {}, control: {} };
  const dropLog = [];
  const drop = (g, why, x) => { dropped[g][why] = (dropped[g][why] || 0) + 1; if (x) dropLog.push(`${g}\t${why}\t${x.src}\t${squash(x.tpl)}`); };
  // 삼항식 갈래 문자열(lint 가 따로 뽑는다)은 같은 줄의 다른 문자열 식 안에 들어 있다. 홀로 보이면 조각이니 뺀다.
  const exprAt = {};
  for (const c of ours) if (c[4]) (exprAt[`${c[0]}:${c[1]}`] ??= []).push(c[4]);
  const isBranchPiece = c => !c[4] && (exprAt[`${c[0]}:${c[1]}`] || []).some(e => e.includes(`'${c[3]}'`) || e.includes(`"${c[3]}"`) || e.includes('`' + c[3] + '`'));
  const raw = {
    ours: ours.filter(c => c[0] !== '../index.html' && !isBranchPiece(c)).map(c => ({ g: 'ours', tpl: c[3] || '', exprs: (c[4] || '').split(' ‖ ').map(s => s.trim()), cat: catOurs(c[0], Number(c[1]), c[2], c[3] || ''), src: `${c[0]}:${c[1]}` })),
    real: ref.slice(1).filter(c => REAL === 'all' || (origin[c[0]] || '번역') === REAL).map(c => ({ g: 'real', tpl: normReal(c[2] || ''), exprs: [], cat: CAT_MAP[c[1]] || null, src: `${c[0]} [${c[3]}]` })),
    control: ctl.slice(1).map(c => ({ g: 'control', tpl: c[1] || '', exprs: [], cat: CAT_MAP[c[0]] || null, src: c[0] })),
  };
  const pools = {};
  for (const g of ['ours', 'real', 'control']) {
    const seen = new Set();
    pools[g] = Object.fromEntries(STRATA.map(s => [s, []]));
    for (const x of raw[g]) {
      // 화면에서 줄(⏎)마다 '라벨 값' 칸으로 나뉘어 그려지는 요약(사망·일시정지 기록)은 문장이 아니라 표다. 한 줄로 이으면 없는 압축문이 되니 뺀다.
      const cells = x.tpl.split('⏎').map(c => c.trim());
      if (cells.length > 1 && cells.every(c => /^[가-힣A-Za-z ]{1,8}\s*\{\}$/.test(c))) { drop(g, '칸으로 나뉜 라벨·값 요약', x); continue; }
      const tpl = squash(x.tpl.replace(/\s*⏎\s*/g, ' '));
      if (!x.cat) { drop(g, '분류 없음(스토어 소개 등)'); continue; }
      if (seen.has(tpl)) { drop(g, '같은 문구', x); continue; }
      seen.add(tpl);
      if (/^[·•,.:;)(\]\[→\-–—~]/.test(tpl)) { drop(g, '조각 문자열', x); continue; }
      const why = clue(tpl, masks);
      if (why) { drop(g, `출처 단서: ${why}`, x); continue; }
      const text = fillText(tpl, x.exprs, namePool);
      if (text == null) { drop(g, '채울 수 없는 자리표시자', x); continue; }
      const t2 = squash(text);
      if (hangul(t2.replace(/\{\}/g, '')) < 4) { drop(g, '한글 4자 미만', x); continue; }
      if ([...t2].length > 90) { drop(g, '90자 넘음', x); continue; }
      pools[g][x.cat].push({ ...x, text: t2 });
    }
  }
  return { pools, oursNames, dropped, dropLog };
}

function make() {
  const { pools, oursNames, dropped, dropLog } = buildPools();
  // --dump 파일: 후보 전체와 뺀 줄(정답이 들어 있으니 커밋하는 폴더에 두지 않는다)
  if (opt('--dump')) fs.writeFileSync(opt('--dump') + '.dropped.tsv', dropLog.join('\n') + '\n');
  if (opt('--dump')) fs.writeFileSync(opt('--dump'), 'group\tcat\tsource\ttext\n' + ['ours', 'real', 'control'].flatMap(g => STRATA.flatMap(s => pools[g][s].map(x => `${g}\t${s}\t${x.src}\t${x.text}`))).join('\n') + '\n');
  // 층별 할당: 우리 문구의 분류 비율을 목표로, 세 묶음 모두 있는 층만, 가장 적은 묶음 수를 넘지 않게
  const present = STRATA.filter(s => ['ours', 'real', 'control'].every(g => pools[g][s].length > 0));
  const cap = Object.fromEntries(present.map(s => [s, Math.min(...['ours', 'real', 'control'].map(g => pools[g][s].length))]));
  const w = Object.fromEntries(present.map(s => [s, pools.ours[s].length]));
  const wsum = present.reduce((a, s) => a + w[s], 0) || 1;
  const quota = Object.fromEntries(present.map(s => [s, 0]));
  let left = N;
  while (left > 0) {
    const open = present.filter(s => quota[s] < cap[s]);
    if (!open.length) break;
    const want = open.map(s => [s, N * w[s] / wsum - quota[s]]).sort((a, b) => b[1] - a[1] || present.indexOf(a[0]) - present.indexOf(b[0]));
    quota[want[0][0]]++; left--;
  }
  const n = present.reduce((a, s) => a + quota[s], 0);
  const picked = [];
  for (const g of ['ours', 'real', 'control']) for (const s of present) picked.push(...shuffle(pools[g][s]).slice(0, quota[s]));
  const set = shuffle(picked).map((x, i) => ({ id: i + 1, ...x }));
  fs.mkdirSync(OUT, { recursive: true });
  const tpl = fs.readFileSync(path.join(ROOT, 'docs', 'ai-check', 'blind-test.md'), 'utf8');
  const prompt = (tpl.split('<!-- 판정자 지시문 시작 -->')[1] || '').split('<!-- 판정자 지시문 끝 -->')[0].trim();
  let md = prompt + '\n\n## 문구 목록\n\n| 번호 | 문구 |\n|---|---|\n';
  for (const x of set) md += `| ${x.id} | ${x.text.replace(/\|/g, '\\|')} |\n`;
  fs.writeFileSync(path.join(OUT, 'set.md'), md);
  fs.writeFileSync(path.join(OUT, 'key.tsv'), 'id\tgroup\tcat\tsource\ttext\n' + set.map(x => `${x.id}\t${x.g}\t${x.cat}\t${x.src}\t${x.text}`).join('\n') + '\n');
  const G = { ours: '우리 게임', real: '실제 게임', control: '대조군' };
  let meta = `# 블라인드 세트 정보 (정답 없음)\n\n- seed ${SEED}, 묶음마다 ${n}줄(목표 ${N}), 전체 ${set.length}줄\n- 우리 문구: ${LABEL}\n- 실제 게임 묶음: ${REAL === 'ko' ? '한국어 원작 게임' : REAL === 'all' ? '전부' : '외국 게임 한국어판'} (--real ${REAL})\n- 우리 게임 고유명사로 뺀 이름: ${oursNames.join(', ') || '없음'}\n\n## 분류별 할당\n\n목표 비율은 우리 문구의 분류 비율. 세 묶음 모두 있는 분류만 쓰고, 가장 적은 묶음의 수를 넘지 않는다.\n\n| 분류 | 할당 | 우리 | 실제 게임 | 대조군 |\n|---|---|---|---|---|\n`;
  for (const s of STRATA) meta += `| ${s} | ${quota[s] ?? '빠짐'} | ${pools.ours[s].length} | ${pools.real[s].length} | ${pools.control[s].length} |\n`;
  meta += `\n## 뺀 줄\n\n| 묶음 | 이유 | 줄 수 |\n|---|---|---|\n`;
  for (const g of ['ours', 'real', 'control']) for (const [k, v] of Object.entries(dropped[g]).sort((a, b) => b[1] - a[1])) meta += `| ${G[g]} | ${k} | ${v} |\n`;
  fs.writeFileSync(path.join(OUT, 'meta.md'), meta);
  console.log(`세트 ${set.length}줄 (묶음마다 ${n}, 분류 ${present.map(s => `${s} ${quota[s]}`).join(', ')}) → ${path.relative(ROOT, path.join(OUT, 'set.md'))}, 정답 → key.tsv (판정자에게 주지 않는다), 정보 → meta.md`);
}

// ---------- 채점 ----------
function score(files) {
  const key = tsv(path.join(OUT, 'key.tsv'));
  if (!key || !files.length) { console.error('key.tsv 나 답 파일이 없다.'); process.exit(2); }
  const hdr = key[0], gi = hdr.indexOf('group'), ci = hdr.indexOf('cat');
  const g = Object.fromEntries(key.slice(1).map(c => [c[0], { grp: c[gi], cat: ci >= 0 ? c[ci] : '-', text: c[c.length - 1] }]));
  const groups = ['ours', 'real', 'control'];
  const tally = () => Object.fromEntries(groups.map(k => [k, [0, 0]]));
  const res = tally(), byCat = {}, perJudge = [], reasons = [];
  for (const f of files) {
    const ans = tsv(f);
    if (!ans) { console.error(`${f} 가 없다.`); process.exit(2); }
    const mine = tally();
    for (const c of ans) {
      const id = (c[0] || '').trim(); if (!g[id]) continue;
      const ai = /^(AI|ai|에이아이|인공지능|A)$/.test((c[1] || '').trim());
      const { grp, cat } = g[id];
      for (const r of [res, mine]) { r[grp][0] += ai ? 1 : 0; r[grp][1]++; }
      byCat[cat] ??= tally(); byCat[cat][grp][0] += ai ? 1 : 0; byCat[cat][grp][1]++;
      if (ai && grp === 'ours') reasons.push([path.basename(f), id, g[id].text, c[2] || '']);
    }
    perJudge.push([path.basename(f), mine]);
  }
  const pct = ([k, n]) => n ? 100 * k / n : NaN;
  const verdict = (r) => {
    const [po, pr, pc] = groups.map(k => pct(r[k]));
    const [ko, no] = r.ours, [kr, nr] = r.real;
    const pp = (ko + kr) / (no + nr), se = Math.sqrt(pp * (1 - pp) * (1 / no + 1 / nr));
    const z = se > 0 ? (po / 100 - pr / 100) / se : 0;
    const valid = pc >= 70 && pc - pr >= 30;
    return { po, pr, pc, z, valid, pass: valid && po - pr <= 10 && z < 1.64 };
  };
  const NAME = { ours: '우리 게임', real: '실제 게임', control: '대조군(클로드)' };
  const v = verdict(res);
  let md = `# 블라인드 판별 결과\n\n답 파일: ${files.map(f => path.basename(f)).join(', ')}\n\n| 묶음 | AI 로 판정 | 비율 |\n|---|---|---|\n`;
  for (const k of groups) md += `| ${NAME[k]} | ${res[k][0]}/${res[k][1]} | ${pct(res[k]).toFixed(0)}% |\n`;
  md += `\n주 지표는 '우리 − 실제 게임' 이다. 대조군은 판정자가 클로드 버릇을 알아보는지 확인하는 용도이고, 대조군과 멀어졌다고 합격이 아니다.\n\n`;
  md += `- 판정자 유효: ${v.valid ? '예' : '아니오'} (대조군 ≥ 70% 이고 대조군 − 실제 게임 ≥ 30%p 여야 한다)\n`;
  md += `- 우리 − 실제 게임: ${(v.po - v.pr).toFixed(0)}%p, z = ${v.z.toFixed(2)}\n- 합격: ${v.pass ? '예' : '아니오'} (판정자 유효 + 차이 ≤ 10%p + z < 1.64)\n`;
  if (perJudge.length > 1) {
    md += `\n## 판정자별\n\n| 답 파일 | 우리 | 실제 게임 | 대조군 | 유효 | 우리 − 실제 |\n|---|---|---|---|---|---|\n`;
    for (const [f, r] of perJudge) { const x = verdict(r); md += `| ${f} | ${x.po.toFixed(0)}% | ${x.pr.toFixed(0)}% | ${x.pc.toFixed(0)}% | ${x.valid ? '예' : '아니오'} | ${(x.po - x.pr).toFixed(0)}%p |\n`; }
  }
  md += `\n## 분류별 (AI 로 판정한 비율)\n\n| 분류 | 우리 | 실제 게임 | 대조군 |\n|---|---|---|---|\n`;
  for (const [cat, r] of Object.entries(byCat)) md += `| ${cat} | ${r.ours[0]}/${r.ours[1]} | ${r.real[0]}/${r.real[1]} | ${r.control[0]}/${r.control[1]} |\n`;
  if (reasons.length) { md += `\n## 우리 문구 중 AI 로 찍힌 것과 이유\n\n| 답 파일 | 번호 | 문구 | 이유 |\n|---|---|---|---|\n`; for (const [f, id, t, r] of reasons) md += `| ${f} | ${id} | ${t.replace(/\|/g, '\\|')} | ${r.replace(/\|/g, '\\|')} |\n`; }
  fs.writeFileSync(path.join(OUT, 'score.md'), md);
  console.log(md);
}


// ---------- 출처별 묶음 판정 ----------
// 줄 단위 판정에서는 우리 문구가 한 게임(같은 용어, 같은 문체)에서 나와 한 덩어리로 알아보이고,
// 실제 게임 문구는 여러 게임에서 섞여 나와 덩어리가 없다. 판정자는 '같은 묶음 문체' 를 근거로 덩어리째 AI 로 찍었다(3회차 seed 7).
// 그래서 실제 게임도 게임마다 한 묶음으로 보여 주고, 판정자는 묶음(출처)마다 AI 확률을 매긴다.
//   node tools/ai-check/blindmix.mjs make-src [--seed 1] [--per 12] [--games 4]
//   node tools/ai-check/blindmix.mjs score-src 답.tsv [답2.tsv …]     답: "출처 글자<TAB>AI 확률 0~100<TAB>이유"
function makeSrc() {
  const PER = Number(opt('--per', 12)), NG = Number(opt('--games', 4));
  const { pools } = buildPools();
  const all = g => STRATA.flatMap(s => pools[g][s]);
  const ourMix = Object.fromEntries(STRATA.map(s => [s, pools.ours[s].length]));
  const mixSum = Object.values(ourMix).reduce((a, b) => a + b, 0) || 1;
  // 묶음 하나에서 PER 줄: 우리 문구의 분류 비율을 목표로, 모자라면 그 출처의 다른 분류로 채운다
  const pickFrom = (items) => {
    const by = Object.fromEntries(STRATA.map(s => [s, shuffle(items.filter(x => x.cat === s))]));
    const out = [];
    for (const s of STRATA) out.push(...by[s].splice(0, Math.round(PER * ourMix[s] / mixSum)));
    const rest = shuffle(STRATA.flatMap(s => by[s]));
    while (out.length < PER && rest.length) out.push(rest.pop());
    return shuffle(out.slice(0, PER));
  };
  const games = {};
  for (const x of all('real')) { const gname = x.src.replace(/\s*\[\d+\]$/, ''); (games[gname] ??= []).push(x); }
  const eligible = Object.keys(games).filter(k => games[k].length >= PER).sort();
  const chosen = shuffle(eligible).slice(0, NG);
  const sources = [
    { g: 'ours', name: '우리 게임', lines: pickFrom(all('ours')) },
    { g: 'control', name: '대조군(클로드)', lines: pickFrom(all('control')) },
    ...chosen.map(k => ({ g: 'real', name: k, lines: pickFrom(games[k]) })),
  ];
  const order = shuffle(sources).map((x, i) => ({ ...x, id: String.fromCharCode(65 + i) }));
  fs.mkdirSync(OUT, { recursive: true });
  const tpl = fs.readFileSync(path.join(ROOT, 'docs', 'ai-check', 'blind-test.md'), 'utf8');
  const prompt = (tpl.split('<!-- 출처 판정 지시문 시작 -->')[1] || '').split('<!-- 출처 판정 지시문 끝 -->')[0].trim();
  let md = prompt.replace('{N}', String(order.length)) + '\n';
  for (const x of order) { md += `\n## 출처 ${x.id}\n\n`; for (const l of x.lines) md += `- ${l.text}\n`; }
  fs.writeFileSync(path.join(OUT, 'set_src.md'), md);
  fs.writeFileSync(path.join(OUT, 'key_src.tsv'), 'id\tgroup\tname\tlines\n' + order.map(x => `${x.id}\t${x.g}\t${x.name}\t${x.lines.length}`).join('\n') + '\n');
  console.log(`출처 ${order.length}개 × ${PER}줄 (실제 게임: ${chosen.join(', ')}) → ${path.relative(ROOT, path.join(OUT, 'set_src.md'))}, 정답 → key_src.tsv`);
}
function scoreSrc(files) {
  const key = tsv(path.join(OUT, 'key_src.tsv'));
  if (!key || !files.length) { console.error('key_src.tsv 나 답 파일이 없다.'); process.exit(2); }
  const K = Object.fromEntries(key.slice(1).map(c => [c[0], { grp: c[1], name: c[2] }]));
  const rows = [];
  for (const f of files) {
    const ans = tsv(f) || [];
    const p = {};
    for (const c of ans) { const id = (c[0] || '').replace(/[^A-Z]/g, ''); const v = Number((c[1] || '').replace(/[^\d.]/g, '')); if (K[id] && !Number.isNaN(v)) p[id] = { v, why: c[2] || '' }; }
    const ids = Object.keys(K);
    if (ids.some(id => !p[id])) { console.error(`${f}: 답이 빠진 출처가 있다`); process.exit(2); }
    const real = ids.filter(id => K[id].grp === 'real').map(id => p[id].v);
    const ours = ids.filter(id => K[id].grp === 'ours').map(id => p[id].v)[0];
    const ctl = ids.filter(id => K[id].grp === 'control').map(id => p[id].v)[0];
    const mr = real.reduce((a, b) => a + b, 0) / real.length, xr = Math.max(...real);
    const valid = ctl >= 70 && ctl > xr;
    const pass = valid && ours - mr <= 15 && ours < 50;
    rows.push({ f: path.basename(f), p, ours, ctl, mr, xr, valid, pass });
  }
  const vj = rows.filter(r => r.valid);
  const allPass = vj.length >= 2 && vj.every(r => r.pass);
  let md = `# 출처별 묶음 판정 결과\n\n답 파일: ${rows.map(r => r.f).join(', ')}\n\n`;
  md += `합격 조건(판정자마다): 판정자 유효(대조군 ≥ 70 이고 대조군이 모든 실제 게임보다 높음) + 우리 − 실제 게임 평균 ≤ 15 + 우리 < 50. 전체 합격 = 유효한 판정자 2명 이상이 모두 합격.\n\n`;
  md += `| 답 파일 | 우리 | 실제 게임 평균 | 실제 게임 최대 | 대조군 | 유효 | 합격 |\n|---|---|---|---|---|---|---|\n`;
  for (const r of rows) md += `| ${r.f} | ${r.ours} | ${r.mr.toFixed(0)} | ${r.xr} | ${r.ctl} | ${r.valid ? '예' : '아니오'} | ${r.pass ? '예' : '아니오'} |\n`;
  md += `\n- 전체 합격: ${allPass ? '예' : '아니오'}\n\n## 출처별 점수와 이유\n\n| 답 파일 | 출처 | 정답 | 확률 | 이유 |\n|---|---|---|---|---|\n`;
  for (const r of rows) for (const [id, x] of Object.entries(r.p)) md += `| ${r.f} | ${id} | ${K[id].name} | ${x.v} | ${x.why.replace(/\|/g, '\\|')} |\n`;
  fs.writeFileSync(path.join(OUT, 'score_src.md'), md);
  console.log(md);
}

const files = () => args.slice(1).filter(a => !a.startsWith('--'));
if (cmd === 'make') make(); else if (cmd === 'score') score(files()); else if (cmd === 'make-src') makeSrc(); else if (cmd === 'score-src') scoreSrc(files()); else { console.error('사용법: make | score 답.tsv … | make-src | score-src 답.tsv …'); process.exit(2); }
