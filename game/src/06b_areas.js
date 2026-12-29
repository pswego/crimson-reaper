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
    rule: '적이 질긴 대신 회복 구슬이 자주 나온다.', num: '적 체력 +12%, 회복 구슬 2.5배', set: { hp: 1.12, boss: 1.12, orb: 0.1 } },
  { id: 'forge', name: '대장간 휴게실', mat: '대장간', cards: ['heat', 'armor', 'kb'], floor: 0, props: [4, 1, 4],
    rule: '맞으면 더 아프다. 대신 3타가 더 세다.', num: '받는 피해 +15%, 내 3타 피해 +25%', set: { hurt: 1.15, fin: 1.25 } },
  { id: 'clock', name: '고장 난 시계방', mat: '시계방', cards: ['aspd', 'spd', 'comboT'], floor: 1, props: [5, 6, 4],
    rule: '적의 걸음이 빨라지고 대시가 일찍 돌아온다.', num: '적 이동 속도 +12%, 대시 대기 -25%', set: { spd: 1.12, dash: 0.75 } },
  { id: 'gallows', name: '처형장 대기실', mat: '처형장', cards: ['crit', 'critDmg', 'rage'], floor: 2, props: [10, 9, 10],
    rule: '엘리트가 두 배로 줄을 선다.', num: '엘리트 2배, 한 마리가 주는 경험치와 혼석은 3분의 2', set: { elite: 2, eliteTo: 0.2, drop: 2 / 3, stE: 2 / 3 } },
  { id: 'files', name: '명부 창고', mat: '명부 창고', cards: ['area', 'magnet', 'xp'], floor: 3, props: [12, 13, 14],
    rule: '불 뿜는 해골이 많이 산다. 배울 것도 많다.', num: '해골이 더 자주 나온다. 경험치 +20%', set: { skull: 0.2, xp: 1.2 } },
];
const AREA_BY = Object.fromEntries(AREAS.map(a => [a.id, a]));
const RULES = [
  { id: 'cut', name: '인원 감축', num: '적 체력 +40%, 적 수 -25%', set: { hp: 1.4, n: 0.75 } },
  { id: 'hire', name: '엘리트 우대 채용', num: '엘리트 비율 10%에서 18%, 적 수 -15%, 엘리트 혼석 2배', set: { elite: 1.8, eliteTo: 0.18, n: 0.85, stE: 2 } },
  { id: 'risk', name: '위험 수당', num: '받는 피해 +20%, 웨이브 혼석 +40%', set: { hurt: 1.2, stW: 1.4 } },
  { id: 'early', name: '조기 출근', num: '광란이 5초 일찍, 경험치 +15%', set: { rage: 5, xp: 1.15 } },
  { id: 'bonus', name: '보스 성과급', num: '보스 체력 +30%, 보스 혼석 3배', set: { boss: 1.3, stB: 3 } },
  { id: 'kit', name: '구급함 철수', num: '웨이브 회복량 -50%, 회복 구슬은 체력 25', set: { heal: 0.5, orbH: 25 } },
  { id: 'over', name: '야근 수당', num: '적 이동 속도 +15%, 콤보 피해 한도 60%에서 80%', set: { spd: 1.15, heat: 0.8 } },
  { id: 'shift', name: '격일 근무', num: '홀수 웨이브 적 수 +15%, 짝수 웨이브 -30%', set: { odd: 1.15, even: 0.7 } },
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
function areaPic(a, x, y, w, h) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const T = floorSets[a.floor]; for (let j = 0; j * 120 < h; j++) for (let i = 0; i * 120 < w; i++) ctx.drawImage(T[tileHash(i + a.floor * 7, j + 3) % T.length], x + i * 120, y + j * 120, 120, 120);
  if (PROP_ART) {
    ctx.translate(x + w / 2, y + h - 14); ctx.scale(cam.zoom, cam.zoom);
    for (const [k, px] of [[a.props[0], -88], [a.floor * 4 + 3, 0], [a.props[1], 88]]) { pxEllipse(px, 0, PROP2.base[k] + 6, (PROP2.base[k] + 6) * 0.3, 'rgba(0,0,0,0.45)', ATLAS_PX); drawA(atlasImg, 'prop2', k, px, 0, 1); }
  }
  ctx.restore();
}
function drawAreaCard(o, i, n) {
  const u = areaUI, a = o.a, r = o.r || a, sel = u.sel === i, [x, y0] = areaRect(i, n), y = y0 - (sel ? 4 : 0), cx = x + PLW / 2;
  if (u.picked >= 0 && u.picked !== i) return;
  pframe(x, y, PLW, PLH, { edge: sel ? PAL.candle : PAL.iron, hi: sel ? PAL.flame : PAL.iron2, fill: PAL.stone });
  well(x + 16, y + 16, PLW - 32, 144); areaPic(a, x + 18, y + 18, PLW - 36, 140);
  setFont(24, 700); ptext(a.name, cx, y + 192, PAL.bone2, { align: 'center', sh: PAL.ink });
  // the rule: a sentence for the place's own, the name for a house rule, then the numbers
  setFont(15, 400); ptext(o.r ? `사규: ${o.r.name}` : a.rule, cx, y + 218, o.r ? PAL.candle : PAL.bone2, { align: 'center', sh: PAL.ink });
  setFont(12, 400); const nl = descLines(r.num, PLW - 28); nl.forEach((t, j) => ptext(t, cx, y + 238 + j * 16, PAL.bone, { align: 'center' }));
  divider(cx, y + 264, PLW - 48);
  setFont(12, 700); ptext('레벨 업마다 이 중 하나는 확정', cx, y + 286, PAL.bone0, { align: 'center' });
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
  setFont(12, 700); ptext(`${who.name}의 소지품, 넷째 웨이브`, x + 76, ry + 20, PAL.candle, { sh: PAL.ink });
  well(x + 24, ry + 8, 44, 44);
  if (o.k) { keepIcon(o.k, x + 46, ry + 30, 32); setFont(15, 700); ptext(o.k.name, x + 76, ry + 38, PAL.bone2, { sh: PAL.ink }); setFont(12, 400); ptext(o.k.txt, x + 76, ry + 55, PAL.bone); }
  else { drawIcon('xp', '', x + 46, ry + 30, 32, '#fff'); setFont(15, 700); ptext('전설 재료 카드', x + 76, ry + 38, RAR[4].col, { sh: PAL.ink }); }
  setFont(15, 400); ptext(String(i + 1), x + PLW - 20, y + PLH - 14, sel ? PAL.bone2 : PAL.bone0, { align: 'center' });
}
function drawArea() {
  const u = areaUI; if (!u) return;
  ctx.fillStyle = 'rgba(6,6,8,0.78)'; ctx.fillRect(0, 0, W, H);
  setFont(36, 700); ptext('다음 구역', W / 2, 74, PAL.flame, { align: 'center', out: PAL.ink, sh: PAL.candle0, k: 3 });
  setFont(15, 400); ptext(wave >= FINAL_WAVE ? '사규가 바뀌었다. 다음 보스까지 있을 곳' : '다음 보스까지 있을 곳', W / 2, 106, PAL.bone, { align: 'center', sh: PAL.ink });
  u.opts.forEach((o, i) => drawAreaCard(o, i, u.opts.length));
  if (u.t > u.lock && u.picked < 0) hintRow([['1-2', '바로 선택'], ['A/D', '이동'], ['Enter', '선택']], W / 2, H - 26, 11);
}
