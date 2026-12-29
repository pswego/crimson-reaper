"use strict";
// ================================================================ test setup (owner's account, user 2026-12-29)
// Starting past wave 1 with the owner's account (OPEN_ALL, 10i_cloud.js) goes through this screen: any skill at any level or evolved, any
// number of stat cards of any rarity, any level, wave, hero and weapon, and on its second page the place, relics and fusions. It is kept in the save (SAVE.test), three setups side by side,
// so '다시 출격' after a death starts the same thing at once. Such a run sets no records (run.free, 03_state.js resetGame)
const TEST = { from: 'title', foc: 'start', rows: [], cx: {}, view: null, page: 0 };
const TEST_LV = 999, TEST_N = [1, 5, 10], EVO = 6;                 // a skill's step here: 1-5 = its level, 6 = evolved
const NAMES_MAX = 2000;                                           // 살생부 names to begin with: about 800 is a full run to wave 150
const isTest = () => OPEN_ALL && startWaveOf() > 1;
function testSave() {
  const t = SAVE.test = SAVE.test || {};
  if (!t.b) t.b = [0, 1, 2].map(() => ({ lv: 0, sk: {}, st: {} }));   // the same objects every time: callers write into them
  t.slot = clamp(t.slot | 0, 0, 2);
  t.r = t.r == null ? 4 : clamp(t.r | 0, 0, 4); t.n = TEST_N.includes(t.n) ? t.n : 1;
  return t;
}
const testB = () => { const t = testSave(); return t.b[t.slot]; };
// a setup has its hero and weapon too. What is worn when the setup is left goes with it
function testSlot(n) {
  const t = testSave(), g = gachaSave(), o = testB(); o.hero = SAVE.char; o.wpn = g.eq; t.slot = n;
  const b = testB(); if (b.hero && SAVE.chars[b.hero]) SAVE.char = b.hero; if (b.wpn && g.owned[b.wpn]) g.eq = b.wpn;
}
// lv 0 = the level a player would have at that wave
const testFit = () => rk('startLv') + estLevel(startWaveOf()), testLv = () => testB().lv || testFit();
// ar: a place, 'none' for the plain crypt, nothing for one drawn at every start (as in a run). rel, fus: ids switched on
const testArea = () => { const a = testB().ar; return a === 'none' ? '' : AREA_BY[a] ? a : pick(AREAS).id; };
const testOn = k => Object.keys(testB()[k] || {});
const testNames = () => clamp(testB().nm | 0, 0, NAMES_MAX);
// onto the hero just made (resetGame). A skill the hero starts with stays unless the setup says more
function testApply() {
  const b = testB(); P.lv = testLv(); pendingLv = 0;
  for (const c of CARDS) (b.st[c.id] || []).forEach((n, r) => { for (let i = 0; i < n; i++) applyCard({ c, kind: 'stat', r }); });
  for (const s of SKILLS) if (b.sk[s.id]) { addSkill(s.id, 1); P.sk[s.id] = { lv: Math.min(5, b.sk[s.id]), evo: b.sk[s.id] === EVO }; }
  for (const id of testOn('rel')) if (KEEP_BY[id]) { P.rel[id] = 1; P.relOrder.push(id); }
  for (const f of FUSIONS) if (b.fus && b.fus[f.id]) { for (const id of [f.a, f.b]) { addSkill(id, 1); P.sk[id] = { lv: 5, evo: true }; } P.fus[f.id] = 1; P.skOrder = P.skOrder.filter(id => id !== f.b); }   // both evolved with it
  P.hp = P.hpLag = P.maxHp;
}
// runs f with a hero of the setup in place of P: the run behind the screen (from the pause menu) is not touched
function withTestHero(f) {
  const p = P, w = WPN, lv = pendingLv;
  try { WPN = { ...WPN, def: WPN_BY[gachaSave().eq] || WPN_BY.reaper }; P = newPlayer(); heroStart(); return f(); } finally { P = p; WPN = w; pendingLv = lv; }
}
// what the screen shows, worked out once after every change
function testLook() {
  TEST.view = withTestHero(() => {
    const own = Object.fromEntries(Object.entries(P.sk).map(([id, s]) => [id, s.lv])); testApply();   // own: what the hero comes with, no card of the level
   
    return { own, sk: P.sk, n: P.skOrder.length, st: Object.fromEntries(CARDS.map(c => {
      const v = P.st[c.id] || 0; return [c.id, { lab: c.totLab || c.lab, val: c.base || v > 1e-9 ? (c.tot || c.val)(v) : '없음', full: c.cap != null && v >= c.cap - 1e-9 }];
    })) };
  });
}
// what a run has in hand by that wave: a card for every level (owned skills first, then the rarest, damage before the rest), then what the
// boss chests make of them (evolutions, fusions) and what the named elites and the predecessors leave behind
const FILL_HIT = { dmg: 0.8, crit: 0.8, critDmg: 0.8, aspd: 0.8, area: 0.4 };
function testFill() {
  const b = testB(), bosses = Math.floor((startWaveOf() - 1) / 5); b.sk = {}; b.st = {}; b.fus = {};
  withTestHero(() => {
    P.lv = testLv();
    for (let n = P.lv - 1; n > 0; n--) {
      const cs = rollCards(), v = k => k.r + (k.kind === 'skill' ? (P.sk[k.c.id] ? 3 : 1.5) : FILL_HIT[k.c.id] || 0); if (!cs.length) break;
      const k = cs.reduce((a, c) => v(c) > v(a) ? c : a); applyCard(k);
      if (k.kind === 'stat') (b.st[k.c.id] = b.st[k.c.id] || [0, 0, 0, 0, 0])[k.r]++;
    }
    let chest = bosses * 3;   // three rewards a chest on average, an evolution first
    for (const s of SKILLS) if (chest > 0 && canEvolve(s)) { P.sk[s.id].evo = true; chest--; }
    for (const f of FUSIONS) if (chest > 0 && canFuse(f)) { b.fus[f.id] = 1; chest--; }
    for (const id in P.sk) b.sk[id] = P.sk[id].evo ? EVO : P.sk[id].lv;
  });
  b.rel = Object.fromEntries([...drawLots(RELICS, Math.floor(startWaveOf() / 5) - 1), ...drawLots(HABITS.filter(k => k.h !== P.char), bosses - 4)]);
}
const drawLots = (l, n) => l.map(k => [Math.random(), k.id]).sort((p, q) => p[0] - q[0]).slice(0, Math.max(0, n)).map(p => [p[1], 1]);
function openTest(from) { TEST.from = from; TEST.page = 0; TEST.foc = 'start'; state = 'test'; testLook(); }
function testStat(id, d) {
  const t = testSave(), a = testB().st[id] = testB().st[id] || [0, 0, 0, 0, 0];
  if (d > 0) { if (!TEST.view.st[id].full) a[t.r] = Math.min(999, a[t.r] + t.n); return; }
  // taken off: the rarity picked above first, then the rarest left
  for (let n = t.n; n > 0; n--) { const r = a[t.r] ? t.r : a.findLastIndex(v => v > 0); if (r < 0) break; a[r]--; }
}
const testSum = a => (a || []).reduce((s, v) => s + v, 0);
const testStep = (list, at, d) => list[(at + d + list.length) % list.length];
function testGo(id) {
  const t = testSave(), b = testB(), [k, x] = id.split(':'), n = +x;
  if (k === 'back') { persist(); state = TEST.from; return; }
  if (k === 'start') { persist(); startRun(); return; }
  if (k === 'wave') { const s = Math.max(2, startWaveOf()); SAVE.startWave = clamp(s + n, 2, START_MAX); }
  if (k === 'lv') b.lv = clamp(testLv() + n, 1, TEST_LV);
  if (k === 'fit') b.lv = 0;
  if (k === 'nm') b.nm = clamp(testNames() + n, 0, NAMES_MAX);
  if (k === 'hero') { const l = CHARS.filter(c => c.ready && SAVE.chars[c.id]); SAVE.char = testStep(l, l.indexOf(curChar()), n).id; }
  if (k === 'wpn') { const s = gachaSave(), l = WEAPONS.filter(w => s.owned[w.id]); s.eq = testStep(l, l.findIndex(w => w.id === s.eq), n).id; }
  if (k === 'slot') testSlot(n);
  if (k === 'rar') t.r = n;
  if (k === 'num') t.n = n;
  if (k === 'evoAll') for (const s of SKILLS) b.sk[s.id] = EVO;
  if (k === 'skNone') b.sk = {};
  if (k === 'stNone') b.st = {};
  if (k === 'none') { b.sk = {}; b.st = {}; b.lv = 0; b.nm = 0; b.ar = ''; b.rel = {}; b.fus = {}; }
  if (k === 'page') TEST.page = n;
  if (k === 'ar') b.ar = x;
  if (k === 'rel' || k === 'fus') { const o = b[k] = b[k] || {}; if (o[x]) delete o[x]; else o[x] = 1; }
  if (k === 'relAll') b.rel = Object.fromEntries([...RELICS, ...HABITS].map(q => [q.id, 1]));
  if (k === 'relNone') b.rel = {};
  if (k === 'fusAll') b.fus = Object.fromEntries(FUSIONS.map(q => [q.id, 1]));
  if (k === 'fusNone') b.fus = {};
  if (k === 'fill') testFill();
  if (k === 'sk') { if (b.sk[x] === EVO) delete b.sk[x]; else b.sk[x] = EVO; }        // the cell itself: all or nothing
  if (k === 'sk+') b.sk[x] = Math.min(EVO, Math.max(b.sk[x] || 0, TEST.view.sk[x] ? TEST.view.sk[x].lv : 0) + 1);
  if (k === 'sk-' && b.sk[x] && !--b.sk[x]) delete b.sk[x];
  if (k === 'st' || k === 'st+') testStat(x, 1);
  if (k === 'st-') testStat(x, -1);
  testLook();
}
function updateTest() {
  if (navBack()) { SFX.ui(); return testGo('back'); }
  const R = TEST.rows, r = Math.max(0, R.findIndex(l => l.includes(TEST.foc))), l = R[r] || [], c = l.indexOf(TEST.foc);
  if (l.length) {
    if (navLeft()) { TEST.foc = l[(c + l.length - 1) % l.length]; SFX.hover(); }
    if (navRight()) { TEST.foc = l[(c + 1) % l.length]; SFX.hover(); }
    const v = (navDown() ? 1 : 0) - (navUp() ? 1 : 0);
    if (v) { const x = TEST.cx[TEST.foc] || 0; TEST.foc = R[(r + v + R.length) % R.length].reduce((a, i) => Math.abs(TEST.cx[i] - x) < Math.abs(TEST.cx[a] - x) ? i : a); SFX.hover(); }
  }
  const b = clickedBtn(); if (b) return testGo(b);
  const k = TEST.foc.split(':'), cell = k[0] === 'sk' || k[0] === 'st';
  if (navOk()) { SFX.ui(); testGo(cell ? `${k[0]}+:${k[1]}` : TEST.foc); } else if (cell && hit('KeyX', 'Backspace')) { SFX.ui(); testGo(`${k[0]}-:${k[1]}`); }
}
// ---- drawing: one button list per row, so the arrows walk over exactly what is on the screen
function drawTest() {
  const t = testSave(), b = testB(), V = TEST.view, sw = startWaveOf(), lv = testLv(), kb = !PTR.on && !TOUCH.on, rows = [];
  let row; const line = () => rows.push(row = []), reg = (id, x, w) => { row.push(id); TEST.cx[id] = x + w / 2; };
  const btn = (id, x, y, w, h, s, on = true) => { reg(id, x, w); uiButton(id, x, y, w, h, s, on, null, kb && TEST.foc === id); };
  // one of several: the picked one keeps a coloured rim
  const chip = (id, x, y, w, s, on, col = PAL.candle) => {
    reg(id, x, w); const f = kb && TEST.foc === id || PTR.on && inRect([x, y, w, 26], mx, my);
    pframe(x, y, w, 26, { edge: on ? col : f ? PAL.candle0 : PAL.iron, hi: on ? col : PAL.iron2, fill: on || f ? PAL.stone3 : PAL.ink2 });
    setFont(12, 700); ptext(s, x + w / 2, y + 18, on ? PAL.bone2 : PAL.bone0, { align: 'center', sh: PAL.ink }); uiBtns.push({ id, x, y, w, h: 26, on: true });
  };
  const lab = (s, x, y) => { setFont(15, 700); return ptext(s, x, y, PAL.bone, { sh: PAL.ink }); };
  const val = (s, x, y, col = PAL.bone2) => { setFont(15, 700); ptext(s, x, y, col, { align: 'center', sh: PAL.ink }); };
  const skN = SKILLS.reduce((s, k) => s + Math.max(0, Math.min(5, b.sk[k.id] || 0) - (V.own[k.id] || 0)), 0), stN = CARDS.reduce((s, c) => s + testSum(b.st[c.id]), 0);
  menuBackdrop(0.86);
  screenHeader('테스트 준비', `고른 카드 ${skN + stN}장, 이 레벨의 보통 판은 ${lv - 1}장`);
  // ---- wave, level, hero, weapon, setup
  line(); lab('웨이브', 312, 50);
  [-50, -10, -1, 1, 10, 50].forEach((n, i) => btn('wave:' + n, [360, 402, 444, 514, 552, 594][i], 28, Math.abs(n) > 1 ? 38 : 34, 34, (n > 0 ? '+' : '') + n, n > 0 ? sw < START_MAX : sw > 2)); val(sw, 496, 51);
  lab('레벨', 652, 50);
  btn('lv:-10', 704, 28, 42, 34, '-10', lv > 1); btn('lv:-1', 750, 28, 34, 34, '-1', lv > 1); val(lv, 814, 51); btn('lv:1', 844, 28, 34, 34, '+1', lv < TEST_LV); btn('lv:10', 882, 28, 42, 34, '+10', lv < TEST_LV);
  btn('fit', 932, 28, 128, 34, '웨이브에 맞추기', !!b.lv);
  lab('구성', 1108, 50);
  line(); lab('캐릭터', 312, 94);
  btn('hero:-1', 384, 72, 34, 34, '<'); val(curChar().name, 494, 95); btn('hero:1', 570, 72, 34, 34, '>');
  lab('무기', 652, 94); const wd = WPN_BY[gachaSave().eq] || WPN_BY.reaper;
  btn('wpn:-1', 704, 72, 34, 34, '<'); val(wd.name, 814, 95); btn('wpn:1', 890, 72, 34, 34, '>');
  setFont(12, 700); ptext(`${GRADES[wd.g].id} 등급`, 936, 94, PAL.bone0, { sh: PAL.ink });
  [0, 1, 2].forEach(i => chip('slot:' + i, 1108 + i * 44, 76, 40, String(i + 1), t.slot === i));
  if (TEST.page) drawTestKeep(line, btn, chip, lab, reg, kb); else {
  // ---- skills: a press on the cell evolves it or takes it out, - and + go one level at a time
  line(); lab(`기술 ${V.n}개`, 44, 142); setFont(12, 400); ptext(TOUCH.on || PTR.on ? '칸을 누르면 진화, 다시 누르면 빼기' : '', 150, 141, PAL.bone0);
  // what a run from wave 1 would have in the ledger by now: without it a hero put into wave 150 kills half as
  // much in the same time (the biggest hit is no smaller: what does not die piles up more poison)
  const nm = testNames(), led = V.sk.ledger; lab('살생부 이름', 470, 142);
  btn('nm:-100', 562, 122, 48, 28, '-100', !!led && nm > 0); btn('nm:-10', 614, 122, 40, 28, '-10', !!led && nm > 0); val(led ? nm + '명' : '-', 696, 142); btn('nm:10', 738, 122, 40, 28, '+10', !!led && nm < NAMES_MAX); btn('nm:100', 782, 122, 48, 28, '+100', !!led && nm < NAMES_MAX);
  setFont(12, 700); ptext(led ? '피해 ' + mulTxt(ledgerMul(led, nm)) : '', 842, 141, PAL.bone0, { sh: PAL.ink });
  btn('evoAll', 1018, 122, 110, 28, '전부 진화'); btn('skNone', 1136, 122, 100, 28, '전부 빼기', !!Object.keys(b.sk).length);
  const cell = (id, x, y, w, h, on, minus, plus, draw) => {
    const f = kb && TEST.foc === id; reg(id, x, w);
    pframe(x, y, w, h, { edge: f ? PAL.candle0 : on ? PAL.bone0 : PAL.iron, hi: f ? PAL.candle : on ? PAL.bone0 : PAL.iron2, fill: f ? PAL.stone3 : on ? PAL.stone2 : PAL.ink2 });
    well(x + 8, y + px2(h / 2) - 20, 40, 40); draw(x + 28, y + px2(h / 2), x + 56);
    const [k, i] = id.split(':'); uiButton(`${k}-:${i}`, x + w - 74, y + h - 38, 32, 32, '-', minus); uiButton(`${k}+:${i}`, x + w - 40, y + h - 38, 32, 32, '+', plus);
    uiBtns.push({ id, x, y, w, h, on: true });
  };
  SKILLS.forEach((s, i) => {
    if (i % 6 === 0) line();
    const own = V.sk[s.id], evo = own && own.evo;
    cell('sk:' + s.id, 44 + i % 6 * 200, 156 + (i / 6 | 0) * 70, 192, 62, !!own, !!b.sk[s.id], !evo, (ix, iy, tx) => {
      ctx.globalAlpha = own ? 1 : 0.45; drawIcon(s.id, s.ic, ix, iy, 32, '#fff'); ctx.globalAlpha = 1;
      setFont(12, 700); ptext(s.name, tx, iy - 12, own ? PAL.bone2 : PAL.bone0, { sh: PAL.ink });
      ptext(evo ? '진화' : own ? `Lv${own.lv}` : '없음', tx, iy + 16, evo ? PAL.flame : own ? PAL.bone : PAL.iron2, { sh: PAL.ink });
    });
  });
  // ---- stat cards: the rarity and the number picked here go on with every +
  line(); lab(`능력치 카드 ${stN}장`, 44, 390);
  RAR.forEach((r, i) => chip('rar:' + i, 640 + i * 54, 371, 50, r.name, t.r === i, r.col));
  TEST_N.forEach((n, i) => chip('num:' + n, 930 + i * 62, 371, 58, `${n}장씩`, t.n === n));
  btn('stNone', 1136, 370, 100, 28, '전부 빼기', stN > 0);
  CARDS.forEach((c, i) => {
    if (i % 5 === 0) line();
    const n = testSum(b.st[c.id]), o = V.st[c.id];
    cell('st:' + c.id, 44 + i % 5 * 240, 404 + (i / 5 | 0) * 76, 232, 68, n > 0, n > 0, !o.full, (ix, iy, tx) => {
      drawIcon(c.id, c.ic, ix, iy, 32, '#fff');
      setFont(12, 700); const nw = ptext(c.name, tx, iy - 14, n ? PAL.bone2 : PAL.bone0, { sh: PAL.ink }); if (n) ptext(`${n}장`, tx + nw + 8, iy - 14, PAL.candle, { sh: PAL.ink });
      setFont(12, 400); ptext(o.lab, tx, iy + 5, PAL.bone0, { sh: PAL.ink }); ptext(o.full ? `${o.val} 최대` : o.val, tx, iy + 23, n ? PAL.bone2 : PAL.bone0, { sh: PAL.ink });
    });
  });
  }
  const more = testOn('rel').length + testOn('fus').length, any = skN + stN + more > 0 || !!b.lv || !!b.ar || testNames() > 0;
  line(); btn('back', 44, 650, 110, 44, '뒤로'); btn('fill', 164, 650, 140, 44, '알아서 채우기'); btn('none', 314, 650, 124, 44, '모두 비우기', any);
  btn('page:' + (1 - TEST.page), W - 484, 650, 230, 44, TEST.page ? '기술과 능력치' : `장소와 유품${more ? ` ${more}` : ''}`); btn('start', W - 244, 650, 200, 44, '출격');
  TEST.rows = rows;
  hintRow([['WASD', '이동'], ['Enter', '선택, 더하기'], ['X', '빼기'], ['Esc', '뒤로']], 617, 674, 11);
}
// ---- the second page: where, what is carried, what is fused. A press switches one on or off
function drawTestKeep(line, btn, chip, lab, reg, kb) {
  const b = testB(), ar = b.ar || '';
  line(); lab('장소', 44, 142); [['', '아무 데나'], ...AREAS.map(a => [a.id, a.name]), ['none', '없음']].forEach(([id, s], i) => chip('ar:' + id, 100 + i * 138, 122, 130, s, ar === id));
  const cell = (id, x, y, w, h, on, name, txt, draw) => {
    const f = kb && TEST.foc === id || PTR.on && inRect([x, y, w, h], mx, my); reg(id, x, w);
    pframe(x, y, w, h, { edge: on ? PAL.candle : f ? PAL.candle0 : PAL.iron, hi: on ? PAL.candle : PAL.iron2, fill: on || f ? PAL.stone3 : PAL.ink2 });
    well(x + 8, y + px2(h / 2) - 20, 40, 40); ctx.globalAlpha = on ? 1 : 0.5; draw(x + 28, y + px2(h / 2)); ctx.globalAlpha = 1;
    setFont(12, 700); ptext(name, x + 56, y + 19, on ? PAL.bone2 : PAL.bone0, { sh: PAL.ink }); setFont(12, 400); plines(wrapLines(txt, w - 64).slice(0, 2), x + 56, y + 37, on ? PAL.bone : PAL.bone0, 17, { sh: PAL.ink });
    uiBtns.push({ id, x, y, w, h, on: true });
  };
  const rel = b.rel || {}, fus = b.fus || {};
  line(); lab(`유품과 버릇 ${testOn('rel').length}개`, 44, 184); btn('relAll', 1018, 164, 110, 28, '전부 챙기기'); btn('relNone', 1136, 164, 100, 28, '전부 빼기', !!testOn('rel').length);
  [...RELICS, ...HABITS].forEach((k, i) => { if (i % 5 === 0) line(); cell('rel:' + k.id, 44 + i % 5 * 240, 200 + (i / 5 | 0) * 70, 232, 62, !!rel[k.id], k.name, k.txt, (x, y) => drawIcon(k.ic, '', x, y, 32, '#fff')); });
  line(); lab(`합체 ${testOn('fus').length}개`, 44, 508); setFont(12, 400); ptext('재료 기술 둘도 진화 상태로 포함', 130, 507, PAL.bone0); btn('fusAll', 1018, 488, 110, 28, '전부 합체'); btn('fusNone', 1136, 488, 100, 28, '전부 빼기', !!testOn('fus').length);
  FUSIONS.forEach((q, i) => { if (i % 3 === 0) line(); cell('fus:' + q.id, 44 + i % 3 * 400, 524 + (i / 3 | 0) * 60, 392, 54, !!fus[q.id], `${q.name} (${SK_BY[q.a].name} + ${SK_BY[q.b].name})`, q.desc, (x, y) => { drawIcon(q.a, SK_BY[q.a].ic, x - 6, y, 26, '#fff'); drawIcon(q.b, SK_BY[q.b].ic, x + 9, y + 6, 20, '#fff'); }); });
}
