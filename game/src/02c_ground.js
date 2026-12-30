"use strict";
// ================================================================ the ground
// Six places, each laid out as one picture instead of a repeated tile (art judges, 2026-12-30: "an endless 120 px grid", "coffins and
// crosses strewn about with nothing between them"). A place says where its paths, plots and rugs are, and its scenery stands on them:
// a headstone has its mound, a gallows its boards. All numbers here are texels (ATLAS_PX world units), (0, 0) = the arena's corner.
// A picture is made when the place is first needed and kept in groundPics; colours are from assets/palette.json only
const GW = Math.ceil(ARENA.w / ATLAS_PX), GH = Math.ceil(ARENA.h / ATLAS_PX), GMX = 26, GMT = 84, GMB = 26;   // walls outside the arena: sides, top, bottom
const mulberry = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// small marks, a = light, b = dark, c = extra
const MARK = {
  tuft: ['..a...', 'a.a.a.', '.aab.a', '.bab.b'], tuft2: ['.a..', 'a.a.', '.ab.'], tuft3: ['a....a.', '.a.a.ab', '.ab.ab.', '..bab..'],
  peb: ['.aa.', 'aaab', '.bb.'], peb2: ['aa', 'bb'], peb3: ['.aaa..', 'aaaab.', '.bbb.a', '....bb'],
  bone: ['a......a', 'aaaaaaaa', 'b......b'], rib: ['a..a.a', '.a.a.a', '..aaa.'], skull: ['.aaaa.', 'aaaaaa', 'abaaba', '.aabaa', '..a.a.'],
  crack: ['b.......', '.b......', '.bb.....', '...bb...', '...b.bb.', '..b.....'], crack2: ['....b', '...b.', '.bb..', 'b....', 'b....', '.b...'], crack3: ['b...........', '.bb.....b...', '...bbb.b....', '......b.bbb.', '...........b'],
  leaf: ['a.', 'ab'], nail: ['b'], step: ['aa..', 'aab.', 'aa..', '....', 'ab..'],
};
// [face, upper edge] in the dark, near a flame, right under it; gap = the joint; alt = the odd stone's face
const STONES = {
  ash: { gap: '#1b1b1b', t: [['#3d3d3d', '#5d5d5d'], ['#5a4e44', '#796755'], ['#796755', '#a08662']], alt: ['#423934', '#5a4e44', '#796755'], old: ['#272727', '#423934', '#5a4e44'] },
  brick: { gap: '#221c1a', t: [['#423934', '#5a4e44'], ['#5a4e44', '#796755'], ['#796755', '#a08662']], alt: ['#5b3138', '#71413b', '#8e5252'], old: ['#322b28', '#423934', '#5a4e44'] },
  slate: { gap: '#141013', t: [['#333941', '#4a5462'], ['#4a5462', '#6d758d'], ['#477d85', '#8b93af']], alt: ['#242234', '#333941', '#4a5462'], old: ['#242234', '#333941', '#4a5462'] },
  soot: { gap: '#141013', t: [['#272727', '#3d3d3d'], ['#423934', '#5a4e44'], ['#5a4e44', '#796755']], alt: ['#322b28', '#5a4e44', '#796755'], old: ['#1b1b1b', '#322b28', '#423934'] },
  wine2: { gap: '#141013', t: [['#3b1725', '#422433'], ['#422433', '#5b3138'], ['#5b3138', '#8e5252']], alt: ['#422433', '#5b3138', '#71413b'], old: ['#3b1725', '#422433', '#5b3138'] },
  wine: { gap: '#141013', t: [['#422433', '#5b3138'], ['#5b3138', '#8e5252'], ['#71413b', '#ba756a']], alt: ['#3b1725', '#422433', '#5b3138'], old: ['#3b1725', '#422433', '#5b3138'] },
};
function groundPainter(seed, fires) {
  const cv = document.createElement('canvas'); cv.width = GW + GMX * 2; cv.height = GH + GMT + GMB;
  const g = cv.getContext('2d', { alpha: false }); g.imageSmoothingEnabled = false;
  g.fillStyle = PAL.ink; g.fillRect(0, 0, cv.width, cv.height); g.translate(GMX, GMT);
  const r = mulberry(seed), ri = (a, b) => a + Math.floor(r() * (b - a + 1)), odds = p => r() < p, of = a => a[Math.floor(r() * a.length)];
  const R = (x, y, w, h, c) => { if (w > 0 && h > 0) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); } };
  const lit = (x, y) => { let k = 0; for (const f of fires) { const d = ((x - f[0]) / (f[2] || 52)) ** 2 + ((y - f[1]) / ((f[2] || 52) * 0.62)) ** 2; if (d < 0.26) return 2; if (d < 1) k = 1; } return k; };
  const mark = (nm, x, y, a, b, flip) => MARK[nm].forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.') R(x + (flip ? row.length - 1 - i : i), y + j, 1, 1, c === 'a' ? a : b); }));
  // a puddle, a patch of soil, a stain: an oval whose sides wander, in steps of a few rows so the edge stays clean
  const blob = (x, y, rx, ry, c, rough = 0.22) => {
    let a = 0, b = 0, hold = 0;
    for (let j = -ry; j <= ry; j++) {
      if (--hold < 0) { hold = ri(1, Math.max(2, ry >> 2)); a = (r() - 0.5) * 2 * rough * rx; b = (r() - 0.5) * 2 * rough * rx; }
      const s = Math.sqrt(Math.max(0, 1 - (j / (ry + 0.5)) ** 2)), l = Math.round((rx + a) * s), q = Math.round((rx + b) * s);
      if (l + q > 1) R(x - l, y + j, l + q, 1, c);
    }
  };
  // one stone: a flat face, a lighter upper edge that stops short of the corners, sometimes a corner knocked off or a crack
  // the odd ones (mended, or worn dark) lie together: worn() is high in a few patches of the floor only
  const wa = r() * 9, wb = r() * 9, worn = (x, y) => Math.sin(x / 97 + wa) * Math.sin(y / 71 + wb) + 0.5 * Math.sin((x + y) / 53 + wa + wb);
  const stone = (x, y, w, h, S, plain) => {
    const k = lit(x + w / 2, y + h / 2), q = plain ? 1 : r() * (worn(x, y) > 0.55 ? 0.42 : 2.6), face = q < 0.07 ? S.alt[k] : q < 0.17 ? S.old[k] : S.t[k][0], edge = S.t[k][1];
    R(x - 1, y - 1, w + 2, h + 2, S.gap); R(x, y, w, h, face);
    if (w > 7 && q > 0.1) { const a = ri(1, 3), n = w - ri(4, 8); R(x + a, y, n, 1, edge); if (n > 9 && odds(0.4)) R(x + a + ri(3, n - 4), y, ri(1, 2), 1, face); }
    if (w > 9 && h > 6) {   // rubbed patches near the lower edge, a pit or two
      const lo = k ? S.t[k - 1][0] : S.old[k]; if (odds(0.5)) { const n = ri(3, w * 0.5 | 0), a = ri(1, w - n - 2); R(x + a, y + h - 2, n, 1, lo); if (n > 5) R(x + a + 1, y + h - 3, n - ri(3, 4), 1, lo); }
      if (odds(0.3)) R(x + ri(3, w - 5), y + ri(3, h - 4), ri(1, 3), 1, lo); if (odds(0.12)) { const a = ri(3, w - 6), b = ri(2, h - 5); R(x + a, y + b, 2, 2, lo); R(x + a, y + b + 2, 2, 1, edge); }
    }
    for (const [cx, cy] of [[x, y], [x + w - 1, y], [x, y + h - 1], [x + w - 1, y + h - 1]]) if (odds(0.7)) R(cx, cy, 1, 1, S.gap);
    if (!plain && w > 12 && odds(0.09)) { const n = ri(2, 4), s = odds(0.5); for (let i = 0; i < n; i++) R(s ? x : x + w - n + i, y + h - 1 - i, n - i, 1, S.gap); }
    if (!plain && w > 14 && h > 9 && odds(0.05)) mark(of(['crack', 'crack2', 'crack3']), x + 2, y + 3, S.gap, S.gap, odds(0.5));
  };
  // courses of stones of different lengths over the box; on(x, y) says whether a stone belongs there (its middle)
  const pave = (x0, y0, x1, y1, S, { h = [13, 18], w = [16, 34], on, plain } = {}) => {
    for (let y = y0; y < y1;) {
      const hh = Math.min(ri(...h), y1 - y);
      for (let x = x0 - (on ? ri(0, 12) : 0); x < x1;) {
        let ww = ri(...w); if (x + ww > x1 - w[0] / 2) ww = x1 - x;
        if (!on || on(x + ww / 2, y + hh / 2)) stone(x, y, ww - 1, hh - 1, S, plain);
        x += ww;
      }
      y += hh;
    }
  };
  // slabs of six sizes fitted into one grid of cells, no long rows: a floor seen from above
  const flags = (x0, y0, x1, y1, S, { cell = [17, 14], sizes = [[2, 1], [1, 1], [1, 2], [2, 2], [3, 2], [2, 1]], on } = {}) => {
    const nx = Math.ceil((x1 - x0) / cell[0]), ny = Math.ceil((y1 - y0) / cell[1]), full = new Uint8Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      if (full[j * nx + i]) continue; let [a, b] = of(sizes); b = Math.min(b, ny - j); let m = 1; while (m < a && i + m < nx && !full[j * nx + i + m]) m++;
      for (let v = 0; v < b; v++) for (let u = 0; u < m; u++) full[(j + v) * nx + i + u] = 1;
      const x = x0 + i * cell[0], y = y0 + j * cell[1], w = m * cell[0], h = b * cell[1]; if (!on || on(x + w / 2, y + h / 2)) stone(x, y, w - 1, h - 1, S);
    }
  };
  // bricks laid in twos, one pair across and the next pair along
  const weave = (x0, y0, x1, y1, S, n = 26, m = 22) => {
    for (let y = y0, j = 0; y < y1; y += m, j++) for (let x = x0, i = 0; x < x1; x += n, i++) for (let k = 0; k < 2; k++) (i + j) % 2 ? stone(x + k * (n / 2), y, n / 2 - 1, m - 1, S) : stone(x, y + k * (m / 2), n - 1, m / 2 - 1, S);
  };
  // square tiles in two colours
  const checks = (x0, y0, x1, y1, S, T, w = 32, h = 26) => { for (let y = y0, j = 0; y < y1; y += h, j++) for (let x = x0, i = 0; x < x1; x += w, i++) stone(x, y, w - 1, h - 1, (i + j) % 2 ? S : T); };
  // stones set in rings round a point, from radius a to b
  const ring = (cx, cy, a, b, S, n = 12, every = 14) => {
    const N = Math.ceil(b), id = g.getImageData(cx - N + GMX, cy - N + GMT, 2 * N, 2 * N), d = id.data, memo = new Map(), rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), gap = rgb(S.gap);
    // cells of 2 to 5 texels, each high or low: what the feet of years have rubbed off
    const rough = []; for (let i = 0; i < 4096; i++) rough.push(r()); const wear = (k, s, al, o) => rough[(k * 977 + s * 131 + Math.floor(al / 4) * 17 + Math.floor((o + (al >> 3)) / 3)) & 4095];
    for (let j = 0; j < 2 * N; j++) for (let i = 0; i < 2 * N; i++) {
      const dx = i - N + 0.5, dy = j - N + 0.5, q = Math.hypot(dx, dy); if (q < a || q >= b) continue;
      const k = Math.floor((q - a) / n), rad = a + (k + 0.5) * n, cnt = Math.max(5, Math.round(rad * 6.283 / every / 1.6)), t = (Math.atan2(dy, dx) / 6.2832 + 1 + k * 0.137) % 1 * cnt, s = Math.floor(t);
      const key = k * 1000 + s; let c = memo.get(key);
      if (!c) {
        const an = ((s + 0.5) / cnt - k * 0.137) * 6.2832, L = lit(cx + Math.cos(an) * rad, cy + Math.sin(an) * rad), z = r(), T = S.t[L], lo = S.t[Math.max(0, L - 1)][0];
        c = { f: rgb(z < 0.06 ? S.alt[L] : z < 0.2 ? S.old[L] : T[0]), e: rgb(T[1]), o: rgb(z < 0.2 || lo === T[0] ? S.old[L] : lo), chip: r() < 0.3 ? [r() < 0.5 ? 0 : 1, r() < 0.5 ? 0 : 1, 2 + r() * 3] : null, rub: r() < 0.45 ? r() * 0.5 : 0, crack: r() < 0.09 ? 0.3 + r() * 0.4 : 0 }; memo.set(key, c);
      }
      const along = (t - s) * rad * 6.283 / cnt, len = rad * 6.283 / cnt, out = (q - a) - k * n, w = wear(k, s, along, out);
      let v = c.f; const up = dy < 0 ? n - 1 - out : out - 1;   // texels in from the edge that faces the light
      if (out < 1 || along < 1 || along > len - 1 && w < 0.12) v = gap;
      else if ((along < 2.2 || along > len - 1.2) && (out < 2 || out > n - 1) && w < 0.75) v = gap;
      else if (c.chip && Math.abs(along - c.chip[0] * len) + Math.abs(out - c.chip[1] * n) < c.chip[2]) v = gap;
      else if (c.crack && Math.abs(along - len * c.crack - (w - 0.5) * 5) < 0.6 && out < n * 0.8) v = gap;
      else if (up < 1) v = w > 0.35 ? c.e : c.f;
      else if (up > n - 3.2 && w > 0.4) v = c.o;
      else if (c.rub && w < c.rub) v = c.o;
      const o = (j * 2 * N + i) * 4; d[o] = v[0]; d[o + 1] = v[1]; d[o + 2] = v[2]; d[o + 3] = 255;
    }
    g.putImageData(id, cx - N + GMX, cy - N + GMT);
  };
  // soil, the flames' light on it, and grass and pebbles that keep together in a few spots
  const soil = (c, warm, hot) => {
    R(0, 0, GW, GH, c);
    for (const f of fires) { const z = f[2] || 52; blob(f[0], f[1], z, Math.round(z * 0.62), warm, 0.1); blob(f[0], f[1], z >> 1, Math.round(z * 0.3), hot, 0.1); }
  };
  const scatter = (n, kinds, a, b, on) => { for (let i = 0; i < n; i++) { const x = ri(12, GW - 12), y = ri(30, GH - 14); if (on && !on(x, y)) continue; for (let k = ri(2, 6); k--;) mark(of(kinds), x + ri(-16, 16), y + ri(-9, 9), a, b, odds(0.5)); } };
  // a mound with grass at its foot; an open grave with its heap; a kerb round a plot
  const mound = (x, y, S = ['#423934', '#5a4e44', '#221c1a']) => {
    const w = ri(12, 14), h = ri(26, 30); R(x - w + 2, y + h - 2, w * 2 - 4, 3, S[2]);
    for (let j = 0; j < h; j++) { const q = j < 3 ? 3 - j : j > h - 5 ? (j - h + 5) * 1.3 : 0; R(x - w + q, y + j, (w - q) * 2, 1, S[0]); R(x + w - q - 2, y + j, 2, 1, S[2]); }
    R(x - w + 4, y + 2, w + ri(0, 5), 1, S[1]); R(x - w + 2, y + 5, 2, ri(6, 12), S[1]); mark(of(['tuft', 'tuft2', 'tuft3']), x - w - 3 + (odds(0.5) ? 0 : w * 2 - 3), y + h - 5, '#5a4e44', '#221c1a', odds(0.5));
  };
  const pit = (x, y, w = 30, h = 46) => {
    R(x - 2, y - 2, w + 4, h + 4, '#5a4e44'); R(x, y, w, h, PAL.ink); R(x, y, w, 9, '#322b28'); R(x, y + 9, w, 1, '#141013'); for (let i = 2; i < w - 4; i += ri(5, 9)) R(x + i, y + ri(2, 6), 3, 1, '#423934');
    blob(x + w + 20, y + h - 14, 17, 11, '#423934', 0.12); blob(x + w + 18, y + h - 19, 11, 5, '#5a4e44', 0.12);
  };
  const kerb = (x, y, w, h, S) => { const run = (a, b, len, side) => { for (let i = 0; i < len;) { const n = Math.min(ri(11, 19), len - i); if (!odds(0.08)) side ? stone(a, b + i, 4, n - 1, S, true) : stone(a + i, b, n - 1, 4, S, true); i += n; } }; run(x, y, w); run(x, y + h - 5, w); run(x, y + 5, h - 10, 1); run(x + w - 4, y + 5, h - 10, 1); };
  // a long rug: border, a line inside it, worn-through spots, tassels at both ends. up: it runs north to south
  const rug = (x, y, w, h, c = ['#73172d', '#3b1725', '#a08662', '#5b3138'], up = h > w) => {
    R(x - 1, y - 1, w + 2, h + 3, '#141013'); R(x, y, w, h, c[0]); for (const [d, k, t] of [[0, 1, 3], [5, 2, 1]]) { R(x + d, y + d, w - 2 * d, t, c[k]); R(x + d, y + h - d - t, w - 2 * d, t, c[k]); R(x + d, y + d, t, h - 2 * d, c[k]); R(x + w - d - t, y + d, t, h - 2 * d, c[k]); }
    const L = up ? h : w; for (let i = 26; i < L - 20; i += 34) { const a = up ? x + (w >> 1) : x + i, b = up ? y + i : y + (h >> 1); for (let j = -4; j <= 4; j++) { const q = 4 - Math.abs(j); R(a - q, b + j, q * 2 + 1, 1, j ? c[1] : c[2]); } }
    for (let i = 0; i < L / 70; i++) blob(x + ri(10, w - 10), y + ri(8, h - 8), ri(4, 9), ri(2, 5), c[3], 0.4);
    if (up) for (let i = 1; i < w; i += 3) { R(x + i, y - 3, 1, 3, c[2]); R(x + i, y + h, 1, 3, c[2]); } else for (let i = 1; i < h; i += 3) { R(x - 3, y + i, 3, 1, c[2]); R(x + w, y + i, 3, 1, c[2]); }
  };
  // boards laid side by side on a frame, with their front edge showing
  const deck = (x, y, w, h, c = ['#5a4e44', '#423934', '#221c1a', '#796755']) => {
    R(x - 1, y - 1, w + 2, h + 9, PAL.ink); for (let i = 0; i < w;) { const n = Math.min(ri(11, 15), w - i); R(x + i, y, n - 1, h, odds(0.25) ? c[1] : c[0]); R(x + i, y, 1, h, c[3]); R(x + i + n - 1, y, 1, h, c[2]); for (const q of [4, h - 6]) { R(x + i + 3, y + q, 1, 1, PAL.ink); R(x + i + n - 5, y + q, 1, 1, PAL.ink); } if (odds(0.4)) R(x + i + 4, y + ri(12, h - 24), 1, ri(6, 14), c[2]); i += n; }
    R(x, y + h, w, 7, c[1]); R(x, y + h, w, 1, c[2]); for (let i = 0; i < w; i += ri(24, 40)) R(x + i, y + h + 1, 1, 6, c[2]);
  };
  const grate = (x, y, w, h, inside, bar = '#5d5d5d') => { R(x - 3, y - 3, w + 6, h + 6, PAL.ink); R(x - 2, y - 2, w + 4, h + 4, bar); R(x, y, w, h, inside || PAL.ink); for (let i = 3; i < w - 1; i += 5) { R(x + i, y, 2, h, '#3d3d3d'); R(x + i, y, 1, h, bar); } };
  // bars over glowing coals
  const coals = (x, y, w, h) => { grate(x, y, w, h, '#73172d'); for (let i = 0; i < w * h / 26; i++) { const a = x + ri(0, w - 3), b = y + ri(0, h - 2); R(a, b, ri(2, 3), 2, of(['#df3e23', '#fa6a0a', '#b4202a'])); if (odds(0.3)) R(a, b, 1, 1, '#ffd541'); } for (let i = 3; i < w - 1; i += 5) R(x + i, y, 2, h, '#141013'); };
  const gutter = (x, y, w, h, wet) => { R(x - 1, y - 1, w + 2, h + 2, '#141013'); R(x, y, w, h, '#221c1a'); if (wet) w > h ? R(x, y + 2, w, h - 3, wet) : R(x + 2, y, w - 3, h, wet); };
  // the walls: the north one is seen from the front, of the others only the coping shows
  const walls = (S, { door = [], arch = 0, hang } = {}) => {
    const top = -58, foot = 10; R(-GMX, top, GW + GMX * 2, foot - top, S.gap);
    pave(-GMX, top, GW + GMX, foot, S, { h: [9, 11], w: [15, 24] });
    for (let x = 60; x < GW; x += 150) {                         // buttresses, and between them a niche or nothing
      R(x - 11, top - 2, 22, foot - top + 4, S.gap); for (let y = top; y < foot; y += 12) stone(x - 10, y, 20, 11, S, true);
      R(x - 13, foot - 6, 26, 7, S.gap); stone(x - 12, foot - 5, 24, 5, S, true);
      const nx = x + 75; if (!arch || door.some(d => Math.abs(d - nx) < 60) || (x / 150 | 0) % arch) continue;
      for (let j = 0; j < 36; j++) { const q = j < 9 ? Math.round(12 - Math.sqrt(Math.max(0, 144 - (9 - j) ** 2 * 1.7))) : 0; R(nx - 13 + q, -40 + j, 26 - 2 * q, 1, S.t[0][1]); if (j > 1) R(nx - 11 + q, -40 + j, 22 - 2 * q, 1, PAL.ink); }
      R(nx - 15, -4, 30, 3, S.t[0][1]); R(nx - 15, -1, 30, 1, S.gap); if (hang) hang(nx, -4);
    }
    for (const x of door) {                                       // a gate of iron-bound planks
      for (let j = 0; j < 58; j++) { const q = j < 18 ? Math.round(26 - Math.sqrt(Math.max(0, 676 - (18 - j) ** 2 * 1.9))) : 0; R(x - 31 + q, -48 + j, 62 - 2 * q, 1, S.t[0][1]); if (j < 3) continue; R(x - 27 + q, -48 + j, 54 - 2 * q, 1, '#141013'); if (j > 4) for (let i = -25 + q; i < 25 - q; i++) if ((i + 25) % 10 && i) R(x + i, -48 + j, 1, 1, (i + 25) % 10 === 1 ? '#5a4e44' : '#322b28'); }
      for (const y of [-30, -10]) { R(x - 26, y, 52, 3, '#141013'); for (const i of [-21, -11, -4, 4, 11, 21]) R(x + i, y + 1, 1, 1, '#858585'); } R(x - 5, -20, 3, 4, '#a08662'); R(x + 3, -20, 3, 4, '#a08662'); R(x - 34, foot - 2, 68, 5, S.t[0][1]); R(x - 34, foot + 3, 68, 1, S.gap);
    }
    R(-GMX, top - 7, GW + 2 * GMX, 7, PAL.ink); for (let x = -GMX; x < GW + GMX;) { const n = ri(20, 30); R(x, top - 7, n - 1, 6, S.t[0][0]); R(x + 1, top - 7, n - 4, 1, S.t[0][1]); x += n; }
    R(0, foot, GW, 6, S.gap);                                     // the shadow at its foot
    for (const x of [-15, GW + 1]) { R(x - 1, foot, 16, GH, PAL.ink); for (let y = foot; y < GH + 8;) { const n = ri(18, 27); stone(x, y, 13, n - 1, S, true); y += n; } }
    R(-16, GH - 4, GW + 32, 18, PAL.ink); for (let x = -15; x < GW + 14;) { const n = Math.min(ri(18, 30), GW + 15 - x); stone(x, GH - 3, n - 1, 11, S, true); x += n; }
  };
  return { cv, g, r, ri, odds, of, R, lit, mark, blob, stone, pave, flags, weave, checks, ring, soil, scatter, mound, pit, kerb, rug, deck, grate, coals, gutter, walls };
}

// ---- the places. set(p): what stands there, [picture of PROP2, x, y, flip]; paint(p): the ground under it.
// 0 headstone 1 cross 2 open coffin 3 candelabrum, 4 column 5 angel 6 fountain 7 lantern, 8 skulls 9 urn 10 gallows 11 bone candles, 12 banner 13 altar 14 cage 15 brazier
const CX = GW >> 1, CY = GH >> 1;
const wave1 = (x, k) => Math.round(Math.sin(x / 120 + k) * 9 + Math.sin(x / 47 + k * 2) * 4);
const PLACES = {
  // waves 1 to 5: a churchyard. Two paths cross in the middle, the graves lie in kerbed plots off them
  yard: {
    set({ ri, odds, of }) {
      const l = [], plots = [[96, 84], [386, 64], [980, 78], [1290, 100], [150, 286], [1270, 292], [70, 610], [360, 650], [996, 640], [1300, 616]];
      this.plots = plots.map(([x, y], i) => ({ x: x + ri(-14, 14), y: y + ri(-8, 8), n: i === 4 || i === 5 ? 2 : 3, open: -1 }));
      for (const i of [ri(0, 3), ri(6, 9)]) this.plots[i].open = ri(0, 2);
      for (const p of this.plots) for (let i = 0; i < p.n; i++) {
        const x = p.x + 42 + i * 70, y = p.y + 70;
        if (i === p.open) l.push([2, x + 44, y + 74]); else if (odds(0.9)) l.push([odds(0.62) ? 0 : 1, x + ri(-3, 3), y + ri(-2, 2)]);
      }
      l.push([3, CX - 58, 74], [3, CX + 112, CY - 62, -1], [3, CX - 100, CY + 98], [7, CX + 418, CY - 44], [3, CX - 452, CY - 36, -1], [7, CX + 60, GH - 66, -1]);
      return l;
    },
    paint(p) {
      const { ri, odds } = p, k = p.r() * 6, on = (x, y) => Math.abs(y - CY - wave1(x, k)) < 27 + (p.r() - 0.5) * 20 || Math.abs(x - CX - wave1(y, k + 2)) < 25 + (p.r() - 0.5) * 18;
      const near = (x, y, m = 0) => Math.abs(y - CY - wave1(x, k)) < 32 + m || Math.abs(x - CX - wave1(y, k + 2)) < 30 + m || Math.hypot(x - CX, y - CY) < 100 + m;
      p.soil('#322b28', '#423934', '#5a4e44');
      p.scatter(70, ['tuft', 'tuft2', 'tuft3', 'tuft3'], '#5a4e44', '#221c1a', (x, y) => !near(x, y, 10)); p.scatter(26, ['peb', 'peb2', 'peb3'], '#5d5d5d', '#272727', (x, y) => near(x, y, 30) && !near(x, y));
      p.flags(0, CY - 60, GW, CY + 60, STONES.ash, { cell: [14, 11], on: (x, y) => Math.abs(x - CX) > 40 && on(x, y) }); p.flags(CX - 60, 16, CX + 60, GH, STONES.ash, { cell: [14, 11], on: (x, y) => Math.hypot(x - CX, y - CY) > 88 && on(x, y) });
      p.ring(CX, CY, 14, 92, STONES.ash, 13, 15); p.ring(CX, CY, 0, 14, STONES.brick, 14, 9);
      for (const q of this.plots) {
        const w = q.n * 70 + 14, h = 132; p.blob(q.x + (w >> 1), q.y + 86, w * 0.42 | 0, 34, '#221c1a', 0.15); p.kerb(q.x, q.y, w, h, STONES.ash);
        for (let i = 0; i < q.n; i++) i === q.open ? p.pit(q.x + 26 + i * 70, q.y + 40) : p.mound(q.x + 42 + i * 70, q.y + 78);
        for (let i = ri(1, 3); i--;) p.mark(odds(0.6) ? 'tuft3' : 'tuft', q.x + ri(8, w - 12), q.y + h - ri(8, 12), '#5a4e44', '#221c1a', odds(0.5));
      }
      p.scatter(5, ['bone', 'rib', 'peb'], '#a08662', '#5a4e44', (x, y) => !near(x, y, 10));
      p.walls(STONES.ash, { door: [CX], arch: 2, hang: (x, y) => { p.R(x - 2, y - 7, 4, 7, '#c7b08b'); p.R(x - 1, y - 10, 2, 3, '#fa6a0a'); p.R(x - 1, y - 9, 1, 2, '#ffd541'); } });
    },
  },
  // the butcher's back yard: bricks, a gutter that runs to a drain, jars along the wall, what is left of the animals in a corner
  meat: {
    set({ ri }) {
      const l = []; for (const x0 of [130, 470, 1080, 1390]) for (let i = 0; i < 3; i++) l.push([9, x0 + i * 46 + ri(-3, 3), 66 + (i % 2) * 14]);
      l.push(['S', 1240, 92], ['S', 530, 334], [8, 120, 800], [8, 186, 836], [8, 92, 862], [8, 1500, 640], [8, 1446, 676], [14, 396, 330], [14, 450, 330], [14, 1240, 760], [9, 1180, 330], [9, 1226, 344], [8, 700, 820]);
      l.push([11, 330, 90], [11, 330, 560], [11, 900, 90], [11, 1300, 300], [11, 1000, 800], [11, 640, 640], [11, 1540, 420]); return l;
    },
    paint(p) {
      const { ri, R } = p; R(0, 0, GW, GH, STONES.brick.gap); p.weave(0, 10, GW, GH, STONES.brick);
      for (const [x, y, a, b] of [[150, 820, 130, 60], [1470, 650, 96, 44], [430, 700, 80, 30], [1180, 160, 90, 26]]) { p.blob(x, y, a, b, '#322b28', 0.2); for (let i = 0; i < 9; i++) p.mark(p.of(['tuft', 'tuft2', 'peb3', 'bone', 'rib']), x + ri(-a + 10, a - 16), y + ri(-b + 6, b - 8), '#a08662', '#5a4e44', p.odds(0.5)); }
      p.gutter(0, CY + 40, 760, 7, '#3b1725'); p.gutter(860, CY + 40, GW - 860, 7, '#3b1725'); p.gutter(806, 16, 7, CY - 16, '#3b1725'); p.grate(772, CY + 10, 76, 66);
      p.deck(360, 270, 210, 58); p.deck(1130, 700, 190, 56);
      for (const [x, y] of [[620, 300], [980, 610], [300, 480], [1330, 500]]) { p.blob(x, y, ri(26, 40), ri(9, 14), '#3b1725', 0.3); p.blob(x + 34, y + 6, ri(8, 14), 4, '#3b1725', 0.3); R(x + 44, y + 5, ri(20, 46), 3, '#3b1725'); }
      p.walls(STONES.brick, { door: [600, 1290] });
    },
  },
  // the smiths' break room: soot, coals under bars, columns in two rows that hold the roof
  forge: {
    set() {
      const l = [[4, 230, 244], [4, 524, 258], [4, 1106, 236], [4, 236, 716], [4, 1118, 730], [4, 1402, 700]];
      l.push(['S', 780, 96], ['S', 1460, 540], ['S', 150, 560], [15, 375, 250], [15, 375, 720], [15, 1255, 250], [15, 1255, 720], [15, CX - 128, 72], [1, 90, 120], [1, 1532, 190], [9, 470, 70], [9, 512, 82], [9, 1090, 74], [9, 1424, 262], [9, 556, 742]); return l;
    },
    paint(p) {
      const { ri, R } = p; R(0, 0, GW, GH, STONES.soot.gap); p.flags(0, 10, GW, GH, STONES.soot, { cell: [19, 15] });
      for (const [x, y] of [[375, 470], [1255, 470]]) { p.blob(x, y, 120, 52, '#1b1b1b', 0.14); p.coals(x - 46, y - 15, 92, 30); }
      p.rug(CX - 130, CY - 40, 260, 88, ['#71413b', '#422433', '#bb7547', '#5b3138']);
      for (let i = 0; i < 12; i++) { const x = ri(60, GW - 60), y = ri(60, GH - 60); p.blob(x, y, ri(20, 44), ri(6, 12), '#1b1b1b', 0.3); }
      p.scatter(22, ['peb', 'peb2', 'nail'], '#5d5d5d', '#141013'); p.deck(1290, 836, 230, 54); p.deck(90, 836, 180, 54);
      p.walls(STONES.soot, { door: [CX], arch: 1, hang: (x, y) => { R(x - 9, y - 9, 18, 9, '#73172d'); for (let i = 0; i < 7; i++) R(x - 9 + i * 3 - (i > 5), y - ri(3, 8), 2, 3, p.of(['#df3e23', '#fa6a0a'])); } });
    },
  },
  // the broken clock shop: the whole floor is a dial. It stopped at ten past eight
  clock: {
    set() {
      const l = []; for (let i = 0; i < 12; i++) if (i % 3) { const a = i / 12 * 6.2832; l.push([i % 2 ? 4 : 5, CX + Math.cos(a) * 520, CY + 26 + Math.sin(a) * 330]); }
      l.push(['S', 640, 86], ['S', 120, 470], ['S', 1500, 480], [6, 170, 200], [6, 1455, 200], [6, 170, 820], [6, 1455, 820], [7, CX - 330, CY - 130], [7, CX + 330, CY - 130], [7, CX - 330, CY + 200], [7, CX + 330, CY + 200], [7, CX - 70, 70], [7, CX + 70, 70]); return l;
    },
    paint(p) {
      const { R } = p, S = STONES.slate; R(0, 0, GW, GH, S.gap); p.flags(0, 10, GW, GH, S, { cell: [23, 18] });
      p.ring(CX, CY, 300, 316, STONES.ash, 16, 22); p.ring(CX, CY, 236, 300, { ...S, t: [['#242234', '#333941'], ['#333941', '#4a5462'], ['#4a5462', '#6d758d']] }, 32, 44); p.ring(CX, CY, 222, 236, STONES.ash, 14, 20); p.ring(CX, CY, 30, 222, S, 24, 30); p.ring(CX, CY, 0, 30, STONES.ash, 15, 12);
      const bar = (x0, y0, x1, y1, w, c) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let i = 0; i <= n; i++) R(x0 + (x1 - x0) * i / n - w / 2, y0 + (y1 - y0) * i / n - w / 2, w, w, c); };
      const NUM = ['III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'I', 'II'];
      NUM.forEach((s, i) => {                                     // upright numerals, brass let into the stone
        const a = i / 12 * 6.2832, cx = Math.round(CX + Math.cos(a) * 268), cy = Math.round(CY + Math.sin(a) * 268), W1 = { I: 7, V: 17, X: 17 }, tw = [...s].reduce((q, c) => q + W1[c], 0); let x = cx - (tw >> 1);
        for (const c of s) { const y = cy - 13, h = 26; for (const [o, col] of [[1, '#141013'], [0, '#a08662']]) { if (c === 'I') R(x + 1 + o, y + o, 4, h, col); else if (c === 'V') { bar(x + 2 + o, y + 2 + o, x + 7 + o, y + h - 2 + o, 4, col); bar(x + 13 + o, y + 2 + o, x + 8 + o, y + h - 2 + o, 3, col); } else { bar(x + 2 + o, y + 2 + o, x + 13 + o, y + h - 2 + o, 4, col); bar(x + 13 + o, y + 2 + o, x + 2 + o, y + h - 2 + o, 3, col); } } x += W1[c]; }
      });
      for (const [a, len, w] of [[(8 + 10 / 60) / 12 * 360 - 90, 138, 11], [10 / 60 * 360 - 90, 206, 7]]) { const c = Math.cos(a * 0.01745), s = Math.sin(a * 0.01745); bar(CX - c * 24, CY - s * 24 + 2, CX + c * len, CY + s * len + 2, w + 2, '#141013'); bar(CX - c * 24, CY - s * 24, CX + c * len, CY + s * len, w, '#796755'); bar(CX - c * 22, CY - s * 22 - 1, CX + c * (len - 4), CY + s * (len - 4) - 1, w >> 1, '#a08662'); }
      p.ring(CX, CY, 0, 11, { ...STONES.brick, t: [['#a08662', '#c7b08b'], ['#a08662', '#c7b08b'], ['#c7b08b', '#e4d2aa']] }, 12, 40);
      for (const [x, y, w, h] of [[60, 420, 120, 90], [1440, 430, 120, 90]]) p.rug(x, y, w, h, ['#333941', '#242234', '#6d758d', '#4a5462']);
      p.walls(S, { door: [CX], arch: 1, hang: (x, y) => { R(x - 7, y - 24, 14, 14, '#a08662'); R(x - 5, y - 22, 10, 10, '#e4d2aa'); R(x, y - 21, 1, 5, PAL.ink); R(x, y - 17, 4, 1, PAL.ink); R(x - 1, y - 10, 2, 7, '#a08662'); } });
    },
  },
  // the scaffold's waiting room: three gallows on a stage, a queue marked out on the ground in front of it
  gallows: {
    set({ ri }) {
      const l = [[10, CX - 170, 214], [10, CX, 214], [10, CX + 170, 214], [11, CX - 262, 260], [11, CX + 262, 260], [2, 150, 200], [2, 236, 214], [2, 1390, 204], [2, 1476, 190]];
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) l.push([9, CX + s * (420 + i * 44), 72 + (i % 2) * 12]);
      l.push(['S', CX - 340, 420], ['S', 1340, 780], [14, 130, 540], [14, 214, 548], [14, 1452, 538], [8, 172, 860], [8, 238, 880], [8, 1456, 850], [8, 1398, 566], [11, 330, 652], [11, 1286, 610], [11, CX - 316, 874], [11, CX + 344, 846]); l[5][1] += ri(-6, 6); return l;
    },
    paint(p) {
      const { ri, R } = p; p.soil('#423934', '#5a4e44', '#796755'); p.scatter(60, ['peb', 'peb2', 'peb3', 'tuft2'], '#5a4e44', '#322b28');
      p.flags(CX - 42, 260, CX + 42, GH, STONES.brick, { cell: [12, 10], on: (x, y) => p.r() > 0.06 + (y > GH - 80 ? 0.3 : 0) });
      p.deck(CX - 250, 128, 500, 104); p.deck(CX - 40, 240, 80, 16);
      for (let i = 0; i < 9; i++) {                                // where to stand: two feet and a number on a plate, in a line that turns at the rope
        const x = CX + (i < 5 ? 0 : (i - 4) * 84), y = 330 + Math.min(i, 5) * 92; if (y > GH - 40) continue; const a = i < 5 ? 0 : 1;
        R(x - 15, y - 9, 30, 20, '#221c1a'); R(x - 14, y - 9, 28, 18, '#796755'); R(x - 14, y - 9, 28, 1, '#a08662'); p.mark('step', x - 7, y - 3, '#322b28', '#322b28', a); p.mark('step', x + 3, y - 3, '#322b28', '#322b28', !a);
      }
      for (const [x, y] of [[172, 500], [1452, 500]]) { p.blob(x, y + 26, 92, 30, '#322b28', 0.16); p.kerb(x - 84, y - 14, 168, 80, STONES.brick); }
      for (const [x, y] of [[CX - 170, 246], [CX + 170, 246]]) { p.blob(x + 30, y + 6, 20, 5, '#3b1725', 0.3); p.blob(x + 34, y + 20, 9, 3, '#3b1725', 0.3); }
      for (let i = 0; i < 6; i++) p.mark(p.of(['bone', 'rib', 'skull']), ri(60, 420), ri(780, 900), '#a08662', '#5a4e44', p.odds(0.5)); p.walls(STONES.brick, { door: [CX - 520, CX + 520] });
    },
  },
  // the archive: desks in rows on a wine-red floor, a runner from the door to the head clerk's table
  files: {
    set() {
      const l = [['S', 380, 78], ['S', 460, 78, -1], ['S', 1160, 78, -1], ['S', 1240, 78], ['S', 760, 90, -1], [13, CX, 150], [12, CX - 96, 132], [12, CX + 96, 132, -1]]; l.push([13, 300, 330], [13, 520, 336], [13, 1104, 330], [13, 300, 668], [13, 1104, 654], [13, 1324, 664]);
      l.push([15, 410, 330], [15, 1214, 660], [15, 1340, 346], [15, CX - 150, CY + 6], [15, CX + 158, CY - 14]);
      l.push([14, 110, 180], [14, 110, 512], [14, 128, 826], [14, 1515, 196], [14, 1504, 808]); l.push([12, 230, 72], [12, 640, 72], [12, 985, 72, -1], [12, 1395, 72, -1]); return l;
    },
    paint(p) {
      const { ri, R } = p; R(0, 0, GW, GH, STONES.wine.gap); p.checks(0, 10, GW, GH, STONES.wine, STONES.wine2);
      p.rug(CX - 34, 160, 68, GH - 170, ['#73172d', '#3b1725', '#a08662', '#5b3138']); for (const x of [250, 1054]) for (const y of [300, 630]) p.rug(x, y, 320, 66, ['#5b3138', '#3b1725', '#796755', '#422433']);
      p.ring(CX, CY, 92, 104, STONES.brick, 12, 20); p.ring(CX, CY, 58, 92, STONES.wine, 17, 24); p.ring(CX, CY, 46, 58, STONES.brick, 12, 18); p.ring(CX, CY, 0, 46, STONES.wine, 15, 16);
      for (let i = 0; i < 13; i++) { const [X, Y] = p.of([[1324, 330], [1324, 330], [520, 660], [300, 668]]), x = X + ri(-34, 34), y = Y + ri(4, 30); R(x, y, 9, 11, '#141013'); R(x, y, 8, 10, p.odds(0.3) ? '#c7b08b' : '#a08662'); for (let j = 2; j < 8; j += 2) R(x + 1, y + j, ri(3, 6), 1, '#5a4e44'); }   // dropped pages
      p.walls(STONES.wine, { door: [CX], arch: 1, hang: (x, y) => { for (const j of [-24, -12, 0]) { R(x - 11, y + j - 1, 22, 2, '#5a4e44'); for (let i = -10; i < 9; i += 3) if (p.odds(0.85)) R(x + i, y + j - 1 - ri(6, 9), 2, 9, p.of(['#73172d', '#5a4e44', '#a08662', '#333941'])); } } });
    },
  },
};
const SEG_PLACE = ['yard', 'clock', 'gallows', 'files'];   // without a chosen place (test start), by boss stretch
// what the card of a place shows: the middle of the picture (06b_areas.js areaPic)
const AREA_LOOK = { meat: [1200, 70], forge: [790, 70], clock: [700, 66], gallows: [CX, 170], files: [430, 60] };
const placeNow = () => run && run.area ? run.area : SEG_PLACE[floorSeg(wave)];
let groundSeed = 1, groundPics = new Map(), propList = [];
function groundOf(id) {
  let q = groundPics.get(id); if (q) return q;
  // 7 MB each: the one stood on and the two on offer. The one stood on is never thrown away: a card for the same place made it anew and left the floor on a dead canvas
  while (groundPics.size > 2) { const [k, o] = [...groundPics].find(([, v]) => v !== groundCur); o.cv.width = 0; groundPics.delete(k); }
  const P0 = PLACES[id], seed = groundSeed + id.length * 977 + id.charCodeAt(0), r = mulberry(seed), ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  const props = P0.set({ ri, odds: p => r() < p, of: a => a[Math.floor(r() * a.length)] }).map(([p, x, y, f]) => ({ p, pic: p === 'S' && id, x: Math.round(x) * ATLAS_PX, y: Math.round(y) * ATLAS_PX, f: f || 1, fire: p % 4 === 3 }));
  const pt = groundPainter(seed, props.filter(o => o.fire).map(o => [o.x / ATLAS_PX, o.y / ATLAS_PX])); P0.paint(pt);
  for (const o of props) {                                       // where a thing has stood for years: dirt in its lee
    const w = propHalf(o) / ATLAS_PX, x = o.x / ATLAS_PX, y = o.y / ATLAS_PX; if (id === 'yard' || id === 'gallows') { pt.mark(pt.of(['tuft', 'tuft3']), x - w - 5, y - 3, '#5a4e44', '#221c1a'); if (pt.odds(0.6)) pt.mark('tuft2', x + w - 1, y - 2, '#5a4e44', '#221c1a', true); } else if (pt.odds(0.5)) pt.mark(pt.of(['peb', 'peb2']), x + (pt.odds(0.5) ? -w - 4 : w + 1), y - 1, '#5d5d5d', '#141013');
  }
  groundPics.set(id, q = { id, cv: pt.cv, props }); return q;
}
// a piece of scenery: a picture of the sheet, or the place's own furniture (06b_areas.js scenePic)
const propHalf = o => o.pic ? 56 : PROP2.base[o.p];
function propShade(o) { pxEllipse(o.x, o.y, propHalf(o) + 8, (propHalf(o) + 8) * 0.35, 'rgba(0,0,0,0.45)', ATLAS_PX); }
function drawProp(o, al = 1) {
  if (!o.pic) { drawA(atlasImg, 'prop2', o.p, o.x, o.y, o.f, al < 1 ? { alpha: al } : undefined); return; }
  const c = scenePic(o.pic, o.f), u = ATLAS_PX; ctx.globalAlpha = al; ctx.drawImage(c, Math.round(o.x / u - c.width / 2) * u, (Math.round(o.y / u) - c.height) * u, c.width * u, c.height * u); ctx.globalAlpha = 1;
}
// once per frame: the ground stood on, and its scenery
let groundCur = null;
function groundNow() { const id = placeNow(); if (!groundCur || groundCur.id !== id || groundPics.get(id) !== groundCur) { groundCur = groundOf(id); propList = groundCur.props; } return groundCur; }
// a new run: the same places, their small things set anew
function placeProps() { groundSeed = 1 + (Math.random() * 1e6 | 0); for (const q of groundPics.values()) q.cv.width = 0; groundPics.clear(); groundCur = null; if (typeof PROP2 !== 'undefined') groundNow(); }
