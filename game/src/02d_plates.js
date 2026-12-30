"use strict";
// ================================================================ what the windows are made of
// Boards, slabs, iron and cloth painted once per size at two pixels a texel and kept (screen judges, 2026-12-30: "every window is the
// same flat dark box with a thin line"). plate(kind, x, y, w, h) lays one down; pframe and uiButton (02b_ui.js) choose the kind from
// the screen they are on. Two boards of one size differ: where a plate hangs is part of its seed. Colours from the palette only
const WOOD = {   // face, lit edge, grain, gap, the odd board
  oak: ['#423934', '#5a4e44', '#322b28', '#141013', '#322b28'], red: ['#5b3138', '#71413b', '#422433', '#221c1a', '#71413b'],
  dark: ['#322b28', '#423934', '#221c1a', '#060608', '#221c1a'], pale: ['#796755', '#a08662', '#5a4e44', '#322b28', '#5a4e44'],
  room: ['#221c1a', '#322b28', '#141013', '#060608', '#221c1a'], back: ['#221c1a', '#221c1a', '#141013', '#141013', '#221c1a'],
};
const SLAB = { ash: ['#3d3d3d', '#5d5d5d', '#272727', '#141013'], bone: ['#423934', '#5a4e44', '#322b28', '#141013'], cold: ['#333941', '#4a5462', '#242234', '#141013'] };
function artist(w, h, seed) {
  const cv = document.createElement('canvas'); cv.width = Math.max(1, w); cv.height = Math.max(1, h);
  const g = cv.getContext('2d'), r = mulberry(seed), ri = (a, b) => a + Math.floor(r() * (Math.max(a, b) - a + 1)), odds = p => r() < p, of = a => a[Math.floor(r() * a.length)];
  const R = (x, y, w, h, c) => { if (w > 0 && h > 0) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); } };
  const cut = (x, y, w = 1, h = 1) => g.clearRect(x, y, w, h);
  // boards side by side, lying (dir h) or standing (dir v); long ones are sometimes two pieces
  const planks = (x, y, w, h, c, { dir = 'h', size = [12, 18], grain = 1, nails = true, whole = false } = {}) => {
    const L = dir === 'h' ? w : h, D = dir === 'h' ? h : w, P = (a, b, la, lb, col) => dir === 'h' ? R(x + a, y + b, la, lb, col) : R(x + b, y + a, lb, la, col);
    for (let b = 0; b < D;) {
      let n = Math.min(ri(...size), D - b); if (D - b - n < size[0] * 0.6) n = D - b;
      const cuts = [0, L]; if (!whole && L > 130 && odds(0.55)) cuts.splice(1, 0, ri(L * 0.22 | 0, L * 0.78 | 0));
      for (let k = 0; k + 1 < cuts.length; k++) {
        const a0 = cuts[k], len = cuts[k + 1] - a0; P(a0, b, len, n, odds(0.22) ? c[4] : c[0]); P(a0, b, len - 1, 1, c[1]);
        if (n > 12 && len > 60) {   // long lines from one end to the other, close together near the edges, bending round the knot
          const kn = odds(0.4 * grain) ? [a0 + ri(12, len - 14), b + ri(n * 0.35 | 0, n * 0.65 | 0)] : null, lines = Math.max(2, Math.round(n / 7 * grain));
          for (let i = 0; i < lines; i++) {
            const e = (i + 0.5) / lines, base = b + 2 + Math.round((n - 5) * (e < 0.5 ? e * e * 2 : 1 - (1 - e) ** 2 * 2)); let q = base, a = a0 + 1 + (odds(0.4) ? ri(4, len * 0.3 | 0) : 0);
            while (a < a0 + len - 4) {
              const la = Math.min(ri(6, 22), a0 + len - 2 - a), dk = kn ? Math.abs(a + la / 2 - kn[0]) : 99, off = dk < 14 ? Math.round((base < kn[1] ? -1 : 1) * Math.max(0, 5 - Math.abs(base - kn[1])) * (1 - dk / 14)) : 0;
              if (odds(0.86)) P(a, Math.max(b + 1, Math.min(b + n - 2, q + off)), la, 1, c[2]); a += la + (odds(0.2) ? ri(3, 12) : 0); if (odds(0.16)) q = Math.max(b + 2, Math.min(b + n - 3, base + ri(-1, 1)));
            }
          }
          if (kn) { const [p, q] = kn; P(p - 2, q - 1, 5, 3, c[2]); P(p - 1, q - 2, 3, 5, c[2]); P(p - 1, q, 3, 1, c[3]); }
        } else for (let i = Math.round(len * n / 520 * grain + r()); i--;) { const la = ri(8, Math.min(52, len * 0.6 | 0)), a = a0 + ri(2, len - la - 3), q = b + ri(3, n - 3); if (n < 7) break; P(a, q, la, 1, c[2]); if (odds(0.35)) P(a + ri(3, 9), q + 1, la * 0.4 | 0, 1, c[2]); }
        if (len > 46 && n > 9 && n < 13 && odds(0.16 * grain)) { const a = a0 + ri(9, len - 12), q = b + (n >> 1); P(a - 2, q - 2, 5, 1, c[2]); P(a - 3, q - 1, 7, 3, c[2]); P(a - 2, q + 2, 5, 1, c[2]); P(a - 1, q, 3, 1, c[3]); }
        if (nails && len > 20) for (const a of [a0 + 3, a0 + len - 5]) { P(a, b + Math.max(2, n * 0.3 | 0), 1, 1, c[3]); if (n > 11) P(a, b + n - 4, 1, 1, c[3]); }
        P(a0 + len - 1, b, 1, n, c[3]);
      }
      P(0, b + n - 1, L, 1, c[3]); b += n;
    }
  };
  // stones in courses, some of them chipped or cracked
  const wall = (x, y, w, h, c, { size = [22, 42], high = [13, 17], dim } = {}) => {
    R(x, y, w, h, c[3]);
    for (let b = y; b < y + h;) {
      const n = Math.min(ri(...high), y + h - b);
      for (let a = x - ri(0, size[0]); a < x + w;) {
        const m = ri(...size), x0 = Math.max(x, a), x1 = Math.min(x + w, a + m - 1), k = dim ? dim((x0 + x1) / 2, b) : 0; if (x1 - x0 > 1) {
          R(x0, b, x1 - x0, n - 1, odds(0.07) ? k ? c[0] : c[2] : k ? c[1] : c[0]); if (n > 5) R(x0 + ri(1, 3), b, x1 - x0 - ri(3, 7), 1, k ? c[4] || c[1] : c[1]);
          for (const [p, q] of [[x0, b], [x1 - 1, b], [x0, b + n - 2], [x1 - 1, b + n - 2]]) if (odds(0.6)) R(p, q, 1, 1, c[3]);
          if (n > 8 && x1 - x0 > 14 && odds(0.07)) { let p = x0 + ri(4, x1 - x0 - 6); for (let q = b; q < b + n - 2; q++) { R(p, q, 1, 1, c[3]); if (odds(0.5)) p += odds(0.5) ? 1 : -1; } }
        }
        a += m;
      }
      b += n;
    }
  };
  // a frame of beams t thick round a hollow, with iron at the corners
  const beams = (x, y, w, h, t, c, iron = true) => {
    R(x, y, w, h, PAL.ink);
    for (const [a, b, la, lb, up] of [[x + 1, y + 1, w - 2, t, 0], [x + 1, y + h - t - 1, w - 2, t, 0], [x + 1, y + t + 1, t, h - 2 * t - 2, 1], [x + w - t - 1, y + t + 1, t, h - 2 * t - 2, 1]]) {
      R(a, b, la, lb, c[0]); up ? R(a, b, 1, lb, c[1]) : R(a, b, la, 1, c[1]); up ? R(a + la - 1, b, 1, lb, c[2]) : R(a, b + lb - 1, la, 1, c[2]);
      for (let i = Math.max(1, (up ? lb : la) / 60 | 0); i-- && t > 3;) { const n = ri(8, 26), p = ri(6, (up ? lb : la) - n - 6); if (p > 5) up ? R(a + ri(1, t - 2), b + p, 1, n, c[2]) : R(a + p, b + ri(1, t - 2), n, 1, c[2]); }
    }
    if (!iron) return;
    const n = Math.min(12, w / 4 | 0, h / 3 | 0), T = t + 1;
    for (const [sx, sy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const X = (a, l) => sx ? x + w - a - l : x + a, Y = (a, l) => sy ? y + h - a - l : y + a;
      R(X(0, n + 1), Y(0, T + 1), n + 1, T + 1, PAL.ink); R(X(0, T + 1), Y(0, n + 1), T + 1, n + 1, PAL.ink);
      R(X(0, n), Y(0, T), n, T, '#3d3d3d'); R(X(0, T), Y(0, n), T, n, '#3d3d3d'); R(X(0, n), Y(0, 1), n, 1, sy ? '#272727' : '#858585'); if (!sy) R(X(0, 1), Y(0, n), 1, n, sx ? '#272727' : '#5d5d5d');
      if (T > 3) for (const [a, b] of [[2, 2], [n - 3, 2], [2, n - 3]]) { R(X(a, 2), Y(b, 2), 2, 2, '#858585'); R(X(a, 2), Y(b, 2) + 1, 2, 1, '#1b1b1b'); }
    }
  };
  return { cv, g, r, ri, odds, of, R, cut, planks, wall, beams, w, h };
}
const PLATE = {
  // a window: beams round boards that stand back in the dark
  wood(a, o) { const { w, h, R } = a, c = WOOD[o.tone || 'oak'], t = o.t || (w < 90 || h < 60 ? 3 : 5); a.beams(0, 0, w, h, t, c, w > 60 && h > 40); if (o.fill) R(t + 2, t + 2, w - 2 * t - 4, h - 2 * t - 4, o.fill); else a.planks(t + 2, t + 2, w - 2 * t - 4, h - 2 * t - 4, WOOD.back, { dir: o.dir || 'h', grain: 0.6, nails: false, size: [15, 22] }); R(t + 2, t + 2, w - 2 * t - 4, 2, PAL.ink); R(t + 2, t + 2, 1, h - 2 * t - 4, PAL.ink); },
  // a slab let into the wall, its middle cut back
  stone(a, o) {
    const { w, h, R, ri, odds, cut } = a, c = SLAB[o.tone || 'ash'], t = w < 90 || h < 60 ? 3 : 5; R(0, 0, w, h, PAL.ink); R(1, 1, w - 2, h - 2, c[0]); R(1, 1, w - 2, 1, c[1]); R(1, 1, 1, h - 2, c[1]); R(1, h - 2, w - 2, 1, c[2]); R(w - 2, 1, 1, h - 2, c[2]);
    for (let i = (w + h) / 40 | 0; i--;) { const s = ri(0, 3), n = ri(2, 6), p = ri(8, (s < 2 ? w : h) - 14); s === 0 ? R(p, 1, n, 1, c[0]) : s === 1 ? R(p, h - 2, n, 1, c[0]) : s === 2 ? R(1, p, 1, n, c[0]) : R(w - 2, p, 1, n, c[0]); }
    for (const [x, y, sx, sy] of [[0, 0, 1, 1], [w - 1, 0, -1, 1], [0, h - 1, 1, -1], [w - 1, h - 1, -1, -1]]) { const n = odds(0.5) ? ri(2, 4) : 1; for (let j = 0; j < n; j++) for (let i = 0; i < n - j; i++) cut(x + i * sx, y + j * sy); }
    R(t, t, w - 2 * t, h - 2 * t, c[2]); R(t, h - t - 1, w - 2 * t, 1, c[1]); R(w - t - 1, t, 1, h - 2 * t, c[1]); R(t + 1, t + 1, w - 2 * t - 2, h - 2 * t - 2, o.fill || c[3]); R(t + 1, t + 1, w - 2 * t - 2, 1, PAL.ink);
    if (w > 100) for (let i = 2; i--;) { let x = ri(12, w - 12), y = odds(0.5) ? 1 : h - t; for (let k = 0; k < t - 1; k++) { R(x, y + k, 1, 1, c[2]); if (odds(0.6)) x++; } }
  },
  // sheet iron with rivets: what hangs in front of the fight
  iron(a, o) {
    const { w, h, R, ri, odds } = a; R(1, 0, w - 2, h, PAL.ink); R(0, 1, w, h - 2, PAL.ink); R(1, 1, w - 2, h - 2, '#3d3d3d'); R(1, 1, w - 2, 1, '#5d5d5d'); R(1, h - 2, w - 2, 1, '#1b1b1b'); R(3, 3, w - 6, h - 6, '#1b1b1b'); R(4, 4, w - 7, h - 7, '#272727'); R(4, 4, w - 8, h - 8, o.fill || '#141013');
    for (let x = 5; x < w - 6; x += Math.max(18, (w - 12) / Math.max(1, Math.round((w - 12) / 34)))) for (const y of [1, h - 3]) { R(x, y, 2, 1, '#858585'); R(x, y + 1, 2, 1, '#1b1b1b'); }
    for (let i = (w + h) / 50 | 0; i--;) { const n = ri(3, 8); R(ri(3, w - n - 3), odds(0.5) ? 1 : h - 2, n, 1, '#5b3138'); }
  },
  // one board: buttons, labels, shelves
  board(a, o) {
    const { w, h, R, ri, odds, cut } = a, c = WOOD[o.tone || 'red']; R(0, 0, w, h, PAL.ink); a.planks(1, 1, w - 2, h - 2, c, { size: [h, h], grain: 0, nails: false, whole: true }); for (let i = Math.max(2, w / 26 | 0); i--;) { const n = ri(8, Math.min(34, w >> 1)), y = odds(0.5) ? ri(3, Math.max(3, h * 0.24 | 0)) : ri(h * 0.76 | 0, h - 5); R(ri(3, w - n - 4), y, n, 1, c[2]); } R(1, h - 3, w - 2, 2, c[2]); R(1, 1, 1, h - 2, c[1]); R(w - 2, 1, 1, h - 2, c[2]);
    for (const x of [4, w - 6]) { const y = h / 2 - 1 | 0; R(x, y, 2, 2, '#858585'); R(x, y + 1, 2, 1, '#1b1b1b'); }
    for (const s of [0, 1]) for (let y = 0; y < h; y += ri(2, 5)) if (odds(0.4)) { const n = ri(1, 2), X = s ? w - 1 : 0; cut(X, y, 1, n); R(s ? w - 2 : 1, y, 1, n, PAL.ink); }
  },
  // an arch in a wall, for one figure
  niche(a, o) {
    const { w, h, R } = a, c = SLAB[o.tone || 'ash'], q = Math.min(w / 2 - 6, 40), top = 6; a.wall(0, 0, w, h, c, { size: [14, 26], high: [9, 12] });
    for (const [k, col] of [[4, PAL.ink], [3, c[1]], [1, c[0]], [0, PAL.ink], [-2, '#141013']]) for (let y = top - k; y < h - 1; y++) { const d = y - top + k, rr = q + k, s = d < rr * 0.8 ? Math.round(rr * (1 - Math.sqrt(Math.max(0, 1 - (1 - d / (rr * 0.8)) ** 2)))) : 0, x = w / 2 - q - 2 - k + s; R(x, y, w - 2 * x, 1, k === -2 && d < 5 ? PAL.ink : col); }
    for (let i = 0; i < 9; i++) { const t = Math.PI * (0.1 + i * 0.1), rr = q + 2; R(w / 2 - Math.cos(t) * rr, top + q * 0.8 - Math.sin(t) * (rr * 0.8), 1, 2, c[3]); }
    R(0, h - 7, w, 7, PAL.ink); R(0, h - 6, w, 5, c[0]); R(0, h - 6, w, 1, c[1]); for (let x = a.ri(14, 30); x < w; x += a.ri(18, 34)) R(x, h - 6, 1, 5, c[3]);
  },
  // thick paper pinned up: its edges are not straight, it is darker round the rim
  sheet(a, o) {
    const { w, h, R, ri, odds, cut } = a, c = o.dark ? ['#a08662', '#c7b08b', '#796755'] : ['#c7b08b', '#e4d2aa', '#a08662']; R(0, 0, w, h, c[0]);
    for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) for (let k = 0; k < 2; k++) { const n = Math.min(ri(7, 15), Math.min(w, h) / 5 | 0) - k * 4; for (let j = 0; j < n; j++) { const l = n - j - ri(0, 2); R(x ? w - l : 0, y ? h - 1 - j : j, l, 1, c[2]); } }
    R(1, 0, w - 2, 1, c[1]); R(0, 1, 1, h - 2, c[1]); R(0, h - 1, w, 1, c[2]); R(w - 1, 0, 1, h, c[2]); if (h > 90) R(1, h >> 1, w - 2, 1, c[1]);
    for (const s of [0, 1, 2, 3]) for (let p = ri(6, 30); p < (s < 2 ? w : h) - 5; p += ri(14, 60)) { const n = ri(2, 6); s === 0 ? cut(p, 0, n, 1) : s === 1 ? cut(p, h - 1, n, 1) : s === 2 ? cut(0, p, 1, n) : cut(w - 1, p, 1, n); }
    if (odds(0.6)) { const x = odds(0.5) ? 0 : w - 1, y = ri(h * 0.2 | 0, h * 0.8 | 0); for (let k = 0; k < 4; k++) cut(x ? w - 4 + k : 0, y + k, 4 - k, 1); }
  },
  // heavy cloth in folds, a hem, a frayed foot. o.c = [face, fold, lit, hem]
  cloth(a, o) {
    const { w, h, R, ri, odds, cut } = a, c = o.c || ['#221c1a', '#141013', '#322b28', '#73172d'], foot = o.foot || 0; R(0, 0, w, h, c[0]);
    for (let x = ri(4, 12); x < w - 6;) { const n = ri(5, 12), m = ri(2, 5), t = ri(1, n - 2); R(x + t, 0, n - t, h, c[1]); R(x, ri(6, 20), t, h, c[1]); R(x + n, 0, m, h, c[2]); if (m > 3) R(x + n + 1, h * 0.4 | 0, m - 2, h, c[0]); x += n + m + ri(12, 30); }
    for (const x of [2, w - 5]) { R(x, 0, 3, h, c[3]); R(x + 3 * (x < 9 ? 1 : 0) - (x < 9 ? 0 : 1), 0, 1, h, c[1]); } R(0, 0, 1, h, PAL.ink); R(w - 1, 0, 1, h, PAL.ink); R(0, h - foot - 5, w, 3, c[3]);
    if (foot) for (let x = 0; x < w;) { const n = ri(2, 6), d = ri(1, foot); cut(x, h - d, n, d); if (odds(0.25)) { const e = ri(4, 12); cut(x, h - foot - e, 1, foot + e); } x += n; }
  },
};
// a card in a metal frame: a tab for its rank, a dark window for the picture, a parchment field for the words.
// o.rank 0-4 = the metal and how much is worked into its corners; o.at = [picture top, picture height, parchment top], in texels
const METAL = [['#3d3d3d', '#5d5d5d', '#1b1b1b'], ['#71413b', '#bb7547', '#422433'], ['#4a5462', '#8b93af', '#242234'], ['#bb7547', '#ffd541', '#71413b'], ['#73172d', '#dba463', '#3b1725']];
PLATE.card = (a, o) => {
  const { w, h, R, ri, odds, cut } = a, k = o.rank || 0, m = METAL[k], [py, ph, by] = o.at, big = w > 80, t = big ? 4 : 3;
  R(0, 0, w, h, PAL.ink); R(1, 1, w - 2, h - 2, m[0]); R(1, 1, w - 2, 1, m[1]); R(1, 1, 1, h - 2, m[1]); R(1, h - 2, w - 2, 1, m[2]); R(w - 2, 1, 1, h - 2, m[2]); R(t, t, w - 2 * t, h - 2 * t, PAL.ink); R(t + 1, t + 1, w - 2 * t - 2, h - 2 * t - 2, m[2]);
  R(t + 1, py, w - 2 * t - 2, ph, PAL.ink); R(t + 2, py + 1, w - 2 * t - 4, ph - 2, '#141013');   // the window, a floor in it
  if (big) { a.wall(t + 2, py + 1, w - 2 * t - 4, ph - 2, ['#141013', '#221c1a', '#141013', '#060608'], { size: [16, 30], high: [9, 12] }); R(t + 2, py + ph - 9, w - 2 * t - 4, 8, '#221c1a'); R(t + 2, py + ph - 9, w - 2 * t - 4, 1, '#322b28'); }
  const s = artist(w - 2 * t - 2, h - by - t - 1, w * 7 + h + by); PLATE.sheet(s, {}); a.g.drawImage(s.cv, t + 1, by); R(t + 1, by - 1, w - 2 * t - 2, 1, PAL.ink);
  const n = Math.min(big ? 13 : 7, w / 5 | 0);
  for (const sx of [0, 1]) for (const sy of [0, 1]) {   // corners
    const P = (x, y, l, q, c) => R(sx ? w - x - l : x, sy ? h - y - q : y, l, q, c);
    if (k > 0) for (let j = 0; j < n - 2; j++) { P(1, 1 + j, n - j, 1, j ? m[0] : sy ? m[2] : m[1]); P(n - j + 1, 1 + j, 1, 1, PAL.ink); }
    if (k > 0) { P(2, 3, 1, n - 5, sx ? m[0] : m[1]); }
    if (big) { P(3, 3, 3, 3, PAL.ink); P(3, 3, 2, 2, k > 2 ? '#fef3c0' : m[1]); if (sy) P(3, 3, 2, 1, m[0]); }
    if (k > 1 && big) for (let j = 0; j < 7; j++) { P(n + 2 + j * 2, 2, 1, 1, m[1]); P(2, n + 2 + j * 2, 1, 1, m[1]); }
  }
  if (k > 2 && big) for (const y of [0, h - 9]) { const c = w >> 1; for (let j = 0; j < 9; j++) { const q = 4 - Math.abs(j - 4); R(c - q - 1, y + j, q * 2 + 3, 1, PAL.ink); R(c - q, y + j, q * 2 + 1, 1, k > 3 ? '#b4202a' : '#20d6c7'); if (q > 1) R(c - q, y + j, q, 1, k > 3 ? '#df3e23' : '#a6fcdb'); } }
};
// the weapon rack: standing boards, and one rail to a row with pegs to hang things on. o.rows, o.cols
PLATE.rack = (a, o) => {
  const { w, h, R, ri } = a, c = WOOD.dark; a.beams(0, 0, w, h, 5, WOOD.oak); a.planks(7, 7, w - 14, h - 14, ['#221c1a', '#322b28', '#141013', '#060608', '#141013'], { dir: 'v', size: [20, 30], grain: 0.8 });
  for (let r = 0; r < o.rows; r++) {
    const y = Math.round(o.y0 + r * o.dy); R(7, y + o.rail, w - 14, 16, PAL.ink); a.planks(6, y + o.rail, w - 12, 15, WOOD.oak, { size: [15, 15], nails: false }); R(6, y + o.rail + 13, w - 12, 2, WOOD.oak[2]); R(7, y + o.rail + 16, w - 14, 3, '#060608');
    for (let i = 0; i < o.cols; i++) for (const s of [-9, 8]) { const x = Math.round(o.x0 + i * o.dx + s); R(x - 1, y + 8, 4, 5, PAL.ink); R(x, y + 9, 2, 3, '#5a4e44'); R(x, y + 9, 2, 1, '#796755'); }
  }
};
const platePics = new Map();
let plateTexels = 0;
function plate(kind, x, y, w, h, o = {}) {
  x = px2(x); y = px2(y); const tw = Math.round(w / 2), th = Math.round(h / 2); if (tw < 4 || th < 4) return;
  const v = o.seed != null ? o.seed : (x * 3 + y * 7 >> 3) % 5, key = kind + tw + 'x' + th + '|' + v + (o.tone || '') + (o.fill || '') + (o.dark ? 'd' : '') + (o.dir || '') + (o.c ? o.c.join() : '') + (o.foot || '') + (o.t || '') + (o.rank || '') + (o.at ? o.at.join() : '');
  let c = platePics.get(key);
  if (!c) {
    const a = artist(tw, th, v * 977 + tw * 31 + th); PLATE[kind](a, o); c = a.cv; plateTexels += tw * th;
    for (const [k, q] of platePics) { if (plateTexels < 3e6) break; plateTexels -= q.width * q.height; q.width = 0; platePics.delete(k); }
    platePics.set(key, c);
  }
  ctx.drawImage(c, x, y, tw * 2, th * 2);
}
// the thing the cursor is on: a bright line round it with heavier corners
function focusRim(x, y, w, h, col = PAL.candle) {
  x = px2(x) - 2; y = px2(y) - 2; w = px2(w) + 4; h = px2(h) + 4; box(x, y, w, 2, col); box(x, y + h - 2, w, 2, col); box(x, y, 2, h, col); box(x + w - 2, y, 2, h, col);
  const n = Math.min(12, px2(w / 4), px2(h / 3)); for (const sx of [0, 1]) for (const sy of [0, 1]) { box(sx ? x + w - n : x - 2, sy ? y + h : y - 2, n + 2, 2, col); box(sx ? x + w : x - 2, sy ? y + h - n : y - 2, 2, n + 2, col); }
}
// what a screen's windows and buttons are made of: [kind, tone, tone of its buttons]
const MAT = {
  shop: ['wood', 'red', 'red'], chars: ['stone', 'ash', 'oak'], armory: ['wood', 'oak', 'oak'], gacha: ['stone', 'cold', 'oak'], arcade: ['wood', 'red', 'red'], options: ['wood', 'oak', 'oak'], paused: ['wood', 'oak', 'oak'],
  ledger: ['stone', 'bone', 'oak'], ach: ['wood', 'oak', 'oak'], chest: ['wood', 'red', 'red'], area: ['wood', 'pale', 'red'], play: ['iron', 'ash', 'oak'], levelup: ['wood', 'oak', 'oak'],
};
const matOf = () => MAT[state] || ['wood', 'oak', 'oak'];
// ---- the rooms behind the menus: a wall with its floor and lights, or the top of the desk the papers lie on. 640 x 360 texels, painted once
const RSLAB = { ash: ['#272727', '#3d3d3d', '#1b1b1b', '#060608', '#5d5d5d'], bone: ['#322b28', '#423934', '#221c1a', '#060608', '#5a4e44'], cold: ['#242234', '#333941', '#141013', '#060608', '#4a5462'] };
function sconce(a, x, y) { const { R } = a; R(x - 5, y + 2, 10, 3, PAL.ink); R(x - 4, y + 2, 8, 2, '#5d5d5d'); R(x - 1, y + 4, 2, 9, '#3d3d3d'); R(x - 3, y + 12, 6, 2, '#3d3d3d'); R(x - 2, y - 7, 5, 9, PAL.ink); R(x - 1, y - 7, 3, 9, '#c7b08b'); R(x + 1, y - 7, 1, 9, '#a08662'); }
const hallOf = (tone, lights, floor = 300, extra) => ({
  lights,
  paint(a) {
    const { R, ri, odds } = a, c = RSLAB[tone], near = (x, y) => lights.some(([p, q]) => ((x - p) / 74) ** 2 + ((y - q) / 46) ** 2 < 1);
    a.wall(0, 0, 640, floor, c, { size: [26, 50], high: [15, 19], dim: near });
    R(0, floor - 9, 640, 9, PAL.ink); R(0, floor - 8, 640, 6, c[1]); R(0, floor - 8, 640, 1, c[4]); for (let x = ri(20, 60); x < 640; x += ri(40, 80)) R(x, floor - 8, 1, 6, c[3]);
    a.wall(0, floor, 640, 360 - floor, [c[2], c[0], c[2], c[3], c[1]], { size: [44, 90], high: [18, 24] });
    if (extra) extra(a, c); for (const [x, y] of lights) sconce(a, x, y);
  },
});
const ROOMS = {
  chars: hallOf('ash', [[26, 92], [614, 92]]), armory: hallOf('bone', [[326, 34], [24, 200]]), options: hallOf('bone', [[118, 90], [522, 90]]),
  gacha: hallOf('cold', [[232, 142], [398, 142]], 262, (a, c) => {   // the alcove the chest stands in
    const { R } = a, X = 315; for (const [k, col] of [[7, PAL.ink], [6, c[4]], [4, c[1]], [1, PAL.ink], [0, '#141013']]) for (let y = 112 - k; y < 262; y++) { const d = y - 112 + k, q = 62 + k, s = d < 46 ? Math.round(q * (1 - Math.sqrt(1 - (1 - d / 46) ** 2))) : 0; R(X - q + s, y, 2 * (q - s), 1, col); }
    for (let i = 1; i < 12; i++) { const t = Math.PI * i / 12; for (let k = 1; k < 7; k++) R(X - Math.cos(t) * (62 + k), 158 - Math.sin(t) * (46 + k), 1, 1, PAL.ink); } for (let y = 172; y < 262; y += 15) for (const x of [X - 69, X + 63]) R(x, y, 6, 1, PAL.ink);
  }),
  shop: { lights: [[318, 40]], paint(a) { const { R, ri, of } = a; a.planks(0, 0, 640, 318, WOOD.room, { dir: 'v', size: [22, 34] }); a.planks(0, 318, 640, 42, WOOD.dark, { size: [20, 22] }); R(0, 316, 640, 2, PAL.ink); R(0, 312, 640, 4, '#423934'); sconce(a, 318, 40); } },
  arcade: { lights: [[300, 24], [630, 200]], paint(a) { const { R } = a; a.planks(0, 0, 640, 360, ['#3b1725', '#422433', '#221c1a', '#141013', '#221c1a'], { dir: 'v', size: [26, 40] }); R(0, 318, 640, 3, PAL.ink); a.planks(0, 320, 640, 40, WOOD.dark, { size: [20, 22] }); for (const [x, y] of this.lights) sconce(a, x, y); } },
  desk: { lights: [], paint(a) {   // seen from above: broad boards, rings of wet cups, ink, crumbs of wax
    const { R, ri, odds, g } = a; a.planks(0, 0, 640, 360, WOOD.room, { size: [44, 58], grain: 1.4 });
    const oval = (x, y, q, c, hole) => { for (let j = -q; j <= q; j++) { const s = Math.round(Math.sqrt(q * q - j * j)), t = hole && Math.abs(j) < hole ? Math.round(Math.sqrt(hole * hole - j * j)) : 0; R(x - s, y + j, s - t, 1, c); R(x + t, y + j, s - t, 1, c); } };
    oval(588, 52, 15, '#141013', 13); oval(600, 66, 15, '#141013', 13); oval(118, 300, 13, '#141013', 11); for (const [x, y, q] of [[44, 330, 7], [53, 338, 3], [36, 341, 2], [606, 262, 5], [614, 270, 2]]) oval(x, y, q, '#060608');
    for (let i = 0; i < 12; i++) { const x = ri(500, 632), y = ri(8, 40); R(x, y, ri(2, 4), 2, '#5a4e44'); } R(560, 316, 46, 3, PAL.ink); R(561, 316, 44, 1, '#a08662'); R(561, 317, 44, 1, '#796755'); for (let k = 0; k < 22; k++) R(584 + k, 311 - (k < 16 ? k * 0.5 : 8 - (k - 16)) | 0, 1, 5, k % 4 ? '#858585' : '#5d5d5d');
  } },
};
const roomPics = new Map();
// the wall round a flame, one shade up and two close by; its rim follows the boards and stones it falls on
const WARMER = { '#141013': '#221c1a', '#221c1a': '#322b28', '#322b28': '#423934', '#423934': '#5a4e44', '#5a4e44': '#796755', '#242234': '#322b28', '#333941': '#423934', '#4a5462': '#5a4e44', '#1b1b1b': '#322b28', '#272727': '#423934', '#3d3d3d': '#5a4e44', '#3b1725': '#5b3138', '#422433': '#5b3138' };
function glow(a, lights) {
  const num = h => parseInt(h.slice(1), 16), up = new Map(Object.entries(WARMER).map(([k, v]) => [num(k), num(v)]));
  for (const [lx, ly] of lights) {
    const Rx = 66, step = {}, jog = i => step[i] == null ? step[i] = a.ri(-7, 7) : step[i], x0 = Math.max(0, lx - Rx), y0 = Math.max(0, ly - Rx), w = Math.min(640, lx + Rx) - x0, h = Math.min(360, ly + Rx) - y0, id = a.g.getImageData(x0, y0, w, h), d = id.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = x0 + i - lx, y = y0 + j - ly, q = Math.hypot(x * 1.15, y < 0 ? y * 0.95 : y * 1.25) + jog((x0 + i) / 13 | 0) + jog(99 + ((y0 + j) / 9 | 0)) * 0.4, k = q < 17 ? 2 : q < 46 ? 1 : 0; if (!k) continue;
      const o = (j * w + i) * 4; let c = d[o] << 16 | d[o + 1] << 8 | d[o + 2]; for (let z = 0; z < k; z++) c = up.has(c) ? up.get(c) : c; d[o] = c >> 16; d[o + 1] = c >> 8 & 255; d[o + 2] = c & 255;
    }
    a.g.putImageData(id, x0, y0);
  }
}
function drawRoom(id = ROOMS[state] ? state : 'desk') {
  let c = roomPics.get(id); const q = ROOMS[id];
  if (!c) { if (roomPics.size > 3) { const [k, o] = roomPics.entries().next().value; o.width = 0; roomPics.delete(k); } const a = artist(640, 360, id.length * 7919 + 5); q.paint(a); glow(a, q.lights); roomPics.set(id, c = a.cv); }
  ctx.drawImage(c, 0, 0, W, H);
  for (const [x, y] of q.lights) { const f = ((titleT * 7 + x) | 0) % 3, h = [9, 11, 10][f], X = x * 2, Y = y * 2 - 14; box(X - 6, Y - h - 4, 12, h + 4, PAL.ember); box(X - 4 + (f === 1 ? 2 : 0), Y - h - 10, 6, h, PAL.ember); box(X - 4, Y - h, 8, h, PAL.flame); box(X - 2, Y - 6, 4, 6, '#fef3c0'); }
}
