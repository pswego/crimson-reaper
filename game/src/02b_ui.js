"use strict";
// ================================================================ UI kit: pixel fonts, palette, frames, buttons, menus
// Everything here is drawn on whole pixels in 2px steps (one sprite texel = 2 logical px, see 02_sprites.js):
// flat fills, 2px outlines and bevels, notched corners. No gradients, blur or rounded boxes.
// Fonts (index.html @font-face, assets/fonts): Galmuri bitmap fonts, used only at whole multiples of their pixel size
// (Galmuri14 15px, Galmuri11 12px / bold, Galmuri9 10px); Jacquard 24 for the logo only.
const FONT_UI = 'Galmuri11', FONT_HEAD = 'Galmuri11', FONT_DISP = 'Jacquard24';
// palette: stone and iron for frames, bone for text, blood / ember / candle for meaning (hurt, power, ready).
// Every colour is one of the sprites' 48 (game/assets/palette.json, ramp and index in the comment).
const PAL = {
  ink: '#060608', ink2: '#141013', stone: '#221c1a', stone2: '#322b28',          // outline, dark 1-3
  stone3: '#423934', iron: '#5a4e44', iron2: '#796755',                         // bone 0-2
  bone0: '#a08662', bone: '#c7b08b', bone2: '#e4d2aa',                          // bone 3-5
  blood0: '#73172d', blood: '#b4202a', blood2: '#df3e23', blood3: '#e86a73',    // blood 0-3
  ember: '#fa6a0a', candle: '#dba463', candle0: '#bb7547', flame: '#ffd541',    // fire 0, gold 2, gold 1, fire 2
  moss: '#a6fcdb', teal: '#477d85', teal2: '#20d6c7', steel: '#6d758d', steel2: '#b3b9d1', // ghost 3, ghost 1-2, steel 2, 4
};
const GOLD = PAL.candle, GOLD_D = PAL.candle0, CRIM = PAL.blood2, INK = PAL.bone2, MUTED = PAL.bone0;
// which face and size a requested size maps to: only the crisp sizes exist
const FONT_STEPS = [
  [10, 'Galmuri9', 400], [12, 'Galmuri11', 0], [15, 'Galmuri14', 400], [20, 'Galmuri9', 400], [24, 'Galmuri11', 0],
  [30, 'Galmuri14', 400], [36, 'Galmuri11', 700], [48, 'Galmuri11', 700], [60, 'Galmuri11', 700],
];
function fontCss(size, weight = 700, family = FONT_UI) {
  if (family === FONT_DISP) return `400 ${Math.max(43, Math.round(size / 43) * 43)}px ${FONT_DISP}`;
  let st = FONT_STEPS[0];
  for (const s of FONT_STEPS) if (size >= s[0] - (s[0] <= 15 ? 1.5 : 3)) st = s;
  const w = st[2] || (weight >= 700 || st[0] === 12 ? 700 : 400);   // no hairline text: strokes of two pixels, like the drawings (screen judges, 2026-12-30)
  return `${w} ${st[0]}px ${st[1]}`;
}
const fontPx = css => +css.match(/(\d+)px/)[1];
let fontsReady = !document.fonts, fontsOk = fontsReady;   // fontsOk: really loaded, so text may be cached
if (document.fonts) {
  Promise.all(['400 12px Galmuri11', '700 12px Galmuri11', '15px Galmuri14', '10px Galmuri9', '43px Jacquard24']
    .map(f => document.fonts.load(f))).then(() => { fontsReady = fontsOk = true; textClear(); }, () => { fontsReady = true; });
  setTimeout(() => { fontsReady = true; }, 4000);
}
const px2 = v => Math.round(v / 2) * 2;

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

function setFont(size, weight = 700, family = FONT_UI) { ctx.font = fontCss(size, weight, family); }
// pixel text: whole-pixel position whatever the alignment, optional 1-pixel outline (out) and hard drop shadow (sh).
// The outline is the text stamped around itself, not strokeText (that one is anti-aliased and round).
// Outlined and shadowed text is 2 to 10 stamps; a text seen for the 4th time is kept as a picture (at the canvas' own
// resolution, so not a pixel changes) and drawn once from then on.
const textW = new Map(), textPics = new Map(), textSeen = new Map();
function textClear() { textW.clear(); for (const c of textPics.values()) c.width = 0; textPics.clear(); textSeen.clear(); }
function textWidth(font, str) {
  const key = font + '|' + str; let w = textW.get(key);
  if (w === undefined) { w = ctx.measureText(str).width; if (fontsOk) { if (textW.size > 3000) textW.clear(); textW.set(key, w); } }
  return w;
}
// on paper the same words are written in ink: inked(draw) turns every light colour of ptext into a dark one, without outline or shadow
let inkOn = false;
const INKC = { [PAL.bone2]: PAL.ink2, [PAL.bone]: PAL.ink2, [PAL.bone0]: PAL.iron, [PAL.iron2]: PAL.iron2, [PAL.candle]: PAL.blood0, [PAL.candle0]: PAL.blood0, [PAL.flame]: PAL.blood0, [PAL.moss]: '#333941', [PAL.teal2]: '#333941', [PAL.blood2]: PAL.blood, [PAL.blood3]: PAL.blood, '#fff': PAL.ink2, '#d9c4cb': PAL.ink2, '#a8949c': PAL.iron, '#e8c27a': PAL.blood0 };
function inked(draw) { inkOn = true; draw(); inkOn = false; }
function ptext(str, x, y, col, o = {}) {
  if (inkOn) { col = INKC[col] || col; if (o.sh || o.out) o = { ...o, sh: null, out: null }; }
  str = String(str);
  if (o.size) setFont(o.size, o.weight == null ? 700 : o.weight, o.family);
  const font = ctx.font, align = o.align || 'left', w = textWidth(font, str);
  const x0 = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x), y0 = Math.round(y);
  const fp = fontPx(font), k = o.k || (fp >= 36 ? 3 : fp >= 20 ? 2 : 1);   // outline = one texel of the font
  if ((o.out || o.sh) && !o.base && fontsOk && str) {
    const key = SC + font + '|' + (o.out || '') + '|' + (o.sh || '') + '|' + k + '|' + col + '|' + str;
    let c = textPics.get(key);
    const pad = Math.ceil(fp / 4) + 2 * k + 2, up = Math.ceil(fp * 1.3) + pad;
    if (!c) {
      const n = (textSeen.get(key) || 0) + 1;
      if (textSeen.size > 1500) textSeen.clear();
      textSeen.set(key, n);
      if (n >= 4) {
        if (textPics.size >= 300) { let q = 100; for (const [kk, cc] of textPics) { cc.width = 0; textPics.delete(kk); if (!--q) break; } }
        c = document.createElement('canvas'); c.width = Math.ceil(w + 2 * pad) * SC; c.height = Math.ceil(up + fp * 0.5 + pad) * SC;
        const g = c.getContext('2d'); g.setTransform(SC, 0, 0, SC, 0, 0); g.font = font;
        stampText(g, str, pad, up, col, o, k); textPics.set(key, c);
      }
    }
    if (c) {
      const m = ctx.getTransform();
      if (m.a === SC && m.d === SC && !m.b && !m.c) { ctx.drawImage(c, x0 - pad, y0 - up, c.width / SC, c.height / SC); return w; }
    }
  }
  stampText(ctx, str, x0, y0, col, o, k);
  return w;
}
function stampText(g, str, x0, y0, col, o, k) {
  const ta = g.textAlign, tb = g.textBaseline;
  g.textAlign = 'left'; g.textBaseline = o.base || 'alphabetic';
  if (o.sh) { g.fillStyle = o.sh; g.fillText(str, x0 + (o.out ? 0 : k), y0 + k * (o.out ? 2 : 1)); }
  if (o.out) {
    g.fillStyle = o.out;
    for (const [dx, dy] of [[-k, 0], [k, 0], [0, -k], [0, k], [-k, -k], [k, -k], [-k, k], [k, k]]) g.fillText(str, x0 + dx, y0 + dy);
  }
  g.fillStyle = col; g.fillText(str, x0, y0); if (g.font.includes('15px')) g.fillText(str, x0 + 1, y0);   // Galmuri14 has no bold cut: struck twice
  g.textAlign = ta; g.textBaseline = tb;
}
// several lines ('\n' or an array), one under another; returns the height used
function plines(lines, x, y, col, lh, o = {}) {
  const arr = Array.isArray(lines) ? lines : String(lines).split('\n');
  arr.forEach((l, i) => ptext(l, x, y + i * lh, col, o));
  return arr.length * lh;
}
// wraps each '\n' line to maxW with the current font
function wrapLines(str, maxW) {
  const out = [];
  for (const line of String(str).split('\n')) out.push(...wrapText(line, maxW));
  return out;
}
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
// plain box on the 2px grid (kept under the old name for the few callers left; there is no radius any more)
function prect(x, y, w, h) { ctx.beginPath(); ctx.rect(px2(x), px2(y), px2(w), px2(h)); }
const rrect = prect;   // old name, for any caller left
const box = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
// a window, a card or a cell, made of what this screen is made of (02d_plates.js MAT). o.edge = a strip of colour let into the frame
// (rarity), or the cursor when it is candle yellow; o.fill = its inside; o.mat, o.tone = another material than the screen's; o.thin = a bare box
function pframe(x, y, w, h, o = {}) {
  x = px2(x); y = px2(y); w = px2(w); h = px2(h);
  if (o.thin) { box(x, y, w, h, PAL.ink); box(x + 2, y + 2, w - 4, h - 4, o.fill || PAL.stone); return; }
  const cur = o.edge === PAL.candle0 || o.edge === PAL.candle, m = matOf(), fill = o.fill === PAL.stone || o.fill === PAL.ink2 && !o.edge ? undefined : o.fill;
  plate(o.mat || m[0], x, y, w, h, { tone: o.mat ? o.tone : o.tone || m[1], fill, t: o.t });
  if (cur) focusRim(x, y, w, h);
  else if (o.edge && o.edge !== PAL.iron) { const d = w < 180 || h < 120 ? 2 : 4; box(x + d, y + d, w - 2 * d, 2, o.edge); box(x + d, y + h - d - 2, w - 2 * d, 2, o.edge); box(x + d, y + d, 2, h - 2 * d, o.edge); box(x + w - d - 2, y + d, 2, h - 2 * d, o.edge); }
}
// sunken well (icon boxes, bar troughs): dark top-left edge, light bottom-right
function well(x, y, w, h, fill = PAL.ink2) {
  x = px2(x); y = px2(y); w = px2(w); h = px2(h);
  box(x, y, w, h, PAL.ink); box(x + 2, y + 2, w - 2, h - 2, PAL.stone3); box(x + 2, y + 2, w - 4, h - 4, fill);
}
// window panel: a frame and, optionally, a plain heading in its top band
function panel(x, y, w, h, o = {}) {
  const a = o.alpha == null ? 1 : o.alpha;
  ctx.save(); ctx.globalAlpha *= a;
  pframe(x, y, w, h, { edge: o.edge, fill: o.fill });
  if (o.title) titlePlate(o.title, x + w / 2, y + 34, o.titleSize || 24);
  ctx.restore();
}
// a sheet of paper lying on the dark: the pages of the ledger, the pay slip and the duty sheet, so that not every window is the same iron box.
// A folded corner at the top right, holes down the left edge (o.holes), ruled lines from o.rule[0] on, one every o.rule[1]. Text on it is dark (INKED)
const INKED = { text: PAL.ink2, dim: PAL.iron, red: PAL.blood, line: '#a08662' };
function paper(x, y, w, h, o = {}) {
  x = px2(x); y = px2(y); w = px2(w); h = px2(h); const f = o.flat ? 0 : 22;
  box(x + 6, y + 6, w, h, PAL.ink);   // it lies a little above the table
  box(x, y, w - f, h, PAL.bone); if (f) { box(x + w - f, y + f, f, h - f, PAL.bone); for (let k = 0; k < f; k += 2) box(x + w - f, y + k, k, 2, PAL.bone); }
  box(x, y, w - f, 2, PAL.bone2); box(x, y, 2, h, PAL.bone2); box(x, y + h - 2, w, 2, PAL.bone0); box(x + w - 2, y + f, 2, h - f, PAL.bone0);
  if (f) for (let k = 0; k < f; k += 2) box(x + w - f, y + k, k + 2, 2, k > f - 4 ? PAL.iron2 : k ? PAL.bone2 : PAL.bone0);
  if (o.rule) for (let ly = y + o.rule[0]; ly < y + h - (o.rule[2] || 20); ly += o.rule[1]) box(x + (o.holes ? 34 : 16), ly, w - (o.holes ? 50 : 32), 2, '#b59a72');
  if (o.holes) for (let k = 0; k < o.holes; k++) { const hy = px2(y + h * (k + 0.5) / o.holes) - 6; box(x + 12, hy, 8, 12, PAL.ink2); box(x + 10, hy + 2, 12, 8, PAL.ink2); box(x + 12, hy + 12, 8, 2, PAL.bone2); }
}
// a rubber stamp: two frames and a word, worn through in places (the same places every time)
function stamp(str, cx, cy, size = 24, col = PAL.blood, bg = PAL.bone) {
  setFont(size, 700); const w = px2(ctx.measureText(str).width + size * 1.2), h = px2(size * 1.9), x = px2(cx - w / 2), y = px2(cy - h / 2);
  for (const [i, c] of [[0, col], [4, bg]]) box(x + i, y + i, w - i * 2, h - i * 2, c);
  ptext(str, cx, y + h / 2 + size * 0.36, col, { align: 'center' });
  for (let k = 0; k < w * h / 200; k++) { const r = tileHash(k * 7 + str.length, k * 13 + 5), sx = px2(r % (w - 2)), sy = px2((r >>> 9) % (h - 2)); box(x + sx, y + sy, 2, 2, bg); }
}
// window heading: just the words (no ornament lines or diamonds)
function titlePlate(str, cx, y, size = 24, col = PAL.bone2) {
  ptext(str, cx, y, col, { size, align: 'center', sh: PAL.ink });
}
// a groove between two parts of a window: a dark line with a light line under it
function divider(cx, y, w) {
  const x = px2(cx - w / 2); y = px2(y); w = px2(w);
  if (inkOn) { box(x, y, w, 2, INKED.line); return; }
  box(x, y, w, 2, PAL.ink); box(x, y + 2, w, 2, PAL.stone3);
}
// small tag, for the few states that need one ('보유', '해금 가능'): a flat box with a 2px outline
function pill(str, x, y, col = PAL.blood, size = 12, align = 'center') {
  setFont(size, 700);
  const w = px2(ctx.measureText(str).width + 16), h = 20;
  const x0 = px2(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x), y0 = px2(y - h / 2);
  box(x0, y0, w, h, PAL.ink); box(x0 + 2, y0 + 2, w - 4, h - 4, col);
  ptext(str, x0 + w / 2, y0 + 15, PAL.bone2, { align: 'center' });
  return w;
}
// key cap like [J]: a small key with a darker bottom edge
function keycap(str, x, y, size = 12) {
  setFont(10, 400); const was = inkOn; inkOn = false;
  const w = px2(Math.max(18, ctx.measureText(str).width + 10)), h = 18, x0 = px2(x), y0 = px2(y - h / 2);
  box(x0, y0, w, h, PAL.ink); box(x0 + 2, y0 + 2, w - 4, h - 6, PAL.stone3); box(x0 + 2, y0 + h - 4, w - 4, 2, PAL.iron);
  ptext(str, x0 + w / 2, y0 + 12, PAL.bone2, { align: 'center' }); inkOn = was;
  return w;
}
// a row of hints: [['J','공격'], ['K','대시']] centred at (cx, y). Shown only while the keyboard is the last input: with
// the mouse in hand the row is hidden, as games that switch prompts by input device do (final AI-tell audit, item 31)
function hintRow(items, cx, y, size = 12) {
  if (PTR.on || TOUCH.on || COARSE) return;
  const parts = items.map(([k, l]) => { setFont(10, 400); const kw = px2(Math.max(18, ctx.measureText(k).width + 10)); setFont(12, 400); return [k, l, kw, ctx.measureText(l).width]; });
  const tw = parts.reduce((s, [, , kw, lw]) => s + kw + 6 + lw + 18, -18);
  let x = cx - tw / 2;
  for (const [k, l, kw, lw] of parts) {
    keycap(k, x, y, size);
    setFont(12, 400); ptext(l, px2(x) + kw + 6, px2(y) + 5, PAL.bone0);
    x += kw + 6 + lw + 18;
  }
}

// clickable UI buttons: drawn each frame into uiBtns, clicks are checked against last frame's list.
// a board nailed on at both ends. Hover and keyboard focus look the same: a candle-yellow line round it. A click sinks it 2px for a moment
function uiButton(id, x, y, w, h, label, on, col, focus = false) {
  const hov = on && (focus || PTR.on && mx >= x && mx <= x + w && my >= y && my <= y + h);
  const down = (UIA['btnp:' + id] || 0) > 0.5 ? 2 : 0;
  UIA['btnp:' + id] = Math.max(0, (UIA['btnp:' + id] || 0) - uiDt * 8);
  plate('board', x, y + down, w, h, { tone: on ? matOf()[2] : 'dark' }); if (hov || focus) focusRim(x, y + down, w, h);
  setFont(h >= 40 ? 20 : 12, 700); const wide = h >= 40 && ctx.measureText(label).width > w - 28; if (wide) setFont(12, 700);
  ptext(label, x + w / 2, y + down + Math.round(h / 2) + (h >= 40 && !wide ? 7 : 5), !on ? PAL.iron2 : hov ? PAL.bone2 : PAL.bone, { align: 'center', sh: PAL.ink });
  uiBtns.push({ id, x, y, w, h, on });
}
function clickedBtn() {
  if (!okHit('Mouse0')) return null;
  let b = uiBtns.find(b => b.on && mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h);
  // a finger that just misses means the nearest button: many are 26 px high on a tablet, 15 on a phone
  if (!b && TOUCH.on) {
    let best = 15; const all = uiBtns.some(b => !b.on && mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) ? [] : uiBtns;
    for (const q of all) if (q.on) { const d = Math.hypot(Math.max(q.x - mx, 0, mx - q.x - q.w), Math.max(q.y - my, 0, my - q.y - q.h)); if (d < best) { best = d; b = q; } }
  }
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
// mouse hover moves the selection; a pixel pointer stands left of the selected row (it nudges 2px, in steps).
// The rows are there at once: no slide-in.
function vMenu(key, items, x, y, w, rowH, sel, opts = {}) {
  let act = null, iy = y;
  const big = (opts.size || 26) >= 22, full = rowH;
  items.forEach((it, i) => {
    const line = it.sub && !opts.inline;   // inline (the title): one line a row, what it says about itself at the right end, a badge in its place
    rowH = line || opts.inline ? full : opts.bare || full;      // bare: the height of a row with no second line
    const on = it.on !== false, cur = i === sel;
    const hov = mx >= x - 30 && mx <= x + w && my >= iy && my <= iy + rowH;
    if (hov && mouseMoved && on) opts.onHover && opts.onHover(i);
    const ly = iy + Math.round(rowH / 2) + (line ? 0 : big ? 9 : 6);
    if (cur) pointer(x - 22 + ((time * 3 | 0) % 2) * 2, ly - (big ? 9 : 6));
    setFont(big ? 24 : 15, 700);
    const lw = ptext(it.label, x, ly, !on ? PAL.iron2 : cur ? PAL.bone2 : PAL.bone, { sh: PAL.ink });
    if (line) { setFont(12, 400); ptext(it.sub, x, ly + 18, cur ? PAL.bone2 : PAL.bone0); }
    else if (it.sub && !it.badge) { setFont(12, 400); ptext(it.sub, x + opts.inline, ly - 2, cur ? PAL.bone2 : PAL.bone0, { align: 'right' }); }
    if (it.badge && opts.inline) { setFont(12, 700); ptext(it.badge, x + opts.inline, ly - 2, PAL.candle, { align: 'right', sh: PAL.ink }); }
    else if (it.badge) tag(it.badge, x + lw + 14, ly - (big ? 9 : 6), PAL.candle);
    if (on && hov && okHit('Mouse0')) act = it.id;
    iy += rowH;
  });
  return act;
}
// the menu pointer: a small right-pointing wedge in 2px texels, with a dark rim
function pointer(x, y, col = PAL.candle) {
  x = px2(x); y = px2(y);
  const rows = [1, 2, 3, 4, 3, 2, 1];
  rows.forEach((n, r) => { box(x - 2, y - 8 + r * 2, n * 2 + 4, 2, PAL.ink); });
  rows.forEach((n, r) => { box(x, y - 8 + r * 2, n * 2, 2, col); });
}
// a short note next to a label ('해금 가능'): coloured text in square brackets, no box
function tag(str, x, y, col = PAL.candle) {
  setFont(12, 700);
  return ptext(`[${str}]`, x, y + 5, col, { sh: PAL.ink });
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
const OVERLAY_STATES = new Set(['levelup', 'chest', 'area', 'paused']);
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
  // stepped fade (four levels), like a palette fade rather than a smooth dissolve
  const k = Math.ceil(ease.in(transT / 0.32) * 4) / 4;
  ctx.fillStyle = `rgba(6,6,8,${k * 0.95})`; ctx.fillRect(0, 0, W, H);
}
// what is behind a menu: the room it is in (02d_plates.js)
function menuBackdrop() { drawRoom(); }
// screen header: the title at top-left in the large pixel face, a 2px rule under it, the subtitle under that
function screenHeader(title, sub) {
  setFont(36, 700);
  ptext(title, 48, 72, PAL.bone2, { sh: PAL.ink, k: 2 });
  if (sub) { setFont(12, 400); ptext(sub, 48, 98, PAL.bone, { sh: PAL.ink }); }
}
// blood currency readout with icon, right-aligned at (x, y)
function bloodReadout(x, y, size = 30) {
  setFont(size >= 28 ? 36 : 24, 700);
  const s = SAVE.blood.toLocaleString();
  const w = ptext(s, x, y, PAL.bone2, { align: 'right', sh: PAL.ink });
  drawBloodIcon(x - w - 16, y - (size >= 28 ? 14 : 10), size >= 28 ? 2 : 2);
  return w;
}
// small hand-placed pixel pictures (icons the sprite sheets don't have): rows of characters, one per texel,
// '.' = empty, other characters look up cols. Drawn once to a canvas and reused; (x, y) = centre.
const PIXMAPS = {
  crystal: ['...o...', '..oHo..', '.oHLMo.', 'oHLMMDo', 'oLMMMDo', 'oLMMDDo', '.oMDDo.', '..oDo..', '...o...'],
  crystalS: ['..o..', '.oHo.', 'oLMDo', 'oLMDo', 'oMMDo', '.oDo.', '..o..'],
  skull: ['..ooooo..', '.oBBBBBo.', 'oBBBBBBBo', 'oBBBBBBBo', 'oBooBooBo', 'oBooBooBo', 'oDBBoBBDo', '.oDBBBDo.', '.oBoBoBo.', '..o.o.o..'],
  check: ['......ooo', '.....oCCo', 'oo..oCCo.', 'oCooCCo..', 'oCCCCo...', '.oCCo....', '..oo.....'],
  lock: ['.oooooo.', '.oIIIIo.', '.oIooIo.', '.oIooIo.', 'oooooooo', 'oBBBBBBo', 'oBBooBBo', 'oBBooBBo', 'oBBBBBBo', 'oooooooo'],
};
const PIXCOL = {
  crystal: { o: PAL.ink, H: '#f5a097', L: PAL.blood2, M: PAL.blood, D: PAL.blood0 },
  lock: { o: PAL.ink, I: PAL.iron2, B: PAL.iron }, skull: { o: PAL.ink, B: PAL.bone2, D: PAL.bone0 },
  check: { o: PAL.ink, C: PAL.candle },
};
const pixCache = {};
function pixmap(name, x, y, t = 2, cols) {
  const key = name + t + (cols ? JSON.stringify(cols) : '');
  let c = pixCache[key];
  if (!c) {
    const rows = PIXMAPS[name], pal = cols || PIXCOL[name.replace(/S$/, '')] || {};
    c = pixCache[key] = document.createElement('canvas'); c.width = rows[0].length * t; c.height = rows.length * t;
    const g = c.getContext('2d');
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.' && pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(i * t, j * t, t, t); } }));
  }
  ctx.drawImage(c, Math.round(x - c.width / 2), Math.round(y - c.height / 2));
}
// light as dithered bands on the texel grid, the way pixel-art lighting is painted: sparse dots on the outside, a
// checkerboard inside that, solid at the centre. The caller draws it with 'lighter', so rgb is how much each lit texel
// brightens (an opaque colour, no translucent disc). sy squashes it for the floor.
const lightPat = {};
function lightFill(kind, rgb) {   // kind 'q' = one texel in four, 'h' = checkerboard; read by pxEllipse
  const key = kind + rgb;
  return lightPat[key] || (lightPat[key] = { key, kind, rgb: `rgb(${rgb})` });
}
function pxLight(cx, cy, r, rgb, u = 2, sy = 1) {
  if (Array.isArray(rgb)) rgb = rgb.map(v => Math.max(0, Math.round(v))).join(',');
  pxEllipse(cx, cy, r, r * sy, lightFill('q', rgb), u);
  pxEllipse(cx, cy, r * 0.66, r * 0.66 * sy, lightFill('h', rgb), u);
  pxEllipse(cx, cy, r * 0.36, r * 0.36 * sy, `rgb(${rgb})`, u);
}
// filled ellipse made of rows u high on a u grid (a pixel shadow / disc instead of an anti-aliased arc).
// u = 2 on screen; in the world pass give ATLAS_PX so it sits on the sprites' texel grid.
// Drawn from a small picture (one pixel per u) kept per size and colour: a shadow or a candle's light was 5 to 60
// fillRects, which an iPad could not keep up with. rx is taken to a quarter of u.
const ellPics = new Map();
function pxEllipse(cx, cy, rx, ry, col, u = 2) {
  const r = Math.max(1, Math.round(ry / u)), q = Math.round(rx / u * 4) / 4, R = Math.round(q);
  if (!(R > 0) || r > 2000 || R > 2000) return;
  const gx = Math.round(cx / u), gy = Math.round(cy / u), key = q + '|' + r + '|' + col;
  let c = ellPics.get(key);
  if (!c) {
    if (ellPics.size >= 700) { let n = 200; for (const [kk, cc] of ellPics) { cc.width = 0; ellPics.delete(kk); if (!--n) break; } }
    c = document.createElement('canvas'); c.width = 2 * R; c.height = 2 * r;
    const g = c.getContext('2d'); g.fillStyle = col;
    for (let j = 0; j < 2 * r; j++) {
      const yy = (j - r + 0.5) / r, hw = Math.round(q * Math.sqrt(Math.max(0, 1 - yy * yy)));
      if (hw > 0) g.fillRect(R - hw, j, hw * 2, 1);
    }
    ellPics.set(key, c);
  }
  ctx.drawImage(c, (gx - R) * u, (gy - r) * u, 2 * R * u, 2 * r * u);
}
// a glint: four points of light that open and close in three steps, on the texel grid (chests, prizes)
function glint(x, y, t, u = 2, col = PAL.flame) {
  const n = [1, 2, 3, 2, 1, 0, 0, 0, 0, 0][((t * 10) | 0) % 10]; if (!n) return;
  x = Math.round(x / u) * u; y = Math.round(y / u) * u;
  ctx.fillStyle = col; ctx.fillRect(x - n * u, y, (2 * n + 1) * u, u); ctx.fillRect(x, y - n * u, u, (2 * n + 1) * u);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(x - (n > 1 ? u : 0), y, (n > 1 ? 3 : 1) * u, u); if (n > 1) ctx.fillRect(x, y - u, u, 3 * u);
}
// direction arrow in 2px texels: oct = 0..7 (eighths of a turn, 0 = right, 2 = down). A triangle for the four sides,
// a corner wedge for the diagonals, turned by whole quarter turns only so the texels stay square.
const arrowCache = {};
function pixArrow(x, y, oct, col) {
  oct = ((oct % 8) + 8) % 8;
  const diag = oct % 2, key = diag + col;
  let c = arrowCache[key];
  if (!c) {
    const rows = [];
    if (!diag) for (let r = 0; r < 13; r++) { const n = 7 - Math.abs(r - 6); rows.push('o' + 'x'.repeat(Math.max(0, n - 1)) + 'o' + '.'.repeat(8 - n)); }
    else for (let r = 0; r < 9; r++) rows.push(r === 8 ? 'ooooooooo' : '.'.repeat(8 - r) + (r ? 'o' + 'x'.repeat(r - 1) : '') + 'o');
    const t = 2, cw = Math.max(...rows.map(r => r.length));
    c = arrowCache[key] = document.createElement('canvas'); c.width = cw * t; c.height = rows.length * t;
    const g = c.getContext('2d');
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') { g.fillStyle = ch === 'o' ? PAL.ink : col; g.fillRect(i * t, j * t, t, t); } }));
  }
  const quarter = diag ? (oct - 1) / 2 : oct / 2;
  ctx.save(); ctx.translate(px2(x), px2(y)); ctx.rotate(quarter * Math.PI / 2);
  ctx.drawImage(c, -c.width / 2 | 0, -c.height / 2 | 0);
  ctx.restore();
}
// red screen border (hit taken, low HP): two flat bands
function edgeTint(rgb, a) {
  const c = `rgb(${rgb})`;
  ctx.save(); ctx.globalAlpha *= Math.round(a * 20) / 20;
  ctx.fillStyle = c; ctx.fillRect(0, 0, W, 16); ctx.fillRect(0, H - 16, W, 16); ctx.fillRect(0, 16, 16, H - 32); ctx.fillRect(W - 16, 16, 16, H - 32);
  ctx.globalAlpha *= 0.45; ctx.fillRect(16, 16, W - 32, 12); ctx.fillRect(16, H - 28, W - 32, 12); ctx.fillRect(16, 28, 12, H - 56); ctx.fillRect(W - 28, 28, 12, H - 56);
  ctx.restore();
}
