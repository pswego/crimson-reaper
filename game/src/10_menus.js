"use strict";
// ---------------------------------------------------------------- shop
const SX = [44, 352, 660, 968], SW = 268, SY = 186, SH = 50, SG = 6, SHOP_TOP = 128, SHOP_BOT = 648;
const SHOP_HEAD = ['공격', '생존', '성장', '카드와 출격'];
const SHOP_BAR = [['back', '뒤로'], ['refundAll', '전액 환불'], ['start', '출격']];
const shopCols = () => [0, 1, 2, 3].map(c => UPG.filter(u => u.col === c));
// column panel heights follow their content; the shorter columns leave room for the detail panel below them
const shopColH = n => SY - SHOP_TOP + n * (SH + SG) - SG + 16;
function shopDetailRect() {
  const cols = shopCols(), longest = Math.max(...cols.map(c => c.length));
  const short = [0, 1, 2, 3].filter(c => cols[c].length < longest);
  const span = short.length ? short : [1, 2, 3];
  const c0 = Math.min(...span), c1 = Math.max(...span);
  const y = SHOP_TOP + Math.max(...span.map(c => shopColH(cols[c].length))) + 12;
  return { x: SX[c0] - 10, y, w: SX[c1] + SW + 10 - (SX[c0] - 10), h: Math.max(96, SHOP_BOT - y), cols: span };
}
// effect text without the item name repeated in front ('공격력 +4%' -> '+4%')
function upEff(u, v) {
  const s = u.fmt(v);
  return s.startsWith(u.name + ' ') ? s.slice(u.name.length + 1) : s;
}
function upReq(u) { return u.req ? u.req[Math.min(rk(u.id), u.req.length - 1)] : 0; }
function openShop(from) {
  shop = { from, c: 0, r: 0, bar: -1, t: 0, pop: {}, refundT: 0, msg: '', msgT: 0, good: false, lockId: null, lockT: 0, fly: [] }; state = 'shop';
  // once, after a save from before the 2026-12-22 price lists had its shop refunded (03_state.js refundOldShop)
  if (SAVE.refund) { shopMsg(`상점이 개편되어 강화를 모두 환불했습니다. 혈정 +${SAVE.refund.toLocaleString()}`, true); shop.msgT = 5; delete SAVE.refund; persist(); }
}
function shopMsg(m, good = false) { shop.msg = m; shop.msgT = 1.8; shop.good = good; }
function shopRowAt(x, y) {
  const cols = shopCols();
  for (let c = 0; c < 4; c++) for (let r = 0; r < cols[c].length; r++) {
    const rx = SX[c], ry = SY + r * (SH + SG);
    if (x >= rx && x <= rx + SW && y >= ry && y <= ry + SH) return [c, r];
  }
  return null;
}
// a second confirm on the item just bought is ignored for a moment, so a double press doesn't buy two ranks
const SHOP_REBUY_LOCK = 0.12;   // half a second swallowed every other press of someone buying ranks in a row
function buyUp(u) {
  if (shop.lockT > 0 && shop.lockId === u.id) return;
  if (u.free) { SAVE.curse = (SAVE.curse + 1) % (curseMax() + 1); persist(); SFX.card(SAVE.curse ? 2 : 0); shop.pop[u.id] = 1; shop.lockId = u.id; shop.lockT = SHOP_REBUY_LOCK; return; }
  const r = rk(u.id);
  if (r >= u.max) { shopMsg('최대 단계'); return; }
  if (upLocked(u)) { shopMsg(`웨이브 ${upReq(u)}에서 해금`); SFX.deny(); return; }
  const p = upPrice(u, r);
  if (p > SAVE.blood) { shopMsg('혈정 부족'); SFX.deny(); return; }
  SAVE.blood -= p; SAVE.up[u.id] = r + 1; persist();
  shop.pop[u.id] = 1; SFX.pick(); shop.lockId = u.id; shop.lockT = SHOP_REBUY_LOCK;
  shopMsg(u.max === 1 ? `${u.name} 구매` : `${u.name} ${r + 1}단계`, true);
  shop.fly.push({ id: u.id, txt: '-' + p.toLocaleString(), t: 0 }); if (u.max === 1 || r + 1 === u.max) { SFX.clear(); flashT = 0.08; }
}
function refundOne(u) {
  if (u.free) { SAVE.curse = Math.max(0, SAVE.curse - 1); persist(); SFX.card(0); return; }
  const r = rk(u.id);
  if (!r) return;
  SAVE.blood += upPrice(u, r - 1); SAVE.up[u.id] = r - 1; persist(); SFX.card(0);
  shopMsg(`${u.name} ${u.max === 1 ? '환불' : `${r - 1}단계로`}, 혈정 +${upPrice(u, r - 1).toLocaleString()}`, true);
}
function refundAll() {
  let s = 0;
  for (const u of UPG) if (!u.free) { for (let k = 0; k < rk(u.id); k++) s += upPrice(u, k); SAVE.up[u.id] = 0; }
  SAVE.blood += s; SAVE.startWave = 1; persist();
  shopMsg(`전액 환불, 혈정 +${s.toLocaleString()}`, true); SFX.clear();
}
function closeShop() {
  state = shop.from; shop = null;
  if (tally) tally.afford = affordCount();
}
function shopBar(id) {
  const s = shop;
  if (id === 'back') { SFX.ui(); closeShop(); return true; }
  if (id === 'start') { SFX.ui(); shop = null; startRun(); return true; }
  if (id === 'refundAll') { s.bar = 1; if (s.refundT > 0) { refundAll(); s.refundT = 0; } else { s.refundT = 1e9; shopMsg('한 번 더 누르면 강화가 전부 환불됩니다.'); } }
  return false;
}
function updateShop(dt) {
  const s = shop;
  s.t += dt; s.msgT -= dt; s.refundT -= dt; s.lockT -= dt;
  for (const f of s.fly) f.t += dt;
  s.fly = s.fly.filter(f => f.t < 0.9);
  for (const k in s.pop) s.pop[k] = Math.max(0, s.pop[k] - dt * 4);
  const cols = shopCols(), hv = shopRowAt(mx, my), b = clickedBtn();
  // the refund-all confirm waits until answered (it used to time out after 2s, and a late Esc then closed the whole shop);
  // Esc, or moving off the button, only cancels it
  if (navBack()) { if (s.refundT > 0) { s.refundT = 0; shopMsg('전액 환불 취소'); SFX.hover(); return; } SFX.ui(); closeShop(); return; }
  if (b === 'refundOne' && s.bar < 0 && cols[s.c][s.r]) { refundOne(cols[s.c][s.r]); return; }
  if (b && SHOP_BAR.some(q => q[0] === b)) { if (shopBar(b)) return; }
  // keyboard: grid of upgrades, S past the last row drops to the button bar
  const prev = [s.c, s.r, s.bar];
  if (s.bar >= 0) {
    if (navLeft()) s.bar = (s.bar + SHOP_BAR.length - 1) % SHOP_BAR.length;
    if (navRight()) s.bar = (s.bar + 1) % SHOP_BAR.length;
    if (navUp()) { s.bar = -1; s.r = cols[s.c].length - 1; }
    else if (navDown()) { s.bar = -1; s.r = 0; }   // wraps to the top row
    else if (navOk()) { if (shopBar(SHOP_BAR[s.bar][0])) return; }
  } else {
    if (navLeft()) s.c = (s.c + 3) % 4;
    if (navRight()) s.c = (s.c + 1) % 4;
    if (navUp()) { if (s.r > 0) s.r--; else s.bar = s.c === 0 ? 0 : 2; }   // the top row wraps to the buttons
    // down past the last row lands on '뒤로' (first column) or '출격', never on '전액 환불' (reach it with A/D)
    if (navDown()) { if (s.r >= cols[s.c].length - 1) s.bar = s.c === 0 ? 0 : 2; else s.r++; }
    s.r = clamp(s.r, 0, cols[s.c].length - 1);
    if (s.bar < 0) {
      if (navOk()) buyUp(cols[s.c][s.r]);
      if (hit('Backspace', 'KeyX', 'Delete')) refundOne(cols[s.c][s.r]);
    }
  }
  // mouse: the first click selects (and shows the details), a click on the selected item buys; right click refunds one rank
  if (hv && okHit('Mouse0') && !b) {
    if (s.bar < 0 && s.c === hv[0] && s.r === hv[1]) buyUp(cols[hv[0]][hv[1]]);
    else { s.c = hv[0]; s.r = hv[1]; s.bar = -1; }
  }
  if (hit('Mouse2') && hv) { s.c = hv[0]; s.r = hv[1]; s.bar = -1; refundOne(cols[hv[0]][hv[1]]); }
  if (prev[0] !== s.c || prev[1] !== s.r || prev[2] !== s.bar) { SFX.hover(); if (s.bar !== 1) s.refundT = 0; }
}
// ---------------------------------------------------------------- options (saved with the meta progress)
// every row: three choices, strongest first (보통 / 약하게 / 끄기 or the closest fit)
const LEVELS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const OPTS = [
  { id: 'nums', name: '피해량 표시', labels: ['전체', '치명타만', '끄기'], vals: [0, 1, 2], note: '' },
  { id: 'fx', name: '효과 불투명도', labels: ['100%', '65%', '35%'], vals: [1, 0.65, 0.35], note: '' },
  // volumes: 0-100% in 10% steps (Brotato's sound sliders); stored as the step 0..10
  { id: 'vol', name: '효과음', level: true, labels: LEVELS.map(v => v * 10 + '%'), vals: LEVELS.map(v => v / 10), note: '' },
  { id: 'music', name: '음악', level: true, labels: LEVELS.map(v => v * 10 + '%'), vals: LEVELS.map(v => v / 10), note: '' },
  { id: 'shake', name: '화면 흔들림', labels: ['100%', '50%', '끄기'], vals: [1, 0.5, 0], note: '' },
  { id: 'flash', name: '화면 번쩍임', labels: ['100%', '35%', '끄기'], vals: [1, 0.35, 0], note: '' },
  // not saved: the browser's full-screen state
  { id: 'full', name: '전체 화면', labels: ['켜기', '끄기'], vals: [1, 0], note: '' },
  // the title's settings only: wipes the save after a second press
  { id: 'reset', name: '데이터 초기화', labels: ['초기화'], vals: [0], note: '' },
];
// saves from before the 3-step sound row (100/60/30/off): 60%, 30% -> 작게, off -> 끄기
if (!SAVE.opt.v3) { const v = SAVE.opt.vol || 0; SAVE.opt.vol = v >= 3 ? 2 : v >= 1 ? 1 : 0; SAVE.opt.v3 = true; persist(); }
// then from the 3-step rows (보통/작게/끄기 = 0/1/2) to the 10% steps: 100%, 50%, 0% (a new save comes through here too)
if (!SAVE.opt.v10) { for (const id of ['vol', 'music']) SAVE.opt[id] = [10, 5, 0][SAVE.opt[id] || 0] ?? 10; SAVE.opt.v10 = true; persist(); }
const OPT_BY = Object.fromEntries(OPTS.map(o => [o.id, o]));
const isFull = () => FS.on;
const optIdx = id => id === 'full' ? (isFull() ? 0 : 1) : SAVE.opt[id] || 0;
// stored as the choice index; nums is used as the index itself (0 all, 1 crit, 2 off)
function optVal(id) { const o = OPT_BY[id]; return o.vals[Math.min(o.vals.length - 1, optIdx(id))]; }
let optUI = null;
function openOptions(from) { optUI = { from, row: 0, t: 0, resetT: 0 }; state = 'options'; }
const optRows = () => OPTS.filter(o => o.id !== 'reset' || optUI.from !== 'paused');
function setOpt(id, i) {
  const o = OPT_BY[id];
  if (id === 'full') {
    // asked for inside the frame after the key or click; the browser still counts that as the player's gesture
    const want = ((i % 2) + 2) % 2 === 0;
    SAVE.opt.noFull = !want; persist();   // a touch screen goes back to full screen by itself unless it was turned off here
    if (want && !isFull()) FS.enter(); else if (!want && isFull()) FS.leave();
    SFX.card(0); return;
  }
  if (id === 'reset') {
    if (optUI.resetT <= 0) { optUI.resetT = 3; SFX.deny(); return; }
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    cloudWipe().finally(() => location.reload()); return;
  }
  // volume steps stop at the ends; the other rows go round
  SAVE.opt[id] = o.level ? clamp(i, 0, o.labels.length - 1) : (i + o.labels.length) % o.labels.length; persist();
  if (id === 'vol' || id === 'music') audioOpts();
  if (id === 'shake') addShake(8);
  SFX.card(0);
}
function updateOptions(dt) {
  const u = optUI, b = clickedBtn(), rows = optRows();
  u.resetT -= dt;
  if (navBack() || b === 'back') { SFX.ui(); state = u.from; return; }
  // the last row is the back button
  const n = rows.length + 1;
  if (navUp()) { u.row = (u.row + n - 1) % n; SFX.hover(); }
  if (navDown()) { u.row = (u.row + 1) % n; SFX.hover(); }
  if (u.row === rows.length) { if (navOk()) { SFX.ui(); state = u.from; } return; }
  const o = rows[u.row];
  if (o.id !== 'reset') u.resetT = Math.min(u.resetT, 0);
  if (navLeft()) setOpt(o.id, optIdx(o.id) - 1);
  if (navRight() || navOk() && !o.level) setOpt(o.id, o.id === 'reset' ? 0 : optIdx(o.id) + 1);
  if (TOUCH.drag) {   // a finger drawn along the volume cells
    TOUCH.drag = false; const q = uiBtns.find(q => q.lv != null && q.opt === u.grab && mx >= q.x && mx <= q.x + q.w + 4);
    if (q && optIdx(q.opt) !== q.lv) setOpt(q.opt, q.lv);
  }
  if (b && b.startsWith('opt:')) { const [, id, i] = b.split(':'); u.grab = id; u.row = rows.findIndex(q => q.id === id); setOpt(id, +i); }
}
function drawOptions() {
  const u = optUI, rows = optRows();
  u.t = (u.t || 0) + uiDt;
  if (u.from === 'paused') { ctx.fillStyle = 'rgba(6,6,8,0.7)'; ctx.fillRect(0, 0, W, H); } else menuBackdrop(0.8);
  // a plain window: names on the left, the choices on the right as a row of boxes (the chosen one filled)
  const RH = 54, pw = 720, ph = 82 + rows.length * RH, px = px2(W / 2 - pw / 2), py = px2(H / 2 - (ph + 60) / 2);
  pframe(px, py - 6, pw, ph + 14);
  setFont(24, 700); ptext('설정', px + 36, py + 46, PAL.bone2, { sh: PAL.ink });
  box(px + 36, py + 58, pw - 72, 2, PAL.iron);
  const segW = 348, segX = px + pw - 36 - segW;
  rows.forEach((o, r) => {
    const y = py + 70 + r * RH, on = u.row === r, cy = y + RH / 2;
    if (on) pointer(px + 22 + ((time * 3 | 0) % 2) * 2, o.note ? cy - 6 : cy);
    // a row without a note has its name on the centre line, level with the choice boxes
    setFont(15, 400); ptext(o.name, px + 44, o.note ? cy - 2 : cy + 6, on ? PAL.bone2 : PAL.bone, { sh: PAL.ink });
    if (o.note) { setFont(12, 400); ptext(o.note, px + 44, cy + 16, on ? PAL.bone0 : PAL.iron2); }
    const sy = px2(cy - 16), cur = optIdx(o.id);
    if (o.level) {
      // ten steps as ten cells, filled up to the level; the percentage left of them
      const cw = px2(segW / 10);
      for (let k = 1; k <= 10; k++) {
        const bx = segX + (k - 1) * cw, fill = k <= cur;
        box(bx, sy + 4, cw - 4, 24, PAL.ink);
        box(bx + 2, sy + 6, cw - 8, 20, fill ? (on ? PAL.candle : PAL.bone) : PAL.stone2);
        uiBtns.push({ id: `opt:${o.id}:${k === cur ? k - 1 : k}`, x: bx, y: sy, w: cw - 4, h: 32, on: true, opt: o.id, lv: k });
      }
      setFont(12, 700); ptext(o.labels[cur], segX - 14, sy + 21, cur ? (on ? PAL.bone2 : PAL.bone) : PAL.iron2, { align: 'right' });
      return;
    }
    if (o.id === 'reset') {
      // one button; the first press turns it red and asks for a second within 3 seconds
      const arm = u.resetT > 0, bw = px2(segW / 3) - 4, bx = segX + segW - bw - 4;
      plate('board', bx, sy, bw, 32, { tone: arm ? 'red' : 'dark' });
      setFont(12, 700); ptext(arm ? '확인' : o.labels[0], bx + bw / 2, sy + 21, arm ? PAL.bone2 : PAL.bone0, { align: 'center' });
      if (arm) { setFont(12, 400); ptext(CLOUD.user ? '클라우드 기록까지 전부 삭제' : '기록과 혈정 전부 삭제', bx - 14, sy + 21, PAL.blood3, { align: 'right' }); }
      uiBtns.push({ id: `opt:reset:0`, x: bx, y: sy, w: bw, h: 32, on: true });
      return;
    }
    const n = o.labels.length, sw = px2(segW / 3);
    o.labels.forEach((l, i) => {
      const bx = segX + segW - n * sw + i * sw, sel = i === cur;
      if (sel) { box(bx, sy, sw - 4, 32, PAL.ink); box(bx + 2, sy + 2, sw - 8, 28, on ? PAL.candle : PAL.bone); box(bx + 2, sy + 26, sw - 8, 4, on ? PAL.candle0 : PAL.bone0); } else plate('board', bx, sy, sw - 4, 32, { tone: 'dark' });
      setFont(12, 700); ptext(l, bx + (sw - 4) / 2, sy + 21, sel ? PAL.ink : PAL.bone0, { align: 'center' });
      uiBtns.push({ id: `opt:${o.id}:${i}`, x: bx, y: sy, w: sw - 4, h: 32, on: true });
    });
  });
  uiButton('back', W / 2 - 90, py + ph + 18, 180, 40, '뒤로', true, null, u.row === rows.length);
  hintRow([['W/S', '이동'], ['A/D', '변경'], ['Esc', '뒤로']], W / 2, H - 26, 11);
}

// ---------------------------------------------------------------- character select
let charUI = null;
const charBar = () => ['back', ...(dutyOpen() ? ['duty'] : []), 'start'];   // duty: 10n_duty.js
function openChars() { const i = CHARS.findIndex(c => c.id === SAVE.char); charUI = { sel: Math.max(0, i), bar: -1, buy: -1, msg: '', msgT: 0, pop: 0, t: 0 }; state = 'chars'; }
function charMsg(m) { charUI.msg = m; charUI.msgT = 1.8; }
function charStatus(c) {
  if (SAVE.chars[c.id]) return SAVE.char === c.id ? 'picked' : 'owned';
  if (!c.ready) return 'soon';
  return c.cond() ? 'buyable' : 'locked';
}
// unlocking costs a lot, so it takes a second press on the same card
function chooseChar(i) {
  const c = CHARS[i], st = charStatus(c), u = charUI;
  if (st === 'owned') { SAVE.char = c.id; persist(); SFX.pick(); u.pop = 0.3; }
  else if (st === 'soon') charMsg('아직 준비 중');
  else if (st === 'locked') { charMsg('해금 조건 미달성'); SFX.deny(); }   // the condition itself is on the panel's right
  else if (st === 'buyable') {
    if (SAVE.blood < c.price) { charMsg('혈정 부족'); SFX.deny(); return; }
    if (u.buy !== i) { u.buy = i; charMsg(`한 번 더 누르면 혈정 ${josa(c.price.toLocaleString(), '으로', '로')} 해금`); SFX.card(1); return; }
    SAVE.blood -= c.price; SAVE.chars[c.id] = true; SAVE.char = c.id; persist(); u.buy = -1;
    SFX.card(4); flashT = 0.15; u.pop = 0.5; charMsg(`${c.name} 해금!`);
  }
}
// a row of portrait slots, and the selected character's details in one window under it (list + details, like VS / Brotato)
// two rows of five since 2026-12-29
const CHW = 208, CHG = 16, CHX = (W - (CHW * 5 + CHG * 4)) / 2, CHY = 108, CHH = 168, CHR = 22;
// how far a hero is moved sideways in his slot so that everything he holds is inside it: half of what he sticks out more
// to one side, over the whole idle, in whole texels (2 px)
const slotC = {}, slotDx = an => slotC[an] != null ? slotC[an] : slotC[an] = Math.round((Math.max(...ATLAS[an].map(f => f[4] / f[7])) - Math.max(...ATLAS[an].map(f => (f[2] - f[4]) / f[7]))) / 2) * 2;
const charAt = i => [CHX + (i % 5) * (CHW + CHG), CHY + (i / 5 | 0) * (CHH + CHR)];
function updateChars(dt) {
  const u = charUI, prev = [u.sel, u.bar];
  u.msgT -= dt; u.pop = Math.max(0, u.pop - dt);
  const b = clickedBtn();
  if (navBack() || b === 'back') { SFX.ui(); state = 'title'; return; }
  const bars = charBar(), go = id => { SFX.ui(); if (id === 'back') state = 'title'; else if (id === 'duty') openDuty(); else startRun(); };
  if (b === 'start' || b === 'duty') return go(b);
  if (u.bar >= 0) {
    if (navLeft()) u.bar = (u.bar + bars.length - 1) % bars.length; else if (navRight()) u.bar = (u.bar + 1) % bars.length;
    if (navUp() || navDown()) u.bar = -1;   // up and down both lead back to the portraits
    else if (navOk()) return go(bars[u.bar]);
  } else {
    if (navLeft()) u.sel = (u.sel + CHARS.length - 1) % CHARS.length;
    if (navRight()) u.sel = (u.sel + 1) % CHARS.length;
    const dn = navDown(), up = navUp();
    if (dn && u.sel < 5) u.sel = Math.min(CHARS.length - 1, u.sel + 5); else if (up && u.sel >= 5) u.sel -= 5; else if (dn || up) u.bar = bars.length - 1;
    else if (navOk()) chooseChar(u.sel);
  }
  let hov = -1;
  for (let i = 0; i < CHARS.length; i++) { const [x, y] = charAt(i); if (mx >= x && mx <= x + CHW && my >= y && my <= y + CHH) hov = i; }
  if (mouseMoved && hov >= 0) { u.sel = hov; u.bar = -1; }
  if (hov >= 0 && okHit('Mouse0')) { u.sel = hov; u.bar = -1; chooseChar(hov); }
  if (u.sel !== prev[0] && u.buy !== u.sel) u.buy = -1;   // a tap picks and asks in one go: the question stands
  if (u.sel !== prev[0] || u.bar !== prev[1]) SFX.hover();
}
let atlasDark = null;
// closed padlock, centred at (x, y): pixel picture, 2px texels (3px when shown big on a locked card)
function drawPadlock(x, y, s = 1) {
  pixmap('lock', x, y, s >= 1.2 ? 4 : 2);
}
function drawChars() {
  const u = charUI;
  u.t = (u.t || 0) + uiDt;
  if (!atlasDark && ready) atlasDark = tintPages(PAL.stone3);
  menuBackdrop(0.8);
  screenHeader('캐릭터', '조건 달성 후 혈정으로 해금');
  bloodReadout(W - 48, 76, 30);
  const statusTxt = (c, st) => st === 'picked' ? '' : st === 'owned' ? '보유' : st === 'soon' ? '준비 중' : st === 'buyable' ? (SAVE.blood >= c.price ? '해금 가능' : `혈정 ${(c.price - SAVE.blood).toLocaleString()} 부족`) : '';
  CHARS.forEach((c, i) => {
    const [x, y] = charAt(i), on = u.sel === i && u.bar < 0, st = charStatus(c), cx = x + CHW / 2;
    const closed = st === 'locked' || st === 'buyable' || st === 'soon';
    plate('niche', x, y, CHW, CHH);
    const [pa, pf, ps] = c.portrait || ['idle', ((titleT * 8) | 0) % NF('idle'), PORTRAIT_S];
    const fi = on && c.portrait ? ((titleT * 6) | 0) % NF(pa) : c.portrait ? 0 : pf;
    const fy = y + CHH - 28, hx = cx + slotDx(pa);
    pxEllipse(hx, fy, 44, 8, 'rgba(0,0,0,0.5)');
    ctx.save(); ctx.beginPath(); ctx.rect(x + 4, y + (closed ? 4 : -20), CHW - 8, CHH + (closed ? -8 : 16)); ctx.clip();   // a tall hood stands out over the frame instead of losing its tip (a black silhouette would only cut the frame)
    ctx.imageSmoothingEnabled = false;
    if (closed) {
      // himself in the dark of the cell. A flat silhouette behind five bars was a torn brown stain, the same nine times (2026-12-30)
      if (st !== 'soon' && atlasDark) { drawA(atlasDark, pa, 0, hx, fy + 6, 1, { s: ps }); drawA(atlasImg, pa, 0, hx, fy + 6, 1, { s: ps, alpha: 0.45 }); }
      for (let k = 0; k < 5; k++) { const bx = px2(cx - 66 + k * 30), top = y + [44, 24, 18, 24, 44][k]; box(bx, top, 8, fy + 4 - top, PAL.ink); box(bx + 2, top, 4, fy + 4 - top, '#3d3d3d'); box(bx + 2, top, 2, fy + 4 - top, '#5d5d5d'); }
      for (const by of [104]) { box(cx - 72, y + by, 144, 8, PAL.ink); box(cx - 72, y + by + 2, 144, 4, '#3d3d3d'); box(cx - 72, y + by + 2, 144, 2, '#5d5d5d'); } box(cx - 18, y + 90, 36, 36, PAL.ink); box(cx - 16, y + 92, 32, 32, '#3d3d3d'); box(cx - 16, y + 92, 32, 2, '#5d5d5d'); drawPadlock(cx, y + 108);
    } else drawA(atlasImg, pa, fi, hx, fy, 1, { s: ps });
    ctx.restore();
    plate('board', x - 2, y + CHH - 26, CHW + 4, 28, { tone: st === 'picked' ? 'red' : closed ? 'dark' : 'oak' }); if (on) focusRim(x, y, CHW, CHH);
    setFont(12, 700); const nw = ptext(c.name, x + 16, y + CHH - 8, closed ? PAL.bone0 : on ? PAL.bone2 : PAL.bone, { sh: PAL.ink });
    // the picked one is marked in words beside its name; the gold frame is only the cursor (a ▼ here looked like a second cursor)
    if (!closed) { setFont(12, 400); ptext(`숙련 ${heroLv(c.id)}`, x + CHW - 16, y + CHH - 8, on ? PAL.bone : PAL.bone0, { align: 'right', sh: PAL.ink }); }
    if (st === 'picked') { setFont(12, 700); ptext('선택됨', x + 26 + nw, y + CHH - 8, PAL.candle, { sh: PAL.ink }); }
    // handed the post over at wave 50 (05c_elders.js): stamped like a closed file
    if (!closed && (SAVE.best.out || {})[c.id]) { box(x + CHW - 50, y + 10, 40, 22, PAL.blood2); box(x + CHW - 48, y + 12, 36, 18, PAL.stone); setFont(12, 700); ptext('퇴직', x + CHW - 30, y + 26, PAL.blood2, { align: 'center' }); }
  });
  // details of the selected character
  const c = CHARS[u.sel], st = charStatus(c), dx = CHX, dy = CHY + CHH * 2 + CHR + 10, dw = CHW * 5 + CHG * 4, dh = 174, lv = heroLv(c.id);
  paper(dx, dy, dw, dh); inkOn = true;   // his file
  setFont(24, 700); const nw = ptext(c.name, dx + 32, dy + 42, PAL.bone2, { sh: PAL.ink });
  const stt = statusTxt(c, st), closed = st !== 'picked' && st !== 'owned';
  if (stt) tag(stt, dx + 32 + nw + 16, dy + 34, st === 'picked' ? PAL.candle : st === 'buyable' ? PAL.moss : PAL.bone0);
  setFont(15, 400);
  heroTraits(c.id, lv).forEach((t, k) => ptext(t, dx + 32, dy + 74 + k * 24, PAL.bone, { sh: PAL.ink }));
  // what suits the hand, and whether the weapon in it now does
  const hd = HERO[c.id], w = WPN_BY[gachaSave().eq] || WPN_BY.reaper, ok = heroFit(c.id, w);
  setFont(15, 700); const tw0 = ptext(`시너지: ${FIT_NM[hd.tag]}`, dx + 32, dy + 154, PAL.candle, { sh: PAL.ink });
  setFont(12, 400); ptext(ok ? `${w.name} 장착 중: 기본 공격과 무기 능력 피해 +${pctS(FIT)}%` : `${FIT_NM[hd.tag]} 무기를 장착하면 기본 공격과 무기 능력 피해 ${pctS(FIT)}% 증가`, dx + 32 + tw0 + 16, dy + 153, ok ? PAL.moss : PAL.bone0, { sh: PAL.ink });
  if (st === 'picked' || st === 'owned') {   // level: waves fought with this hero
    const rx = dx + dw - 32, x = heroXp(c.id), a = HLV[lv - 1], b = HLV[lv];
    setFont(15, 700); ptext(`숙련 ${lv}`, rx, dy + 42, PAL.bone2, { align: 'right', sh: PAL.ink });
    bar(rx - 160, dy + 52, 160, 6, b ? clamp01((x - a) / (b - a)) : 1, null, b ? PAL.teal2 : PAL.candle);
    setFont(12, 400); ptext(b ? `다음 숙련까지 ${b - x}웨이브` : '숙련도 최대', rx, dy + 76, PAL.bone0, { align: 'right', sh: PAL.ink });
    ptext(lv > 1 ? `피해 +${Math.round(HUP.dmg * (lv - 1) * 100)}%, 체력 +${HUP.hp * (lv - 1)}` : `함께한 웨이브 ${x}`, rx, dy + 96, PAL.bone0, { align: 'right', sh: PAL.ink });
    // the unfinished job (10l_ledger.js DUE)
    const D = DUE[c.id], done = dueDone(c.id), best = dueBest(c.id);
    setFont(12, 700); ptext(done ? '밀린 일 끝' : `밀린 일: ${D.txt}`, rx, dy + 132, done ? PAL.bone0 : PAL.candle, { align: 'right', sh: PAL.ink });
    if (!done) { setFont(12, 400); ptext(D.goal > 1 && best ? `최고 ${best.toLocaleString()}, 완료 시 ${D.gain}` : `완료 시 ${D.gain}`, rx, dy + 153, PAL.bone0, { align: 'right', sh: PAL.ink }); }
  }
  if (st === 'locked' || st === 'buyable') {
    const rx = dx + dw - 32;
    setFont(12, 400); ptext(c.condTxt(), rx, dy + 42, st === 'buyable' ? PAL.moss : PAL.bone0, { align: 'right' });
    setFont(24, 700); const pw = ptext(c.price.toLocaleString(), rx, dy + 80, SAVE.blood >= c.price ? PAL.bone2 : PAL.blood2, { align: 'right', sh: PAL.ink });
    drawBloodIcon(rx - pw - 16, dy + 70, 1);
  }
  if (u.msgT > 0) { setFont(12, 700); ptext(u.msg, W / 2, dy + dh - 18, PAL.candle, { align: 'center', sh: PAL.ink }); }
  inkOn = false;
  uiButton('back', 44, H - 58, 160, 40, '뒤로', true, null, u.bar === 0);
  if (dutyOpen()) uiButton('duty', W - 440, H - 58, 180, 40, dutyPaid() ? '대타' : '대타 구함', true, null, u.bar === 1);
  uiButton('start', W - 244, H - 58, 200, 40, closed ? `${josa(curChar().name, '으로', '로')} 출격` : '출격', true, null, u.bar === charBar().length - 1);   // looking at one still locked: say who goes
  hintRow(u.bar >= 0 ? [['A/D', '이동'], ['W', '캐릭터 목록'], ['Enter', '선택'], ['Esc', '뒤로']]
    : [['A/D', '이동'], ['Enter', '선택'], ['S', '출격 버튼'], ['Esc', '뒤로']], W / 2, H - 38, 11);
}
// shop upgrade -> its own icon ic_u_<id> (build.py SHOP_ICONS: the level-up card's object in gold when the meaning is
// the same, another picture when it is not, so no shop item borrows a card or skill icon); falls back to a glyph
const UPG_ICON = Object.fromEntries(UPG.map(u => [u.id, 'u_' + u.id]));
// one-line summary under an item's name: the current effect (or the first rank's), or what blocks it.
// returns candidates from most to least detailed; the row uses the first that fits
// nothing bought yet reads '없음' (not '+0%' / '-0%' / '0회')
function upLine(u) {
  const lv = rk(u.id);
  if (u.free) return lv ? [`${lv}단계: ${upEff(u, lv * u.per)}`, upEff(u, lv * u.per)] : [upEff(u, 0)];
  if (lv >= u.max) return u.max === 1 ? ['보유'] : [upEff(u, lv * u.per)];
  if (upLocked(u)) return [`웨이브 ${upReq(u)}에서 해금`, `웨이브 ${upReq(u)}부터`];
  const z = upEff(u, 0), c = lv ? upEff(u, lv * u.per) : (/(^|[^0-9.])0(?![0-9])/.test(z) || /없음/.test(z) ? '없음' : z), n = upEff(u, (lv + 1) * u.per);
  if (u.max === 1) return n === '있음' || n === '보유' ? ['없음'] : [n];
  // both, so the number moves with every rank bought (it used to change its meaning after the first)
  return lv ? [`${c}, 다음 ${n}`, c] : [`다음 ${n}`, n];
}
// first candidate that fits maxW (shrinking the font a step), else the last one cut with an ellipsis
function fitLine(cands, maxW, size = 11) {
  for (const fs of [size, size - 1]) for (const t of cands) { setFont(fs, 500); if (ctx.measureText(t).width <= maxW) return t; }
  let t = cands[cands.length - 1];
  while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t + '…';
}
// the slip that goes with the thing: what it does, what the next one costs
function drawShopDetail(u, d, a) { paper(d.x, d.y, d.w, d.h); inked(() => shopSlip(u, d, a)); }
function shopSlip(u, d, a) {
  const lv = rk(u.id), maxed = lv >= u.max, lock = upLocked(u), price = u.free ? 0 : upPrice(u, lv);
  const cy = px2(d.y + d.h / 2);
  well(d.x + 24, cy - 36, 72, 72);
  ctx.globalAlpha = lock ? 0.45 : 1; drawIcon(UPG_ICON[u.id] || u.id, '◆', d.x + 60, cy, 64, '#fff'); ctx.globalAlpha = 1;
  // the text block is 104px tall (name, effect, two description lines with room under the second one), centred in the box
  const tx = d.x + 116, ty = d.y + px2(Math.max(0, (d.h - 104) / 2));
  setFont(24, 700); const nw = ptext(u.name, tx, ty + 34, PAL.bone2, { sh: PAL.ink });
  setFont(12, 400); ptext(`${lv}/${u.max}단계`, tx + nw + 12, ty + 34, PAL.bone0);
  // effect now, and the next rank's
  let ly = ty + 57;
  const z0 = upEff(u, 0), now = u.free || lv ? upEff(u, lv * u.per) : (/(^|[^0-9.])0(?![0-9])/.test(z0) || /없음/.test(z0) ? '없음' : z0);
  const next = u.free ? (lv < u.max ? upEff(u, (lv + 1) * u.per) : upEff(u, 0)) : maxed ? '' : upEff(u, (lv + 1) * u.per);
  setFont(15, 400); const w0 = ptext(`현재 ${now}`, tx, ly, PAL.bone, { sh: PAL.ink });
  const cm = u.free ? curseMax() : u.max;
  if (u.free && lv >= cm && cm < u.max) { pixmap('lock', tx + w0 + 36, ly - 6, 2); ptext(`${cm + 1}단계: ${cm ? `저주 ${cm}단계로 ` : '처음 '}승리하면 해금`, tx + w0 + 50, ly, PAL.iron2, { sh: PAL.ink }); }
  else if (next) ptext(`다음 단계 ${next}`, tx + w0 + 28, ly, lock ? PAL.iron2 : PAL.candle, { sh: PAL.ink });
  if (u.desc) { setFont(12, 400); wrapLines(u.desc, d.w - 380).slice(0, 2).forEach((l, i) => ptext(l, tx, ly + 19 + i * 16, PAL.bone0)); }
  else if (lock) { setFont(12, 400); ptext(`웨이브 ${upReq(u)}에서 해금`, tx, ly + 19, PAL.blood2); }
  // right side: price and what Enter / X do here
  const rx = d.x + d.w - 28;
  if (u.free) { setFont(24, 700); ptext('무료', rx, ty + 36, PAL.blood2, { align: 'right', sh: PAL.ink }); }
  else if (maxed) { setFont(24, 700); ptext(u.max === 1 ? '보유' : '최대 단계', rx, ty + 36, PAL.candle, { align: 'right', sh: PAL.ink }); }
  else if (lock) { setFont(24, 700); ptext('잠김', rx, ty + 36, PAL.iron2, { align: 'right', sh: PAL.ink }); }
  else {
    setFont(24, 700); const pw = ptext(price.toLocaleString(), rx, ty + 36, price <= SAVE.blood ? PAL.bone2 : PAL.blood2, { align: 'right', sh: PAL.ink });
    drawBloodIcon(rx - pw - 16, ty + 26, 1);
  }
  const act = u.free ? '단계 올리기' : maxed || lock ? '' : price <= SAVE.blood ? '구매' : `혈정 ${(price - SAVE.blood).toLocaleString()} 부족`;
  const parts = [];
  // the key hints under the shop already say Enter buys and X refunds; here only what differs for this item
  if (act && act !== '구매') parts.push(u.free ? `[Enter] ${act}` : act);
  if (lv > 0) parts.push(u.free ? '[X] 1단계 내리기' : `[X] 환불하면 혈정 +${upPrice(u, lv - 1).toLocaleString()}`);
  // a leading '[Key] ' is drawn as a keycap, the same as the hint row under the shop (final AI-tell audit, item 29)
  parts.forEach((p, i) => {
    const m = /^\[([^\]]+)\]\s*(.*)$/.exec(p), y = ty + 62 + i * 22;
    setFont(12, 400); const tw = ptext(m ? m[2] : p, rx, y, PAL.bone0, { align: 'right' });
    if (m && (PTR.on || TOUCH.on)) {   // no key to press: the line itself is a button
      if (m[1] === 'X') uiBtns.push({ id: 'refundOne', x: rx - tw - 10, y: y - 18, w: tw + 14, h: 26, on: true }); box(rx - tw, y + 5, tw, 2, PAL.bone0);
    } else if (m) { setFont(10, 400); const kw = px2(Math.max(18, ctx.measureText(m[1]).width + 10)); keycap(m[1], rx - tw - 6 - kw, y - 5); }
  });
}
function drawShop() {
  const s = shop;
  if (!s) return;
  menuBackdrop(0.8);
  screenHeader('혈정 상점', '혈정으로 사는 영구 강화');
  bloodReadout(W - 48, 76, 32);
  setFont(12, 400); ptext(SAVE.best.wave ? `최고 기록: 웨이브 ${SAVE.best.wave}, ${SAVE.best.score.toLocaleString()}점` : '기록 없음', W - 48, 106, PAL.bone0, { align: 'right' });
  const cols = shopCols(), hv = shopRowAt(mx, my), d = shopDetailRect();
  for (let c = 0; c < 4; c++) {
    // one framed column per group; the heading is plain text at the top left, rows are separated by grooves
    pframe(SX[c] - 12, SHOP_TOP, SW + 24, d.cols.includes(c) ? shopColH(cols[c].length) : SHOP_BOT - SHOP_TOP, { t: 3, fill: PAL.stone2 });
    setFont(15, 400); ptext(SHOP_HEAD[c], SX[c] + 6, SHOP_TOP + 38, PAL.bone2, { sh: PAL.ink });
    cols[c].forEach((u, r) => {
      const x = SX[c], y = SY + r * (SH + SG), sel = s.bar < 0 && s.c === c && s.r === r, hov = PTR.on && hv && hv[0] === c && hv[1] === r;
      const lv = rk(u.id), maxed = lv >= u.max, lock = upLocked(u), price = u.free ? 0 : upPrice(u, lv);
      const can = !maxed && !lock && (u.free || price <= SAVE.blood), pop = s.pop[u.id] || 0;
      // rows sit on shelves: a plank (light top edge, dark lip) between rows, the shop's own trim (final audit, items 17-18)
      box(x - 2, y - 2, SW + 4, SH - 2, PAL.ink2); box(x - 2, y - 2, SW + 4, 4, PAL.ink); box(x - 2, y + SH - 4, SW + 4, 2, WOOD.red[1]); box(x - 2, y + SH - 2, SW + 4, 4, WOOD.red[0]); box(x - 2, y + SH + 2, SW + 4, 2, WOOD.red[2]);
      if (sel) { box(x - 2, y + 2, SW + 4, SH - 6, pop > 0.5 ? PAL.stone3 : PAL.stone2); focusRim(x, y, SW, SH - 2); }
      else if (hov) box(x - 2, y + 2, SW + 4, SH - 6, PAL.stone);
      else if (u.free && lv) box(x - 2, y + 2, SW + 4, SH - 6, PAL.blood0);
      ctx.save(); ctx.translate(x, y - 2);
      ctx.globalAlpha = lock ? 0.35 : 1; drawIcon(UPG_ICON[u.id] || u.id, '◆', 24, 26, 32, '#fff'); ctx.globalAlpha = 1;
      setFont(12, 700); ptext(u.name, 50, 22, lock ? PAL.iron2 : PAL.bone2, { sh: PAL.ink });
      // rank pips: one 2px-high block per rank
      const pips = Math.max(1, u.max), pw = px2(Math.min(10, 84 / pips));
      const open = u.free ? curseMax() : u.max;   // curse steps open one win at a time: closed steps are black pips
      for (let i = 0; i < pips; i++) box(SW - 10 - (pips - i) * pw, 12, pw - 2, 4, i < lv ? (u.free ? PAL.blood2 : PAL.candle) : i < open ? PAL.stone3 : PAL.ink);
      setFont(12, 700);
      const right = u.free ? 40 : maxed ? 40 : lock ? 30 : 16 + ctx.measureText(price.toLocaleString()).width + 14;
      const eff = fitLine(upLine(u), SW - 50 - right);
      setFont(12, 400); ptext(eff, 50, 40, lock ? PAL.iron2 : sel ? PAL.bone2 : lv ? PAL.bone : PAL.bone0);
      if (u.free) { setFont(12, 700); ptext('무료', SW - 10, 40, PAL.blood2, { align: 'right' }); }
      else if (maxed) { setFont(12, 700); ptext('최대', SW - 10, 40, PAL.candle, { align: 'right' }); }
      else if (lock) drawPadlock(SW - 18, 34, 0.5);
      else {
        setFont(12, 700); const pw2 = ptext(price.toLocaleString(), SW - 10, 41, can ? PAL.bone2 : PAL.blood2, { align: 'right' });
        drawBloodIcon(SW - 20 - pw2, 36, 0.6);
      }
      ctx.restore();
    });
  }
  // purchase feedback: the price rises off the row that was just bought, in 2px steps
  for (const f of s.fly) {
    const c = cols.findIndex(col => col.some(u => u.id === f.id)), r = c >= 0 ? cols[c].findIndex(u => u.id === f.id) : -1;
    if (r < 0) continue;
    const k = f.t / 0.9;
    if (k > 0.85) continue;
    const fx = SX[c] + SW - 10, fy = SY + r * (SH + SG) + 32 - px2(ease.out(k) * 14);
    setFont(12, 700); ptext(f.txt, fx, fy, PAL.candle, { align: 'right', out: PAL.ink });
  }
  // the box describes the row under the mouse when there is one (it used to keep the keyboard row, so a double click
  // bought something the box was not showing), else the selected row
  const cur = PTR.on && hv && cols[hv[0]][hv[1]] || (s.bar < 0 || SHOP_BAR[s.bar][0] !== 'refundAll') && cols[s.c] && cols[s.c][s.r];
  if (cur) drawShopDetail(cur, d, 1);
  else {
    const label = '모든 강화를 되돌리고 혈정 전액 환불';
    paper(d.x, d.y, d.w, d.h); setFont(15, 400); ptext(label, d.x + d.w / 2, d.y + d.h / 2 + 6, INKED.text, { align: 'center' });
  }
  const bx = [[44, 150], [316, 150], [W - 244, 200]];   // the refund stood right beside the way out
  SHOP_BAR.forEach(([id, label], i) => uiButton(id, bx[i][0], H - 58, bx[i][1], 40,
    id === 'refundAll' && s.refundT > 0 ? '환불 확인' : label, true, null, s.bar === i));
  // messages sit in the free middle of the bottom bar (in place of the key hints) instead of on top of the columns
  if (s.msgT > 0) { setFont(12, 700); ptext(s.msg, 752, H - 32, s.good ? PAL.candle : PAL.blood2, { align: 'center', sh: PAL.ink }); }
  else hintRow([['WASD', '이동'], ['Enter', '구매'], ['X', '1단계 환불'], ['Esc', '뒤로']], 752, H - 38, 11);
}
// blood crystal (the currency): a hand-placed pixel crystal, small next to small text, large next to big numbers
function drawBloodIcon(x, y, s = 1) {
  pixmap(s >= 1 ? 'crystal' : 'crystalS', x, y, 2);
}
