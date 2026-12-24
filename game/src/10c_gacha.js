"use strict";
// ================================================================ weapons and summoning (gacha)
// Weapons change the basic attack and the ultimate: damage, swing speed, reach, crit, knockback, and one trait each.
// They come from the summon altar, paid with 혼석 (soul stones) earned at the end of every run.
// References (how the big mobile gachas do it):
//  - rates shown on the screen, a 10-pull with one B-or-better guaranteed, soft pity from pull 50 and a hard
//    guarantee of S-or-better at 70 (Genshin Impact, Honkai: Star Rail)
//  - the colour of the light tells the best result before the cards turn (Genshin's meteor, Blue Archive's envelope)
//  - tap-to-upgrade suspense: the altar's colour climbs a step at a time and may stall before a jump (Brawl Stars star drop)
//  - cards turn one by one, the rare ones stop the line with a full-screen splash (FGO, NIKKE); a skip key for repeats
//  - copies refine the weapon (+1..+5) instead of being wasted, extras past +5 turn back into stones (Genshin refinement)
// The default 사신의 낫 is grade C, so a save without the gacha plays exactly as before (the balance bot uses it).

const GRADES = [
  { id: 'd', name: 'D', rate: 38, col: '#8a8f98', mul: 0.85, back: 5 },
  { id: 'c', name: 'C', rate: 27, col: '#6fbf5e', mul: 1.0, back: 10 },
  { id: 'b', name: 'B', rate: 17, col: '#4a8fe0', mul: 1.08, back: 20 },
  { id: 'a', name: 'A', rate: 10, col: '#c94fd0', mul: 1.18, back: 40 },
  { id: 's', name: 'S', rate: 4.5, col: '#f2b134', mul: 1.32, back: 80 },
  { id: 'pikachu', name: 'pikachu', rate: 1.8, col: '#ffe03a', mul: 1.46, back: 150 },
  { id: 'usagi_x', name: 'usagi_x', rate: 0.9, col: '#ff8fc8', mul: 1.6, back: 250 },
  { id: 'jjangu', name: 'jjangu', rate: 0.45, col: '#ff4b3a', mul: 1.75, back: 400 },
  { id: 'sumin', name: 'sumin', rate: 0.22, col: '#4ff0d0', mul: 1.9, back: 600 },
  { id: 'doraimon', name: 'doraimon', rate: 0.09, col: '#3cb4ff', mul: 2.1, back: 900 },
  { id: 'ruphie', name: 'ruphie', rate: 0.04, col: 'rainbow', mul: 2.4, back: 1500 },
];
const G_S = 4;                       // index of S: S and up is the 'top' pool the pity counts toward
const PULL_COST = 100, PULL10_COST = 1000, PULL100_COST = 10000, PITY_SOFT = 50, PITY_HARD = 70, GIFT_GEMS = 3000, REFINE_MAX = 5;
// fusion: FUSE[g] spare copies of grade g → 1 random weapon of grade g+1. Low grades need many, high ones few
// (doraimon 5 → ruphie 1). Each step costs 2.2x to 8.6x more than the rate gap between the grades, so the
// altar stays the main way up and fusion is where duplicates go (rate ratio next to it: d/c 1.4 … doraimon/ruphie 2.25).
const FUSE = [12, 10, 9, 8, 8, 7, 7, 6, 6, 5];
const gradeCol = g => GRADES[g].col === 'rainbow' ? `hsl(${(time * 220) % 360},95%,62%)` : GRADES[g].col;

// spd: swing speed ×, reach: hit length ×, crit: chance +, cdm: crit damage +, kb: knockback ×
// trait k: what happens on a hit (onHit, every target) or a swing (onSwing, once per landed swing; fin = 3rd blow)
const WEAPONS = [
  { id: 'rustyHoe', name: '녹슨 괭이', g: 0, ic: 'dmg', spd: 0.92, reach: 0.9, kb: 1, desc: '무덤 파던 괭이다. 특성은 없다.' },
  { id: 'boneClub', name: '정강이뼈 몽둥이', g: 0, ic: 'kb', spd: 1.05, reach: 0.82, kb: 1.5, desc: '맞은 놈이 멀리 날아간다. 넉백 1.5배.' },
  { id: 'reaper', name: '사신의 낫', g: 1, ic: 'scythe', spd: 1, reach: 1, kb: 1, desc: '처음부터 들고 있던 낫이다. 특성은 없다.' },
  { id: 'twinSickle', name: '쌍낫', g: 1, ic: 'clone', spd: 1.3, reach: 0.85, kb: 0.8, crit: 0.05, desc: '공격 속도 1.3배, 치명타 확률 +5%.' },
  { id: 'longScythe', name: '장대 낫', g: 1, ic: 'area', spd: 0.85, reach: 1.35, kb: 1.1, desc: '멀리 닿는 대신 느리다.' },
  { id: 'frostHook', name: '서리 갈고리', g: 2, ic: 'comboT', spd: 1, reach: 1.05, kb: 0.9, trait: { k: 'frost', t: 1.4 }, desc: '맞은 적이 1.4초 동안 느려진다.' },
  { id: 'leechBlade', name: '거머리 칼', g: 2, ic: 'steal', spd: 1.1, reach: 0.95, kb: 1, trait: { k: 'leech', p: 0.12, v: 2 }, desc: '때릴 때 12% 확률로 체력을 2 회복한다.' },
  { id: 'emberAxe', name: '불씨 도끼', g: 3, ic: 'heat', spd: 0.85, reach: 1.05, kb: 1.3, trait: { k: 'burn', dps: 7, t: 3 }, desc: '맞은 적은 3초 동안 불타며 초당 7 피해를 입는다.' },
  { id: 'chainFlail', name: '사슬 도리깨', g: 3, ic: 'ring', spd: 0.95, reach: 1.2, kb: 1, trait: { k: 'chain', n: 3, dmg: 16, fin: true }, desc: '3타의 번개가 가까운 적 3명에게 옮겨 붙어 16 피해를 준다.' },
  { id: 'moonCleaver', name: '월식 대낫', g: 4, ic: 'wave', spd: 0.95, reach: 1.15, kb: 1.1, cdm: 0.3, trait: { k: 'wave', n: 3, dmg: 28, pierce: 5 }, desc: '3타에 검기 3발이 날아가 5명까지 꿰뚫는다. 검기 피해 28, 치명타 피해 +30%.' },
  { id: 'gravebell', name: '조종 망치', g: 4, ic: 'boom', spd: 0.8, reach: 1, kb: 1.6, trait: { k: 'boom', r: 150, dmg: 45 }, desc: '3타를 친 자리에서 종이 울리며 터진다. 반경 150, 피해 45.' },
  { id: 'millionVolt', name: '백만 볼트 낫', g: 5, ic: 'bolt', spd: 1.15, reach: 1.05, kb: 0.9, crit: 0.1, trait: { k: 'chain', n: 4, dmg: 20, fin: false, finN: 9 }, desc: '때릴 때마다 번개가 4명에게 튄다. 3타는 9명까지, 피해 20.' },
  { id: 'moonPestle', name: '우나야하', g: 6, ic: 'u_curse', spd: 1.15, reach: 1, kb: 1.4, trait: { k: 'quake', r: 240, dmg: 62, slow: 1.5 }, desc: '3타로 땅을 찧는다. 반경 240 안의 적에게 62 피해를 주고 1.5초 동안 느리게 만든다.' },
  { id: 'wiggleHammer', name: '씰룩씰룩 엉덩이 망치', g: 7, ic: 'hunter', spd: 1.05, reach: 1.1, kb: 1.2, trait: { k: 'vortex', r: 400, dmg: 55 }, desc: '3타가 반경 400 안의 적을 한데 끌어모은 뒤 터뜨린다. 피해 55.' },
  { id: 'dawnUmbrella', name: '현우', g: 8, ic: 'pool', spd: 1.2, reach: 1.05, kb: 1, crit: 0.08, trait: { k: 'rain', iv: 0.9, n: 6, dmg: 32 }, desc: '휘두르는 동안 0.9초마다 적 6명 위로 피의 비가 떨어진다. 피해 32.' },
  { id: 'pocketHammer', name: '공기포', g: 9, ic: 'u_overcrit', spd: 1.1, reach: 1.15, kb: 1.3, cdm: 0.5, trait: { k: 'cannon', n: 3, dmg: 70, r: 130 }, desc: '3타마다 공기포를 쏜다. 포탄 3발이 줄지은 적을 모두 꿰뚫고 멀리 날려 보낸다. 포탄 피해 70, 치명타 피해 +50%.' },
  { id: 'rubberScythe', name: '고무고무', g: 10, ic: 'dash', spd: 1.3, reach: 2.1, kb: 1.5, crit: 0.12, cdm: 0.6, trait: { k: 'gatling', echo: 2, r: 320, dmg: 90 }, desc: '팔이 늘어나 사거리가 2.1배가 된다. 한 번 휘두르면 두 번 더 때린다. 3타는 반경 320에 충격파를 일으켜 90 피해를 준다.' },
];
const WPN_BY = Object.fromEntries(WEAPONS.map(w => [w.id, w]));
// current run's weapon numbers, read by 04_combat.js (damage, crit, reach, knockback) and 09_player.js (swing speed)
let WPN = { def: WPN_BY.reaper, ref: 0, mul: 1, spd: 1, reach: 1, kb: 1, crit: 0, cdm: 0, rainT: 0 };

function gachaSave() {
  const s = SAVE.gacha || (SAVE.gacha = {});
  s.gems = s.gems || 0; s.owned = s.owned || {}; if (!s.owned.reaper) s.owned.reaper = 1;
  if (!WPN_BY[s.eq]) s.eq = 'reaper';
  s.pity = s.pity || 0; s.pulls = s.pulls || 0;
  return s;
}
const refineOf = id => Math.min(REFINE_MAX, Math.max(0, ((SAVE.gacha && SAVE.gacha.owned[id]) || 1) - 1));
// called by newPlayer (03_state.js); the simulator and the bot always use the default weapon
function wpnApply() {
  const s = !SIM && SAVE && SAVE.gacha ? gachaSave() : null;
  const def = WPN_BY[s ? s.eq : 'reaper'] || WPN_BY.reaper, ref = s ? refineOf(def.id) : 0;
  WPN = { def, ref, mul: GRADES[def.g].mul * (1 + 0.1 * ref), spd: def.spd, reach: def.reach, kb: def.kb, crit: def.crit || 0, cdm: def.cdm || 0, rainT: 0 };
}
// stones at the end of a run (09_player.js buildTally): run.gems, shown on the result screen
function gachaPayout() {
  if (SIM) return;
  const s = gachaSave(), g = Math.round(25 * wave + 100 * run.bossKills + kills / 8 + (run.win ? 500 : 0));
  run.gems = g; s.gems += g;
}

// ---------------------------------------------------------------- weapon traits in combat
const wpnHot = () => WPN.def.g >= G_S;
// every target of a basic swing or the ultimate (04_combat.js damageEnemy)
function wpnOnHit(e, h) {
  const t = WPN.def.trait;
  if (WPN.def.g >= 2 && Math.random() < 0.5) burstSparks(e.x, hitY(e), Math.sign(e.x - P.x) || 1, wpnHot() ? 4 : 2, gradeCol(WPN.def.g));
  if (!t) return;
  if (t.k === 'frost') e.slowT = Math.max(e.slowT || 0, t.t);
  else if (t.k === 'burn') { e.wBurn = t.t; e.wBurnD = t.dps * WPN.mul; }
  else if (t.k === 'leech' && Math.random() < t.p && P.hp < P.maxHp) {
    P.hp = Math.min(P.maxHp, P.hp + t.v);
    nums.push({ x: P.x + rand(-20, 20), y: P.y - 120, v: '+' + t.v, heal: true, life: 0.6, max: 0.6, vy: -90 });
  }
}
// once per landed blow (04_combat.js enterFrame, after doHit); fin = the 3rd swing's heavy blow
function wpnOnSwing(h) {
  const t = WPN.def.trait, fin = !!h.fin;
  if (P.state !== 'attack' && P.state !== 'special') return;
  if (wpnHot()) { const [fx, fy] = aimPos(90, -40); parts.push({ t: 'glow', x: fx, y: fy, r: fin ? 120 : 70, life: 0.14, max: 0.14, c: hexRgb(gradeCol(WPN.def.g)), a: 0.5 }); }
  if (!t || P.state === 'special') return;
  const at = () => aimPos(110, 0);
  if (t.k === 'chain' && (fin || !t.fin)) wpnChain(fin && t.finN ? t.finN : t.n, t.dmg);
  else if (t.k === 'wave' && fin) wpnWaves(t.n, t.dmg, t.pierce, 0.22);
  else if (t.k === 'boom' && fin) { const [x, y] = at(); booms.push({ x, y: y + 40, t: 0.05, depth: 9, r: t.r, dmg: t.dmg * WPN.mul, src: 'wpn' }); }
  else if (t.k === 'quake' && fin) wpnQuake(t.r, t.dmg, t.slow);
  else if (t.k === 'vortex' && fin) wpnVortex(t.r, t.dmg);
  else if (t.k === 'cannon' && fin) wpnCannon(t);
  else if (t.k === 'gatling') {
    for (let k = 0; k < t.echo; k++) cloneQ.push({ t: 0.07 + k * 0.07, h: { ...h, src: "wpn" }, o: { x: P.x, y: P.y, ax: P.ax, ay: P.ay }, mul: 0.6, anim: P.def.frames[P.fi][0], fi: P.def.frames[P.fi][1], face: P.face, ghost: false });
    if (fin) wpnQuake(t.r, t.dmg, 0.6);
  }
}
const wh = (dmg, kb = 200) => ({ dmg: dmg * WPN.mul, kb, radius: 1, stop: 0, gauge: 0.3, skill: true, src: 'wpn' });
function wpnChain(n, dmg) {
  const list = enemies.filter(e => !e.dead && e.spawnT <= 0.2).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y)).slice(0, n);
  for (const e of list) {
    parts.push({ t: 'bolt', x: e.x, y: hitY(e), life: 0.2, max: 0.2, seed: Math.random() * 1000 });
    damageEnemy(e, wh(dmg, 120), { x: e.x, y: e.y - 1, ax: 0, ay: 0 });
  }
  if (list.length) SFX.bolt();
}
function wpnWaves(n, dmg, pierce, spread, around = false) {
  const base = Math.atan2(P.ay, P.ax);
  for (let i = 0; i < n; i++) {
    const a = around ? i / n * Math.PI * 2 : base + (i - (n - 1) / 2) * spread;
    shots.push({ x: P.x + Math.cos(a) * 40, y: P.y + Math.sin(a) * 30, vx: Math.cos(a) * 950, vy: Math.sin(a) * 950 * 0.75, life: 0.6, max: 0.6, pierce, hits: new Set(), dmg: dmg * WPN.mul, src: 'wpn' });
  }
  SFX.swing(1.6);
}
function wpnQuake(r, dmg, slow) {
  const [qx, qy] = aimPos(80, 0);
  spawnFx('fx_ring', qx, qy, 1, 0.45, r / 60, { rt: true });
  spawnFx('fx_dust', qx + 50, qy, 1, 0.5, 1.2, { add: false }); spawnFx('fx_dust', qx - 50, qy, -1, 0.5, 1.2, { add: false });
  addShake(14); SFX.slam();
  for (const e of enemies) if (!e.dead && Math.hypot(e.x - qx, (e.y - qy) * 1.4) < r + e.r) { damageEnemy(e, { ...wh(dmg, 520), lift: 380 }, { x: qx, y: qy, ax: 0, ay: 0 }); e.slowT = Math.max(e.slowT || 0, slow); }
}
function wpnVortex(r, dmg) {
  const [vx, vy] = aimPos(100, 0);
  for (const e of enemies) {
    if (e.dead || e.boss) continue;
    const d = Math.hypot(e.x - vx, (e.y - vy) * 1.4);
    if (d < r && d > 1) { e.kx = (vx - e.x) * 5; e.ky = (vy - e.y) * 5; }
  }
  booms.push({ x: vx, y: vy + 30, t: 0.32, depth: 9, r: 170, dmg: dmg * WPN.mul, src: 'wpn' });
  parts.push({ t: 'glow', x: vx, y: vy - 30, r: r * 0.6, life: 0.32, max: 0.32, c: '255,75,58', a: 0.4 });
  SFX.whoosh();
}
// air cannon: fat, slower shots that go through everything and throw enemies far; a burst at the muzzle
function wpnCannon(t) {
  const base = Math.atan2(P.ay, P.ax);
  for (let i = 0; i < t.n; i++) {
    const a = base + (i - (t.n - 1) / 2) * 0.12;
    shots.push({ x: P.x + Math.cos(a) * 50, y: P.y + Math.sin(a) * 36, vx: Math.cos(a) * 1250, vy: Math.sin(a) * 1250 * 0.75, life: 0.55, max: 0.55, pierce: 999, hits: new Set(), dmg: t.dmg * WPN.mul, src: 'wpn', kb: 900, sc: 1.8 });
  }
  const [mx0, my0] = aimPos(70, 0);
  booms.push({ x: mx0, y: my0 + 40, t: 0.02, depth: 9, r: t.r, dmg: t.dmg * 0.5 * WPN.mul, src: 'wpn' });
  parts.push({ t: 'glow', x: mx0, y: my0 - 30, r: 140, life: 0.2, max: 0.2, c: '60,180,255', a: 0.6 });
  addShake(10); SFX.slam();
}
// per frame while fighting (07_skills.js updateSkills): burns tick, the umbrella's rain falls
function wpnUpdate(dt) {
  for (const e of enemies) {
    if (e.dead || !(e.wBurn > 0)) continue;
    e.wBurn -= dt; e.wBurnTick = (e.wBurnTick || 0) - dt;
    if (e.wBurnTick <= 0) {
      e.wBurnTick = 0.5;
      damageEnemy(e, { dmg: e.wBurnD * 0.5, kb: 0, radius: 1, stop: 0, gauge: 0.1, skill: true, src: 'wpn' }, { x: e.x, y: e.y - 1, ax: 0, ay: 0 });
      parts.push({ t: 'spark', x: e.x + rand(-10, 10), y: hitY(e), vx: rand(-30, 30), vy: -rand(80, 160), life: 0.3, max: 0.3, c: '#ff8a3a', w: 2 });
    }
  }
  const t = WPN.def.trait;
  if (t && t.k === 'rain' && (P.state === 'attack' || P.state === 'special') && (WPN.rainT -= dt) <= 0) {
    WPN.rainT = t.iv;
    const list = enemies.filter(e => !e.dead && Math.abs(e.x - P.x) < W * 0.55 && Math.abs(e.y - P.y) < H * 0.6);
    for (let i = 0; i < t.n && list.length; i++) {
      const e = list.splice((Math.random() * list.length) | 0, 1)[0];
      booms.push({ x: e.x, y: e.y, t: 0.12 + i * 0.04, depth: 9, r: 60, dmg: t.dmg * WPN.mul, src: 'wpn' });
    }
  }
}
function hexRgb(c) {
  if (c[0] === '#') { const n = parseInt(c.slice(1), 16); return `${n >> 16 & 255},${n >> 8 & 255},${n & 255}`; }
  const m = c.match(/hsl\(([\d.]+)/); if (!m) return '255,255,255';
  const h = +m[1] / 60, x = 1 - Math.abs(h % 2 - 1), [r, g, b] = h < 1 ? [1, x, 0] : h < 2 ? [x, 1, 0] : h < 3 ? [0, 1, x] : h < 4 ? [0, x, 1] : h < 5 ? [x, 0, 1] : [1, 0, x];
  return `${r * 255 | 0},${g * 255 | 0},${b * 255 | 0}`;
}

// ---------------------------------------------------------------- the draw
function pickTop() {
  const pool = GRADES.slice(G_S), sum = pool.reduce((s, g) => s + g.rate, 0);
  let r = Math.random() * sum;
  for (let i = 0; i < pool.length; i++) { r -= pool[i].rate; if (r <= 0) return G_S + i; }
  return G_S;
}
function rollGrade(pity, floorB) {
  if (pity + 1 >= PITY_HARD) return pickTop();
  const top = GRADES.slice(G_S).reduce((s, g) => s + g.rate, 0) + Math.max(0, pity + 1 - PITY_SOFT) * 6;
  if (Math.random() * 100 < top) return pickTop();
  const low = GRADES.slice(floorB ? 2 : 0, G_S), sum = low.reduce((s, g) => s + g.rate, 0);
  let r = Math.random() * sum;
  for (let i = 0; i < low.length; i++) { r -= low[i].rate; if (r <= 0) return (floorB ? 2 : 0) + i; }
  return G_S - 1;
}
function doPulls(n) {
  const s = gachaSave(), out = [];
  for (let i = 0; i < n; i++) {
    const floorB = n === 10 && i === n - 1 && !out.some(o => o.g >= 2);
    const g = rollGrade(s.pity, floorB);
    s.pity = g >= G_S ? 0 : s.pity + 1; s.pulls++;
    const pool = WEAPONS.filter(w => w.g === g), w = pool[(Math.random() * pool.length) | 0];
    const had = s.owned[w.id] || 0; s.owned[w.id] = had + 1;
    const back = had > REFINE_MAX ? GRADES[g].back : 0;
    if (back) s.gems += back;
    out.push({ w, g, isNew: !had, ref: Math.min(REFINE_MAX, had), back });
  }
  persist();
  return out;
}

// spare copies of a grade: every copy past the first of each weapon (fusion never takes the last one)
const spareOf = g => WEAPONS.filter(w => w.g === g).reduce((n, w) => n + Math.max(0, (gachaSave().owned[w.id] || 0) - 1), 0);
const fuseCount = g => g < FUSE.length ? Math.floor(spareOf(g) / FUSE[g]) : 0;
function doFuse(g, times) {
  const s = gachaSave(), out = [];
  for (let k = 0; k < times && fuseCount(g) > 0; k++) {
    // take from the weapon with the most spare copies, the equipped one last
    for (let need = FUSE[g]; need > 0; need--) {
      const pool = WEAPONS.filter(w => w.g === g && (s.owned[w.id] || 0) > 1).sort((a, b) => (a.id === s.eq) - (b.id === s.eq) || s.owned[b.id] - s.owned[a.id]);
      s.owned[pool[0].id]--;
    }
    const up = WEAPONS.filter(w => w.g === g + 1), w = up[(Math.random() * up.length) | 0];
    const had = s.owned[w.id] || 0; s.owned[w.id] = had + 1;
    const back = had > REFINE_MAX ? GRADES[g + 1].back : 0;
    if (back) s.gems += back;
    out.push({ w, g: g + 1, isNew: !had, ref: Math.min(REFINE_MAX, had), back });
  }
  s.fused = (s.fused || 0) + out.length;
  persist();
  return out;
}
// every grade from the bottom up, so a big stack of D can climb several steps in one go
function fuseAll() {
  const out = [];
  for (let g = 0; g < FUSE.length; g++) out.push(...doFuse(g, 999));
  return out;
}

// ---------------------------------------------------------------- summon screen (state 'gacha')
// phases: 'menu' → 'charge' (the altar climbs through colours) → 'cards' (turn one by one, splash on S and up) → 'sum'
let gUI = null;
function openGacha() {
  const s = gachaSave();
  gUI = { ph: 'menu', t: 0, sel: 1, res: [], msg: '', msgT: 0, gift: !s.gift, fx: [] };
  if (!s.gift) { s.gift = 1; s.gems += GIFT_GEMS; persist(); gUI.msg = `첫 소환 선물: 혼석 +${GIFT_GEMS.toLocaleString()}`; gUI.msgT = 3; }
  state = 'gacha';
}
function gMsg(m) { gUI.msg = m; gUI.msgT = 2.2; }
function startPull(n) {
  const s = gachaSave(), cost = n === 100 ? PULL100_COST : n === 10 ? PULL10_COST : PULL_COST;
  if (s.gems < cost) { SFX.deny(); gMsg(`혼석 ${(cost - s.gems).toLocaleString()}개 부족`); return; }
  s.gems -= cost;
  startReveal(doPulls(n), null);
  if (n === 100) {   // no climb, no card turns: straight to the best ten
    const u = gUI, top = u.res[0].g;
    u.ph = 'sum'; u.open = u.res.length - 1; u.ot = u.res.map(() => -9);
    play(top >= G_S ? 'cardEpic' : 'cardRare'); addShake(12); flashT = Math.max(flashT, 0.2); gBurst(160, gradeCol(top), W / 2, H / 2, 1200);
  }
}
// the altar's climb and the card reveal, for pulls and for fusion results (back: the screen to return to)
function startReveal(res, back) {
  if (!gUI) gUI = { ph: 'menu', t: 0, sel: 1, msg: '', msgT: 0, fx: [] };
  if (state !== 'gacha') state = 'gacha';
  // ten cards fit the table: a big fusion shows its best ten and counts the rest
  const more = Math.max(0, res.length - 10);
  if (more) res = res.slice().sort((a, b) => b.g - a.g).slice(0, 10);
  const best = Math.max(...res.map(r => r.g));
  // the altar's climb: starts blue (B), one step per colour up to the best grade; S and up take bigger steps and stall
  const steps = []; for (let g = Math.min(2, best); g <= best; g++) steps.push(g);
  gUI = { ...gUI, back, more, ot: [], ph: 'charge', t: 0, res, best, steps, step: 0, stepT: 0, stall: best >= G_S && Math.random() < 0.6, open: -1, flip: 0, splash: null, fx: [] };
  SFX.charge();
}
function gBurst(n, col, x = W / 2, y = H / 2 - 20, sp = 700) {
  for (let i = 0; i < n; i++) { const a = rand(0, Math.PI * 2), v = rand(sp * 0.3, sp); gUI.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.5, 1.2), max: 1.2, c: col, w: rand(2, 5) }); }
}
function gStepUp() {
  const u = gUI, g = u.steps[u.step];
  u.stepT = 0;
  const big = g >= G_S;
  play(big ? 'cardEpic' : g >= 3 ? 'cardRare' : 'card', { rate: 0.9 + u.step * 0.07 });
  if (big) { SFX.roar(); flashT = Math.max(flashT, 0.12 + (g - G_S) * 0.03); }
  addShake(6 + g * 2.5);
  gBurst(30 + g * 12, gradeCol(g), W / 2, H / 2 - 20, 500 + g * 90);
}
function updateGacha(dt) {
  const u = gUI, s = gachaSave(), b = clickedBtn();
  u.t += dt; u.ct = (u.ct || 0) + dt; u.msgT -= dt;
  for (const f of u.fx) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 600 * dt; f.vx *= Math.exp(-1.5 * dt); f.life -= dt; }
  u.fx = u.fx.filter(f => f.life > 0);
  const tap = okHit('Enter', 'NumpadEnter', 'Space', 'Mouse0');
  if (u.ph === 'menu') {
    if (navBack() || b === 'back') { SFX.ui(); state = 'title'; return; }
    if (b === 'p1') return startPull(1);
    if (b === 'p10') return startPull(10);
    if (b === 'p100') return startPull(100);
    if (b === 'armory') { SFX.ui(); return openArmory('gacha'); }
    if (navLeft()) { u.sel = (u.sel + 3) % 4; SFX.hover(); }
    if (navRight()) { u.sel = (u.sel + 1) % 4; SFX.hover(); }
    if (navOk()) { if (u.sel < 3) startPull([1, 10, 100][u.sel]); else { SFX.ui(); openArmory('gacha'); } }
    return;
  }
  if (u.ph === 'charge') {
    u.stepT += dt;
    // each colour holds a moment; a stall before the jump to S+ holds longer; a tap skips ahead one step
    const hold = u.step === 0 ? 0.7 : u.steps[u.step] >= G_S ? 0.9 : 0.5, stallHere = u.stall && u.steps[u.step + 1] === G_S;
    if (hit('Escape')) { u.step = u.steps.length - 1; u.stepT = 9; }
    if (u.stepT > hold + (stallHere ? 0.9 : 0) || tap) {
      if (u.step < u.steps.length - 1) { u.step++; gStepUp(); }
      else { u.ph = 'cards'; u.t = 0; u.open = -1; u.flip = 0; SFX.massKill(); addShake(10); gBurst(80, gradeCol(u.best), W / 2, H / 2 - 20, 1100); flashT = Math.max(flashT, 0.2); }
    }
    return;
  }
  if (u.ph === 'cards') {
    if (u.splash) {
      u.splash.t += dt;
      if (u.splash.t > 0.15 && Math.random() < 0.5) gBurst(3, gradeCol(u.splash.g), rand(0, W), -10, 300);
      if ((tap || hit('Escape')) && u.splash.t > 0.6) { u.splash = null; u.flip = 0; }
      return;
    }
    const skip = hit('Escape');
    u.flip += dt;
    while (u.open < u.res.length - 1 && (u.flip > (u.res.length === 1 ? 0.2 : 0.16) || skip || tap)) {
      u.flip = 0; u.open++;
      const r = u.res[u.open];
      (u.ot = u.ot || [])[u.open] = u.ct;
      play(r.g >= G_S ? 'cardEpic' : r.g >= 2 ? 'cardRare' : 'card', { rate: 0.95 + Math.min(r.g, 6) * 0.04 });
      if (r.g >= G_S && !skip) {
        u.splash = { g: r.g, r, t: 0 }; SFX.boss(); flashT = Math.max(flashT, 0.25); addShake(14 + (r.g - G_S) * 3);
        gBurst(120 + (r.g - G_S) * 40, gradeCol(r.g), W / 2, H / 2, 1300);
        return;
      }
      if (!skip) break;
    }
    if (u.open >= u.res.length - 1 && u.flip > 0.5) { u.ph = 'sum'; u.t = 0; }
    return;
  }
  if (u.ph === 'sum') {
    if (!u.back && b === 'again10') return startPull(10);
    if (!u.back && b === 'again1') return startPull(1);
    if (!u.back && b === 'again100') return startPull(100);
    if (b === 'ok' || navBack() || (navOk() && u.t > 0.4)) {
      SFX.ui(); u.ph = 'menu'; u.t = 0;
      if (u.back === 'armory') { u.back = null; state = 'armory'; }
    }
  }
}
// a weapon card: frame in the grade colour, icon, name; face-down shows the card back
function wCard(r, x, y, w, h, up, k = 1) {
  const col = gradeCol(r.g);
  if (!up) {
    pframe(x, y, w, h, { edge: PAL.iron, hi: PAL.iron2, fill: PAL.stone });
    setFont(24, 700); ptext('?', x + w / 2, y + h / 2 + 8, PAL.iron2, { align: 'center' });
    return;
  }
  pframe(x, y, w, h, { edge: col, hi: col, fill: PAL.ink2 });
  if (r.g >= G_S) { ctx.save(); ctx.globalAlpha = 0.18 + 0.1 * Math.sin(time * 6); ctx.fillStyle = col; ctx.fillRect(x + 3, y + 3, w - 6, h - 6); ctx.restore(); }
  setFont(12, 700); ptext(GRADES[r.g].name, x + w / 2, y + 18, col, { align: 'center', sh: PAL.ink });
  drawIcon(r.w.ic === 'chest' ? 'scythe' : r.w.ic, '⚔', x + w / 2, y + h / 2, Math.min(64, w - 20) * k, col);
  setFont(10, 400);
  const nm = r.w.name.length > 7 ? r.w.name.slice(0, 7) + '…' : r.w.name;
  ptext(nm, x + w / 2, y + h - 12, PAL.bone2, { align: 'center' });
  if (r.isNew) tag('NEW', x + 6, y + h - 40, PAL.blood);
  else if (r.back) { setFont(10, 400); ptext(`+${r.back}`, x + w - 6, y + h - 28, PAL.candle, { align: 'right' }); }
  else { setFont(10, 400); ptext(`+${r.ref}`, x + w - 6, y + h - 28, PAL.candle, { align: 'right' }); }
}
function gemReadout(x, y) {
  const s = gachaSave();
  setFont(24, 700); const w = ptext(s.gems.toLocaleString(), x, y, PAL.bone2, { align: 'right', sh: PAL.ink });
  // the soul stone: a small teal diamond in 2px texels
  const cx = px2(x - w - 18), cy = px2(y - 9);
  ctx.fillStyle = PAL.ink; for (let i = -4; i <= 4; i++) ctx.fillRect(cx - (5 - Math.abs(i)) * 2, cy + i * 2, (5 - Math.abs(i)) * 4, 2);
  ctx.fillStyle = PAL.teal2; for (let i = -3; i <= 3; i++) ctx.fillRect(cx - (4 - Math.abs(i)) * 2, cy + i * 2, (4 - Math.abs(i)) * 4, 2);
  ctx.fillStyle = PAL.bone2; ctx.fillRect(cx - 2, cy - 4, 2, 2);
}
function drawGacha() {
  const u = gUI; if (!u) return;
  const s = gachaSave();
  menuBackdrop(u.ph === 'menu' ? 0.78 : 0.9);
  if (u.ph === 'menu') {
    screenHeader('소환', `무기 소환. S 이상 확정까지 ${PITY_HARD - s.pity}회, 지금까지 ${s.pulls.toLocaleString()}회`);
    gemReadout(W - 48, 76);
    // the altar: the boss chest on a pulsing ring
    const pulse = 1 + 0.04 * Math.sin(u.t * 3);
    pxEllipse(W / 2 - 120, 400, 150 * pulse, 46 * pulse, PAL.blood0);
    pxEllipse(W / 2 - 120, 400, 130 * pulse, 38 * pulse, PAL.ink);
    if (ATLAS.it_chest) drawA(atlasImg, 'it_chest', 0, W / 2 - 120, 330 + Math.sin(u.t * 2) * 4, 1, { s: 2 });
    setFont(15, 400); ptext('10회 소환은 B 이상 1장 확정', W / 2 - 120, 480, PAL.bone, { align: 'center' });
    // rates
    const rx = W - 330, ry = 140;
    pframe(rx, ry, 290, 34 + GRADES.length * 30, { fill: PAL.ink2 });
    setFont(12, 700); ptext('등급별 확률', rx + 16, ry + 24, PAL.bone2);
    GRADES.forEach((g, i) => {
      const y = ry + 52 + i * 30;
      setFont(15, 700); ptext(g.name, rx + 16, y, gradeCol(i), { sh: PAL.ink });
      setFont(12, 400); ptext(`${g.rate}%`, rx + 274, y, PAL.bone, { align: 'right' });
      ptext(`무기 ${WEAPONS.filter(w => w.g === i).length}종`, rx + 190, y, PAL.bone0, { align: 'right' });
    });
    const bw = 210, by = 560, bx = W / 2 - 120 - bw * 2 - 24;
    uiButton('p1', bx, by, bw, 52, `1회 소환  ${PULL_COST}`, true, null, u.sel === 0);
    uiButton('p10', bx + bw + 16, by, bw, 52, `10회 소환  ${PULL10_COST.toLocaleString()}`, true, null, u.sel === 1);
    uiButton('p100', bx + (bw + 16) * 2, by, bw, 52, `100회 소환  ${PULL100_COST.toLocaleString()}`, true, null, u.sel === 2);
    uiButton('armory', bx + (bw + 16) * 3, by, bw, 52, `무기고  ${Object.keys(s.owned).length}/${WEAPONS.length}`, true, null, u.sel === 3);
    uiButton('back', 44, H - 58, 160, 40, '뒤로', true);
    if (u.msgT > 0) { setFont(15, 700); ptext(u.msg, W / 2 - 120, 530, PAL.candle, { align: 'center', sh: PAL.ink }); }
    hintRow([['A/D', '이동'], ['Enter', '소환'], ['Esc', '뒤로']], W / 2, H - 22, 11);
    drawGFx();
    return;
  }
  if (u.ph === 'charge') {
    const g = u.steps[u.step], col = gradeCol(g), k = Math.min(1, u.stepT / 0.25);
    // light rays from the altar, faster and wider with each step
    ctx.save(); ctx.translate(W / 2, H / 2 - 20); ctx.rotate(u.t * (0.6 + g * 0.25));
    const n = 10 + g * 2;
    ctx.globalAlpha = 0.14 + g * 0.03; ctx.fillStyle = col;
    for (let i = 0; i < n; i++) { ctx.rotate(Math.PI * 2 / n); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-40 - g * 6, -900); ctx.lineTo(40 + g * 6, -900); ctx.fill(); }
    ctx.restore();
    const sh = (g >= G_S ? 6 : 2) + g;
    const jx = rand(-sh, sh) * (u.stepT < 0.35 ? 1 : 0.4), jy = rand(-sh, sh) * (u.stepT < 0.35 ? 1 : 0.4);
    const sc = 2 + 0.5 * (1 - k) + Math.min(g, 6) * 0.1;
    pxEllipse(W / 2, H / 2 + 60, 160 + g * 10, 40, col);
    pxEllipse(W / 2, H / 2 + 60, 140 + g * 10, 32, PAL.ink);
    if (ATLAS.it_chest) drawA(atlasImg, 'it_chest', 0, W / 2 + jx, H / 2 + 30 + jy, 1, { s: sc });
    setFont(36, 700); ptext(GRADES[g].name, W / 2, 150, col, { align: 'center', sh: PAL.ink, k: 2 });
    setFont(15, 400); ptext(u.step < u.steps.length - 1 ? '탭' : '...', W / 2, H - 80, PAL.bone, { align: 'center' });
    hintRow([['Enter', '빨리'], ['Esc', '건너뛰기']], W / 2, H - 22, 11);
    drawGFx();
    return;
  }
  // cards / summary
  const n = u.res.length, cw = n === 1 ? 200 : 150, ch = n === 1 ? 260 : 190;
  const cols = Math.min(5, n), rows = Math.ceil(n / cols), gap = 22;
  const x0 = W / 2 - (cols * cw + (cols - 1) * gap) / 2, y0 = n === 1 ? 200 : 150;
  u.res.forEach((r, i) => {
    const x = x0 + (i % cols) * (cw + gap), y = y0 + ((i / cols) | 0) * (ch + gap);
    const age = i <= u.open ? u.ct - (u.ot[i] || 0) : -1, ft = 0.16;
    // a light pillar behind B and up, taller and brighter with the grade
    if (age >= 0 && r.g >= 2) {
      const col = gradeCol(r.g), k = Math.min(1, age / 0.25), hgt = (30 + r.g * 22) * k;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (0.05 + r.g * 0.018) * (0.8 + 0.2 * Math.sin(u.ct * 5 + i));
      ctx.fillStyle = col; ctx.fillRect(px2(x + 8), px2(y - hgt), px2(cw - 16), px2(ch + hgt * 2)); ctx.restore();
    }
    // the turn: the back narrows to a line, the face widens out of it
    if (age >= 0 && age < ft) {
      const k = age / ft, up = k > 0.5, sx = Math.max(0.04, Math.abs(1 - 2 * k));
      ctx.save(); ctx.translate(x + cw / 2, 0); ctx.scale(sx, 1); ctx.translate(-(x + cw / 2), 0);
      wCard(r, x, y, cw, ch, up, n === 1 ? 1.4 : 1); ctx.restore();
    } else wCard(r, x, y, cw, ch, age >= 0, n === 1 ? 1.4 : 1);
    if (age >= 0 && age < 0.25 && r.g >= 3) { ctx.fillStyle = `rgba(255,255,255,${0.6 * (1 - age / 0.25)})`; ctx.fillRect(x, y, cw, ch); }
  });
  if (u.ph === 'sum') {
    const s2 = gachaSave(), best = u.res.reduce((a, r) => r.g > a.g ? r : a, u.res[0]);
    setFont(24, 700); ptext(best.g >= G_S ? `${GRADES[best.g].name} 등급 획득` : u.back ? '합성 결과' : '소환 결과', W / 2, 110, best.g >= G_S ? gradeCol(best.g) : PAL.bone2, { align: 'center', sh: PAL.ink });
    gemReadout(W - 48, 76);
    const by = y0 + rows * (ch + gap) + 16;
    if (u.more) { setFont(12, 400); ptext(`이 밖에 ${u.more}개 더`, W / 2, by - 6, PAL.bone0, { align: 'center' }); }
    if (u.back) uiButton('ok', W / 2 - 115, by, 230, 48, '확인', true);
    else {
      uiButton('again1', W / 2 - 482, by, 230, 48, `1회 더  ${PULL_COST}`, s2.gems >= PULL_COST);
      uiButton('again10', W / 2 - 237, by, 230, 48, `10회 더  ${PULL10_COST.toLocaleString()}`, s2.gems >= PULL10_COST);
      uiButton('again100', W / 2 + 8, by, 230, 48, `100회 더  ${PULL100_COST.toLocaleString()}`, s2.gems >= PULL100_COST);
      uiButton('ok', W / 2 + 253, by, 230, 48, '확인', true);
    }
  } else hintRow([['Enter', '넘기기'], ['Esc', '모두 열기']], W / 2, H - 22, 11);
  if (u.splash) drawSplash(u.splash);
  drawGFx();
}
// the full-screen moment for S and up: rotating rays, the grade name slamming in, the weapon large
function drawSplash(sp) {
  const g = sp.g, col = gradeCol(g), k = Math.min(1, sp.t / 0.22), r = sp.r;
  ctx.fillStyle = 'rgba(4,4,6,0.86)'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(sp.t * 0.8);
  ctx.globalAlpha = 0.22; ctx.fillStyle = col;
  for (let i = 0; i < 16; i++) { ctx.rotate(Math.PI / 8); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-70, -1000); ctx.lineTo(70, -1000); ctx.fill(); }
  ctx.restore();
  pxEllipse(W / 2, H / 2 + 10, 150, 150, PAL.ink);
  drawIcon(r.w.ic === 'chest' ? 'scythe' : r.w.ic, '⚔', W / 2, H / 2 + 10, 160, col);
  const big = 72 + (1 - k) * 120;
  ctx.save(); ctx.font = `700 ${big | 0}px ${FONT_UI}`; ctx.textAlign = 'center';
  ctx.fillStyle = PAL.ink; ctx.fillText(GRADES[g].name, W / 2 + 4, 170 + 4); ctx.fillStyle = col; ctx.fillText(GRADES[g].name, W / 2, 170);
  ctx.restore();
  setFont(30, 700); ptext(r.w.name, W / 2, H / 2 + 150, PAL.bone2, { align: 'center', sh: PAL.ink });
  setFont(15, 400); ptext(r.w.desc, W / 2, H / 2 + 182, PAL.bone, { align: 'center', sh: PAL.ink });
  if (r.isNew) { setFont(24, 700); ptext('NEW!', W / 2 + 190, H / 2 - 110, PAL.blood2 || PAL.blood, { align: 'center', sh: PAL.ink }); }
  else { setFont(15, 700); ptext(r.back ? `혼석 +${r.back}` : `강화 +${r.ref}`, W / 2 + 190, H / 2 - 110, PAL.candle, { align: 'center', sh: PAL.ink }); }
  if (sp.t > 0.6) { setFont(12, 400); ptext('탭해서 계속', W / 2, H - 40, PAL.bone0, { align: 'center' }); }
}
function drawGFx() {
  for (const f of gUI.fx) { ctx.fillStyle = f.c; const s = px2(f.w * Math.min(1, f.life / 0.3)); ctx.fillRect(px2(f.x), px2(f.y), s, s); }
}

// ---------------------------------------------------------------- armory (state 'armory'): every weapon, equip one
let aUI = null;
const ARM_COLS = 6, ARM_X = 48, ARM_Y = 140, ARM_CW = 112, ARM_CH = 128, ARM_G = 10;
function openArmory(from = 'title') { const s = gachaSave(); aUI = { from, sel: Math.max(0, WEAPONS.findIndex(w => w.id === s.eq)), msg: '', msgT: 0 }; state = 'armory'; }
function armAt(x, y) {
  for (let i = 0; i < WEAPONS.length; i++) {
    const cx = ARM_X + (i % ARM_COLS) * (ARM_CW + ARM_G), cy = ARM_Y + ((i / ARM_COLS) | 0) * (ARM_CH + ARM_G);
    if (x >= cx && x <= cx + ARM_CW && y >= cy && y <= cy + ARM_CH) return i;
  }
  return -1;
}
function armEquip(i) {
  const s = gachaSave(), w = WEAPONS[i];
  if (!s.owned[w.id]) { SFX.deny(); aUI.msg = '아직 없는 무기'; aUI.msgT = 1.6; return; }
  s.eq = w.id; persist(); SFX.pick(); aUI.msg = `${w.name} 장착`; aUI.msgT = 1.6;
}
function updateArmory(dt) {
  const u = aUI, b = clickedBtn(), n = WEAPONS.length;
  u.msgT -= dt;
  if (navBack() || b === 'back') { SFX.ui(); if (u.from === 'gacha') { state = 'gacha'; gUI.ph = 'menu'; } else state = 'title'; return; }
  const hv = armAt(mx, my);
  if (mouseMoved && hv >= 0 && hv !== u.sel) { u.sel = hv; SFX.hover(); }
  if (hv >= 0 && okHit('Mouse0')) { u.sel = hv; return armEquip(hv); }
  if (navLeft()) { u.sel = (u.sel + n - 1) % n; SFX.hover(); }
  if (navRight()) { u.sel = (u.sel + 1) % n; SFX.hover(); }
  if (navUp()) { u.sel = (u.sel - ARM_COLS + n) % n; SFX.hover(); }
  if (navDown()) { u.sel = (u.sel + ARM_COLS) % n; SFX.hover(); }
  if (navOk()) armEquip(u.sel);
  if (b === 'fuse' || hit('KeyF')) armFuse(WEAPONS[u.sel].g);
  if (b === 'fuseAll' || hit('KeyR')) armFuseAll();
}
function armFuse(g) {
  if (g >= FUSE.length) { SFX.deny(); aUI.msg = '최고 등급은 합성 불가'; aUI.msgT = 1.8; return; }
  const n = fuseCount(g);
  if (!n) { SFX.deny(); aUI.msg = `${GRADES[g].name} 사본 ${FUSE[g] - spareOf(g) % FUSE[g]}개 부족`; aUI.msgT = 1.8; return; }
  startReveal(doFuse(g, n), 'armory');
}
function armFuseAll() {
  const res = fuseAll();
  if (!res.length) { SFX.deny(); aUI.msg = '합성할 사본 없음'; aUI.msgT = 1.8; return; }
  startReveal(res, 'armory');
}
function drawArmory() {
  const u = aUI; if (!u) return;
  const s = gachaSave();
  menuBackdrop(0.82);
  screenHeader('무기고', `${WEAPONS.length}종 중 ${Object.keys(s.owned).filter(k => WPN_BY[k]).length}종 보유, 장착 ${WPN_BY[s.eq].name}`);
  gemReadout(W - 48, 76);
  WEAPONS.forEach((w, i) => {
    const x = ARM_X + (i % ARM_COLS) * (ARM_CW + ARM_G), y = ARM_Y + ((i / ARM_COLS) | 0) * (ARM_CH + ARM_G);
    const own = s.owned[w.id];
    if (own) wCard({ w, g: w.g, isNew: false, ref: refineOf(w.id), back: 0 }, x, y, ARM_CW, ARM_CH, true, 0.8);
    else { pframe(x, y, ARM_CW, ARM_CH, { edge: PAL.ink, hi: PAL.iron, fill: PAL.ink }); setFont(12, 700); ptext(GRADES[w.g].name, x + ARM_CW / 2, y + 18, PAL.iron2, { align: 'center' }); setFont(24, 700); ptext('?', x + ARM_CW / 2, y + ARM_CH / 2 + 10, PAL.iron, { align: 'center' }); }
    if (s.eq === w.id) tag('장착', x + 6, y + ARM_CH - 44, PAL.candle);
    if (i === u.sel) { ctx.fillStyle = PAL.bone2; const b = 4; ctx.fillRect(x - b, y - b, ARM_CW + b * 2, 2); ctx.fillRect(x - b, y + ARM_CH + b - 2, ARM_CW + b * 2, 2); ctx.fillRect(x - b, y - b, 2, ARM_CH + b * 2); ctx.fillRect(x + ARM_CW + b - 2, y - b, 2, ARM_CH + b * 2); }
  });
  // detail panel
  const w = WEAPONS[u.sel], own = s.owned[w.id], px = 800, py = 140, pw = 432, ph = 400;
  pframe(px, py, pw, ph, { fill: PAL.ink2 });
  const col = gradeCol(w.g);
  setFont(15, 700); ptext(GRADES[w.g].name, px + 20, py + 34, col, { sh: PAL.ink });
  setFont(24, 700); ptext(own ? w.name : '???', px + 20, py + 66, own ? PAL.bone2 : PAL.iron2, { sh: PAL.ink });
  if (own) {
    const ref = refineOf(w.id), mul = GRADES[w.g].mul * (1 + 0.1 * ref);
    const rows = [
      ['공격력', `×${mul.toFixed(2)}`], ['공격 속도', `×${w.spd.toFixed(2)}`], ['사거리', `×${w.reach.toFixed(2)}`],
      ['치명타 확률', w.crit ? `+${Math.round(w.crit * 100)}%` : '-'], ['치명타 피해', w.cdm ? `+${Math.round(w.cdm * 100)}%` : '-'],
      ['넉백', `×${w.kb.toFixed(1)}`], ['강화', `+${ref}, 최대 +${REFINE_MAX}`], ['보유 사본', `${own}개`],
    ];
    rows.forEach(([k, v], i) => { setFont(12, 400); ptext(k, px + 20, py + 104 + i * 26, PAL.bone0); setFont(12, 700); ptext(v, px + pw - 20, py + 104 + i * 26, PAL.bone2, { align: 'right' }); });
    setFont(12, 700); ptext('특성', px + 20, py + 322, col);
    setFont(12, 400); plines(wrapText(w.desc, pw - 40), px + 20, py + 346, PAL.bone, 20);
  } else { setFont(12, 400); ptext('소환으로 얻는다.', px + 20, py + 104, PAL.bone0); }
  // fusion for the selected weapon's grade
  const g = w.g, fy = py + ph + 16;
  if (g < FUSE.length) {
    const sp = spareOf(g), nx = GRADES[g + 1];
    setFont(12, 400); ptext(`${GRADES[g].name} 사본 ${sp}개, ${FUSE[g]}개마다 ${nx.name} 1개`, px + 20, fy + 14, PAL.bone);
    uiButton('fuse', px, fy + 26, 210, 44, fuseCount(g) ? `합성 ×${fuseCount(g)}` : '합성', fuseCount(g) > 0, null);
  } else { setFont(12, 400); ptext('최고 등급', px + 20, fy + 14, PAL.bone0); }
  const anyF = FUSE.some((_, i) => fuseCount(i) > 0);
  uiButton('fuseAll', px + 222, fy + 26, 210, 44, '모두 합성', anyF, null);
  if (u.msgT > 0) { setFont(15, 700); ptext(u.msg, W / 2, H - 76, PAL.candle, { align: 'center', sh: PAL.ink }); }
  uiButton('back', 44, H - 58, 160, 40, '뒤로', true);
  hintRow([['WASD', '이동'], ['Enter', '장착'], ['F', '합성'], ['R', '모두 합성'], ['Esc', '뒤로']], W / 2, H - 22, 11);
}
function wrapText(str, maxW) {
  const out = []; let line = '';
  for (const word of str.split(' ')) {
    const t = line ? line + ' ' + word : word;
    if (ctx.measureText(t).width > maxW && line) { out.push(line); line = word; } else line = t;
  }
  if (line) out.push(line);
  return out;
}
// result screen: the stones this run paid (drawScreens, over and win)
function drawGemGain() {
  if (!run || !(run.gems > 0) || overT < 1) return;
  const x = W / 2, y = 34;
  setFont(15, 700);
  const t = `혼석 +${run.gems.toLocaleString()}`, w = ctx.measureText(t).width + 60;
  pframe(px2(x - w / 2), 12, px2(w), 34, { fill: PAL.ink2, edge: PAL.teal, hi: PAL.teal2 });
  ptext(t, x + 10, y + 3, PAL.bone2, { align: 'center' });
}
// cheat: open game/?money to fill 혈정 and 혼석 (refills on every such load)
if (/[?&]money\b/.test(location.search)) { SAVE.blood = gachaSave().gems = 999999999; persist(); }
