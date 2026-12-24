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
  exec:   { pct: [0.04, 0.05, 0.10, 0.15, 0.20] },
  boom:   { ch: [0.10, 0.15, 0.20, 0.25, 0.35], dmg: [22, 22, 30, 32, 38] },
  clone:  { mul: [0.30, 0.40, 0.50, 0.65, 0.65] },   // Lv5: a 2nd clone
  dash:   { dmg: [15, 20, 25, 32, 42] },
  pool:   { ch: [0.25, 0.35, 0.35, 0.40, 0.45], dmg: [5, 5, 7, 8, 9], r: [55, 60, 70, 70, 90] },   // dmg every 0.4s
  ring:   { dmg: [30, 35, 50, 60, 70] },
  hunter: { pct: [0.15, 0.25, 0.30, 0.40, 0.50] },
};
const pctS = v => Math.round(v * 100);
const SKILLS = [
  { id: 'wave', name: '초승달 검기', ic: '≋', evoCard: 'aspd', evoName: '폭풍 검기', evoDesc: `베기마다 검기가 나가 ${SKL.wave.evoDmg}의 피해로 모든 적을 꿰뚫는다.`,
    desc: lv => `피해 ${SKL.wave.dmg[lv - 1]}짜리 검기 ${SKL.wave.n[lv - 1]}발이 3타마다 날아가 ${lv >= 5 ? '모든 적을' : `적 ${SKL.wave.pierce[lv - 1]}명을`} 꿰뚫는다.` },
  { id: 'scythe', name: '회전 낫', ic: '☽', evoCard: 'area', evoName: '사신의 원무', evoDesc: '낫이 8개로 늘고 벨 때마다 15% 확률로 체력 1을 빨아들인다.',
    desc: lv => `낫 ${SKL.scythe.n[lv - 1]}개가 ${lv >= 3 ? '넓게 ' : ''}몸 주위를 돌며 닿는 적을 ${SKL.scythe.dmg[lv - 1]}씩 벤다.` },
  { id: 'bolt', name: '붉은 번개', ic: 'ϟ', evoCard: 'crit', evoName: '심판의 번개', evoDesc: '0.7초마다 적 5명에게 번개가 꽂히고 모든 번개가 치명타로 터진다.',
    desc: lv => `${SKL.bolt.iv[lv - 1]}초마다 적 ${SKL.bolt.n[lv - 1]}명을 붉은 번개로 내리쳐 ${SKL.bolt.dmg[lv - 1]}의 피해를 입힌다.` },
  { id: 'exec', name: '단두대', ic: '☠', evoCard: 'critDmg', evoName: '공개 처형', evoDesc: '목이 떨어진 적이 터지며 주변에 40의 피해를 흩뿌린다.',
    desc: lv => `보스가 아닌 적은 체력이 ${pctS(SKL.exec.pct[lv - 1])}% 이하로 떨어지면 바로 목을 친다.` },
  { id: 'boom', name: '시체 폭발', ic: '✹', evoCard: 'heat', evoName: '화약고', evoDesc: '콤보가 50을 넘으면 쓰러뜨린 적이 하나도 빠짐없이 터진다.',
    desc: lv => `쓰러뜨린 적이 ${pctS(SKL.boom.ch[lv - 1])}% 확률로 ${lv >= 5 ? '연달아 ' : ''}터져 주변을 ${SKL.boom.dmg[lv - 1]}의 피해로 덮친다.` },
  { id: 'clone', name: '도플갱어', ic: '◐', evoCard: 'comboT', evoName: '거울의 방', evoDesc: '분신이 셋으로 늘고 분신의 칼도 본체만큼 아프다.',
    desc: lv => `분신${lv >= 5 ? ' 둘' : ''}이 내 공격을 그대로 따라 하며 ${pctS(SKL.clone.mul[lv - 1])}%의 위력으로 벤다.` },
  { id: 'dash', name: '대시 베기', ic: '➶', evoCard: 'spd', evoName: '제비 베기', evoDesc: '대시를 2회까지 충전해 둔다.',
    desc: lv => lv >= 5 ? `대시 경로에 걸린 적을 ${SKL.dash.dmg[lv - 1]}의 피해로 가르고 쿨타임이 30% 줄어든다.` : `대시 경로에 걸린 적을 ${SKL.dash.dmg[lv - 1]}의 피해로 가른다.` },
  { id: 'pool', name: '썩은 웅덩이', ic: '◍', evoCard: 'steal', evoName: '거머리 늪', evoDesc: '웅덩이가 2배로 넓어지고 그 위에 서 있으면 체력이 찬다.',
    desc: lv => `적이 죽은 자리에 ${pctS(SKL.pool.ch[lv - 1])}% 확률로 ${lv >= 5 ? '50% 둔화 ' : ''}웅덩이가 남아 초당 ${Math.round(SKL.pool.dmg[lv - 1] * 2.5)}씩 녹인다.` },
  { id: 'ring', name: '가시 화관', ic: '⊚', evoCard: 'armor', evoName: '가시 갑주', evoDesc: '맞지 않아도 3초마다 충격파가 터져 50의 피해를 준다.',
    desc: lv => `맞으면 ${lv >= 5 ? '충격파를 3번' : '주변으로 충격파를'} 터뜨려 ${SKL.ring.dmg[lv - 1]}의 피해로 되갚는다.` },
  { id: 'hunter', name: '큰 놈 전문', ic: '♛', evoCard: 'rage', evoName: '왕도 큰 놈', evoDesc: '필살기 게이지가 가득 차는 순간 필살기가 저절로 나간다.',
    desc: lv => `엘리트와 보스를 상대로는 피해가 ${pctS(SKL.hunter.pct[lv - 1])}% 늘어난다.` },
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
  const h = { dmg, kb: 650, radius: 1, stop: 0, gauge: 0, skill: true, src: 'ring' };
  const R = r * (1 + P.st.area);
  spawnFx('fx_ring', P.x, P.y, 1, 0.4, R * 2 / 150, { rt: true });
  parts.push({ t: 'glow', x: P.x, y: P.y - 40, r: R, life: 0.25, max: 0.25, c: '255,60,90' });
  for (const e of enemies) if (!e.dead && Math.hypot(e.x - P.x, (e.y - P.y) * 1.4) < R + e.r) damageEnemy(e, h);
  SFX.slam();
}
function updateSkills(dt) {
  wpnUpdate(dt);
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
      if (e.dead || s.hits.has(e) || Math.hypot(e.x - s.x, (e.y - s.y) * 1.4) > e.r + 34 * (s.sc || 1)) continue;
      s.hits.add(e); damageEnemy(e, { dmg: s.dmg, kb: s.kb || 260, stop: 0, gauge: 0.5, skill: true, src: s.src || 'wave' }, { x: s.x, y: s.y, ax: s.vx / 950, ay: s.vy / 712 });
      if (s.hits.size >= s.pierce) { s.life = 0; break; }
    }
  }
  shots = shots.filter(s => s.life > 0);
  // orbiting scythes
  const n = scytheCount();
  if (n) {
    const lvl = p.sk.scythe.lv, h = { dmg: SKL.scythe.dmg[lvl - 1], kb: 220, radius: 1, stop: 0, gauge: 0.3, skill: true, src: 'scythe' };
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
      damageEnemy(e, { dmg: SKL.bolt.dmg[bl.lv - 1], kb: 120, radius: 1, stop: 0, gauge: 0.5, skill: true, forceCrit: bl.evo, src: 'bolt' }, { x: e.x, y: e.y - 1, ax: 0, ay: 0 });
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
    const h = { dmg: b.dmg, kb: 450, radius: 1, stop: 0, gauge: 0.5, skill: true, depth: b.depth, src: b.src || 'boom' };
    for (const e of enemies) if (!e.dead && Math.hypot(e.x - b.x, (e.y - b.y) * 1.4) < R + e.r) damageEnemy(e, h, { x: b.x, y: b.y, ax: 0, ay: 0 });
  }
  // blood pools
  for (const pl of pools) {
    pl.t -= dt; pl.tick -= dt;
    const slow = p.sk.pool && (p.sk.pool.lv >= 5 || p.sk.pool.evo);
    if (pl.tick <= 0) {
      pl.tick = 0.4;
      for (const e of enemies) if (!e.dead && Math.hypot(e.x - pl.x, (e.y - pl.y) * 1.6) < pl.r + e.r * 0.5) {
        damageEnemy(e, { dmg: pl.dmg, kb: 0, radius: 1, stop: 0, gauge: 0.2, skill: true, src: 'pool' }, { x: pl.x, y: pl.y, ax: 0, ay: 0 });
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
  wpnDraw();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of shots) {
    if (s.pix) continue;   // a weapon's own picture (10d_weaponfx.js drawWFx)
    const a = Math.min(1, s.life / 0.15);
    if (ATLAS.sk_wave) {
      const f = ATLAS.sk_wave, i = Math.min(f.length - 1, ((1 - s.life / s.max) * f.length) | 0);
      drawA(atlasImg, 'sk_wave', i, s.x, s.y - 40, 1, { s: 120 * (s.sc || 1) / f[0][2], rot: Math.atan2(s.vy, s.vx), alpha: a * optVal('fx') });
    } else drawA(atlasImg, 'fx_slashH', 2, s.x, s.y - 40, 1, { s: 0.75, rot: Math.atan2(s.vy, s.vx), alpha: a });
  }
  ctx.globalCompositeOperation = 'source-over';
}
function drawChest(c) {
  // bobs one texel up and down in steps; dithered gold light behind it switches between two sizes (AI-tell audit, item 5)
  const T = ATLAS_PX, y = c.y - c.z, bob = blink(2) ? 0 : -T, big = blink(3);
  pxEllipse(c.x, c.y, 34, 10, 'rgba(0,0,0,0.45)', T);
  ctx.globalCompositeOperation = 'lighter';
  pxLight(c.x, y - 30, big ? 76 : 70, '26,20,9', T, 0.8);
  ctx.globalCompositeOperation = 'source-over';
  if (ATLAS.it_chest) { drawA(atlasImg, 'it_chest', 0, c.x, y + bob, 1, { s: c.t < 0.8 ? 1.25 : 1 }); return; }
  const x0 = c.x - 30, y0 = y - 46 + bob;
  ctx.fillStyle = '#3a0a14'; ctx.fillRect(x0, y0 + 16, 60, 30);
  ctx.fillStyle = '#5c1020'; ctx.fillRect(x0 - 2, y0, 64, 18);
  ctx.fillStyle = '#ffcc33'; ctx.fillRect(x0 - 2, y0 + 15, 64, 4); ctx.fillRect(c.x - 5, y0 + 12, 10, 14);
  ctx.strokeStyle = '#120004'; ctx.lineWidth = 2; ctx.strokeRect(x0 - 2, y0, 64, 46);
}
// ---------------------------------------------------------------- boss chest: pick one of three (audit G-10: the
// x1 / x3 / x5 roulette was Vampire Survivors' chest). One option is the evolution when a skill can evolve, one raises
// an owned skill by CHEST.skillLv levels, the rest are stat cards at rarity CHEST.statR ('영웅').
const CHEST = { n: 3, skillLv: 2, statR: 3, lock: 0.7, close: 0.55 };
function chestOptions() {
  const out = [], evo = SKILLS.find(s => canEvolve(s));
  if (evo) out.push({ kind: 'evo', id: evo.id, ic: evo.ic, title: evo.evoName, sub: evo.evoDesc });   // the base skill: its icon on the row and the gold word on the right
  const ups = P.skOrder.filter(id => P.sk[id].lv < 5).sort(() => Math.random() - 0.5).slice(0, evo ? 1 : 2);
  for (const id of ups) {
    const s = SK_BY[id], lv = P.sk[id].lv, to = Math.min(5, lv + CHEST.skillLv);
    out.push({ kind: 'skill', id, ic: s.ic, to, title: `${s.name} Lv${to}`, sub: s.desc(to).replace(/\n/g, ' ') });
  }
  const pool = CARDS.filter(c => !P.banned[c.id] && !(c.cap != null && P.st[c.id] >= c.cap - 1e-9)).sort(() => Math.random() - 0.5);
  while (out.length < CHEST.n && pool.length) {
    const c = pool.pop(), k = { c, r: CHEST.statR, kind: 'stat' };
    out.push({ kind: 'stat', k, id: c.id, ic: c.ic, r: k.r, title: c.name, sub: c.fmt(cardVal(k)) });
  }
  return out;
}
function openChest() {
  for (const k in UIA) if (k.startsWith('chestr:')) delete UIA[k];
  const opts = chestOptions();
  chestUI = { t: 0, opts, sel: 0, picked: -1, pickT: 0, miss: opts.some(o => o.kind === 'evo') ? null : chestEvoMiss() };
  state = 'chest'; SFX.charge();
}
function chestTake(o) {
  if (o.kind === 'evo') { P.sk[o.id].evo = true; SAVE.totals.evos++; goldT = 1.2; SFX.card(4); addShake(10); }
  else if (o.kind === 'skill') { addSkill(o.id, o.to - P.sk[o.id].lv); SFX.card(2); }
  else { applyCard(o.k); SFX.card(o.r); }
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
  if (best.lv < 5) lack.push(`기술 Lv${best.lv}/5`);
  if (best.n < 3) lack.push(`${card.name} 카드 ${best.n}/3장`);
  return `${best.s.name} 진화까지: ${lack.join(', ')}`;
}
// option rows of the chest window (screen space): the chest above, three rows under it
const CHEST_ROW = { w: 600, h: 58, gap: 14, y: 408 };
function chestRowAt(x, y) {
  const u = chestUI, x0 = W / 2 - CHEST_ROW.w / 2;
  for (let i = 0; i < u.opts.length; i++) { const y0 = CHEST_ROW.y + i * (CHEST_ROW.h + CHEST_ROW.gap); if (x >= x0 && x <= x0 + CHEST_ROW.w && y >= y0 && y <= y0 + CHEST_ROW.h) return i; }
  return -1;
}
function updateChest(dt) {
  const u = chestUI;
  u.t += dt;
  if (u.t > 0.45 && !u.openT) { u.openT = u.t; SFX.lvl(); flashT = 0.12; }
  if (u.picked >= 0) {
    u.pickT += dt;
    if (u.pickT > CHEST.close) { chestUI = null; state = 'play'; P.inv = Math.max(P.inv, afterWindowInv()); P.buf = 0; P.sbuf = 0; }
    return;
  }
  const n = u.opts.length, hv = chestRowAt(mx, my), prev = u.sel;
  if (mouseMoved && hv >= 0) u.sel = hv;
  if (u.t < CHEST.lock || !n) { if (!n && u.t > CHEST.lock) { chestUI = null; state = 'play'; } return; }
  if (hit('KeyW', 'ArrowUp')) u.sel = (u.sel + n - 1) % n;
  if (hit('KeyS', 'ArrowDown')) u.sel = (u.sel + 1) % n;
  if (u.sel !== prev) SFX.hover();
  let pk = -1;
  for (let i = 0; i < n; i++) if (okHit('Digit' + (i + 1), 'Numpad' + (i + 1))) pk = i;
  if (okHit('Enter', 'NumpadEnter', 'Space')) pk = u.sel;
  if (hv >= 0 && okHit('Mouse0')) pk = hv;
  if (pk >= 0) { u.picked = u.sel = pk; u.pickT = 0; SFX.pick(); chestTake(u.opts[pk]); }
}
function drawChestUI() {
  const u = chestUI;
  if (!u) return;
  ctx.fillStyle = 'rgba(6,6,8,0.8)'; ctx.fillRect(0, 0, W, H);
  const cx = W / 2, cy = 236, open = !!u.openT;
  ctx.globalCompositeOperation = 'lighter';
  pxLight(cx, cy - 40, 180, [219, 164, 99].map(v => v * (open ? 0.1 : 0.055)), 2, 0.8);
  ctx.globalCompositeOperation = 'source-over';
  if (ATLAS.it_chest) {
    // rattles 2px left and right until it opens, then sits still (hops 4px for a moment as it opens).
    // s 1.25 = 2px per texel, the world and UI grid (s 2 gave 3.2 -> 3px texels: final AI-tell audit, item 16)
    const sh = open ? 0 : ((u.t * 20) | 0) % 2 ? 2 : -2, hop = open && u.t - u.openT < 0.12 ? -4 : 0;
    drawA(atlasImg, open && ATLAS.it_chest_open ? 'it_chest_open' : 'it_chest', 0, cx + sh, cy + hop, 1, { s: 1.25 });
  }
  setFont(36, 700); ptext('보스 상자', cx, 74, PAL.candle, { align: 'center', out: PAL.ink, sh: PAL.candle0, k: 3 });
  if (!open) return;
  setFont(12, 400); ptext('보상 1개 선택', cx, cy + 110, PAL.bone, { align: 'center', sh: PAL.ink });
  if (u.miss) { setFont(12, 700); ptext(u.miss, cx, cy + 132, PAL.blood3, { align: 'center', sh: PAL.ink }); }
  u.opts.forEach((o, i) => {
    if (u.picked >= 0 && u.picked !== i) return;
    const evo = o.kind === 'evo', sel = u.sel === i, col = evo ? PAL.flame : o.kind === 'skill' ? PAL.blood2 : RAR[o.r].col;
    const rx = px2(cx - CHEST_ROW.w / 2), y0 = px2(CHEST_ROW.y + i * (CHEST_ROW.h + CHEST_ROW.gap)), y = y0 + CHEST_ROW.h / 2;
    pframe(rx, y0, CHEST_ROW.w, CHEST_ROW.h, { edge: evo ? PAL.candle : col, hi: evo ? PAL.flame : col, fill: evo ? PAL.stone2 : PAL.stone });
    if (sel && u.picked < 0) {   // bone-white frame 6px outside the row, as on the level-up cards
      const d = 6, X = rx - d, Y = y0 - d, w = CHEST_ROW.w + 2 * d, h = CHEST_ROW.h + 2 * d;
      box(X, Y, w, 4, PAL.bone2); box(X, Y + h - 4, w, 4, PAL.bone2); box(X, Y, 4, h, PAL.bone2); box(X + w - 4, Y, 4, h, PAL.bone2);
    }
    setFont(15, 400); ptext(String(i + 1), rx + 18, y + 6, sel ? PAL.bone2 : PAL.bone0, { align: 'center' });
    well(rx + 34, y - 22, 44, 44);
    drawIcon(o.id, o.ic, rx + 56, y, 36, col);
    setFont(15, 400); ptext(o.title, rx + 90, y - 4, evo ? PAL.flame : PAL.bone2, { sh: PAL.ink });
    setFont(12, 400); ptext(o.sub, rx + 90, y + 16, PAL.bone);
    if (evo && ATLAS.w_evolution) drawWord('w_evolution', rx + CHEST_ROW.w - 16, y + 6, 26, 'right');
    // a stat card's rarity sits on the right in its colour (not '영웅 소 심장 한 근' in front of the name)
    else if (o.kind === 'stat') { setFont(12, 700); ptext(RAR[o.r].name, rx + CHEST_ROW.w - 16, y + 6, RAR[o.r].col, { align: 'right', sh: PAL.ink }); }
  });
  if (u.picked < 0 && u.t > CHEST.lock) hintRow([['1-' + u.opts.length, '바로 선택'], ['W/S', '이동'], ['Enter', '선택']], W / 2, H - 28, 11);
}
