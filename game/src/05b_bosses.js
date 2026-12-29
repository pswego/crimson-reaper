"use strict";
// ================================================================ boss attacks
// 2026-12-28 (user: every boss fought the same, and above or below the boss was a free spot). The old swing only reached
// left and right: standing beside the boss cost 29 hits a minute, above or below it 4. Now each boss has its own set of
// moves, and every move is either aimed at the player at any angle or goes all the way round.
// What a move does to the floor is a list of shapes (haz). The picture (11_render.js), the hit test and the bot's dodge
// read the same shape, so what is painted is exactly what hurts.
//   zone  strikes once, t seconds from now; painted for its last dur seconds
//   run   a body (the boss or a shade) that runs down a band
//   wave  a ring of blades running outward, with gaps
//   arm   rows of blades turning round the boss
// The boss keeps the game's pace: short wind-ups, and while a long move runs it stands still and can be hit.
let haz = [];
const TAU = Math.PI * 2;
const gDist = (ax, ay, bx, by) => Math.hypot(bx - ax, (by - ay) * 1.4);          // distance on the floor (depth x1.4)
const gAng = (ax, ay, bx, by) => Math.atan2((by - ay) * 1.4, bx - ax);
const angGap = (a, b) => Math.abs(((a - b) % TAU + TAU * 1.5) % TAU - Math.PI);   // 0..pi between two directions
const snap = v => Math.round(v / (ATLAS_PX * 2)) * ATLAS_PX * 2;                  // on the texel grid, so equal shapes share one picture
const inArena = (x, y) => [clamp(x, 30, ARENA.w - 30), clamp(y, 40, ARENA.h - 20)];
const qa = a => Math.round(a / TAU * 96) * TAU / 96;                               // directions in 96 steps, for the same reason
// shapes, in floor units: disc, fan (a: direction, half: half its angle), ring (r0..r1), beam (from x, y along a; back: also that far behind)
const sDisc = (x, y, r) => ({ k: 'el', x: snap(x), y: snap(y), rx: r, ry: r / 1.4 });
const sFan = (x, y, a, r, half) => ({ k: 'fan', x: snap(x), y: snap(y), a: qa(a), r, half });
const sRing = (x, y, r0, r1) => ({ k: 'ring', x: snap(x), y: snap(y), r0, r1 });
const sBeam = (x, y, a, len, hw, back = 0) => { a = qa(a); return { k: 'beam', x: snap(x), y: snap(y), a, c: Math.cos(a), n: Math.sin(a), len: Math.round(len / 20) * 20, hw, back }; };
// how far along its reach (0..1) a shape has this point, 9 = outside. teleAt (11_render.js) paints with it
function shapeAt(s, x, y) {
  const dx = x - s.x, dy = (y - s.y) * 1.4;
  if (s.k === 'el') { const a = dx / s.rx, b = (y - s.y) / s.ry; return Math.sqrt(a * a + b * b); }
  if (s.k === 'beam') {
    const lx = dx * s.c + dy * s.n, ly = -dx * s.n + dy * s.c;
    return Math.abs(ly) <= s.hw && lx >= -s.back && lx <= s.len ? Math.abs(lx) / s.len : 9;
  }
  const d = Math.sqrt(dx * dx + dy * dy);
  if (s.k === 'ring') return d >= s.r0 && d <= s.r1 ? (d - s.r0) / (s.r1 - s.r0) : 9;
  return d <= s.r && (d < 2 || angGap(Math.atan2(dy, dx), s.a) <= s.half) ? d / s.r : 9;   // fan
}
// mul: share of the boss's hit. o: aim(h) runs when the shape appears, soft: gone when the boss is staggered, snd, shake, then()
function addHaz(k, e, t, dur, mul, o) {
  const h = { k, own: e, t, dur, dmg: Math.max(1, Math.round(e.dmg * mul)), on: false, luck: Math.random(), ...o };
  haz.push(h); return h;
}
const zone = (e, s, t, dur, mul, o) => addHaz('zone', e, t, dur, mul, { s, ...o });
const inGap = (h, a, d) => h.gaps.some(g => angGap(a, g) < h.half) || !!h.cover && h.cover.some(c => d > c.d - 6 && angGap(a, c.a) < c.w);   // cover: behind a coffin (05c_elders.js)
const WAVE_W = 16, ARM_W = 15;   // half the thickness of a ring and of an arm
const HAZ = {
  zone(h, dt) {
    if (h.done) { if ((h.after -= dt) <= 0) h.gone = true; return; }
    h.t -= dt;
    if (!h.on && h.t <= h.dur) { h.on = true; if (h.aim) h.aim(h); }
    if (h.follow && h.t > h.follow) { h.s.x = snap(P.x); h.s.y = snap(P.y); }
    if (h.leap) leapMove(h);
    if (h.pull && h.on && P.state !== 'dash') { const a = gAng(P.x, P.y, h.s.x, h.s.y), d = gDist(P.x, P.y, h.s.x, h.s.y); if (d > 40 && !(d > h.pullR)) { P.x += Math.cos(a) * h.pull * dt; P.y += Math.sin(a) * h.pull / 1.4 * dt; } }
    if (h.t <= 0) strike(h);
  },
  run(h, dt) {
    const e = h.body, s = h.s;
    if (h.t > 0) {
      h.t -= dt;
      if (!h.on && h.t <= h.dur) { h.on = true; if (h.aim) h.aim(h); }
      if (h.t > 0) return;
      SFX.bossSwing(s.x); h.front = 0; if (e) { e.dash = 9; e.pose = null; }
    }
    h.front += h.spd * dt;
    const [x, y] = inArena(s.x + Math.cos(s.a) * h.front, s.y + Math.sin(s.a) * h.front / 1.4);
    if (e) {
      e.x = x; e.y = y;
      if (Math.random() < 0.4) parts.push({ t: 'dust', x: x - Math.cos(s.a) * 30, y, r: rand(8, 16), life: 0.4, max: 0.4, vx: -Math.cos(s.a) * 70, vy: rand(-10, 10) });
    }
    if (!h.hit && shapeAt(s, P.x, P.y) <= 1 && Math.abs(shapeAt(s, P.x, P.y) * s.len - h.front) < 46) { h.hit = hurtPlayer(h.dmg, x, h.own); if (h.hit) addShake(10); }
    if (h.front >= s.len) { h.gone = true; if (e) e.dash = 0; if (h.then) h.then(h); }
  },
  wave(h, dt) {
    h.on = true;
    if (h.t > 0) { h.t -= dt; if (h.t <= 0) { SFX.slam(h.x); addShake(8); } return; }
    h.R += h.v * dt;
    const d = gDist(h.x, h.y, P.x, P.y);
    if (Math.abs(d - h.R) < WAVE_W && !inGap(h, gAng(h.x, h.y, P.x, P.y), d)) hurtPlayer(h.dmg, h.x, h.own);
    if (h.R > h.max) h.gone = true;
  },
  arm(h, dt) {
    const e = h.own; h.on = true; h.x = e.x; h.y = e.y;
    if (h.t > 0) { h.t -= dt; if (h.t <= 0) SFX.bossSwing(h.x); return; }
    h.life -= dt;
    // turns round once on the way: a short stop first, so it can be seen coming
    if (h.flip && h.life < h.flip) { if ((h.rest -= dt) <= 0) { h.flip = 0; h.w = -h.w; SFX.bossSwing(h.x); } } else h.a += h.w * dt;
    const d = gDist(h.x, h.y, P.x, P.y), a = gAng(h.x, h.y, P.x, P.y);
    if (d > h.r0 && d < h.r1) for (let i = 0; i < h.n; i++) { const g = angGap(a, h.a + i * TAU / h.n); if (g < 1.5 && Math.sin(g) * d < ARM_W) { hurtPlayer(h.dmg, h.x, h.own); break; } }
    if (h.life <= 0) h.gone = true;
  },
};
function strike(h) {
  const s = h.s; h.done = true; h.after = 0.34;
  if (h.snd !== 0) { if (s.k === 'fan' || h.snd === 'swing') SFX.bossSwing(s.x); else SFX.slam(s.x); }
  addShake(h.shake == null ? 6 : h.shake);
  if (s.k === 'fan') { const ax = Math.cos(s.a), ay = Math.sin(s.a) / 1.4; spawnFx('fx_slashX', s.x + ax * 80, s.y - 50 + ay * 80, 1, 0.3, 1.5 * s.r / 235, { rot: Math.atan2(ay, ax) }); }
  else if (!SIM) h.pins = bladeSpots(s);
  if (s.k === 'el') spawnFx('fx_ring', s.x, s.y, 1, 0.35, s.rx * 2 / 150, { rt: true });
  if (shapeAt(s, P.x, P.y) <= 1 && (!h.still || isMoving())) hurtPlayer(h.dmg, h.from != null ? h.from : s.x, h.own);
  if (h.then) h.then(h);
}
function updateHaz(dt) {
  if (boss && dt > 0) { const p = P, k = Math.min(1, dt * 12); if (p.lx0 != null) { p.vx0 += ((p.x - p.lx0) / dt - p.vx0) * k; p.vy0 += ((p.y - p.ly0) / dt - p.vy0) * k; } else p.vx0 = p.vy0 = 0; p.lx0 = p.x; p.ly0 = p.y; }   // where the player is running to (marks)
  if (!haz.length) return;
  for (const h of haz) HAZ[h.k](h, dt);
  haz = haz.filter(h => !h.gone);
}
// where the blades come out of the floor once a shape has struck: spread over it, never more than about a hundred
function bladeSpots(s) {
  const out = [], add = (x, y) => out.push([snap(s.x + x), snap(s.y + y / 1.4), Math.random() < 0.45 ? 2 : 1]);
  if (s.k === 'beam') {
    const st = Math.max(26, (s.len + s.back) / 34), c = Math.cos(s.a), n = Math.sin(s.a);
    let i = 0; for (let l = -s.back + 14; l < s.len; l += st) { const q = (i++ % 3 - 1) * s.hw * 0.5; add(l * c - q * n, l * n + q * c); }
    return out;
  }
  const r0 = s.r0 || 0, r1 = s.r1 || s.rx, st = Math.max(27, Math.sqrt((r1 * r1 - r0 * r0) * Math.PI / 90));
  for (let r = r0 + st * 0.5; r < r1 - 6; r += st) { const n = Math.max(3, Math.round(TAU * r / st)), a0 = Math.random() * TAU; for (let i = 0; i < n; i++) add(Math.cos(a0 + i * TAU / n) * r, Math.sin(a0 + i * TAU / n) * r); }
  return out;
}
// seconds until something painted reaches this spot, Infinity = safe. sees(h) leaves shapes out (the bot, 08_debug.js)
function hazTime(x, y, sees) {
  let best = Infinity;
  for (const h of haz) {
    if (!h.on || h.done || h.hit || h.still || h.k === 'cover' || h.k === 'mark' || sees && !sees(h)) continue;
    let t = Infinity;
    if (h.k === 'pool') { if (shapeAt(h.s, x, y) <= 1.1) best = Math.min(best, 0.4); continue; }   // walk out of it, no dash
    if (h.k === 'zone') { if (shapeAt(h.s, x, y) <= 1) t = h.t; }
    else if (h.k === 'run') { const k = shapeAt(h.s, x, y) * h.s.len; if (k <= h.s.len) t = h.t > 0 ? h.t + k / h.spd : k - h.front > -46 ? (k - h.front) / h.spd : Infinity; }
    else {
      const d = gDist(h.x, h.y, x, y), a = gAng(h.x, h.y, x, y), wait = Math.max(0, h.t);
      if (h.k === 'wave') { if (!inGap(h, a, d) && d < h.max + WAVE_W && d - h.R > -WAVE_W) t = wait + (d - h.R - WAVE_W) / h.v; }
      else if (d > h.r0 - 20 && d < h.r1 + 10) for (let i = 0; i < h.n; i++) {
        const w = Math.asin(Math.min(1, (ARM_W + 6) / d)), g = (((a - h.a - i * TAU / h.n) * Math.sign(h.w) + w) % TAU + TAU) % TAU;
        const q = wait + (g < 2 * w ? 0 : (g - 2 * w) / Math.abs(h.w)); if (q < h.life + wait) t = Math.min(t, q);
      }
    }
    best = Math.min(best, Math.max(0, t));
  }
  return best;
}

// ---- moves. Each gets the boss and its phase, lays its shapes and returns how long the boss is busy with it.
// at(e, t, f): do f t seconds into the move. pose: the drawing to hold (enemyFrame)
const at = (e, t, f) => e.steps.push({ t, f });
const pose = (e, i, an = 'knight_atk') => { e.pose = [an, i]; };
const aimP = e => gAng(e.x, e.y, P.x, P.y);
const look = (e, a) => { e.la = a; if (Math.abs(Math.cos(a)) > 0.05) e.face = Math.sign(Math.cos(a)); };
const wind = (e, t) => { e.atk = e.atkDur = t; };
const shove = (e, a, v) => { e.kx = Math.cos(a) * v; e.ky = Math.sin(a) * v / 1.4; };
// a run from the boss through the player and on. len and direction are fixed when the band appears
function charge(e, t, dur, mul, hw, spd, o = {}) {
  return addHaz('run', e, t, dur, mul, { body: e, spd, front: 0, s: sBeam(e.x, e.y, aimP(e), 300, hw), ...o,
    aim(h) { const a = aimP(e); h.s = sBeam(e.x, e.y, a, clamp(gDist(e.x, e.y, P.x, P.y) + 210, 330, 640), hw); look(e, a); pose(e, 0, 'knight_dash'); } });
}
function leapMove(h) {
  const e = h.own, k = clamp01(1 - h.t / h.leap.dur); if (h.t > h.leap.dur) return;
  if (h.leap.x == null) { h.leap.x = e.x; h.leap.y = e.y; e.dash = 9; pose(e, 1); SFX.whoosh(); }
  e.x = h.leap.x + (h.s.x - h.leap.x) * k; e.y = h.leap.y + (h.s.y - h.leap.y) * k; e.vz = 0; e.z = e.baseZ + Math.sin(k * Math.PI) * 250;
  if (Math.abs(h.s.x - e.x) > 6) e.face = Math.sign(h.s.x - e.x);
}
const MOVES = {
  // a sword fan at the player, whatever the angle; from the 2nd phase on the sword comes back round behind the boss
  swing(e, ph) {
    const a = aimP(e), w = 0.51, big = e.bt.reach || 1, back = ph >= (e.bt.back == null ? 1 : e.bt.back);
    look(e, a); wind(e, w); pose(e, 1); at(e, w * 0.5, () => pose(e, 2));
    zone(e, sFan(e.x, e.y, a, KNIGHT.fanR * big, KNIGHT.fanHalf), w, w, 1, { soft: 1, shake: 12, then: () => { pose(e, 3); shove(e, a, 260); } });
    if (back) { zone(e, sFan(e.x, e.y, a + Math.PI, KNIGHT.fanR * 0.9 * big, KNIGHT.fanHalf), w + 0.45, 0.6, 0.8, { soft: 1, shake: 9, then: () => { e.face = -e.face; pose(e, 3); } }); at(e, w + 0.16, () => pose(e, 2)); }
    return w + (back ? 0.85 : 0.42);
  },
  // sword into the floor: a cross of blades, then the arms between them, and in the last phase the first cross again.
  // The safe quarter moves on each beat
  cross(e, ph) {
    const a = aimP(e), w = 0.8, gap = 0.56, n = ph >= 2 ? 3 : 2;
    look(e, a); wind(e, w); pose(e, 1); at(e, w * 0.7, () => pose(e, 2)); at(e, w, () => pose(e, 4));
    for (let b = 0; b < n; b++) for (let i = 0; i < 2; i++) zone(e, sBeam(e.x, e.y, a + b * Math.PI / 4 + i * Math.PI / 2, 330, 30, 330), w + b * gap, b ? gap + 0.12 : w, 0.6, { snd: i ? 0 : null, shake: 9, from: e.x });
    return w + (n - 1) * gap + 0.3;
  },
  charge(e) { wind(e, 0.5); charge(e, 0.5, 0.5, 0.55, 40, 860); return 0.5 + 0.75; },
  // three stabs, each aimed anew: long and thin, so a step to the side is enough, three times
  thrust(e, ph) {
    const w = 0.48, gap = 0.45, n = ph >= 2 ? 4 : 3; wind(e, w); pose(e, 0);
    for (let i = 0; i < n; i++) zone(e, null, w + i * gap, i ? gap : w, 0.55, { snd: 'swing', shake: 6, from: e.x, soft: 1,
      aim(h) { const a = aimP(e); h.s = sBeam(e.x, e.y, a, 330, 26); look(e, a); h.a = a; }, then(h) { pose(e, 3); shove(e, h.a, 240); at(e, e.moveT + 0.12, () => pose(e, 0)); } });
    return w + (n - 1) * gap + 0.4;
  },
  // discs that open under the player one after another; every third one opens where the player is running to
  marks(e, ph) {
    pose(e, 2); wind(e, 0.35);
    for (let i = 0; i < 5 + ph; i++) zone(e, null, 1.05 + i * 0.28, 0.75, 0.55, { shake: 4,
      aim(h) { const f = i % 3 === 2 ? 0.55 : 0, [x, y] = inArena(P.x + clamp(P.vx0, -330, 330) * f, P.y + clamp(P.vy0, -260, 260) * f); h.s = sDisc(x, y, 74); } });
    return 0.55;
  },
  // rings of blades with three gaps running out from the boss: step into a gap, or dash through
  wave(e, ph) {
    const n = e.bt.final ? 2 : 1 + Math.min(2, ph), w = 0.75, a0 = Math.random() * TAU; pose(e, 1); wind(e, w); at(e, w, () => pose(e, 4));
    for (let i = 0; i < n; i++) addHaz('wave', e, w + i * 0.62, w, 0.55, { x: e.x, y: e.y, R: 58, v: 340, max: 540, half: 0.44, gaps: [0, 1, 2].map(k => a0 + i * 0.5 + k * TAU / 3) });
    return w + (n - 1) * 0.62 + 0.35;
  },
  // two or three runs in a row; the floor each one crossed goes up a moment later
  chain(e, ph) {
    const n = ph >= 1 ? 3 : 2, len = 1.04; wind(e, 0.42);
    for (let i = 0; i < n; i++) at(e, i * len, () => charge(e, 0.42, 0.42, 0.5, 36, 1050, { then: h => zone(e, { ...h.s, hw: 30 }, 0.5, 0.5, 0.5, { shake: 5, snd: i ? 0 : null }) }));
    return n * len + 0.2;
  },
  // gone, and back beside the player with the sword already up: leave the disc
  blink(e, ph) {
    const n = ph >= 1 ? 2 : 1;
    for (let i = 0; i < n; i++) at(e, i * 1.16, () => {
      const [x, y] = [P.x, P.y], s = Math.random() < 0.5 ? -1 : 1; wind(e, 0.7); pose(e, 1); SFX.whoosh();
      zone(e, sDisc(x, y, 130), 0.7, 0.7, 0.8, { snd: 'swing', shake: 10, then: () => { pose(e, 3); spawnFx('fx_slashX', x, y - 50, -s, 0.3, 1.5); } });
      at(e, e.moveT + 0.26, () => { bossPuff(e); [e.x, e.y] = inArena(x + s * 74, y + 4); e.face = -s; e.kx = e.ky = 0; bossPuff(e); pose(e, 2); });
    });
    return n * 1.16 - 0.1;
  },
  // two cuts crossing on the spot the player stands on, at any range; from the 2nd phase a second pair follows
  cut(e, ph) {
    wind(e, 0.5); pose(e, 1); at(e, 0.34, () => pose(e, 2));
    for (let i = 0; i < (ph >= 1 ? 2 : 1); i++) {
      const a = Math.random() * 0.5 + 0.5 + i * Math.PI / 4; let x, y;
      for (let q = 0; q < 2; q++) zone(e, null, 0.55 + i * 0.42, 0.5, 0.65, { snd: q ? 0 : 'swing', shake: 6, aim(h) { if (!q) { x = P.x; y = P.y; } h.s = sBeam(x, y, a + q * Math.PI / 2, 185, 21, 185); } });
    }
    at(e, 0.55, () => pose(e, 3));
    return ph >= 1 ? 1.15 : 0.8;
  },
  // shades of the boss stand round the player and run through the middle one by one
  clones(e, ph) {
    const n = 3 + Math.min(2, ph), x = P.x, y = P.y, a0 = Math.random() * TAU; pose(e, 2); wind(e, 0.7);
    for (let i = 0; i < n; i++) {
      const a = a0 + i * (n % 2 ? TAU / n : Math.PI / n + Math.PI * (i % 2)), t = 0.85 + i * 0.24;
      addHaz('run', e, t, t - i * 0.07, 0.55, { spd: 1250, front: 0, s: sBeam(x - Math.cos(qa(a)) * 280, y - Math.sin(qa(a)) * 280 / 1.4, a, 560, 30) });
    }
    return 0.75;
  },
  // rows of blades turning round the boss like the hands of a clock. It stands still meanwhile: walk round with them and hit it
  arms(e, ph) {
    const n = 2 + Math.min(2, ph), w = 0.85, life = 3.3, dir = Math.random() < 0.5 ? -1 : 1; pose(e, 1); wind(e, w); at(e, w, () => pose(e, 4));
    addHaz('arm', e, w, w, 0.55, { x: e.x, y: e.y, n, a: aimP(e) + Math.PI / n, w: dir * (0.95 + ph * 0.1), r0: 40, r1: 390, life, flip: ph >= 1 ? life * 0.5 : 0, rest: 0.4 });
    return w + life + 0.2;
  },
  // the floor round the boss and the floor outside it, one after the other: in, out, and in again
  inout(e, ph) {
    const w = 0.78, gap = 0.62, n = ph >= 2 ? 3 : 2, s0 = Math.random() < 0.5 ? 1 : 0; pose(e, 1); wind(e, w); at(e, w, () => pose(e, 4));
    for (let i = 0; i < n; i++) zone(e, (i + s0) % 2 ? sRing(e.x, e.y, 200, 430) : sDisc(e.x, e.y, 196), w + i * gap, i ? gap + 0.1 : w, 0.75, { shake: 12, from: e.x });
    return w + (n - 1) * gap + 0.35;
  },
  // lines of bursts running from the boss toward the player; three lines from the 3rd phase on
  quake(e, ph) {
    const a0 = aimP(e), w = 0.8; look(e, a0); pose(e, 1); wind(e, w); at(e, w, () => pose(e, 4));
    for (const da of ph >= 2 ? [-FINAL.qFan, 0, FINAL.qFan] : [0]) for (let i = 0; i < FINAL.qN; i++) {
      const d = FINAL.q0 + i * FINAL.qGap, [x, y] = inArena(e.x + Math.cos(a0 + da) * d, e.y + Math.sin(a0 + da) * d / 1.4);
      zone(e, sDisc(x, y, FINAL.qR), w + i * FINAL.qDt, w + i * FINAL.qDt, FINAL.qMul, { shake: 4, snd: da || i % 2 ? 0 : null });
    }
    return w + 0.5;
  },
  // lanes of blades across the field, then across them; in the later phases the first set once more, moved by half a lane
  lanes(e, ph) {
    const w = 0.95, gap = 0.62, st = 176, n = ph >= 2 ? 3 : 2; pose(e, 2); wind(e, w); at(e, w, () => pose(e, 4));
    for (let b = 0; b < n; b++) for (let i = -2; i <= 2; i++) zone(e, null, w + b * gap, b ? gap + 0.1 : w, 0.6, { snd: i ? 0 : null, shake: 10,
      aim(h) { const o = (i + (b === 2 ? 0.5 : 0)) * st, v = b % 2; h.s = v ? sBeam(e.gx, e.gy + o / 1.4, 0, 560, 34, 560) : sBeam(e.gx + o, e.gy, Math.PI / 2, 560, 34, 560); h.from = P.x - 1; } });
    e.gx = P.x; e.gy = P.y;
    return w + 0.4;
  },
  // up, and down on the player: the disc follows for the first half, then stays. The last phase lands with a ring
  leap(e, ph) {
    pose(e, 0, 'knight_dash'); wind(e, 0.3);
    zone(e, sDisc(P.x, P.y, 146), 1.15, 0.95, 0.85, { follow: 0.42, leap: { dur: 0.85 }, shake: 16, then() {
      e.dash = 0; e.z = e.baseZ; pose(e, 4);
      if (ph >= 2) addHaz('wave', e, 0.01, 0.1, 0.5, { x: e.x, y: e.y, R: 150, v: 340, max: 520, half: 0.5, gaps: [0, 1, 2].map(k => k * TAU / 3 + Math.random()) });
    } });
    return 1.5;
  },
};
// shapes a move always uses in the same size and direction: painted ahead, one step a frame, while the boss walks in
const DISC_SH = r => sDisc(0, 0, r);
const FIXED = { inout: () => [sRing(0, 0, 200, 430), DISC_SH(196)], quake: () => [DISC_SH(FINAL.qR)], marks: () => [DISC_SH(74)], blink: () => [DISC_SH(130)], leap: () => [DISC_SH(146)],
  lanes: () => [sBeam(0, 0, 0, 560, 34, 560), sBeam(0, 0, Math.PI / 2, 560, 34, 560)] };
const fixedShapes = bt => Object.keys(bt.kit).flatMap(m => FIXED[m] ? FIXED[m]() : []);
function bossPuff(e) { spawnFx('fx_burst', e.x, e.y - e.hgt * 0.4, 1, 0.35, 1.1, { rt: true, alpha: 0.8 }); spawnFx('fx_dust', e.x, e.y, 1, 0.4, 0.9, { add: false }); }
// drop the move in hand and what it still had to put on the floor (soft: only what a stagger takes back)
function bossStop(e, soft) {
  e.steps = []; e.busy = 0; e.atk = 0; e.dash = 0; e.pose = null;
  haz = haz.filter(h => h.own !== e || h.done || soft && !h.soft);
}
// a heavy blow stops the boss only in a plain attack, not before KNIGHT.poise seconds after the last time, and never from
// its 3rd phase on: it used to stop every wind-up, so a fast weapon never saw an attack finish
function bossHolds(e) { return time < (e.poiseT || 0) || e.busy > 0 && ((e.phase || 0) >= KNIGHT.holdPh || !haz.some(h => h.own === e && h.soft && !h.done)); }
function bossStagger(e) { if (e.z <= e.baseZ && !bossHolds(e)) { bossStop(e, true); e.stun = Math.max(e.stun, 0.3); e.poiseT = time + 0.3 + KNIGHT.poise; } }
// the first move of a phase is a special, one that is new in it if there is one: a strong weapon ends a phase in two or
// three seconds and would only ever meet the plain attack
function bossOpen(e, ph) {
  const own = e.bt.sigs ? e.bt.sigs[Math.min(ph, e.bt.sigs.length - 1)] : e.bt.sig;   // the endless bosses open every phase with the move that is theirs
  if (e.bt.hold) { e.open = 1; e.openT = 0; }
  if (own) { e.cds[own] = 0; e.next = own; e.atkCd = Math.min(e.atkCd, 0.3); return; }
  const kit = e.bt.kit, sp = Object.keys(kit).filter(m => kit[m][3] && kit[m][0] <= ph && kit[m][1] < 100), nu = sp.filter(m => ph && kit[m][0] === ph);
  const m = pick(nu.length ? nu : sp.filter(m => m !== e.move)); if (m) { e.cds[m] = 0; e.next = m; } e.atkCd = Math.min(e.atkCd, 0.3);
}
// the least HP a blow can leave: one phase at a time, however hard it hits. A share under the line as well as the 1: past 2^53 HP
// (wave 115) taking 1 away changes nothing, the next phase never came and the boss could not be killed
const bossFloor = e => { if (e.open > 0 || e.bt && e.bt.stand && e.phase >= KNIGHT.ph.length && (!e.stood || e.standT != null)) return holdFloor(e); const k = ((e.bt && e.bt.ph) || KNIGHT.ph)[e.phase || 0]; return k ? e.maxHp * k * (1 - 1e-9) - 1 : -Infinity; };
function bossTick(e, dt, nx, ny) {
  // each step down in HP starts with a short roar: no damage taken, the player is pushed back, the floor is cleared
  const bt = e.bt || (e.bt = BOSS_TIERS[0]), ph = (bt.ph || KNIGHT.ph).filter(k => e.hp < e.maxHp * k).length;
  if (!e.steps) { e.steps = []; e.cds = {}; for (const m in bt.kit) e.cds[m] = bt.kit[m][3] ? rand(1, 3.5) : 0; bossOpen(e, 0); }
  if (ph > (e.phase || 0)) { bossStop(e); bossRoar(e, ph); bossOpen(e, ph); }
  if (e.roar > 0) { e.roar -= dt; return; }
  if (elderTick(e, dt)) return;
  const fast = 1 + Math.min(3, e.phase || 0) * 0.12 + e.bt.fast;
  for (const m in e.cds) e.cds[m] -= dt;
  if (e.busy > 0) {
    e.busy -= dt; e.moveT += dt; e.atk = Math.max(0, e.atk - dt);
    for (const s of e.steps) if (!s.ok && e.moveT >= s.t) { s.ok = true; s.f(); }
    if (e.busy <= 0) { const k = bt.kit[e.move]; if (bt.wind && k && k[3] && ++e.spN % bt.wind === 0) dollWind(e); e.steps = []; e.pose = null; e.atk = 0; e.atkCd = rand(...bt.gap) / fast; }
    return;
  }
  const v = e.speed * fast * (e.slowT > 0 ? 0.5 : 1) * (e.open === 1 ? 2 : 1); e.x += nx * v * dt; e.y += ny * v * 0.8 * dt;
  if (e.atkCd > 0) return;
  // a special that is ready goes first (not the one just used, if there is another), else the plain attack
  const d = gDist(e.x, e.y, P.x, P.y), can = Object.keys(bt.kit).filter(m => { const k = bt.kit[m]; return bossPh(e) >= k[0] && d >= k[1] && d <= k[2] && e.cds[m] <= 0 && (!WHEN[m] || WHEN[m](e)); });
  if (e.open === 1 && !can.includes(e.next)) return;   // walks up until the move he opens with is in reach
  const sp = can.filter(m => bt.kit[m][3]), fresh = sp.filter(m => m !== e.move), m = sp.includes(e.next) ? e.next : pick(fresh.length ? fresh : sp.length ? sp : can);
  if (m) { e.next = ''; bossMove(e, m, fast); }
}
function bossMove(e, m, fast = 1) {
  const k = e.bt.kit[m]; e.move = m; if (e.open === 1) e.open = 2; e.la = null; e.sw = (e.sw || 0) + 1; e.steps = []; e.moveT = 0; e.pose = null;
  e.busy = MOVES[m](e, bossPh(e)); e.cds[m] = k && k[3] ? rand(k[3], k[4]) / fast + e.busy : 0;
}
