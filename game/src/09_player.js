"use strict";
// ================================================================ player update
// 8-way facing from five drawn directions: '' side, 's' toward the camera, 'se' / 'ne' diagonals, 'n' away; the left half
// mirrors the right one (p.face). was: the direction held now. It keeps 6 degrees past its border, so a touch stick
// resting on a border does not flicker between two drawings
const DIR_A = { s: 90, se: 45, '': 0, ne: -45, n: -90 };
function moveDir(ix, iy, was) {
  const a = Math.atan2(iy, Math.abs(ix)) * 180 / Math.PI;
  if (was != null && Math.abs(a - DIR_A[was]) <= 28.5) return was;
  return a > 67.5 ? 's' : a > 22.5 ? 'se' : a >= -22.5 ? '' : a >= -67.5 ? 'ne' : 'n';
}
// the atlas name of a hero animation as this character draws it ('' prefix: the reaper)
const heroPre = () => { const c = CHARS.find(c => c.id === P.char); return c && c.pre || ''; };
const dirAnim = (an, dir) => dir && ATLAS[heroPre() + an + '_' + dir] ? an + '_' + dir : an;
// p.runT: how far through the run cycle (0-1). One cycle takes RUN_CYCLE seconds however many frames the character has,
// and turning keeps the step it was on
const RUN_CYCLE = 0.52;
function runFrame(p) { const an = dirAnim('run', p.dir), n = NF(heroPre() + an); return [an, Math.min(n - 1, (p.runT * n) | 0)]; }
// attack frame f of a move in the hero's direction. The ultimate has no drawings of its own there: it uses the 3rd hit
function atkFrame(p, f) {
  const an = dirAnim(f[0] === 'charge' || f[0] === 'spc' ? 'atk3' : f[0], p.dir);
  return /_/.test(an) ? [an, f[0] === 'charge' ? Math.min(1, f[1]) : f[1]] : [f[0], f[1]];
}
function toIdle(p) { p.state = 'idle'; p.fi = 0; p.ft = 0; }
// after the 3rd hit: a short breather before the next combo can start (attack speed shortens it a little)
function comboRecover(p) { p.atkLock = Math.max(0.2, 0.34 / (1 + aspdEff(p) * 0.5)); p.buf = 0; }
// the swing after this one, -1 after the 3rd (then the breather). The letter weapon with its 3rd swing turned off has neither:
// the 1st and the 2nd take turns for as long as the key is held
const nextSwing = p => noFin() ? +(p.step === 0) : p.step < COMBO.length - 1 ? p.step + 1 : -1;
function updatePlayer(dt) {
  const p = P;
  p.inv -= dt; p.dashCd -= dt; p.dashCd2 -= dt; p.buf -= dt; p.sbuf -= dt; p.sinceHit += dt; p.stealCd -= dt;
  p.atkLock -= dt; if (state === 'play') { p.spcCd -= dt; heroTick(dt); }
  p.burst = (p.burst || 0) * Math.exp(-dt / 1.6); p.spcDeny = Math.max(0, (p.spcDeny || 0) - dt);
  // back from the level-up cards or the boss chest: 1s of safety (the sprite blinks) and the crowd is pushed back a step
  if (p.menuBack && state === 'play') {
    p.menuBack = false; p.inv = Math.max(p.inv, 1);
    for (const e of enemies) {
      if (e.dead) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
      if (d < 170) { e.kx = dx / d * 520 / Math.sqrt(e.mass); e.ky = dy / d * 380 / Math.sqrt(e.mass); if (!e.boss) e.atk = 0; }
    }
  }
  const spd = 1 + p.st.spd;
  if (p.regen > 0 && state === 'play') healP(p.regen * dt);
  p.x += p.kx * dt; p.y += p.ky * dt; p.kx *= Math.exp(-10 * dt); p.ky *= Math.exp(-10 * dt);
  let ix = (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0);
  let iy = (down('KeyS', 'ArrowDown') ? 1 : 0) - (down('KeyW', 'ArrowUp') ? 1 : 0);
  // touch stick (01b_touch.js): the analog direction replaces the 8 key directions
  if (TOUCH.ax || TOUCH.ay) { ix = TOUCH.ax; iy = TOUCH.ay; }
  if (state === 'play') {
    if (ix || iy) p.mvT = time;   // for the one attack that hits whoever moves (05c_elders.js still)
    // a tap is remembered for a moment; held down, the next swing follows as early as it can, whatever the weapon and the hero (user, 2026-12-29)
    if (hit('KeyJ', 'KeyZ', 'Mouse0')) p.buf = 0.28;
    else if (down('KeyJ', 'KeyZ', 'Mouse0')) p.buf = Math.max(p.buf, 0.05);
    if (hit('KeyL', 'KeyC', 'Space', 'Mouse2')) {
      p.sbuf = 0.3;
      // not ready: the HUD gauge shakes and a short dull click plays
      if ((p.gauge < 100 || p.spcCd > 0) && p.state !== 'special' && !p.spcDeny) { p.spcDeny = 0.35; SFX.deny(); }
    }
    if (hit('KeyK', 'KeyX', 'ShiftLeft', 'ShiftRight') && (p.dashCd <= 0 || twoDash(p) && p.dashCd2 <= 0) && p.state !== 'special') { if (p.state === 'sande' && wRun && !wRun.end) sandeMore(); else startDash(ix, iy); }
    if (p.sbuf > 0 && p.gauge >= 100 && p.state !== 'special') startSpecial(ix, iy);
    if (isMail() && hit('KeyT')) toggleFin3();
  }
  switch (p.state) {
    case 'idle': case 'move': {
      if (p.buf > 0 && p.atkLock <= 0) { startAttack(firstStep(), ix, iy); break; }
      if (ix || iy) {
        const l = Math.hypot(ix, iy), sp = 300 * spd;
        p.x += ix / l * sp * dt; p.y += iy / l * sp * 0.78 * dt;
        if (ix) p.face = Math.sign(ix);
        p.dir = moveDir(ix, iy, p.state === 'move' ? p.dir : null);
        if (p.state !== 'move') { p.state = 'move'; p.runT = 0; }
        p.runT = (p.runT + dt / RUN_CYCLE) % 1;
        p.dustT -= dt;
        if (p.dustT <= 0) { p.dustT = 0.13; parts.push({ t: 'dust', x: p.x - ix / l * 10, y: p.y, r: rand(4, 8), life: 0.35, max: 0.35, vx: -ix / l * 40, vy: -iy / l * 25 + rand(-8, 8) }); }
      } else if (p.state !== 'idle') toIdle(p);
      break;
    }
    case 'hurt':
      p.hurtT -= dt;
      if (p.hurtT <= 0) toIdle(p);
      break;
    case 'attack': case 'special': {
      const def = p.def;
      if (p.lungeT > 0) {
        p.lungeT -= dt;
        p.x += p.ax * p.lungeV * dt; p.y += p.ay * p.lungeV * 0.78 * dt;
        if (p.state === 'special') { p.ghostT -= dt; if (p.ghostT <= 0) { p.ghostT = 0.025; const [anim, fi] = atkFrame(p, def.frames[p.fi]); ghosts.push({ anim, fi, x: p.x, y: p.y, face: p.face, life: 0.3, max: 0.3 }); } }
      } else if (p.state === 'attack' && (ix || iy)) {
        const l = Math.hypot(ix, iy), sp = (p.shoots ? 235 : p.hitDone ? 130 : 60) * spd;
        p.x += ix / l * sp * dt; p.y += iy / l * sp * 0.78 * dt;
      }
      const next = p.state === 'attack' ? nextSwing(p) : -1;
      if (next >= 0 && p.buf > 0 && p.hitDone && p.sinceHit > 0.05) { startAttack(next, ix, iy); break; }
      // recovery can be cancelled into running once the last hit of the swing is out
      // (the finisher's recovery still applies: you can move, but not start a new combo yet)
      if (p.state === 'attack' && (p.buf <= 0 || next < 0) && (ix || iy) && p.lungeT <= 0 && p.hitDone && p.sinceHit > 0.09
          && !Object.keys(def.hits).some(k => +k > p.fi)) { if (next < 0) comboRecover(p); toIdle(p); break; }
      p.ft += dt * (p.state === 'attack' ? 1 + aspdEff(p) : 1);
      while (p.fi < def.frames.length && p.ft >= def.frames[p.fi][2]) {
        p.ft -= def.frames[p.fi][2]; p.fi++;
        if (p.fi < def.frames.length) enterFrame(p, p.fi);
      }
      if (p.fi >= def.frames.length) {
        if (p.state === 'attack' && next < 0) { comboRecover(p); toIdle(p); }
        else if (p.state === 'attack' && p.buf > 0) startAttack(next, ix, iy);
        else toIdle(p);
      }
      break;
    }
    case 'sande': sandeMove(p, dt); break;   // david's weapon (10c_gacha.js)
    case 'dash': {
      p.dashT -= dt;
      p.x += p.dx * 1050 * dt; p.y += p.dy * 820 * dt;
      if ((p.sk.dash || p.dashSlash) && p.dashHit) {
        const dh = { dmg: Math.max(skVal('dash'), p.dashSlash), kb: 300, radius: 1, stop: 0, gauge: 1, skill: true, src: 'dash' };
        for (const e of enemies) {
          if (e.dead || p.dashHit.has(e) || Math.hypot(e.x - p.x, (e.y - p.y) * 1.4) > 60 * areaMul() + e.r) continue;
          p.dashHit.add(e); damageEnemy(e, dh);
          spawnFx('fx_slashH', e.x, e.y - 40, p.face, 0.16, 0.6 * areaMul(), { rt: true, rot: rand(-0.4, 0.4) });
        }
      }
      p.ghostT -= dt;
      if (p.ghostT <= 0) { p.ghostT = 0.022; const [anim, fi] = playerFrame(); ghosts.push({ anim, fi, x: p.x, y: p.y, face: p.face, life: 0.25, max: 0.25 }); }
      if (p.dashT <= 0) { if (p.buf > 0 && p.atkLock <= 0) startAttack(firstStep(), ix, iy); else toIdle(p); }
      break;
    }
  }
  p.x = clamp(p.x, 40, ARENA.w - 40); p.y = clamp(p.y, 60, ARENA.h - 20);
}
const dashFrame = p => Math.min(3, ((1 - p.dashT / 0.2) * 4) | 0);
function playerFrame() {
  const p = P;
  switch (p.state) {
    case 'attack': case 'special': { return atkFrame(p, p.def.frames[Math.min(p.fi, p.def.frames.length - 1)]); }
    // the dash is drawn from the side only: any other direction holds a stride of that direction's run
    case 'dash': { const an = dirAnim('run', p.dir); return an === 'run' ? ['dash', dashFrame(p)] : [an, 1]; }
    case 'sande': return wRun && wRun.pose ? ['atk3', 4] : wRun && wRun.slash ? ['atk2', 2] : ['dash', 2];
    case 'move': return runFrame(p);
    case 'hurt': return ['hurt', Math.min(2, ((1 - p.hurtT / 0.26) * 3) | 0)];
    case 'dead': return ['death', Math.min(NF('death') - 1, (p.deathT / 1.1 * NF('death')) | 0)];
    default: {
      const an = dirAnim('idle', p.dir);
      return an === 'idle' ? ['idle', ((time * 8) | 0) % NF('idle')] : [an, ((time * 2.7) | 0) % NF(heroPre() + an)];
    }
  }
}

// ================================================================ misc updates
function updateParts(dt) {
  for (const q of parts) {
    q.life -= dt;
    switch (q.t) {
      case 'spark': q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= Math.exp(-7 * dt); q.vy = q.vy * Math.exp(-7 * dt) + 600 * dt; break;
      case 'blood': case 'chunk':
        q.x += q.vx * dt; q.y += q.vy * dt; q.vz -= 1400 * dt; q.z += q.vz * dt;
        if (q.z <= 0) {
          if (q.t === 'blood') { stampDrop(q.x, q.y, q.r * 1.6, q.c); q.life = 0; }
          else { q.z = 0; q.vz *= -0.3; q.vx *= 0.5; q.vy *= 0.5; }
        }
        break;
      case 'dust': q.x += q.vx * dt; q.y += q.vy * dt; q.r += 18 * dt; break;
    }
  }
  parts = parts.filter(q => q.life > 0);
  if (parts.length > 2000) parts.splice(0, parts.length - 2000);
  for (const g of ghosts) g.life -= dt;
  ghosts = ghosts.filter(g => g.life > 0);
  for (const n of nums) { n.life -= dt; n.y += n.vy * dt; n.vy *= Math.exp(-5 * dt); }
  nums = nums.filter(n => n.life > 0);
  // blood on the floor fades out (half-life ~8s) so late waves do not paint the whole arena red
  if (dctx && !SIM && (decalFadeT -= dt) <= 0) {
    decalFadeT = 1;
    dctx.globalCompositeOperation = 'destination-out'; dctx.fillStyle = 'rgba(0,0,0,0.08)';
    dctx.fillRect(0, 0, decal.width, decal.height); dctx.globalCompositeOperation = 'source-over';
  }
}
let decalFadeT = 1;
function updateProjs(dt) {
  for (const pr of projs) {
    pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
    if (Math.random() < 0.4) parts.push({ t: 'spark', x: pr.x - pr.vx * 0.05, y: pr.y - pr.z, vx: rand(-30, 30), vy: rand(-30, 30), life: 0.2, max: 0.2, c: '#fa6a0a', w: 2 });   // ember trail (the bolt is fire-coloured now)
    if (pr.back) shotHome(pr, dt);   // cut down and on its way home (10l_ledger.js)
    else if (Math.hypot(pr.x - P.x, (pr.y - P.y) * 1.4) < 26) { if (hurtPlayer(pr.dmg || 7, pr.x, pr.own)) pr.dead = true; }
    if (pr.life <= 0 || pr.x < 0 || pr.x > ARENA.w || pr.y < 0 || pr.y > ARENA.h) pr.dead = true;
  }
  projs = projs.filter(p => !p.dead);
}
function updateOrbs(dt) {
  if (dz('noOrb')) orbs = [];
  for (const o of orbs) {
    o.life -= dt; o.vz -= 900 * dt; o.z += o.vz * dt;
    if (o.z < 18) { o.z = 18; o.vz = Math.abs(o.vz) > 80 ? -o.vz * 0.4 : 0; }
    const dx = P.x - o.x, dy = P.y - o.y, d = Math.hypot(dx, dy);
    if (d < 160 && state === 'play') { o.x += dx / d * 420 * dt; o.y += dy / d * 420 * dt; }
    if (d < 28 && state === 'play') {
      o.life = 0; healP(o.heal); SFX.orb();
      nums.push({ x: P.x, y: P.y - 130, v: '+' + o.heal, crit: false, heal: true, life: 0.9, max: 0.9, vy: -120 });
      parts.push({ t: 'glow', x: P.x, y: P.y - 50, r: 90, life: 0.3, max: 0.3, c: '255,60,100' });
    }
  }
  orbs = orbs.filter(o => o.life > 0);
}
function updateEmbers(dt) {
  while (embers.length < 70) embers.push({ x: rand(0, W), y: rand(0, H), vy: rand(-40, -12), vx: rand(-10, 10), s: rand(1, 2.5), ph: rand(0, 6), a: rand(0.2, 0.7) });
  for (const e of embers) {
    e.x += (e.vx + Math.sin(time + e.ph) * 12) * dt; e.y += e.vy * dt;
    if (e.y < -10) { e.y = H + 10; e.x = rand(0, W); }
  }
}
function gameOver() {
  state = 'over'; overT = 0;
  slowT = 1.2; slowScale = 0.2; flashT = 0.2;
  P.state = 'dead'; P.deathT = 0;
  addShake(16); SFX.die();
  writeCause(P.gaveUp ? 'quit' : 'dead'); buildTally();
}
// blood = (score·√score + wave·wave + boss·bosses + min(combo, 500)·combo + WIN.bonus if won) × (1+greed) × (1+0.15·curse); skipped (start-wave) waves pay half
// doubled and more on 2026-12-28 (user: more blood): the shop took over 30 runs, long after the last weapon; now about 18
const BLOOD = { score: 2.4, wave: 12, boss: 80, combo: 0.2 };
function buildTally() {
  const items = [
    // square root: combo multipliers make late scores explode, so score blood grows slower than score
    ['점수', score.toLocaleString(), Math.floor(BLOOD.score * Math.sqrt(score))],
    ['도달 웨이브', run.skipped ? `${wave}, 건너뛴 ${run.skipped}웨이브는 ${run.free ? '없음' : '절반'}` : `${wave}`, Math.round(BLOOD.wave * (wave - run.skipped * (run.free ? 1 : 0.5)))],
    ['보스 처치', `${run.bossKills}`, BLOOD.boss * run.bossKills],
    ...(run.win ? [['승리', fmtClock(run.winT), WIN.bonus]] : []),
    ...(run.extra || []),
    ['최고 콤보', bestCombo.toLocaleString(), Math.floor(Math.min(bestCombo, 500) * BLOOD.combo)],
  ];
  const base = items.reduce((s, i) => s + i[2], 0), greed = M('greed'), curse = run.curse;
  const mults = [];
  if (greed) mults.push(['탐욕', `+${Math.round(greed * 100)}%`]);
  if (curse) mults.push([`저주 ${curse}단계`, `+${Math.round(15 * curse)}%`]);
  const total = Math.round(base * (1 + greed) * (1 + 0.15 * curse));
  const rec = !run.free && (wave > SAVE.best.wave || score > SAVE.best.score);
  SAVE.blood += total;
  gachaPayout(); boneSettle();   // 10m_bones.js
  const hlv = heroPay(wave - run.skipped);
  if (!run.free) SAVE.best = { ...SAVE.best, wave: Math.max(SAVE.best.wave, wave), score: Math.max(SAVE.best.score, score), combo: Math.max(SAVE.best.combo, bestCombo) };
  keepDrop();   // settled here: nothing left to pay on the next visit (10k_keep.js)
  const T = SAVE.totals; T.runs++; if (!run.test) { T.bosses += run.bossKills; T.brutes += run.brutes; T.kills += kills; } ledgerPay();   // the test setup counts for nothing
  persist();
  const rowsEnd = 0.35 * (items.length + mults.length);
  tally = { items, mults, total, rec, win: !!run.win, t: -1.4, rowsEnd, hlv, end: rowsEnd + 1.2, afford: affordCount(), counted: 0, ticks: 0 };
}
