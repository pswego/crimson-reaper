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
let atlasWhite = null, atlasRed = null, atlasGold = null, ready = false;
{
  let left = atlasImg.length;
  atlasImg.forEach((im, k) => {
    im.onload = () => {
      if (--left) return;
      atlasWhite = atlasImg.map(p => tint(p, '#ffffff')); atlasRed = atlasImg.map(p => tint(p, '#ff2050'));
      atlasGold = atlasImg.map(p => tint(p, '#ffd77a'));
      makeNumTints(); ready = true;
    };
    im.src = ATLAS_SRC[k];
  });
}
const pageOf = f => f[6] || 0;
const NF = name => ATLAS[name].length;

// draws frame i of animation `name` with its anchor at (x, y)
function drawA(src, name, i, x, y, face, o) {
  const f = ATLAS[name] && ATLAS[name][i]; if (!f || !ready) return;
  const [sx, sy, w, h, ax, ay] = f;
  ctx.save();
  ctx.translate(x, y);
  if (o && o.rot) ctx.rotate(o.rot);
  const s = (o && o.s) || 1;
  ctx.scale(face * s * ((o && o.sx) || 1), s * ((o && o.sy) || 1));
  if (o && o.alpha != null) ctx.globalAlpha = o.alpha;
  ctx.drawImage(src[pageOf(f)], sx, sy, w, h, -ax, -ay, w, h);
  ctx.restore();
}

// card / skill icon: the generated icon sheet (ic_<id>) when present, else a text glyph
function drawIcon(id, glyph, x, y, size, col) {
  const f = ATLAS['ic_' + id] && ATLAS['ic_' + id][0];
  if (f && ready) { drawA(atlasImg, 'ic_' + id, 0, x, y, 1, { s: size / Math.max(f[2], f[3]) }); return; }
  ctx.font = `900 ${size * 0.68 | 0}px "Segoe UI Symbol", "Segoe UI Emoji", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = col; ctx.fillText(glyph, x, y); ctx.textBaseline = 'alphabetic';
}

// coloured copies of the upright damage digits (dg_ui is white with a dark rim; multiplying keeps the rim dark),
// so crits and hits taken use the same letter shape as normal hits: dg_gold, dg_orange, dg_red.
// They live on an extra page appended to atlasImg (only drawNum reads them).
function makeNumTints() {
  const src = ATLAS.dg_ui; if (!src) return;
  const cols = { dg_gold: '#ffd23a', dg_orange: '#ff8a2a', dg_red: '#ff3a4c' }, names = Object.keys(cols), pad = 2;
  const sw = src.reduce((w, f) => w + f[2] + pad, 0), sh = Math.max(...src.map(f => f[3])) + pad;
  const strip = document.createElement('canvas'); strip.width = sw; strip.height = sh;
  const sg = strip.getContext('2d');
  let x = 0; const pos = src.map(f => { sg.drawImage(atlasImg[pageOf(f)], f[0], f[1], f[2], f[3], x, 0, f[2], f[3]); const p = x; x += f[2] + pad; return p; });
  const c = document.createElement('canvas'); c.width = sw; c.height = sh * names.length;
  const g = c.getContext('2d'), page = atlasImg.length;
  names.forEach((n, k) => {
    g.save(); g.beginPath(); g.rect(0, k * sh, sw, sh); g.clip();
    g.drawImage(strip, 0, k * sh);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = cols[n]; g.fillRect(0, k * sh, sw, sh);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(strip, 0, k * sh);
    g.restore();
    ATLAS[n] = src.map((f, i) => [pos[i], k * sh, f[2], f[3], f[4], f[5], page]);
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
function drawNum(style, str, x, y, h, align = 'center', alpha = 1, rot = 0) {
  const fr = ATLAS[style]; if (!fr || !ready) return false;
  const gh = fr[0][5], s = h / gh;
  const w = numWidth(style, str, h);
  let cx = align === 'center' ? -w / 2 : align === 'right' ? -w : 0;
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.globalAlpha *= alpha;
  for (const ch of String(str)) {
    const f = fr[GLYPHS.indexOf(ch)]; if (!f) continue;
    const [sx, sy, fw, fh, , ay] = f;
    ctx.drawImage(atlasImg[pageOf(f)], sx, sy, fw, fh, cx, -ay * s, fw * s, fh * s);
    cx += fw * s - kern(style, h);
  }
  ctx.restore();
  return true;
}
// the word sheet (w_*) is English; every word is drawn as Korean canvas text in the same look
// (heavy letters, white-to-crimson fill, dark outline). The sprite is only a fallback for unknown names.
const WORD_KO = {
  w_wave: '웨이브', w_clear: '완료', w_hits: '연타', w_crit: '치명타', w_nice: '맹공', w_brutal: '잔혹', w_frenzy: '광란',
  w_massacre: '학살', w_levelup: '레벨 업', w_execute: '처형', w_mega: '삼중 치명타', w_record: '신기록', w_evolution: '진화', w_chest: '보스 상자',
};
const WORD_FONT = '"Noto Sans KR", "Malgun Gothic", sans-serif';
// h = height of the letters above the baseline y (as with the sprite words)
function koWord(str, x, y, h, align = 'center', alpha = 1, hot = false) {
  ctx.save(); ctx.globalAlpha *= alpha;
  ctx.font = `900 ${Math.round(h * 1.12)}px ${WORD_FONT}`; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, h * 0.2); ctx.strokeStyle = '#1a0007'; ctx.strokeText(str, x, y);
  const g = ctx.createLinearGradient(0, y - h, 0, y);
  if (hot) { g.addColorStop(0, '#fff4d6'); g.addColorStop(0.5, '#ffb347'); g.addColorStop(1, '#e8431f'); }
  else { g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#ffc9d2'); g.addColorStop(1, '#e0213f'); }
  ctx.fillStyle = g; ctx.fillText(str, x, y);
  ctx.restore();
}
function drawWord(name, x, y, h, align = 'center', alpha = 1) {
  if (WORD_KO[name]) { koWord(WORD_KO[name], x, y, h, align, alpha); return true; }
  const f = ATLAS[name] && ATLAS[name][0]; if (!f || !ready) return false;
  const [sx, sy, fw, fh, , ay] = f, s = h / ay;
  const ox = align === 'center' ? -fw * s / 2 : align === 'right' ? -fw * s : 0;
  ctx.save(); ctx.globalAlpha *= alpha;
  ctx.drawImage(atlasImg[pageOf(f)], sx, sy, fw, fh, x + ox, y - ay * s, fw * s, fh * s);
  ctx.restore();
  return true;
}

function wordWidth(name, h) {
  if (WORD_KO[name]) { ctx.font = `900 ${Math.round(h * 1.12)}px ${WORD_FONT}`; return ctx.measureText(WORD_KO[name]).width; }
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
let floorTiles = [], decal, dctx, vignette, propList = [];
function makeFloorTile(seed) {
  const s = 48, c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = '#120d17'; g.fillRect(0, 0, s, s);
  const slab = (x, y, w, h) => {
    const v = (Math.random() * 10) | 0;
    g.fillStyle = `rgb(${24 + v},${18 + v},${30 + v})`; g.fillRect(x + 1, y + 1, w - 2, h - 2);
    g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(x + 1, y + 1, w - 2, 1); g.fillRect(x + 1, y + 1, 1, h - 2);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + 1, y + h - 2, w - 2, 1); g.fillRect(x + w - 2, y + 1, 1, h - 2);
  };
  slab(0, 0, 24, 24); slab(24, 0, 24, 24); slab(0, 24, 24, 24); slab(24, 24, 24, 24);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${rand(0.1, 0.3)})`; g.fillRect((Math.random() * s) | 0, (Math.random() * s) | 0, 1, 1); }
  if (seed % 2 === 0) {
    g.fillStyle = 'rgba(0,0,0,0.6)';
    let x = rand(4, 44) | 0, y = rand(4, 44) | 0;
    for (let i = 0; i < 14; i++) { g.fillRect(x, y, 1, 1); x += pick([-1, 0, 1]); y += pick([0, 1]); }
  }
  if (seed === 3) {
    g.fillStyle = 'rgba(160,20,50,0.25)';
    g.fillRect(20, 14, 8, 1); g.fillRect(24, 14, 1, 14); g.fillRect(19, 22, 11, 1);
  }
  return c;
}
function buildWorld() {
  floorTiles = [0, 1, 2, 3, 4, 5].map(makeFloorTile);
  decal = document.createElement('canvas'); decal.width = ARENA.w / 2; decal.height = ARENA.h / 2;
  dctx = decal.getContext('2d');
  vignette = document.createElement('canvas'); vignette.width = W; vignette.height = H;
  const vg = vignette.getContext('2d');
  const gr = vg.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.95);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.85)');
  vg.fillStyle = gr; vg.fillRect(0, 0, W, H);
  propList = [];
  const far = (x, y) => Math.hypot(x - ARENA.w / 2, y - ARENA.h / 2) > 320;
  for (let i = 0; i < 30; i++) {
    const x = rand(120, ARENA.w - 120), y = rand(140, ARENA.h - 80);
    if (far(x, y)) propList.push({ k: pick([0, 1, 2, 3, 6, 7]), x, y, f: Math.random() < 0.5 ? 1 : -1 });
  }
  for (let i = 0; i < 12; i++) {
    const x = rand(150, ARENA.w - 150), y = rand(150, ARENA.h - 100);
    if (far(x, y)) propList.push({ k: pick([4, 5]), x, y, f: 1, ph: rand(0, 6) });
  }
}
const tileHash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
