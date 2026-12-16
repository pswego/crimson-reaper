"use strict";
// ================================================================ skills (6 slots, Lv1-5, evolve from a boss chest)
// evoCard = the stat card that must be taken 3 times, with the skill at Lv5, for the chest to evolve it
// desc(lv) shows the numbers of that level, so two levels of one skill never read the same
const BOLT_IV = [2, 2, 2, 1, 1], BOLT_N = [1, 1, 2, 2, 4];   // lightning: seconds between strikes, targets per strike
const SKILLS = [
  { id: 'wave', name: '검기', ic: '≋', evoCard: 'aspd', evoName: '폭풍 검기', evoDesc: '모든 베기에서 검기 발사',
    desc: lv => `3타에 검기 ${lv >= 5 ? 3 : lv >= 3 ? 2 : 1}발 · 피해 ${12 + lv * 2} · ${lv >= 5 ? '무한 관통' : `${lv + 1}명 관통`}` },
  { id: 'scythe', name: '회전 낫', ic: '☽', evoCard: 'area', evoName: '사신의 원무', evoDesc: '낫 8개 · 벨 때 가끔 체력 회복',
    desc: lv => `주위를 도는 낫 ${[1, 2, 2, 3, 4][lv - 1]}개 · 피해 ${Math.round(6 + lv * 1.5)}${lv >= 3 ? ' · 반경 확대' : ''}` },
  { id: 'bolt', name: '낙뢰', ic: 'ϟ', evoCard: 'crit', evoName: '심판', evoDesc: '적 5명에게 더 자주 · 항상 치명타',
    desc: lv => `${BOLT_IV[lv - 1]}초마다 적 ${BOLT_N[lv - 1]}명에게 낙뢰 · 피해 ${24 + lv * 6}` },
  { id: 'exec', name: '처형', ic: '☠', evoCard: 'critDmg', evoName: '단죄', evoDesc: '처형한 적 주변이 폭발',
    desc: lv => `체력 ${[8, 10, 12, 15, 18][lv - 1]}% 이하인 적 즉사 · 보스 제외` },
  { id: 'boom', name: '시체 폭발', ic: '✹', evoCard: 'heat', evoName: '대폭발', evoDesc: '연타 50 이상이면 처치마다 폭발',
    desc: lv => `처치 시 ${[10, 15, 20, 27, 35][lv - 1]}% 확률로 폭발 · 피해 ${18 + lv * 4}${lv >= 5 ? ' · 연쇄' : ''}` },
  { id: 'clone', name: '그림자 분신', ic: '◐', evoCard: 'comboT', evoName: '그림자 군단', evoDesc: '분신 3명이 같은 위력으로 공격',
    desc: lv => `분신${lv >= 5 ? ' 2명' : ''}이 ${[30, 40, 50, 60, 70][lv - 1]}% 위력으로 따라 베기` },
  { id: 'dash', name: '대시 베기', ic: '➶', evoCard: 'spd', evoName: '섬광', evoDesc: '대시를 연속 2번 사용',
    desc: lv => `대시로 지나간 적에게 피해 ${[14, 20, 26, 34, 42][lv - 1]}${lv >= 5 ? ' · 대시 쿨타임 -30%' : ''}` },
  { id: 'pool', name: '피의 웅덩이', ic: '◍', evoCard: 'steal', evoName: '흡혈 늪', evoDesc: '웅덩이 2배 · 밟고 있으면 체력 회복',
    desc: lv => `처치 시 ${[25, 30, 35, 40, 45][lv - 1]}% 확률로 웅덩이 · 초당 피해 ${Math.round((4 + lv) * 2.5)}${lv >= 5 ? ' · 넓고 적 둔화' : ''}` },
  { id: 'ring', name: '반격의 고리', ic: '⊚', evoCard: 'armor', evoName: '가시 갑주', evoDesc: '3초마다 저절로 주변에 충격파',
    desc: lv => `맞을 때마다 주변에 충격파${lv >= 5 ? ' 3번' : ''} · 피해 ${[30, 40, 50, 60, 70][lv - 1]}` },
  { id: 'hunter', name: '거인 사냥꾼', ic: '♛', evoCard: 'rage', evoName: '처단자', evoDesc: '필살 게이지가 차면 필살기 자동 발동',
    desc: lv => `보스·엘리트에게 피해 +${[15, 24, 33, 42, 50][lv - 1]}%` },
];
const SK_BY = Object.fromEntries(SKILLS.map(s => [s.id, s]));
const lvAt = (arr, id) => { const s = P.sk[id]; return s ? arr[s.lv - 1] : 0; };
function skVal(id) {
  if (id === 'exec') return lvAt([0.08, 0.10, 0.12, 0.15, 0.18], id);
  if (id === 'hunter') return lvAt([0.15, 0.24, 0.33, 0.42, 0.5], id);
  if (id === 'dash') return lvAt([14, 20, 26, 34, 42], id);
  return 0;
}
function addSkill(id, n) {
  const p = P;
  if (!p.sk[id]) { p.sk[id] = { lv: 0, evo: false }; p.skOrder.push(id); }
  p.sk[id].lv = Math.min(5, p.sk[id].lv + n);
}
const canEvolve = s => { const o = P.sk[s.id]; return o && o.lv >= 5 && !o.evo && (P.cnt[s.evoCard] || 0) >= 3; };
function fireWave(wv) {
  const n = wv.evo ? 1 : wv.lv >= 5 ? 3 : wv.lv >= 3 ? 2 : 1;
  const base = Math.atan2(P.ay, P.ax);
  for (let i = 0; i < n; i++) {
    const a = base + (i - (n - 1) / 2) * 0.22;
    shots.push({ x: P.x + Math.cos(a) * 40, y: P.y + Math.sin(a) * 30, vx: Math.cos(a) * 950, vy: Math.sin(a) * 950 * 0.75, life: 0.6, max: 0.6,
      pierce: wv.lv >= 5 || wv.evo ? 99 : wv.lv + 1, hits: new Set(), dmg: (wv.evo ? 10 : 12) + wv.lv * 2 });
  }
  SFX.swing(1.6);
}
function onKillSkills(e, h) {
  const p = P;
  const bm = p.sk.boom;
  if (bm && (h.depth || 0) < (bm.lv >= 5 ? 4 : 1) && booms.length < 30) {
    const ch = bm.evo && combo >= 50 ? 1 : [0.10, 0.15, 0.20, 0.27, 0.35][bm.lv - 1];
    if (Math.random() < ch) booms.push({ x: e.x, y: e.y, t: 0.08, depth: (h.depth || 0) + 1, r: 110, dmg: 18 + bm.lv * 4 });
  }
  const pl = p.sk.pool;
  if (pl && pools.length < 24 && Math.random() < [0.25, 0.30, 0.35, 0.40, 0.45][pl.lv - 1]) {
    pools.push({ x: e.x, y: e.y, r: (pl.lv >= 5 ? 90 : 50 + pl.lv * 6) * (pl.evo ? 2 : 1) * (1 + p.st.area), t: 3, max: 3, tick: 0, dmg: 4 + pl.lv });
  }
}
const scytheCount = () => { const s = P.sk.scythe; return s ? s.evo ? 8 : [1, 2, 2, 3, 4][s.lv - 1] : 0; };
const scytheR = () => { const s = P.sk.scythe; return (s.evo ? 150 : 90 + (s.lv >= 3 ? 25 : 0) + s.lv * 5) * (1 + P.st.area); };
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
      SFX.boss();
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
    const lvl = p.sk.scythe.lv, h = { dmg: 6 + lvl * 1.5, kb: 220, radius: 1, stop: 0, gauge: 0.3, skill: true };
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
    p.boltT = bl.evo ? 0.7 : BOLT_IV[bl.lv - 1];
    const cnt = bl.evo ? 5 : BOLT_N[bl.lv - 1];
    const near = enemies.filter(e => !e.dead && e.spawnT <= 0 && Math.abs(e.x - p.x) < 620 && Math.abs(e.y - p.y) < 380);
    for (let i = 0; i < cnt && near.length; i++) {
      const e = near.splice((Math.random() * near.length) | 0, 1)[0];
      parts.push({ t: 'bolt', x: e.x, y: hitY(e), life: 0.22, max: 0.22, seed: Math.random() * 1000 });
      spawnFx('fx_burst', e.x, hitY(e), 1, 0.3, 0.55, { rt: true });
      damageEnemy(e, { dmg: 24 + bl.lv * 6, kb: 120, radius: 1, stop: 0, gauge: 0.5, skill: true, forceCrit: bl.evo }, { x: e.x, y: e.y - 1, ax: 0, ay: 0 });
    }
    if (cnt) { sTone(1800, 200, 0.15, 0.18, 'sawtooth'); sNoise(0.2, 6000, 800, 0.6, 0.35, 'highpass'); }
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
  for (const r of ringQ.filter(r => r.t <= 0)) strikeRing(rg && rg.evo ? 230 : 170, rg ? [30, 40, 50, 60, 70][rg.lv - 1] : 30);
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
    const g = ctx.createRadialGradient(pl.x, pl.y, 0, pl.x, pl.y, pl.r);
    g.addColorStop(0, `rgba(150,0,25,${0.55 * a})`); g.addColorStop(0.75, `rgba(110,0,20,${0.4 * a})`); g.addColorStop(1, 'rgba(80,0,10,0)');
    ctx.fillStyle = g; ctx.save(); ctx.translate(pl.x, pl.y); ctx.scale(1, 0.6); ctx.translate(-pl.x, -pl.y);
    ctx.beginPath(); ctx.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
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
  const y = c.y - c.z, bob = Math.sin(time * 4) * 3;
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(c.x, c.y, 34, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(c.x, y - 30, 0, c.x, y - 30, 90);
  g.addColorStop(0, `rgba(255,190,60,${0.45 + Math.sin(time * 6) * 0.15})`); g.addColorStop(1, 'rgba(255,60,40,0)');
  ctx.fillStyle = g; ctx.fillRect(c.x - 90, y - 120, 180, 180);
  ctx.globalCompositeOperation = 'source-over';
  if (ATLAS.it_chest) { drawA(atlasImg, 'it_chest', 0, c.x, y + bob, 1, { s: 1 + Math.max(0, 0.8 - c.t) * 0.3 }); return; }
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
    if (evo) { P.sk[evo.id].evo = true; out.push({ kind: 'evo', title: `${evo.evoName}`, sub: `${evo.name} 진화 · ${evo.evoDesc}`, ic: evo.ic, id: evo.id }); continue; }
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
// ('진화 조건 미충족: 대시 베기 (Lv3/5 · 질주 카드 1/3)'), or null when there is nothing to say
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
  if (best.n < 3) lack.push(`${card.name} 카드 ${best.n}/3`);
  return `진화 조건 미충족: ${best.s.name} (${lack.join(' · ')})`;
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
  const a = ease.out(u.t / 0.3);
  ctx.fillStyle = `rgba(6,1,6,${0.8 * a})`; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalAlpha = a;
  // god rays + chest at the centre top
  const cx = W / 2, cy = 248;
  ctx.globalCompositeOperation = 'lighter';
  ctx.save(); ctx.translate(cx, cy - 40);
  for (let i = 0; i < 14; i++) {
    ctx.rotate(Math.PI / 7 + (i === 0 ? time * 0.2 : 0));
    const rg = ctx.createLinearGradient(0, 0, 0, -300); rg.addColorStop(0, `rgba(255,190,90,${u.done ? 0.12 : 0.05})`); rg.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(12, 0); ctx.lineTo(50, -300); ctx.lineTo(-50, -300); ctx.fill();
  }
  ctx.restore();
  const glow = ctx.createRadialGradient(cx, cy - 40, 10, cx, cy - 40, 220);
  glow.addColorStop(0, `rgba(255,${u.done ? 200 : 90},${u.done ? 90 : 90},${u.done ? 0.45 : 0.25})`); glow.addColorStop(1, 'rgba(255,60,40,0)');
  ctx.fillStyle = glow; ctx.fillRect(cx - 240, cy - 280, 480, 480);
  ctx.globalCompositeOperation = 'source-over';
  if (ATLAS.it_chest) {
    const open = u.done && ATLAS.it_chest_open;
    const sh = u.done ? 0 : Math.sin(u.t * 55) * 4 * Math.min(1, u.t), pop = u.done ? 1 + Math.max(0, 0.25 - (u.t - 1.8)) * 1.2 : 1;
    drawA(atlasImg, open ? 'it_chest_open' : 'it_chest', 0, cx + sh, cy, 1, { s: 1.8 * pop });
  }
  // title: '보스 상자' (the name used on cards and the floor label), in the same lettering as the other big words
  // the two words are drawn apart: the lettering font's own space is so narrow it read as '보스상자'
  if (typeof koWord === 'function') {
    ctx.font = `900 ${Math.round(46 * 1.12)}px ${WORD_FONT}`;
    const w1 = ctx.measureText('보스').width, w2 = ctx.measureText('상자').width, gap = 18, x0 = cx - (w1 + gap + w2) / 2;
    koWord('보스', x0, 70, 46, 'left'); koWord('상자', x0 + w1 + gap, 70, 46, 'left');
  } else text('보스 상자', cx, 70, 52, GOLD, 'center', 900, 7);
  // roulette medallions
  [1, 3, 5].forEach((v, i) => {
    const on = u.idx === i, win = u.done && on, x = cx + (i - 1) * 120, y = cy + 66;
    const k = anim('chestm:' + i, on ? 1 : 0, 22);
    ctx.save(); ctx.translate(x, y); ctx.scale(1 + k * 0.12 + (win ? Math.sin(time * 8) * 0.03 : 0), 1 + k * 0.12);
    ctx.shadowColor = win ? 'rgba(255,200,80,0.9)' : `rgba(255,60,90,${0.7 * k})`; ctx.shadowBlur = 8 + k * 20;
    ctx.fillStyle = '#1a0a10'; ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    ctx.lineWidth = 2; ctx.strokeStyle = win ? GOLD : hexA('#ff5577', 0.3 + 0.7 * k); ctx.stroke();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(232,194,122,0.3)'; ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.stroke();
    setFont(24, 900); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = win ? '#ffe2a8' : k > 0.5 ? '#fff' : '#6a5a62'; ctx.fillText(`×${v}`, 0, 1); ctx.textBaseline = 'alphabetic';
    ctx.restore();
  });
  // what the number means, under the medallions
  setFont(13, 600); ctx.textAlign = 'center'; ctx.fillStyle = '#c9b4bb';
  ctx.fillText('멈춘 숫자만큼 보상  ·  진화할 수 있는 기술이 있으면 진화부터', cx, cy + 122);
  // rewards slide in one by one
  if (u.done) u.rewards.slice(0, u.shown).forEach((rw, i) => {
    const y = cy + 184 + i * (u.rewards.length >= 5 ? 54 : 60), evo = rw.kind === 'evo';
    const col = evo ? GOLD : rw.kind === 'skill' ? '#ff5577' : RAR[rw.r || 2].col;
    if (UIA['chestr:' + i] == null) animSet('chestr:' + i, 0);
    const ap = ease.back(anim('chestr:' + i, 1, 9));
    ctx.save(); ctx.globalAlpha = a * clamp01(ap); ctx.translate((1 - ap) * 80, 0);
    const rx = cx - 300;
    ctx.shadowColor = hexA(col, evo ? 0.8 : 0.4); ctx.shadowBlur = evo ? 26 : 10;
    const g = ctx.createLinearGradient(rx, 0, rx + 600, 0); g.addColorStop(0, evo ? 'rgba(90,60,10,0.95)' : 'rgba(40,14,24,0.95)'); g.addColorStop(1, 'rgba(14,5,10,0.95)');
    ctx.fillStyle = g; rrect(rx, y - 26, 600, 54, 8); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = hexA(col, 0.8); ctx.lineWidth = evo ? 2 : 1; rrect(rx + 0.5, y - 25.5, 599, 53, 8); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; rrect(rx + 10, y - 19, 40, 40, 6); ctx.fill();
    drawIcon(rw.id, rw.ic, rx + 30, y + 1, 36, col);
    setFont(17, 800); ctx.textAlign = 'left'; ctx.fillStyle = evo ? '#ffe9b0' : '#fff'; ctx.fillText(rw.title, rx + 64, y - 2);
    setFont(12, 500); ctx.fillStyle = '#d2bcc4'; ctx.fillText(rw.sub, rx + 64, y + 17);
    if (evo && ATLAS.w_evolution) drawWord('w_evolution', rx + 500, y + 8, 26 + Math.sin(time * 8) * 2);
    ctx.restore();
  });
  // no evolution this time: say what was missing, between the caption and the rewards
  if (u.done && u.miss) {
    setFont(13, 700); ctx.textAlign = 'center'; ctx.fillStyle = '#f0a8b6';
    ctx.fillText(u.miss, cx, cy + 144);
  }
  ctx.restore();
  if (u.done && u.shown >= u.rewards.length && u.revealT <= -0.4) hintRow([['Enter', '계속']], W / 2, H - 28, 11);
}
