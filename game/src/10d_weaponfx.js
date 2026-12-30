"use strict";
// ================================================================ weapon traits in combat and what they look like
// Every weapon shows its trait: its own picture or motion, and the swing's slash repainted in the weapon's colour.
// Cost rule (iPad): pictures are baked once (drawPix, pxRing, the slash sheet) and drawn with one drawImage each.
const RAIN = ['#ff4b5a', '#ffa23a', '#ffe94a', '#5fe07a', '#4fb4ff', '#ff6cd8'];
const wCol = (i = 0) => { const c = WPN.def.c; return c === 'rainbow' ? RAIN[i % 6] : c === 'neon' ? NEON[i % 3] : c || '#ff4466'; };
let wFx = [], wLate = [], wMails = [], wSoulN = 0;
function wpnFxReset() { wFx = []; wLate = []; wMails = []; wSoulN = 0; if (!SIM && ready) artRead(); }

// ---- pixel pictures: rows of letters, or a function (x, y) -> colour around the centre. Turned in 1/32 steps, cached
const PIX_COL = { o: PAL.ink, w: '#ffffff', v: '#b8c8cc', r: '#ff3a5a', s: '#ffcf9f', d: '#c9885c', h: '#ffe9cf', g: '#d9a63a', G: '#8a5f1c', y: '#ffe98a', b: '#8a5a34', B: '#5c3a20',
  i: '#7fd0ff', I: '#dff6ff', f: '#ff7a1c', F: '#ffd84a', p: '#ff9fd0', P: '#ffd7ea', R: '#c8262e', m: '#4ff0d0', k: '#3a2c20', n: '#e8dcc0', L: '#8fdc3c', l: '#d9ff9a', K: '#1f4a1a', S: PAL.steel, D: '#4a5462' };
// a hot iron's ring with a cross in it, c = how hot
const brandPix = (c, c2) => (x, y) => { const d = Math.hypot(x, y), a = Math.abs(x), b = Math.abs(y); return d > 8.2 ? null : d > 7 ? PAL.ink : d > 5.2 ? c : Math.abs(a - b) < 1 && a < 3.6 ? c2 : d > 4.2 ? PAL.ink : 'rgba(6,6,8,0.55)'; };
const PIX = {
  letter: ['mmmmmmmmmmmmm', 'mwwwwwwwwwwwm', 'mvwwwwwwwwwvm', 'mwvwwwwwwwvwm', 'mwwvwwrwwvwwm', 'mwwwvrrrvwwwm', 'mwwwwvrvwwwwm', 'mwwwwwwwwwwwm', 'mmmmmmmmmmmmm'],
  scrap: ['wwww', 'wvvw', 'www.'], pin: ['..rrr..', '.rwrrr.', '.rrrrr.', '..rrr..', '...o...', '...o...', '...o...'], heart: ['.rr.rr.', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'],
  fist: ['..oooooooo', '.ohhhhhhhsoo', 'ohhsssssssso', 'osssssssooooo', 'ossssssssssso', 'osssssssooooo', 'ossssssssssso', 'osssssssooooo', 'osdsssssssdso', '.oddddddddoo', '..oooooooo'],
  bell: ['......ooo', '.....oyygo', '....oyggggo', '...oyggggggo', '...oyggggggo', '..oyggggggGo', '..oyggggggGGo', '..oyggggggGGo', '.oyggggggggGGo', '.oyggggggggGGo', 'oyyyyyyyyyyyGGo', 'oGGGGGGGGGGGGGo', '.oooookkkooooo', '......kkk'],
  pestle: ['.....obBo', '.....obBo', '.....obBo', '.....obBo', '.....obBo', '.....obBo', 'ooooooooooooooo', 'oPPPPPPPPPPPPpo', 'oPppppppppppppo', 'owwwwwwwwwwwwwo', 'oPppppppppppppo', 'oPppppppppppppo', 'ooooooooooooooo'],
  hammer: ['.....obBo', '.....obBo', '.....obBo', '.....obBo', '.....obBo', '.....obBo', 'ooooooooooooooo', 'oFFrrrrrrrrrFFo', 'oFFrrrrrrrrrFFo', 'oFFrRRRRRRRrFFo', 'oFFRRRRRRRRRFFo', 'ooooooooooooooo'],
  // hands of the rock-paper-scissors machine (10f_arcade.js)
  hRock: ['...oooooooo...', '..osoosoosoo..', '.ohsohsohsohso', '.ossssssssssso', 'oossssssssssso', 'ohsoooooosssso', 'osssssssosssso', 'osssssssosssso', '.oosssssosssso', '..odddooddddo.', '...oddddddo...', '...osssssso...', '...oddddddo...'],
  hScis: ['.oo......oo..', 'ohso....ohso.', 'ohso....ohso.', '.ohso..ohso..', '.ohso..ohso..', '..ohsoohso...', '..ohsssssooo.', '..osssssoohso', '.oossssssssso', 'ohssoooosssso', 'osssssssossso', '.odddddodddo.', '..oddddddddo.', '...ossssso...', '...odddddo...'],
  hPaper: ['....oo.oo.....', '.oo.ohohoo....', 'ohsoohsohso.oo', 'ohsoohsohsoohso', 'ohsoohsohsoohso', '.ossssssssssso', '.ossssssssssso', 'oossssssssssso', 'hsosssssssssso', 'ossssssssssso', '.odssssssddo..', '..oddddddddo..', '...osssssso...', '...oddddddo...'],
  bone: ['.oo......oo', 'onnooooonno', 'onnnnnnnnno', 'onnooooonno', '.oo......oo'], clod: ['.oo.', 'obBo', 'oBBBo', '.ooo'],
  flame: ['...f', '..ff', '.fFf.f', '.fFFff', 'fFFFFf', 'fFwwFf', '.fwwf'], flame2: ['....f', 'f..ff', 'ff.fFf', '.ffFFf', 'fFFFFf', 'fFwwFf', '.fwwf'],
  ice: ['....o', '...oIo', '...oIo.o', '.o.oIiooIo', 'oIooIioIio', 'oIioIiiiio', '.oiiiiiio', '..oooooo'],
  soul: ['...m', '..mm', '.mmmm', 'mmwwmm', 'mwwwwm', '.mwwm'], drop: ['..r', '.rr', 'rwrr', 'rrrr', '.rr'],
  // on-hit skills (07_skills.js drawOnHit): a falling drop, a splash, the brand in its three heats
  gore: ['..R.', '..R.', '.RR.', 'RRRR', 'RrRR', '.RR.'], splat: ['R...R..', '..R...R', '.RrR...', 'RrrRR.R', '.RRr...', 'R..R..R'],
  slime: ['K...L..', '..L...K', '.LlLK..', 'LllLL.L', '.KLlL..', 'L..K..L'], bub: ['.KK.', 'KlLK', 'KLLK', '.KK.'],
  brand2: brandPix('#73172d', '#b4202a'), brand1: brandPix('#df3e23', '#f9a31b'), brand0: brandPix('#ffd541', '#ffffff'),
  // relics of a place that have no picture of their own on the icon sheet (07c_relics.js)
  meatHook: ['......ooo.....', '.....ovvvo....', '.....ovovo....', '.....ovvvo....', '......ovo.....', '......ovo.....', '......ovo.....', '......owvo....', '..o....owvo...', '.oro....owvo..', '.oRvo...owSo..', '.oovvo..owSo..', '..owvvoowSo...', '...owwwvSo....', '....ooooo.....'],
  sledge: ['..oooooooooooo...', '.owwwwwwwwwwwvo..', '.ovvvvvvvvvvvSo..', '.ovSSSSSSSSSSDo..', '.oSSSSSSSSSSSDo..', '.oDDDDDDDDDDDDo..', '..oooooobBoooo...', '.......obBo......', '.......obBo......', '.......obBo......', '.......obBo......', '.......obBo......', '.......obBo......', '.......okko......', '........oo.......'],
  more: ['nn..nn..nn', 'nn..nn..nn'],
  // the heroes' own things (10h_heroes.js): coffin, shield, a skull cut loose, coin, falling star, spark
  coffin: ['..ooooo..', '.obbbbbo.', 'obbbybbbo', 'obbyyybbo', 'obbbybbbo', 'oBbbybbBo', '.oBbbbBo.', '.oBbbbBo.', '..oBBBo..', '..ooooo..'],
  shield: ['ooooooooo', 'owvvrvvvo', 'owvvrvvvo', 'ovrrrrrvo', 'ovvvrvvvo', '.ovvrvvo.', '..ovrvo..', '...ooo...'],
  skullp: ['.ooooo.', 'onnnnno', 'onoonoo', 'onnnnno', '.onnno.', '.onono.', '..ooo..'],
  bolt1: ['nn..........w..', '.nnFFFFFFFFFwww', 'nn..........w..'],
  coin: ['.ooo.', 'oFyFo', 'oFFgo', 'oFggo', '.ooo.'],
  meteor: ['...w...', '..www..', '.wmmmw.', 'wmmwmmw', '.wmmmw.', '..www..', '...w...'], spark4: ['..w..', '..y..', 'wywyw', '..y..', '..w..'],
  ...Object.fromEntries([[4], [2, 6], [2, 4, 6], [0, 2, 6, 8], [4, 0, 2, 6, 8], [0, 2, 3, 5, 6, 8]].map((pips, k) => ['die' + (k + 1), [...Array(9)].map((_, y) => [...Array(9)].map((_, x) =>
    x % 8 === 0 && y % 8 === 0 ? '.' : x % 8 === 0 || y % 8 === 0 ? 'o' : pips.some(q => x === 2 + (q % 3) * 2 && y === 2 + (q / 3 | 0) * 2) ? (k ? 'o' : 'R') : y === 7 ? 'n' : 'w').join(''))])),
  // crescent of light, bulging the way it flies
  moon: (x, y) => { const a = Math.hypot(x, y), b = Math.hypot(x + 9, y); return a > 17 || b < 15 ? null : a > 15.4 ? PAL.ink : a > 13 ? '#ffffff' : b > 18 ? '#ffe98a' : '#f2b134'; },
  // ball of pressed air: bright rim, see-through middle
  air: (x, y) => { const d = Math.hypot(x, y); return d > 12 ? null : d > 10.6 ? '#ffffff' : d > 8.4 ? '#6fd0ff' : x < -2 && y < -2 && d > 5.6 && d < 7.4 ? '#ffffff' : 'rgba(111,208,255,0.35)'; },
  swirl: (x, y, px) => sweep(x, y, 24, 5, 3, ['#ffffff', '#e4d2aa', '#c7b08b'], px),
  // the pull of the hammer, the harvest
  whirl: (x, y, px) => sweep(x, y, 42, 9, 3, ['#ffffff', '#ffd541', '#fa6a0a'], px), reap: (x, y, px) => sweep(x, y, 42, 11, 2, ['#ffffff', '#20d6c7', '#477d85'], px),
};
// n blades going round at R: thin tail, thick just behind the point, the edge outside. px = one texel, so the edge keeps its width at any size
function sweep(x, y, R, w, n, c, px = 1) {
  y *= 1.25; const d = Math.hypot(x, y); if (d > R || d < R - w - 1) return null;
  const t = ((Math.atan2(y, x) / 6.2832 * n) % 1 + 1) % 1 / 0.82; if (t >= 1) return null;
  const k = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88, q = (R - d) / px, m = w * k ** 0.8 / px;
  return q > m ? null : q < 1.2 ? c[2] : q < Math.max(2.4, m * 0.45) ? c[0] : c[1];
}
const pixPics = new Map(), BIG_FN = { swirl: 50, whirl: 86, reap: 86 };
function bakePix(key, D, at) {
  const c = document.createElement('canvas'); c.width = c.height = D; const g = c.getContext('2d');
  for (let j = 0; j < D; j++) for (let i = 0; i < D; i++) { const v = at(i + 0.5 - D / 2, j + 0.5 - D / 2); if (v) { g.fillStyle = v; g.fillRect(i, j, 1, 1); } }
  if (pixPics.size > 400) { const k = pixPics.keys().next().value; pixPics.get(k).width = 0; pixPics.delete(k); }
  pixPics.set(key, c); return c;
}
// ---- the same things from the art sheet (build.py pix_sheet): ATLAS.px_<name> holds a frame for every size the game asks for,
// so a texel stays 2 screen pixels. Without the sheet the letters above are drawn
const PIX_FN = { air: 24, moon: 34 }, artSrc = new Map();   // across: what the frames of the two function pictures are measured by
// the texels of every frame, read in one go as a run begins (wpnFxReset): the first look into the atlas takes 20 ms, too long for a fight
function artRead() {
  if (artSrc.size) return;
  const L = Object.keys(ATLAS).filter(n => n.startsWith('px_') && PIX[n.slice(3)] || n === 'px_horn').flatMap(nm => ATLAS[nm].map((f, i) => ({ nm, i, f, w: Math.round(f[2] / texOf(f)), h: Math.round(f[3] / texOf(f)) })));
  if (!L.length) return;
  const c = document.createElement('canvas'); c.width = Math.max(...L.map(q => q.w)); c.height = L.reduce((a, q) => a + q.h, 0);
  const g = c.getContext('2d', { willReadFrequently: true }); let y = 0;
  for (const q of L) { g.drawImage(atlasImg[pageOf(q.f)], q.f[0], q.f[1], q.w, q.h, 0, y, q.w, q.h); q.y = y; y += q.h; }
  for (const { nm, i, f, w, h, y } of L) {
    const px = new Uint32Array(g.getImageData(0, y, w, h).data.buffer);
    // the ball of air is as wide as three men: its teal stays see-through like the drawn one, rim and highlight solid
    if (nm === 'px_air') for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) { const o = v * w + u, p = px[o]; if (Math.hypot(u + 0.5 - w / 2, v + 0.5 - h / 2) < w * 0.44 && (p & 255) < 225) px[o] = (p & 0xffffff | 0x59000000) >>> 0; }
    artSrc.set(nm + '|' + i, { w, h, ax: Math.round(f[4] / texOf(f)), ay: Math.round(f[5] / texOf(f)), px });
  }
  c.width = 0;
}
const artData = (nm, i) => { artRead(); return artSrc.get(nm + '|' + i); };
function drawArt(name, x, y, q, s, flip) {
  const nm = 'px_' + name, fr = ATLAS[nm], fn = PIX_FN[name], ui = Math.abs(ctx.getTransform().d) / SC < 1.12, u = ui ? 2 : ATLAS_PX;
  const want = (fn || Math.max(...PIX[name].map(r => r.length))) * s * (ui ? ATLAS_PX / 2 : 1);
  let i = 0, n = 1, bd = 1e9;   // the frame nearest in size; menus may also show it at whole multiples, as drawIcon does
  fr.forEach((f, j) => { const w = (name === 'moon' ? f[3] : f[2]) / texOf(f); for (let m = 1; m <= (ui ? 8 : 1); m++) { const d = Math.abs(Math.log(w * m / want)) + m * 0.1; if (d < bd) { bd = d; i = j; n = m; } } });
  const key = nm + i + '|' + q + (flip ? 'f' : ''); let c = pixPics.get(key);
  if (!c) {
    const a = artData(nm, i), ca = Math.cos(q * Math.PI / 16), sa = Math.sin(q * Math.PI / 16), D = 2 * Math.ceil(Math.hypot(Math.max(a.ax, a.w - a.ax), Math.max(a.ay, a.h - a.ay))) + 2;
    const id = new ImageData(D, D), o = new Uint32Array(id.data.buffer);
    for (let j = 0; j < D; j++) for (let k = 0; k < D; k++) {
      const p = k + 0.5 - D / 2, r = j + 0.5 - D / 2, U = Math.floor((p * ca + r * sa) * (flip ? -1 : 1) + a.ax), V = Math.floor(r * ca - p * sa + a.ay);
      if (U >= 0 && V >= 0 && U < a.w && V < a.h) o[j * D + k] = a.px[V * a.w + U];
    }
    c = keepPix(key, D); c.getContext('2d').putImageData(id, 0, 0);
  }
  const D = c.width * n; ctx.drawImage(c, (Math.round(x / u) - (D >> 1)) * u, (Math.round(y / u) - (D >> 1)) * u, D * u, D * u);
}
function keepPix(key, D) {
  if (pixPics.size > 400) { const k = pixPics.keys().next().value; pixPics.get(k).width = 0; pixPics.delete(k); }
  const c = document.createElement('canvas'); c.width = c.height = D; pixPics.set(key, c); return c;
}
// a horn from the sheet, laid along the exact line of the blow: a picture turned in 1/32 steps would miss by 60 units at the tip.
// h: the horn on the field (keeps its picture), base at (x, y), (dx, dy) to the tip, w = thickness at the base, out = how much of it
// is out already, thin = 1 .. 0 while it goes, bow = how far its middle bends up. Painted once for each quarter of thin
const hornCv = []; let hornN = 0;
function drawHorn(h, x, y, dx, dy, w, out, thin, bow = 0) {
  if (!ATLAS.px_horn) return false;
  const u = ATLAS_PX, lv = Math.ceil(thin * 4); if (lv <= 0) return true;
  if (h.lv !== lv) {
    const cv = h.cv || (h.cv = hornCv[hornN % 6] || (hornCv[hornN % 6] = document.createElement('canvas'))); if (h.lv == null) hornN++;
    h.lv = lv;
    const T = w / u * lv / 4, i = ATLAS.px_horn.reduce((b, f, j, a) => Math.abs(f[3] / u - w / u) < Math.abs(a[b][3] / u - w / u) ? j : b, 0), a = artData('px_horn', i);
    if (!a.top) { a.top = []; a.bot = []; for (let c = 0; c < a.w; c++) { let t = -1, b = 0; for (let r = 0; r < a.h; r++) if (a.px[r * a.w + c]) { if (t < 0) t = r; b = r; } a.top.push(t < 0 ? a.h >> 1 : t); a.bot.push(t < 0 ? a.h >> 1 : b); } }
    const X = dx / u, Y = dy / u, L = Math.hypot(X, Y), ex = X / L, ey = Y / L, up = X < 0 ? -1 : 1, B = bow / u, m = Math.ceil(T / 2) + 2, ring = Math.min(L / 4, a.w * 0.16);
    const x0 = Math.floor(Math.min(0, X)) - m, y0 = Math.floor(Math.min(0, Y) - B) - m, cw = Math.ceil(Math.max(0, X)) + m - x0, ch = Math.ceil(Math.max(0, Y)) + m - y0;
    const id = new ImageData(cw, ch), o = new Uint32Array(id.data.buffer), ink = 0xff080606;
    for (let j = 0; j < ch; j++) {
      const mid = ey ? (j + 0.5 + y0) * ex / ey - x0 : 0, R = ey ? (m + B) / Math.abs(ey) + 1 : 1e9;   // the stretch of this row near the line
      for (let k = Math.max(0, Math.floor(mid - R)), k1 = Math.min(cw, mid + R); k < k1; k++) {
        const px = k + 0.5 + x0; let py = j + 0.5 + y0, d = px * ex + py * ey;
        if (B) { py += B * Math.sin(Math.max(0, Math.min(1, d / L)) * Math.PI); d = px * ex + py * ey; }
        if (d < 0 || d >= L) continue;
        const c = Math.min(a.w - 1, Math.floor(d < ring ? d : ring + (d - ring) * (a.w - ring) / (L - ring))), H1 = a.bot[c] - a.top[c] + 1, t = Math.max(1, H1 / a.h * T), v = ((py * ex - px * ey) * up / t + 0.5) * t;
        if (v < 0 || v >= t) continue;
        o[j * cw + k] = v < 1 || v >= t - 1 || d < 1 ? ink : a.px[(a.top[c] + Math.min(H1 - 1, Math.floor(v / t * H1))) * a.w + c] || ink;
      }
    }
    cv.width = cw; cv.height = ch; cv.getContext('2d').putImageData(id, 0, 0); h.at = [x0, y0, Math.abs(X) > Math.abs(Y), m];
  }
  // coming out: cut across its longer side
  const c = h.cv, [x0, y0, wide, m] = h.at, full = wide ? c.width : c.height, n = out >= 1 ? full : Math.max(1, Math.round((full - 2 * m) * out) + m), back = wide ? dx < 0 : dy < 0, sx = wide && back ? full - n : 0, sy = !wide && back ? full - n : 0, cw = wide ? n : c.width, ch = wide ? c.height : n;
  ctx.drawImage(c, sx, sy, cw, ch, (Math.round(x / u) + x0 + sx) * u, (Math.round(y / u) + y0 + sy) * u, cw * u, ch * u);
  return true;
}
// a letter picture shown big: its steps are rounded off twice (Scale2x) and it is drawn on the world's texels. Blown up plainly, a flame's
// texel was six times the hero's (first-player test, 2026-12-30)
const fineRows = {};
function scale2x(g) {
  const h = g.length, w = g[0].length, at = (i, j) => (g[j] && g[j][i]) || '.', o = [];
  for (let j = 0; j < h; j++) {
    const a = [], b = [];
    for (let i = 0; i < w; i++) {
      const p = at(i, j), A = at(i, j - 1), B = at(i + 1, j), C = at(i - 1, j), D = at(i, j + 1);
      a.push(C === A && C !== D && A !== B ? A : p, A === B && A !== C && B !== D ? B : p); b.push(D === C && D !== B && C !== A ? C : p, B === D && B !== A && D !== C ? D : p);
    }
    o.push(a, b);
  }
  return o;
}
function fineBig(name, x, y, q, s, flip, alpha) {
  const key = 'big' + name + q + '|' + s + (flip ? 'f' : ''), u = ATLAS_PX;
  let c = pixPics.get(key);
  if (!c) {
    const p = PIX[name], w = Math.max(...p.map(r => r.length)), h = p.length, ca = Math.cos(q * Math.PI / 16), sa = Math.sin(q * Math.PI / 16);
    const g = fineRows[name] || (fineRows[name] = scale2x(scale2x(p.map(r => [...r.padEnd(w, '.')]))));
    c = bakePix(key, 2 * Math.ceil(Math.hypot(w, h) * s / 2) + 2, (i, j) => { const a = Math.floor(((i * ca + j * sa) * (flip ? -1 : 1) / s + w / 2) * 4), b = Math.floor(((j * ca - i * sa) / s + h / 2) * 4); return g[b] && PIX_COL[g[b][a]]; });
  }
  const ga = ctx.globalAlpha; if (alpha !== 1) ctx.globalAlpha = ga * alpha;
  ctx.drawImage(c, (Math.round(x / u) - (c.width >> 1)) * u, (Math.round(y / u) - (c.width >> 1)) * u, c.width * u, c.width * u);
  if (alpha !== 1) ctx.globalAlpha = ga;
}
function drawPix(name, x, y, ang = 0, s = 1, alpha = 1, flip = false) {
  const q = ((Math.round(ang / 6.28319 * 32) % 32) + 32) % 32, key = name + q + (flip ? 'f' : '');
  if (ATLAS['px_' + name] && ready) { const ga = ctx.globalAlpha; if (alpha !== 1) ctx.globalAlpha = ga * alpha; drawArt(name, x, y, q, s, flip); if (alpha !== 1) ctx.globalAlpha = ga; return; }
  if (BIG_FN[name]) {   // eight steps to a turn are enough for something that spins this fast
    const z = Math.max(1, Math.round(s * 2) / 2), k8 = q >> 2 & 7, kk = name + '@' + z + '|' + k8, a = k8 * Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a), c = pixPics.get(kk) || bakePix(kk, 2 * Math.ceil(BIG_FN[name] * z / 2), (i, j) => PIX[name]((i * ca + j * sa) / z, (j * ca - i * sa) / z, 1 / z));
    const u = ATLAS_PX, ga = ctx.globalAlpha; if (alpha !== 1) ctx.globalAlpha = ga * alpha; ctx.drawImage(c, (Math.round(x / u) - (c.width >> 1)) * u, (Math.round(y / u) - (c.width >> 1)) * u, c.width * u, c.width * u); ctx.globalAlpha = ga; return;
  }
  if (s >= 3 && typeof PIX[name] !== 'function') { fineBig(name, x, y, q, s, flip, alpha); return; }
  let c = pixPics.get(key);
  if (!c) {
    const p = PIX[name], ca = Math.cos(q * Math.PI / 16), sa = Math.sin(q * Math.PI / 16);
    if (typeof p === 'function') c = bakePix(key, name === 'swirl' ? 54 : name === 'whirl' || name === 'reap' ? 90 : name === 'moon' ? 36 : 26, (i, j) => p((i * ca + j * sa) * (flip ? -1 : 1), j * ca - i * sa));
    else {
      const w = Math.max(...p.map(r => r.length)), h = p.length, D = 2 * Math.ceil(Math.hypot(w, h) / 2) + 2;
      c = bakePix(key, D, (i, j) => { const u = Math.floor((i * ca + j * sa) * (flip ? -1 : 1) + w / 2), v = Math.floor(j * ca - i * sa + h / 2); return p[v] && PIX_COL[p[v][u]]; });
    }
  }
  const u = ATLAS_PX, D = c.width * s, ga = ctx.globalAlpha;
  if (alpha !== 1) ctx.globalAlpha = ga * alpha;
  ctx.drawImage(c, (Math.round(x / u) - (D >> 1)) * u, (Math.round(y / u) - (D >> 1)) * u, D * u, D * u);
  if (alpha !== 1) ctx.globalAlpha = ga;
}
// eight-pointed flash of an impact, R in texels
function drawStar(x, y, R, col) {
  R = Math.max(4, Math.round(R / 4) * 4); const key = 'star' + R + col;
  const c = pixPics.get(key) || bakePix(key, R * 2, (i, j) => {
    const d = Math.hypot(i, j), a = Math.atan2(j, i) / 0.7854, n = Math.round(a), L = n & 1 ? R * 0.6 : R, off = Math.abs(a - n) * 0.7854 * d, w = (1 - d / L) * R * 0.17;
    return d < L && off < w ? off < w * 0.55 || d < R * 0.2 ? '#ffffff' : col : null;
  });
  const u = ATLAS_PX; ctx.drawImage(c, (Math.round(x / u) - R) * u, (Math.round(y / u) - R) * u, 2 * R * u, 2 * R * u);
}
// ring on the floor (squashed like every hit area), one kept picture per size, width and colour
function pxRing(x, y, r, w, col) {
  const u = ATLAS_PX, R = Math.max(3, Math.round(r / u / 6) * 6), h = Math.round(R / 1.4), W1 = Math.max(2, Math.round(w)), key = 'ring' + R + '|' + W1 + col;
  let c = pixPics.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = 2 * R; c.height = 2 * h; const g = c.getContext('2d');
    for (let j = 0; j < 2 * h; j++) {
      const yy = j - h + 0.5, o = Math.round(R * Math.sqrt(1 - (yy / h) ** 2)), k = 1 - (yy / (h - W1)) ** 2, n = k > 0 ? Math.round((R - W1) * Math.sqrt(k)) : 0;
      g.fillStyle = (j & 1) || W1 > 3 ? col : '#ffffff';
      if (n > 0) { g.fillRect(R - o, j, o - n, 1); g.fillRect(R + n, j, o - n, 1); } else g.fillRect(R - o, j, 2 * o, 1);
    }
    if (pixPics.size > 400) { const k = pixPics.keys().next().value; pixPics.get(k).width = 0; pixPics.delete(k); }
    pixPics.set(key, c);
  }
  ctx.drawImage(c, (Math.round(x / u) - R) * u, (Math.round(y / u) - h) * u, 2 * R * u, 2 * h * u);
}

// ---- the weapon's own colour on the slash, ring and burst sheets ('W_fx_slashH' ...), built once when the weapon changes
const W_SHEETS = ['fx_slashH', 'fx_slashU', 'fx_slashX', 'fx_ring', 'fx_burst', 'fx_spark', 'sk_boom', 'sk_wave'];
let wSheetOf = null, wSheetPage = -1;
const wn = n => wSheetOf && ATLAS['W_' + n] ? 'W_' + n : n;
function wpnSheet(def) {
  if (SIM || !ready || wSheetOf === def.id) return;
  for (const k in ATLAS) if (k.startsWith('W_')) delete ATLAS[k];
  for (const k in SIZE_VARS) if (k.startsWith('W_')) delete SIZE_VARS[k];
  rotCache.clear(); wSheetOf = null;
  if (!def.c) return;
  const list = [], PW = 2048; let x = 0, y = 0, rh = 0;
  for (const b of W_SHEETS) for (const [, n] of SIZE_VARS[b] || [[1, b]]) ATLAS[n].forEach((f, i) => {
    const k = texOf(f), w = Math.round(f[2] / k), h = Math.round(f[3] / k);
    if (x + w + 1 > PW) { x = 0; y += rh + 1; rh = 0; }
    list.push({ n, i, f, x, y, w, h }); x += w + 1; rh = Math.max(rh, h);
  });
  const c = document.createElement('canvas'); c.width = PW; c.height = y + rh + 1;
  const g = c.getContext('2d', { willReadFrequently: true });
  for (const q of list) g.drawImage(atlasImg[pageOf(q.f)], q.f[0], q.f[1], q.w, q.h, q.x, q.y, q.w, q.h);
  const luts = {}, lut = col => luts[col] || (luts[col] = (() => {
    const n = parseInt(col.slice(1), 16), C = [n >> 16 & 255, n >> 8 & 255, n & 255], L = new Uint8Array(768);
    for (let v = 0; v < 256; v++) { const t = v / 255; for (let k = 0; k < 3; k++) L[v * 3 + k] = t < 0.6 ? C[k] * t / 0.6 : C[k] + (255 - C[k]) * (t - 0.6) / 0.4; }
    return L;
  })());
  const id = g.getImageData(0, 0, c.width, c.height), d = id.data;
  for (const q of list) {
    const L = lut(def.c === 'rainbow' ? RAIN[q.i % 6] : def.c === 'neon' ? NEON[q.i % 3] : def.c);
    for (let j = q.y; j < q.y + q.h; j++) for (let i = q.x; i < q.x + q.w; i++) {
      const o = (j * c.width + i) * 4; if (!d[o + 3]) continue;
      const v = Math.round(Math.max(d[o], d[o + 1], d[o + 2]) * 0.4 + (d[o] + d[o + 1] + d[o + 2]) * 0.2) * 3;
      d[o] = L[v]; d[o + 1] = L[v + 1]; d[o + 2] = L[v + 2];
    }
  }
  const out = document.createElement('canvas'); out.width = c.width; out.height = c.height; out.getContext('2d').putImageData(id, 0, 0);
  if (wSheetPage < 0) wSheetPage = atlasImg.push(out) - 1; else atlasImg[wSheetPage] = out;
  for (const q of list) (ATLAS['W_' + q.n] = ATLAS['W_' + q.n] || [])[q.i] = [q.x, q.y, q.f[2], q.f[3], q.f[4], q.f[5], wSheetPage, texOf(q.f)];
  for (const b of W_SHEETS) if (SIZE_VARS[b]) SIZE_VARS['W_' + b] = SIZE_VARS[b].map(([s, n]) => [s, 'W_' + n]);
  wSheetOf = def.id;
}

// ---- short-lived effects
const fxAdd = q => { if (wFx.length > 90) wFx.shift(); wFx.push({ t: -(q.delay || 0), d: 0.3, ...q }); };
const fxRing = (x, y, r, col, o) => fxAdd({ k: 'ring', x, y, r, col, w: 5, ...o });
const fxStar = (x, y, r, col, o) => fxAdd({ k: 'star', x, y, r, col, d: 0.16, ...o });
const fxPix = (n, x, y, o) => fxAdd({ k: 'pix', n, x, y, vx: 0, vy: 0, g: 0, ang: 0, va: 0, s: 1, ...o });
const fxArc = (x0, y0, x1, y1, col, o) => fxAdd({ k: 'arc', x0, y0, x1, y1, col, w: 7, d: 0.16, seed: Math.random() * 999, ...o });
const fxHome = (n, x, y, o) => fxAdd({ k: 'home', n, x, y, sx: rand(-70, 70), sy: rand(-110, -40), d: 0.45, s: 2, ...o });
const later = (t, f) => wLate.push({ t, f });
const word = (txt, x, y, col, size = 24) => nums.push({ x, y, txt, life: 0.7, max: 0.7, vy: -70, col, size });
function burstPix(names, n, x, y, o = {}) {
  for (let i = 0; i < n; i++) { const a = rand(0, 6.28), v = rand(120, 380); fxPix(names[i % names.length], x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 160, g: 700, ang: rand(0, 6), va: rand(-14, 14), d: rand(0.35, 0.6), s: 2, ...o }); }
}
// one piece of lightning in square-ish steps along its longer side, coarser when thicker: a few dozen rects per bolt
function boltLine(x0, y0, x1, y1, w, col) {
  const u = ATLAS_PX, dx = x1 - x0, dy = y1 - y0, flat = Math.abs(dx) > Math.abs(dy), t = Math.max(1, Math.round(w / u)) * u, S = Math.max(4 * u, t), n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / S)), L = S + u;
  ctx.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const k = (i + 0.5) / n, x = x0 + dx * k, y = y0 + dy * k, W1 = flat ? L : t, H1 = flat ? t : L;
    ctx.fillRect(Math.round((x - W1 / 2) / u) * u, Math.round((y - H1 / 2) / u) * u, W1, H1);
  }
}
function drawArc(q) {      // jagged, a new shape every other frame
  let s = (q.seed + ((q.t * 30) | 0) * 77.7) % 1000; const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280 - 0.5; };
  const dx = q.x1 - q.x0, dy = q.y1 - q.y0, L = Math.hypot(dx, dy) || 1, n = Math.max(2, Math.min(9, Math.round(L / 55))), pts = [[q.x0, q.y0]];
  for (let i = 1; i < n; i++) { const o = rnd() * 46; pts.push([q.x0 + dx * i / n - dy / L * o, q.y0 + dy * i / n + dx / L * o]); }
  pts.push([q.x1, q.y1]);
  const w = q.w * (1 - q.t / q.d * 0.6);
  for (const [t, c] of [[w, q.col], [Math.max(1.6, w * 0.4), '#ffffff']]) for (let i = 1; i < pts.length; i++) boltLine(...pts[i - 1], ...pts[i], t, c);
}
function drawWFx() {
  if (bolts.length || wMails.length || wFx.length || shots.length || WPN.def.trait) {
    const ga = ctx.globalAlpha, cx0 = cam.x - W / 2 / cam.zoom - 60, cx1 = cam.x + W / 2 / cam.zoom + 60, cy0 = cam.y - H / 2 / cam.zoom - 60, cy1 = cam.y + H / 2 / cam.zoom + 90;
    const t = WPN.def.trait;
    if (t && (t.k === 'burn' || t.k === 'frost')) {
      let n = 0;
      for (const e of enemies) {
        if (e.dead || e.x < cx0 || e.x > cx1 || e.y < cy0 || e.y > cy1 || n > 40) continue;
        if (e.wBurn > 0) { n++; const f = ((time * 10 + e.x) | 0) % 2; drawPix(f ? 'flame' : 'flame2', e.x - 10, e.y - e.z - 12, 0, 2); drawPix(f ? 'flame2' : 'flame', e.x + 12, hitY(e) - 6, 0, 2); }
        if (e.wIce > 0) { n++; drawPix('ice', e.x, e.y - 8, 0, 2); }
      }
    }
    ctx.globalAlpha = ga * optVal('fx');
    for (const q of wFx) {
      if (q.t < 0) continue;
      const k = q.t / q.d;
      if (q.k === 'ring') pxRing(q.x, q.y, q.r * (0.25 + 0.75 * Math.sqrt(k)), q.w * (1 - k) * fxLow + 1, q.col);   // thinner, not paler: no blended colours
      else if (q.k === 'cut') { neonLine(q.x0, q.y0, q.x1, q.y1, 10 * (1 - k), '#ff5a3a', true); neonLine(q.x0, q.y0, q.x1, q.y1, 4 * (1 - k), '#fff2d8', true); }   // a blow passed on
      else if (q.k === 'star') drawStar(q.x, q.y, q.r / ATLAS_PX * (k < 0.4 ? 1 : 1.3 - k * 0.75), q.col);
      else if (q.k === 'arc') drawArc(q);
      else if (q.k === 'blood') {   // thrown blood: a short streak that flies over, then a splash on whoever it reached
        const f = Math.min(1, q.t / 0.1), e = q.e, x1 = e.dead ? q.x1 : q.x1 = e.x, y1 = e.dead ? q.y1 : q.y1 = hitY(e), at = v => [q.x0 + (x1 - q.x0) * v, q.y0 + (y1 - q.y0) * v - Math.sin(v * Math.PI) * 22];
        if (f < 1) { const [xa, ya] = at(Math.max(0, f - 0.45)), [xb, yb] = at(f); neonLine(xa, ya, xb, yb, 9, q.c0 || '#73172d', 'head'); neonLine(xa, ya, xb, yb, 5, q.c1 || '#df3e23', 'head'); } else drawPix(q.sp || 'splat', x1, y1, q.x0, 3);
      }
      else if (q.k === 'pix') { if (k < 0.75 || (q.t * 40 | 0) % 2) drawPix(q.n, q.x, q.y, q.ang + q.va * q.t, q.s, 1, q.flip); }
      else if (q.k === 'drop') { const f = Math.min(1, q.t / q.fall); drawPix(q.n, q.x, q.y - (1 - f * f) * 420 - q.up, f < 1 ? 0 : Math.sin((q.t - q.fall) * 38) * 0.22 * (1 - k), q.s); }
      else if (q.k === 'home') { const e = k * k, z = 1 - k; drawPix(q.n, q.x + q.sx * z * k * 4 + (P.x - q.x) * e, q.y + q.sy * z * k * 3 + (P.y - 45 - q.y) * e, 0, q.s); }
      else if (q.k === 'arm') {
        const e = Math.sin(Math.min(1, k) * Math.PI), x0 = P.x + q.ax * 14, y0 = P.y - 46 + q.oy * 0.4, x1 = x0 + q.ax * q.len * e, y1 = y0 + q.ay * q.len * 0.72 * e + q.oy * 0.6, w = 5 * q.s;
        neonLine(x0, y0, x1, y1, w + 5, PAL.ink); neonLine(x0, y0, x1, y1, w, '#ffcf9f'); if (q.s > 3) neonLine(x0, y0 - w * 0.25, x1, y1 - w * 0.25, w * 0.3, '#ffe9cf');
        drawPix('fist', x1, y1, Math.atan2(y1 - y0, x1 - x0) + (q.ax < 0 ? Math.PI : 0), q.s, 1, q.ax < 0);
      } else if (q.k === 'horn') {
        const e = Math.min(1, q.t / 0.08), thin = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1, w = q.w * thin;
        if (drawHorn(q, q.x, q.y, q.ax * q.len, q.ay * q.len * 0.72, q.w + 9, e, thin)) continue;
        const x1 = q.x + q.ax * q.len * e, y1 = q.y + q.ay * q.len * 0.72 * e;
        neonLine(x1, y1, q.x, q.y, w + 9, PAL.ink, 'head'); neonLine(x1, y1, q.x, q.y, w, '#e8dcc0', 'head'); neonLine(x1, y1 - w * 0.12, q.x, q.y - w * 0.22, w * 0.3, '#ffffff', 'head');
      } else if (q.k === 'swirl') drawPix(q.n || 'swirl', q.x, q.y, -q.t * 15, q.s);
    }
    ctx.globalAlpha = ga;
    for (const s of shots) if (s.pix) drawPix(s.pix, s.x, s.y - 40, s.spin ? time * s.spin : Math.atan2(s.vy, s.vx), s.ps || 2);
    for (const b of bolts) drawPix('bolt1', b.x, b.y - 40, Math.atan2(b.vy, b.vx), b.big ? 3 : 2);
    for (const m of wMails) drawPix('letter', m.x, m.y - 40, Math.sin(m.t * 13 + m.ph) * 0.45, 2, 1);
  }
}

// ---- damage helpers
// the trait with its distances widened by the area card; distances written out in TRAITS take areaMul() themselves
function wTrait() {
  const t = WPN.def.trait, A = areaMul();
  if (!t || A === 1) return t;
  const q = { ...t }; for (const k of ['r', 'len', 'w', 'push']) if (q[k]) q[k] *= A;
  return q;
}
const wh = (dmg, kb = 200) => ({ dmg: dmg * WPN.mul, kb, radius: 1, stop: 0, gauge: 0.3, skill: true, src: 'wpn' });
const wpnNear = (n, o = P, r = 1e9) => enemies.filter(e => !e.dead && e.spawnT <= 0.2 && Math.hypot(e.x - o.x, (e.y - o.y) * 1.4) < r).sort((a, b) => Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(b.x - o.x, b.y - o.y)).slice(0, n);
function wHitR(x, y, r, dmg, kb = 300, slow = 0, lift = 0) {
  for (const e of enemies) if (!e.dead && Math.hypot(e.x - x, (e.y - y) * 1.4) < r + e.r) {
    damageEnemy(e, lift ? { ...wh(dmg, kb), lift } : wh(dmg, kb), { x, y, ax: 0, ay: 0 });
    if (slow) wSlow(e, slow);
  }
}
// bosses shrug a weapon's slow off, like its pull and its stun: a boss at half speed was worth more than two grades of damage
const wSlow = (e, t) => { if (!e.boss) e.slowT = Math.max(e.slowT || 0, t); };
const wShot = (a, v, o) => shots.push({ x: P.x + Math.cos(a) * 45, y: P.y + Math.sin(a) * 32, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.75, life: 0.6, max: 0.6, pierce: 1, hits: new Set(), src: 'wpn', ...o, sc: (o.sc || 1) * areaMul(), ps: Math.round((o.ps || 2) * areaMul()), dmg: o.dmg * WPN.mul });
const groundHit = (x, y, r) => { spawnFx(wn('fx_ring'), x, y, 1, 0.45, r / 60, { rt: true }); spawnFx('fx_dust', x + 50, y, 1, 0.5, 1.2, { add: false }); spawnFx('fx_dust', x - 50, y, -1, 0.5, 1.2, { add: false }); };

// one entry per trait. swing(t, h, fin): after each blow (always: also when it hits nobody); hit(t, e): every enemy struck
const TRAITS = {
  dirt: { swing(t, h, fin) { if (!fin) return; const [x, y] = aimPos(90, 0); burstPix(['clod'], 9, x, y); spawnFx('fx_dust', x, y, P.face, 0.5, 1.3, { add: false }); wHitR(x, y, t.r, t.dmg, 150, t.slow); SFX.slam(); } },
  shard: { always: true, swing(t, h, fin) { if (!fin) return; const a = Math.atan2(P.ay, P.ax); for (let i = -1; i <= 1; i++) wShot(a + i * 0.3, 720, { dmg: t.dmg, pierce: 2, pix: 'bone', spin: 22 }); } },
  soul: {},
  twin: { swing(t, h) { const f = atkFrame(P, P.def.frames[P.fi]); cloneQ.push({ t: 0.07, h: { ...h, src: 'wpn' }, o: { x: P.x, y: P.y, ax: P.ax, ay: P.ay }, mul: t.mul, anim: f[0], fi: f[1], face: P.face }); const [x, y] = aimPos(45, -48); spawnFx(wn('fx_slashU'), x, y, -P.face, 0.18, 0.8, { rt: true }); } },
  tip: { hit(t, e) { if (Math.hypot(e.x - P.x, (e.y - P.y) * 1.4) < t.min) return; fxStar(e.x, hitY(e), 46, wCol()); damageEnemy(e, wh(t.dmg, 120), { x: P.x, y: P.y, ax: P.ax, ay: P.ay }); } },
  frost: {
    swing(t, h, fin) { if (!fin) return; for (const e of wpnNear(5, P, 280 * areaMul())) { fxPix('ice', e.x, e.y - 22, { s: 4, d: 0.4 }); burstPix(['ice'], 2, e.x, hitY(e), { s: 1 }); wSlow(e, t.t); e.wIce = t.t; damageEnemy(e, wh(t.dmg, 60), { x: P.x, y: P.y, ax: P.ax, ay: P.ay }); } SFX.bolt(); },
  },
  leech: {
    hit(t, e) { if (Math.random() < t.p && canHeal()) { healP(t.v); nums.push({ x: P.x + rand(-20, 20), y: P.y - 120, v: '+' + t.v, heal: true, life: 0.6, max: 0.6, vy: -90 }); } if (wFx.length < 40) fxHome('drop', e.x, hitY(e)); },
    swing(t, h, fin) { if (!fin) return; for (const e of wpnNear(4, P, 260 * areaMul())) { fxArc(P.x, P.y - 45, e.x, hitY(e), wCol(), { d: 0.22 }); damageEnemy(e, wh(t.dmg, -160), { x: P.x, y: P.y, ax: 0, ay: 0 }); } },
  },
  burn: {
    hit(t, e) { e.wBurn = t.t; e.wBurnD = t.dps * WPN.mul; },
    swing(t, h, fin) { if (!fin) return; for (let i = 0; i < 4; i++) { const x = P.x + P.ax * (90 + i * 75), y = P.y + P.ay * (65 + i * 55); later(i * 0.06, () => { fxPix('flame', x, y - 34, { s: 6, d: 0.32 }); fxRing(x, y, 80 * areaMul(), wCol()); spawnFx(wn('fx_burst'), x, y - 30, 1, 0.3, 0.7 * areaMul(), { rt: true }); wHitR(x, y, 70 * areaMul(), t.dmg, 200); }); } SFX.slam(); },
  },
  chain: { swing(t, h, fin) { if (!fin) return; wpnLink(t.n, t.dmg, false); } },
  wave: { always: true, swing(t, h, fin) { if (!fin) return; const a = Math.atan2(P.ay, P.ax); for (let i = 0; i < t.n; i++) wShot(a + (i - (t.n - 1) / 2) * 0.2, 950, { dmg: t.dmg, pierce: t.pierce, pix: 'moon', ps: 2 }); fxRing(P.x, P.y, 170, wCol()); SFX.swing(1.6); } },
  bell: { swing(t, h, fin) {
    if (!fin) return; const [x, y] = aimPos(110, 0); fxAdd({ k: 'drop', n: 'bell', x, y, up: 52, fall: 0.1, s: 5, d: 0.75 });
    for (let i = 0; i < 3; i++) later(0.1 + i * 0.2, () => { fxRing(x, y, t.r * (1 + i * 0.25), wCol(), { w: 7 }); if (!i) { groundHit(x, y, t.r); addShake(12); fxStar(x, y - 40, 110, wCol()); } wHitR(x, y, t.r * (1 + i * 0.25), i ? t.echo : t.dmg, i ? 120 : 500); SFX.slam(); });
  } },
  volt: { swing(t, h, fin) { wpnLink(fin ? t.finN : t.n, t.dmg, true); if (fin) { fxRing(P.x, P.y, 240, wCol()); addShake(8); } } },
  quake: { always: true, swing(t, h, fin) {
    if (!fin) return; const [x, y] = aimPos(90, 0); wSoulN++;
    fxAdd({ k: 'drop', n: 'pestle', x, y, up: 46, fall: 0.09, s: 5, d: 0.5 }); word(wSoulN % 2 ? '우나' : '야하', P.x, P.y - 130, '#ffd7ea', 36);
    for (let i = 0; i < 2; i++) later(0.09 + i * 0.22, () => { const r = t.r * (1 + i * 0.3); if (!i) groundHit(x, y, t.r); fxRing(x, y, r, '#ff9fd0', { w: 8 }); fxRing(x, y, r * 0.7, '#ffffff', { w: 4 }); fxStar(x, y - 20, 120, '#ff9fd0'); burstPix(['heart'], 7, x, y - 20); wHitR(x, y, r, i ? t.dmg * 0.5 : t.dmg, 420, t.slow, 380); addShake(12); SFX.slam(); });
  } },
  vortex: { always: true, swing(t, h, fin) {
    if (!fin) return; const [x, y] = aimPos(110, 0);
    for (const e of enemies) { if (e.dead || e.boss) continue; const d = Math.hypot(e.x - x, (e.y - y) * 1.4); if (d < t.r && d > 1) { e.kx = (x - e.x) * 5; e.ky = (y - e.y) * 5; } }
    fxAdd({ k: 'swirl', n: 'whirl', x, y: y - 20, s: 3, d: 0.36 }); fxRing(x, y, 90, wCol(), { d: 0.34 }); fxPix('hammer', x, y - 120, { s: 5, d: 0.36, vy: 90, ang: -0.35, va: 2 }); SFX.whoosh();
    later(0.36, () => { const A = areaMul(); fxStar(x, y - 30, 170, wCol()); groundHit(x, y, 190 * A); fxRing(x, y, 230 * A, '#ffd84a', { w: 8 }); fxRing(x, y, 170 * A, wCol(), { w: 6, delay: 0.05 }); burstSparks(x, y - 30, 1, 10, '#ffd84a'); burstSparks(x, y - 30, -1, 10, wCol()); wHitR(x, y, 200 * A, t.dmg, 620, t.slow, 420); addShake(16); SFX.slam(); });
  } },
  // letters: thrown on every swing, hit or miss; each picks someone, flies after them and tears open
  mail: { always: true, swing(t, h, fin) {
    const n = fin ? t.finN : t.n, a = Math.atan2(P.ay, P.ax), near = wpnNear(16);
    for (let i = 0; i < n && wMails.length < 48; i++) { const b = a + (n > 1 ? (i / (n - 1) - 0.5) * (fin ? 3.6 : 1.4) : 0); wMails.push({ x: P.x + Math.cos(b) * 30, y: P.y + Math.sin(b) * 24, vx: Math.cos(b) * 640, vy: Math.sin(b) * 480, t: 0, ph: i, e: near.length ? near[i % near.length] : null }); }
    if (fin) { fxRing(P.x, P.y, t.push, wCol(), { w: 6 }); burstPix(['heart', 'scrap'], 8, P.x, P.y - 50); wHitR(P.x, P.y, t.push, t.dmg * 0.5, 600); }
    SFX.dash();
  } },
  cannon: { always: true, swing(t, h, fin) {
    if (!fin) return; const a = Math.atan2(P.ay, P.ax), [x, y] = aimPos(75, 0);
    for (let i = 0; i < t.n; i++) wShot(a + (i - (t.n - 1) / 2) * 0.13, 1250, { dmg: t.dmg, pierce: 999, kb: 900, sc: 2.2, pix: 'air', ps: 4 });
    for (let i = 0; i < 3; i++) later(i * 0.05, () => fxRing(x + P.ax * i * 90, y + P.ay * i * 65, 90 + i * 45, i & 1 ? '#ffffff' : wCol(), { w: 6 }));
    fxStar(x, y - 40, 130, wCol()); spawnFx(wn('sk_boom'), x, y - 35, 1, 0.35, 3, { rt: true }); fxRing(P.x, P.y, t.r, '#ffffff', { w: 6 }); wHitR(P.x, P.y, t.r, t.dmg * 0.4, 700); addShake(13); SFX.slam();
  } },
  gatling: { always: true, swing(t, h, fin) {
    const L = 165 * WPN.reach * areaMul(), f = atkFrame(P, P.def.frames[P.fi]);
    for (let k = 0; k < t.echo; k++) cloneQ.push({ t: 0.07 + k * 0.07, h: { ...h, src: 'wpn' }, o: { x: P.x, y: P.y, ax: P.ax, ay: P.ay }, mul: 0.6, anim: f[0], fi: f[1], face: P.face });
    for (let k = 0; k < (fin ? 6 : 4); k++) fxAdd({ k: 'arm', ax: P.ax, ay: P.ay, oy: rand(-46, 46), len: L * rand(0.75, 1.05), s: 2, d: 0.15, delay: k * 0.035 });
    if (!fin) return;
    fxAdd({ k: 'arm', ax: P.ax, ay: P.ay, oy: 0, len: L * 1.05, s: 6, d: 0.32, delay: 0.1 });
    const x = P.x + P.ax * L * 0.8, y = P.y + P.ay * L * 0.6;
    later(0.24, () => { groundHit(x, y, t.r); fxStar(x, y - 40, 190, wCol(1)); for (let i = 0; i < 6; i++) fxRing(x, y, t.r * (0.6 + i * 0.1), RAIN[i], { delay: i * 0.025, w: 5 }); burstSparks(x, y - 40, P.face, 14, wCol(2)); wHitR(x, y, t.r, t.dmg, 620, 0.6, 420); addShake(17); SFX.slam(); });
  } },
  horn: { always: true, swing(t, h, fin) {
    if (!fin) return; wpnHorn(t);
    for (const s of [-1, 1]) { const a = Math.atan2(P.ay, P.ax) + s * 0.42, x = P.x, y = P.y, ax = Math.cos(a), ay = Math.sin(a); later(0.07, () => { fxAdd({ k: 'horn', x: x + ax * 30, y: y - 40, ax, ay, len: t.len * 0.62, w: 40 * areaMul(), d: 0.22 }); hornHit(x, y, ax, ay, t.len * 0.62, t.w * 0.7, t.side, t.slow); }); }
    for (let i = 1; i <= 4; i++) { const x = P.x + P.ax * i * 150, y = P.y + P.ay * i * 108; later(i * 0.025, () => { fxRing(x, y, 70 + i * 22, wCol(), { w: 6 }); fxStar(x, y - 40, 60 + i * 18, wCol()); burstSparks(x, y - 40, P.face, 5, wCol()); }); }
  } },
  spiral: { always: true, swing(t, h, fin) {
    const [x, y] = aimPos(80, 0); fxAdd({ k: 'swirl', x, y: y - 40, s: 2, d: 0.16 });
    if (!fin) { const R = 90 * areaMul(); fxRing(x, y, R, wCol()); wHitR(x, y, R, t.palm, 260, t.slow); return; }
    if (wOrbs.length > 3) wOrbs.shift();
    wOrbs.push({ x, y, vx: P.ax * 300, vy: P.ay * 220, t: 1.2, tick: 0 }); fxStar(x, y - 40, 120, wCol()); SFX.charge();
  } },
  cqc: {
    hit(t, e) { if (!e.boss) e.stun = Math.max(e.stun, t.stun); },
    swing(t, h, fin) {
      const e = wpnNear(1, P, 260 * areaMul())[0];
      if (e) {
        damageEnemy(e, { ...wh(t.dmg, 240), lift: 420 }, { x: P.x, y: P.y, ax: P.ax, ay: P.ay });
        const f = atkFrame(P, P.def.frames[P.fi]); ghosts.push({ anim: f[0], fi: f[1], x: e.x - P.face * 34, y: e.y + 1, face: P.face, life: 0.3, max: 0.3 });
        fxStar(e.x, hitY(e), 105, '#9fb4ff'); fxRing(e.x, e.y, 95, '#ffffff', { w: 4 }); burstSparks(e.x, hitY(e), P.face, 7, '#ffffff');
      }
      if (!fin) return;
      const [x, y] = aimPos(80, 0); groundHit(x, y, t.r); fxStar(x, y - 30, 230, '#9fb4ff', { d: 0.22 }); wHitR(x, y, t.r, t.slam, 520, 1, 420);
      for (let i = 0; i < 3; i++) fxRing(x, y, t.r * (0.7 + i * 0.3), i & 1 ? '#9fb4ff' : '#ffffff', { delay: i * 0.05, w: 8 });
      for (let i = 0; i < 8; i++) { const a = i * 0.785 + rand(-0.2, 0.2); fxArc(x, y, x + Math.cos(a) * t.r, y + Math.sin(a) * t.r * 0.7, '#4f8cff', { d: 0.28, w: 6 }); }
      addShake(18); SFX.slam();
    },
  },
  sande: { swing(t, h, fin) { wpnSande(t, h, fin); } },
};
// lightning from one enemy to the next; sky: also a bolt from above on each
function wpnLink(n, dmg, sky) {
  let x = P.x, y = P.y - 45; const list = wpnNear(n, P, 700 * areaMul());
  list.forEach((e, i) => {
    const hy = hitY(e); fxArc(x, y, e.x, hy, wCol(), { delay: i * 0.012, w: sky ? 8 : 12, d: sky ? 0.16 : 0.24 }); if (!sky) fxStar(e.x, hy, 40, wCol()); if (sky) { fxArc(e.x + rand(-60, 60), hy - 460, e.x, hy, wCol(), { w: 11, delay: i * 0.012 }); fxStar(e.x, hy, 64, wCol()); }
    x = e.x; y = hy; damageEnemy(e, wh(dmg, 120), { x: e.x, y: e.y - 1, ax: 0, ay: 0 });
  });
  if (list.length) SFX.bolt();
}
function hornHit(x, y, ax, ay, len, w, dmg, slow) {
  for (const e of enemies) {
    if (e.dead) continue;
    const dx = e.x - x, dy = (e.y - y) * 1.4, rel = dx * ax + dy * ay;
    if (rel > -20 && rel < len + e.r && Math.abs(dy * ax - dx * ay) < w + e.r) { damageEnemy(e, { ...wh(dmg, 700), forceCrit: true }, { x, y, ax, ay }); wSlow(e, slow); }
  }
}
// conan: a horn as long as half the screen; everything on the line takes a sure crit
function wpnHorn(t) {
  wHorns.push({ x: P.x, y: P.y, ax: P.ax, ay: P.ay, len: t.len, t: 0 });
  hornHit(P.x, P.y, P.ax, P.ay, t.len, t.w, t.dmg, t.slow); addShake(14); SFX.slam(); SFX.bolt();
}

// the letter weapon's 3rd swing (nine letters and a shove) can be turned off in the fight, so that the attack never pauses (user,
// 2026-12-29). Off, there is no 3rd swing and no breather after it: 09_player.js nextSwing. Kept in the save
const isMail = () => !!WPN.def.trait && WPN.def.trait.k === 'mail', fin3On = () => !SAVE.opt.fin3off, noFin = () => isMail() && !fin3On();
function toggleFin3() {
  SAVE.opt.fin3off = !SAVE.opt.fin3off; persist(); SFX.ui();
  nums.push({ x: P.x, y: P.y - 140, txt: fin3On() ? '3타 켬' : '3타 끔', life: 0.8, max: 0.8, vy: -40, size: 30, col: wCol(), c: true, ev: true });
}
const wpnHot = () => WPN.def.g >= G_S;
// every target of a basic swing or the ultimate (04_combat.js damageEnemy)
function wpnOnHit(e, h) {
  const t = WPN.def.trait;
  if (WPN.def.g >= 2 && Math.random() < 0.5) burstSparks(e.x, hitY(e), Math.sign(e.x - P.x) || 1, wpnHot() ? 4 : 2, wCol((Math.random() * 6) | 0));
  if (t && TRAITS[t.k].hit) TRAITS[t.k].hit(t, e, h);
}
// once per blow (04_combat.js enterFrame, after doHit); fin = the 3rd swing's heavy blow, landed = how many it hit
function wpnOnSwing(h, landed) {
  const g = WPN.def.g, t = wTrait(), T = t && TRAITS[t.k], fin = !!h.fin;
  if (P.state !== 'attack' && P.state !== 'special') return;
  if (landed && wpnHot()) {      // S and up: the blow itself lights up, more with every grade
    const [x, y] = aimPos(100, -40);
    parts.push({ t: 'glow', x, y, r: fin ? 120 : 70, life: 0.14, max: 0.14, c: hexRgb(wCol()), a: 0.5 });
    fxStar(x, y, (fin ? 70 : 40) + (g - G_S) * 5, wCol(P.step));
    if (fin && g >= 8) { fxRing(P.x, P.y, 120 + g * 12, wCol(1), { w: 5 }); burstSparks(x, y, P.face, g, wCol(2)); }
  }
  if (T && T.swing && P.state === 'attack' && (landed || T.always)) { if (P.shoots) { const e = nearestEnemy(boltReach()); aimOff = e ? Math.max(0, gDist(P.x, P.y, e.x, e.y) - 90) : 0; } T.swing(t, h, fin); aimOff = 0; }
}
// reaper: the souls of the fallen drift into the scythe (04_combat.js killEnemy)
function wpnOnKill(e) {
  const t = WPN.def.trait; if (!t || t.k !== 'soul') return;
  if (!SIM && wFx.length < 30) fxHome('soul', e.x, hitY(e));
  if (++wSoulN % t.n === 0 && P.hp < P.maxHp && P.hp > 0) { P.hp = Math.min(P.maxHp, P.hp + 1); nums.push({ x: P.x, y: P.y - 120, v: '+1', heal: true, life: 0.6, max: 0.6, vy: -90 }); }
}
function wpnFxTick(dt) {
  if (wLate.length) { const go = wLate.filter(q => (q.t -= dt) <= 0); wLate = wLate.filter(q => q.t > 0); for (const q of go) q.f(); }
  for (const q of wFx) { q.t += dt; if (q.k === 'pix' && q.t > 0) { q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; } }
  wFx = wFx.filter(q => q.t < q.d);
  for (const e of enemies) if (e.wIce > 0) e.wIce -= dt;
  if (bolts.length) boltTick(dt);
  const t = wMails.length ? wTrait() : null;
  for (const m of wMails) {
    m.t += dt;
    if (!m.e || m.e.dead) m.e = wpnNear(1, m, 700)[0] || null;
    if (m.e && m.t > 0.1) {
      const dx = m.e.x - m.x, dy = m.e.y - m.y, d = Math.hypot(dx, dy) || 1, k = 1 - Math.exp(-dt * (6 + m.t * 10));
      m.vx += (dx / d * 820 - m.vx) * k; m.vy += (dy / d * 700 - m.vy) * k;
      if (d < m.e.r + 26) {
        m.done = true; fxStar(m.x, m.y - 40, 74, wCol()); fxRing(m.x, m.y, t.r, wCol()); burstPix(['scrap', 'heart', 'scrap'], 3, m.x, m.y - 40); spawnFx(wn('fx_burst'), m.x, m.y - 40, 1, 0.25, 0.6, { rt: true });
        wHitR(m.x, m.y, t.r, t.dmg, 160); play('hit', { rate: rand(1.2, 1.5) });
      }
    }
    m.x += m.vx * dt; m.y += m.vy * dt;
  }
  wMails = wMails.filter(m => !m.done && m.t < 2.2);
}
