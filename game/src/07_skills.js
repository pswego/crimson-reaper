"use strict";
// ================================================================ skills (6 slots, Lv1-5, evolve from a boss chest)
// evoCard = the stat card that must be taken 3 times, with the skill at Lv5, for the chest to evolve it
// desc(lv) shows the numbers of that level, so two levels of one skill never read the same
// level tables, Lv1-Lv5 (index 0-4). A level moves one or two numbers and leaves the rest, the way Vampire Survivors'
// weapon levels do (the sword wave gets a 2nd shot at Lv3, the lightning strikes every second from Lv4), instead of every
// number creeping up a little each level. n = count, dmg = damage, iv = seconds between strikes, ch = chance, r = radius (the area card is multiplied in where it is used)
const SKL = {
  wave:   { n: [1, 1, 2, 2, 3], dmg: [14, 18, 18, 20, 20], pierce: [2, 2, 3, 5, 99], evoDmg: 18 },
  scythe: { n: [1, 2, 2, 3, 4], dmg: [8, 8, 11, 11, 14], r: [95, 95, 130, 130, 140] },
  bolt:   { iv: [2, 2, 2, 1, 1], n: [1, 1, 2, 2, 4], dmg: [30, 40, 40, 45, 55], r: 34 },
  exec:   { pct: [0.04, 0.05, 0.10, 0.15, 0.20] },
  boom:   { ch: [0.10, 0.15, 0.20, 0.25, 0.35], dmg: [18, 18, 24, 26, 32] },
  clone:  { mul: [0.30, 0.40, 0.50, 0.65, 0.65] },   // Lv5: a 2nd clone
  dash:   { dmg: [15, 20, 25, 32, 42] },
  pool:   { ch: [0.25, 0.35, 0.35, 0.40, 0.45], dmg: [5, 5, 7, 8, 9], r: [55, 60, 70, 70, 90] },   // dmg every 0.4s
  ring:   { dmg: [30, 35, 50, 60, 70] },
  hunter: { pct: [0.15, 0.25, 0.30, 0.40, 0.50] },
  // the on-hit skills (user, 2026-12-28): each works alone, each feeds the next. See onHitSkills
  wound:  { ch: [0.25, 0.30, 0.30, 0.35, 0.45], dps: [4, 5, 6, 7, 9], max: [3, 3, 5, 5, 6], evoMax: 8 },
  spat:   { ch: [0.15, 0.20, 0.20, 0.25, 0.30], n: [2, 2, 3, 3, 4], dmg: [12, 14, 16, 20, 26], r: 190 },
  brand:  { hits: [9, 8, 8, 7, 6], evoHits: 4, dmg: [22, 26, 26, 32, 38], r: 90, evoR: 125 },
  // hop = how many times one poison may leap on, n = to how many at once, dps = per layer. Most of it is in the leaps: with 5 a layer
  // the poison sitting on a crowd did twice what any other skill does
  venom:  { max: [3, 5, 6, 7, 8], dps: 2, ch: [0.35, 0.40, 0.45, 0.50, 0.60], n: [1, 1, 2, 2, 2], dmg: [8, 9, 9, 10, 12], hop: [2, 3, 3, 4, 5], r: 170, evoMax: 10, evoHop: 8 },
};
// one chain = everything a single blow's poison goes on to set off: seconds between two chains, most leaps in one (evo), seconds a
// leap takes, and from which leap the count is shown
const CHAIN = { cd: 0.35, n: 12, evoN: 20, gap: 0.07, say: 5 };
const WOUND_UP = 0.2;   // a brand bursts this much harder for every wound on its bearer
const pctS = v => Math.round(v * 100);
const SKILLS = [
  { id: 'wave', name: '초승달 검기', ic: '≋', evoCard: 'aspd', evoName: '폭풍 검기', evoDesc: `베기마다 검기가 나가 ${SKL.wave.evoDmg}의 피해로 모든 적을 꿰뚫는다.`,
    desc: lv => `피해 ${SKL.wave.dmg[lv - 1]}짜리 검기 ${SKL.wave.n[lv - 1]}발이 3타마다 날아가 ${lv >= 5 ? '모든 적을' : `적 ${SKL.wave.pierce[lv - 1]}명을`} 꿰뚫는다.` },
  { id: 'scythe', name: '회전 낫', ic: '☽', evoCard: 'area', evoName: '사신의 원무', evoDesc: '낫이 8개로 늘고 벨 때마다 15% 확률로 체력 1을 빨아들인다.',
    desc: lv => `낫 ${SKL.scythe.n[lv - 1]}개가 ${lv >= 3 ? '넓게 ' : ''}몸 주위를 돌며 닿는 적을 ${SKL.scythe.dmg[lv - 1]}씩 벤다.` },
  { id: 'bolt', name: '붉은 번개', ic: 'ϟ', evoCard: 'crit', evoName: '심판의 번개', evoDesc: '0.7초마다 적 5명에게 번개가 꽂히고 모든 번개가 치명타로 터진다.',
    desc: lv => `${SKL.bolt.iv[lv - 1]}초마다 적 ${SKL.bolt.n[lv - 1]}명을 붉은 번개로 내리쳐 ${SKL.bolt.dmg[lv - 1]}의 피해를 입힌다.` },
  { id: 'exec', name: '단두대', ic: '☠', evoCard: 'critDmg', evoName: '공개 처형', evoDesc: '목이 떨어진 적이 터지며 주변에 28의 피해를 흩뿌린다.',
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
  { id: 'wound', name: '벌어진 상처', ic: '⚔', evoCard: 'dmg', evoName: '아물지 않는 상처', evoDesc: `때리면 반드시 상처가 나고 저절로 아물지 않는다. ${SKL.wound.evoMax}개까지 겹친다.`,
    desc: lv => `때리면 ${pctS(SKL.wound.ch[lv - 1])}% 확률로 상처가 나 초당 ${SKL.wound.dps[lv - 1]}씩 피를 흘린다. ${SKL.wound.max[lv - 1]}개까지 겹친다.` },
  { id: 'spat', name: '튀는 피', ic: '✴', evoCard: 'magnet', evoName: '피보라', evoDesc: '튄 피가 한 번 더 튄다. 상처 난 적을 때리면 반드시 튄다.',
    desc: lv => `때리면 ${pctS(SKL.spat.ch[lv - 1])}% 확률로 피가 ${SKL.spat.n[lv - 1]}명에게 튀어 ${SKL.spat.dmg[lv - 1]} 피해. 상처도 옮긴다.` },
  { id: 'brand', name: '사형수 낙인', ic: '⊗', evoCard: 'kb', evoName: '집행일', evoDesc: `낙인이 ${SKL.brand.evoHits}대 만에 터지고 두 배로 넓게 덮친다.`,
    desc: lv => `${SKL.brand.hits[lv - 1]}대 맞은 적은 낙인이 터져 주변에 ${SKL.brand.dmg[lv - 1]} 피해. 상처 하나마다 ${pctS(WOUND_UP)}% 더 아프다.` },
  { id: 'venom', name: '번지는 독', ic: '☣', evoCard: 'hp', evoName: '흑사병', evoDesc: `중독된 적을 때리면 독이 반드시 튀고 ${SKL.venom.evoHop}번 더 튄다.`,
    desc: lv => `공격과 무기 능력이 독을 묻힌다. ${pctS(SKL.venom.ch[lv - 1])}% 확률로 튀고 ${SKL.venom.hop[lv - 1]}번 더 튄다.` },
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
const woundMax = s => s.evo ? SKL.wound.evoMax : SKL.wound.max[s.lv - 1];
function addWound(e, n = 1) {
  const s = P.sk.wound; if (!s || e.dead) return;
  if (!(e.wnd > 0)) e.wndTick = 0.5;
  e.wnd = Math.min(woundMax(s), (e.wnd || 0) + n); e.wndT = 4;
}
function onHitSkills(e, h) {
  const p = P, w = p.sk.wound, s = p.sk.spat, b = p.sk.brand, v = p.sk.venom;
  if (h.dot || !(w || s || b || v)) return;
  if (v) venomHit(e, h, v);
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
  booms.push({ x: e.x, y: e.y, t: 0.06, gen: 9, r, dmg: SKL.brand.dmg[b.lv - 1] * (1 + WOUND_UP * (e.wnd || 0)), src: 'brand', from: e, chain: h.chain, hop: h.hop });
  fxStar(e.x, hitY(e), 60, '#ffb13a');
  if (P.sk.spat) spatter(e, 1, h);
}
// blood flies from e to the nearest others in reach; evolved, the first one it lands on throws it once more (gen 1)
function spatter(e, gen, h0) {
  const lv = P.sk.spat.lv - 1, x = e.x, y = e.y, z = hitY(e), carry = e.wnd > 0;
  P.spatCd = SPAT_CD;
  const near = wpnNear(SKL.spat.n[lv] + 1, e, SKL.spat.r * areaMul()).filter(o => o !== e).slice(0, SKL.spat.n[lv]);
  if (!near.length && !e.dead) near.push(e);   // nobody else about (a lone boss): it splashes back
  near.forEach((o, i) => {
    fxAdd({ k: 'blood', x0: x, y0: z, e: o, x1: o.x, y1: hitY(o), d: 0.2 });
    later(0.1, () => {
      if (o.dead || !P.sk.spat) return;
      if (carry) addWound(o);
      damageEnemy(o, { dmg: SKL.spat.dmg[lv], kb: 90, radius: 1, stop: 0, gauge: 0.2, skill: true, src: 'spat', gen, chain: h0.chain, hop: h0.hop }, { x, y, ax: 0, ay: 0 });
      if (!i && !gen && P.sk.spat.evo && o !== e) spatter(o, 1, h0);
    });
  });
}
// ---- poison (user, 2026-12-28): an on-hit that sets off on-hits that set off on-hits. Swings and weapon abilities leave a layer of it.
// Any blow on the poisoned may throw it to the nearest others, and that leap is a blow too: it poisons, rolls for wounds, blood and
// brands, and may leap again. Blood and brand bursts it sets off carry the same chain. What ends a chain (c): its leaps are
// counted, it is only so many hops deep, it takes nobody twice, and the next one starts CHAIN.cd later
const chainMax = v => v.evo ? CHAIN.evoN : CHAIN.n;
function addVenom(e, n) {
  const v = P.sk.venom; if (!v || e.dead || n <= 0) return;
  if (!(e.ven > 0)) e.venTick = 0.5;
  e.ven = Math.min(v.evo ? SKL.venom.evoMax : SKL.venom.max[v.lv - 1], (e.ven || 0) + n); e.venT = 4;
}
function venomHit(e, h, v) {
  if (!h.skill || h.src === 'wpn') addVenom(e, 1);
  const c = h.chain, hop = h.hop || 0;
  if (!(e.ven > 0) || (c ? c.n >= chainMax(v) || hop >= (v.evo ? SKL.venom.evoHop : SKL.venom.hop[v.lv - 1]) : P.venCd > 0)) return;
  if (v.evo || Math.random() < SKL.venom.ch[v.lv - 1]) throwVenom(e, c || { n: 0, hit: new Set() }, hop, v);
}
function throwVenom(e, c, hop, v) {
  const L = SKL.venom, lv = v.lv - 1, x = e.x, y = e.y, z = hitY(e), r = L.r * areaMul(), give = Math.ceil(e.ven / 2), d2 = o => (o.x - x) ** 2 + ((o.y - y) * 1.4) ** 2;
  if (!c.n) P.venCd = CHAIN.cd;
  c.hit.add(e);
  const near = enemies.filter(o => !o.dead && !o.gold && o.spawnT <= 0.2 && !c.hit.has(o) && d2(o) < r * r).sort((a, b) => d2(a) - d2(b)).slice(0, L.n[lv]);
  if (!near.length && e.hp > 0) { near.push(e); hop++; }   // nobody left to go to (a lone boss): it eats into the same one again, for two hops
  for (const o of near) {
    if (c.n >= chainMax(v)) return;
    const k = ++c.n; c.hit.add(o);
    fxAdd({ k: 'blood', x0: x, y0: z, e: o, x1: o.x, y1: hitY(o), d: 0.24, c0: '#1f4a1a', c1: '#8fdc3c', sp: 'slime' });
    later(CHAIN.gap, () => {
      if (o.dead || !P.sk.venom) return;
      addVenom(o, give); chainSay(c, k, o);
      damageEnemy(o, { dmg: L.dmg[lv], kb: 50, radius: 1, stop: 0, gauge: 0.2, skill: true, src: 'venom', chain: c, hop: hop + 1 }, { x, y, ax: 0, ay: 0 });
    });
  }
}
// one count on screen at a time, following the longest chain; the note climbs with every leap
let chainW = null;
function chainSay(c, k, o) {
  if (SIM) return;
  SFX.chain(k);
  if (k === chainMax(P.sk.venom)) { fxRing(o.x, o.y, 150, '#8fdc3c', { w: 6 }); burstPix(['slime', 'bub'], 8, o.x, hitY(o), { g: 500 }); addShake(4); }
  if (k < CHAIN.say) return;
  const w = chainW && chainW.life > 0 && nums.includes(chainW) ? chainW : null;
  if (w && w.c !== c && w.k > k) return;
  if (w && w.c === c) { if (k > w.k) { w.k = k; w.txt = `독 ${k}연쇄`; w.size = 18 + k; w.life = w.max; w.x = lerp(w.x, o.x, 0.35); w.y = lerp(w.y, hitY(o) - 70, 0.35); } return; }
  if (w) w.life = 0;
  nums.push(chainW = { c, k, x: o.x, y: hitY(o) - 70, txt: `독 ${k}연쇄`, size: 18 + k, col: '#b6f05a', life: 0.7, max: 0.7, vy: -20 });
}
function tickVenom(dt) {
  const v = P.sk.venom; if (!v) return;
  for (const e of enemies) {
    if (e.dead || !(e.ven > 0)) continue;
    if ((e.venT -= dt) <= 0) { e.ven = 0; continue; }
    if ((e.venTick -= dt) > 0) continue;
    e.venTick += 0.5;
    damageEnemy(e, { dmg: SKL.venom.dps * e.ven * 0.5, kb: 0, radius: 1, stop: 0, gauge: 0.1, skill: true, src: 'venom', dot: true, soft: true }, { x: e.x, y: e.y - 1, ax: 0, ay: 0 });
  }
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
      const N = e.ven >= 4 ? 2 : 1, L = e.fly ? 40 : e.hgt * 0.7;
      for (let i = 0; i < N; i++) { const f = (time * 0.9 + e.wob0 + i / N) % 1; drawPix('bub', e.x + (i ? 8 : -8), hitY(e) + 14 - f * L, 0, i ? 1 : 2); }
    }
    const left = need - (e.brand || 0);
    if (b && e.brand > 0 && left <= (b.evo ? 2 : 3)) { n++; drawPix(left <= 1 ? blink(8) ? 'brand0' : 'brand1' : left === 2 ? 'brand1' : 'brand2', e.x, e.y - e.z - e.hgt - 16, 0, left <= 1 && e.mass > 2 ? 2 : 1); }
  }
}
// h.gen = how many blasts deep a chain is. It was called depth, the name a swing's hitbox uses for its width, so until
// 2026-12-28 nothing killed by the blade itself ever exploded
function onKillSkills(e, h) {
  const p = P;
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
  p.spatCd -= dt; p.brandCd -= dt; p.venCd -= dt;
  tickWounds(dt); tickVenom(dt);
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
    const h = { dmg: b.dmg, kb: brand ? 140 : 450, radius: 1, stop: 0, gauge: 0.5, skill: true, gen: b.gen, src: b.src || 'boom', chain: b.chain, hop: b.hop };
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
      drawA(atlasImg, 'sk_scythe', ((time * 16 + i * 2) | 0) % f.length, sx, y, 1, { s: 64 * areaMul() / Math.max(f[0][2], f[0][3]), alpha: optVal('fx') });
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
// ---------------------------------------------------------------- boss chest: 1, 3 or 5 rewards, one chance in three each
// (user's rule; the roulette is Vampire Survivors' chest). Each reward: the evolution when a skill can evolve, otherwise
// +1 level on an owned skill, and stat cards of at least CHEST.statR once the skills are full
const CHEST = { n: [1, 3, 5], spin: 1.7, gap: 0.32, statR: 2, lock: 0.35 };
function chestReward() {
  const evo = SKILLS.find(s => canEvolve(s));
  if (evo) { P.sk[evo.id].evo = true; SAVE.totals.evos++; return { kind: 'evo', id: evo.id, ic: evo.ic, title: evo.evoName, sub: evo.evoDesc }; }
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
  return `${best.s.name} 진화까지: ${lack.join(', ')}`;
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
      u.done = true; u.rows = []; for (let i = 0; i < u.n; i++) u.rows.push(chestReward());
      u.gems = stoneChest(u.n); stoneAdd('chest', u.gems, P.x, P.y - 165);
      if (!u.rows.some(r => r.kind === 'evo')) u.miss = chestEvoMiss();
      u.wait = 0.25; SFX.lvl(); flashT = 0.12; if (u.n === 5) { addShake(14); SFX.massKill(); }
    }
    return;
  }
  u.wait -= dt;
  if (u.shown < u.rows.length) { if (go) while (u.shown < u.rows.length) chestShow(u, true); else if (u.wait <= 0) chestShow(u); return; }
  if (go && u.wait <= CHEST.gap - CHEST.lock + 0.1) { chestUI = null; state = 'play'; P.inv = Math.max(P.inv, afterWindowInv()); P.buf = 0; P.sbuf = 0; }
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
  if (!open) return;
  if (!SIM) { setFont(15, 700); ptext(`혼석 +${u.gems.toLocaleString()}`, cx + 250, 296, PAL.teal2, { sh: PAL.ink }); }
  if (u.miss) { setFont(12, 700); ptext(u.miss, cx, 350, PAL.blood3, { align: 'center', sh: PAL.ink }); }
  u.rows.slice(0, u.shown).forEach((o, i) => {
    const evo = o.kind === 'evo', col = evo ? PAL.flame : o.kind === 'skill' ? PAL.blood2 : RAR[o.r].col, late = i === u.shown - 1 && u.t - u.lastT < 0.1 ? 12 : 0;
    const rx = px2(cx - CHEST_ROW.w / 2) + late, y0 = px2(CHEST_ROW.y + i * (CHEST_ROW.h + CHEST_ROW.gap)), y = y0 + CHEST_ROW.h / 2;
    pframe(rx, y0, CHEST_ROW.w, CHEST_ROW.h, { edge: evo ? PAL.candle : col, hi: col, fill: evo ? PAL.stone2 : PAL.stone });
    well(rx + 8, y - 20, 40, 40);
    drawIcon(o.id, o.ic, rx + 28, y, 32, col);
    setFont(15, 400); ptext(o.title, rx + 62, y - 3, evo ? PAL.flame : PAL.bone2, { sh: PAL.ink });
    setFont(12, 400); ptext(o.sub, rx + 62, y + 16, PAL.bone);
    if (evo && ATLAS.w_evolution) drawWord('w_evolution', rx + CHEST_ROW.w - 16, y + 6, 26, 'right');
    else if (o.kind === 'stat') { setFont(12, 700); ptext(RAR[o.r].name, rx + CHEST_ROW.w - 16, y + 6, RAR[o.r].col, { align: 'right', sh: PAL.ink }); }
  });
  if (u.shown >= u.rows.length) hintRow([['Enter', '계속']], W / 2, H - 20, 11);
}
