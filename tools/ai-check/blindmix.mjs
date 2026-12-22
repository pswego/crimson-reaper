#!/usr/bin/env node
// 블라인드 판별 세트 만들기와 채점. 절차와 합격 기준은 docs/ai-check/blind-test.md.
//
//   node tools/ai-check/blindmix.mjs make [--n 30] [--seed 1]
//       우리 문구(lint 가 뽑은 out/strings.tsv), 실제 게임 문구(docs/reference/ko-corpus.tsv),
//       대조군(docs/ai-check/blind-control.tsv: 클로드가 일부러 쓴 장르 문구)에서 같은 수씩 뽑아 섞는다.
//       → out/blind/set.md (판정자에게 주는 것: 번호와 문구만), out/blind/key.tsv (정답, 판정자에게 주지 않는다)
//   node tools/ai-check/blindmix.mjs score 답.tsv
//       답.tsv 는 "번호<TAB>AI 또는 사람<TAB>(선택) 이유" 줄. → out/blind/score.md
//
// 같은 seed 면 같은 세트가 나온다.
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

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rand = rng(SEED);
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const tsv = (f) => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(l => l.trim()).map(l => l.split('\t')) : null;

// 판정에 쓸 만한 문구: 한글이 있고, 4글자 이상, 숫자 틀만 있는 것은 뺀다. {} 자리는 그럴듯한 숫자로 채운다.
const fill = (t) => { let k = 0; const nums = ['12', '3', '25', '40', '8', '150', '5', '2']; return t.replace(/\{\}/g, () => nums[k++ % nums.length]); };
const usable = (t) => /[가-힣]/.test(t) && [...t.replace(/\{\}/g, '')].filter(c => /[가-힣]/.test(c)).length >= 4;

function make() {
  const ours = tsv(path.join(HERE, 'out', 'strings.tsv'));
  const ref = tsv(path.join(ROOT, 'docs', 'reference', 'ko-corpus.tsv'));
  const ctl = tsv(path.join(ROOT, 'docs', 'ai-check', 'blind-control.tsv'));
  if (!ours) { console.error('out/strings.tsv 가 없다. 먼저 node tools/ai-check/lint.mjs 를 돌린다.'); process.exit(2); }
  if (!ref) { console.error('docs/reference/ko-corpus.tsv 가 없다(레퍼런스 담당이 만든다). 실제 게임 문구 없이는 세트를 만들지 않는다.'); process.exit(2); }
  if (!ctl) { console.error('docs/ai-check/blind-control.tsv 가 없다.'); process.exit(2); }
  // 같은 문구가 여러 번 나오면 한 번만. 우리 문구는 디버그·로고 제외(lint 가 이미 뺐다)
  const uniq = (arr) => [...new Map(arr.map(x => [x.text, x])).values()];
  const pOurs = uniq(ours.filter(c => c[0] !== '../index.html').map(c => ({ g: 'ours', text: fill(c[3] || ''), src: `${c[0]}:${c[1]}` })).filter(x => usable(x.text)));
  const pRef = uniq(ref.slice(1).map(c => ({ g: 'real', text: c[2] || '', src: `${c[0]} [${c[3]}]`, cat: c[1] })).filter(x => usable(x.text) && x.cat !== '스토어소개' && [...x.text].length <= 90));
  const pCtl = uniq(ctl.slice(1).map(c => ({ g: 'control', text: c[1] || '', src: c[0] })).filter(x => usable(x.text)));
  const n = Math.min(N, pOurs.length, pRef.length, pCtl.length);
  const pick = (a) => shuffle(a).slice(0, n);
  const set = shuffle([...pick(pOurs), ...pick(pRef), ...pick(pCtl)]).map((x, i) => ({ id: i + 1, ...x }));
  fs.mkdirSync(OUT, { recursive: true });
  const tpl = fs.readFileSync(path.join(ROOT, 'docs', 'ai-check', 'blind-test.md'), 'utf8');
  const prompt = (tpl.split('<!-- 판정자 지시문 시작 -->')[1] || '').split('<!-- 판정자 지시문 끝 -->')[0].trim();
  let md = prompt + '\n\n## 문구 목록\n\n| 번호 | 문구 |\n|---|---|\n';
  for (const x of set) md += `| ${x.id} | ${x.text.replace(/\|/g, '\\|')} |\n`;
  fs.writeFileSync(path.join(OUT, 'set.md'), md);
  fs.writeFileSync(path.join(OUT, 'key.tsv'), 'id\tgroup\tsource\ttext\n' + set.map(x => `${x.id}\t${x.g}\t${x.src}\t${x.text}`).join('\n') + '\n');
  console.log(`세트 ${set.length}줄 (묶음마다 ${n}) → ${path.relative(ROOT, path.join(OUT, 'set.md'))}, 정답 → key.tsv (판정자에게 주지 않는다)`);
}

function score(file) {
  const key = tsv(path.join(OUT, 'key.tsv'));
  const ans = tsv(file);
  if (!key || !ans) { console.error('key.tsv 나 답 파일이 없다.'); process.exit(2); }
  const g = Object.fromEntries(key.slice(1).map(c => [c[0], c[1]]));
  const res = { ours: [0, 0], real: [0, 0], control: [0, 0] };   // [AI 판정 수, 전체]
  const reasons = [];
  for (const c of ans) {
    const id = c[0].trim(); if (!g[id]) continue;
    const ai = /^(AI|ai|에이아이|인공지능|A)$/.test((c[1] || '').trim());
    res[g[id]][0] += ai ? 1 : 0; res[g[id]][1]++;
    if (ai && g[id] === 'ours') reasons.push([id, c[2] || '']);
  }
  const pct = ([k, n]) => n ? 100 * k / n : NaN;
  const [po, pr, pc] = ['ours', 'real', 'control'].map(k => pct(res[k]));
  // 두 비율 차이 z (우리 vs 실제 게임)
  const [ko, no] = res.ours, [kr, nr] = res.real;
  const pp = (ko + kr) / (no + nr), se = Math.sqrt(pp * (1 - pp) * (1 / no + 1 / nr));
  const z = se > 0 ? (po / 100 - pr / 100) / se : 0;
  const valid = pc >= 70 && pc - pr >= 30;
  const pass = valid && po - pr <= 10 && z < 1.64;
  let md = `# 블라인드 판별 결과\n\n| 묶음 | AI 로 판정 | 비율 |\n|---|---|---|\n`;
  for (const k of ['ours', 'real', 'control']) md += `| ${{ ours: '우리 게임', real: '실제 게임', control: '대조군(클로드)' }[k]} | ${res[k][0]}/${res[k][1]} | ${pct(res[k]).toFixed(0)}% |\n`;
  md += `\n- 판정자 유효: ${valid ? '예' : '아니오'} (대조군 ≥ 70% 이고 대조군 − 실제 게임 ≥ 30%p 여야 한다)\n`;
  md += `- 우리 − 실제 게임: ${(po - pr).toFixed(0)}%p, z = ${z.toFixed(2)}\n- 합격: ${pass ? '예' : '아니오'} (판정자 유효 + 차이 ≤ 10%p + z < 1.64)\n`;
  if (reasons.length) { md += `\n## 우리 문구 중 AI 로 찍힌 것과 이유\n\n| 번호 | 이유 |\n|---|---|\n`; for (const [id, r] of reasons) md += `| ${id} | ${r.replace(/\|/g, '\\|')} |\n`; }
  fs.writeFileSync(path.join(OUT, 'score.md'), md);
  console.log(md);
}

if (cmd === 'make') make(); else if (cmd === 'score') score(args[1]); else { console.error('사용법: make | score 답.tsv'); process.exit(2); }
