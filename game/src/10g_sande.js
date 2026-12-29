"use strict";
// ================================================================ david's run and the player's skills (user, 2026-12-29)
// The run used to be a thing of its own: skills hang on swings, dashes and kills, and none of those happen while he runs, so a
// ring or a dash slash was worth nothing with this weapon and no card felt like it belonged. Now each half feeds the other:
//   run -> skills: every enemy he passes sets off one of the skills the player owns, in turn. Any build fits, nothing has to be hunted for
//   skills -> run: skill hits fill the overload; full, the next swing of any kind starts a longer run that sets off two at every cut
// need = skill hits to fill it (a tick of bleeding, poison or a pool counts for dot), min = cuts at least, so that a lone boss is
// crossed again and again, more = cuts a dash adds, skills = set off per cut. rate = most hits counted in a second (burst = at once):
// builds land from 2 to 140 hits a second, and without it the busiest ran overloaded nine times out of ten and the quietest never
const OVER = { need: 50, dot: 0.1, rate: 12, burst: 6, min: [5, 9], more: 5, skills: [1, 2] };
let wOverB = 0;   // hits that may still be counted
let wCast = 0;    // whose turn it is; kept between runs, or a short one would only ever reach the first few
const isSande = () => !!WPN.def.trait && WPN.def.trait.k === 'sande';

function sandeStart(t, h, over) {
  wRun = { t, h, over, n: over ? t.over : t.n, min: OVER.min[+over], i: 0, seen: new Set(), seg: null, wait: over ? 0.03 : 0.07, end: 0, last: null, dash: P.sk.dash && P.sk.dash.evo ? 2 : 1 };
  wSum = { n: 0, d0: run.dealt || 0, open: 0, num: null };
  if (over) { wOver = 0; SFX.charge(); }
}
// dash during the run: no way out is needed, he takes no damage. The charge is spent on more cuts instead,
// once a run (twice with 제비 베기)
function sandeMore() {
  const p = P, r = wRun; if (r.dash-- <= 0) return;
  startDash(0, 0); p.state = 'sande';
  r.n += OVER.more; r.min += 2;
  if (!SIM) neonWord(`${OVER.more}마리 더`, 60, NEON[0], 24);
}
// a word near the hero in its own colour, kept on the screen when he stands at the edge of the field
const seenX = (x, pad = 170) => clamp(x, cam.x - W / 2 / cam.zoom + pad, cam.x + W / 2 / cam.zoom - pad), seenY = y => Math.max(y, cam.y - H / 2 / cam.zoom + 120);
const neonWord = (txt, dy, col, size) => nums.push({ x: seenX(P.x), y: seenY(P.y + dy), txt, life: 0.8, max: 0.8, vy: -40, col, c: true, size, ev: true });
function overFeed(h) {
  if (!isSande() || wRun && wRun.over || wOver >= OVER.need) return;
  const v = Math.min(wOverB, h.dot ? OVER.dot : 1); wOverB -= v; wOver += v;
  if (wOver < OVER.need) return;
  wOver = OVER.need;
  if (SIM) return;
  neonWord('과부하', -190, NEON[1], 40); SFX.bolt();
  NEON.forEach((c, i) => fxRing(P.x, P.y, 90 + i * 35, c, { w: 6, delay: i * 0.04 }));
}
// what each skill does where the blade passes. e = the one just cut, at = that spot and the way he runs, s = the leg of the run.
// 큰 놈 전문 has nothing to set off: it already multiplies every cut
const CASTS = {
  wave(sk, e, at) { fireWave(sk, at); },
  scythe(sk, e, at) {
    const R = 95 * areaMul(), h = { dmg: SKL.scythe.dmg[sk.lv - 1], kb: 160, radius: 1, stop: 0, gauge: 0.2, skill: true, src: 'scythe' };
    for (let k = 0; k < (sk.evo ? 3 : 2); k++) later(k * 0.12, () => {
      spawnFx('fx_slashH', at.x, at.y - 40, k & 1 ? 1 : -1, 0.18, R / 80, { rt: true, rot: rand(-0.5, 0.5) });
      castArea(at, R, h);
    });
  },
  bolt(sk, e) { strikeBolt(e, sk); },
  // takes the blade's share of what they had to begin with, so whoever was near it goes over the edge
  exec(sk, e, at) {
    const pct = SKL.exec.pct[sk.lv - 1], R = 90 * areaMul();
    for (const o of enemies) {
      if (o.dead || o.boss || o.gold || o.spawnT > 0.2 || Math.hypot(o.x - at.x, (o.y - at.y) * 1.4) > R + o.r) continue;
      const v = Math.min(o.hp - 1, o.maxHp * pct * 0.4); if (v > 0) { o.hp -= v; dmgTally({ src: 'exec' }, P, v); }
      damageEnemy(o, { dmg: 10, kb: 60, radius: 1, stop: 0, gauge: 0.2, skill: true, src: 'exec' }, { x: at.x, y: at.y, ax: 0, ay: 0 });
    }
  },
  boom(sk, e, at) { if (booms.length < 30) booms.push({ x: at.x, y: at.y, t: 0.05, gen: 1, r: 110, dmg: SKL.boom.dmg[sk.lv - 1] }); },
  // not a copy of the swing, which is next to nothing with this weapon: the double comes after him and cuts the same spot
  clone(sk, e, at) {
    const [anim, fi] = atkFrame(P, COMBO[2].frames[Math.max(...Object.keys(COMBO[2].hits))]), mul = sk.evo ? 1 : SKL.clone.mul[sk.lv - 1];
    for (let k = 0; k < (sk.evo ? 2 : 1); k++) later(0.1 + k * 0.1, () => {
      const d = k ? -1 : 1, x = at.x - at.ax * 60 * d, y = at.y - at.ay * 45 * d;
      ghosts.push({ anim, fi, x, y, face: Math.sign(at.ax * d) || 1, life: 0.35, max: 0.35 }); SFX.swing(1.3);
      castArea(at, 100 * areaMul(), { dmg: 50 * mul, kb: 200, radius: 1, stop: 0, gauge: 0.3, skill: true, src: 'clone' });
    });
  },
  dash(sk, e, at, s) {
    const W = 70 * areaMul(), dx = s.x1 - s.x0, dy = (s.y1 - s.y0) * 1.4, l = Math.hypot(dx, dy) || 1, h = { dmg: SKL.dash.dmg[sk.lv - 1] * 0.75, kb: 300, radius: 1, stop: 0, gauge: 0.5, skill: true, src: 'dash' };
    for (const o of enemies) {
      if (o.dead) continue;
      const ox = o.x - s.x0, oy = (o.y - s.y0) * 1.4, k = clamp((ox * dx + oy * dy) / l / l, 0, 1);
      if (Math.hypot(ox - dx * k, oy - dy * k) > W + o.r) continue;
      damageEnemy(o, h); spawnFx('fx_slashH', o.x, o.y - 40, P.face, 0.16, 0.6, { rt: true, rot: rand(-0.4, 0.4) });
    }
  },
  pool(sk, e, at) { if (pools.length < 24) pools.push({ x: at.x, y: at.y, r: SKL.pool.r[sk.lv - 1] * (sk.evo ? 2 : 1) * areaMul(), t: 3, max: 3, tick: 0, dmg: SKL.pool.dmg[sk.lv - 1] }); },
  ring(sk, e, at) { strikeRing(sk.evo ? 150 : 110, SKL.ring.dmg[sk.lv - 1] * 0.6, at); },
  wound(sk, e) { for (const o of wpnNear(4, e, 150 * areaMul())) addWound(o, 2); burstPix(['gore'], 4, e.x, hitY(e), { g: 900 }); },
  spat(sk, e) { spatter(e, 0, {}); },
  brand(sk, e) { burstBrand(e, sk, {}); },
  // the piles: a hit on everyone close by, each of them a blow that counts, and more of what the skill lays down
  venom(sk, e, at) { for (const o of wpnNear(6, e, 150 * areaMul())) addVenom(o, venomAdd(sk) * 3); castArea(at, 90 * areaMul(), pileCast('venom', 30)); burstPix(['slime', 'bub'], 4, e.x, hitY(e), { g: 700 }); },
  kin(sk, e, at) { castArea(at, 130 * areaMul(), pileCast('kin', 40)); fxRing(at.x, at.y, 130 * areaMul(), '#ff5a3a', { w: 5 }); },
  grudge(sk, e, at) { for (const o of wpnNear(4, e, 120 * areaMul())) { o.grd = (o.grd || 0) + 5; o.grdT = SKL.grudge.t; } castArea(at, 80 * areaMul(), pileCast('grudge', 45)); },
  ledger(sk, e, at) { run.led = (run.led || 0) + 6; castArea(at, 90 * areaMul(), pileCast('ledger', 40)); },
};
const pileCast = (src, dmg) => ({ dmg, kb: 120, radius: 1, stop: 0, gauge: 0.3, skill: true, src });
function castArea(at, R, h) {
  for (const o of enemies) if (!o.dead && Math.hypot(o.x - at.x, (o.y - at.y) * 1.4) < R + o.r) damageEnemy(o, h, { x: at.x, y: at.y, ax: 0, ay: 0 });
}
function sandeCast(r, s) {
  const e = s.e, l = Math.hypot(s.x1 - s.x0, s.y1 - s.y0) || 1, own = Object.keys(P.sk).filter(k => CASTS[k]);
  const at = { x: e.x, y: e.y, ax: (s.x1 - s.x0) / l, ay: (s.y1 - s.y0) / l };
  for (let k = 0; k < Math.min(own.length, OVER.skills[+r.over]); k++) { const id = own[wCast++ % own.length]; CASTS[id](P.sk[id], e, at, s); }
  sumSay(r.i);
}
// '14연참' climbs over his head with a note a step higher each time; when the cuts open, the damage of the whole run counts up beside it
const MAN = [[1e36, '간'], [1e32, '구'], [1e28, '양'], [1e24, '자'], [1e20, '해'], [1e16, '경'], [1e12, '조'], [1e8, '억']];
function manTxt(v) {
  const u = MAN.find(m => v >= m[0]); if (u) return (v / u[0]).toFixed(1) + u[1];
  return v >= 1e4 ? `${Math.round(v / 1e4).toLocaleString()}만` : Math.round(v).toLocaleString();
}
function sumSay(n) {
  const w = wSum; if (!w || SIM) return;
  w.n = n; SFX.chain(n);
  if (!w.num) nums.push(w.num = { x: seenX(P.x), y: seenY(P.y - 150), life: 0.9, max: 0.9, vy: 0, txt: '', size: 30, c: true, ev: true });
  sumTxt();
}
function sumTxt() {
  const w = wSum, q = w.num, d = (run.dealt || 0) - w.d0; if (!q) return;
  q.txt = w.open > 0 && d > 0 ? `${w.n}연참 ${manTxt(d)}` : `${w.n}연참`;
  q.size = 28 + Math.min(26, w.n * 1.4); q.col = NEON[w.n % 3]; q.life = q.max;
}
function overTick(dt) {
  if (!isSande()) return;
  wOverB = Math.min(OVER.burst, wOverB + OVER.rate * dt);
  const w = wSum, q = w && w.num; if (!w) return;
  if (q) { const f = Math.min(1, dt * 14); q.x = lerp(q.x, seenX(P.x), f); q.y = lerp(q.y, seenY(P.y - 150), f); if (q.life <= 0) { wSum = null; return; } }
  if (wRun || w.open <= 0) return;
  sumTxt();                                    // the damage counts up while the cuts open, then stands for a moment and goes
  w.open -= dt;
}
// the overload: a short neon bar under his feet, only once it has begun to fill
function drawCharge() {
  if (!isSande() || wOver <= 0 || P.state === 'dead') return;
  const u = ATLAS_PX, n = 15, k = Math.floor(wOver / OVER.need * n), full = wOver >= OVER.need, x = Math.round(P.x / u) * u - n * u * 1.5, y = Math.round((P.y + 16) / u) * u;
  ctx.fillStyle = PAL.ink; ctx.fillRect(x - u, y - u, n * 3 * u + u, 4 * u);
  for (let i = 0; i < n; i++) { ctx.fillStyle = i >= k ? '#16303a' : full ? NEON[(i + (time * 18 | 0)) % 3] : NEON[1]; ctx.fillRect(x + i * 3 * u, y, 2 * u, 2 * u); }
}
