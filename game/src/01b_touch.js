"use strict";
// ================================================================ touch (phones, tablets)
// While fighting: a thumb stick on the left half, buttons on the right (attack, dash, ultimate, pause).
// Everywhere else a tap is a mouse click on the point tapped (every menu already takes the mouse).
// Shown from the first touch on, so a desktop with a mouse never sees it. The buttons press the same keys the keyboard
// does (KeyJ / KeyK / KeyL / Escape); the stick also sets WASD and an analog direction that 09_player.js reads (TOUCH.ax/ay).
const TOUCH = { on: false, stick: null, btn: {}, ax: 0, ay: 0 };
const STICK_R = 70, STICK_HOME = [170, H - 150];
// game coordinates (1280x720); the attack button is the big one under the right thumb
const TBTN = [
  { id: 'atk', key: 'KeyJ', x: W - 140, y: H - 128, r: 64, label: '공격' },
  { id: 'dash', key: 'KeyK', x: W - 290, y: H - 84, r: 46, label: '대시' },
  { id: 'spc', key: 'KeyL', x: W - 112, y: H - 284, r: 46, label: '필살기' },
  { id: 'fin3', key: 'KeyT', x: W - 246, y: H - 200, r: 36, label: '3타', show: () => isMail() },   // the letter weapon only
  { id: 'pause', key: 'Escape', x: W - 44, y: 92, r: 28, label: '' },
];
const tbtns = () => TBTN.filter(b => !b.show || b.show());
const touchFight = () => typeof state !== 'undefined' && state === 'play';
const tpos = t => toGame(t.clientX, t.clientY);
function stickKeys(on) {
  const set = (k, v) => { if (v && !keys[k]) pressed[k] = true; keys[k] = v; };
  set('KeyD', on && TOUCH.ax > 0.38); set('KeyA', on && TOUCH.ax < -0.38);
  set('KeyS', on && TOUCH.ay > 0.38); set('KeyW', on && TOUCH.ay < -0.38);
}
function stickMove(x, y) {
  const s = TOUCH.stick; s.x = x; s.y = y;
  let dx = x - s.x0, dy = y - s.y0; const l = Math.hypot(dx, dy);
  // the base follows a thumb that slides past the rim, so turning round never needs a lift
  if (l > STICK_R) { s.x0 = x - dx / l * STICK_R; s.y0 = y - dy / l * STICK_R; dx = dx / l * STICK_R; dy = dy / l * STICK_R; }
  const m = Math.min(1, l / STICK_R);
  if (m < 0.18) { TOUCH.ax = TOUCH.ay = 0; } else { TOUCH.ax = dx / STICK_R; TOUCH.ay = dy / STICK_R; }
  stickKeys(true);
}
function releaseTouch(id) {
  const b = TOUCH.btn[id];
  if (b) { delete TOUCH.btn[id]; if (!Object.values(TOUCH.btn).some(o => o.key === b.key)) keys[b.key] = false; }
  if (TOUCH.stick && TOUCH.stick.id === id) { TOUCH.stick = null; TOUCH.ax = TOUCH.ay = 0; stickKeys(false); }
}
// the cards and the places open in the middle of a fight: a thumb that reaches for the stick again must not pick what lies under it.
// There a tap counts when the finger comes up again where it went down, and soon (tablet test, 2026-12-29)
const tapOnly = () => state === 'levelup' || state === 'area';
function tapUp(t, x, y) { if (tapOnly() && Math.hypot(x - t.x, y - t.y) < 28 && performance.now() - t.t < 700) { mx = t.x; my = t.y; mouseMoved = true; pressed.Mouse0 = true; } }
addEventListener('touchstart', e => {
  e.preventDefault();
  TOUCH.on = true;
  for (const t of e.changedTouches) {
    const [x, y] = tpos(t);
    if (touchFight()) {
      const b = tbtns().find(b => Math.hypot(x - b.x, y - b.y) < b.r * 1.25);
      if (b) { TOUCH.btn[t.identifier] = b; keys[b.key] = true; pressed[b.key] = true; continue; }
      if (x < W * 0.5 && !TOUCH.stick) { TOUCH.stick = { id: t.identifier, x0: x, y0: y, x, y }; continue; }
      // the empty right half is a second attack button
      if (x >= W * 0.5) { TOUCH.btn[t.identifier] = TBTN[0]; keys.KeyJ = true; pressed.KeyJ = true; }
    } else {
      mx = x; my = y; mouseMoved = true;
      if (tapOnly() && confirmReady()) TOUCH.tap = { id: t.identifier, x, y, t: performance.now() }; else pressed.Mouse0 = true;
    }
  }
}, { passive: false });
addEventListener('touchmove', e => {
  e.preventDefault();
  if (state === 'options') { [mx, my] = tpos(e.changedTouches[0]); TOUCH.drag = true; }
  for (const t of e.changedTouches) if (TOUCH.stick && TOUCH.stick.id === t.identifier) { const [x, y] = tpos(t); stickMove(x, y); }
}, { passive: false });
function touchEnd(e) {
  e.preventDefault();
  for (const t of e.changedTouches) { releaseTouch(t.identifier); if (TOUCH.tap && TOUCH.tap.id === t.identifier) { if (e.type === 'touchend') tapUp(TOUCH.tap, ...tpos(t)); TOUCH.tap = null; } }
  // touchend is a user gesture (touchstart is not): sound and full screen may start here. Full screen comes back on its own:
  // iPad Safari drops it at a swipe from the top, and asking only once left the bars there for the rest of the game.
  // Turned off in the settings it stays off; where it is refused (a page inside another page) it stops asking
  initAudio();
  if (FS.can && !FS.on && FS.fails < 3 && !SAVE.opt.noFull) FS.enter();
}
addEventListener('touchend', touchEnd, { passive: false });
addEventListener('touchcancel', touchEnd, { passive: false });
// once per frame before tick (12_main.js): the stick lets go when the fight stops
function touchTick() {
  if (TOUCH.on && !touchFight() && TOUCH.stick) { TOUCH.stick = null; TOUCH.ax = TOUCH.ay = 0; stickKeys(false); }
}
// drawn last, over everything (12_main.js frame)
function drawTouch() {
  // iPhone Safari cannot be asked for full screen by a page; opened from the home screen it has no bars
  if (HAND && !FS.can && !FS.app && state === 'title') { ctx.setTransform(SC, 0, 0, SC, 0, 0); setFont(12, 400); ptext('공유 버튼에서 홈 화면에 추가하면 전체 화면으로 열립니다.', W - 24, H - 24, PAL.bone0, { align: 'right', sh: PAL.ink }); }
  if (!TOUCH.on) return;
  ctx.setTransform(SC, 0, 0, SC, 0, 0);
  if (!touchFight()) return;
  const held = id => Object.values(TOUCH.btn).some(b => b.id === id);
  ctx.save(); ctx.globalAlpha = 0.6;
  // stick: the ring where the thumb went down (or its home spot), the knob under the thumb
  const s = TOUCH.stick, sx = s ? s.x0 : STICK_HOME[0], sy = s ? s.y0 : STICK_HOME[1];
  pxEllipse(sx, sy, STICK_R + 6, STICK_R + 6, PAL.ink);
  pxEllipse(sx, sy, STICK_R, STICK_R, PAL.stone2);
  pxEllipse(sx, sy, STICK_R - 6, STICK_R - 6, PAL.ink2);
  const kx = sx + TOUCH.ax * STICK_R, ky = sy + TOUCH.ay * STICK_R;
  pxEllipse(kx, ky, 30, 30, PAL.ink);
  pxEllipse(kx, ky, 26, 26, s ? PAL.bone : PAL.stone3);
  for (const b of tbtns()) {
    const on = held(b.id);
    let rim = PAL.iron, fill = on ? PAL.stone3 : PAL.stone2, txt = PAL.bone2;
    if (b.id === 'spc' && P) { const ready = P.gauge >= 100 && !(P.spcCd > 0); rim = ready ? PAL.blood : PAL.iron; if (!ready) txt = PAL.bone0; }
    if (b.id === 'dash' && P && P.dashCd > 0 && !(P.dashCd2 <= 0 && typeof twoDash === 'function' && twoDash(P))) txt = PAL.bone0;
    if (b.id === 'fin3') { if (fin3On()) rim = PAL.teal; else txt = PAL.iron2; }
    pxEllipse(b.x, b.y, b.r + 4, b.r + 4, PAL.ink);
    pxEllipse(b.x, b.y, b.r, b.r, rim);
    pxEllipse(b.x, b.y, b.r - 4, b.r - 4, fill);
    // ultimate gauge: the button fills from the bottom as the gauge charges
    if (b.id === 'spc' && P && P.gauge < 100) {
      const f = Math.max(0, Math.min(1, P.gauge / 100)), top = b.y + (b.r - 4) - f * (b.r - 4) * 2;
      ctx.save(); ctx.beginPath(); ctx.rect(b.x - b.r, top, b.r * 2, b.y + b.r - top); ctx.clip();
      pxEllipse(b.x, b.y, b.r - 4, b.r - 4, PAL.blood0); ctx.restore();
    }
    setFont(b.r > 50 ? 20 : b.id === 'pause' ? 15 : 15, 700);
    if (b.id === 'fin3') { ptext(b.label, b.x, b.y - 2, txt, { align: 'center', sh: PAL.ink }); setFont(12, 700); ptext(fin3On() ? '켬' : '끔', b.x, b.y + 16, txt, { align: 'center', sh: PAL.ink }); }
    else if (b.label) ptext(b.label, b.x, b.y + (b.r > 50 ? 7 : 5), txt, { align: 'center', sh: PAL.ink });
    else { ctx.fillStyle = txt; ctx.fillRect(px2(b.x - 8), px2(b.y - 10), 6, 20); ctx.fillRect(px2(b.x + 4), px2(b.y - 10), 6, 20); }   // pause: two bars
  }
  ctx.restore();
}
