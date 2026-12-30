"use strict";
// ================================================================ effects
// fx: sprite animation. att = follow the player (slashes), rt = runs during hit-stop
function spawnFx(n, x, y, face, d, s, o = {}) {
  fxs.push({ n, x, y, face, d, s, t: 0, rot: o.rot || 0, add: o.add !== false, att: o.att || null, rt: !!o.rt, alpha: o.alpha == null ? 1 : o.alpha });
}
// the big light sprites cost the most to draw, and past a few they only add up to white: is there room for one more?
const fxRoom = (n, max) => { let k = 0; for (const f of fxs) if (f.n === n && ++k >= max) return false; return true; };
function updateFx(dt, gdt) {
  // the game runs fx with no game time while the level-up cards or the boss chest are open:
  // remember it, so the player gets a moment of safety when play resumes (updatePlayer)
  if (state === 'levelup' || state === 'chest' || state === 'area') P.menuBack = true;
  for (const f of fxs) {
    f.t += f.rt ? dt : gdt;
    if (f.att) { [f.x, f.y] = aimPos(f.att[0], f.att[1]); f.face = P.face; }
  }
  fxs = fxs.filter(f => f.t < f.d);
}
// while a boss has a warning or blades on the floor, the player's own lights step back so that both the warning and the hero
// can be made out (blind test on a tablet, 2026-12-29: wave 25 was white slashes and thick rings over the coffins). Set in render()
let fxLow = 1;
const FX_LOW = 0.45, fxVal = () => optVal('fx') * fxLow;
function drawFx(f, additive) {
  if (f.add !== additive) return;
  const i = Math.min(NF(f.n) - 1, (f.t / f.d * NF(f.n)) | 0);
  // no fade-out: the frames themselves thin out (a per-frame alpha ramp blended the art into hundreds of tints)
  drawA(atlasImg, f.n, i, f.x, f.y, f.face, { s: f.s, rot: f.rot, alpha: f.alpha * (additive ? fxVal() : optVal('fx')) });
}

// ================================================================ attacks
// frames: [anim, index, seconds]; hits keyed by frame position; lunge starts at frame `lungeAt`
const COMBO = [
  { frames: [['atk1', 0, .035], ['atk1', 1, .045], ['atk1', 2, .08], ['atk1', 3, .06], ['atk1', 4, .035], ['atk1', 5, .03]],
    lunge: 220, lungeT: 0.1, swing: 1.0,
    hits: { 2: { dmg: 10, near: -15, far: 165, depth: 58, kb: 300, stop: 0.05, shake: 4, gauge: 2.5,
      fx: ['fx_slashH', 40, -52, 0.95, 0.2] } } },
  { frames: [['atk2', 0, .035], ['atk2', 1, .05], ['atk2', 2, .08], ['atk2', 3, .05], ['atk2', 4, .035], ['atk2', 5, .03]],
    lunge: 170, lungeT: 0.1, swing: 1.2,
    hits: { 2: { dmg: 12, near: -25, far: 155, depth: 62, kb: 340, lift: 320, stop: 0.06, shake: 5, gauge: 2.5,
      fx: ['fx_slashU', 8, -58, 0.95, 0.22] } } },
  { frames: [['atk3', 0, .05], ['atk3', 1, .07], ['atk3', 2, .06], ['atk3', 3, .14], ['atk3', 4, .06], ['atk3', 5, .06]],
    lunge: 270, lungeT: 0.12, swing: 0.8,
    hits: {
      2: { dmg: 9, near: -25, far: 155, depth: 62, kb: 220, stop: 0.04, shake: 3, gauge: 2,
        fx: ['fx_slashH', 30, -44, 0.8, 0.16] },
      3: { dmg: 24, near: -35, far: 190, depth: 75, kb: 760, lift: 460, stop: 0.12, shake: 13, heavy: true, fin: true, gauge: 3,
        fx: ['fx_slashX', 22, -64, 1.2, 0.3] } } },
];
const SPECIAL = {
  frames: [['charge', 0, .05], ['charge', 1, .05], ['charge', 2, .05], ['charge', 3, .1],
    ['spc', 1, .06], ['spc', 2, .09], ['spc', 3, .08], ['spc', 4, .34], ['spc', 5, .16]],
  lunge: 560, lungeT: 0.2, lungeAt: 4, swing: 0.6,
  hits: {
    5: { dmg: 30, radius: 210, kb: 500, lift: 300, stop: 0.06, shake: 8, gauge: 0, fx: ['fx_slashU', 10, -70, 1.5, 0.22] },
    6: { dmg: 40, radius: 260, kb: 600, lift: 380, stop: 0.07, shake: 10, gauge: 0, fx: ['fx_slashX', 10, -70, 1.6, 0.26] },
    7: { dmg: 50, radius: 320, kb: 1000, lift: 560, stop: 0.18, shake: 22, heavy: true, gauge: 0, slam: true },
  },
};

// ultimate pacing: gauge from hits is small, and after each use it stays locked for SPC_CD seconds
const SPC_CD = 18, GAUGE_HIT = 0.25, GAUGE_KILL = 1.2;
function addGauge(v) {
  const p = P;
  if (state !== 'play' || p.state === 'special' || p.spcCd > 0) return;
  p.gauge = Math.min(100, p.gauge + v * (1 + p.st.rage) * (dz('gauge') || 1));
}
// attack speed bonus actually applied (cards + shop), capped so combos never become a blur
// weapon swing speed multiplies on top of the attack-speed stat (capped at +60%)
const aspdEff = p => (1 + Math.min(0.6, p.st.aspd)) * WPN.spd * heroSpd() * relSpd() - 1;
function nearestEnemy(maxD) {
  let best = null, bd = maxD * maxD;
  for (const e of enemies) {
    if (e.dead) continue;
    const d = (e.x - P.x) ** 2 + ((e.y - P.y) * 1.6) ** 2;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
function beginMove(p, def) {
  p.def = def; p.fi = 0; p.ft = 0; p.buf = 0; p.hitDone = false; p.sinceHit = 0;
  p.lungeT = def.lungeAt ? 0 : def.lungeT; p.lungeV = p.shoots ? def.lungeAt ? -300 : -36 : def.lunge;   // a crossbow kicks back
}
// attack direction: held input wins, otherwise auto-aim at the nearest enemy, otherwise straight ahead
function aimAt(p, ix, iy, range) {
  let dx, dy;
  if (p.shoots) { const n = nearestEnemy(boltReach()); if (n) { ix = n.x - p.x; iy = (n.y - p.y) * 1.4; } }   // he runs one way and shoots the other
  if (ix || iy) { dx = ix; dy = iy; }
  else {
    const n = nearestEnemy(range);
    if (n) { dx = n.x - p.x; dy = (n.y - p.y) * 1.4; } else { dx = p.face; dy = 0; }
  }
  const l = Math.hypot(dx, dy) || 1;
  p.ax = dx / l; p.ay = dy / l;
  if (Math.abs(p.ax) > 0.15) p.face = Math.sign(p.ax);
  p.dir = moveDir(p.ax, p.ay);
}
// screen offset / rotation for slash fx that follow the attack direction
let aimOff = 0;   // the watchman's weapon ability goes off at whoever he shoots at (10d_weaponfx.js wpnOnSwing)
const aimPos = (fwd, up) => [P.x + P.ax * (fwd + aimOff), P.y + P.ay * (fwd + aimOff) * 0.72 + up];
const aimRot = () => Math.atan2(P.ay * 0.72, P.ax) - (P.face > 0 ? 0 : Math.PI);
function startAttack(step, ix, iy) {
  const p = P;
  aimAt(p, ix, iy, 300);
  p.state = 'attack'; p.step = step; heroBegin(step); relBegin(step);
  beginMove(p, COMBO[step]);
  SFX.swing(p.def.swing);
  enterFrame(p, 0);
}
function startSpecial(ix, iy) {
  const p = P;
  p.gauge = 0; p.state = 'special'; p.sbuf = 0; p.spK = 0; p.spcCd = SPC_CD;
  beginMove(p, SPECIAL);
  aimAt(p, ix, iy, 500);
  p.inv = Math.max(p.inv, 1.4);
  slowT = 0.3; slowScale = 0.4; cam.zoomKick = 0.08;
  SFX.charge();
  // the wind-up is the sparks drawn in toward the hero and its own red flicker; no extra light disc (the ultimate
  // used to turn on every effect at once: final AI-tell audit, item 14)
  for (let i = 0; i < 14; i++) {
    const a = rand(0, Math.PI * 2), d = rand(120, 220);
    parts.push({ t: 'spark', x: p.x + Math.cos(a) * d, y: p.y - 50 + Math.sin(a) * d * 0.6, vx: -Math.cos(a) * d * 3, vy: -Math.sin(a) * d * 1.8, life: 0.25, max: 0.25, c: '#ff3a64', w: 2 });
  }
  enterFrame(p, 0);
}
const DASH_CD = 1.1;
function startDash(ix, iy) {
  const p = P;
  let dx = ix, dy = iy;
  if (!dx && !dy) dx = p.face;
  const l = Math.hypot(dx, dy); dx /= l; dy /= l;
  if (dx) p.face = Math.sign(dx);
  p.dir = moveDir(dx, dy);
  const cd = DASH_CD * AR.dash * p.dashMul * (p.sk.dash && p.sk.dash.lv >= 5 ? 0.7 : 1);
  p.dashMax = cd;
  // flash (evolved dash slash): two charges, each with its own cooldown
  if (p.dashCd <= 0) p.dashCd = cd; else p.dashCd2 = cd;
  p.state = 'dash'; run.bossDash = true; p.dashT = 0.2; p.dashHit = new Set(); heroDash(); relDash(); p.dx = dx; p.dy = dy; p.inv = Math.max(p.inv, 0.24);
  SFX.dash();
  spawnFx('fx_dust', p.x - p.face * 10, p.y + 2, -p.face, 0.35, 0.6, { add: false, rt: true, alpha: 0.8 });
}
function enterFrame(p, fi) {
  const def = p.def;
  if (def.lungeAt === fi) p.lungeT = def.lungeT;
  if (p.state === 'special' && fi === 4) { SFX.special(); flashT = Math.max(flashT, 0.05); }
  const h = def.hits[fi];
  if (!h) return;
  p.sinceHit = 0; p.hitDone = true;
  if (h.fx && !p.shoots) {
    // a longer weapon draws a longer slash, centred further out
    const wr = p.state === 'attack' ? WPN.reach : 1, [fx, fy] = aimPos(h.fx[1] * wr, h.fx[2]);
    spawnFx(wn(h.fx[0]), fx, fy, p.face, h.fx[4], h.fx[3] * areaMul() * wr, { att: [h.fx[1] * wr, h.fx[2]], rot: aimRot() });
  }
  if (h.radius) {
    if (p.state !== 'special') parts.push({ t: 'glow', x: p.x, y: p.y - 40, r: h.radius * 0.8, life: 0.18, max: 0.18, c: '255,60,90', a: 0.6 });
    SFX.swing(0.6);
  } else if (fi > 0) SFX.swing(def.swing * 1.1);
  if (h.slam) {
    // the ultimate's last blow: a short flash and half-strength rings (at full strength the additive rings turned
    // the whole screen white and hid the enemies); the effect-strength option scales all of it further down
    // one ring and the dust: the second ring and the white burst only piled more on (audit item 14)
    flashT = Math.max(flashT, 0.05);
    spawnFx('fx_ring', p.x, p.y, 1, 0.45, h.radius * 2 / 150, { rt: true, alpha: 0.5 });
    spawnFx('fx_dust', p.x + 40, p.y, 1, 0.5, 1.1, { add: false, rt: true });
    spawnFx('fx_dust', p.x - 40, p.y, -1, 0.5, 1.1, { add: false, rt: true });
  }
  const landed = doHit(h);
  wpnOnSwing(h, landed); heroSwing(h); relSwing(h);
  // sword wave: the 3rd swing's heavy hit (evolved: every hit) throws a flying slash
  const wv = p.sk.wave;
  if (wv && p.state === 'attack' && (wv.evo || h.heavy)) fireWave(wv);
  // shadow clones repeat the hit a beat later from where it was thrown
  const cl = p.sk.clone;
  if (cl) {
    const n = cl.evo ? 3 : cl.lv >= 5 ? 2 : 1, mul = cl.evo ? 1 : SKL.clone.mul[cl.lv - 1];
    const f = atkFrame(p, def.frames[fi]);
    for (let k = 0; k < n; k++) cloneQ.push({ t: 0.3 + k * 0.12, h, o: { x: p.x - p.ax * 26 * (k + 1), y: p.y - p.ay * 18 * (k + 1), ax: p.ax, ay: p.ay }, mul, anim: f[0], fi: f[1], face: p.face });
  }
}
// the '공격 범위' card widens everything that hits: swings, the ultimate, every skill and every weapon ability (user, 2026-12-28)
const areaMul = () => 1 + P.st.area;
// o = where the swing comes from (the player, or a shadow clone's snapshot of the player)
function inHitbox(h, ex, ey, er, o = P) {
  const A = areaMul();
  if (h.radius) {
    const dx = ex - o.x, dy = (ey - o.y) * 1.5;
    return dx * dx + dy * dy < (h.radius * A + er) ** 2;
  }
  const dx = ex - o.x, dy = (ey - o.y) * 1.4;
  const rel = dx * o.ax + dy * o.ay, perp = Math.abs(dy * o.ax - dx * o.ay);
  return rel > h.near - er && rel < h.far * A * WPN.reach + er && perp < h.depth * 1.4 * A * (0.5 + WPN.reach * 0.5) + er * 0.5;
}
function doHit(h, o = P, mul = 1) {
  if (P.shoots && !h.skill) { if (o === P) boneStruck(h); return shootBolts(h, o, mul); }   // 10h_heroes.js
  let n = 0, first = null;
  for (const e of enemies) {
    if (e.dead || e.spawnT > 0.2 || !inHitbox(h, e.x, e.y, e.r, o)) continue;
    n++; first = first || e; damageEnemy(e, h, o, mul);
  }
  if (o !== P) return n;
  boneStruck(h);   // 10m_bones.js
  for (const pr of projs) {
    if (pr.dead || !inHitbox(h, pr.x, pr.y, 12)) continue;
    if (pr.back) continue;
    if (!shotBack(pr)) pr.dead = true;
    n++;
    spawnFx('fx_spark', pr.x, pr.y - pr.z, 1, 0.18, 0.4, { rt: true });
  }
  if (n > 0) {
    freeze = Math.max(freeze, h.stop * (n > 4 ? 1.25 : 1));
    addShake(h.shake + Math.min(n, 8) * 0.4);
    SFX.hit(h.heavy, first);
  }
  return n;
}
function burstSparks(x, y, dir, count, col) {
  for (let i = 0; i < count; i++) {
    const a = (dir > 0 ? 0 : Math.PI) + rand(-0.9, 0.9), sp = rand(300, 900);
    parts.push({ t: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80, life: rand(0.12, 0.3), max: 0.3, c: col || (Math.random() < 0.3 ? '#fef3c0' : '#df3e23'), w: rand(1.5, 3) });
  }
}
// result-screen damage table: run.dmg[key] adds up the damage that landed (overkill left out).
// key: a skill id ('_evo' once evolved), 'atk' basic swings, 'ult' the ultimate, 'clone' shadow copies, 'quake', 'dash'
function dmgTally(h, o, v) {
  if (!(v > 0) || !run.dmg) return;
  let k = h.src || h.shot || (h.skill ? 'etc' : o !== P ? 'clone' : P.state === 'special' ? 'ult' : 'atk');
  if (P.sk[k] && P.sk[k].evo) k += '_evo';
  run.dmg[k] = (run.dmg[k] || 0) + v;
}
function hitY(e) { return e.y - e.z - (e.fly ? 0 : e.hgt * 0.5); }
function damageEnemy(e, h, o = P, m0 = 1) {
  if (e.gold) return goldenHit(e, h, o);   // 10f_arcade.js
  // boss roaring between phases, the one who lies down for a moment (05d_nicks.js): blows glance off
  if (e.roar > 0 || e.lieT > 0) { if (Math.random() < 0.3) spawnFx('fx_spark', e.x + rand(-20, 20), hitY(e) + rand(-20, 20), 1, 0.13, 0.4, { rt: true }); return; }
  // weapon (10c_gacha.js): basic swings and the ultimate take its crit and knockback, skills do not. The swing takes the weapon's own
  // damage, the ultimate and the skills the grade's (sk): a weapon that lives off its trait had an ultimate as weak as the first scythe's
  const S = P.st, wp = !h.skill, ult = wp && !!h.radius, cc = 0.15 + S.crit + (wp ? WPN.crit : 0) + relCc(), cm = 1.8 + S.critDmg + (wp ? WPN.cdm : 0) + heroCdm();
  // crit 2 = overcrit: crit chance above 100% rolls a second, squared crit
  let crit = h.forceCrit || relCrit(e, h) || heroCrit(h) || !h.soft && Math.random() < cc ? 1 : 0;   // soft = bleeding: no crit, no push, no stagger
  if (crit && P.overcrit && cc > 1 && Math.random() < cc - 1) {
    crit = 2;
    if (cc > 2 && Math.random() < cc - 2) crit = 3;   // crit 3 = MEGA
  }
  const mul = grudgeMul(e) * (e.guard == null ? 1 : guardMul(e)) * (h.raw ? m0 : ledgerMul() * heroMul(e, h, crit, wp) * relMul(e, h) * m0 * WPN.own * (wp && !ult ? WPN.mul : h.src === 'wpn' ? 1 : WPN.sk) * (e.boss && !ult && (wp || h.src === 'wpn') ? WPN.boss : 1) * (h.src === 'wpn' ? traitUp() : 1) * (1 + S.dmg) * (1 + Math.min(AR.heat, Math.floor(combo / 10) * S.heat)) * cm ** crit
    * (1 + P.lowHpDmg * (1 - P.hp / P.maxHp)) * (P.state === 'special' && !h.skill ? 1 + P.spc : 1) * (h.fin ? (1 + P.third) * AR.fin : 1) * (e.boss || e.armor || e.elite ? (1 + P.bossDmg) * (1 + skVal('hunter')) : 1));
  const dmg = Math.max(1, Math.min(1e30, Math.round(h.dmg * mul * rand(0.9, 1.1))));
  dmgTally(h, o, Math.min(dmg, Math.max(0, e.hp)));
  e.hp -= dmg; DBG.acc += dmg; run.dealt = (run.dealt || 0) + dmg;
  if (!h.soft) { e.flash = 0.12; e.sq = 1; }
  if (e.boss) { e.hp = Math.max(e.hp, bossFloor(e)); if (e.standT != null) e.standT -= STAND.hit; }   // one phase at a time (05b_bosses.js); the last stand (05c_elders.js)
  // execute: low-HP non-boss enemies die on the spot
  if (e.hp > 0 && !e.boss && e.hp <= e.maxHp * ((P.sk.exec ? skVal('exec') : 0) + heroCull(e, h) + relCull(e, h))) {
    heroHead(e);
    dmgTally({ src: 'exec' }, o, e.hp); e.hp = 0; freeze = Math.max(freeze, 0.05);
    for (let i = 0; i < 10; i++) parts.push({ t: 'blood', x: e.x, y: e.y, z: e.hgt * 0.6, vx: rand(-260, 260), vy: rand(-80, 80), vz: rand(300, 650), r: rand(2.5, 5), life: 2, max: 2, c: e.blood });
    if (nums.filter(n => n.word === 'w_execute').length < 3) nums.push({ x: e.x, y: hitY(e) - 70, word: 'w_execute', wh: 18, ev: true, life: 0.6, max: 0.6, vy: -110 });
    score += e.score;
    if (P.sk.exec && P.sk.exec.evo) booms.push({ x: e.x, y: e.y, t: 0.04, gen: 9, r: 150, dmg: 28, src: 'exec' });
  }
  if (S.steal > 0 && P.stealCd <= 0 && Math.random() < S.steal && canHeal()) {
    healP(1); P.stealCd = 0.1;
    // life steal ticks add up into one '+N' instead of a stream of '+1'
    const hn = nums.find(n => n.steal && n.life > 0.25);
    if (hn) { hn.hv++; hn.v = '+' + hn.hv; hn.life = hn.max; }
    else nums.push({ x: P.x + rand(-20, 20), y: P.y - 120, v: '+1', hv: 1, steal: true, heal: true, life: 0.7, max: 0.7, vy: -90 });
  }
  const dir = h.radius || Math.abs(o.ax) < 0.3 ? (Math.sign(e.x - o.x) || P.face) : Math.sign(o.ax);
  const kb = h.kb * (1 + S.kb) * (wp ? WPN.kb : 1) / e.mass;
  if (wp) wpnOnHit(e, h);
  onHitSkills(e, h, dmg);
  if ((h.skill || o !== P && (!h.shot || h.shot === 'clone')) && h.src !== 'wpn' && h.src !== 'relic' && h.src !== 'mob') overFeed(h);   // david's weapon charges on skill hits, a clone's too (10g_sande.js)
  heroHit(e, h, crit, wp); relOnHit(e, h, crit);
  if (h.stun && !e.boss) e.stun = Math.max(e.stun, h.stun);
  if (h.soft) { if (e.hp <= 0) killEnemy(e, dir, h, o, crit); else pushDmgNum(e, dmg, 0, hitY(e) - 30, !h.col && dmg < Math.max(1e5, e.maxHp * 0.04), h.col); return; }
  if (h.radius) { e.kx = dir * kb; e.ky = clamp((e.y - o.y) * 3, -200, 200) / Math.sqrt(e.mass) + rand(-60, 60); }
  else { e.kx = o.ax * kb; e.ky = o.ay * kb * 0.8 + rand(-40, 40); }
  if (h.lift && !e.fly && !e.armor) e.vz = Math.max(e.vz, h.lift / Math.sqrt(e.mass));
  const big = h.heavy || h.radius && !h.skill;
  // armoured: heavy blows stagger and cancel the wind-up. The boss has its own rule (05b_bosses.js bossHolds), light hits do not slow it
  if (e.boss) { if (big) bossStagger(e); }
  else if (e.nick) nickStagger(e, big);   // 05d_nicks.js
  else if (e.armor) {
    if (!(rageT() > 0)) { e.stun = Math.max(e.stun, big ? 0.3 : 0.04); if (big) { e.atk = 0; e.rec = 0; e.dash = 0; } }
  }
  else if (!rageT() && (big || !(e.poise > time))) {
    const st = (h.skill ? 0.15 : 0.4) * (e.elite ? 0.5 : 1) * (e.type === 'ghoul' && knack('ghoul') ? KN.stun : 1) * rand(0.85, 1.15);   // varied, so a crowd does not recover in lockstep
    e.stun = Math.max(e.stun, st); e.atk = 0; e.rec = 0; e.dash = 0;
    e.poise = time + st + BAL.poise;
  }
  const hy = hitY(e), lite = h.skill && !crit;
  // hit sparks stay small and short so a crowd being hit does not turn into a white cloud; right around the hero the
  // cap is lower, so the hero stays readable in a pile-up (AI-tell audit, item 27)
  const busy = fxs.length > 40 || fxs.length > 20 && Math.abs(e.x - P.x) < 100 && Math.abs(e.y - P.y) < 80;
  if (!(lite && busy)) spawnFx('fx_spark', e.x + rand(-8, 8), hy + rand(-10, 10), dir, 0.13, crit ? 0.5 : 0.34, { rt: true, rot: rand(-0.6, 0.6), alpha: 0.8 });
  if (!lite && !busy) spawnFx('fx_blood', e.x + dir * 18, hy, dir, 0.26, crit ? 0.52 : 0.38, { add: false, rt: true, rot: rand(-0.3, 0.3), alpha: 0.75 });
  // drops and sparks thin out as the screen fills: a hundred enemies hit at once were a field of single red and pink dots
  // with no bodies left in it (closeup judges, 2026-12-30)
  const wet = parts.length > 220 ? 0 : parts.length > 90 ? 1 : crit ? 4 : lite ? 1 : 3;
  burstSparks(e.x, hy, dir, Math.min(wet, 2));
  for (let i = 0; i < wet; i++) {
    parts.push({ t: 'blood', x: e.x, y: e.y, z: e.z + (e.fly ? 0 : e.hgt * 0.5), vx: dir * rand(80, 380) + rand(-60, 60), vy: rand(-80, 80), vz: rand(100, 400), r: rand(3, 5), life: 2, max: 2, c: e.blood });
  }
  pushDmgNum(e, dmg, crit, hy - 30, lite);
  if (crit === 3) nums.push({ x: e.x, y: hy - 80, word: 'w_mega', wh: 22, ev: true, life: 0.7, max: 0.7, vy: -120 });
  if (dmg >= 1000 && !h.raw) addShake(Math.min(14, 4 + dmg / 500));
  combo++; comboT = comboMax(); comboPop = 1; bestCombo = Math.max(bestCombo, combo); stoneCombo(); relCombo();
  addGauge((h.gauge || 0) * GAUGE_HIT * ((e.elite || e.boss) && P.sk.hunter && P.sk.hunter.evo ? SKL.hunter.gauge : 1));
  if (e.hp <= 0 && !e.dead) killEnemy(e, dir, h, o, crit);
}
// damage numbers: hits on the same enemy within a short window add up into one number (no '2626' stacks),
// crits are told apart by colour and size only, and the count on screen is capped
const NUM_CAP = 14, NUM_MERGE = 0.45;
function pushDmgNum(e, dmg, crit, y, minor, dcol) {
  let cnt = 0, oldest = -1;
  for (let i = 0; i < nums.length; i++) {
    const n = nums[i];
    if (!n.e) continue;
    if (n.e === e && n.dcol === dcol && time - n.t0 < NUM_MERGE) {
      n.v += dmg; n.crit = Math.max(n.crit, crit); n.life = n.max; n.popT = time;
      if (!e.dead) n.x = lerp(n.x, e.x, 0.3);
      return;
    }
    cnt++;
    if (oldest < 0 && !n.crit) oldest = i;
  }
  if (cnt >= NUM_CAP) {
    if (minor && !crit) return;                       // small skill ticks are dropped when the screen is busy
    nums.splice(oldest >= 0 ? oldest : nums.findIndex(n => n.e), 1);
  } else if (minor && !crit && cnt >= NUM_CAP / 2) return;
  // nudge the new number up until it does not sit on another one
  let nx = e.x + rand(-16, 16), ny = y + rand(-6, 6);
  for (let k = 0; k < 4 && nums.some(n => n.e && Math.abs(n.x - nx) < 36 && Math.abs(n.y - ny) < 22); k++) { ny -= 22; nx += rand(-8, 8); }
  nums.push({ e, x: nx, y: ny, v: dmg, dcol, crit, t0: time, popT: time, life: 0.5, max: 0.5, vy: -150 });
}
const DOTS = new Set(['venom', 'wound', 'pool', 'burn']);
function killEnemy(e, dir, h, o = P, crit = 0) {
  if (nickRises(e)) return;
  const over = Math.max(0, -e.hp);   // what went through him
  e.dead = true; e.deathT = 0; e.baseZ = 0;
  const kd = (380 + h.kb * 0.4) / Math.sqrt(e.mass);
  if (h.radius) { e.kx = dir * kd; e.ky *= 0.5; } else { e.kx = o.ax * kd; e.ky = o.ay * kd * 0.8; }
  const mine = h.src !== 'ally'; if (mine) { heroKill(e, h, crit); relOnKill(e, h, over); onKillSkills(e, h); }   // ally: the helper's and the altar's (05e_shifts.js)
  if (!e.fly) e.vz = rand(180, 280) / Math.sqrt(e.mass);
  kills++; if (mine) wpnOnKill(e); if (P.state === 'special') P.spK = (P.spK || 0) + 1;
  if (e.elite) run.elites = (run.elites || 0) + 1;
  stoneKill(e);
  score += Math.round(e.score * (1 + Math.floor(combo / 10) * 0.2));
  addGauge(GAUGE_KILL * (e.type === 'bat' && knack('bat') ? KN.gauge : 1));
  dropGems(e);
  SFX.kill(e);
  const hy = hitY(e);
  parts.push({ t: 'glow', x: e.x, y: hy, r: 38 * Math.sqrt(e.mass), life: 0.12, max: 0.12, c: '255,60,90' });
  for (let i = 0; i < (parts.length > 220 ? 1 : 4) * Math.sqrt(e.mass); i++) {
    const a = rand(0, Math.PI * 2), sp = rand(80, 340);
    parts.push({ t: 'chunk', x: e.x, y: e.y, z: Math.max(4, e.z + e.hgt * 0.4), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.5, vz: rand(150, 450), r: rand(2, 5), life: rand(0.6, 1.1), max: 1.1, c: pick(e.gib) });
  }
  if (e.type === 'brute') run.brutes++;
  if (mine && !run.test) {   // what the unlocks and the style goals count (03_state.js CHARS, 10b_achieve.js)
    const T = SAVE.totals;
    if (crit) T.critKill = (T.critKill | 0) + 1;
    if (DOTS.has(h.src)) T.dotKill = (T.dotKill | 0) + 1;
    if (e.type === 'ghoulC' && e.wkind === 'charge' && e.dash > 0) T.bull = (T.bull | 0) + 1;
    if (e.type === 'batX' && e.wkind === 'blow' && e.atk > 0) T.pop = (T.pop | 0) + 1;
  }
  if (e.nick) nickFell(e);
  ledgerKill(e);   // 10l_ledger.js
  mixFell(e);   // 05e_shifts.js
  if (e.boss) {
    haz = []; boss = null; run.bossKills++; run.bossDown = { w: wave, name: bossName(e) }; bossFell(e);
    freeze = Math.max(freeze, 0.22);   // a beat of stillness before the slow motion
    if (!run.bossHit) SAVE.totals.cleanBoss++;
    if (!run.test) {
      const T = SAVE.totals, add = (k, ok) => { if (ok) T[k] = (T[k] | 0) + 1; };
      add('lowBoss', P.hp <= P.maxHp * 0.3); add('noDash', !run.bossDash); add('fastBoss', runClock - (run.bossT0 || 0) <= 15);
    }
    if ((e.bt && e.bt.final || run.duty && wave === run.duty.end) && !run.win) winRun(e);
    slowT = 1.6; slowScale = 0.15; flashT = 0.3; addShake(26); cam.zoomKick = 0.18;
    SFX.boss(); SFX.special();
    for (let i = 0; i < 6; i++) setTimeout(() => spawnFx('fx_burst', e.x + rand(-80, 80), e.y - rand(20, 160), 1, 0.6, rand(1, 1.6), { rt: true }), i * 120);
    score += 2000;
    orbs.push({ x: e.x, y: e.y, z: 20, vz: 300, life: 15, heal: 50 });
    // kept 80 units inside the walls: a boss killed in a corner left the chest where the player could not touch it,
    // and the next wave waits for the chest (seen in bot runs that stalled at wave 10)
    chests.push({ x: clamp(e.x + 40, 80, ARENA.w - 80), y: clamp(e.y + 10, 100, ARENA.h - 60), z: 40, vz: 420, t: 0 });
  }
  if (e.type === 'brute' && wave <= BRUTE_ORB.to) orbs.push({ x: e.x, y: e.y, z: 20, vz: 300, life: 15, heal: BRUTE_ORB.hp });
  else if (Math.random() < (e.type === 'brute' && knack('brute') ? KN.orb : e.type === 'brute' || e.elite ? 0.3 : AR.orb)) orbs.push({ x: e.x, y: e.y, z: 20, vz: 300, life: 12, heal: AR.orbH });
}
function finishDeath(e) {
  // death puffs: at most 3 at once (a crowd dying together made eight white clouds: final AI-tell audit, item 14)
  if (e.mass > 2 || fxs.filter(f => f.n === 'fx_burst').length < 3) spawnFx('fx_burst', e.x, e.y - e.hgt * 0.35 - e.z, 1, 0.4, 0.36 * Math.sqrt(e.mass), { rt: true, alpha: 0.7 });
  stampDecal(e.x, e.y, 0.6 * Math.sqrt(e.mass));
  if (e.type === 'brute') { addShake(6); }
}
function stampDecal(x, y, s) {
  const f = pick(ATLAS.decal);
  const [sx, sy, w, h, ax, ay] = f, k = texOf(f), n = Math.max(1, Math.round(s));
  // one decal pixel = one texel: whole-texel position, whole-number scale (02_sprites.js buildWorld)
  dctx.save();
  dctx.globalAlpha = 0.45;
  dctx.translate(Math.round(x / ATLAS_PX), Math.round(y / ATLAS_PX)); dctx.scale(n * (Math.random() < 0.5 ? 1 : -1), n);
  dctx.drawImage(atlasImg[pageOf(f)], sx, sy, Math.round(w / k), Math.round(h / k), -Math.round(ax / k), -Math.round(ay / k), Math.round(w / k), Math.round(h / k));
  dctx.restore();
}
function stampDrop(x, y, r, col) {
  // a filled ellipse made of whole decal texels (a canvas path ellipse leaves anti-aliased half-texel edges)
  dctx.fillStyle = col; dctx.globalAlpha = 0.3;
  const cx = Math.round(x / ATLAS_PX), cy = Math.round(y / ATLAS_PX), rx = r / ATLAS_PX, ry = Math.max(1, Math.round(r / ATLAS_PX / 2));
  for (let j = -ry; j < ry; j++) {
    const yy = (j + 0.5) / ry, hw = Math.round(rx * Math.sqrt(1 - yy * yy));
    if (hw > 0) dctx.fillRect(cx - hw, cy + j, hw * 2, 1);
  }
  dctx.globalAlpha = 1;
}
function addShake(a) { a *= optVal('shake'); cam.shake = Math.max(cam.shake, a); }
