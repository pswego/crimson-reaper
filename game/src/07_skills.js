"use strict";
// ================================================================ skills (6 slots, Lv1-5, evolve from a boss chest)
// evoCard = the stat card that must be taken 3 times, with the skill at Lv5, for the chest to evolve it
// desc(lv) shows the numbers of that level, so two levels of one skill never read the same
// level tables, Lv1-Lv5 (index 0-4). A level moves one or two numbers and leaves the rest, the way Vampire Survivors'
// weapon levels do (the sword wave gets a 2nd shot at Lv3, the lightning strikes every second from Lv4), instead of every
// number creeping up a little each level. n = count, dmg = damage, iv = seconds between strikes, ch = chance, r = radius (the area card is multiplied in where it is used)
const SKL = {
  wave:   { n: [1, 1, 2, 2, 3], dmg: [14, 20, 20, 20, 20], pierce: [2, 2, 2, 5, 99], evoDmg: 18 },
  scythe: { n: [1, 2, 2, 3, 4], dmg: [10, 10, 10, 10, 15], r: [95, 95, 130, 130, 130] },
  bolt:   { iv: [2, 2, 2, 1, 1], n: [1, 1, 2, 2, 4], dmg: [30, 40, 40, 40, 50], r: 34 },
  exec:   { pct: [0.05, 0.08, 0.11, 0.15, 0.20] },
  boom:   { ch: [0.10, 0.15, 0.15, 0.25, 0.30], dmg: [20, 20, 30, 30, 30] },
  clone:  { mul: [0.30, 0.40, 0.50, 0.65, 0.65] },   // Lv5: a 2nd clone
  dash:   { dmg: [25, 35, 40, 50, 65] },
  pool:   { ch: [0.30, 0.30, 0.30, 0.30, 0.50], dmg: [4, 6, 6, 8, 8], r: [55, 55, 70, 70, 90] },   // dmg every 0.4s
  ring:   { dmg: [30, 40, 50, 60, 70] },
  hunter: { pct: [0.15, 0.25, 0.30, 0.40, 0.50], gauge: 3 },
  // the on-hit skills (user, 2026-12-28): each works alone, each feeds the next. See onHitSkills
  wound:  { ch: [0.30, 0.30, 0.30, 0.30, 0.50], dps: [4, 6, 6, 8, 8], max: [3, 3, 5, 5, 5] },
  spat:   { ch: [0.20, 0.20, 0.20, 0.20, 0.30], n: [2, 2, 3, 3, 4], dmg: [12, 16, 16, 24, 24], r: 190 },
  brand:  { hits: [9, 9, 7, 7, 6], evoHits: 4, dmg: [20, 30, 30, 40, 40], r: 90, evoR: 125 },
  // the ones without a ceiling (07b_stacks.js). add = layers a blow leaves, dps = a second for each, carry = share handed on at death,
  // up = growth of the whole pile with every blow (evolved), mate = added to it for each of the other three that has evolved too
  // (venomUp), t = seconds it lasts without a new blow
  venom:  { add: [1, 1, 2, 2, 3], dps: [0.5, 1, 1, 1.5, 1.5], carry: 0.5, up: 0.01, mate: 0.004, t: 5, r: 260 },
  kin:    { n: [1, 2, 2, 3, 4], f: [0.35, 0.35, 0.50, 0.50, 0.50], r: 210, evoN: 9, rate: 120, burst: 30 },
  grudge: { up: [0.01, 0.015, 0.02, 0.025, 0.03], evo: 0.015, t: 4 },
  ledger: { up: [0.01, 0.015, 0.02, 0.025, 0.03], evo: 0.025, need: 40, more: 10 },
};
const WOUND_UP = 0.2;   // a brand bursts this much harder for every wound on its bearer
const pctS = v => Math.round(v * 100), pc1 = v => String(Math.round(v * 10) / 10);
const SKILLS = [
  { id: 'wave', name: '초승달 검기', ic: '≋', evoCard: 'aspd', evoName: '폭풍 검기', evoDesc: `이제 공격할 때마다 검기가 나갑니다. 적을 모두 꿰뚫고 ${SKL.wave.evoDmg}의 피해를 줍니다.`,
    desc: lv => `3타를 칠 때마다 검기를 ${SKL.wave.n[lv - 1]}발 날려 ${lv >= 5 ? '맞은 적 모두에게' : `적 ${SKL.wave.pierce[lv - 1]}마리에게까지`} ${SKL.wave.dmg[lv - 1]}의 피해를 줍니다.` },
  { id: 'scythe', name: '회전 낫', ic: '☽', evoCard: 'area', evoName: '사신의 원무', evoDesc: '낫이 8개로 늘어나고, 적중하면 15% 확률로 체력을 1 회복합니다.',
    desc: lv => `낫 ${SKL.scythe.n[lv - 1]}개가 ${lv >= 3 ? '더 넓게 ' : '캐릭터 주위를 '}회전하며 닿은 적에게 ${SKL.scythe.dmg[lv - 1]}의 피해를 줍니다.` },
  { id: 'bolt', name: '붉은 번개', ic: 'ϟ', evoCard: 'crit', evoName: '심판의 번개', evoDesc: '0.7초마다 적 5마리에게 번개가 떨어지며 반드시 치명타로 적중합니다.',
    desc: lv => `${SKL.bolt.iv[lv - 1]}초마다 적 ${SKL.bolt.n[lv - 1]}마리에게 번개가 떨어져 ${SKL.bolt.dmg[lv - 1]}의 피해를 줍니다.` },
  { id: 'exec', name: '단두대', ic: '☠', evoCard: 'critDmg', evoName: '공개 처형', evoDesc: '처형한 적이 폭발해 주변에 28의 피해를 줍니다.',
    desc: lv => `체력이 ${pctS(SKL.exec.pct[lv - 1])}% 이하인 적을 즉시 처형합니다. 보스는 제외됩니다.` },
  { id: 'boom', name: '시체 폭발', ic: '✹', evoCard: 'heat', evoName: '화약고', evoDesc: '50콤보 이상이면 반드시 폭발합니다.',
    desc: lv => `처치한 적이 ${pctS(SKL.boom.ch[lv - 1])}% 확률로 폭발해 주변에 ${SKL.boom.dmg[lv - 1]}의 피해를 줍니다.${lv >= 5 ? ' 폭발로 처치한 적도 폭발합니다.' : ''}` },
  { id: 'clone', name: '도플갱어', ic: '◐', evoCard: 'comboT', evoName: '거울의 방', evoDesc: '분신이 3명이 되고 피해량이 본체와 같아집니다.',
    desc: lv => `분신${lv >= 5 ? ' 2명' : ''}이 공격을 따라 합니다. 분신의 피해량은 본체의 ${pctS(SKL.clone.mul[lv - 1])}%입니다.` },
  { id: 'dash', name: '대시 베기', ic: '➶', evoCard: 'spd', evoName: '제비 베기', evoDesc: '대시를 2회까지 충전합니다.',
    desc: lv => `대시 경로의 적에게 ${SKL.dash.dmg[lv - 1]}의 피해를 줍니다.${lv >= 5 ? ' 대시 쿨타임도 30% 감소합니다.' : ''}` },
  { id: 'pool', name: '썩은 웅덩이', ic: '◍', evoCard: 'steal', evoName: '거머리 늪', evoDesc: '웅덩이가 2배로 커지고 밟고 있으면 체력을 회복합니다.',
    desc: lv => `처치한 적의 자리에 ${pctS(SKL.pool.ch[lv - 1])}% 확률로 웅덩이가 생겨 밟은 적에게 초당 ${Math.round(SKL.pool.dmg[lv - 1] * 2.5)}의 피해를 ${lv >= 5 ? '주고 이동 속도를 감소시킵니다' : '줍니다'}.` },
  { id: 'ring', name: '가시 화관', ic: '⊚', evoCard: 'armor', evoName: '가시 갑주', evoDesc: '3초마다 충격파가 저절로 발동해 50의 피해를 줍니다.',
    desc: lv => `피격 시 충격파가 ${lv >= 5 ? '3번 ' : ''}발동해 주변에 ${SKL.ring.dmg[lv - 1]}의 피해를 줍니다.` },
  { id: 'hunter', name: '큰 놈 전문', ic: '♛', evoCard: 'rage', evoName: '못 참는 놈', evoDesc: `엘리트와 보스를 공격하면 필살기 게이지가 ${SKL.hunter.gauge}배로 찹니다. 게이지가 가득 차면 필살기가 자동으로 발동합니다.`,
    desc: lv => `엘리트와 보스에게 주는 피해가 ${pctS(SKL.hunter.pct[lv - 1])}% 증가합니다.` },
  { id: 'wound', name: '벌어진 상처', ic: '⚔', evoCard: 'dmg', evoName: '아물지 않는 상처', evoDesc: '공격이 적중하면 반드시 출혈을 일으킵니다. 출혈은 사라지지 않고 제한 없이 중첩됩니다.',
    desc: lv => `공격이 적중하면 ${pctS(SKL.wound.ch[lv - 1])}% 확률로 출혈을 일으켜 초당 ${SKL.wound.dps[lv - 1]}의 피해를 줍니다(최대 ${SKL.wound.max[lv - 1]}회 중첩).` },
  { id: 'spat', name: '튀는 피', ic: '✴', evoCard: 'magnet', evoName: '피보라', evoDesc: '튄 피가 다른 적에게 한 번 더 튑니다. 출혈 중인 적을 공격하면 반드시 발동합니다.',
    desc: lv => `공격이 적중하면 ${pctS(SKL.spat.ch[lv - 1])}% 확률로 피가 튀어 주변 적 ${SKL.spat.n[lv - 1]}마리에게 ${SKL.spat.dmg[lv - 1]}의 피해와 출혈을 줍니다.` },
  { id: 'brand', name: '사형수 낙인', ic: '⊗', evoCard: 'kb', evoName: '집행일', evoDesc: `${SKL.brand.evoHits}번 적중하면 낙인이 폭발하고 폭발 범위가 2배로 증가합니다.`,
    desc: lv => `같은 적에게 ${SKL.brand.hits[lv - 1]}번 적중하면 낙인이 폭발해 주변에 ${SKL.brand.dmg[lv - 1]}의 피해를 줍니다. 대상의 출혈 1중첩마다 폭발 피해가 ${pctS(WOUND_UP)}%씩 증가합니다.` },
  { id: 'venom', name: '독 위에 독', ic: '☣', evoCard: 'hp', evoName: '흑사병', evoDesc: `적중할 때마다 대상의 독이 ${pctS(SKL.venom.up)}%씩 증가합니다. 연좌제, 한 놈만 팬다, 살생부를 진화시킬 때마다 증가량이 ${(SKL.venom.mate * 100).toFixed(1)}%씩 늘어납니다.`,
    desc: lv => `공격이 적중할 때마다 적에게 독을 ${SKL.venom.add[lv - 1]}회 중첩시킵니다. 독은 1중첩마다 초당 ${SKL.venom.dps[lv - 1]}의 피해를 주고 적이 죽으면 절반이 근처 적에게 옮겨갑니다.` },
  { id: 'kin', name: '연좌제', ic: '⛓', evoCard: 'area', evoName: '멸문', evoDesc: `피해가 연쇄되어 최대 ${SKL.kin.evoN}마리까지 적중합니다.`,
    desc: lv => `적중한 적 근처의 ${SKL.kin.n[lv - 1]}마리에게도 피해의 ${pctS(SKL.kin.f[lv - 1])}%를 줍니다(적중 시 효과도 발동).` },
  { id: 'grudge', name: '한 놈만 팬다', ic: '✊', evoCard: 'critDmg', evoName: '죽을 때까지 팬다', evoDesc: `공격이 적중할 때마다 그 적이 받는 피해가 ${(SKL.grudge.evo * 100).toFixed(1)}%씩 복리로 증가합니다.`,
    desc: lv => `같은 적을 계속 공격하면 적중할 때마다 그 적이 받는 피해가 ${pc1(SKL.grudge.up[lv - 1] * 100)}%씩 증가합니다. ${SKL.grudge.t}초 동안 공격하지 않으면 초기화됩니다.` },
  { id: 'ledger', name: '살생부', ic: '✎', evoCard: 'xp', evoName: '저승 명부', evoDesc: `살생부에 적힌 이름 1개마다 모든 피해가 ${(SKL.ledger.evo * 100).toFixed(1)}%씩 복리로 증가합니다.`,
    desc: lv => `공격이 ${SKL.ledger.need}번 적중하면 살생부에 이름이 적히고 모든 피해가 ${pc1(SKL.ledger.up[lv - 1] * 100)}% 증가합니다. 이름을 적을 때마다 필요한 적중 횟수가 ${SKL.ledger.more}번씩 늘어납니다.` },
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
// o = where from and which way (the hero, or a spot david's run cuts through: 10g_sande.js)
function fireWave(wv, o = P) {
  const n = wv.evo ? 1 : SKL.wave.n[wv.lv - 1];
  const base = Math.atan2(o.ay, o.ax);
  for (let i = 0; i < n; i++) {
    const a = base + (i - (n - 1) / 2) * 0.22;
    shots.push({ x: o.x + Math.cos(a) * 40, y: o.y + Math.sin(a) * 30, vx: Math.cos(a) * 950, vy: Math.sin(a) * 950 * 0.75, life: 0.6, max: 0.6, sc: areaMul(),
      pierce: wv.evo ? 99 : SKL.wave.pierce[wv.lv - 1], hits: new Set(), dmg: wv.evo ? SKL.wave.evoDmg : SKL.wave.dmg[wv.lv - 1] });
  }
  SFX.swing(1.6);
}
// ---- on-hit skills: any blow counts, a swing, a skill or a weapon ability; damage over time (h.dot) does not.
// wound -> spatter carries the wound to others -> spattered blood counts toward their brands -> a brand bursts harder on
// the wounded and throws blood again. What keeps the ring from running away: a burst neither counts toward brands nor rolls
// for blood, and there is a least time between two spatters and between two bursts (a ripe brand waits for the next blow).
// Without the second one brands alone did half of all damage past wave 30, whatever weapon was in hand
const SPAT_CD = 0.1, BRAND_CD = 0.2;
const woundMax = s => s.evo ? 1e9 : SKL.wound.max[s.lv - 1];
function addWound(e, n = 1) {
  const s = P.sk.wound; if (!s || e.dead) return;
  if (!(e.wnd > 0)) e.wndTick = 0.5;
  e.wnd = Math.min(woundMax(s), (e.wnd || 0) + n); e.wndT = 4;
}
function onHitSkills(e, h, dmg) {
  const p = P, w = p.sk.wound, s = p.sk.spat, b = p.sk.brand;
  if (h.dot) return;
  pileOn(e, h, dmg);
  if (!(w || s || b)) return;
  if (w && (w.evo || Math.random() < SKL.wound.ch[w.lv - 1])) addWound(e);
  if (h.src === 'brand') return;
  if (s && p.spatCd <= 0 && h.src !== 'spat' && Math.random() < (s.evo && e.wnd > 0 ? 1 : SKL.spat.ch[s.lv - 1])) spatter(e, 0, h);
  if (b && !e.dead) {
    e.brand = (e.brand || 0) + 1;
    if (e.brand >= brandHits(b) && p.brandCd <= 0) burstBrand(e, b, h);
  }
}
const brandHits = b => b.evo ? SKL.brand.evoHits : SKL.brand.hits[b.lv - 1];
function burstBrand(e, b, h) {
  e.brand = 0; P.brandCd = BRAND_CD;
  const r = b.evo ? SKL.brand.evoR : SKL.brand.r;
  booms.push({ x: e.x, y: e.y, t: 0.06, gen: 9, r, dmg: SKL.brand.dmg[b.lv - 1] * (1 + WOUND_UP * (e.wnd || 0)), src: 'brand', from: e });
  fxStar(e.x, hitY(e), 60, '#ffb13a');
  if (P.sk.spat) spatter(e, 1, h);
}
// blood flies from e to the nearest others in reach; evolved, the first one it lands on throws it once more (gen 1)
function spatter(e, gen, h0) {
  const lv = P.sk.spat.lv - 1, x = e.x, y = e.y, z = hitY(e), carry = e.wnd > 0, wn = e.wnd || 0;
  P.spatCd = SPAT_CD;
  const near = wpnNear(SKL.spat.n[lv] + 1, e, SKL.spat.r * areaMul()).filter(o => o !== e).slice(0, SKL.spat.n[lv]);
  if (!near.length && !e.dead) near.push(e);   // nobody else about (a lone boss): it splashes back
  near.forEach((o, i) => {
    fxAdd({ k: 'blood', x0: x, y0: z, e: o, x1: o.x, y1: hitY(o), d: 0.2 });
    later(0.1, () => {
      if (o.dead || !P.sk.spat) return;
      if (carry) addWound(o, o === e ? 1 : woundCarry(wn, o));
      damageEnemy(o, { dmg: SKL.spat.dmg[lv], kb: 90, radius: 1, stop: 0, gauge: 0.2, skill: true, src: 'spat', gen }, { x, y, ax: 0, ay: 0 });
      if (!i && !gen && P.sk.spat.evo && o !== e) spatter(o, 1, h0);
    });
  });
}
function tickWounds(dt) {
  const s = P.sk.wound; if (!s) return;
  for (const e of enemies) {
    if (e.dead || !(e.wnd > 0)) continue;
    if (!s.evo && (e.wndT -= dt) <= 0) { e.wnd = 0; continue; }
    if ((e.wndTick -= dt) > 0) continue;
    e.wndTick += 0.5;
    damageEnemy(e, { dmg: SKL.wound.dps[s.lv - 1] * e.wnd * 0.5, kb: 0, radius: 1, stop: 0, gauge: 0.1, skill: true, src: 'wound', dot: true, soft: true }, { x: e.x, y: e.y - 1, ax: 0, ay: 0 });
  }
}
// on the enemies: a drop falling from the wounded, bigger from three wounds, two from six; a brand glowing over whoever is three hits from it
function drawOnHit(x0, x1, y0, y1) {
  const w = P.sk.wound, b = P.sk.brand, v = P.sk.venom; if (!w && !b && !v) return;
  const need = b ? brandHits(b) : 0; let n = 0;
  for (const e of enemies) {
    if (e.dead || e.x < x0 || e.x > x1 || e.y < y0 || e.y > y1 || n > 40) continue;
    if (w && e.wnd > 0) {
      n++; e.wob0 = e.wob0 || Math.random();
      const L = e.fly ? 60 : e.hgt * 0.45, y = hitY(e) + 2;
      for (let i = 0; i < (e.wnd >= 6 ? 2 : 1); i++) { const f = (time * 1.6 + e.wob0 + i * 0.5) % 1; drawPix('gore', e.x + (i ? 9 : -5), y + f * f * L, 0, e.wnd >= 3 && !i ? 2 : 1); }
    }
    if (v && e.ven > 0) {   // bubbles rising off the poisoned, more of them the deeper it is
      n++; e.wob0 = e.wob0 || Math.random();
      const N = Math.min(n > 24 ? 2 : 5, 1 + Math.floor(Math.log10(e.ven + 1) * 1.5)), L = e.fly ? 40 : e.hgt * 0.8;
      for (let i = 0; i < N; i++) { const f = (time * 0.9 + e.wob0 + i / N) % 1; drawPix(i % 3 === 2 ? 'slime' : 'bub', e.x + ((i * 37) % 5 - 2) * 9, hitY(e) + 16 - f * L, 0, i % 2 ? 1 : 2); }
    }
    const left = need - (e.brand || 0);
    if (b && e.brand > 0 && left <= (b.evo ? 2 : 3)) { n++; drawPix(left <= 1 ? blink(8) ? 'brand0' : 'brand1' : left === 2 ? 'brand1' : 'brand2', e.x, e.y - e.z - e.hgt - 16, 0, left <= 1 && e.mass > 2 ? 2 : 1); }
  }
}
// h.gen = how many blasts deep a chain is. It was called depth, the name a swing's hitbox uses for its width, so until
// 2026-12-28 nothing killed by the blade itself ever exploded
function onKillSkills(e, h) {
  const p = P;
  passVenom(e);
  const bm = p.sk.boom;
  if (bm && (h.gen || 0) < (bm.lv >= 5 ? 4 : 1) && booms.length < 30) {
    const ch = bm.evo && combo >= 50 ? 1 : SKL.boom.ch[bm.lv - 1];
    if (Math.random() < ch) booms.push({ x: e.x, y: e.y, t: 0.08, gen: (h.gen || 0) + 1, r: 110, dmg: SKL.boom.dmg[bm.lv - 1] });
  }
  const pl = p.sk.pool;
  if (pl && pools.length < 24 && Math.random() < SKL.pool.ch[pl.lv - 1]) {
    pools.push({ x: e.x, y: e.y, r: SKL.pool.r[pl.lv - 1] * (pl.evo ? 2 : 1) * areaMul(), t: 3, max: 3, tick: 0, dmg: SKL.pool.dmg[pl.lv - 1] });
  }
}
const scytheCount = () => { const s = P.sk.scythe; return s ? s.evo ? 8 : SKL.scythe.n[s.lv - 1] : 0; };
const scytheR = () => { const s = P.sk.scythe; return (s.evo ? 150 : SKL.scythe.r[s.lv - 1]) * areaMul(); };
function scythePos(i, n) {
  const a = time * 3.6 + i * Math.PI * 2 / n, R = scytheR();
  return [P.x + Math.cos(a) * R, P.y + Math.sin(a) * R * 0.6, a];
}
function strikeBolt(e, bl) {
  const R = SKL.bolt.r * areaMul();
  parts.push({ t: 'bolt', x: e.x, y: hitY(e), life: 0.22, max: 0.22, seed: Math.random() * 1000 });
  if (fxRoom('fx_burst', 5)) spawnFx('fx_burst', e.x, hitY(e), 1, 0.3, 0.55 * areaMul(), { rt: true });
  const h = { dmg: SKL.bolt.dmg[bl.lv - 1], kb: 120, radius: 1, stop: 0, gauge: 0.5, skill: true, forceCrit: bl.evo, src: 'bolt' }, at = { x: e.x, y: e.y - 1, ax: 0, ay: 0 };
  damageEnemy(e, h, at);
  // whoever stands right beside the struck one takes half: this is the part the area card widens
  for (const o of enemies) if (o !== e && !o.dead && Math.hypot(o.x - at.x, (o.y - at.y) * 1.4) < R + o.r) damageEnemy(o, { ...h, dmg: h.dmg / 2, gauge: 0.1 }, at);
}
function strikeRing(r, dmg, o = P) {
  const h = { dmg, kb: 650, radius: 1, stop: 0, gauge: 0, skill: true, src: 'ring' };
  const R = r * areaMul();
  if (o === P || fxRoom('fx_ring', 3)) spawnFx('fx_ring', o.x, o.y, 1, 0.4, R * 2 / 150, { rt: true }); else fxRing(o.x, o.y, R, '#ff4466', { w: 6 });
  if (o === P) parts.push({ t: 'glow', x: P.x, y: P.y - 40, r: R, life: 0.25, max: 0.25, c: '255,60,90' });
  for (const e of enemies) if (!e.dead && Math.hypot(e.x - o.x, (e.y - o.y) * 1.4) < R + e.r) damageEnemy(e, h, o === P ? P : { x: o.x, y: o.y, ax: 0, ay: 0 });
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
  p.spatCd -= dt; p.brandCd -= dt;
  tickWounds(dt); tickPiles(dt);
  // orbiting scythes
  const n = scytheCount();
  if (n) {
    const lvl = p.sk.scythe.lv, h = { dmg: SKL.scythe.dmg[lvl - 1], kb: 220, radius: 1, stop: 0, gauge: 0.3, skill: true, src: 'scythe' };
    for (let i = 0; i < n; i++) {
      const [sx, sy] = scythePos(i, n);
      for (const e of enemies) {
        if (e.dead || (e.scyT || 0) > time || Math.hypot(e.x - sx, (e.y - sy) * 1.4) > e.r + 30 * areaMul()) continue;
        e.scyT = time + 0.35;
        damageEnemy(e, h, { x: sx, y: sy, ax: 0, ay: 0 });
        if (p.sk.scythe.evo && Math.random() < 0.15 && canHeal()) healP(1);
      }
    }
  }
  // blood lightning
  const bl = p.sk.bolt;
  if (bl && (p.boltT -= dt) <= 0) {
    p.boltT = bl.evo ? 0.7 : SKL.bolt.iv[bl.lv - 1];
    const cnt = bl.evo ? 5 : SKL.bolt.n[bl.lv - 1];
    const near = enemies.filter(e => !e.dead && e.spawnT <= 0 && Math.abs(e.x - p.x) < 620 && Math.abs(e.y - p.y) < 380);
    for (let i = 0; i < cnt && near.length; i++) strikeBolt(near.splice((Math.random() * near.length) | 0, 1)[0], bl);
    if (cnt) SFX.bolt();
  }
  // explosions (queued so chains ripple outward)
  for (const b of booms) b.t -= dt;
  const go = booms.filter(b => b.t <= 0);
  booms = booms.filter(b => b.t > 0);
  for (const b of go) {
    const R = b.r * areaMul();
    const brand = b.src === 'brand';
    if (brand) {   // bursts come up to five a second: a ring and thrown blood, no light, or the crowd drowns in white
      fxRing(b.x, b.y, R, '#ffb13a', { w: 5 }); burstPix(['splat', 'gore'], 5, b.x, b.y - 40, { g: 900 });
      if (fxRoom('fx_burst', 5)) spawnFx('fx_burst', b.x, b.y - 30, 1, 0.3, R / 130, { rt: true, alpha: 0.6 });
    } else if (!fxRoom('sk_boom', 3)) {
      fxRing(b.x, b.y, R, '#ff9a4a', { w: 6 }); burstPix(['splat', 'gore'], 4, b.x, b.y - 40, { g: 900 });
    } else {
      if (ATLAS.sk_boom) spawnFx('sk_boom', b.x, b.y - 30, 1, 0.45, R * 2.2 / ATLAS.sk_boom[0][2], { rt: true });
      else spawnFx('fx_burst', b.x, b.y - 30, 1, 0.45, R / 70, { rt: true });
      parts.push({ t: 'glow', x: b.x, y: b.y - 30, r: R * 1.2, life: 0.25, max: 0.25, c: '255,120,60' });
    }
    addShake(brand ? 3 : 5); SFX.slam();
    const h = { dmg: b.dmg, kb: brand ? 140 : 450, radius: 1, stop: 0, gauge: 0.5, skill: true, gen: b.gen, src: b.src || 'boom', cull: brand && P.fus.purge ? FUS.purge : 0 };
    for (const e of enemies) if (!e.dead && Math.hypot(e.x - b.x, (e.y - b.y) * 1.4) < R + e.r) damageEnemy(e, h, { x: b.x, y: b.y, ax: 0, ay: 0 });
  }
  // blood pools
  for (const pl of pools) {
    pl.t -= dt; pl.tick -= dt;
    const slow = p.sk.pool && (p.sk.pool.lv >= 5 || p.sk.pool.evo);
    if (pl.tick <= 0) {
      pl.tick = 0.4;
      for (const e of enemies) if (!e.dead && Math.hypot(e.x - pl.x, (e.y - pl.y) * 1.6) < pl.r + e.r * 0.5) {
        damageEnemy(e, { dmg: pl.dmg, kb: 0, radius: 1, stop: 0, gauge: 0.2, skill: true, src: 'pool', dot: true }, { x: pl.x, y: pl.y, ax: 0, ay: 0 });
        if (slow) e.slowT = 0.5;
      }
      if (p.sk.pool && p.sk.pool.evo && Math.hypot(p.x - pl.x, (p.y - pl.y) * 1.6) < pl.r) healP(1);
    }
  }
  for (const pl of pools) if (pl.t <= 0) poolEnd(pl);
  pools = pools.filter(pl => pl.t > 0);
  // shadow clones
  for (const c of cloneQ) c.t -= dt;
  for (const c of cloneQ.filter(c => c.t <= 0)) {
    ghosts.push({ anim: c.anim, fi: c.fi, x: c.o.x, y: c.o.y, face: c.face, life: 0.35, max: 0.35 });
    doHit(c.h, c.o, c.mul); if (c.h.src !== 'relic') cloneWave(c.o);
    SFX.swing(1.3);
  }
  cloneQ = cloneQ.filter(c => c.t > 0);
  // counter rings, thorn armour pulses
  const rg = p.sk.ring;
  for (const r of ringQ) r.t -= dt;
  for (const r of ringQ.filter(r => r.t <= 0)) strikeRing(rg && rg.evo ? 230 : 170, rg ? SKL.ring.dmg[rg.lv - 1] : 30);
  ringQ = ringQ.filter(r => r.t > 0);
  if (rg && rg.evo && (p.thornT -= dt) <= 0) { p.thornT = p.fus.door ? FUS.door : 3; strikeRing(200, p.fus.door ? FUS.doorDmg : 50); }
  // evolved hunter: the special fires itself when the gauge is full
  if (p.sk.hunter && p.sk.hunter.evo && p.gauge >= 100 && p.spcCd <= 0 && (p.state === 'idle' || p.state === 'move' || p.state === 'attack')) startSpecial(0, 0);
  // boss chests
  for (const c of chests) {
    c.t += dt; c.vz -= 1200 * dt; c.z = Math.max(0, c.z + c.vz * dt); if (c.z === 0) c.vz = 0;
    if (c.t > 0.8 && Math.hypot(c.x - p.x, (c.y - p.y) * 1.4) < 72) { c.open = true; openChest(); }   // 50 left it shut for a hero walking along the lower wall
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
      drawA(atlasImg, 'sk_scythe', ((time * 16 + i * 2) | 0) % f.length, sx, y, 1, { s: 64 * areaMul() / Math.max(f[0][2], f[0][3]), alpha: fxVal() });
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
  // many pools at once painted the whole floor red, warnings and all: the more there are, the thinner the coat
  const thin = (pools.length > 5 ? 0.6 : 0.9) * fxLow;
  for (const pl of pools) {
    const a = Math.min(1, pl.t / 0.5) * Math.min(1, (pl.max - pl.t) / 0.15);
    if (ATLAS.sk_pool) {
      const f = ATLAS.sk_pool;
      drawA(atlasImg, 'sk_pool', ((time * 8 + pl.x) | 0) % f.length, pl.x, pl.y, 1, { s: pl.r * 2.2 / f[0][2], alpha: a * thin });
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
      drawA(atlasImg, 'sk_wave', i, s.x, s.y - 40, 1, { s: 120 * (s.sc || 1) / f[0][2], rot: Math.atan2(s.vy, s.vx), alpha: a * fxVal() });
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
// ---------------------------------------------------------------- boss chest: 1, 3 or 5 rewards, one chance in three each
// (user's rule; the roulette is Vampire Survivors' chest). Each reward: the evolution when a skill can evolve, otherwise
// +1 level on an owned skill, and stat cards of at least CHEST.statR once the skills are full
const CHEST = { n: [1, 3, 5], spin: 1.7, gap: 0.32, statR: 2, lock: 0.35 };
function chestReward() {
  const evo = SKILLS.find(s => canEvolve(s));
  if (evo) { P.sk[evo.id].evo = true; SAVE.totals.evos++; return { kind: 'evo', id: evo.id, ic: evo.ic, title: evo.evoName, sub: evo.evoDesc }; }
  const fu = FUSIONS.find(canFuse); if (fu) return fuse(fu);   // 07d_fusions.js
  const ups = P.skOrder.filter(id => P.sk[id].lv < 5);
  if (ups.length) {
    const id = pick(ups), s = SK_BY[id]; addSkill(id, 1); const lv = P.sk[id].lv;
    return { kind: 'skill', id, ic: s.ic, title: `${s.name} Lv${lv}`, sub: s.desc(lv).replace(/\n/g, ' ') };
  }
  const pool = CARDS.filter(c => !P.banned[c.id] && !(c.cap != null && P.st[c.id] >= c.cap - 1e-9));
  if (!pool.length) { P.hp = P.maxHp; return { kind: 'stat', id: 'hp', ic: 'hp', r: CHEST.statR, title: '회복', sub: '체력 전부 회복' }; }
  const c = pick(pool), k = { c, r: Math.max(CHEST.statR, rollRarity()), kind: 'stat' };
  applyCard(k);
  return { kind: 'stat', id: c.id, ic: c.ic, r: k.r, title: c.name, sub: c.fmt(cardVal(k)) };
}
function openChest() {
  const i = (Math.random() * 3) | 0;
  // the rewards are fixed when it opens; the roulette only shows them
  chestUI = { t: 0, n: CHEST.n[i], target: i, idx: 0, acc: 0, done: false, rows: null, shown: 0, wait: 0, miss: null };
  state = 'chest'; SFX.charge();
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
  const mate = fusMate(best.s.id);   // its partner has evolved already: say what the two become
  return `${best.s.name} 진화까지: ${lack.join(', ')}${mate && P.sk[mate.id].evo ? `, 그다음 ${mate.name}와 합체`.replace(/([가-힣])와 /, (m, c) => c + ((c.charCodeAt(0) - 0xac00) % 28 ? '과 ' : '와 ')) : ''}`;
}
function chestShow(u, quiet) {
  const r = u.rows[u.shown++]; u.wait = CHEST.gap; u.lastT = u.t;
  if (r.kind === 'evo') { goldT = 1.2; SFX.card(4); addShake(10); } else if (!quiet) SFX.card(r.kind === 'skill' ? 2 : r.r);
}
function updateChest(dt) {
  const u = chestUI, go = okHit('Enter', 'NumpadEnter', 'Space', 'Mouse0');
  u.t += dt;
  if (!u.done) {
    // the light runs over 1, 3, 5, slower and slower, and stops on the drawn one; a press stops it at once
    u.acc += dt; const k = Math.min(1, u.t / CHEST.spin);
    if (u.acc >= 0.05 + 0.24 * k * k) { u.acc = 0; u.idx = (u.idx + 1) % 3; SFX.card(0); }
    if (go && u.t > CHEST.lock) { u.idx = u.target; u.t = CHEST.spin + 0.01; }
    if (u.t > CHEST.spin && u.idx === u.target) {
      u.done = true; u.rows = []; for (let i = 0; i < u.n; i++) {
        const r = chestReward(), o = r.kind === 'skill' && u.rows.find(q => q.kind === 'skill' && q.id === r.id);
        if (o) { o.up = (o.up || 1) + 1; o.title = r.title; o.sub = r.sub; } else u.rows.push(r);   // the same skill again: one row, two levels up
      }
      u.gems = stoneChest(u.n); stoneAdd('chest', u.gems, P.x, P.y - 165);
      if (!u.rows.some(r => r.kind === 'evo')) u.miss = chestEvoMiss();
      u.wait = 0.25; SFX.lvl(); flashT = 0.12; if (u.n === 5) { addShake(14); SFX.massKill(); }
    }
    return;
  }
  u.wait -= dt;
  if (u.shown < u.rows.length) { if (go) while (u.shown < u.rows.length) chestShow(u, true); else if (u.wait <= 0) chestShow(u); return; }
  if (go && u.wait <= CHEST.gap - CHEST.lock + 0.1) { chestUI = null; state = 'play'; run.areaDue = 1; P.inv = Math.max(P.inv, afterWindowInv()); P.buf = 0; P.sbuf = 0; }
}
const CHEST_ROW = { w: 600, h: 50, gap: 8, y: 376 };
function drawChestUI() {
  const u = chestUI;
  if (!u) return;
  ctx.fillStyle = 'rgba(6,6,8,0.8)'; ctx.fillRect(0, 0, W, H);
  const cx = W / 2, cy = 214, open = u.done;
  ctx.globalCompositeOperation = 'lighter';
  pxLight(cx, cy - 40, open ? 130 + u.n * 16 : 130, [219, 164, 99].map(v => v * (open ? 0.1 : 0.055)), 2, 0.8);
  ctx.globalCompositeOperation = 'source-over';
  if (ATLAS.it_chest) drawA(atlasImg, open && ATLAS.it_chest_open ? 'it_chest_open' : 'it_chest', 0, cx + (open ? 0 : ((u.t * 20) | 0) % 2 ? 2 : -2), cy, 1, { s: 1.25 });
  setFont(36, 700); ptext('보스 상자', cx, 74, PAL.candle, { align: 'center', out: PAL.ink, sh: PAL.candle0, k: 3 });
  // three plates: how many rewards
  CHEST.n.forEach((n, i) => {
    const on = u.idx === i, win = open && on, w = 92, h = win ? 60 : 52, x = px2(cx + (i - 1) * 112 - w / 2), y = px2(290 - h / 2);
    if (open && !on) { pframe(x, y, w, h, { edge: PAL.ink, hi: PAL.stone3, fill: PAL.ink }); setFont(24, 700); ptext(String(n), x + w / 2, y + h / 2 + 9, PAL.iron, { align: 'center' }); return; }
    pframe(x, y, w, h, { edge: on ? PAL.candle : PAL.iron, hi: on ? PAL.flame : PAL.iron2, fill: on ? PAL.stone3 : PAL.stone });
    setFont(24, 700); ptext(String(n), x + w / 2, y + h / 2 + 9, on ? PAL.bone2 : PAL.bone0, { align: 'center', sh: PAL.ink });
  });
  setFont(15, 700); ptext('보상 개수', cx - 178, 296, PAL.bone, { align: 'right', sh: PAL.ink });
  if (!open) return;
  if (!SIM) { setFont(15, 700); ptext(`혼석 +${u.gems.toLocaleString()}`, cx + 178, 296, PAL.teal2, { sh: PAL.ink }); }
  if (u.miss) { setFont(12, 700); ptext(u.miss, cx, 350, PAL.blood3, { align: 'center', sh: PAL.ink }); }
  u.rows.slice(0, u.shown).forEach((o, i) => {
    const evo = o.kind === 'evo', col = evo ? PAL.flame : o.kind === 'skill' ? PAL.blood2 : RAR[o.r].col, late = i === u.shown - 1 && u.t - u.lastT < 0.1 ? 12 : 0;
    const rx = px2(cx - CHEST_ROW.w / 2) + late, y0 = px2(CHEST_ROW.y + i * (CHEST_ROW.h + CHEST_ROW.gap)), y = y0 + CHEST_ROW.h / 2;
    pframe(rx, y0, CHEST_ROW.w, CHEST_ROW.h, { edge: evo ? PAL.candle : col, hi: col, fill: evo ? PAL.stone2 : PAL.stone });
    well(rx + 8, y - 20, 40, 40);
    if (o.fus) skIcon(o.id, rx + 28, y, 32, col); else drawIcon(o.id, o.ic, rx + 28, y, 32, col);
    setFont(15, 400); ptext(o.title, rx + 62, y - 3, evo ? PAL.flame : PAL.bone2, { sh: PAL.ink });
    setFont(12, 400); ptext(o.sub, rx + 62, y + 16, PAL.bone);
    if (o.fus) { setFont(24, 700); ptext('합체', rx + CHEST_ROW.w - 16, y + 9, PAL.flame, { align: 'right', sh: PAL.ink }); }
    else if (o.up) { setFont(12, 700); ptext(`${o.up}단계 상승`, rx + CHEST_ROW.w - 16, y + 6, PAL.candle, { align: 'right', sh: PAL.ink }); }
    else if (evo && ATLAS.w_evolution) drawWord('w_evolution', rx + CHEST_ROW.w - 16, y + 6, 26, 'right');
    else if (o.kind === 'stat') { setFont(12, 700); ptext(RAR[o.r].name, rx + CHEST_ROW.w - 16, y + 6, RAR[o.r].col, { align: 'right', sh: PAL.ink }); }
  });
  if (u.shown >= u.rows.length) hintRow([['Enter', '계속']], W / 2, H - 20, 11);
}
