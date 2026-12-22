"use strict";
// ================================================================ skills (6 slots, Lv1-5, evolve from a boss chest)
// evoCard = the stat card that must be taken 3 times, with the skill at Lv5, for the chest to evolve it
// desc(lv) shows the numbers of that level, so two levels of one skill never read the same
// level tables, Lv1-Lv5 (index 0-4). A level moves one or two numbers and leaves the rest, the way Vampire Survivors'
// weapon levels do (the sword wave gets a 2nd shot at Lv3, the lightning strikes every second from Lv4), instead of every
// number creeping up a little each level. n = count, dmg = damage, iv = seconds between strikes, ch = chance, r = radius
const SKL = {
  wave:   { n: [1, 1, 2, 2, 3], dmg: [14, 18, 18, 20, 20], pierce: [2, 2, 3, 5, 99], evoDmg: 18 },
  scythe: { n: [1, 2, 2, 3, 4], dmg: [8, 8, 11, 11, 14], r: [95, 95, 130, 130, 140] },
  bolt:   { iv: [2, 2, 2, 1, 1], n: [1, 1, 2, 2, 4], dmg: [30, 40, 40, 45, 55] },
  exec:   { pct: [0.08, 0.10, 0.12, 0.15, 0.18] },
  boom:   { ch: [0.10, 0.15, 0.20, 0.25, 0.35], dmg: [22, 22, 30, 32, 38] },
  clone:  { mul: [0.30, 0.40, 0.50, 0.65, 0.65] },   // Lv5: a 2nd clone
  dash:   { dmg: [15, 20, 25, 32, 42] },
  pool:   { ch: [0.25, 0.35, 0.35, 0.40, 0.45], dmg: [5, 5, 7, 8, 9], r: [55, 60, 70, 70, 90] },   // dmg every 0.4s
  ring:   { dmg: [30, 35, 50, 60, 70] },
  hunter: { pct: [0.15, 0.25, 0.30, 0.40, 0.50] },
};
const pctS = v => Math.round(v * 100);
const SKILLS = [
  { id: 'wave', name: '초승달 검기', ic: '≋', evoCard: 'aspd', evoName: '폭풍 검기', evoDesc: '모든 베기가 검기를 날립니다.',
    desc: lv => `3타에 검기를 ${SKL.wave.n[lv - 1]}발 날립니다.\n피해 ${SKL.wave.dmg[lv - 1]}, 관통 ${lv >= 5 ? '무한' : SKL.wave.pierce[lv - 1]}` },
  { id: 'scythe', name: '회전 낫', ic: '☽', evoCard: 'area', evoName: '사신의 원무', evoDesc: '낫이 8개로 늘고 적을 벨 때 가끔 체력을 회복합니다.',
    desc: lv => `낫 ${SKL.scythe.n[lv - 1]}개가 ${lv >= 3 ? '넓게 ' : ''}주위를 돕니다.\n피해 ${SKL.scythe.dmg[lv - 1]}` },
  { id: 'bolt', name: '붉은 번개', ic: 'ϟ', evoCard: 'crit', evoName: '심판의 번개', evoDesc: '0.7초마다 번개가 적 5명을 칩니다. 번개는 모두 치명타입니다.',
    desc: lv => `${SKL.bolt.iv[lv - 1]}초마다 번개가 적 ${SKL.bolt.n[lv - 1]}명을 칩니다.\n피해 ${SKL.bolt.dmg[lv - 1]}` },
  { id: 'exec', name: '단두대', ic: '☠', evoCard: 'critDmg', evoName: '공개 처형', evoDesc: '처형한 적이 터지며 주변 적도 휘말립니다.',
    desc: lv => `보스가 아닌 적은 체력이 ${pctS(SKL.exec.pct[lv - 1])}% 이하면 즉사합니다.` },
  { id: 'boom', name: '시체 폭발', ic: '✹', evoCard: 'heat', evoName: '화약고', evoDesc: '콤보가 50 이상이면 처치한 적이 모두 폭발합니다.',
    desc: lv => `${pctS(SKL.boom.ch[lv - 1])}% 확률로 시체가 ${lv >= 5 ? '연쇄 ' : ''}폭발합니다.\n피해 ${SKL.boom.dmg[lv - 1]}` },
  { id: 'clone', name: '도플갱어', ic: '◐', evoCard: 'comboT', evoName: '거울의 방', evoDesc: '분신 셋이 본체와 같은 위력으로 공격합니다.',
    desc: lv => `분신${lv >= 5 ? ' 둘' : ''}이 함께 베어 ${pctS(SKL.clone.mul[lv - 1])}%의 피해를 줍니다.` },
  { id: 'dash', name: '대시 베기', ic: '➶', evoCard: 'spd', evoName: '제비 베기', evoDesc: '대시가 2회까지 충전됩니다.',
    desc: lv => `대시로 지나가며 적을 벱니다.\n피해 ${SKL.dash.dmg[lv - 1]}${lv >= 5 ? ', 대시 쿨타임 -30%' : ''}` },
  { id: 'pool', name: '썩은 웅덩이', ic: '◍', evoCard: 'steal', evoName: '거머리 늪', evoDesc: '웅덩이가 두 배로 커지고 그 위에 서 있으면 체력이 찹니다.',
    desc: lv => `${pctS(SKL.pool.ch[lv - 1])}% 확률로 시체가 웅덩이가 됩니다.\n초당 피해 ${Math.round(SKL.pool.dmg[lv - 1] * 2.5)}${lv >= 5 ? ', 둔화 50%' : ''}` },
  { id: 'ring', name: '가시 화관', ic: '⊚', evoCard: 'armor', evoName: '가시 갑주', evoDesc: '맞지 않아도 3초마다 충격파가 터집니다.',
    desc: lv => `맞으면 ${lv >= 5 ? '충격파가 3번' : '주변에 충격파가'} 터집니다.\n피해 ${SKL.ring.dmg[lv - 1]}` },
  { id: 'hunter', name: '거인 사냥꾼', ic: '♛', evoCard: 'rage', evoName: '왕 사냥꾼', evoDesc: '필살기 게이지가 차면 필살기가 저절로 나갑니다.',
    desc: lv => `보스와 엘리트에게 주는 피해 +${pctS(SKL.hunter.pct[lv - 1])}%` },
];
const SK_BY = Object.fromEntries(SKILLS.map(s => [s.id, s]));
const lvAt = (arr, id) => { const s = P.sk[id]; return s ? arr[s.lv - 1] : 0; };
function skVal(id) {
  if (id === 'exec') return lvAt(SKL.exec.pct, id);
  if (id === 'hunter') return lvAt(SKL.hunter.pct, id);
  if (id === 'dash') return lvAt(SKL.dash.dmg, id);
  return 0;
}
function addSkill(id, n) {
  const p = P;
  if (!p.sk[id]) { p.sk[id] = { lv: 0, evo: false }; p.skOrder.push(id); }
  p.sk[id].lv = Math.min(5, p.sk[id].lv + n);
}
const canEvolve = s => { const o = P.sk[s.id]; return o && o.lv >= 5 && !o.evo && (P.cnt[s.evoCard] || 0) >= 3; };
function fireWave(wv) {
  const n = wv.evo ? 1 : SKL.wave.n[wv.lv - 1];
  const base = Math.atan2(P.ay, P.ax);
  for (let i = 0; i < n; i++) {
    const a = base + (i - (n - 1) / 2) * 0.22;
    shots.push({ x: P.x + Math.cos(a) * 40, y: P.y + Math.sin(a) * 30, vx: Math.cos(a) * 950, vy: Math.sin(a) * 950 * 0.75, life: 0.6, max: 0.6,
      pierce: wv.evo ? 99 : SKL.wave.pierce[wv.lv - 1], hits: new Set(), dmg: wv.evo ? SKL.wave.evoDmg : SKL.wave.dmg[wv.lv - 1] });
  }
  SFX.swing(1.6);
}
function onKillSkills(e, h) {
  const p = P;
  const bm = p.sk.boom;
  if (bm && (h.depth || 0) < (bm.lv >= 5 ? 4 : 1) && booms.length < 30) {
    const ch = bm.evo && combo >= 50 ? 1 : SKL.boom.ch[bm.lv - 1];
    if (Math.random() < ch) booms.push({ x: e.x, y: e.y, t: 0.08, depth: (h.depth || 0) + 1, r: 110, dmg: SKL.boom.dmg[bm.lv - 1] });
  }
  const pl = p.sk.pool;
  if (pl && pools.length < 24 && Math.random() < SKL.pool.ch[pl.lv - 1]) {
    pools.push({ x: e.x, y: e.y, r: SKL.pool.r[pl.lv - 1] * (pl.evo ? 2 : 1) * (1 + p.st.area), t: 3, max: 3, tick: 0, dmg: SKL.pool.dmg[pl.lv - 1] });
  }
}
const scytheCount = () => { const s = P.sk.scythe; return s ? s.evo ? 8 : SKL.scythe.n[s.lv - 1] : 0; };
const scytheR = () => { const s = P.sk.scythe; return (s.evo ? 150 : SKL.scythe.r[s.lv - 1]) * (1 + P.st.area); };
function scythePos(i, n) {
  const a = time * 3.6 + i * Math.PI * 2 / n, R = scytheR();
  return [P.x + Math.cos(a) * R, P.y + Math.sin(a) * R * 0.6, a];
}
function strikeRing(r, dmg) {
  const h = { dmg, kb: 650, radius: 1, stop: 0, gauge: 0, skill: true };
  const R = r * (1 + P.st.area);
  spawnFx('fx_ring', P.x, P.y, 1, 0.4, R * 2 / 150, { rt: true });
  parts.push({ t: 'glow', x: P.x, y: P.y - 40, r: R, life: 0.25, max: 0.25, c: '255,60,90' });
  for (const e of enemies) if (!e.dead && Math.hypot(e.x - P.x, (e.y - P.y) * 1.4) < R + e.r) damageEnemy(e, h);
  SFX.slam();
}
function updateSkills(dt) {
  const p = P;
  if (state !== 'play') return;
  // screen clear: 30+ kills in one special = extra hitstop and a kill count
  if (p.state !== 'special' && p.spK) {
    if (p.spK >= 30) {
      freeze = Math.max(freeze, 0.12); addShake(16); flashT = Math.max(flashT, 0.15);
      nums.push({ x: p.x, y: p.y - 170, txt: `×${p.spK}`, life: 1.4, max: 1.4, vy: -40, col: '#ff2a4a', size: 72 });
      SFX.massKill();
    }
    p.spK = 0;
  }
  // flying sword waves
  for (const s of shots) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    for (const e of enemies) {
      if (e.dead || s.hits.has(e) || Math.hypot(e.x - s.x, (e.y - s.y) * 1.4) > e.r + 34) continue;
      s.hits.add(e); damageEnemy(e, { dmg: s.dmg, kb: 260, stop: 0, gauge: 0.5, skill: true }, { x: s.x, y: s.y, ax: s.vx / 950, ay: s.vy / 712 });
      if (s.hits.size >= s.pierce) { s.life = 0; break; }
    }
  }
  shots = shots.filter(s => s.life > 0);
  // orbiting scythes
  const n = scytheCount();
  if (n) {
    const lvl = p.sk.scythe.lv, h = { dmg: SKL.scythe.dmg[lvl - 1], kb: 220, radius: 1, stop: 0, gauge: 0.3, skill: true };
    for (let i = 0; i < n; i++) {
      const [sx, sy] = scythePos(i, n);
      for (const e of enemies) {
        if (e.dead || (e.scyT || 0) > time || Math.hypot(e.x - sx, (e.y - sy) * 1.4) > e.r + 30) continue;
        e.scyT = time + 0.35;
        damageEnemy(e, h, { x: sx, y: sy, ax: 0, ay: 0 });
        if (p.sk.scythe.evo && Math.random() < 0.15 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 1);
      }
    }
  }
  // blood lightning
  const bl = p.sk.bolt;
  if (bl && (p.boltT -= dt) <= 0) {
    p.boltT = bl.evo ? 0.7 : SKL.bolt.iv[bl.lv - 1];
    const cnt = bl.evo ? 5 : SKL.bolt.n[bl.lv - 1];
    const near = enemies.filter(e => !e.dead && e.spawnT <= 0 && Math.abs(e.x - p.x) < 620 && Math.abs(e.y - p.y) < 380);
    for (let i = 0; i < cnt && near.length; i++) {
      const e = near.splice((Math.random() * near.length) | 0, 1)[0];
      parts.push({ t: 'bolt', x: e.x, y: hitY(e), life: 0.22, max: 0.22, seed: Math.random() * 1000 });
      spawnFx('fx_burst', e.x, hitY(e), 1, 0.3, 0.55, { rt: true });
      damageEnemy(e, { dmg: SKL.bolt.dmg[bl.lv - 1], kb: 120, radius: 1, stop: 0, gauge: 0.5, skill: true, forceCrit: bl.evo }, { x: e.x, y: e.y - 1, ax: 0, ay: 0 });
    }
    if (cnt) SFX.bolt();
  }
  // explosions (queued so chains ripple outward)
  for (const b of booms) b.t -= dt;
  const go = booms.filter(b => b.t <= 0);
  booms = booms.filter(b => b.t > 0);
  for (const b of go) {
    const R = b.r * (1 + p.st.area);
    if (ATLAS.sk_boom) spawnFx('sk_boom', b.x, b.y - 30, 1, 0.45, R * 2.2 / ATLAS.sk_boom[0][2], { rt: true });
    else spawnFx('fx_burst', b.x, b.y - 30, 1, 0.45, R / 70, { rt: true });
    parts.push({ t: 'glow', x: b.x, y: b.y - 30, r: R * 1.2, life: 0.25, max: 0.25, c: '255,120,60' });
    addShake(5); SFX.slam();
    const h = { dmg: b.dmg, kb: 450, radius: 1, stop: 0, gauge: 0.5, skill: true, depth: b.depth };
    for (const e of enemies) if (!e.dead && Math.hypot(e.x - b.x, (e.y - b.y) * 1.4) < R + e.r) damageEnemy(e, h, { x: b.x, y: b.y, ax: 0, ay: 0 });
  }
  // blood pools
  for (const pl of pools) {
    pl.t -= dt; pl.tick -= dt;
    const slow = p.sk.pool && (p.sk.pool.lv >= 5 || p.sk.pool.evo);
    if (pl.tick <= 0) {
      pl.tick = 0.4;
      for (const e of enemies) if (!e.dead && Math.hypot(e.x - pl.x, (e.y - pl.y) * 1.6) < pl.r + e.r * 0.5) {
        damageEnemy(e, { dmg: pl.dmg, kb: 0, radius: 1, stop: 0, gauge: 0.2, skill: true }, { x: pl.x, y: pl.y, ax: 0, ay: 0 });
        if (slow) e.slowT = 0.5;
      }
      if (p.sk.pool && p.sk.pool.evo && Math.hypot(p.x - pl.x, (p.y - pl.y) * 1.6) < pl.r) p.hp = Math.min(p.maxHp, p.hp + 1);
    }
  }
  pools = pools.filter(pl => pl.t > 0);
  // shadow clones
  for (const c of cloneQ) c.t -= dt;
  for (const c of cloneQ.filter(c => c.t <= 0)) {
    ghosts.push({ anim: c.anim, fi: c.fi, x: c.o.x, y: c.o.y, face: c.face, life: 0.35, max: 0.35 });
    doHit(c.h, c.o, c.mul);
    SFX.swing(1.3);
  }
  cloneQ = cloneQ.filter(c => c.t > 0);
  // counter rings, thorn armour pulses
  const rg = p.sk.ring;
  for (const r of ringQ) r.t -= dt;
  for (const r of ringQ.filter(r => r.t <= 0)) strikeRing(rg && rg.evo ? 230 : 170, rg ? SKL.ring.dmg[rg.lv - 1] : 30);
  ringQ = ringQ.filter(r => r.t > 0);
  if (rg && rg.evo && (p.thornT -= dt) <= 0) { p.thornT = 3; strikeRing(200, 50); }
  // executioner (evolved hunter): special fires itself when the gauge is full
  if (p.sk.hunter && p.sk.hunter.evo && p.gauge >= 100 && p.spcCd <= 0 && (p.state === 'idle' || p.state === 'move' || p.state === 'attack')) startSpecial(0, 0);
  // boss chests
  for (const c of chests) {
    c.t += dt; c.vz -= 1200 * dt; c.z = Math.max(0, c.z + c.vz * dt); if (c.z === 0) c.vz = 0;
    if (c.t > 0.8 && Math.hypot(c.x - p.x, (c.y - p.y) * 1.4) < 50) { c.open = true; openChest(); }
  }
  chests = chests.filter(c => !c.open);
}
function drawScythes() {
  const n = scytheCount();
  if (!n) return;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const [sx, sy] = scythePos(i, n), y = sy - 40, spin = time * 14 + i;
    if (ATLAS.sk_scythe) {
      const f = ATLAS.sk_scythe;
      drawA(atlasImg, 'sk_scythe', ((time * 16 + i * 2) | 0) % f.length, sx, y, 1, { s: 64 / Math.max(f[0][2], f[0][3]), alpha: optVal('fx') });
      continue;
    }
    ctx.save(); ctx.translate(sx, y); ctx.rotate(spin);
    ctx.fillStyle = 'rgba(255,40,70,0.25)'; ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();
    ctx.lineCap = 'round';
    ctx.lineWidth = 7; ctx.strokeStyle = '#ff2a4a'; ctx.beginPath(); ctx.arc(0, 0, 20, -0.2, Math.PI * 1.1); ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = '#ffd0da'; ctx.beginPath(); ctx.arc(0, 0, 20, 0.2, Math.PI * 0.9); ctx.stroke();
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'source-over';
}
function drawSkillGround() {
  for (const pl of pools) {
    const a = Math.min(1, pl.t / 0.5) * Math.min(1, (pl.max - pl.t) / 0.15);
    if (ATLAS.sk_pool) {
      const f = ATLAS.sk_pool;
      drawA(atlasImg, 'sk_pool', ((time * 8 + pl.x) | 0) % f.length, pl.x, pl.y, 1, { s: pl.r * 2.2 / f[0][2], alpha: a * 0.9 });
      continue;
    }
    // no sprite: two flat blood discs on the floor grid
    pxEllipse(pl.x, pl.y, pl.r, pl.r * 0.6, `rgba(115,23,45,${0.5 * a})`, ATLAS_PX);
    pxEllipse(pl.x, pl.y, pl.r * 0.7, pl.r * 0.42, `rgba(180,32,42,${0.4 * a})`, ATLAS_PX);
  }
}
function drawShots() {
  ctx.globalCompositeOperation = 'lighter';
  for (const s of shots) {
    const a = Math.min(1, s.life / 0.15);
    if (ATLAS.sk_wave) {
      const f = ATLAS.sk_wave, i = Math.min(f.length - 1, ((1 - s.life / s.max) * f.length) | 0);
      drawA(atlasImg, 'sk_wave', i, s.x, s.y - 40, 1, { s: 120 / f[0][2], rot: Math.atan2(s.vy, s.vx), alpha: a * optVal('fx') });
    } else drawA(atlasImg, 'fx_slashH', 2, s.x, s.y - 40, 1, { s: 0.75, rot: Math.atan2(s.vy, s.vx), alpha: a });
  }
  ctx.globalCompositeOperation = 'source-over';
}
function drawChest(c) {
  // bobs one texel up and down in steps; a flat gold pool under it switches between two sizes
  const T = ATLAS_PX, y = c.y - c.z, bob = blink(2) ? 0 : -T, big = blink(3);
  pxEllipse(c.x, c.y, 34, 10, 'rgba(0,0,0,0.45)', T);
  ctx.globalCompositeOperation = 'lighter';
  pxEllipse(c.x, y - 30, big ? 76 : 70, big ? 60 : 56, 'rgba(219,164,99,0.08)', T);
  pxEllipse(c.x, y - 30, big ? 46 : 42, big ? 38 : 34, 'rgba(255,213,65,0.1)', T);
  ctx.globalCompositeOperation = 'source-over';
  if (ATLAS.it_chest) { drawA(atlasImg, 'it_chest', 0, c.x, y + bob, 1, { s: c.t < 0.8 ? 1.25 : 1 }); return; }
  const x0 = c.x - 30, y0 = y - 46 + bob;
  ctx.fillStyle = '#3a0a14'; ctx.fillRect(x0, y0 + 16, 60, 30);
  ctx.fillStyle = '#5c1020'; ctx.fillRect(x0 - 2, y0, 64, 18);
  ctx.fillStyle = '#ffcc33'; ctx.fillRect(x0 - 2, y0 + 15, 64, 4); ctx.fillRect(c.x - 5, y0 + 12, 10, 14);
  ctx.strokeStyle = '#120004'; ctx.lineWidth = 2; ctx.strokeRect(x0 - 2, y0, 64, 46);
}
// ---------------------------------------------------------------- boss chest roulette: 1 / 3 / 5 rewards (70 / 25 / 5 %)
function openChest() {
  for (const k in UIA) if (k.startsWith('chestr:')) delete UIA[k];
  const r = Math.random() * 100, n = r < 5 ? 5 : r < 30 ? 3 : 1;
  chestUI = { t: 0, n, idx: 0, acc: 0, step: 0.05, done: false, rewards: null, shown: 0, revealT: 0 };
  state = 'chest'; SFX.charge();
}
function chestRewards(n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const evo = SKILLS.find(s => canEvolve(s));
    if (evo) { P.sk[evo.id].evo = true; out.push({ kind: 'evo', title: `${evo.evoName}`, sub: `${evo.name} 진화.\n${evo.evoDesc}`, ic: evo.ic, id: evo.id }); continue; }
    const ups = P.skOrder.filter(id => P.sk[id].lv < 5);
    if (ups.length) {
      const id = pick(ups); addSkill(id, 1); const s = SK_BY[id];
      out.push({ kind: 'skill', title: `${s.name} Lv${P.sk[id].lv}`, sub: s.desc(P.sk[id].lv), ic: s.ic, id });
      continue;
    }
    const pool = CARDS.filter(c => !(c.cap != null && P.st[c.id] >= c.cap - 1e-9));
    const c = pick(pool), k = { c, r: Math.max(2, rollRarity()), kind: 'stat' };
    applyCard(k);
    out.push({ kind: 'stat', title: `${RAR[k.r].name} ${c.name}`, sub: c.fmt(cardVal(k)), ic: c.ic, id: c.id, r: k.r });
  }
  return out;
}
// why nothing evolved: the owned skill closest to its evolution and what it still lacks
// ('대시 베기 진화 조건: Lv3/5, 깃털 장화 1/3'), or null when there is nothing to say
function chestEvoMiss() {
  let best = null, bs = -1;
  for (const id of P.skOrder) {
    const o = P.sk[id], s = SK_BY[id];
    if (!o || o.evo) continue;
    const n = Math.min(3, P.cnt[s.evoCard] || 0), sc = o.lv + n * 2;
    if (sc > bs) { bs = sc; best = { s, lv: o.lv, n }; }
  }
  if (!best) return null;
  const card = CARDS.find(c => c.id === best.s.evoCard), lack = [];
  if (best.lv < 5) lack.push(`Lv${best.lv}/5`);
  if (best.n < 3) lack.push(`${card.name} ${best.n}/3`);
  return `${best.s.name} 진화 조건: ${lack.join(', ')}`;
}
function updateChest(dt) {
  const u = chestUI;
  u.t += dt;
  if (!u.done) {
    u.acc += dt;
    const k = Math.min(1, u.t / 1.8);
    u.step = 0.05 + 0.3 * k * k;
    if (u.acc >= u.step) { u.acc = 0; u.idx = (u.idx + 1) % 3; SFX.card(0); }
    const target = [1, 3, 5].indexOf(u.n);
    if (u.t > 1.8 && u.idx === target) { u.done = true; u.rewards = chestRewards(u.n); u.miss = u.rewards.some(r => r.kind === 'evo') ? null : chestEvoMiss(); u.revealT = 0.3; SFX.lvl(); flashT = 0.12; }
    return;
  }
  if (u.shown < u.rewards.length) {
    u.revealT -= dt;
    if (u.revealT <= 0) {
      const rw = u.rewards[u.shown++]; u.revealT = 0.4;
      if (rw.kind === 'evo') { goldT = 1.2; SFX.card(4); addShake(10); } else SFX.card(rw.r || 2);
    }
    if ((typeof okHit === 'function' ? okHit('Enter', 'NumpadEnter', 'Space', 'Mouse0') : anyPressed())) { while (u.shown < u.rewards.length) { if (u.rewards[u.shown].kind === 'evo') goldT = 1.2; u.shown++; } }
    return;
  }
  if (u.revealT > -0.4) { u.revealT -= dt; return; }
  if ((typeof okHit === 'function' ? okHit : hit)('Enter', 'NumpadEnter', 'Space', 'Mouse0')) { chestUI = null; state = 'play'; P.inv = Math.max(P.inv, 0.6); P.buf = 0; P.sbuf = 0; }
}
function drawChestUI() {
  const u = chestUI;
  if (!u) return;
  ctx.fillStyle = 'rgba(6,6,8,0.8)'; ctx.fillRect(0, 0, W, H);
  // the chest at the centre top on a flat pool of light (brighter once it is open)
  const cx = W / 2, cy = 248;
  ctx.globalCompositeOperation = 'lighter';
  for (const [r, al] of [[180, 0.03], [110, 0.04]]) pxEllipse(cx, cy - 40, r, r * 0.8, `rgba(219,164,99,${al * (u.done ? 1.8 : 1)})`);
  ctx.globalCompositeOperation = 'source-over';
  if (ATLAS.it_chest) {
    const open = u.done && ATLAS.it_chest_open;
    // rattles 2px left and right while the numbers roll, then sits still (bigger by one step for a moment when it opens)
    const sh = u.done ? 0 : ((u.t * 20) | 0) % 2 ? 2 : -2, pop = u.done && u.t - 1.8 < 0.12 ? 2.25 : 2;
    drawA(atlasImg, open ? 'it_chest_open' : 'it_chest', 0, cx + sh, cy, 1, { s: pop });
  }
  // title: '보스 상자' (the name used on cards and the floor label)
  setFont(36, 700); ptext('보스 상자', cx, 74, PAL.candle, { align: 'center', out: PAL.ink, sh: PAL.candle0, k: 3 });
  // roulette: three boxed numbers, the one the roll is on has a gold frame (the winner blinks)
  [1, 3, 5].forEach((v, i) => {
    const on = u.idx === i, win = u.done && on, x = px2(cx + (i - 1) * 120), y = px2(cy + 66);
    const lit = win ? blink(4) : on;
    pframe(x - 36, y - 30, 72, 60, { edge: lit ? PAL.candle : PAL.iron, hi: lit ? PAL.flame : PAL.iron2, fill: on ? PAL.stone2 : PAL.ink2 });
    setFont(24, 700); ptext(`×${v}`, x, y + 9, win ? PAL.flame : on ? PAL.bone2 : PAL.iron2, { align: 'center', sh: PAL.ink });
  });
  // what the number means, under the medallions
  setFont(12, 400); ptext('멈춘 숫자만큼 보상을 받습니다.', cx, cy + 122, PAL.bone, { align: 'center', sh: PAL.ink });
  // rewards turn up one by one (no slide)
  if (u.done) u.rewards.slice(0, u.shown).forEach((rw, i) => {
    const y = px2(cy + 184 + i * (u.rewards.length >= 5 ? 54 : 60)), evo = rw.kind === 'evo';
    const col = evo ? PAL.flame : rw.kind === 'skill' ? PAL.blood2 : RAR[rw.r || 2].col;
    const rx = px2(cx - 300);
    pframe(rx, y - 26, 600, 54, { edge: evo ? PAL.candle : col, hi: evo ? PAL.flame : col, fill: evo ? PAL.stone2 : PAL.stone });
    well(rx + 10, y - 20, 44, 44);
    drawIcon(rw.id, rw.ic, rx + 32, y + 2, 36, col);
    setFont(15, 400); ptext(rw.title, rx + 66, y - 2, evo ? PAL.flame : PAL.bone2, { sh: PAL.ink });
    setFont(12, 400); ptext(rw.sub.replace(/\n/g, ' '), rx + 66, y + 17, PAL.bone);   // one row: the sentences side by side
    if (evo && ATLAS.w_evolution) drawWord('w_evolution', rx + 560, y + 8, 26, 'right');
  });
  // no evolution this time: say what was missing, between the caption and the rewards
  if (u.done && u.miss) { setFont(12, 700); ptext(u.miss, cx, cy + 144, PAL.blood3, { align: 'center', sh: PAL.ink }); }
  if (u.done && u.shown >= u.rewards.length && u.revealT <= -0.4) hintRow([['Enter', '계속']], W / 2, H - 28, 11);
}
