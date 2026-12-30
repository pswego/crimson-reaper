"use strict";
// ================================================================ where the next five waves are fought (docs/design/plan.md, 2026-12-29)
// After a boss chest the player picks one of two places. A place has its own floor, one rule that cuts both ways, and three stat cards
// that turn up far more often there: one of the cards of every level-up comes from them. Until then an evolution was luck (its card in
// 7 to 10 of 100 level-ups, now in about 35), so nobody could aim for one.
// Past wave 20 the same window hands out a house rule (RULES) with the place, stiffer both ways. Either lasts until the next boss only.
// Whatever a rule changes stands in AR; AR0 is a run without one
const AR0 = { hp: 1, boss: 1, hurt: 1, fin: 1, spd: 1, dash: 1, elite: 1, eliteTo: 0.1, drop: 1, skull: 0.12, xp: 1, n: 1, odd: 1, even: 1,
  stW: 1, stB: 1, stE: 1, orb: 0.04, orbH: 10, heal: 1, rage: 0, heat: 0.6 };
let AR = AR0;
// cards: the three that come more often. floor: FLOORS row, props: PROP2 pictures standing about (the flame is the floor's own)
const AREAS = [
  { id: 'meat', name: '푸줏간 뒷마당', mat: '푸줏간', cards: ['dmg', 'hp', 'steal'], floor: 2, props: [8, 9, 8],
    num: '적 체력 +12%, 회복 구슬 2.5배', set: { hp: 1.12, boss: 1.12, orb: 0.1 } },
  { id: 'forge', name: '대장간 휴게실', mat: '대장간', cards: ['heat', 'armor', 'kb'], floor: 0, props: [4, 1, 4],
    num: '받는 피해 +15%, 3타 피해 +25%', set: { hurt: 1.15, fin: 1.25 } },
  { id: 'clock', name: '고장 난 시계방', mat: '시계방', cards: ['aspd', 'spd', 'comboT'], floor: 1, props: [5, 6, 4],
    num: '적 이동 속도 +12%, 대시 쿨타임 -25%', set: { spd: 1.12, dash: 0.75 } },
  { id: 'gallows', name: '처형장 대기실', mat: '처형장', cards: ['crit', 'critDmg', 'rage'], floor: 2, props: [10, 9, 10],
    num: '엘리트 수 2배, 엘리트 경험치와 혼석 -33%', set: { elite: 2, eliteTo: 0.2, drop: 2 / 3, stE: 2 / 3 } },
  { id: 'files', name: '명부 창고', mat: '명부 창고', cards: ['area', 'magnet', 'xp'], floor: 3, props: [12, 13, 14],
    num: '해골 비율 12%에서 20%로 증가, 경험치 +20%', set: { skull: 0.2, xp: 1.2 } },
];
const AREA_BY = Object.fromEntries(AREAS.map(a => [a.id, a]));
const RULES = [
  { id: 'cut', name: '인원 감축', num: '적 체력 +40%, 적 수 -25%', set: { hp: 1.4, n: 0.75 } },
  { id: 'hire', name: '엘리트 우대 채용', num: '엘리트 비율 10%에서 18%로 증가, 적 수 -15%, 엘리트 혼석 2배', set: { elite: 1.8, eliteTo: 0.18, n: 0.85, stE: 2 } },
  { id: 'risk', name: '위험 수당', num: '받는 피해 +20%, 웨이브 혼석 +40%', set: { hurt: 1.2, stW: 1.4 } },
  { id: 'early', name: '조기 출근', num: '광란 5초 일찍 시작, 경험치 +15%', set: { rage: 5, xp: 1.15 } },
  { id: 'bonus', name: '보스 성과급', num: '보스 체력 +30%, 보스 혼석 3배', set: { boss: 1.3, stB: 3 } },
  { id: 'kit', name: '구급함 철수', num: '웨이브 회복량 -50%, 회복 구슬 회복량 10에서 25로 증가', set: { heal: 0.5, orbH: 25 } },
  { id: 'over', name: '야근 수당', num: '적 이동 속도 +15%, 콤보 피해 한도 60%에서 80%로 증가', set: { spd: 1.15, heat: 0.8 } },
  { id: 'shift', name: '격일 근무', num: '홀수 웨이브 적 수 +15%, 짝수 웨이브 적 수 -30%', set: { odd: 1.15, even: 0.7 } },
];
const RULE_BY = Object.fromEntries(RULES.map(r => [r.id, r]));
const areaNow = () => run && run.area ? AREA_BY[run.area] : null;
// the place and, past wave 20, the house rule in force; without an id back to the plain crypt
function areaSet(id, rule) {
  run.area = id || ''; run.rule = rule || '';
  AR = { ...AR0, ...(rule ? RULE_BY[rule].set : id ? AREA_BY[id].set : {}) };
  AR.hp *= dz('hp') || 1; AR.boss *= dz('hp') || 1;   // the weekday (10n_duty.js)
  if (id) (run.areas = run.areas || []).push(id);
}
// enemies of a wave, x this
const areaCount = w => AR.n * (w % 5 ? w % 2 ? AR.odd : AR.even : 1);
// the skills in hand that a place's cards would evolve
const areaFor = card => SKILLS.filter(s => s.evoCard === card && P.sk[s.id] && !P.sk[s.id].evo).sort((a, b) => P.sk[b.id].lv - P.sk[a.id].lv);
const areaFits = a => a.cards.filter(c => areaFor(c).length && (P.cnt[c] || 0) < 3).length;
// two places not seen yet in this run (past wave 20 only the last one is left out); one of them has a card for a skill in hand
function areaDeal() {
  const seen = run.areas || [], late = wave >= FINAL_WAVE;
  let pool = AREAS.filter(a => late ? a.id !== run.area : !seen.includes(a.id));
  if (pool.length < 2) pool = AREAS.filter(a => a.id !== run.area);
  const fit = pool.filter(areaFits), a = pick(fit.length ? fit : pool), b = pick(pool.filter(x => x !== a));
  const two = Math.random() < 0.5 ? [a, b] : [b, a];
  if (!late) return two.map(a => ({ a, r: null, k: areaRelic(a) }));
  const rs = RULES.filter(r => r.id !== run.rule), r1 = pick(rs), r2 = pick(rs.filter(r => r !== r1));
  return two.map((a, i) => ({ a, r: i ? r2 : r1, k: areaRelic(a) }));
}
let areaUI = null;
function openArea() {
  run.areaDue = 0;
  areaUI = { t: 0, opts: areaDeal(), sel: 0, picked: -1, pickT: 0, lock: TOUCH.stick || Object.keys(TOUCH.btn).length ? 0.9 : 0.5 };
  state = 'area'; SFX.lvl();
}
const PLW = 352, PLH = 500;
const areaRect = (i, n) => [px2(W / 2 - (n * PLW + (n - 1) * 36) / 2 + i * (PLW + 36)), 124];
const areaAt = (x, y) => areaUI.opts.findIndex((o, i) => { const [cx, cy] = areaRect(i, areaUI.opts.length); return x >= cx && x <= cx + PLW && y >= cy && y <= cy + PLH; });
function updateArea(dt) {
  const u = areaUI, n = u.opts.length; u.t += dt;
  if (u.picked >= 0) {
    if ((u.pickT += dt) < 0.35) return;
    const o = u.opts[u.picked];
    areaSet(o.a.id, o.r && o.r.id); run.relicNext = o.k ? o.k.id : '';
    areaUI = null; state = 'play'; if (!SIM) transT = 0.32;   // the floor changes behind a short dark
    P.inv = Math.max(P.inv, afterWindowInv()); P.buf = 0; P.sbuf = 0;
    if (waveState === 'clear') waveTimer = Math.max(waveTimer, 2.5);
    banner = { text: o.a.name, sub: (o.r || o.a).num, t: 0, dur: 2.4 };
    return;
  }
  const hv = areaAt(mx, my), was = u.sel;
  if (mouseMoved && hv >= 0) u.sel = hv;
  if (u.t < u.lock) return;
  if (hit('KeyA', 'ArrowLeft')) u.sel = (u.sel + n - 1) % n;
  if (hit('KeyD', 'ArrowRight')) u.sel = (u.sel + 1) % n;
  if (u.sel !== was) SFX.hover();
  let p = -1;
  for (let i = 0; i < n; i++) if (hit('Digit' + (i + 1), 'Numpad' + (i + 1))) p = i;
  if (lvHit('Enter', 'NumpadEnter', 'Space')) p = u.sel;
  if (hv >= 0 && lvHit('Mouse0')) p = hv;
  if (p >= 0) { u.picked = u.sel = p; u.pickT = 0; SFX.pick(); }
}
// the simulator's choice: the place that helps the skills in hand most, the better developed ones first
const areaScore = a => a.cards.reduce((s, c) => s + areaFor(c).reduce((t, k) => t + ((P.cnt[c] || 0) < 3 ? P.sk[k.id].lv + (P.cnt[c] || 0) : 0), 0), 0) + Math.random();
function areaBot() { const u = areaUI; if (u && u.picked < 0 && u.t > u.lock) pressed['Digit' + (areaScore(u.opts[0].a) >= areaScore(u.opts[1].a) ? 1 : 2)] = true; }
// ---- drawing
// a look into the place: its floor and what stands there, at the size of the field
// what stands in each place, painted by hand here in texels and baked once: until 2026-12-30 the cards showed any pillar and any pot
const SCENE = {
  meat: (r, o) => {   // a rail with a ham, a side of ribs and an empty hook, the block under it
    r(4, 2, 62, 4, '#5a4e44'); r(4, 2, 62, 1, '#a08662'); r(4, 5, 62, 1, '#423934'); r(6, 6, 4, 56, '#423934'); r(6, 6, 1, 56, '#796755'); r(60, 6, 4, 56, '#423934'); r(60, 6, 1, 56, '#796755');
    for (const x of [18, 35, 51]) for (let y = 6; y < 13; y += 2) r(x, y, 1, 1, '#b3b9d1');
    o(19, 29, 7, 11, '#8e5252'); o(18, 28, 6, 10, '#ba756a'); o(16, 26, 3, 6, '#e9b5a3'); r(17, 12, 3, 8, '#8e5252'); r(17, 12, 1, 8, '#ba756a'); r(16, 38, 3, 6, '#e4d2aa'); r(15, 43, 5, 2, '#e4d2aa'); r(19, 36, 5, 2, '#5b3138');
    r(29, 13, 13, 27, '#b4202a'); r(29, 13, 2, 27, '#df3e23'); r(41, 15, 2, 23, '#73172d'); for (let y = 16; y < 39; y += 4) { r(31, y, 11, 2, '#e4d2aa'); r(31, y + 1, 11, 1, '#c7b08b'); } r(33, 40, 7, 2, '#73172d');
    r(51, 13, 1, 5, '#b3b9d1'); r(52, 18, 1, 3, '#b3b9d1'); r(48, 21, 5, 1, '#8b93af'); r(47, 18, 1, 3, '#b3b9d1');
    r(22, 49, 28, 5, '#c7b08b'); r(22, 53, 28, 9, '#796755'); r(22, 53, 2, 9, '#a08662'); r(48, 53, 2, 9, '#5a4e44'); r(28, 49, 9, 1, '#b4202a'); r(25, 51, 5, 1, '#b4202a');
    r(38, 41, 12, 7, '#b3b9d1'); r(38, 41, 12, 1, '#ffffff'); r(38, 47, 12, 2, '#6d758d'); r(33, 42, 5, 3, '#71413b');
  },
  forge: (r, o) => {   // the forge mouth, the anvil on its stump, a hammer left on it
    r(2, 8, 30, 54, '#3d3d3d'); for (let y = 8; y < 62; y += 6) { r(2, y, 30, 1, '#272727'); for (let x = 2 + (y / 6 % 2 | 0) * 5; x < 32; x += 10) r(x, y, 1, 6, '#272727'); } r(2, 8, 30, 2, '#5d5d5d'); r(8, 0, 18, 8, '#3d3d3d'); r(8, 0, 2, 8, '#5d5d5d');
    o(17, 36, 11, 13, '#141013'); r(6, 36, 23, 14, '#141013'); r(7, 44, 21, 6, '#b4202a'); r(9, 42, 17, 5, '#fa6a0a'); r(12, 38, 4, 6, '#f9a31b'); r(18, 35, 4, 9, '#f9a31b'); r(19, 38, 2, 6, '#fef3c0'); r(13, 41, 2, 3, '#ffd541'); r(23, 40, 2, 4, '#ffd541');
    r(42, 48, 22, 14, '#71413b'); r(42, 48, 2, 14, '#bb7547'); r(42, 48, 22, 2, '#dba463'); r(61, 50, 3, 12, '#5b3138');
    r(38, 30, 34, 6, '#6d758d'); r(38, 30, 34, 2, '#dae0ea'); r(33, 31, 6, 3, '#8b93af'); r(30, 32, 4, 1, '#8b93af'); r(44, 36, 20, 5, '#4a5462'); r(48, 40, 13, 5, '#4a5462'); r(44, 44, 21, 4, '#6d758d'); r(44, 44, 21, 1, '#8b93af'); r(62, 30, 3, 2, '#141013');
    r(46, 21, 14, 8, '#8b93af'); r(46, 21, 14, 2, '#dae0ea'); r(58, 23, 2, 6, '#4a5462'); r(60, 24, 12, 3, '#bb7547'); r(60, 24, 12, 1, '#dba463');
  },
  clock: (r, o) => {   // a long-case clock with its door open and the hands off, two small ones that disagree
    r(24, 0, 24, 3, '#dba463'); r(22, 3, 28, 24, '#71413b'); r(22, 3, 2, 24, '#bb7547'); r(48, 3, 2, 24, '#5b3138'); o(36, 15, 10, 10, '#bb7547'); o(36, 15, 9, 9, '#e4d2aa'); o(37, 16, 7, 7, '#c7b08b');
    for (const [x, y] of [[36, 7], [44, 15], [36, 23], [28, 15]]) r(x, y, 1, 1, '#141013'); r(36, 9, 1, 7, '#141013'); r(31, 18, 5, 1, '#b4202a'); r(40, 8, 1, 6, '#796755'); r(41, 13, 1, 5, '#796755');
    r(25, 27, 22, 30, '#71413b'); r(25, 27, 2, 30, '#bb7547'); r(29, 30, 14, 24, '#141013'); r(35, 30, 1, 14, '#dba463'); o(35, 46, 3, 3, '#ffd541'); r(34, 44, 1, 1, '#fef3c0'); r(43, 30, 6, 24, '#8e5252'); r(43, 30, 1, 24, '#dba463'); r(22, 57, 28, 5, '#71413b'); r(22, 57, 28, 1, '#dba463');
    o(9, 50, 9, 9, '#4a5462'); o(9, 50, 7, 7, '#dae0ea'); r(9, 45, 1, 6, '#141013'); r(9, 50, 5, 1, '#141013'); r(4, 58, 3, 4, '#4a5462'); r(12, 58, 3, 4, '#4a5462'); r(5, 39, 9, 2, '#b3b9d1');
    o(62, 54, 7, 7, '#bb7547'); o(62, 54, 5, 5, '#e4d2aa'); r(58, 54, 5, 1, '#141013'); r(62, 54, 1, 4, '#141013'); r(68, 60, 5, 2, '#ffd541'); r(66, 58, 1, 2, '#dba463');
  },
  gallows: (r, o) => {   // the guillotine, its basket, and the bench for those who wait
    r(16, 0, 40, 5, '#5a4e44'); r(16, 0, 40, 1, '#a08662'); r(18, 5, 5, 54, '#5a4e44'); r(18, 5, 1, 54, '#a08662'); r(49, 5, 5, 54, '#5a4e44'); r(49, 5, 1, 54, '#a08662'); r(22, 5, 1, 54, '#322b28'); r(53, 5, 1, 54, '#322b28');
    r(35, 5, 1, 5, '#c7b08b'); r(24, 10, 25, 4, '#6d758d'); for (let k = 0; k < 25; k++) { r(24 + k, 14, 1, 5 + (k * 0.42 | 0), '#b3b9d1'); r(24 + k, 18 + (k * 0.42 | 0), 1, 2, '#ffffff'); } r(24, 14, 25, 1, '#dae0ea'); r(41, 25, 4, 2, '#b4202a'); r(43, 27, 1, 3, '#b4202a');
    r(23, 40, 26, 11, '#796755'); r(23, 40, 26, 1, '#c7b08b'); r(23, 45, 26, 1, '#423934'); o(36, 45, 4, 4, '#141013'); r(10, 59, 52, 3, '#423934'); r(10, 59, 52, 1, '#796755');
    r(28, 53, 17, 8, '#bb7547'); r(28, 53, 17, 1, '#dba463'); for (let x = 29; x < 45; x += 3) r(x, 55, 1, 6, '#71413b'); r(0, 50, 13, 2, '#796755'); r(1, 52, 2, 10, '#5a4e44'); r(10, 52, 2, 7, '#5a4e44');
  },
  files: (r, o) => {   // shelves of ledgers, one pulled out, a pile that never got a shelf
    r(8, 0, 56, 62, '#5b3138'); r(8, 0, 56, 2, '#bb7547'); r(8, 0, 2, 62, '#8e5252'); r(62, 0, 2, 62, '#422433'); const C = ['#73172d', '#477d85', '#796755', '#4a5462', '#b4202a', '#71413b', '#5a4e44', '#3b1725'];
    for (let s = 0; s < 4; s++) { const y = 3 + s * 15; r(10, y, 52, 13, '#141013'); let x = 11; for (let k = 0; x < 58; k++) { const q = tileHash(s * 31 + k, k * 7 + 3), bw = 3 + q % 3, bh = 9 + (q >> 3) % 4; if (!(s === 1 && k > 5 && k < 8) && !(s === 3 && k > 7)) { const c = C[(q >> 5) % 8]; r(x, y + 13 - bh, bw, bh, c); r(x, y + 13 - bh, 1, bh, '#a08662'); r(x + 1, y + 15 - bh, bw - 1, 1, '#dba463'); } x += bw + 1; } r(8, y + 13, 56, 2, '#8e5252'); r(8, y + 13, 56, 1, '#bb7547'); }
    r(33, 24, 9, 3, '#73172d'); r(33, 26, 9, 2, '#e4d2aa'); for (const [x, y, w, c] of [[48, 57, 22, '#73172d'], [50, 52, 19, '#477d85'], [47, 47, 21, '#5a4e44'], [51, 42, 16, '#b4202a']]) { r(x, y, w, 5, c); r(x + 1, y + 2, w - 2, 2, '#e4d2aa'); r(x, y, w, 1, '#a08662'); } r(55, 38, 9, 4, '#e4d2aa'); r(57, 39, 5, 1, '#796755');
  },
};
const scenePics = {};
function scenePic(id) {
  if (scenePics[id]) return scenePics[id];
  const w = 78, h = 66, c = document.createElement('canvas'), k = document.createElement('canvas'); c.width = k.width = w; c.height = k.height = h;
  const g = c.getContext('2d'), r = (x, y, a, b, col) => { g.fillStyle = col; g.fillRect(x + 2, y + 2, a, b); };
  SCENE[id](r, (cx, cy, rx, ry, col) => { for (let y = -ry; y <= ry; y++) { const q = Math.sqrt(1 - (y / (ry + 0.4)) ** 2) * rx | 0; r(cx - q, cy + y, q * 2 + 1, 1, col); } });
  // the dark line round it, as on every sprite
  const q = k.getContext('2d'); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) q.drawImage(c, dx, dy); q.globalCompositeOperation = 'source-in'; q.fillStyle = PAL.ink; q.fillRect(0, 0, w, h); q.globalCompositeOperation = 'source-over'; q.drawImage(c, 0, 0);
  return scenePics[id] = k;
}
function areaPic(a, x, y, w, h) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.imageSmoothingEnabled = false;
  const T = floorSets[a.floor]; for (let j = 0; j * 120 < h; j++) for (let i = 0; i * 120 < w; i++) ctx.drawImage(T[tileHash(i + a.floor * 7, j + 3) % T.length], x + i * 120, y + j * 120, 120, 120);
  if (PROP_ART) {
    ctx.save(); ctx.translate(x + w / 2, y + h - 10); ctx.scale(cam.zoom, cam.zoom);
    for (const [k, px] of [[a.props[0], -100], [a.floor * 4 + 3, 104]]) { pxEllipse(px, 0, PROP2.base[k] + 6, (PROP2.base[k] + 6) * 0.3, 'rgba(0,0,0,0.45)', ATLAS_PX); drawA(atlasImg, 'prop2', k, px, 0, 1); }
    ctx.restore();
  }
  const c = scenePic(a.id), px = px2(x + w / 2 - c.width), py = px2(y + h - 6 - c.height * 2); pxEllipse(x + w / 2 - 6, y + h - 10, 74, 9, 'rgba(0,0,0,0.5)'); ctx.drawImage(c, px, py, c.width * 2, c.height * 2);
  ctx.restore();
}
function drawAreaCard(o, i, n) {
  const u = areaUI, a = o.a, r = o.r || a, sel = u.sel === i, [x, y0] = areaRect(i, n), y = y0 - (sel ? 4 : 0), cx = x + PLW / 2;
  if (u.picked >= 0 && u.picked !== i) return;
  pframe(x, y, PLW, PLH, { edge: sel ? PAL.candle : PAL.iron, hi: sel ? PAL.flame : PAL.iron2, fill: PAL.stone });
  well(x + 16, y + 16, PLW - 32, 144); areaPic(a, x + 18, y + 18, PLW - 36, 140);
  setFont(24, 700); ptext(a.name, cx, y + 192, PAL.bone2, { align: 'center', sh: PAL.ink });
  // the rule: a sentence for the place's own, the name for a house rule, then the numbers
  if (o.r) { setFont(15, 700); ptext(`사규: ${o.r.name}`, cx, y + 216, PAL.candle, { align: 'center', sh: PAL.ink }); }
  const nl = r.num.split(', '); setFont(nl.length > 2 || o.r ? 12 : 15, 400); nl.forEach((t, j) => ptext(t, cx, y + (o.r ? 233 : 221) + j * (o.r ? 14 : 22), PAL.bone2, { align: 'center', sh: PAL.ink }));
  divider(cx, y + 260, PLW - 48);
  setFont(12, 700); ptext('레벨 업마다 하나는 반드시 등장', cx, y + 279, PAL.bone0, { align: 'center' });
  a.cards.forEach((id, j) => {
    const c = CARDS.find(c => c.id === id), k = areaFor(id)[0], cnt = Math.min(3, P.cnt[id] || 0), bx = px2(cx + (j - 1) * 110 - 26), by = y + 298;
    if (k) pframe(bx - 4, by - 4, 60, 60, { edge: PAL.candle, hi: PAL.flame, fill: PAL.stone3 });
    well(bx, by, 52, 52); drawIcon(id, c.ic, bx + 26, by + 26, 48, '#fff');
    // the skill in hand that this card evolves, in the corner, and how far the cards are
    if (k) { well(bx + 34, by - 12, 28, 28); drawIcon(k.id, k.ic, bx + 48, by + 2, 24, '#fff'); }
    setFont(12, 700); ptext(c.name, bx + 26, by + 74, k ? PAL.bone2 : PAL.bone0, { align: 'center', sh: PAL.ink });
    if (k) { setFont(12, 700); ptext(`진화 재료 ${cnt}/3`, bx + 26, by + 92, cnt >= 3 ? PAL.moss : PAL.candle, { align: 'center', sh: PAL.ink }); }
  });
  // what the named elite of its fourth wave carries (05d_nicks.js, 07c_relics.js)
  const who = NICKS.find(k => k.area === a.id), ry = y + 408; divider(cx, ry - 6, PLW - 48);
  setFont(12, 700); ptext(`네 번째 웨이브: ${who.name}`, x + 76, ry + 20, PAL.candle, { sh: PAL.ink });
  well(x + 24, ry + 8, 44, 44);
  if (o.k) { keepIcon(o.k, x + 46, ry + 30, 32); setFont(15, 700); ptext(`유품: ${o.k.name}`, x + 76, ry + 38, PAL.bone2, { sh: PAL.ink }); setFont(12, 400); plines(wrapText(o.k.txt, PLW - 100), x + 76, ry + 55, PAL.bone, 15); }
  else { drawIcon('xp', '', x + 46, ry + 30, 32, '#fff'); setFont(15, 700); ptext('전설 재료 카드', x + 76, ry + 38, RAR[4].col, { sh: PAL.ink }); }
  setFont(15, 400); ptext(String(i + 1), x + PLW - 20, y + PLH - 14, sel ? PAL.bone2 : PAL.bone0, { align: 'center' });
}
function drawArea() {
  const u = areaUI; if (!u) return;
  ctx.fillStyle = 'rgba(6,6,8,0.78)'; ctx.fillRect(0, 0, W, H);
  setFont(36, 700); ptext('다음 구역', W / 2, 74, PAL.flame, { align: 'center', out: PAL.ink, sh: PAL.candle0, k: 3 });
  setFont(15, 400); ptext('다음 보스까지 머물 구역', W / 2, 106, PAL.bone, { align: 'center', sh: PAL.ink });
  u.opts.forEach((o, i) => drawAreaCard(o, i, u.opts.length));
  if (u.t > u.lock && u.picked < 0) hintRow([['1-2', '바로 선택'], ['A/D', '이동'], ['Enter', '선택']], W / 2, H - 26, 11);
}
