"use strict";
// ================================================================ UI kit: fonts, easing, animated values, panels, buttons, menus
// fonts come from Google Fonts (index.html); canvas falls back to system fonts until they load
const FONT_UI = '"Noto Sans KR", "Malgun Gothic", sans-serif';
const FONT_HEAD = '"Noto Serif KR", "Batang", serif';
const FONT_DISP = '"Cinzel", "Noto Serif KR", serif';
const GOLD = '#e8c27a', GOLD_D = '#8a6a32', CRIM = '#ff3355', INK = '#f3e6ea', MUTED = '#a8949c';

const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const ease = {
  out: t => 1 - (1 - clamp01(t)) ** 3,
  in: t => clamp01(t) ** 3,
  inOut: t => { t = clamp01(t); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; },
  back: t => { t = clamp01(t); const c = 1.6; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
  elastic: t => { t = clamp01(t); return t === 0 || t === 1 ? t : 2 ** (-9 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1; },
};
// animated values keyed by id: approach the target smoothly, independent of frame rate
let uiDt = 1 / 60;
const UIA = {};
function anim(id, target, speed = 14) {
  const v = UIA[id] == null ? target : UIA[id];
  return (UIA[id] = v + (target - v) * (1 - Math.exp(-speed * uiDt)));
}
function animSet(id, v) { UIA[id] = v; }

function setFont(size, weight = 700, family = FONT_UI) { ctx.font = `${weight} ${size}px ${family}`; }
// wraps text to lines no wider than maxW with the current font
function wrapText(str, maxW) {
  const words = String(str).split(' '), lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}
function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

// ornate dark panel: soft shadow, gradient body, double hairline border, corner studs, optional title plate
function panel(x, y, w, h, o = {}) {
  const acc = o.accent || '232,194,122', a = o.alpha == null ? 1 : o.alpha, r = o.r == null ? 10 : o.r;
  ctx.save(); ctx.globalAlpha *= a;
  ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 28; ctx.shadowOffsetY = 8;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, o.top || 'rgba(34,14,22,0.96)'); g.addColorStop(1, o.bottom || 'rgba(12,5,10,0.96)');
  ctx.fillStyle = g; rrect(x, y, w, h, r); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 1; ctx.strokeStyle = `rgba(${acc},0.55)`; rrect(x + 0.5, y + 0.5, w - 1, h - 1, r); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.06)'; rrect(x + 5.5, y + 5.5, w - 11, h - 11, Math.max(2, r - 4)); ctx.stroke();
  // top sheen
  const sh = ctx.createLinearGradient(0, y, 0, y + 40); sh.addColorStop(0, 'rgba(255,255,255,0.06)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sh; rrect(x + 1, y + 1, w - 2, 40, r); ctx.fill();
  // corner studs
  ctx.fillStyle = `rgba(${acc},0.9)`;
  for (const [cx, cy] of [[x + 9, y + 9], [x + w - 9, y + 9], [x + 9, y + h - 9], [x + w - 9, y + h - 9]]) {
    ctx.beginPath(); ctx.moveTo(cx, cy - 3.5); ctx.lineTo(cx + 3.5, cy); ctx.lineTo(cx, cy + 3.5); ctx.lineTo(cx - 3.5, cy); ctx.fill();
  }
  if (o.title) titlePlate(o.title, x + w / 2, y + 30, o.titleSize || 22, acc);
  ctx.restore();
}
// centred heading with thin ornament lines and a diamond on each side
function titlePlate(str, cx, y, size = 22, acc = '232,194,122') {
  setFont(size, 700, FONT_HEAD);
  const tw = ctx.measureText(str).width;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = `rgb(${acc})`; ctx.fillText(str, cx, y);
  ctx.textBaseline = 'alphabetic';
  const L = 46;
  for (const s of [-1, 1]) {
    const x0 = cx + s * (tw / 2 + 14), x1 = x0 + s * L;
    const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, `rgba(${acc},0.8)`); g.addColorStop(1, `rgba(${acc},0)`);
    ctx.fillStyle = g; ctx.fillRect(Math.min(x0, x1), y - 0.5, L, 1);
    ctx.fillStyle = `rgba(${acc},0.9)`; ctx.beginPath(); ctx.moveTo(x0, y - 3); ctx.lineTo(x0 + s * 3, y); ctx.lineTo(x0, y + 3); ctx.lineTo(x0 - s * 3, y); ctx.fill();
  }
}
function divider(cx, y, w, acc = '232,194,122', a = 0.6) {
  const g = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  g.addColorStop(0, `rgba(${acc},0)`); g.addColorStop(0.5, `rgba(${acc},${a})`); g.addColorStop(1, `rgba(${acc},0)`);
  ctx.fillStyle = g; ctx.fillRect(cx - w / 2, y, w, 1);
}
// small rounded pill with text, used for badges ("구매 가능 3")
function pill(str, x, y, col = '#d8233f', size = 12, align = 'center') {
  setFont(size, 800);
  const w = ctx.measureText(str).width + size * 1.4, h = size + 10;
  const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  ctx.fillStyle = col; rrect(x0, y - h / 2, w, h, h / 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(str, x0 + w / 2, y + 1); ctx.textBaseline = 'alphabetic';
  return w;
}
// key cap like [J], drawn as a small rounded box
function keycap(str, x, y, size = 12) {
  setFont(size, 800);
  const w = Math.max(size + 8, ctx.measureText(str).width + 10), h = size + 8;
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; rrect(x, y - h / 2, w, h, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1; rrect(x + 0.5, y - h / 2 + 0.5, w - 1, h - 1, 4); ctx.stroke();
  ctx.fillStyle = '#e8dce0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(str, x + w / 2, y + 1); ctx.textBaseline = 'alphabetic';
  return w;
}
// a row of hints: [['J','공격'], ['K','대시']] centred at (cx, y)
function hintRow(items, cx, y, size = 12) {
  setFont(size, 600);
  let tw = 0;
  const parts = items.map(([k, l]) => { setFont(size, 800); const kw = Math.max(size + 8, ctx.measureText(k).width + 10); setFont(size, 600); const lw = ctx.measureText(l).width; tw += kw + 6 + lw + 18; return [k, l, kw, lw]; });
  tw -= 18;
  let x = cx - tw / 2;
  for (const [k, l, kw, lw] of parts) {
    keycap(k, x, y, size);
    setFont(size, 600); ctx.fillStyle = '#b8a6ae'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(l, x + kw + 6, y + 1); ctx.textBaseline = 'alphabetic';
    x += kw + 6 + lw + 18;
  }
}

// clickable UI buttons: drawn each frame into uiBtns, clicks are checked against last frame's list.
// hover and keyboard focus look the same on every button (crimson fill sweep, gold edge); col only tints the idle border
const FOCUS_FILL = '#ff5577';
function uiButton(id, x, y, w, h, label, on, col = '#ff5577', focus = false) {
  const hov = on && (focus || PTR.on && mx >= x && mx <= x + w && my >= y && my <= y + h);
  const k = anim('btn:' + id, hov ? 1 : 0, 18), pr = anim('btnp:' + id, 0, 10);
  ctx.save();
  if (pr > 0.01) { ctx.translate(x + w / 2, y + h / 2); ctx.scale(1 - pr * 0.04, 1 - pr * 0.04); ctx.translate(-x - w / 2, -y - h / 2); }
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, on ? 'rgba(46,18,28,0.95)' : 'rgba(26,16,22,0.7)'); g.addColorStop(1, on ? 'rgba(20,7,13,0.95)' : 'rgba(16,10,14,0.7)');
  ctx.fillStyle = g; rrect(x, y, w, h, 6); ctx.fill();
  if (k > 0.01) {
    ctx.save(); rrect(x, y, w, h, 6); ctx.clip();
    const sg = ctx.createLinearGradient(x, 0, x + w, 0);
    sg.addColorStop(0, hexA(FOCUS_FILL, 0.4 * k)); sg.addColorStop(1, hexA(FOCUS_FILL, 0.06 * k));
    ctx.fillStyle = sg; ctx.fillRect(x, y, w * (0.25 + 0.75 * k), h);
    ctx.fillStyle = hexA(GOLD, k); ctx.fillRect(x, y, 3, h);
    ctx.restore();
  }
  ctx.lineWidth = 1; ctx.strokeStyle = !on ? 'rgba(255,255,255,0.1)' : k > 0.02 ? hexA(GOLD, 0.35 + 0.65 * k) : hexA(col, 0.35);
  rrect(x + 0.5, y + 0.5, w - 1, h - 1, 6); ctx.stroke();
  if (k > 0.02) { ctx.shadowColor = hexA(GOLD, 0.35 * k); ctx.shadowBlur = 10 * k; rrect(x + 0.5, y + 0.5, w - 1, h - 1, 6); ctx.stroke(); ctx.shadowBlur = 0; }
  setFont(Math.min(16, h * 0.4), 700);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = on ? (k > 0.5 ? '#ffffff' : '#e9dde1') : '#6a5a62';
  ctx.fillText(label, x + w / 2 + k * 3, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
  uiBtns.push({ id, x, y, w, h, on });
}
function clickedBtn() {
  if (!okHit('Mouse0')) return null;
  const b = uiBtns.find(b => b.on && mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h);
  if (b) { animSet('btnp:' + b.id, 1); SFX.ui(); }
  return b ? b.id : null;
}
// '#rgb', '#rrggbb' or 'rgb(a)(...)' with a new alpha
function hexA(col, a) {
  if (col[0] === '#') {
    let h = col.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h.slice(0, 6), 16);
    return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
  }
  const m = col.match(/rgba?\(([^)]+)\)/);
  return m ? `rgba(${m[1].split(',').slice(0, 3).join(',')},${a})` : col;
}

// vertical menu (title, pause): items [{ id, label, sub?, badge?, on? }], returns the id activated this frame or null.
// mouse hover moves the selection; a highlight bar glides to the selected row
function vMenu(key, items, x, y, w, rowH, sel, opts = {}) {
  let act = null;
  const t0 = opts.appear == null ? 1 : opts.appear;
  const hy = anim(key + ':bar', y + sel * rowH, 16);
  // highlight bar
  const bg = ctx.createLinearGradient(x - 20, 0, x + w, 0);
  bg.addColorStop(0, 'rgba(200,30,60,0.38)'); bg.addColorStop(0.6, 'rgba(200,30,60,0.10)'); bg.addColorStop(1, 'rgba(200,30,60,0)');
  ctx.globalAlpha = t0; ctx.fillStyle = bg; ctx.fillRect(x - 20, hy + 4, w + 20, rowH - 8);
  ctx.fillStyle = CRIM; ctx.fillRect(x - 20, hy + 4, 3, rowH - 8);
  ctx.globalAlpha = 1;
  items.forEach((it, i) => {
    const iy = y + i * rowH, on = it.on !== false;
    const ap = clamp01((t0 * (items.length + 2) - i) / 2);
    if (ap <= 0) return;
    const hov = mx >= x - 20 && mx <= x + w && my >= iy && my <= iy + rowH;
    if (hov && mouseMoved && on) opts.onHover && opts.onHover(i);
    const k = anim(key + ':' + i, i === sel ? 1 : 0, 16);
    ctx.save(); ctx.globalAlpha = ap * (on ? 1 : 0.4);
    const tx = x + k * 16 - (1 - ease.out(ap)) * 40;
    if (k > 0.02) {
      ctx.fillStyle = hexA(GOLD, k);
      const dy = iy + rowH / 2;
      ctx.beginPath(); ctx.moveTo(tx - 14, dy - 5); ctx.lineTo(tx - 9, dy); ctx.lineTo(tx - 14, dy + 5); ctx.lineTo(tx - 19, dy); ctx.fill();
    }
    setFont(opts.size || 26, 700, FONT_HEAD);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 6;
    ctx.fillStyle = k > 0.5 ? '#ffffff' : '#c9b6bd';
    ctx.fillText(it.label, tx, iy + rowH / 2 - (it.sub ? 7 : 0));
    ctx.shadowBlur = 0;
    const lw = ctx.measureText(it.label).width;
    if (it.sub) { setFont(12, 500); ctx.fillStyle = k > 0.5 ? '#e0b8c2' : '#7f6c74'; ctx.fillText(it.sub, tx, iy + rowH / 2 + 15); }
    ctx.textBaseline = 'alphabetic';
    if (it.badge) pill(it.badge, tx + lw + 14, iy + rowH / 2 - (it.sub ? 7 : 0), '#c8213d', 11, 'left');
    ctx.restore();
    if (on && hov && okHit('Mouse0')) act = it.id;
  });
  return act;
}

// ---------------------------------------------------------------- confirm guard
// Menus confirm with Enter / Space / click (and the level-up digits). J and Z are attack keys only: a menu never reads them,
// so an attack mash can't pick a card, skip the result screen or start a new run.
// On top of that, after gateInput(sec):
//  - confirm presses are ignored for sec seconds,
//  - a key that was already held at that moment counts only after it is released and pressed again,
//  - every confirm press while locked pushes the lock out a little, so mashing never confirms; a deliberate press after a short pause does.
// noteState() arms it on every screen change (longer when leaving combat). Use okHit() instead of hit() for confirm/choice keys.
const CONFIRM_KEYS = ['Enter', 'NumpadEnter', 'Space', 'Mouse0'];
const ATTACK_ONLY_KEYS = new Set(['KeyJ', 'KeyZ']);
const GATE = { t: 0, held: {} };
// pointer focus: mouse hover only highlights while the mouse is the thing being used (a key press hands focus back to the keyboard)
const PTR = { on: false };
function gateInput(sec = 0.45) {
  GATE.t = Math.max(GATE.t, sec);
  for (const k in keys) if (keys[k]) GATE.held[k] = true;
  if (pressed.Mouse0) GATE.held.Mouse0 = true;
}
// called once per tick (12_main.js)
function gateTick(dt) {
  if (GATE.t > 0) {
    if (CONFIRM_KEYS.some(k => pressed[k])) GATE.t = Math.max(GATE.t, 0.3);
    GATE.t -= dt;
  }
  for (const k in GATE.held) if (k === 'Mouse0' ? !pressed.Mouse0 : !keys[k]) delete GATE.held[k];
  if (mouseMoved || pressed.Mouse0 || pressed.Mouse2) PTR.on = true;
  else for (const k in pressed) if (!k.startsWith('Mouse')) { PTR.on = false; break; }
}
const botDriven = () => SIM || (typeof BOT !== 'undefined' && BOT.on);
const confirmReady = () => GATE.t <= 0 || botDriven();
// like hit(), but respects the guard and drops the attack keys: okHit('Enter', 'Space')
function okHit(...ks) {
  if (!confirmReady()) return false;
  // the auto-play bot still closes screens with J
  return ks.some(k => pressed[k] && !GATE.held[k] && (!ATTACK_ONLY_KEYS.has(k) || botDriven()));
}

// screen transitions: a short dark fade whenever the state changes between full screens
let lastState = null, transT = 0;
const OVERLAY_STATES = new Set(['levelup', 'chest', 'paused']);
function noteState() {
  if (state !== lastState) {
    if (state === 'title' && typeof titleUI !== 'undefined') titleUI.t = 0;
    if (!OVERLAY_STATES.has(state) && !OVERLAY_STATES.has(lastState) && lastState) transT = 0.32;
    // screens that interrupt combat get the long guard; menu-to-menu moves a short one
    gateInput(lastState === 'play' && state !== 'paused' ? 0.5 : 0.18);
    lastState = state;
  }
}
function drawTransition() {
  if (transT <= 0) return;
  ctx.fillStyle = `rgba(4,1,4,${ease.in(transT / 0.32) * 0.95})`; ctx.fillRect(0, 0, W, H);
}
// full-screen backdrop for menu screens: dim the world, warm vignette, slow fog
function menuBackdrop(dim = 0.72) {
  ctx.fillStyle = `rgba(6,2,6,${dim})`; ctx.fillRect(0, 0, W, H);
  const v = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.2, W / 2, H / 2, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.75)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const fx = ((titleT * (8 + i * 5)) % (W + 600)) - 300, fy = H * (0.7 + i * 0.1);
    const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, 380);
    g.addColorStop(0, 'rgba(120,20,40,0.06)'); g.addColorStop(1, 'rgba(120,20,40,0)');
    ctx.fillStyle = g; ctx.fillRect(fx - 380, fy - 380, 760, 760);
  }
  ctx.globalCompositeOperation = 'source-over';
}
// screen header: big serif title at top-left with subtitle and a fading underline
function screenHeader(title, sub) {
  setFont(40, 900, FONT_HEAD); ctx.textAlign = 'left';
  ctx.shadowColor = 'rgba(200,20,50,0.5)'; ctx.shadowBlur = 18;
  const g = ctx.createLinearGradient(0, 30, 0, 74); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#ff9aae');
  ctx.fillStyle = g; ctx.fillText(title, 48, 72);
  ctx.shadowBlur = 0;
  const tw = ctx.measureText(title).width;
  const lg = ctx.createLinearGradient(48, 0, 48 + tw + 220, 0); lg.addColorStop(0, 'rgba(232,60,90,0.9)'); lg.addColorStop(1, 'rgba(232,60,90,0)');
  ctx.fillStyle = lg; ctx.fillRect(48, 84, tw + 220, 1.5);
  if (sub) { setFont(14, 500); ctx.fillStyle = MUTED; ctx.fillText(sub, 48, 106); }
}
// blood currency readout with icon, right-aligned at (x, y)
function bloodReadout(x, y, size = 30) {
  setFont(size, 800, FONT_DISP);
  const s = SAVE.blood.toLocaleString(), w = ctx.measureText(s).width;
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffe2a8'; ctx.shadowColor = 'rgba(255,60,90,0.5)'; ctx.shadowBlur = 12;
  ctx.fillText(s, x, y); ctx.shadowBlur = 0;
  drawBloodIcon(x - w - size * 0.55, y - size * 0.34, size / 22);
  return w;
}
