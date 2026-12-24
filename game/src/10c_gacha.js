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
  { id: 'd', name: 'D', rate: 37.955, col: '#8a8f98', mul: 0.85, back: 5 },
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
  { id: 'conan', name: 'conan', rate: 0.02, col: '#7dff5a', mul: 2.8, back: 2500 },
  { id: 'naruto', name: 'naruto', rate: 0.012, col: 'fire', mul: 3.3, back: 4000 },
  { id: 'kimbujang', name: 'kimbujang', rate: 0.008, col: '#f4f0ff', mul: 3.9, back: 6000 },
  // new grades go here, above david: david stays the top grade whatever is added (its weapon and the big scene use G_TOP)
  { id: 'david', name: 'david', rate: 0.005, col: 'neon', mul: 5, back: 10000 },
];
const G_TOP = GRADES.length - 1;
const G_S = 4;                       // index of S: S and up is the 'top' pool the pity counts toward
const PULL_COST = 100, PULL10_COST = 1000, PULL100_COST = 10000, PITY_SOFT = 50, PITY_HARD = 70, GIFT_GEMS = 3000, REFINE_MAX = 5;
// fusion: FUSE[g] spare copies of grade g → 1 random weapon of grade g+1. Low grades need many, high ones few
// (doraimon 5 → ruphie 1). Each step costs 2.2x to 8.6x more than the rate gap between the grades, so the
// altar stays the main way up and fusion is where duplicates go (rate ratio next to it: d/c 1.4 … doraimon/ruphie 2.25).
// one number per step, so a grade added above needs one here too; keep the row falling
const FUSE = [12, 10, 9, 8, 8, 7, 7, 6, 6, 5, 4, 4, 3, 3];
// summon level: rises with the total number of pulls, 20 levels with ever longer gaps. As in the big idle gachas
// (MapleStory Idle's weapon summon, Legend of Mushroom's lamp) the rarest grades gain the most: per level conan and up
// +8% (relative), S to ruphie +2.5%, B and A +1%; D and C give up the difference. S and up in all: 8.1% -> 12%
const LV_PULLS = [0, 50, 150, 300, 500, 800, 1200, 1800, 2600, 3600, 5000, 7000, 9500, 12500, 16000, 20000, 25000, 31000, 38000, 50000];
const lvGift = lv => 500 * (lv - 1);   // stones for reaching a level
const G_NEW = GRADES.findIndex(g => g.id === 'conan');   // from here up a grade takes over the whole screen; below it only its card lights up
const sumLv = n => LV_PULLS.filter(v => n >= v).length;
function ratesAt(lv) {
  const k = lv - 1, r = GRADES.map((g, i) => g.rate * (1 + k * (i >= G_NEW ? 0.08 : i >= G_S ? 0.025 : i >= 2 ? 0.01 : 0)));
  const hi = r.slice(2).reduce((a, b) => a + b, 0), lo = r[0] + r[1];
  r[0] *= (100 - hi) / lo; r[1] *= (100 - hi) / lo;
  return r;
}
const curRates = () => ratesAt(sumLv(gachaSave().pulls));
const pct = v => (v >= 10 ? v.toFixed(1) : v >= 1 ? v.toFixed(2) : v.toFixed(v >= 0.1 ? 3 : 4)).replace(/\.?0+$/, '') + '%';
const G_EPIC = 5;                    // pikachu and up: cut-in, confetti, stars; higher grades stack more on top
const ANIM_COL = {
  rainbow: () => `hsl(${(time * 220) % 360},95%,62%)`,
  // yellow to cyan and back, slow enough not to strobe
  neon: () => { const k = 0.5 + 0.5 * Math.sin(time * 5), m = (a, b) => Math.round(a + (b - a) * k).toString(16).padStart(2, '0'); return '#' + m(252, 0) + m(238, 240) + m(10, 255); },
  fire: () => `hsl(${22 + 22 * Math.sin(time * 11)},100%,56%)`,
};
const gradeCol = g => ANIM_COL[GRADES[g].col] ? ANIM_COL[GRADES[g].col]() : GRADES[g].col;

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
  { id: 'miranHorn', name: '미란이의 뿔', g: 11, ic: 'u_crit', spd: 1.25, reach: 1.3, kb: 1.4, crit: 0.15, cdm: 0.6, trait: { k: 'horn', len: 640, w: 74, dmg: 130 }, desc: '3타마다 거대한 뿔이 앞으로 솟아 한 줄에 선 적을 전부 들이받는다. 반드시 치명타, 피해 130.' },
  { id: 'rasengan', name: '나선환', g: 12, ic: 'xp', spd: 1.3, reach: 1.4, kb: 1.2, crit: 0.15, cdm: 0.8, trait: { k: 'spiral', r: 120, tick: 14, dmg: 110 }, desc: '3타마다 소용돌이치는 구슬을 밀어 보낸다. 닿는 동안 14씩 갈아 버리다가 터지면서 110 피해.' },
  { id: 'cqc', name: 'CQC', g: 13, ic: 'rage', spd: 1.6, reach: 1.45, kb: 0.8, crit: 0.2, cdm: 0.9, trait: { k: 'cqc', stun: 0.6, dmg: 170, r: 260, slam: 240 }, desc: '맞은 적은 0.6초 동안 굳는다. 때릴 때마다 가장 가까운 적을 메쳐 170 피해, 3타는 반경 260을 내려찍어 240 피해.' },
  { id: 'sandevistan', name: '싼데비슷한', g: G_TOP, ic: 'u_aspd', spd: 1.7, reach: 1.7, kb: 1.4, crit: 0.25, cdm: 1.2, trait: { k: 'sande', echo: 2, n: 14, dmg: 340, again: 160, slow: 2 }, desc: '잔상이 두 번 더 벤다. 3타마다 적이 2초 동안 느려지고 14명 사이를 내달린다. 멈추는 순간 지나온 적이 한꺼번에 베여 340 피해.' },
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
  wOrbs = []; wHorns = []; wRun = null; wCuts = []; wTrail = []; wTint = 0; wRing = null;
  WPN = { def, ref, mul: GRADES[def.g].mul * (1 + 0.1 * ref), spd: def.spd, reach: def.reach, kb: def.kb, crit: def.crit || 0, cdm: def.cdm || 0, rainT: 0 };
}
let wRun = null, wCuts = [], wTrail = [], wTint = 0, wGhostN = 0, wRing = null;   // david's run
let wOrbs = [], wHorns = [];         // naruto's spirals and conan's horns on the field
// stones at the end of a run (09_player.js buildTally): run.gems, shown on the result screen
function gachaPayout() {
  if (SIM) return;
  const s = gachaSave(), g = Math.round(25 * (wave - (run.free ? run.skipped : 0)) + 100 * run.bossKills + kills / 8 + (run.win ? 500 : 0));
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
  else if (t.k === 'cqc' && !e.boss) e.stun = Math.max(e.stun, t.stun);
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
  else if (t.k === 'horn' && fin) wpnHorn(t);
  else if (t.k === 'spiral' && fin) {
    const [x, y] = aimPos(80, 0);
    if (wOrbs.length > 3) wOrbs.shift();
    wOrbs.push({ x, y, vx: P.ax * 300, vy: P.ay * 220, t: 1.2, tick: 0 }); SFX.charge();
  } else if (t.k === 'cqc') {
    const e = wpnNear(1)[0];
    if (e && Math.hypot(e.x - P.x, e.y - P.y) < 220) { damageEnemy(e, { ...wh(t.dmg, 240), lift: 420 }, { x: P.x, y: P.y, ax: P.ax, ay: P.ay }); spawnFx('fx_spark', e.x, hitY(e), 1, 0.18, 0.8, { rt: true }); }
    if (fin) wpnQuake(t.r, t.slam, 1);
  } else if (t.k === 'sande') wpnSande(t, h, fin);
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
const wpnNear = n => enemies.filter(e => !e.dead && e.spawnT <= 0.2).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y)).slice(0, n);
// conan: a horn as long as half the screen; everything on the line takes a sure crit
function wpnHorn(t) {
  wHorns.push({ x: P.x, y: P.y, ax: P.ax, ay: P.ay, len: t.len, t: 0 });
  for (const e of enemies) {
    if (e.dead) continue;
    const dx = e.x - P.x, dy = (e.y - P.y) * 1.4, rel = dx * P.ax + dy * P.ay;
    if (rel > -20 && rel < t.len + e.r && Math.abs(dy * P.ax - dx * P.ay) < t.w + e.r) damageEnemy(e, { ...wh(t.dmg, 700), forceCrit: true }, { x: P.x, y: P.y, ax: P.ax, ay: P.ay });
  }
  addShake(14); SFX.slam(); SFX.bolt();
}
// david: echoes on every swing. The 3rd one starts a run: the field goes dark, enemies crawl, and the hero sprints from
// one enemy to the next with neon afterimages behind. The cuts are only marked on the way and all go off at the end
function wpnSande(t, h, fin) {
  const [anim, fi] = P.def.frames[P.fi];
  for (let k = 0; k < t.echo; k++) cloneQ.push({ t: 0.05 + k * 0.05, h: { ...h, src: 'wpn' }, o: { x: P.x + P.ax * 30 * (k + 1), y: P.y + P.ay * 22 * (k + 1), ax: P.ax, ay: P.ay }, mul: 0.6, anim, fi, face: P.face });
  if (fin && !wRun && sandeNext(P, new Set())) wRun = { t, i: 0, seen: new Set(), seg: null, wait: 0.07, end: 0, last: null };
}
const SANDE_SEG = 0.06, SANDE_MIN = 5;   // seconds per dash; dashes at least, so a lone boss is crossed again and again
function sandeNext(o, seen) {
  let best = null, bd = 460;
  for (const e of enemies) {
    if (e.dead || e.spawnT > 0.2 || seen.has(e)) continue;
    const d = Math.hypot(e.x - o.x, (e.y - o.y) * 1.4);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
// player state 'sande' (09_player.js updatePlayer). No damage taken; dash or the ultimate can still break it off
function sandeMove(p, dt) {
  const r = wRun; if (!r) return toIdle(p);
  p.inv = Math.max(p.inv, 0.45);
  while (dt > 0) {
    if (r.end > 0) { r.end -= dt; if (r.end <= 0) { sandeBurst(); comboRecover(p); toIdle(p); } return; }
    if (!r.seg) {
      let e = r.i < r.t.n ? sandeNext(p, r.seen) : null;
      if (!e && r.i < SANDE_MIN && r.last && !r.last.dead) e = r.last;
      if (!e) { r.end = 0.16; r.pose = true; return; }
      const again = r.seen.has(e); r.seen.add(e); r.last = e; r.i++;
      let dx = e.x - p.x, dy = e.y - p.y; const l = Math.hypot(dx, dy);
      if (l < 12) { dx = p.face; dy = 0; } else { dx /= l; dy /= l; }
      if (again) { const a = Math.atan2(dy, dx) + rand(-0.5, 0.5); dx = Math.cos(a); dy = Math.sin(a); }
      const over = 60 + e.r;
      r.seg = { x0: p.x, y0: p.y, x1: clamp(e.x + dx * over, 40, ARENA.w - 40), y1: clamp(e.y + dy * over * 0.7, 60, ARENA.h - 20), t: 0, e, again, cut: false, g: 0 };
      if (Math.abs(dx) > 0.1) p.face = Math.sign(dx);
      play('dash', { rate: 1 + r.i * 0.06 });
    }
    const s = r.seg, step = Math.min(dt, SANDE_SEG - s.t, 0.012);
    s.t += step; dt -= step; s.g -= step;
    const k = Math.min(1, s.t / SANDE_SEG);
    p.x = s.x0 + (s.x1 - s.x0) * k; p.y = s.y0 + (s.y1 - s.y0) * k;
    r.slash = k > 0.45;
    if (s.g <= 0) {
      s.g = 0.02; const [anim, fi] = playerFrame();
      ghosts.push({ anim, fi, x: p.x, y: p.y, face: p.face, life: 0.55, max: 0.55 });
    }
    if (!s.cut && k > 0.5) {
      s.cut = true; const e = s.e, a = Math.atan2(s.y1 - s.y0, s.x1 - s.x0);
      wCuts.push({ e, x: e.x, y: hitY(e), a: a + rand(-0.35, 0.35), t: 0, hot: -1, dmg: s.again ? r.t.again : r.t.dmg, side: p.face });
      if (!e.boss) e.stun = Math.max(e.stun || 0, 0.25);
      burstSparks(e.x, hitY(e), p.face, 5, NEON[r.i % 3]);
    }
    if (k >= 0.999) { wTrail.push({ x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1, t: 0 }); r.seg = null; }
  }
}
// sword down: every marked cut opens, one after another within a fraction of a second
function sandeBurst() {
  if (!wRun) return;
  let n = 0; for (const c of wCuts) if (c.hot < 0 && !c.done) c.wait = 0.014 * n++;
  wRun = null;
  if (!n) return;
  addShake(10 + Math.min(8, n)); freeze = Math.max(freeze, 0.05); SFX.special(); if (n > 5) SFX.slam();
  wRing = { x: P.x, y: P.y, t: 0 };
  parts.push({ t: 'glow', x: P.x, y: P.y - 40, r: 240, life: 0.2, max: 0.2, c: '0,240,255', a: 0.45 });
}
function sandeTick(dt) {
  if (wRun && P.state !== 'sande') {
    if (wRun.wait > 0 && P.state !== 'dead') {        // the 3rd blow lands first, then he goes
      wRun.wait -= dt;
      if (wRun.wait <= 0) {
        P.state = 'sande'; P.fi = 0; P.ft = 0; P.lungeT = 0; P.kx = P.ky = 0;
        for (const e of enemies) if (!e.dead && !e.boss) e.slowT = Math.max(e.slowT || 0, wRun.t.slow);
        SFX.special(); freeze = Math.max(freeze, 0.04);
      }
    } else sandeBurst();                              // broken off: what is marked still goes off
  }
  wTint = clamp(wTint + (wRun && P.state === 'sande' ? dt * 9 : -dt * 4), 0, 1);
  if (wRing && (wRing.t += dt) > 0.32) wRing = null;
  for (const q of wTrail) q.t += dt;
  wTrail = wTrail.filter(q => q.t < 0.3);
  for (const c of wCuts) {
    c.t += dt;
    if (!c.e.dead) { c.x = c.e.x; c.y = hitY(c.e); }
    if (c.hot >= 0) { c.hot += dt; continue; }
    if (c.wait == null || (c.wait -= dt) > 0) continue;
    c.hot = 0; c.done = true;
    if (c.e.dead) continue;
    spawnFx('fx_slashX', c.x, c.y, c.side, 0.2, 0.85, { rt: true });
    damageEnemy(c.e, wh(c.dmg, 320), { x: c.e.x - c.side * 40, y: c.e.y, ax: c.side, ay: 0 });
  }
  wCuts = wCuts.filter(c => c.hot < 0.24);
}
// a straight pixel streak in world units: w wide in the middle, pointed as tip says
function neonLine(x0, y0, x1, y1, w, col, tip) {   // tip: true = both ends, 'head' = only the start
  const u = ATLAS_PX, n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / u));
  ctx.fillStyle = col;
  let rx = 0, ry = 0, rh = -1, rn = 0;      // neighbours on the same rows go out as one rect
  const dx = Math.sign(x1 - x0) || 1;
  for (let i = 0; i <= n; i++) {
    const k = i / n, h = Math.max(u, Math.round(w * (tip === 'head' ? k : tip ? 1 - Math.abs(k * 2 - 1) : 1) / u) * u);
    const X = Math.round((x0 + (x1 - x0) * k) / u), Y = Math.round((y0 + (y1 - y0) * k - h / 2) / u);
    if (Y === ry && h === rh && (X - rx) * dx <= rn) { rn = Math.max(rn, (X - rx) * dx + 1); continue; }
    if (rh > 0) ctx.fillRect((dx > 0 ? rx : rx - rn + 1) * u, ry * u, rn * u, rh);
    rx = X; ry = Y; rh = h; rn = 1;
  }
  ctx.fillRect((dx > 0 ? rx : rx - rn + 1) * u, ry * u, rn * u, rh);
}
// under the fighters: the field sinks into a dark teal while he runs (11_render.js)
function wpnUnder(x0, y0, x1, y1) {
  if (wTint <= 0) return;
  ctx.fillStyle = `rgba(0,26,34,${(Math.ceil(wTint * 4) / 4 * 0.72 * optVal('fx')).toFixed(2)})`; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
}
function drawSande() {
  const segs = wTrail.slice(); if (wRun && wRun.seg) segs.push({ x0: wRun.seg.x0, y0: wRun.seg.y0, x1: P.x, y1: P.y, t: 0 });
  for (const q of segs) {
    // speed streaks: a sharp tail that catches up with him, thick at the head; short loose ones beside the main cut of light
    const age = q.t / 0.3; if (age >= 1) continue;
    const dx = q.x1 - q.x0, dy = q.y1 - q.y0, at = f => [q.x0 + dx * f, q.y0 + dy * f], sd = (q.x0 * 7 + q.y0 * 3) | 0;
    for (let i = 0; i < 9; i++) {
      const r = ((sd + i * 37) % 23) / 23, a = Math.max(age, r * 0.55), b = Math.min(1, a + 0.3 + r * 0.4), y = -84 + i * 10 + r * 6;
      if (a < b) { const [xa, ya] = at(a), [xb, yb] = at(b); neonLine(xa, ya + y, xb, yb + y, 4, NEON[(i + (sd & 1)) % 3], 'head'); }
    }
    const [xa, ya] = at(age); neonLine(xa, ya - 42, q.x1, q.y1 - 42, 20 * (1 - age), NEON[1], 'head'); neonLine(xa, ya - 42, q.x1, q.y1 - 42, 9 * (1 - age), '#ffffff', 'head');
  }
  if (wRing) {          // the stop: two broken neon rings race outwards
    const u = ATLAS_PX, k = wRing.t / 0.32, r = 60 + 340 * Math.sqrt(k);
    [[r, NEON[1]], [r * 0.82, NEON[2]]].forEach(([R, c], i) => {
      ctx.fillStyle = c; const n = Math.ceil(R * 6.28 / u), h = Math.max(1, Math.round(5 * (1 - k))) * u;
      for (let q = 0; q < n; q++) { if (((q / 14 | 0) * 7 + i * 3) % 5 < 1 + k * 3) continue; const a = q / n * 6.283; ctx.fillRect(Math.round((wRing.x + Math.cos(a) * R) / u) * u, Math.round((wRing.y + Math.sin(a) * R * 0.5) / u) * u, u, h); }
    });
  }
  for (const c of wCuts) {
    const L = c.hot < 0 ? 46 : 150 + c.hot * 600, w = c.hot < 0 ? 3 : 26 * (1 - c.hot / 0.24), dx = Math.cos(c.a) * L, dy = Math.sin(c.a) * L;
    if (c.hot >= 0) neonLine(c.x - dx, c.y - dy, c.x + dx, c.y + dy, w + 10, NEON[(c.a * 7 | 0) % 2 ? 1 : 2], true);
    neonLine(c.x - dx * 0.92, c.y - dy * 0.92, c.x + dx * 0.92, c.y + dy * 0.92, w, '#ffffff', true);
  }
}
// afterimages of the hero in this weapon's three colours, the drawing still showing through (11_render.js drawGhost)
function drawNeonGhost(g) {
  if (!g.c) g.c = NEON[wGhostN++ % 3];
  let { anim, fi } = g, s = 1; const ch = CHAR_BY[P.char] || CHARS[0];
  if (ch.map) { [anim, fi] = ch.map(anim, fi); s = ch.scale; }
  const f = ATLAS[anim] && ATLAS[anim][fi]; if (!f || !ready) return;
  const u = ATLAS_PX;
  ctx.save(); ctx.globalAlpha = Math.ceil(g.life / g.max * 4) / 4 * 0.95 * optVal('fx'); ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(g.x / u) * u, Math.round(g.y / u) * u); ctx.scale(g.face < 0 ? -1 : 1, 1);
  ctx.drawImage(tinted(anim, fi, g.c, 0.6), -f[4] * s, -f[5] * s, f[2] * s, f[3] * s); ctx.restore();
}
function wpnTick(dt) {
  sandeTick(dt);
  for (const h of wHorns) h.t += dt;
  wHorns = wHorns.filter(h => h.t < 0.32);
  const t = WPN.def.trait;
  for (const o of wOrbs) {
    o.x += o.vx * dt; o.y += o.vy * dt; o.t -= dt; o.tick -= dt;
    if (o.t <= 0) { booms.push({ x: o.x, y: o.y + 30, t: 0.01, depth: 9, r: 200, dmg: t.dmg * WPN.mul, src: 'wpn' }); continue; }
    if (o.tick > 0) continue;
    o.tick = 0.12;
    for (const e of enemies) if (!e.dead && Math.hypot(e.x - o.x, (e.y - o.y) * 1.4) < t.r + e.r) {
      damageEnemy(e, wh(t.tick, 0), { x: o.x, y: o.y, ax: 0, ay: 0 });
      if (!e.boss) { e.kx = (o.x - e.x) * 3 + o.vx; e.ky = (o.y - e.y) * 3 + o.vy; }
    }
  }
  wOrbs = wOrbs.filter(o => o.t > 0);
}
// drawn with the shots (07_skills.js drawShots)
function wpnDraw() {
  drawSande();
  for (const h of wHorns) {
    const k = Math.min(1, h.t / 0.08), fade = h.t > 0.2 ? 1 - (h.t - 0.2) / 0.12 : 1, L = h.len * k;
    for (const rim of [true, false]) for (let d = 30; d < L; d += 8) {   // the dark rim first, whole, then the horn over it
      const w = px2(44 * (1 - d / h.len) * fade) + 2, x = px2(h.x + h.ax * d), y = px2(h.y - 40 + h.ay * d * 0.72 - Math.sin(d / h.len * Math.PI) * 26);
      if (rim) { ctx.fillStyle = PAL.ink; ctx.fillRect(x - 8, y - w / 2 - 4, 18, w + 8); continue; }
      ctx.fillStyle = d % 48 < 8 ? '#5a4a3a' : '#e8dcc0'; ctx.fillRect(x - 4, y - w / 2, 10, w);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 4, y - w / 2, 10, Math.max(2, px2(w / 5)));
    }
  }
  for (const o of wOrbs) {
    const y = o.y - 40, r = 52 + 6 * Math.sin(time * 30);
    pxEllipse(o.x, y, r + 8, r + 8, '#1c5fd0'); pxEllipse(o.x, y, r, r, '#58b8ff'); pxEllipse(o.x, y, r * 0.45, r * 0.45, '#ffffff');
    ctx.fillStyle = '#ffffff';
    for (let a = 0; a < 4; a++) for (let d = 14; d < r + 26; d += 5) { const q = a * Math.PI / 2 + time * 16 + d * 0.045; ctx.fillRect(px2(o.x + Math.cos(q) * d), px2(y + Math.sin(q) * d), 4, 4); }
  }
}
// per frame while fighting (07_skills.js updateSkills): burns tick, the umbrella's rain falls
function wpnUpdate(dt) {
  wpnTick(dt);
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
function pickTop(R) {
  let r = Math.random() * R.slice(G_S).reduce((a, b) => a + b, 0);
  for (let i = G_S; i < R.length; i++) { r -= R[i]; if (r <= 0) return i; }
  return G_S;
}
function rollGrade(pity, floorB, R) {
  if (pity + 1 >= PITY_HARD) return pickTop(R);
  const top = R.slice(G_S).reduce((a, b) => a + b, 0) + Math.max(0, pity + 1 - PITY_SOFT) * 6;
  if (Math.random() * 100 < top) return pickTop(R);
  const from = floorB ? 2 : 0;
  let r = Math.random() * R.slice(from, G_S).reduce((a, b) => a + b, 0);
  for (let i = from; i < G_S; i++) { r -= R[i]; if (r <= 0) return i; }
  return G_S - 1;
}
function doPulls(n) {
  const s = gachaSave(), out = [];
  for (let i = 0; i < n; i++) {
    const floorB = n === 10 && i === n - 1 && !out.some(o => o.g >= 2);
    const g = rollGrade(s.pity, floorB, ratesAt(sumLv(s.pulls)));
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
  const l0 = sumLv(s.pulls), res = doPulls(n), l1 = sumLv(s.pulls);
  startReveal(res, null);
  if (l1 > l0) {
    let gift = 0; for (let l = l0 + 1; l <= l1; l++) gift += lvGift(l);
    s.gems += gift; persist(); gUI.lvUp = l1; gUI.lvGift = gift;
  }
}
// the altar's climb and the card reveal, for pulls and for fusion results (back: the screen to return to)
function startReveal(res, back) {
  if (!gUI) gUI = { ph: 'menu', t: 0, sel: 1, msg: '', msgT: 0, fx: [] };
  if (state !== 'gacha') state = 'gacha';
  // more than ten cards (100 pulls, a big fusion) are dealt as a wall of small ones, rapid fire; the wall holds 100
  const rapid = res.length > 10, more = Math.max(0, res.length - 100);
  if (more) res = res.slice().sort((a, b) => b.g - a.g).slice(0, 100);
  const best = Math.max(...res.map(r => r.g));
  // the altar's climb: starts blue (B), one step per colour up to the best grade; S and up take bigger steps and stall
  const steps = []; for (let g = Math.min(2, best); g <= best; g++) steps.push(g);
  gUI = { ...gUI, back, more, rapid, wait: 0.35, fast: false, lvUp: 0, ot: [], ph: rapid ? 'rapid' : 'charge', t: 0, res, best, steps, step: 0, stepT: 0, stall: best >= G_S && Math.random() < 0.6, open: -1, flip: 0, splash: null, fx: [], rings: [] };
  SFX.charge();
}
function gBurst(n, col, x = W / 2, y = H / 2 - 20, sp = 700) {
  for (let i = 0; i < n; i++) { const a = rand(0, Math.PI * 2), v = rand(sp * 0.3, sp); gUI.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.5, 1.2), max: 1.2, c: col, w: rand(2, 5) }); }
}
// the backdrop hides the camera shake and the world flash, so the altar keeps its own
function gShake(a) { gUI.shake = Math.max(gUI.shake || 0, a * optVal('shake')); }
function gWhite(a) { gUI.white = Math.max(gUI.white || 0, a * optVal('flash')); }
function gRing(col, x = W / 2, y = H / 2 - 20, max = 700) { (gUI.rings || (gUI.rings = [])).push({ t: 0, col, x, y, max }); }
function gConfetti(n, col) {
  for (let i = 0; i < n; i++) gUI.fx.push({ x: rand(0, W), y: rand(-200, -10), vx: rand(-60, 60), vy: rand(80, 260), life: rand(1.6, 2.8), max: 2.8, c: col || `hsl(${rand(0, 360) | 0},95%,62%)`, w: rand(5, 11), conf: true });
}
function gStepUp() {
  const u = gUI, g = u.steps[u.step], col = gradeCol(g);
  u.stepT = 0; u.up = 0;
  const big = g >= G_S;
  play(big ? 'cardEpic' : g >= 3 ? 'cardRare' : 'card', { rate: 0.85 + u.step * 0.07 });
  if (big) { SFX.roar(); gWhite(0.25 + Math.min(g - G_S, 8) * 0.05); }
  if (g >= G_EPIC) SFX.bolt();
  gShake(6 + g * 2.2); gRing(col, W / 2, H / 2 + 30, 500 + g * 60);
  gBurst(30 + g * 12, col, W / 2, H / 2 - 20, 500 + g * 80);
}
function gSplash(r) {
  gUI.splash = { g: r.g, r, t: 0, boom: false, next: 0, stars: 0, beat: 0 };
  if (r.g === G_TOP) { gUI.fx = []; gUI.rings = []; SFX.die(); return; }   // david: the lights go out first (gDavidPre)
  if (r.g >= G_EPIC) SFX.charge(); else gImpact(gUI.splash);
}
// the moment the card lands (after the cut-in for pikachu and up)
function gImpact(sp) {
  const g = sp.g, col = gradeCol(g);
  sp.boom = true; SFX.boss(); play('cardEpic'); if (g >= G_EPIC) SFX.slam(); if (g >= 8) SFX.massKill();
  gWhite(0.4 + Math.min(g - G_S, 8) * 0.06); gShake(16 + (g - G_S) * 3);
  gRing(col, W / 2, H / 2 + 10, 900); gRing('#ffffff', W / 2, H / 2 + 10, 600);
  gBurst(120 + (g - G_S) * 40, col, W / 2, H / 2, 1400);
  if (g >= G_EPIC) gConfetti(60 + g * 10, g >= 9 ? null : col);
  if (g === G_TOP) {
    SFX.special(); SFX.roar(); play('clear'); gWhite(1); gShake(60); gConfetti(260, null);
    for (const [c, m] of [['#fcee0a', 1100], ['#00f0ff', 800], ['#ff2a6d', 500]]) { gRing(c, W / 2, H / 2, m); gBurst(160, c, W / 2, H / 2, 1900); }
  }
}
// david before the impact: heartbeats in the dark, then time crawls while afterimages of a runner cross the screen
const DAVID_PRE = 3;
function gDavidPre(sp) {
  const at = [0.15, 0.55, 0.95, 1.25, 1.5, 1.7, 1.88, 2.04, 2.18, 2.3, 2.42, 2.54, 2.66, 2.78, 2.9];
  while (sp.beat < at.length && sp.t >= at[sp.beat]) { play(sp.beat < 3 ? 'slam' : 'gem', { rate: sp.beat < 3 ? 0.6 : 0.7 + sp.beat * 0.09 }); if (sp.beat === 3) SFX.dash(); gShake(4 + sp.beat * 1.6); sp.beat++; }
}
function gUpdateFx(dt) {
  const u = gUI;
  u.shake = Math.max(0, (u.shake || 0) - dt * 60); u.white = Math.max(0, (u.white || 0) - dt * 2.2); u.up = (u.up || 0) + dt;
  for (const f of u.fx) {
    f.x += f.vx * dt; f.y += f.vy * dt; f.life -= dt;
    if (f.conf) f.x += Math.sin(f.life * 9 + f.w) * 70 * dt;
    else { f.vy += 600 * dt; f.vx *= Math.exp(-1.5 * dt); }
  }
  u.fx = u.fx.filter(f => f.life > 0);
  if (u.rings) { for (const r of u.rings) r.t += dt; u.rings = u.rings.filter(r => r.t < 0.6); }
}
function gUpdateSplash(dt, tap) {
  const u = gUI, sp = u.splash, g = sp.g;
  sp.t += dt;
  if (!sp.boom && g === G_TOP) { gDavidPre(sp); if (sp.t > DAVID_PRE || ((tap || hit('Escape')) && sp.t > 1)) { sp.t = 0; gImpact(sp); } return; }
  if (!sp.boom) { if (sp.t > 0.55 || (tap && sp.t > 0.2)) { sp.t = 0; gImpact(sp); } return; }
  // stars tick in one by one
  const want = Math.min(g - 3, Math.floor((sp.t - 0.25) / 0.09));   // S has one star, david one for every grade above A
  if (want > sp.stars) { sp.stars = want; play('gem', { rate: 0.9 + want * 0.08 }); gShake(3); }
  if (g >= G_EPIC && Math.random() < dt * 14) gConfetti(2, g >= 9 ? null : gradeCol(g));
  // fireworks from jjangu+, more often the higher the grade
  if (g >= 7 && (sp.next -= dt) <= 0) {
    sp.next = Math.max(0.16, 0.7 - (g - 7) * 0.07);
    const x = rand(120, W - 120), y = rand(80, H * 0.6), c = g >= 9 ? `hsl(${rand(0, 360) | 0},95%,62%)` : gradeCol(g);
    gBurst(40, c, x, y, 450); gRing(c, x, y, 140); play('slam', { rate: 1.3 }); if (g >= 11) gShake(8);
  }
  if ((tap || hit('Escape')) && sp.t > (g === G_TOP ? 1.6 : 0.7)) { u.splash = null; u.flip = 0; }
}
function updateGacha(dt) {
  const u = gUI, s = gachaSave(), b = clickedBtn();
  u.t += dt; u.ct = (u.ct || 0) + dt; u.msgT -= dt;
  gUpdateFx(dt);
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
    // colours tick up faster and faster; before the last one (S and up) the altar holds its breath; a tap skips a step
    const last = u.step === u.steps.length - 1, stallHere = u.stall && u.step === u.steps.length - 2;
    const hold = (last ? 1.1 : Math.max(0.2, 0.6 - u.step * 0.04)) + (stallHere ? 1.1 : 0);
    if (stallHere && u.stepT > 0.3) { gShake(3 + u.stepT * 5); if (Math.random() < dt * 8) play('gem', { rate: 0.8 + u.stepT }); }
    if (hit('Escape')) { u.step = u.steps.length - 1; u.stepT = 9; }
    if (u.stepT > hold || tap) {
      if (!last) { u.step++; gStepUp(); }
      else { u.ph = 'cards'; u.t = 0; u.open = -1; u.flip = 0; SFX.massKill(); gShake(14); gWhite(0.7); gRing(gradeCol(u.best), W / 2, H / 2, 900); gBurst(120, gradeCol(u.best), W / 2, H / 2 - 20, 1200); }
    }
    return;
  }
  if (u.ph === 'cards') {
    if (u.splash) return gUpdateSplash(dt, tap);
    const skip = hit('Escape');
    u.flip += dt;
    while (u.open < u.res.length - 1 && (u.flip > (u.res.length === 1 ? 0.2 : 0.16) || skip || tap)) {
      u.flip = 0; u.open++;
      const r = u.res[u.open];
      (u.ot = u.ot || [])[u.open] = u.ct;
      play(r.g >= G_S ? 'cardEpic' : r.g >= 2 ? 'cardRare' : 'card', { rate: 0.95 + Math.min(r.g, 6) * 0.04 });
      if (r.g >= G_NEW) return gSplash(r);   // never skipped past
      if (r.g >= G_S && !skip) {              // S to ruphie: the card itself goes off, and the next one waits a beat
        const n = u.res.length, c = Math.min(5, n), k = r.g - G_S, col = gradeCol(r.g);
        const x = n === 1 ? W / 2 : W / 2 - (c * 172 - 22) / 2 + (u.open % c) * 172 + 75, y = n === 1 ? 330 : 245 + ((u.open / c) | 0) * 212;
        gRing(col, x, y, 180 + k * 40); gBurst(40 + k * 18, col, x, y, 520 + k * 60); gShake(5 + k * 2); if (k > 1) SFX.slam();
        u.flip = -0.15 - k * 0.06;
      }
      if (!skip) break;
    }
    if (u.open >= u.res.length - 1 && u.flip > 0.5) { u.ph = 'sum'; u.t = 0; }
    return;
  }
  if (u.ph === 'rapid') return gUpdateRapid(dt, tap);
  if (u.ph === 'sum') {
    const top = Math.max(...u.res.map(r => r.g));
    if (top >= G_NEW && Math.random() < dt * (4 + top)) gConfetti(1, top >= 9 ? null : gradeCol(top));
    if (!u.back && b === 'again10') return startPull(10);
    if (!u.back && b === 'again1') return startPull(1);
    if (!u.back && b === 'again100') return startPull(100);
    if (b === 'ok' || navBack() || (navOk() && u.t > 0.4)) {
      SFX.ui(); u.ph = 'menu'; u.t = 0;
      if (u.back === 'armory') { u.back = null; state = 'armory'; }
    }
  }
}
// 100 cards at 25 to 40 a second, the tick climbing in pitch; S and up make it catch its breath (longer the higher),
// conan and up stop everything for their full-screen moment. A tap doubles the pace, Esc turns the rest at once
function gUpdateRapid(dt, tap) {
  const u = gUI, n = u.res.length;
  if (u.splash) return gUpdateSplash(dt, tap);
  if (tap) u.fast = true;
  const skip = hit('Escape');
  u.wait -= dt * (u.fast ? 2.2 : 1);
  while (u.open < n - 1 && (u.wait <= 0 || skip)) {
    const r = u.res[++u.open], i = u.open, [x, y] = gCell(i, n);
    u.ot[i] = u.ct;
    if (skip) { if (r.g >= G_NEW) return gSplash(r); continue; }
    // slow start, full speed in the middle, a drag over the last five
    u.wait += i < 12 ? 0.08 - i * 0.0045 : i > n - 7 ? 0.05 + (i - n + 7) * 0.025 : 0.025;
    play('gem', { rate: 0.75 + i / n * 0.9 });
    if (r.g === 3) play('card', { rate: 1.2 });
    if (r.g >= G_S) {
      const c = gradeCol(r.g), k = r.g - G_S;
      if (r.g >= G_NEW) { u.wait = 0.4; return gSplash(r); }
      u.wait = 0.16 + k * 0.05; play(k ? 'cardEpic' : 'cardRare', { rate: 1 + k * 0.03 }); if (k > 1) SFX.slam();
      gShake(5 + k * 3); gRing(c, x + RC_W / 2, y + RC_H / 2, 120 + k * 60); gBurst(18 + k * 14, c, x + RC_W / 2, y + RC_H / 2, 420 + k * 60); if (k > 1) gWhite(0.08 * k);
    }
  }
  if (u.open < n - 1) return;
  if (skip) u.wait = 0; else if (!u.ended) { u.ended = true; u.wait = 0.5; }
  if (u.wait > 0) return;
  u.ended = false; u.ph = 'sum'; u.t = 0;
}
const RC_W = 56, RC_H = 84, RC_G = 4;
const gCell = (i, n) => { const c = Math.min(20, n); return [W / 2 - (c * (RC_W + RC_G) - RC_G) / 2 + (i % c) * (RC_W + RC_G), 134 + ((i / c) | 0) * (RC_H + RC_G)]; };
// the wall: tiny cards, a white pop as each lands, grade colour as frame and wash
function drawRapid(u) {
  const n = u.res.length;
  for (let i = 0; i < n; i++) {
    const [x, y] = gCell(i, n);
    if (i > u.open) { ctx.fillStyle = PAL.stone; ctx.fillRect(x, y, RC_W, RC_H); ctx.fillStyle = PAL.ink2; ctx.fillRect(x + 2, y + 2, RC_W - 4, RC_H - 4); continue; }
    const r = u.res[i], col = gradeCol(r.g), age = u.ct - (u.ot[i] || 0), hop = age < 0.12 ? px2((1 - age / 0.12) * 10) : 0;
    ctx.fillStyle = col; ctx.fillRect(x, y - hop, RC_W, RC_H); ctx.fillStyle = PAL.ink2; ctx.fillRect(x + 2, y - hop + 2, RC_W - 4, RC_H - 4);
    if (r.g >= 2) { ctx.save(); ctx.globalAlpha = r.g >= G_S ? 0.38 : 0.16; ctx.fillStyle = col; ctx.fillRect(x + 2, y - hop + 2, RC_W - 4, RC_H - 4); ctx.restore(); }
    drawIcon(r.w.ic, '⚔', x + RC_W / 2, y - hop + 48, 32, col);
    setFont(10, 400); ptext(GRADES[r.g].name, x + RC_W / 2, y - hop + 16, col, { align: 'center', sh: PAL.ink });
    if (r.isNew) { setFont(10, 400); ptext('NEW', x + RC_W / 2, y - hop + RC_H - 6, PAL.candle, { align: 'center', sh: PAL.ink }); }
    if (r.g >= G_S) { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.strokeRect(x - 1, y - hop - 1, RC_W + 2, RC_H + 2); }
    if (age < 0.09) { ctx.fillStyle = `rgba(255,255,255,${0.8 * (1 - age / 0.09)})`; ctx.fillRect(x, y - hop, RC_W, RC_H); }
  }
  // running tally, best grade first
  const cnt = GRADES.map((_, g) => u.res.reduce((c, r, i) => c + (i <= u.open && r.g === g), 0));
  let x = 48; setFont(12, 700);
  for (let g = G_TOP; g >= 0; g--) if (cnt[g]) x += ptext(`${GRADES[g].name} ${cnt[g]}`, x, 118, gradeCol(g), { sh: PAL.ink }) + 16;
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
  const sh = u.ph === 'menu' ? 0 : u.shake || 0;
  ctx.save(); ctx.translate(px2(rand(-sh, sh)), px2(rand(-sh, sh)));
  drawGachaBody(u, s);
  ctx.restore();
  if (u.white > 0) { ctx.fillStyle = `rgba(255,250,245,${Math.min(0.85, u.white)})`; ctx.fillRect(0, 0, W, H); }
}
function gRays(x, y, rot, n, wide, col, alpha) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = alpha; ctx.fillStyle = col;
  for (let i = 0; i < n; i++) { ctx.rotate(Math.PI * 2 / n); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-wide, -1100); ctx.lineTo(wide, -1100); ctx.fill(); }
  ctx.restore();
}
// a jagged bolt in 4px texels, redrawn differently every frame
function gBolt(x0, y0, x1, y1, col) {
  let x = x0, y = y0;
  for (let i = 1; i <= 10; i++) {
    const nx = x0 + (x1 - x0) * i / 10 + (i < 10 ? rand(-40, 40) : 0), ny = y0 + (y1 - y0) * i / 10, steps = 8;
    for (let k = 0; k < steps; k++) { const px = px2(x + (nx - x) * k / steps), py = px2(y + (ny - y) * k / steps); ctx.fillStyle = col; ctx.fillRect(px - 4, py, 10, 8); ctx.fillStyle = '#fff'; ctx.fillRect(px - 1, py, 4, 8); }
    x = nx; y = ny;
  }
}
function drawGRings() {
  for (const r of gUI.rings || []) {
    const k = r.t / 0.6, rad = r.max * (1 - (1 - k) * (1 - k));
    ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = r.col; ctx.lineWidth = 4 + 18 * (1 - k); ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
}
// big centred lettering with a drop shadow (and a red/cyan split while it is still landing)
function gBig(str, x, y, size, col, split = 0) {
  ctx.save(); ctx.font = `700 ${size | 0}px ${FONT_UI}`; ctx.textAlign = 'center';
  if (split > 0) { ctx.globalAlpha = 0.7; ctx.fillStyle = '#ff2850'; ctx.fillText(str, x - split, y); ctx.fillStyle = '#28e0ff'; ctx.fillText(str, x + split, y); ctx.globalAlpha = 1; }
  ctx.fillStyle = PAL.ink; for (const [dx, dy] of [[5, 5], [-3, 0], [3, 0], [0, -3]]) ctx.fillText(str, x + dx, y + dy);
  ctx.fillStyle = col; ctx.fillText(str, x, y); ctx.restore();
}
function drawGachaBody(u, s) {
  if (u.ph === 'menu') {
    screenHeader('소환', `무기 소환. S 이상 확정까지 ${PITY_HARD - s.pity}회, 지금까지 ${s.pulls.toLocaleString()}회`);
    gemReadout(W - 48, 76);
    // the altar: the boss chest on a pulsing ring
    const pulse = 1 + 0.04 * Math.sin(u.t * 3);
    pxEllipse(W / 2 - 120, 400, 150 * pulse, 46 * pulse, PAL.blood0);
    pxEllipse(W / 2 - 120, 400, 130 * pulse, 38 * pulse, PAL.ink);
    if (ATLAS.it_chest) drawA(atlasImg, 'it_chest', 0, W / 2 - 120, 344 + Math.sin(u.t * 2) * 4, 1, { s: 2 });
    setFont(15, 400); ptext('10회 소환은 B 이상 1장 확정', W / 2 - 120, 480, PAL.bone, { align: 'center' });
    // summon level
    const lv = sumLv(s.pulls), nx = LV_PULLS[lv], lx = W / 2 - 270, k0 = nx ? (s.pulls - LV_PULLS[lv - 1]) / (nx - LV_PULLS[lv - 1]) : 1;
    setFont(15, 700); ptext(`소환 레벨 ${lv}`, lx, 146, PAL.candle, { sh: PAL.ink });
    setFont(12, 400); ptext(nx ? `${(nx - s.pulls).toLocaleString()}회 더 뽑으면 혼석 +${lvGift(lv + 1).toLocaleString()}` : '최고 레벨', lx + 300, 146, PAL.bone0, { align: 'right' });
    box(lx, 154, 300, 8, PAL.ink); box(lx, 154, px2(300 * k0), 8, PAL.candle);
    // rates
    const R = ratesAt(lv), rx = W - 330, ry = 140;
    pframe(rx, ry, 290, 34 + GRADES.length * 25, { fill: PAL.ink2 });
    setFont(12, 700); ptext('등급별 확률', rx + 16, ry + 24, PAL.bone2);
    const RN = nx ? ratesAt(lv + 1) : null;
    ptext(`레벨 ${lv}`, rx + (nx ? 196 : 274), ry + 24, PAL.candle, { align: 'right' }); if (nx) ptext(`레벨 ${lv + 1}`, rx + 274, ry + 24, PAL.bone0, { align: 'right' });
    GRADES.forEach((g, i) => {
      const y = ry + 48 + i * 25;
      setFont(15, 700); ptext(g.name, rx + 16, y, gradeCol(i), { sh: PAL.ink });
      setFont(12, 400); ptext(pct(R[i]), rx + (RN ? 196 : 274), y, PAL.bone, { align: 'right' });
      if (RN) ptext(pct(RN[i]), rx + 274, y, RN[i] > R[i] ? PAL.candle0 : PAL.bone0, { align: 'right' });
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
    // light rays from the altar, faster and wider with each step; a second layer turns the other way from S up
    gRays(W / 2, H / 2 - 20, u.t * (0.6 + g * 0.2), 10 + g, 40 + g * 4, col, Math.min(0.45, 0.14 + g * 0.025));
    if (g >= G_S) gRays(W / 2, H / 2 - 20, -u.t * (1.1 + g * 0.1), 7 + g, 16, '#ffffff', 0.08 + (g - G_S) * 0.012);
    if (g >= G_EPIC) for (let i = 0; i < Math.min(5, g - 4); i++) if (Math.random() < 0.6) gBolt(rand(0, W), -20, W / 2 + rand(-80, 80), H / 2 + 20, col);
    drawGRings();
    const sh = (g >= G_S ? 5 : 2) + g * 0.7;
    const jx = rand(-sh, sh) * (u.stepT < 0.35 ? 1 : 0.4), jy = rand(-sh, sh) * (u.stepT < 0.35 ? 1 : 0.4);
    const sc = 2 + 0.6 * (1 - k) + Math.min(g, 10) * 0.08;
    pxEllipse(W / 2, H / 2 + 60, 160 + g * 8, 40, col);
    pxEllipse(W / 2, H / 2 + 60, 140 + g * 8, 32, PAL.ink);
    if (ATLAS.it_chest) drawA(atlasImg, 'it_chest', 0, W / 2 + jx, H / 2 + 30 + jy, 1, { s: sc });
    const stalled = u.stall && u.best >= G_NEW && u.step === u.steps.length - 2 && u.stepT > 0.35;
    const pop = Math.max(0, 1 - (u.up || 0) / 0.18);
    // the letters are kept for the new grades (and '???' just before one is the tell); the others show by colour alone
    if (stalled || g >= G_NEW) gBig(stalled ? '???' : GRADES[g].name, W / 2, 140, 48 + Math.min(g, 12) * 3 + pop * 50, stalled ? '#ffffff' : col, pop * 14);
    if (g >= G_NEW && u.up < 0.45) gBig('등급 상승', W / 2, 190 - u.up * 40, 24, PAL.bone2);
    setFont(15, 400); ptext(u.step < u.steps.length - 1 ? '탭' : '...', W / 2, H - 80, PAL.bone, { align: 'center' });
    hintRow([['Enter', '빨리'], ['Esc', '건너뛰기']], W / 2, H - 22, 11);
    drawGFx();
    return;
  }
  // cards / summary
  const n = u.res.length, cw = n === 1 ? 200 : 150, ch = n === 1 ? 260 : 190;
  const cols = Math.min(5, n), rows = Math.ceil(n / cols), gap = 22;
  const x0 = W / 2 - (cols * cw + (cols - 1) * gap) / 2, y0 = n === 1 ? 200 : 150;
  if (u.rapid) { drawRapid(u); drawGRings(); }
  else u.res.forEach((r, i) => {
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
    // S and up: a bright band sweeps the face and the edge breathes
    if (age > ft && r.g >= G_S) {
      const col = gradeCol(r.g), sw = ((u.ct * 0.9 + i * 0.17) % 1.6) * (cw + 80) - 60;
      ctx.save(); ctx.beginPath(); ctx.rect(x + 3, y + 3, cw - 6, ch - 6); ctx.clip(); ctx.globalAlpha = 0.28; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(x + sw, y); ctx.lineTo(x + sw + 26, y); ctx.lineTo(x + sw - 24, y + ch); ctx.lineTo(x + sw - 50, y + ch); ctx.fill(); ctx.restore();
      const b = 4 + Math.round(2 + 2 * Math.sin(u.ct * 7 + i)); ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.strokeRect(x - b, y - b, cw + b * 2, ch + b * 2); ctx.restore();
    }
    if (age >= 0 && age < 0.25 && r.g >= 3) { ctx.fillStyle = `rgba(255,255,255,${0.6 * (1 - age / 0.25)})`; ctx.fillRect(x, y, cw, ch); }
  });
  if (u.ph === 'sum') {
    const s2 = gachaSave(), best = u.res.reduce((a, r) => r.g > a.g ? r : a, u.res[0]);
    setFont(24, 700); ptext(best.g >= G_NEW ? `${GRADES[best.g].name} 등급 획득` : u.back ? '합성 결과' : '소환 결과', W / 2, u.rapid ? 74 : 110, best.g >= G_NEW ? gradeCol(best.g) : PAL.bone2, { align: 'center', sh: PAL.ink });
    gemReadout(W - 48, 76);
    const by = u.rapid ? 590 : y0 + rows * (ch + gap) + 16;
    if (u.lvUp) { setFont(15, 700); ptext(`소환 레벨이 ${u.lvUp}로 올랐다. 혼석 +${u.lvGift.toLocaleString()}`, W / 2, by + 74, PAL.candle, { align: 'center', sh: PAL.ink }); }
    if (u.more) { setFont(12, 400); ptext(`이 밖에 ${u.more}개 더`, W / 2, by - 6, PAL.bone0, { align: 'center' }); }
    if (u.back) uiButton('ok', W / 2 - 115, by, 230, 48, '확인', true);
    else {
      uiButton('again1', W / 2 - 482, by, 230, 48, `1회 더  ${PULL_COST}`, s2.gems >= PULL_COST);
      uiButton('again10', W / 2 - 237, by, 230, 48, `10회 더  ${PULL10_COST.toLocaleString()}`, s2.gems >= PULL10_COST);
      uiButton('again100', W / 2 + 8, by, 230, 48, `100회 더  ${PULL100_COST.toLocaleString()}`, s2.gems >= PULL100_COST);
      uiButton('ok', W / 2 + 253, by, 230, 48, '확인', true);
    }
  } else hintRow([['Enter', u.rapid ? '더 빨리' : '넘기기'], ['Esc', '모두 열기']], W / 2, H - 22, 11);
  if (u.splash) drawSplash(u.splash);
  drawGFx();
}
// the full-screen moment, for the new grades only (G_NEW and up): black cut-in with a slash of light first, then rays, rings,
// confetti, stars and the odds of the card; jjangu+ fireworks; the four top grades add lightning and speed lines
function drawSplash(sp) {
  const g = sp.g, col = gradeCol(g), r = sp.r;
  if (!sp.boom && g === G_TOP) return drawDavidPre(sp);
  if (!sp.boom) {
    ctx.fillStyle = '#030305'; ctx.fillRect(-40, -40, W + 80, H + 80);
    const k = Math.min(1, sp.t / 0.5), ww = W * 1.3 * k, hh = 2 + k * k * k * 90;
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-0.16);
    ctx.fillStyle = col; ctx.fillRect(-ww / 2, -hh / 2, ww, hh); ctx.fillStyle = '#fff'; ctx.fillRect(-ww / 2, -hh / 5, ww, hh / 2.5);
    ctx.restore();
    for (let i = 0; i < 3 + g; i++) { const a = rand(0, 6.28), d = 420 * (1 - k) + rand(20, 120); ctx.fillStyle = col; ctx.fillRect(px2(W / 2 + Math.cos(a) * d), px2(H / 2 + Math.sin(a) * d), 6, 6); }
    return;
  }
  const k = Math.min(1, sp.t / 0.22), pulse = 1 + 0.03 * Math.sin(sp.t * 9);
  ctx.fillStyle = 'rgba(4,4,6,0.9)'; ctx.fillRect(-40, -40, W + 80, H + 80);
  gRays(W / 2, H / 2 + 10, sp.t * 0.8, 16, 70, col, 0.26);
  if (g >= G_EPIC) gRays(W / 2, H / 2 + 10, -sp.t * 1.5, 24, 18, g >= 9 ? gradeCol(10) : '#ffffff', 0.14);
  if (g >= 11) {
    for (let i = 0; i < 40; i++) { const a = rand(0, 6.28), d = rand(260, 700), l = rand(60, 220); ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(a); ctx.globalAlpha = 0.5; ctx.fillStyle = col; ctx.fillRect(d, -2, l, 3); ctx.restore(); }
    for (let i = 0; i < g - 10; i++) if (Math.random() < 0.5) gBolt(rand(0, W), -20, rand(W * 0.15, W * 0.85), H + 20, col);
  }
  if (g === G_TOP) drawDavidBack(sp);
  drawGRings();
  pxEllipse(W / 2, H / 2 + 10, 150 * pulse, 150 * pulse, col);
  pxEllipse(W / 2, H / 2 + 10, 138 * pulse, 138 * pulse, PAL.ink);
  drawIcon(r.w.ic === 'chest' ? 'scythe' : r.w.ic, '⚔', W / 2, H / 2 + 10 + Math.sin(sp.t * 3) * 6, 160 + (1 - k) * 120, col);
  gBig(GRADES[g].name, W / 2, 168, 84 + (1 - k) * 160 + Math.min(g, 12) * 2, col, g === G_TOP ? 8 + 4 * Math.sin(sp.t * 6) + Math.max(0, 1 - sp.t / 0.5) * 30 : Math.max(0, 1 - sp.t / 0.5) * 18);
  if (sp.stars > 0) { setFont(24, 700); ptext('★'.repeat(sp.stars), W / 2, 214, PAL.candle, { align: 'center', sh: PAL.ink }); }
  gBig(r.w.name, W / 2, H / 2 + 196, 36, PAL.bone2);
  setFont(15, 400); ptext(r.w.desc, W / 2, H / 2 + 226, PAL.bone, { align: 'center', sh: PAL.ink });
  if (sp.t > 0.5) gBig(`확률 ${pct(curRates()[g])}`, W / 2 - 300, H / 2 + 20, 30 * pulse, col);
  if (r.isNew) gBig('NEW!', W / 2 + 300, H / 2 + 20, 44 * pulse, '#ff4a2a');
  else gBig(r.back ? `혼석 +${r.back}` : `강화 +${r.ref}`, W / 2 + 300, H / 2 + 20, 30, PAL.candle);
  if (sp.t > 0.7) { setFont(12, 400); ptext('탭해서 계속', W / 2, H - 22, PAL.bone0, { align: 'center' }); }
}
// one frame of the hero as a flat colour, cached
const NEON = ['#fcee0a', '#00f0ff', '#ff2a6d'], tintC = {};
function tinted(name, i, col, amt) {
  const key = name + i + (col || '') + amt; if (tintC[key]) return tintC[key];
  const f = ATLAS[name][i], k = texOf(f), w = Math.round(f[2] / k), h = Math.round(f[3] / k);
  const c = tintC[key] = document.createElement('canvas'); c.width = w; c.height = h;
  const q = c.getContext('2d'); q.drawImage(atlasImg[pageOf(f)], f[0], f[1], w, h, 0, 0, w, h);
  if (col) { q.globalCompositeOperation = 'source-atop'; q.globalAlpha = amt; q.fillStyle = col; q.fillRect(0, 0, w, h); }
  return c;
}
function gRunner(name, i, x, y, sc, col, alpha) {
  const f = ATLAS[name] && ATLAS[name][i]; if (!f || !ready) return;
  const k = texOf(f), w = Math.round(f[2] / k), h = Math.round(f[3] / k), c = tinted(name, i, col, 1);
  ctx.save(); ctx.globalAlpha = alpha; ctx.imageSmoothingEnabled = false;
  ctx.drawImage(c, px2(x - f[4] / k * sc), px2(y - f[5] / k * sc), w * sc, h * sc); ctx.restore();
}
function drawDavidPre(sp) {
  const t = sp.t;
  ctx.fillStyle = '#020204'; ctx.fillRect(-60, -60, W + 120, H + 120);
  if (t < 1.25) {      // three heartbeats: a line across the dark that jumps, brighter each time
    const n = t > 0.95 ? 3 : t > 0.55 ? 2 : t > 0.15 ? 1 : 0, since = t - [0, 0.15, 0.55, 0.95][n], a = n ? Math.max(0, 1 - since / 0.4) : 0;
    for (let x = 0; x < W; x += 6) { const d = Math.abs(x - W / 2), y = d < 120 ? Math.sin(x * 0.11) * 70 * n * a * (1 - d / 120) : 0; ctx.fillStyle = NEON[(n + 2) % 3]; ctx.fillRect(x, px2(H / 2 + y), 6, 4); }
    return;
  }
  // the run: he crosses fast, slows to a crawl in the middle, and the afterimages pile up behind
  const k = (t - 1.25) / (DAVID_PRE - 1.25), pos = q => -200 + (W / 2 + 200) * (1 - (1 - q) ** 3);
  for (let i = 0; i < 46; i++) { const y = (i * 97) % H, l = 120 + (i * 53) % 420, x = W - ((t * (2600 * (1 - k) + 200) + i * 211) % (W + l)); ctx.fillStyle = NEON[i % 3]; ctx.globalAlpha = 0.16 + k * 0.2; ctx.fillRect(px2(x), y, l, 2); }
  ctx.globalAlpha = 1;
  for (let i = 16; i > 0; i--) { const q = k - i * 0.028; if (q > 0) gRunner('run', Math.floor(q * 26) % 8, pos(q) - i * 26 * k, H / 2 + 170, 6, NEON[i % 3], 0.75 * (1 - i / 18)); }
  gRunner('run', Math.floor(k * 26) % 8, pos(k), H / 2 + 170, 6, null, 1);
  for (let i = 0; i < 24 * k; i++) { const a = i * 2.4 + t, d = 700 * (1 - k) + 160; ctx.fillStyle = NEON[i % 3]; ctx.fillRect(px2(W / 2 + Math.cos(a) * d), px2(H / 2 + Math.sin(a) * d), 8, 8); }
}
// behind the weapon after the impact: runners streaming past both ways, neon bars, a second fan of rays
function drawDavidBack(sp) {
  gRays(W / 2, H / 2 + 10, sp.t * 2.1, 9, 34, '#00f0ff', 0.2); gRays(W / 2, H / 2 + 10, -sp.t * 1.3, 11, 26, '#ff2a6d', 0.18);
  for (let r = 0; r < 2; r++) for (let i = 7; i >= 0; i--) {
    const x = ((sp.t * 520 + r * 700 - i * 44) % (W + 700)) - 250;
    gRunner('run', (((sp.t * 14) | 0) + 8 - i % 8) % 8, r ? x : x, r ? H - 24 : 250, 4, i ? NEON[(i + r) % 3] : '#ffffff', i ? 0.6 * (1 - i / 9) : 0.95);
  }
  for (const [y, c] of [[28, '#fcee0a'], [H - 14, '#00f0ff']]) { ctx.fillStyle = c; for (let x = -((sp.t * 240) % 48) - 48; x < W + 48; x += 48) ctx.fillRect(px2(x), y - 8, 28, 8); }
}
function drawGFx() {
  for (const f of gUI.fx) {
    ctx.fillStyle = f.c; const s = px2(f.w * Math.min(1, f.life / 0.3));
    if (f.conf) ctx.fillRect(px2(f.x), px2(f.y), s, px2(Math.max(2, s * Math.abs(Math.sin(f.life * 7 + f.w)))));
    else ctx.fillRect(px2(f.x), px2(f.y), s, s);
  }
}

// ---------------------------------------------------------------- armory (state 'armory'): every weapon, equip one
let aUI = null;
const ARM_COLS = 7, ARM_X = 48, ARM_Y = 140, ARM_CW = 98, ARM_CH = 128, ARM_G = 8;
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
// cheat: open game/?money to fill 혈정 and 혼석 (refills on every such load) and to start at any wave (03_state.js)
if (CHEAT) { SAVE.blood = gachaSave().gems = 999999999; persist(); }
