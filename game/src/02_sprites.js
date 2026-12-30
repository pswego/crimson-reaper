"use strict";
// ================================================================ sprites
function tint(img, color) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return c;
}
// the atlas can span several pages (assets/atlas0.png, atlas1.png, ...); frame field 6 = page index.
// atlasImg / atlasWhite / atlasRed are arrays of pages; pass them to drawA as the source.
const atlasImg = ATLAS_SRC.map(() => new Image());
// pages after the big ones hold one hero each (build.py OWN_PAGE): their tinted copies are made when first drawn, or
// ten heroes would cost an iPad 40 MB for the nine that are not played
function tintPages(col) {
  const out = [];
  ATLAS_SRC.forEach((src, k) => { let c = /atlas/.test(src) ? tint(atlasImg[k], col) : null; Object.defineProperty(out, k, { enumerable: true, get: () => c || (c = tint(atlasImg[k], col)) }); });
  return out;
}
let atlasWhite = null, atlasRed = null, atlasGold = null, ready = false;
{
  let left = atlasImg.length;
  atlasImg.forEach((im, k) => {
    im.onload = () => {
      if (--left) return;
      atlasWhite = tintPages('#ffffff'); atlasRed = tintPages('#ff2050'); atlasGold = tintPages('#ffd77a');
      makeNumTints(); ready = true;
    };
    im.src = ATLAS_SRC[k];
  });
}
const pageOf = f => f[6] || 0;
const NF = name => ATLAS[name].length;

// Frames are [x, y, w, h, anchor x, anchor y, page, k] with w, h and the anchor in world units; the atlas holds the
// art at one pixel per texel and k is the world size of one texel (build.py, ATLAS_PX for world sprites).
const texOf = f => f[7] || 1;
// draws frame i of animation `name` with its anchor at (x, y).
// Pixel art (k != 1): a whole number of screen pixels per texel and the texel corners on one grid that starts at the
// world origin, so every sprite shares the floor's pixel grid and moves in whole art pixels (P-01, P-02, P-04).
// A scale that is not a whole number of pixels per texel is rounded to the nearest one (elites 1.3x -> 1.5x).
// Rotated pixel sprites are turned at one pixel per texel first (rotFrame), then drawn the same way.
// size variants built for effects ('fx_ring@2.8' = fx_ring redrawn 2.8x bigger, build.py FX_VARS): name -> [[scale, name], ...]
const SIZE_VARS = {};
for (const n in ATLAS) { const m = /^(.+)@([\d.]+)$/.exec(n); if (m) (SIZE_VARS[m[1]] = SIZE_VARS[m[1]] || [[1, m[1]]]).push([+m[2], n]); }
function drawA(src, name, i, x, y, face, o) {
  let s = (o && o.s) || 1;
  const vs = SIZE_VARS[name];
  if (vs && s !== 1) {     // the variant nearest in scale, so its texels stay the same screen size as everything else
    let best = vs[0], bd = Infinity;
    for (const v of vs) { const d = Math.abs(Math.log(s / v[0])); if (d < bd) { bd = d; best = v; } }
    name = best[1]; s /= best[0];
  }
  const f = ATLAS[name] && ATLAS[name][i]; if (!f || !ready) return;
  const [sx, sy, w, h, ax, ay] = f, k = texOf(f), tw = Math.round(w / k), th = Math.round(h / k);
  const gx = s * ((o && o.sx) || 1), gy = s * ((o && o.sy) || 1);
  if (!gx || !gy) return;
  let m = k !== 1 ? ctx.getTransform() : null;
  if (m && !m.b && !m.c && !(o && o.rot)) {
    // the usual case, hundreds of times a frame: no save / restore, only what changes is put back
    const px = Math.max(1, Math.round(Math.abs(m.a * k * gx))), py = Math.max(1, Math.round(Math.abs(m.d * k * gy)));
    const X = m.e + Math.round(m.a * x / px) * px, Y = m.f + Math.round(m.d * y / py) * py, al = o && o.alpha != null, ga = al ? ctx.globalAlpha : 1;
    const hw = Math.max(ax / k, tw - ax / k) * px + px, up = ay / k * py + py;     // nothing of it on the canvas: skip
    if (X + hw < 0 || X - hw > cv.width || Y - up > cv.height || Y - up + (th + 2) * py < 0) return;
    if (al) ctx.globalAlpha = o.alpha;
    ctx.setTransform(face * gx * m.a < 0 ? -px : px, 0, 0, py, X, Y);
    ctx.drawImage(src[pageOf(f)], sx, sy, tw, th, -Math.round(ax / k), -Math.round(ay / k), tw, th);
    if (al) ctx.globalAlpha = ga;
    ctx.setTransform(m.a, 0, 0, m.d, m.e, m.f);
    return;
  }
  ctx.save();
  if (o && o.alpha != null) ctx.globalAlpha = o.alpha;
  if (m && o && o.rot) {
    // a turned pixel sprite: turned at one pixel per texel (in 1/32-turn steps, cached, hard edges) and then drawn on the
    // same texel grid as everything else, instead of rotating the scaled-up art with smooth edges (P-01; AI-tell audit, item 3)
    if (!m.b && !m.c) {
      const q = ((Math.round(o.rot / (Math.PI / 16)) % 32) + 32) % 32, fc = face * gx * m.a < 0 ? -1 : 1;
      const c = q ? rotFrame(src, name, i, f, q, fc, k) : null;
      if (c) {
        const px = Math.max(1, Math.round(Math.abs(m.a * k * gx))), py = Math.max(1, Math.round(Math.abs(m.d * k * gy)));
        const dx = m.a * x + m.e, dy = m.d * y + m.f;
        ctx.setTransform(px, 0, 0, py, m.e + Math.round((dx - m.e) / px) * px, m.f + Math.round((dy - m.f) / py) * py);
        ctx.drawImage(c, -c.width / 2, -c.height / 2);
        ctx.restore(); return;
      }
    } else m = null;
  }
  if (m && !m.b && !m.c && !(o && o.rot && Math.round(o.rot / (Math.PI / 16)) % 32)) {
    const px = Math.max(1, Math.round(Math.abs(m.a * k * gx))), py = Math.max(1, Math.round(Math.abs(m.d * k * gy)));
    const dx = m.a * x + m.e, dy = m.d * y + m.f;
    const X = m.e + Math.round((dx - m.e) / px) * px, Y = m.f + Math.round((dy - m.f) / py) * py;
    ctx.setTransform(face * gx * m.a < 0 ? -px : px, 0, 0, py, X, Y);
    ctx.drawImage(src[pageOf(f)], sx, sy, tw, th, -Math.round(ax / k), -Math.round(ay / k), tw, th);
  } else {
    ctx.translate(x, y);
    if (o && o.rot) ctx.rotate(o.rot);
    ctx.scale(face * gx, gy);
    ctx.drawImage(src[pageOf(f)], sx, sy, tw, th, -ax, -ay, w, h);
  }
  ctx.restore();
}

// turned copies of pixel frames, one pixel per texel, alpha cut to on/off; keyed by sheet, frame, step and facing
const rotCache = new Map(), srcIds = new WeakMap();
function rotFrame(src, name, i, f, q, fc, k) {
  if (!srcIds.has(src)) srcIds.set(src, srcIds.n = (srcIds.n || 0) + 1);
  const key = srcIds.get(src) + name + '|' + i + '|' + q + '|' + fc;
  let c = rotCache.get(key);
  if (c !== undefined) return c;
  if (rotCache.size > 4000) rotCache.clear();
  const [sx, sy, w, h, ax, ay] = f, tw = Math.round(w / k), th = Math.round(h / k);
  const D = 2 * Math.ceil(Math.hypot(Math.max(ax / k, tw - ax / k), Math.max(ay / k, th - ay / k))) + 2;
  c = document.createElement('canvas'); c.width = c.height = D;
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false;
  g.translate(D / 2, D / 2); g.rotate(q * Math.PI / 16); g.scale(fc, 1);
  g.drawImage(src[pageOf(f)], sx, sy, tw, th, -Math.round(ax / k), -Math.round(ay / k), tw, th);
  const img = g.getImageData(0, 0, D, D), d = img.data;
  for (let n = 3; n < d.length; n += 4) d[n] = d[n] >= 110 ? 255 : 0;
  g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(img, 0, 0);
  rotCache.set(key, c);
  return c;
}

// where the head of a hero sheet is: [x, y] in texels from the anchor to the middle of the face. Read from the art itself
// (the first rows whose longest unbroken run is head-wide, so ribbons, ears and weapons do not pull it), so a new sheet needs no table
const headC = {};
function headAt(name) {
  if (headC[name]) return headC[name];
  const f = ATLAS[name][0], k = texOf(f), w = Math.round(f[2] / k), h = Math.round(f[3] / k);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(atlasImg[pageOf(f)], f[0], f[1], w, h, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, mid = [];
  let top = -1;
  for (let y = 0; y < h && mid.length < 30; y++) {
    let best = 0, at = 0;
    for (let x = 0, n = 0; x <= w; x++) if (x < w && d[(y * w + x) * 4 + 3]) n++; else { if (n > best) { best = n; at = x - n / 2; } n = 0; }
    if (top < 0 && best >= 14) top = y;
    if (top >= 0) mid.push(at);
  }
  return headC[name] = [Math.round(mid.reduce((a, b) => a + b, 0) / mid.length - f[4] / k), Math.round(top + 18 - f[5] / k)];
}
// a hero's face centred at (x, y), 2 screen pixels per texel; the caller clips
function drawFace(name, x, y) {
  if (!ready || !ATLAS[name]) return;
  const [hx, hy] = headAt(name);
  drawA(atlasImg, name, 0, x - hx * 2, y - hy * 2, 1, { s: PORTRAIT_S });
}
// card / skill icon: the pixel icon sheet when present, else a text glyph. Two sizes of the same icon:
// ics_<id> 16 texels for small slots (HUD), ic_<id> 24 texels; drawn at a whole number of pixels per texel
// (16 -> 32, 24 -> 48 / 72), never more than a few pixels over the requested size. Weapons also have icb_<id>, 48 texels, for 96 and up
function drawIcon(id, glyph, x, y, size, col) {
  if (typeof PIX !== 'undefined' && PIX[id]) return drawPix(id, x, y, 0, Math.max(1, Math.round(size / 26)) * (size > 40 ? 1.5 : 1));   // drawn in 10d_weaponfx.js
  const small = size <= 40 && ATLAS['ics_' + id], big = size >= 96 && ATLAS['icb_' + id], nm = (small ? 'ics_' : big ? 'icb_' : 'ic_') + id, f = ATLAS[nm] && ATLAS[nm][0];
  if (f && ready) {
    const T = small ? 16 : big ? 48 : 24, sc = ctx.getTransform().a / SC;   // logical size of one canvas unit here
    let n = Math.max(1, Math.round(size * sc / T));
    while (n > 1 && n * T > (size + 6) * sc) n--;
    drawA(atlasImg, nm, 0, x, y, 1, { s: n / sc / texOf(f) });
    return;
  }
  ctx.font = `900 ${size * 0.68 | 0}px "Segoe UI Symbol", "Segoe UI Emoji", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = col; ctx.fillText(glyph, x, y); ctx.textBaseline = 'alphabetic';
}

// coloured copies of the upright damage digits (dg_ui is white with a dark rim; multiplying keeps the rim dark),
// so crits and hits taken use the same letter shape as normal hits: dg_gold, dg_orange, dg_red.
// They live on an extra page appended to atlasImg (only drawNum reads them).
function makeNumTints() {
  const src = ATLAS.dg_ui; if (!src) return;
  const cols = { dg_gold: '#ffd23a', dg_orange: '#ff8a2a', dg_red: '#ff3a4c' }, names = Object.keys(cols), pad = 2;
  const tw = f => Math.round(f[2] / texOf(f)), th = f => Math.round(f[3] / texOf(f));     // texels
  const sw = src.reduce((w, f) => w + tw(f) + pad, 0), sh = Math.max(...src.map(th)) + pad;
  const strip = document.createElement('canvas'); strip.width = sw; strip.height = sh;
  const sg = strip.getContext('2d');
  let x = 0; const pos = src.map(f => { sg.drawImage(atlasImg[pageOf(f)], f[0], f[1], tw(f), th(f), x, 0, tw(f), th(f)); const p = x; x += tw(f) + pad; return p; });
  const c = document.createElement('canvas'); c.width = sw; c.height = sh * names.length;
  const g = c.getContext('2d'), page = atlasImg.length;
  names.forEach((n, k) => {
    g.save(); g.beginPath(); g.rect(0, k * sh, sw, sh); g.clip();
    g.drawImage(strip, 0, k * sh);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = cols[n]; g.fillRect(0, k * sh, sw, sh);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(strip, 0, k * sh);
    g.restore();
    ATLAS[n] = src.map((f, i) => [pos[i], k * sh, f[2], f[3], f[4], f[5], page, texOf(f)]);
  });
  atlasImg.push(c);
}
// bitmap numbers: style = atlas name (dg_norm, dg_crit, dg_heal, dg_hurt, dg_ui, dg_gold, dg_orange, dg_red, dc_norm, dc_hot)
const GLYPHS = '0123456789+!';
const kern = (style, h) => h * (style.startsWith('dc') ? 0.17 : 0.08);
function numWidth(style, str, h) {
  const fr = ATLAS[style]; if (!fr) return 0;
  const gh = fr[0][5], s = h / gh;
  let w = 0;
  for (const ch of String(str)) { const f = fr[GLYPHS.indexOf(ch)]; if (f) w += f[2] * s - kern(style, h); }
  return w + kern(style, h);
}
// returns false when the sprite font is missing so callers can fall back to text
// pixel digits: the height is rounded to a whole number of screen pixels per texel and every glyph sits on the texel grid
function drawNum(style, str, x, y, h, align = 'center', alpha = 1, rot = 0) {
  const fr = ATLAS[style]; if (!fr || !ready) return false;
  const k = texOf(fr[0]), m = ctx.getTransform(), snap = k !== 1 && !rot && !m.b && !m.c;
  if (snap) h = Math.max(1, Math.round(m.a * k * h / fr[0][5])) / (m.a * k) * fr[0][5];
  const gh = fr[0][5], s = h / gh, u = s * k;
  const w = numWidth(style, str, h);
  let cx = align === 'center' ? -w / 2 : align === 'right' ? -w : 0;
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.globalAlpha *= alpha;
  if (snap) { const t = ctx.getTransform(); ctx.setTransform(t.a, 0, 0, t.d, Math.round(t.e), Math.round(t.f)); }
  for (const ch of String(str)) {
    const f = fr[GLYPHS.indexOf(ch)]; if (!f) continue;
    const [sx, sy, fw, fh, , ay] = f, kk = texOf(f);
    ctx.drawImage(atlasImg[pageOf(f)], sx, sy, Math.round(fw / kk), Math.round(fh / kk), snap ? Math.round(cx / u) * u : cx, -ay * s, fw * s, fh * s);
    cx += fw * s - kern(style, h);
  }
  ctx.restore();
  return true;
}
// the word sheet (w_*) is English; every word is drawn as Korean canvas text in the same look
// (heavy letters, white-to-crimson fill, dark outline). The sprite is only a fallback for unknown names.
const WORD_KO = {
  w_wave: '웨이브', w_clear: '완료', w_hits: '콤보', w_crit: '치명타', w_nice: '맹공', w_brutal: '잔혹', w_frenzy: '난도질',
  w_massacre: '학살', w_levelup: '레벨 업', w_execute: '처형', w_mega: '삼중 치명타', w_record: '신기록', w_evolution: '진화', w_chest: '보스 상자',
};
// words are drawn in the pixel UI face (02b_ui.js): one solid colour, a 1-texel dark outline, no gradient.
// h = height of the letters above the baseline y (as with the sprite words); it picks the nearest pixel size, at most 36px.
const WORD_FONT = 'Galmuri11';
const wordPx = h => h < 16 ? 15 : h < 30 ? 24 : 36;
function koWord(str, x, y, h, align = 'center', alpha = 1, hot = false, col = null) {
  ctx.save(); ctx.globalAlpha *= alpha;
  setFont(wordPx(h), 700);
  ptext(str, x, y, col || (hot ? PAL.candle : PAL.bone2), { align, out: PAL.ink });
  ctx.restore();
}
function drawWord(name, x, y, h, align = 'center', alpha = 1) {
  if (WORD_KO[name]) { koWord(WORD_KO[name], x, y, h, align, alpha); return true; }
  const f = ATLAS[name] && ATLAS[name][0]; if (!f || !ready) return false;
  const [sx, sy, fw, fh, , ay] = f, s = h / ay;
  const ox = align === 'center' ? -fw * s / 2 : align === 'right' ? -fw * s : 0;
  ctx.save(); ctx.globalAlpha *= alpha;
  ctx.drawImage(atlasImg[pageOf(f)], sx, sy, Math.round(fw / texOf(f)), Math.round(fh / texOf(f)), x + ox, y - ay * s, fw * s, fh * s);
  ctx.restore();
  return true;
}

function wordWidth(name, h) {
  if (WORD_KO[name]) { setFont(wordPx(h), 700); return ctx.measureText(WORD_KO[name]).width; }
  const f = ATLAS[name] && ATLAS[name][0]; return f ? f[2] * h / f[5] : 0;
}
// a centred row of sprite words ['w', name] and numbers ['n', style, value]
function drawParts(parts, x, y, h) {
  if (!parts || !parts.every(p => ATLAS[p[1]])) return false;
  const gap = h * 0.28;
  const ws = parts.map(p => p[0] === 'w' ? wordWidth(p[1], h * 0.8) : numWidth(p[1], p[2], h));
  let cx = x - (ws.reduce((a, b) => a + b, 0) + gap * (parts.length - 1)) / 2;
  parts.forEach((p, i) => {
    if (p[0] === 'w') drawWord(p[1], cx, y, h * 0.8, 'left'); else drawNum(p[1], p[2], cx, y, h, 'left');
    cx += ws[i] + gap;
  });
  return true;
}

// ================================================================ world assets
const ARENA = { w: 2600, h: 1500 };
let floorSets = [], decal, dctx, vignette, propList = [];
// floor tile: 60 texels = 96 world units, the same pixel grid as the sprites (ATLAS_PX), colours from assets/palette.json.
// Each slab: fill, a lighter top/left edge, a darker bottom/right edge, a few pits, sometimes a crack.
// One floor colour per boss stretch (waves 1-5, 6-10, 11-15, 16-20+; docs/reference/patterns.md P-A2: every area has its
// own dominant colour), so beating a boss moves the fight somewhere else: grey crypt stone, cold blue slate,
// brown catacomb sandstone, then a wine-dark blood vault under the pale last boss. All stay dark (P-A3: the floor
// sits behind the sprites, which keep their 1-texel outline on every one of them)
const FLOORS = [
  { gap: '#141013', pit: '#141013', crack: '#060608', blood: '#3b1725',
    slabs: [['#1b1b1b', '#272727', '#141013'], ['#221c1a', '#322b28', '#141013'], ['#1b1b1b', '#221c1a', '#141013']] },
  // later sets keep one fill and vary only the slab edges, so the colour reads as one place and not as a checkerboard
  { gap: '#141013', pit: '#141013', crack: '#060608', blood: '#3b1725',
    slabs: [['#242234', '#333941', '#141013'], ['#242234', '#272727', '#141013'], ['#242234', '#333941', '#1b1b1b']] },
  { gap: '#141013', pit: '#221c1a', crack: '#141013', blood: '#3b1725',
    slabs: [['#322b28', '#423934', '#221c1a'], ['#322b28', '#5a4e44', '#221c1a'], ['#322b28', '#423934', '#141013']] },
  { gap: '#060608', pit: '#141013', crack: '#060608', blood: '#73172d',
    slabs: [['#3b1725', '#5b3138', '#141013'], ['#3b1725', '#422433', '#141013'], ['#3b1725', '#5b3138', '#221c1a']] },
];
// the place picked after the last boss (06b_areas.js) has a floor of its own
const floorSeg = w => run && run.area ? AREA_BY[run.area].floor : clamp(Math.floor((w - 1) / 5), 0, FLOORS.length - 1);
// painted tiles (build.py floor_<stretch>_<n>, only when the sheet is there) take over once the atlas is in. The mix has 29 places
// because tileHash repeats in straight lines on a length like 16; the patterns seen least sit on 20, 23 and 26, whose tiles never lie side by side
const FLOOR_MIX = ['01020001020010020100302002010', '00100200100200100001302001000', '01000100001001001000300200210', '00100000010000001000300200201'];
let floorArt = false;
function floorTilesFor(w) {
  if (!floorArt && ready && ATLAS.floor_0_0) {
    floorArt = true;
    floorSets = FLOOR_MIX.map((mix, z) => {
      const t = [0, 1, 2, 3].map(i => { const f = ATLAS[`floor_${z}_${i}`][0], c = document.createElement('canvas'); c.width = c.height = 60; c.getContext('2d').drawImage(atlasImg[pageOf(f)], f[0], f[1], 60, 60, 0, 0, 60, 60); return c; });
      return [...mix].map(i => t[i]);
    });
  }
  return floorSets[floorSeg(w)];
}
// painted scenery (build.py prop2, PROP2): four kinds for each boss stretch, the last of the four carries a flame. propList keeps the
// kind only, so the same spot changes with the floor
const PROP_ART = typeof PROP2 !== 'undefined';
const propIx = k => k < 3 && run && run.area ? AREA_BY[run.area].props[k] : floorSeg(wave) * 4 + k;
const propPic = k => PROP_ART ? ['prop2', propIx(k)] : ['prop', k];
// the title's own picture (build.py writes TITLE_BG only when there is one): 640x360 texels, null on every other screen and until it is loaded
const titleImg = typeof TITLE_BG !== 'undefined' ? new Image() : null; if (titleImg) titleImg.src = TITLE_BG;
const titleBg = () => state === 'title' && titleImg && titleImg.complete && titleImg.naturalWidth ? titleImg : null;
function makeFloorTile(seed, FLOOR) {
  const s = 60, h = s / 2, c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = FLOOR.gap; g.fillRect(0, 0, s, s);
  const slab = (x, y, w, hh) => {
    const [fill, lit, dark] = pick(FLOOR.slabs);
    g.fillStyle = fill; g.fillRect(x + 1, y + 1, w - 2, hh - 2);
    g.fillStyle = lit; g.fillRect(x + 1, y + 1, w - 2, 1); g.fillRect(x + 1, y + 1, 1, hh - 2);
    g.fillStyle = dark; g.fillRect(x + 1, y + hh - 2, w - 2, 1); g.fillRect(x + w - 2, y + 1, 1, hh - 2);
  };
  slab(0, 0, h, h); slab(h, 0, h, h); slab(0, h, h, h); slab(h, h, h, h);
  g.fillStyle = FLOOR.pit;
  for (let i = 0; i < 30; i++) g.fillRect((Math.random() * s) | 0, (Math.random() * s) | 0, 1, 1);
  if (seed % 2 === 0) {
    g.fillStyle = FLOOR.crack;
    let x = rand(4, s - 4) | 0, y = rand(4, s - 4) | 0;
    for (let i = 0; i < 16; i++) { g.fillRect(x, y, 1, 1); x += pick([-1, 0, 1]); y += pick([0, 1]); }
  }
  if (seed === 3) {
    g.fillStyle = FLOOR.blood;
    g.fillRect(25, 17, 10, 1); g.fillRect(30, 17, 1, 17); g.fillRect(24, 27, 13, 1);
  }
  return c;
}
function buildWorld() {
  floorArt = false; floorSets = FLOORS.map(f => [0, 1, 2, 3, 4, 5].map(i => makeFloorTile(i, f)));
  // blood stains: one decal pixel = one texel (ATLAS_PX world units), stamped without smoothing
  decal = document.createElement('canvas'); decal.width = Math.ceil(ARENA.w / ATLAS_PX); decal.height = Math.ceil(ARENA.h / ATLAS_PX);
  dctx = decal.getContext('2d'); dctx.imageSmoothingEnabled = false;
  vignette = document.createElement('canvas'); vignette.width = W; vignette.height = H;
  // corner darkening in 2px cells with an ordered (Bayer 4x4) dither between four steps, so it reads as part of the pixel art
  // and only the far corners get dark (it used to be a smooth 85% radial gradient over the whole edge)
  const vg = vignette.getContext('2d'), cw = W / 2, ch = H / 2, id = vg.createImageData(cw, ch);
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    const dx = (i - cw / 2) / (cw / 2), dy = (j - ch / 2) / (ch / 2), d = Math.sqrt(dx * dx * 0.8 + dy * dy * 0.75);
    const v = Math.max(0, Math.min(1, (d - 0.62) / 0.5)) * 3, lv = Math.floor(v) + (v % 1 > (BAYER[(j % 4) * 4 + i % 4] + 0.5) / 16 ? 1 : 0);
    id.data[(j * cw + i) * 4 + 3] = Math.min(3, lv) * 46;
  }
  const tmp = document.createElement('canvas'); tmp.width = cw; tmp.height = ch; tmp.getContext('2d').putImageData(id, 0, 0);
  vg.imageSmoothingEnabled = false; vg.drawImage(tmp, 0, 0, W, H);
  placeProps();
}
// the scenery, set out anew for every run (startRun, 12_main.js): it used to stand in the same places until the page was loaded again
function placeProps() {
  propList = [];
  const far = (x, y) => Math.hypot(x - ARENA.w / 2, y - ARENA.h / 2) > 320 && !propList.some(p => Math.abs(p.x - x) < 130 && Math.abs(p.y - y) < 120);   // nor one statue on another
  for (let i = 0; i < 30; i++) {
    const x = rand(120, ARENA.w - 120), y = rand(140, ARENA.h - 80);
    if (far(x, y)) propList.push({ k: pick(PROP_ART ? [0, 1, 2] : [0, 1, 2, 3, 6, 7]), x, y, f: Math.random() < 0.5 ? 1 : -1 });
  }
  for (let i = 0; i < 12; i++) {
    const x = rand(150, ARENA.w - 150), y = rand(150, ARENA.h - 100);
    if (far(x, y)) propList.push({ k: pick(PROP_ART ? [3] : [4, 5]), x, y, f: 1, ph: rand(0, 6) });
  }
}
const tileHash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
