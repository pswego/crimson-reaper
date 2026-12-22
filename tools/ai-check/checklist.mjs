#!/usr/bin/env node
// docs/ai-check/rules/*.md 의 규칙 제목("### ID 이름 (S1) [auto: …]")을 모아 docs/ai-check/CHECKLIST.md 한 장짜리 표를 다시 만든다.
//   node tools/ai-check/checklist.mjs
// 규칙 문서를 고친 뒤 돌린다. 표를 손으로 고치지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = path.join(ROOT, 'docs', 'ai-check', 'rules');
const ORDER = ['K-ko-text.md', 'E-en-general.md', 'C-claude.md', 'U-ui-visual.md', 'P-pixel-art.md', 'A-audio.md', 'G-game-design.md'];
const TARGET = { K: '문구', E: '문구', U: '화면', P: '그림', A: '소리', G: '설계' };
const cTarget = (n) => n < 20 ? '문구' : n < 50 ? '화면' : '문서';

const rows = [];
for (const f of ORDER) {
  const src = fs.readFileSync(path.join(DIR, f), 'utf8');
  for (const m of src.matchAll(/^### ([A-Z])-(\d+) (.+?) \((S[123])\) \[([^\]]+)\]/gm)) {
    const [, fam, num, name, sev, tag] = m;
    const kind = /auto/.test(tag) ? 'auto' : /measure/.test(tag) ? 'measure' : 'eye';
    const kinds = [kind, /eye/.test(tag) && kind !== 'eye' ? 'eye' : null, /measure/.test(tag) && kind !== 'measure' ? 'measure' : null].filter(Boolean).join('+');
    rows.push({ id: `${fam}-${num}`, name, sev, kinds, tag: /auto/.test(tag) ? (tag.match(/auto: ([^\]]+)/) || [, ''])[1] : (tag.match(/measure: ([^\]]+)/) || [, ''])[1], target: fam === 'C' ? cTarget(+num) : TARGET[fam], file: f });
  }
  // C-50 번대 표
  for (const m of src.matchAll(/^\| (C-\d+) \((S[123])\) \| ([^|]+) \|[^|]*\| ([^|]+) \|/gm)) rows.push({ id: m[1], name: m[3].trim(), sev: m[2], kinds: /auto/.test(m[4]) ? 'auto' : 'eye', tag: (m[4].match(/auto\(([^)]+)\)/) || [])[1] || '', target: '문서', file: f });
}
const count = (k, v) => rows.filter(r => r[k] === v).length;
let md = `# AI 티 체크리스트 (한 장)\n\n`;
md += `규칙 ${rows.length}개 (S1 ${count('sev', 'S1')}, S2 ${count('sev', 'S2')}, S3 ${count('sev', 'S3')}). 자세한 내용과 근거는 rules/ 의 같은 ID 에 있다.\n`;
md += `이 표는 \`node tools/ai-check/checklist.mjs\` 가 rules/ 에서 만든다. 손으로 고치지 않는다.\n\n`;
md += `심각도\n- S1: 한 번만 보여도 AI 가 만든 것으로 읽힌다\n- S2: 쌓이면 티가 난다\n- S3: 다듬기\n\n검사\n- auto: \`lint.mjs\` 가 잡는다(괄호 안이 lint ID)\n- measure: 도구로 숫자를 재서 기준값과 비교한다\n- eye: 캡처를 보고 개수와 위치를 적는다\n\n`;
md += `| ID | 이름 | 심각도 | 검사 | 대상 |\n|---|---|---|---|---|\n`;
for (const r of rows) md += `| ${r.id} | ${r.name.replace(/\|/g, '\\|')} | ${r.sev} | ${r.kinds}${r.tag ? ` (${r.tag})` : ''} | ${r.target} |\n`;
fs.writeFileSync(path.join(ROOT, 'docs', 'ai-check', 'CHECKLIST.md'), md);
console.log(`CHECKLIST.md: 규칙 ${rows.length}개`);
