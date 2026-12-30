"use strict";
// ================================================================ enemies
// BOSS_NAME (the wave-5 boss) is defined with the other names in 03_state.js
const MT = {
  ghoul:  { name: '구울', hp: 30, speed: [75, 110], r: 20, dmg: 8, mass: 1, score: 10, fly: 0, fps: 9, deathDur: 0.6, rec: [3, 4, 5], blood: '#5a0a18', gib: ['#7d8a74', '#3c4436', '#4b3a5e', '#7a0f22'] },
  bat:    { name: '박쥐', hp: 14, speed: [150, 190], r: 16, dmg: 5, mass: 0.7, score: 8, fly: 52, fps: 12, deathDur: 0.5, rec: [5], blood: '#4a0a20', gib: ['#4d2140', '#7d3a5e', '#2a1420'] },
  skull:  { name: '해골', hp: 26, speed: [55, 75], r: 18, dmg: 7, mass: 0.9, score: 15, fly: 46, fps: 8, deathDur: 0.5, rec: [3, 4, 5], blood: '#3a1a50', gib: ['#e9e2d0', '#a99f8c', '#20d6c7'] },
  // variants: the base sheet repainted (ghoulC_*, batX_*; 11_render.js skinAnim) and a move of their own.
  // ghoulC stops, shows a straight band and charges along it (wave 9 on); batX hovers over the player, shows a ring on
  // the floor and bursts (wave 13 on). Killed before it bursts, it gives its xp and score like any other kill
  ghoulC: { name: '돌진 구울', base: 'ghoul', hp: 34, speed: [60, 85], r: 20, dmg: 9, mass: 1.1, score: 14, fly: 0, fps: 9, deathDur: 0.6, rec: [3, 4, 5], blood: '#5a0a18', gib: ['#bb7547', '#71413b', '#3c4436', '#7a0f22'] },
  batX:   { name: '자폭 박쥐', base: 'bat', hp: 18, speed: [125, 155], r: 16, dmg: 12, mass: 0.7, score: 12, fly: 52, fps: 12, deathDur: 0.5, rec: [5], blood: '#122020', gib: ['#477d85', '#20d6c7', '#122020'] },
  brute:  { name: '거한', hp: 260, speed: [48, 58], r: 42, dmg: 18, mass: 4, score: 60, fly: 0, fps: 7, deathDur: 0.9, rec: [4, 4, 5], armor: true, blood: '#5a0a18', gib: ['#8e5252', '#5b3138', '#c7b08b', '#3b1725', '#73172d'] },
  knight: { name: BOSS_NAME, hp: 1500, speed: [72, 72], r: 46, dmg: 11, mass: 9, score: 500, fly: 0, fps: 7, deathDur: 1.4, rec: [3, 4, 5], armor: true, boss: true, blood: '#3a0612', gib: ['#2a1a26', '#5a1020', '#8a2030', '#151018'] },
};
// enemy HP multiplier: x hpEarly a wave to 15, x hpExp to the last boss, then the endless waves (END)
const hpCurve = w => w > FINAL_WAVE ? hpCurve(FINAL_WAVE) * END.jump * END.hp ** (w - FINAL_WAVE) : w <= 15 ? BAL.hpEarly ** (w - 1) : BAL.hpEarly ** 14 * BAL.hpExp ** (w - 15);
// tuning knobs found with the balance simulator (simCampaign)
// 2026-12-15: knight 22 -> 18 and dmgEarly 1.07 -> 1.085 together with MERCY, the brute cap and the wave-clear crystal pull:
// the wave-5 boss is less of a wall for early runs, later waves hit a little harder so the campaign curve stays put
// 2026-12-15 (3rd pass): dmgBase back to 1.4 with a steeper dmgEarly, so waves 1-5 hit softer and wave 12+ about the same
// 2026-12-28: hpEarly 1.18 -> 1.195 and dmgEarly 1.1 -> 1.115: the boss chest gives 1, 3 or 5 rewards again and everyone fights with
// summoned weapons; with the first scythe the bot is back at 8 / 12 / 14-15 waves
// 2026-12-29: hpEarly 1.222 -> 1.234, END.hp 1.283 -> 1.32, END.jump 1.95 -> 2.18 for the skills that pile up without end (07b_stacks.js):
// -> 1.24 for the ten heroes (10h_heroes.js), who all got stronger.
// Ordinary bot runs stay where they were (tools/balance/ladder.js), a complete set goes 20-30 waves past them (tools/balance/sets.js)
const BAL = { bossHp: 0.75, poise: 0.6, dmgBase: 1.4, dmgEarly: 1.115, dmgExp: 1.18, hpEarly: 1.24, hpExp: 1.32, windup: 0.85 };
const dmgCurve = w => w > FINAL_WAVE ? dmgCurve(FINAL_WAVE) * END.dmg ** (w - FINAL_WAVE) : BAL.dmgBase * (w <= 15 ? BAL.dmgEarly ** (w - 1) : BAL.dmgEarly ** 14 * BAL.dmgExp ** (w - 15));
// the endless waves (21+). hp, dmg: growth a wave, jump: one step up right after the win, n + nW a wave: enemies (boss: with a boss),
// rest: seconds between waves. After 'rage' seconds what is left of the wave stops flinching, moves 'spd' faster and hits harder by
// 'dmgS' more every second. Without it a weapon that holds a crowd still fought one wave for 5 minutes and a run took 50
// 2026-12-28: only wave 20 and later (and the short rest, QUICK) changed, so the first scythe's 8 / 12 / 14-15 waves stay
// 2026-12-29 (places, relics, habits, fusions): hp 1.32 -> 1.38, jump 2.18 -> 2.35
const END = { hp: 1.38, dmg: 1.05, jump: 2.35, n: 120, nW: 1, boss: 50, rest: 3, rage: 25, spd: 0.5, dmgS: 0.2 };
let waveT = 0;
const rageT = () => wave > FINAL_WAVE && wave % 5 && waveState === 'fight' ? Math.max(0, waveT - END.rage + AR.rage) : 0;   // never in a boss wave (user, 2026-12-28)

function spawnEnemy(type, x, y, elite = false) {
  const t = MT[type];
  // boss: base HP at wave 5, grows with the curve; the first meeting (wave 5) gets extra HP so its phases get seen
  const hpMul = (t.boss ? BAL.bossHp * hpCurve(wave) / hpCurve(5) * (wave <= 5 ? KNIGHT.hp5 : KNIGHT.hpLate) : hpCurve(wave)) * (1 + 0.1 * run.curse) * (t.boss ? AR.boss : AR.hp);
  const e = {
    type, x, y, z: t.fly, baseZ: t.fly, vz: 0, kx: 0, ky: 0, face: -1,
    hp: t.hp * hpMul, maxHp: t.hp * hpMul, r: t.r, dmg: Math.round(t.dmg * dmgCurve(wave)), mass: t.mass, score: t.score, fly: t.fly,
    armor: !!t.armor, boss: !!t.boss, fps: t.fps * rand(0.82, 1.18), deathDur: t.deathDur, recSeq: t.rec,
    speed: rand(...t.speed) * (1 + Math.min(wave, 12) * 0.02) * (EARLY[wave] ? EARLY[wave].spd : 1) * (t.boss ? 1 : AR.spd), blood: t.blood, gib: t.gib,
    hgt: ATLAS[(t.base || type) + '_walk'][0][5], flash: 0, sq: 0, stun: 0,
    atk: 0, atkDur: 1, wkind: '', rec: 0, recDur: 1, dash: 0, dvx: 0, dvy: 0, hitP: false,
    atkCd: rand(0.5, 1.5), dashCd: 3, fire: rand(1.5, 3), anim: rand(0, 6),
    wob: rand(0, 6.28), dead: false, spawnT: 0.35,
  };
  // elite: 5x HP, bigger, faster, hits harder, drops a big crystal
  if (elite) {
    e.elite = true; e.hp *= 5; e.maxHp *= 5; e.r *= 1.3; e.hgt *= 1.3; e.mass *= 2.2;
    e.speed *= 1.15; e.dmg = Math.round(e.dmg * 1.5); e.score *= 6;
  }
  enemies.push(e);
  return e;
}
const MERCY = { at: 0.4, inv: 1.35 };
function hurtPlayer(dmg, sx, by) {   // by: who landed it, for the cause of death (05f_words.js)
  const p = P;
  if (state !== 'play' || p.inv > 0 || p.state === 'dash' || p.state === 'sande' || p.state === 'special') return false;
  if (by) P.by = by;
  if (heroBlock(sx) || relBlock(sx)) return true;   // the knight's shield (10h_heroes.js), his habit (07c_relics.js)
  dmg *= (1 - p.st.armor / (p.st.armor + 50)) * p.hurtMul * WPN.hurt * AR.hurt * (1 + rageT() * END.dmgS);
  // burst guard: once 40% of max HP has gone within ~2s, the next hits wait a little longer,
  // so a pile-up drains HP over several seconds instead of 50 -> 9 -> 0 in a blink
  p.burst = (p.burst || 0) + dmg;
  if (boss && !boss.dead) run.bossHit = true;
  p.hp -= dmg; p.inv = p.burst > p.maxHp * MERCY.at ? MERCY.inv : EARLY[wave] ? EARLY[wave].inv : 0.8; hurtFlash = 0.4;
  addShake(9); freeze = Math.max(freeze, 0.07);
  p.kx = (Math.sign(p.x - sx) || 1) * 420;
  combo = 0; comboT = 0;
  SFX.hurt();
  nums.push({ x: p.x + rand(-8, 8), y: p.y - 125, v: Math.max(1, Math.round(dmg)), hurt: true, life: 0.9, max: 0.9, vy: -110 });
  spawnFx('fx_blood', p.x, p.y - 55, Math.sign(p.x - sx) || 1, 0.3, 0.55, { add: false, rt: true });
  for (let i = 0; i < 8; i++) parts.push({ t: 'blood', x: p.x, y: p.y, z: 50, vx: rand(-200, 200), vy: rand(-60, 60), vz: rand(100, 350), r: rand(2, 4), life: 2, max: 2, c: '#8a0a1e' });
  if (p.sk.ring && p.hp > 0) {
    const n = p.sk.ring.lv >= 5 || p.sk.ring.evo ? 3 : 1;
    for (let i = 0; i < n; i++) ringQ.push({ t: i * 0.3 });
  }
  if (p.hp <= 0 && heroSave()) return true;
  if (p.hp <= 0 && p.revives > 0) {
    // revive: back at half HP with a big shockwave
    p.revives--; run.revived = (run.revived || 0) + 1; p.hp = p.maxHp * 0.5; p.inv = 2.2; p.state = 'idle';
    slowT = 0.8; slowScale = 0.2; flashT = 0.35; addShake(18);
    spawnFx('fx_ring', p.x, p.y, 1, 0.6, 4, { rt: true });
    nums.push({ x: p.x, y: p.y - 150, txt: '부활', life: 1.4, max: 1.4, vy: -60 });
    for (const e of enemies) {
      if (e.dead) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
      if (d < 420) { e.kx = dx / d * 1100 / e.mass; e.ky = dy / d * 800 / e.mass; e.stun = 1; }
    }
    SFX.special();
    return true;
  }
  if (p.hp <= 0) { p.hp = 0; gameOver(); }
  else { p.state = 'hurt'; p.hurtT = 0.26; p.face = Math.sign(sx - p.x) || p.face; p.dir = ''; }
  return true;
}
function startWindup(e, kind, dur) { dur *= BAL.windup; e.atk = e.atkDur = dur; e.wkind = kind; }
function startRec(e, dur) { e.rec = e.recDur = dur; }
// ---- bosses: numbers and who comes when. What they do is in 05b_bosses.js
// ph: the HP shares where a boss roars and gets quicker. holdPh: from this phase on heavy blows never stop it, poise: before that
// they stop a plain attack at most once in this many seconds. hp5, hpLate: x HP at wave 5 and later. addGap, alive: adds while it is up
const KNIGHT = { ph: [0.67, 0.34], fanR: 235, fanHalf: 0.75, holdPh: 2, poise: 2.5, hp5: 1.45, hpLate: 1, addGap: 2.2, alive: 12 };
// kit: move -> [from phase, nearest, farthest (floor units), cooldown from, to]; without a cooldown it is the plain attack,
// used when nothing else is ready. gap: seconds between moves. No two bosses share a plain attack and a special pair
const FAR = 9999;
// a tier with a sheet of its own (build.py mob_sheet) wears it, else the old look. The blades keep the old colour, a gold rim stays
const bossArt = (skin, old) => ATLAS[`knight${skin}_walk`] ? { skin, own: true, blade: old.skin || old.tint, ...(old.tint === 'gold' ? old : {}) } : old;
const BOSS_TIERS = [
  // wave 5, the first boss anyone meets: two shapes to learn, and time between them
  { name: BOSS_NAME, fast: 0, scale: 1, gap: [1.1, 1.6], kit: { swing: [0, 0, 215], cross: [0, 0, 330, 6, 8], charge: [0, 290, FAR, 4, 6] } },
  // wave 10, the hunter: keeps the player's feet moving
  { name: '성기사단장', fast: 0.08, scale: 1.08, ...bossArt('C', { tint: 'red' }), gap: [0.8, 1.2], kit: { thrust: [0, 0, 310], marks: [0, 0, FAR, 7, 9], wave: [0, 0, 430, 7, 9], chain: [0, 230, FAR, 5, 7] } },
  // wave 15, back from the dead: strikes from where it is not
  { name: '성기사단장, 두 번째 목숨', fast: 0.14, scale: 1.14, ...bossArt('C', { tint: 'gold' }), gap: [0.7, 1.1], kit: { cut: [0, 0, FAR], blink: [0, 0, FAR, 3.5, 5], clones: [0, 0, FAR, 7, 9], arms: [0, 0, 280, 9, 11] } },
  // wave 20, the last boss (FINAL): takes the floor away. Its own sheet is drawn as it is; without it a pale copy (knightP_*) at 3 screen px per texel like elites
  { name: '성기사단 총장', fast: 0.18, scale: 1.5, ...bossArt('F', { skin: 'P' }), final: true, ph: [0.75, 0.5, 0.25], gap: [0.6, 1], reach: 1.15, kit: { swing: [0, 0, 260], inout: [0, 0, 430, 6, 8], quake: [0, 0, 560, 5, 7], leap: [0, 250, FAR, 4, 6], lanes: [1, 0, FAR, 8, 10], wave: [3, 0, 430, 7, 9] } },
];
// the three knights once more, with each other's moves: they share one fight at waves 75 and 125 (05c_elders.js auditTier)
const END_BOSSES = [
  { name: '돌아온 오스발트', fast: 0.14, scale: 1.14, tint: 'gold', back: 0, gap: [0.6, 1], kit: { swing: [0, 0, 215], cross: [0, 0, 330, 5, 7], marks: [0, 0, FAR, 7, 9], chain: [0, 230, FAR, 5, 7], inout: [1, 0, 430, 7, 9] } },
  { name: '성기사단장, 세 번째 목숨', fast: 0.16, scale: 1.14, ...bossArt('C', { tint: 'gold' }), gap: [0.6, 1], kit: { thrust: [0, 0, 310], cut: [0, 0, FAR, 3, 4], blink: [0, 0, FAR, 4, 6], arms: [0, 0, 280, 9, 11], wave: [0, 0, 430, 7, 9], clones: [1, 0, FAR, 7, 9] } },
  { name: '직위를 잃은 총장', fast: 0.18, scale: 1.3, ...bossArt('F', { skin: 'P' }), gap: [0.6, 1], kit: { swing: [0, 0, 240], lanes: [0, 0, FAR, 8, 10], quake: [0, 0, 560, 5, 7], leap: [0, 250, FAR, 4, 6], inout: [0, 0, 430, 7, 9], clones: [1, 0, FAR, 8, 10] } },
];
const FINAL_WAVE = 20;
const bossTier = w => w > FINAL_WAVE ? endBoss(w) : BOSS_TIERS[clamp(Math.floor(w / 5) - 1, 0, 3)];   // 05c_elders.js
// hp, dmg: x the usual boss HP and hit at wave 20 (bots that summon: first win around run 6 or 7; with the first scythe alone it is close to unbeatable).
// q..: the line of bursts: qN per line, qR radius, q0 first one's distance, qGap between them, qDt seconds between them, qMul share of the hit, qFan angle between lines
const FINAL = { hp: 2.2, dmg: 0.8, qN: 5, qR: 80, q0: 70, qGap: 115, qDt: 0.13, qMul: 0.6, qFan: 0.6 };
// ghoulC: 140-420 away it stops (wind), a band shows its path, then it runs along it (spd, dur) and stands open (rec).
// batX: within near it stops over the player, blinks over a ring on the floor (r) and bursts; a hit cancels the wind-up
const CHARGER = { near: 140, far: 420, wind: 0.75, spd: 640, dur: 0.42, rec: 0.7, cd: [2.4, 3.4], share: [[9, 0.15], [11, 0.2], [14, 0.25]] };
const BOMBER = { near: 115, wind: 1.1, r: 115, share: [[13, 0.3], [16, 0.4]] };
// share of ghouls (bats) that come as the variant, by wave: the last row whose wave has been reached
const varShare = tbl => tbl.reduce((v, [w, k]) => wave >= w ? k : v, 0);
function batBurst(e) {
  addShake(8); SFX.slam(e.x);
  spawnFx('fx_burst', e.x, e.y - 20, 1, 0.4, 1.2, { rt: true });
  spawnFx('fx_ring', e.x, e.y, 1, 0.35, BOMBER.r * 2 / 150, { rt: true });
  if (Math.hypot(P.x - e.x, (P.y - e.y) * 1.4) < BOMBER.r + 12) hurtPlayer(e.dmg, e.x, e);
  blastOthers(e);
  e.dead = true; e.remove = true;   // gone with the blast: no xp, no score, not a kill
}
const bossName = e => (e && e.bt ? e.bt : BOSS_TIERS[0]).name;
function bossRoar(e, ph) {
  if (e.bt.relay) relayNext(e, ph);
  e.phase = ph; e.roar = 1.1; e.stun = 0; e.atkCd = 0.4;
  addShake(14); SFX.roar(e.x);
  spawnFx('fx_ring', e.x, e.y, 1, 0.6, 3.2, { rt: true, alpha: 0.8 });
  nums.push({ x: e.x, y: e.y - e.hgt * 0.45, txt: '분노', size: 34, life: 1.2, max: 1.2, vy: -40 });
  // what the phase step means (player test: the two marks on the boss bar were never explained)
  nums.push({ x: e.x, y: e.y - e.hgt * 0.45 + 32, txt: '공격 속도 증가', size: 15, life: 1.6, max: 1.6, vy: -40 });
  // the roar shoves the player out of reach (no damage), so the next phase starts with room to read its attacks
  const dx = P.x - e.x, dy = P.y - e.y, d = Math.hypot(dx, dy) || 1;
  if (d < 300) { P.kx = dx / d * 900; P.ky = dy / d * 500; }
}
function updateEnemy(e, dt) {
  e.anim += dt * e.fps;
  e.flash -= dt; e.sq = Math.max(0, e.sq - dt * 6);
  e.spawnT = Math.max(0, e.spawnT - dt);
  e.x += e.kx * dt; e.y += e.ky * dt;
  const fr = Math.exp(-(e.z > e.baseZ + 1 ? 1.5 : 7) * dt);
  e.kx *= fr; e.ky *= fr;
  if ((!e.fly || e.dead) && (e.z > e.baseZ || e.vz !== 0)) {
    e.vz -= 1900 * dt; e.z += e.vz * dt;
    if (e.z <= e.baseZ) {
      e.z = e.baseZ;
      if (e.vz < -350 && !e.fly) {
        e.vz *= -0.3;
        spawnFx('fx_dust', e.x, e.y, Math.random() < 0.5 ? 1 : -1, 0.35, 0.35 * Math.sqrt(e.mass), { add: false, alpha: 0.7 });
      } else e.vz = 0;
    }
  }
  if (e.dead) {
    e.deathT += dt;
    if (e.deathT > e.deathDur + 0.55) { finishDeath(e); e.remove = true; }
    return;
  }
  e.x = clamp(e.x, 30, ARENA.w - 30); e.y = clamp(e.y, 40, ARENA.h - 20);
  const mad = rageT() > 0 && !e.gold;
  if (mad) { dt *= 1 + END.spd; e.stun = Math.min(e.stun, 0); }
  if (nickHaste && nickHaste !== e && !e.boss && gDist(e.x, e.y, nickHaste.x, nickHaste.y) < NICK.hasteR) dt *= NICK.haste;   // beside the bat who is always early
  if (mad) ; else if (e.slowT > 0) { e.slowT -= dt; if (!e.boss) dt *= 0.5; }   // a boss only walks slower (bossTick)
  if (e.gold) { e.stun -= dt; if (state === 'play') goldenMove(e, dt); return; }
  if (e.home > 0) return goHome(e, dt);   // 05e_shifts.js
  e.stun -= dt; e.atkCd -= dt; e.dashCd -= dt;
  if (e.lieT > 0) e.lieT -= dt;
  if (e.stun > 0 || state !== 'play') return;
  const dx = P.x - e.x, dy = P.y - e.y, dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist, ny = dy / dist;
  const busy = e.atk > 0 || e.rec > 0 || e.dash > 0 || e.busy > 0;
  if (!busy && Math.abs(dx) > 4) e.face = Math.sign(dx);
  if (e.nick && !e.me && nickTick(e, dt)) return;
  if (e.rec > 0) { e.rec -= dt; return; }
  switch (e.type) {
    case 'ghoul':
      if (e.atk > 0) {
        e.atk -= dt;
        if (e.atk <= 0) {
          e.kx = e.face * 330; e.ky = ny * 200; e.atkCd = rand(1.0, 1.6);
          if (dist < e.r + 55) hurtPlayer(e.dmg, e.x, e);
          startRec(e, 0.3);
        }
      } else {
        const hs = e.hunt ? 1.4 : 1;
        e.x += nx * e.speed * hs * dt; e.y += ny * e.speed * hs * 0.8 * dt;
        if (dist < e.r + 46 && e.atkCd <= 0) startWindup(e, 'claw', 0.38);
      }
      break;
    case 'bat': {
      e.z = e.baseZ + Math.sin(e.anim * 0.5) * 8;
      if (e.dash > 0) {
        e.dash -= dt; e.x += e.dvx * dt; e.y += e.dvy * dt;
        if (!e.hitP && Math.hypot(P.x - e.x, (P.y - e.y) * 1.4) < e.r + 24) { e.hitP = hurtPlayer(e.dmg, e.x, e); }
        if (e.dash <= 0) { e.atkCd = rand(1.0, 1.5); startRec(e, 0.15); }
      } else if (e.atk > 0) {
        e.atk -= dt;
        if (e.atk <= 0) { e.dash = 0.32; e.dvx = nx * 460; e.dvy = ny * 380; e.hitP = false; e.face = Math.sign(nx) || e.face; }
      } else {
        e.wob += dt * 6;
        const px = -ny, py = nx, w = Math.sin(e.wob) * 0.8;
        e.x += (nx + px * w) * e.speed * dt; e.y += (ny + py * w) * e.speed * 0.8 * dt;
        if (dist < 150 && e.atkCd <= 0) startWindup(e, 'dive', 0.25);
      }
      break;
    }
    case 'skull': {
      e.z = e.baseZ + Math.sin(e.anim * 0.8) * 6;
      e.fire -= dt;
      if (e.atk > 0) {
        e.atk -= dt;
        if (e.atk <= 0) {
          const sp = 250 + wave * 6;
          const ox = e.x + e.face * 26;
          const ax = P.x - ox, ay = P.y - e.y, ad = Math.hypot(ax, ay) || 1;
          projs.push({ x: ox, y: e.y, z: e.z, vx: ax / ad * sp, vy: ay / ad * sp, life: 4, dead: false, dmg: e.shot, own: e });
          SFX.shoot(e.x); e.fire = rand(2.2, 3.2);
          startRec(e, 0.35);
        }
      } else {
        // normally keeps its distance; the last few enemies of a long wave stop kiting and come in (hunt)
        let mv = 0;
        if (e.hunt) mv = dist > 170 ? 1.6 : 0;
        else if (dist > 380) mv = 1; else if (dist < 250) mv = -1;
        e.wob += dt * 0.7;
        const side = Math.sin(e.wob) * 0.7;
        e.x += (nx * mv - ny * side) * e.speed * dt; e.y += (ny * mv + nx * side) * e.speed * 0.8 * dt;
        if (e.fire <= 0 && dist < 650) startWindup(e, 'fire', 0.55);
      }
      break;
    }
    case 'ghoulC':
      if (e.dash > 0) {
        e.dash -= dt; e.x += e.dvx * dt; e.y += e.dvy * dt;
        if (!e.hitP && Math.hypot(P.x - e.x, (P.y - e.y) * 1.4) < e.r + 24) e.hitP = hurtPlayer(e.dmg, e.x, e);
        ramOthers(e);
        if (e.dash <= 0) { e.atkCd = rand(...CHARGER.cd); startRec(e, CHARGER.rec); }
      } else if (e.atk > 0) {
        e.atk -= dt;
        if (e.atk > 0) break;
        if (e.wkind === 'charge') { e.rammed = null; e.dash = CHARGER.dur; e.dvx = e.cdx * CHARGER.spd; e.dvy = e.cdy * CHARGER.spd * 0.75; e.hitP = false; }
        else { e.kx = e.face * 330; e.ky = ny * 200; e.atkCd = rand(1.0, 1.6); if (dist < e.r + 55) hurtPlayer(e.dmg, e.x, e); startRec(e, 0.3); }
      } else {
        const hs = e.hunt ? 1.4 : 1;
        e.x += nx * e.speed * hs * dt; e.y += ny * e.speed * hs * 0.8 * dt;
        if (dist < e.r + 46 && e.atkCd <= 0) startWindup(e, 'claw', 0.38);
        else if (dist > CHARGER.near && dist < CHARGER.far && e.atkCd <= 0 && mayCharge()) { e.cdx = nx; e.cdy = ny; e.face = Math.sign(nx) || e.face; startWindup(e, 'charge', CHARGER.wind); }
      }
      break;
    case 'batX': {
      e.z = e.baseZ + Math.sin(e.anim * 0.5) * 8;
      if (e.atk > 0) { e.atk -= dt; if (e.atk <= 0) batBurst(e); }
      else {
        e.wob += dt * 6;
        const px = -ny, py = nx, w = Math.sin(e.wob) * 0.6;
        e.x += (nx + px * w) * e.speed * dt; e.y += (ny + py * w) * e.speed * 0.8 * dt;
        if (dist < BOMBER.near) startWindup(e, 'blow', BOMBER.wind);
      }
      break;
    }
    case 'brute':
      if (e.atk > 0) {
        e.atk -= dt;
        if (e.atk <= 0) {
          e.atkCd = rand(2.2, 3);
          addShake(11); SFX.slam(e.x); chiefSlam(e);
          const sx = e.x + e.face * 40;
          spawnFx('fx_ring', sx, e.y, 1, 0.4, 1.8, { rt: true });
          spawnFx('fx_dust', sx + 30, e.y, 1, 0.45, 0.8, { add: false });
          spawnFx('fx_dust', sx - 30, e.y, -1, 0.45, 0.8, { add: false });
          if (Math.hypot(P.x - sx, (P.y - e.y) * 1.5) < 135) hurtPlayer(Math.round(e.dmg * (1 - (1 - BRUTE_EARLY.dmg) * bruteSoft(wave))), e.x, e);
          startRec(e, 0.5);
        }
      } else {
        const hs = e.hunt ? HUNT.brute : 1;
        e.x += nx * e.speed * hs * dt; e.y += ny * e.speed * hs * 0.8 * dt;
        if (dist < 145 && e.atkCd <= 0) startWindup(e, 'slam', 0.75 + (BRUTE_EARLY.wind - 0.75) * bruteSoft(wave));
      }
      break;
    case 'knight': bossTick(e, dt, nx, ny); break;   // 05b_bosses.js
  }
}
function enemyFrame(e) {
  if (e.bt && e.bt.hero) return elderFrame(e);   // 05c_elders.js
  const T = MT[e.type].base || e.type;   // a variant names the base sheet; skinAnim draws its own copy
  const rush = ATLAS[e.type + '_rush'], n = a => NF(skinAnim(T + a, e)), walkN = () => n('_walk');   // rush, swell: only a variant's own sheet has them
  if (e.lieT > 0) return [T + '_death', Math.min(n('_death') - 1, nickLie(e) * n('_death') | 0)];   // down and up again
  if (e.dead) return [T + '_death', Math.min(n('_death') - 1, (e.deathT / e.deathDur * n('_death')) | 0)];
  if (e.roar > 0) return [T + '_atk', e.roar > 0.8 ? 0 : 1];
  if (e.pose && e.busy > 0) return e.pose;   // the boss, held by its move (05b_bosses.js)
  if (e.stun > 0.1 && !e.armor) return [T + '_hurt', e.stun > 0.28 ? 0 : 1];
  if (e.stun > 0.1 && e.armor && ATLAS[T + '_hurt']) return [T + '_hurt', 0];
  if (e.atk > 0) {
    const p = 1 - e.atk / e.atkDur;
    if (e.wkind === 'dive') return ['bat_atk', Math.min(1, (p * 2) | 0)];
    if (e.wkind === 'charge') return [T + '_atk', rush && p > 0.6 ? 1 : 0];
    if (e.wkind === 'blow') return ATLAS[e.type + '_swell'] ? [T + '_swell', Math.min(n('_swell') - 1, (p * n('_swell')) | 0)] : [T + '_walk', ((e.anim * 2) | 0) % walkN()];
    return [T + '_atk', Math.min(2, (p * 3) | 0)];
  }
  if (e.dash > 0) return T === 'knight' ? ['knight_dash', 1 + ((e.anim * 1.6) | 0) % 5] : rush ? [T + '_rush', ((e.anim * 1.6) | 0) % n('_rush')] : T === 'ghoul' ? [T + '_walk', ((e.anim * 2.5) | 0) % walkN()] : ['bat_atk', 2 + ((e.anim) | 0) % 4];
  if (e.rec > 0) {
    if (rush && e.wkind === 'charge') return [T + '_atk', 5];   // skidding to a stop
    const p = 1 - e.rec / e.recDur, s = e.recSeq;
    return [T + '_atk', s[Math.min(s.length - 1, (p * s.length) | 0)]];
  }
  return [T + '_walk', (e.anim | 0) % walkN()];
}
function separate() {
  const cs = 64, grid = new Map();
  for (const e of enemies) {
    if (e.dead) continue;
    const k = ((e.x / cs) | 0) * 1000 + ((e.y / cs) | 0);
    let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(e);
  }
  for (const e of enemies) {
    if (e.dead) continue;
    const cx = (e.x / cs) | 0, cy = (e.y / cs) | 0;
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      const a = grid.get((cx + ox) * 1000 + cy + oy); if (!a) continue;
      for (const o of a) {
        if (o === e) continue;
        const dx = e.x - o.x, dy = e.y - o.y, d2 = dx * dx + dy * dy, rr = (e.r + o.r) * 0.92;
        if (d2 <= 0.01) { e.x += rand(-2, 2); e.y += rand(-2, 2); continue; }
        if (d2 < rr * rr) {
          const d = Math.sqrt(d2), push = (rr - d) * (o.mass / (e.mass + o.mass));
          e.x += dx / d * push * 0.55; e.y += dy / d * push * 0.55;
        }
      }
    }
    const dx = e.x - P.x, dy = e.y - P.y, d = Math.hypot(dx, dy), rr = e.r + 16;
    if (d < rr && d > 0.01 && !e.fly && e.dash <= 0) { e.x += dx / d * (rr - d) * 0.6; e.y += dy / d * (rr - d) * 0.6; }
  }
}

// ================================================================ waves
// spawn point: off screen and never close to the player (a few tries, else the farthest one found;
// near a wall the ellipse gets clamped into view, so the far side of the arena is the last resort)
const SPAWN_MIN = 520;
function edgeSpot() {
  if (run.door) return doorSpot();   // 05e_shifts.js
  let best = null, bd = -1;
  for (let k = 0; k < 10; k++) {
    const ang = rand(0, Math.PI * 2);
    const sx = clamp(P.x + Math.cos(ang) * 760, 60, ARENA.w - 60), sy = clamp(P.y + Math.sin(ang) * 480, 80, ARENA.h - 40);
    const off = Math.abs(sx - P.x) > 590 || Math.abs(sy - P.y) > 340, d = Math.hypot(sx - P.x, (sy - P.y) * 1.4);
    if (off && d >= SPAWN_MIN) return [sx, sy];
    if (d > bd) { bd = d; best = [sx, sy]; }
  }
  if (bd < SPAWN_MIN) best[0] = P.x < ARENA.w / 2 ? ARENA.w - 80 : 80;
  return best;
}
// the first two waves are a warm-up for someone who has never played: fewer and slower enemies in small groups,
// the first group only after the wave banner, and a cap on how many are up at once
// (alive: cap, first: delay of the first group, gap: seconds between groups, size: group size,
//  spd: enemy speed, inv: the player's invulnerability after a hit, normally 0.8s)
const EARLY = {
  1: { alive: 12, first: 2.6, gap: 2.1, size: [3, 5], spd: 0.85, inv: 1.1 },
  2: { alive: 22, first: 1.6, gap: 1.6, size: [4, 7], spd: 0.93, inv: 0.95 },
};
// enemies per wave, 1-20, set by hand (boss waves: the adds that come with the boss). It goes up and down like Vampire
// Survivors' minute table: a lighter wave after each boss, then a climb to the wave-20 boss, and two horde waves
// that land on 7 or 8 and on 12 or 13, picked per run like Brotato's horde waves. Wave 20 is the peak.
// After 20 the count hardly grows (END): more bodies only made the runs longer
const WAVE_N = [0, 20, 36, 52, 68, 28, 60, 92, 96, 120, 45, 110, 140, 150, 160, 65, 145, 180, 195, 215, 90];
// horde: more enemies (n: the first horde, the second), sent faster in bigger groups, with a higher cap on the field
const HORDE = { at: [[7, 8], [12, 13]], n: [1.25, 1.6], gap: 0.6, size: 1.4, alive: 1.25 };
const waveCount = w => WAVE_N[w] != null ? WAVE_N[w] : w % 5 === 0 ? END.boss : END.n + END.nW * (w - FINAL_WAVE);
const isHorde = w => (run.horde || []).includes(w) || !!dz('horde') && w % 5 > 0;
const hordeMul = w => { const i = (run.horde || []).indexOf(w); return i < 0 ? 1 : HORDE.n[i]; };
// boss waves: fewer adds, and while the boss is up at most KNIGHT.alive + wave enemies (boss included), no brutes or elites
const WAVE_REST = 5, QUICK = 15, WAVE_HEAL = 0.15, WAVE_HEAL_EARLY = { to: 3, k: 0.3 };   // waves 1-3 give back 30%. QUICK: a wave (6+) gone within these seconds is followed by the short rest
function nextWave() {
  wave++;
  const bossWave = wave % 5 === 0, ew = EARLY[wave];
  if (!run.horde) run.horde = HORDE.at.map(a => a[(Math.random() * a.length) | 0]);
  const horde = isHorde(wave);
  toSpawn = Math.round(waveCount(wave) * hordeMul(wave) * areaCount(wave) * (wave < 4 && dz('first') || 1) * (1 + 0.1 * run.curse));
  DBG.waves.push({ w: wave, t: time, lv: P.lv, hp: Math.round(P.hp), dps: dpsNow() });
  maxAlive = ew ? Math.round(ew.alive * (dz('first') ? 1.6 : 1)) : Math.round(Math.min(34 + wave * 12, 220) * (horde ? HORDE.alive : 1));
  spawnTimer = ew ? ew.first : bossWave ? 2.5 : 0.5; waveState = 'fight';
  waveKills0 = kills; clearHold = 0; huntT = 0; waveT = 0; goldenRoll(); nickRoll();
  banner = { text: `웨이브 ${wave}`, sub: waveInfo(wave, bossWave, horde), t: 0, dur: bossWave ? 2.8 : 2.4, boss: bossWave, thin: wave > 20 && !bossWave };   // one line at the top once the player knows the waves: the wide band hid the thick of it
  if (bossWave) {
    const [sx, sy] = edgeSpot();
    boss = spawnEnemy('knight', sx, sy);
    haz = []; guest = null; const bt = bossTier(wave); bossDress(boss, bt);
    boss.hp *= bt.hp || 1; boss.maxHp *= bt.hp || 1; boss.dmg = Math.round(boss.dmg * (bt.dmg || 1));
    if (bt.final) { boss.hp *= FINAL.hp; boss.maxHp *= FINAL.hp; boss.dmg *= FINAL.dmg; run.fbT0 = runClock; }
    if (wave === 5 && SAVE.best.wave < 6 && !run.free) boss.dmg = Math.round(boss.dmg * ROOKIE_BOSS);
    run.bossHit = false; if (!SIM) teleAhead(fixedShapes(bt));
    SFX.boss(sx); bossSay(boss, sayIn(bt));
  } else SFX.wave();
  shiftRoll();   // 05e_shifts.js
  boneRoll();   // 10m_bones.js
}
// ---- the run is won when the wave-20 boss falls. The rest of the field falls with it (no xp, no score), the win is
// saved at once (a death later in the endless waves keeps it), and WIN.wait seconds later the player picks: settle,
// with WIN.bonus blood on the tally, or carry on from wave 21 (12_main.js openWin / winGo)
const WIN = { wait: 2.4, bonus: 600 };
function winRun(e) {
  run.win = true; run.winT = runClock; run.fbT = Math.round(runClock - (run.fbT0 || runClock)); run.winAt = time + WIN.wait;
  for (const o of enemies) if (!o.dead && o !== e) {
    o.dead = true; o.deathT = 0; o.baseZ = 0;
    spawnFx('fx_burst', o.x, o.y - o.hgt * 0.4 - o.z, 1, 0.4, 0.4 * Math.sqrt(o.mass), { rt: true, alpha: 0.7 });
  }
  toSpawn = 0;
  if (run.free) return;   // started past the shop's start wave: the win pays, but is not recorded
  const T = SAVE.totals, B = SAVE.best;
  T.wins++; B.winCurse = Math.max(B.winCurse, run.curse);
  B.winChars = { ...B.winChars, [P.char]: (B.winChars[P.char] || 0) + 1 };
  persist();
}
// the wave-start subtitle is information: enemies that show up for the first time, the count, distance to the boss
const FIRST_SEEN = { 2: ['bat'], 3: ['skull', 'brute'], [CHARGER.share[0][0]]: ['ghoulC'], [BOMBER.share[0][0]]: ['batX'] };
let waveKills0 = 0, clearHold = 0, huntT = 0;
// the last few enemies (n or fewer, none left to spawn): after 'after' seconds ('soon' before wave 'until': the first waves are
// thin, and running after two skulls was the dull part of them, blind test 2026-12-29) they come at the player, brutes walk
// 'brute' times faster, and any farther than 'far' is moved in to that distance (still off screen), so the end of a
// wave is never a search of the whole arena (first-player test, 2026-12-22: a minute spent looking for the last two)
const HUNT = { n: 3, after: 4, soon: 2.5, until: 5, brute: 1.6, far: 640 };
// the first meetings with a brute (waves 3-4): a lighter slam with a longer wind-up, and it always drops a heal orb.
// Before, the first brute came at the end of wave 2 and hit for 28 of 110 HP; 5 of 7 first-player runs broke there
// full help up to wave 'to', none from wave 'end' on, evenly less between. It used to stop at once: in a first run brutes took
// 4 HP in wave 4 and 36 in wave 6, and more people died there than at the first boss
const BRUTE_EARLY = { to: 4, end: 11, dmg: 0.65, wind: 1.05, orb: 20 };
const bruteSoft = w => clamp((BRUTE_EARLY.end - w) / (BRUTE_EARLY.end - BRUTE_EARLY.to), 0, 1);
// the wave-5 boss hits this much softer until someone has once got past him: every first run used to end there (30%)
const ROOKIE_BOSS = 0.75;
// the first run of a new save: no enemy before the first key press (the first player died reading the key hints)
const FIRST_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyJ', 'KeyK', 'KeyL', 'KeyZ', 'KeyX', 'Space', 'Mouse0'];
// one line under the wave banner, the most useful thing first: the boss, what is new, a horde wave, else how far the boss is
function waveInfo(w, bossWave, horde) {
  if (bossWave) return `${bossTier(w).name} 등장`;
  const fresh = (FIRST_SEEN[w] || []).map(t => MT[t].name);
  if (w === 8) fresh.push('엘리트');
  if (fresh.length) return `${fresh.join(', ')} 등장`;
  if (horde) return '대규모 습격';
  return 5 - w % 5 === 1 ? w > FINAL_WAVE ? `다음 웨이브 보스: ${bossTier(w + 1).name}` : '다음 웨이브에 보스 등장' : `${5 - w % 5}웨이브 뒤 보스 등장`;
}
function spawnCluster(room = Infinity) {
  const ew = EARLY[wave], n = Math.min(toSpawn, room, (ew ? rand(ew.size[0], ew.size[1] + 1) : (rand(4, 9) + wave * 0.6) * (isHorde(wave) ? HORDE.size : 1)) | 0);
  const [sx, sy] = edgeSpot();
  for (let i = 0; i < n; i++) {
    let type = 'ghoul';
    const r = Math.random(), mt = mixType();
    if (mt) type = mt;   // 05e_shifts.js
    else if (wave >= 2 && r < 0.28) type = 'bat';
    else if (wave >= 3 && r < 0.28 + AR.skull) type = 'skull';
    if (!mt && type === 'ghoul' && Math.random() < varShare(CHARGER.share)) type = 'ghoulC';
    if (!mt && type === 'bat' && Math.random() < varShare(BOMBER.share)) type = 'batX';
    // brutes: at most 1 + wave/4 alive at once, so wave 6+ does not turn into a wall of slams
    if (!mt && wave >= 3 && !boss && Math.random() < 0.025 + wave * 0.006 && bruteCount() < 1 + Math.floor(wave / 4)) type = 'brute';
    const elite = type !== 'brute' && !boss && wave >= 8 && Math.random() < Math.min(AR.eliteTo, (0.03 + Math.min(wave - 8, 12) * 0.006) * AR.elite);
    let ex = clamp(sx + rand(-80, 80), 40, ARENA.w - 40), ey = clamp(sy + rand(-60, 60), 60, ARENA.h - 30);
    const d = Math.hypot(ex - P.x, (ey - P.y) * 1.4);
    if (d < SPAWN_MIN - 120) { const k = (SPAWN_MIN - 120) / (d || 1); ex = clamp(P.x + (ex - P.x) * k, 40, ARENA.w - 40); ey = clamp(P.y + (ey - P.y) * k, 60, ARENA.h - 30); }
    mixHp(spawnEnemy(type, ex, ey, elite));
    toSpawn--;
  }
  if (!mixType() && wave >= 3 && (wave === 3 || wave % 2 === 0) && toSpawn < 8 && !boss && !bruteCount() && (wave === 3 || Math.random() < 0.5)) spawnEnemy('brute', sx, sy);
}
const bruteCount = () => enemies.reduce((n, e) => n + (e.type === 'brute' && !e.dead ? 1 : 0), 0);
function updateWaves(dt) {
  giftTick(dt); relTick(dt); boneTick(); if (helper && helper.bye > 0 && (helper.bye -= dt) <= 0) helper = null;
  const alive = enemies.reduce((n, e) => n + (e.dead ? 0 : 1), 0);
  if (waveState === 'fight') {
    if (wave === 1 && !SAVE.totals.runs && !run.go && !(run.go = P.state !== 'idle' || FIRST_KEYS.some(k => keys[k]))) return;
    spawnTimer -= dt; goldenTick(dt); guestTick(dt); nickCome(alive); shiftTick(dt, alive);
    const calm = !rageT(); waveT += dt;
    if (calm && rageT()) { banner = { text: '광란', sub: '남은 적의 속도와 피해 증가', t: 0, dur: 2.4 }; SFX.roar(P.x); }
    const cap = boss ? Math.min(maxAlive, KNIGHT.alive + wave) : maxAlive, ew = EARLY[wave];
    if (toSpawn > 0 && spawnTimer <= 0 && alive < cap) {
      spawnCluster(cap - alive);
      spawnTimer = (ew ? ew.gap : Math.max(0.35, 1.5 - wave * 0.1)) * rand(0.6, 1.2) * (boss ? KNIGHT.addGap : 1) * (isHorde(wave) ? HORDE.gap : 1);   // fewer adds while the boss is up
    }
    // the last few enemies: after 10s they stop keeping their distance, come at the player and get outlined
    huntT = toSpawn <= 0 && alive <= HUNT.n ? huntT + dt : 0;
    if (huntT >= (wave < HUNT.until ? HUNT.soon : HUNT.after)) for (const e of enemies) {
      if (e.dead || e.gold) continue;
      e.hunt = true;
      const dx = e.x - P.x, dy = (e.y - P.y) * 1.4, d = Math.hypot(dx, dy);
      if (d > HUNT.far) { e.x = P.x + dx / d * HUNT.far; e.y = P.y + dy / d * HUNT.far / 1.4; }
    }
    if (toSpawn <= 0 && alive === 0 && !run.nickDue && !jobHolds() && !enemies.some(e => e.nick && !e.dead)) {
      // breather: 5s with nothing on the field and some HP back (shown over the hero and on the HP bar);
      // leftover crystals fly to the player
      waveState = 'clear'; waveTimer = wave > FINAL_WAVE || wave > 5 && waveT < QUICK ? END.rest : wave < 4 ? WAVE_REST - 1.5 : WAVE_REST; stoneAdd('wave', Math.round(stoneWave(wave) * AR.stW), P.x, P.y - 165);
      slowT = Math.max(slowT, 0.7); slowScale = Math.min(slowScale, 0.25);
      const heal = Math.round(Math.min(P.maxHp - P.hp, Math.max(20, P.maxHp * (wave <= WAVE_HEAL_EARLY.to ? WAVE_HEAL_EARLY.k : WAVE_HEAL) * AR.heal)));
      if (!SIM) keepRun();
      run.jobSay = ''; shiftDone();
      if (heal > 0) {
        P.hp += heal; P.healT = time;
        nums.push({ x: P.x, y: P.y - 135, v: '+' + heal, heal: true, life: 1.3, max: 1.3, vy: -70 });
        parts.push({ t: 'glow', x: P.x, y: P.y - 50, r: 110, life: 0.5, max: 0.5, c: '90,255,140' });
      }
      for (const g of gems) g.pull = true;
      banner = { text: `웨이브 ${wave} 완료`, sub: run.jobSay || (heal > 0 ? `체력 +${heal}` : '체력 가득'), t: 0, dur: 2.4, clear: true, thin: wave > 20 && wave % 5 > 0 };
      SFX.clear();
    }
  } else if (waveState === 'clear') {
    // a boss chest on the floor holds the next wave until it is opened (the HUD says so and an arrow points at it);
    // after the chest closes there are still 2.5s before the wave starts
    if (chests.length || run.areaDue) { clearHold += dt; waveTimer = Math.max(waveTimer, 2.5); }
    waveTimer -= dt;
    if (waveTimer <= 0) nextWave();
  }
}
