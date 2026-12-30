"use strict";
// ================================================================ what each hero does that nobody else does (user, 2026-12-29)
// Until now a hero was two numbers, and the reaper not even that. Each has an ability of its own with a meter in the HUD, a kind of
// weapon that suits the hand (WEAPONS fit, 10c_gacha.js) and a level that grows with the waves fought (SAVE.heroXp).
// The table data (name, price, sheet) is CHARS in 03_state.js; the five newer ones bring a skill along (start).
const FIT = 0.2, FIT_NM = { far: '사거리', fast: '속공', heavy: '중량', crit: '치명타', fin: '3타' };
const HLV = [0, 15, 35, 60, 90, 125, 165, 210, 260, 320];   // waves fought for each level
const HUP = { dmg: 0.02, hp: 3, own: 0.08 };                 // a level: damage, max HP, the hero's own ability
const heroXp = id => (SAVE.heroXp && SAVE.heroXp[id]) || 0;
const heroLv = id => { const x = heroXp(id); let n = 1; while (n < HLV.length && x >= HLV[n]) n++; return n; };
const HERO = {
  reaper:      { tag: 'far', need: 30, r: 230, dmg: 130, grow: 0.01 },
  berserker:   { tag: 'fast', rage: 4, rageSpd: 0.35 },
  gravekeeper: { tag: 'far', n: 3, fin: 2, dmg: 0.3, pile: 1 / 3, range: 560, pierce: 1, finPierce: 5, ramp: 0.01, max: 0.8, keep: 1.6, need: 300, more: 2 },
  dancer:      { tag: 'crit', t: 2.2, back: 0.4 },
  knight:      { tag: 'heavy', max: 2, cd: 12, slow: 0.05, r: 230, dmg: 60, t: 3, up: 0.15 },
  headsman:    { tag: 'crit', start: 'exec', cull: 0.1, grow: 0.002 },
  plague:      { tag: 'fast', start: 'venom', dot: 0.15, atk: 0.75, r: 130, spill: 0.05 },
  doll:        { tag: 'fin', start: 'clone', again: 0.4, need: 12, t: 5, spd: 0.4 },
  gambler:     { tag: 'fin', face: [0.5, 0.8, 1, 1.2, 1.5, 2], jack: 5, row: 2 },
  witch:       { tag: 'far', start: 'bolt', wpn: 0.35, atk: 0.75, n: 6, r: 110, dmg: 50 },
};
// what the hero does, in words, with the numbers of the level it has (lv; 1 when nothing is given)
const pc2 = v => String(Math.round(v * 100) / 100);
const HTXT = {
  reaper: (H, v) => [`적을 처치하면 혼을 얻습니다. 혼이 ${H.need}개 모이면 다음 3타가 주변 적을 모두 수확합니다.`, `수확할 때마다 이번 판 동안 피해가 ${pc1(H.grow * v * 100)}% 증가합니다.`],
  berserker: (H, v) => ['잃은 체력 10%마다 피해가 12% 증가합니다.', `치명적인 피해를 받으면 죽지 않고 ${pc1(H.rage * v)}초 동안 광폭화합니다(웨이브당 1회).`, `광폭화 중에는 공격 속도가 ${pctS(H.rageSpd)}% 증가하고 공격이 적중할 때마다 체력을 회복합니다.`],
  gravekeeper: (H, v) => [`쇠뇌로 화살을 ${H.n}발씩 쏘고 3타에는 관통 화살을 ${H.n * H.fin}발 쏩니다. 대신 최대 체력이 20% 낮습니다.`, `화살이 적중할 때마다 공격 속도가 ${pc1(H.ramp * 100)}% 증가합니다(최대 ${pctS(H.max * v)}%). 이동 중에도 공격할 수 있습니다.`, `화살이 ${H.need}번 적중하면 발사하는 화살이 1발 늘어납니다. 중첩되는 기술은 화살 3발을 1회 적중으로 계산합니다.`],
  dancer: (H, v) => ['대시를 2회까지 연속으로 사용할 수 있고 기본 치명타 확률이 30%입니다.', `대시 후 ${pc1(H.t * v)}초 동안 모든 공격이 치명타로 적중합니다.`, `치명타로 적을 처치할 때마다 대시 쿨타임이 ${H.back}초 감소합니다.`],
  knight: (H, v) => [`방패 ${H.max}개가 피해를 1회씩 막아 줍니다. 사라진 방패는 ${pc1(H.cd / v)}초 후 다시 생성됩니다(웨이브 ${FINAL_WAVE}부터 생성 시간 증가).`, `방패로 막으면 충격파가 발생하고 ${H.t}초 동안 피해가 ${pctS(H.up)}% 증가합니다.`, '받는 피해가 25% 감소하고 대시 경로의 적에게 20의 피해를 줍니다.'],
  headsman: (H, v) => [`체력이 ${pc1(H.cull * (0.6 + 0.4 * v) * 100)}% 이하인 적을 즉시 참수합니다. 치명타로 처치한 적도 참수한 것으로 칩니다.`, `적을 참수할 때마다 이번 판 동안 치명타 피해가 ${pc2(H.grow * v * 100)}% 증가합니다.`, '단두대 기술을 가지고 시작합니다.'],
  plague: (H, v) => [`독, 출혈, 화상으로 주는 피해가 ${pctS(H.dot * v)}% 증가하지만 기본 공격 피해는 ${pctS(1 - H.atk)}% 감소합니다.`, '중독된 적이 죽으면 폭발해 주변에 독을 퍼뜨립니다.', '독 위에 독 기술을 가지고 시작하며 적중할 때마다 독이 1회 더 중첩됩니다.'],
  doll: (H, v) => [`분신의 3타도 무기 능력을 발동합니다(피해량 ${pctS(H.again * v)}%).`, `${H.need}초마다 태엽이 감겨 ${pc1(H.t * v)}초 동안 공격 속도가 ${pctS(H.spd)}% 증가합니다.`, '도플갱어 기술을 가지고 시작합니다.'],
  gambler: (H, v) => [`공격할 때마다 주사위를 굴려 나온 눈에 따라 ${H.face[0]}배에서 ${H.face[5]}배의 피해를 줍니다.`, `같은 눈이 3개 나오면 3타 피해가 ${pc1(H.jack * v)}배가 되고 무기 능력이 2번 더 발동합니다. 연속된 눈 3개는 ${pc1(H.row * v)}배입니다.`, '2타를 친 직후 대시하면 두 번째 주사위를 다시 굴리고 바로 3타로 이어집니다.'],
  witch: (H, v) => [`무기 능력 피해가 ${pctS(H.wpn * v)}% 증가하지만 기본 공격 피해는 ${pctS(1 - H.atk)}% 감소합니다.`, `대시하면 별똥별이 ${H.n}개 떨어져 주변 적에게 피해를 줍니다.`, '붉은 번개 기술을 가지고 시작합니다.'],
};
const heroTraits = (id, lv = 1) => HTXT[id](heroNum(id), 1 + HUP.own * (lv - 1));
const heroFit = (id, w) => (w.fit || '').split(' ').includes(HERO[id].tag);
const hh = (dmg, kb = 250, o) => ({ dmg: dmg * P.hv, kb, radius: 1, stop: 0, gauge: 0.3, skill: true, src: 'hero', ...o });
const heroHitR = (x, y, r, h) => { for (const e of enemies) if (!e.dead && Math.hypot(e.x - x, (e.y - y) * 1.4) < r + e.r) damageEnemy(e, h, { x, y: y - 1, ax: 0, ay: 0 }); };
const heroSay = (txt, col, size = 28) => nums.push({ x: seenX(P.x), y: seenY(P.y - 200), txt, life: 0.8, max: 0.8, vy: -50, col, c: true, size, ev: true });
// the weapon's third-swing ability once more, f times as strong (the doll, the gambler's jackpot). david's run cannot be run twice
// at once: it fills his overload instead
function traitAgain(f) {
  const t = { ...wTrait() }, T = TRAITS[t.k]; if (!T) return;
  if (t.k === 'sande') { wOver = Math.min(OVER.need, wOver + 10 * f); return; }
  if (!T.swing) return;
  for (const k of ['dmg', 'slam', 'side', 'tick', 'palm']) if (t[k]) t[k] *= f;
  if (t.k === 'bell') t.echo *= f;
  T.swing(t, P.def && P.def.hits ? Object.values(P.def.hits).at(-1) : {}, true);
}
const HACT = {
  // 사신: the dead leave souls; with enough of them the next third swing takes everything around, and what is nearly dead for good
  reaper: {
    kill(e, H) { const p = P; if (p.hm < H.need) { p.hm = Math.min(H.need, p.hm + (e.boss ? 10 : e.elite ? 4 : 1)); if (!SIM && wFx.length < 24) fxHome('soul', e.x, hitY(e)); if (p.hm >= H.need && !SIM) { fxRing(p.x, p.y, 90, '#4ff0d0', { w: 6 }); SFX.pick(); } } },
    swing(h, H) {
      const p = P; if (!h.fin || p.hm < H.need) return;
      p.hm = 0; run.reaps = (run.reaps || 0) + 1;
      const r = H.r * areaMul() * (0.5 + 0.5 * WPN.reach);
      if (!SIM) { fxAdd({ k: 'swirl', n: 'reap', x: p.x, y: p.y - 30, s: r / 75, d: 0.42 }); fxRing(p.x, p.y, r, '#4ff0d0', { w: 9 }); fxRing(p.x, p.y, r * 0.7, '#ffffff', { w: 5, delay: 0.05 }); heroSay('수확', '#4ff0d0', 34); }
      addShake(10); SFX.slam(); freeze = Math.max(freeze, 0.05);
      heroHitR(p.x, p.y, r, hh(H.dmg, 320));
    },
    mul: (e, h, crit, wp, H) => 1 + H.grow * P.hv * (run.reaps || 0),
    meter: H => ['혼', P.hm / H.need, `수확 ${run.reaps || 0}`],
  },
  // 광전사: stronger the less blood is left, and once a wave the blow that should kill does not
  berserker: {
    spd: H => P.ht > 0 ? H.rageSpd : 0,
    hit(e, h, H, crit, wp) { const p = P; if (p.ht > 0 && wp && p.hcd <= 0 && p.hp < p.maxHp) { p.hcd = 0.08; p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.02); } },
    kill() { const p = P; if (p.ht > 0) run.rageBest = Math.max(run.rageBest || 0, ++p.rageN); },
    save(H) { const p = P; if (p.endWave === wave) return false; p.endWave = wave; p.hp = 1; p.inv = 1.6; p.ht = H.rage * p.hv; p.rageN = 0; slowT = 0.5; slowScale = 0.25; addShake(16); SFX.special(); if (!SIM) { fxRing(p.x, p.y, 260, '#ff3a5a', { w: 10 }); heroSay('아직', '#ff3a5a', 36); } for (const e of enemies) if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 240) e.stun = Math.max(e.stun, 0.6); return true; },
    meter: H => P.ht > 0 ? ['폭주', P.ht / (H.rage * P.hv), '흡혈'] : ['버티기', P.endWave === wave ? 0 : 1, P.endWave === wave ? '사용함' : '웨이브마다 한 번'],
  },
  // 야경꾼: no blade. Every blow of the combo is a volley (shootBolts), every hit makes the next one come sooner, and the
  // quiver grows for as long as he keeps hitting
  gravekeeper: {
    tick(dt) { const p = P; if (p.ht <= 0) p.hm = Math.max(0, p.hm - dt * 60); },
    hit(e, h, H, crit, wp) {
      const p = P; if (!wp && h.src !== 'wpn') return;
      const k = h.n || 1; p.ht = H.keep; p.hm = Math.min(H.max * p.hv / H.ramp, p.hm + k); run.shotHits = (run.shotHits || 0) + k;
      while (run.shotHits >= boltGoal(H)) { run.arrows = (run.arrows || 0) + 1; if (!SIM) { heroSay(`화살 ${boltN(H)}발`, '#ffd84a', 30); fxRing(p.x, p.y, 110, '#ffd84a', { w: 6 }); SFX.lvl(); } }
    },
    spd: H => P.hm * H.ramp,
    meter: H => ['연사', P.hm * H.ramp / (H.max * P.hv), `화살 ${boltN(H)}발`],
  },
  // 칼춤꾼: a dash, and for a moment every blow is critical; a critical kill gives the dash back
  dancer: {
    dash(H) { const p = P; p.ht = H.t * p.hv; p.dashN = 0; if (!SIM) fxStar(p.x, p.y - 50, 70, '#ffd84a'); },
    crit: h => P.ht > 0 && (!h.skill || h.src === 'wpn'),
    kill(e, H, crit) { const p = P; if (p.ht > 0) run.dashBest = Math.max(run.dashBest || 0, p.dashN = (p.dashN || 0) + 1); if (!crit) return; p.dashCd -= H.back; p.dashCd2 -= H.back; },
    meter: H => ['신들린 칼', P.ht / (H.t * P.hv), P.ht > 0 ? '모두 치명타' : '대시하면 발동'],
  },
  // 흑기사: a shield that swallows a blow whole and gives it back to everyone near. In the endless waves each wave makes it 'slow'
  // slower to come back: with the full set only 3 to 5 blows a minute get through at all, the shield swallowed every one of them and
  // a run went on for two hours to wave 150, where the others end at 80 to 110
  knight: {
    tick(dt, H) { const p = P; if (p.hm < H.max) p.hm = Math.min(H.max, p.hm + dt * p.hv / H.cd / (1 + H.slow * Math.max(0, wave - FINAL_WAVE))); },
    block(sx, H) {
      const p = P; if (p.hm < 1) return false;
      p.hm--; run.blocks = (run.blocks || 0) + 1; p.ht = H.t; p.inv = Math.max(p.inv, 0.7); const r = H.r * areaMul();
      if (!SIM) { fxRing(p.x, p.y, r, '#b8c8cc', { w: 9 }); fxPix('shield', p.x + (Math.sign(sx - p.x) || p.face) * 34, p.y - 48, { s: 3, d: 0.35 }); heroSay('방어', '#dff6ff', 28); }
      addShake(10); SFX.slam(); freeze = Math.max(freeze, 0.05);
      heroHitR(p.x, p.y, r, hh(H.dmg * WPN.kb, 620, { lift: 200, stun: 0.6 }));
      return true;
    },
    mul: (e, h, crit, wp, H) => P.ht > 0 ? 1 + H.up : 1,
    meter: H => ['방패', P.hm / H.max, P.ht > 0 ? '피해 증가 중' : `${Math.floor(P.hm)}장`],
  },
  // 집행인: whoever is low enough loses the head at any blow (a critical kill takes it too), and the blade bites deeper with every head
  headsman: {
    cull: (e, h, H) => H.cull * (0.6 + 0.4 * P.hv),
    head(e) { run.heads = (run.heads || 0) + 1; if (!SIM && wFx.length < 40) { const d = Math.random() < 0.5 ? -1 : 1; fxPix('skullp', e.x, hitY(e) - 20, { vx: d * rand(60, 170), vy: rand(-420, -300), g: 1100, va: d * 9, s: 2, d: 0.6 }); } },
    kill(e, H, crit) { if (crit && !e.boss) this.head(e); },   // a critical kill counts too, or a blade that kills in one blow would never take a head
    cdm: H => (run.heads || 0) * H.grow * P.hv,
    meter: H => ['참수', null, `${(run.heads || 0).toLocaleString()}마리`],
  },
  // 역병의: poor with a blade, but what bleeds, burns or rots under him does so half as much again, and the dead burst
  plague: {
    mul: (e, h, crit, wp, H) => h.dot ? 1 + H.dot * P.hv : wp ? H.atk : 1,
    kill(e, H) {
      const p = P; if (!(e.ven >= 2) || p.hcd > 0) return;
      p.hcd = 0.1; const n = Math.max(1, e.ven * H.spill), r = H.r * areaMul();
      for (const o of wpnNear(8, e, r)) if (o !== e) addVenom(o, n);
      if (!SIM && wFx.length < 44) { fxRing(e.x, e.y, r, '#8fdc3c', { w: 6 }); burstPix(['slime', 'bub'], 5, e.x, hitY(e), { g: 500 }); }
    },
    meter: () => { let n = 0; for (const e of enemies) if (!e.dead && e.ven > 0) n++; return ['중독', null, `${n}마리`]; },
  },
  // 태엽 인형: its doubles use the weapon's ability too; the spring winds by itself while it fights, then lets go
  doll: {
    swing(h, H) {
      const c = P.sk.clone; if (!h.fin || !c) return;
      const n = c.evo ? 3 : c.lv >= 5 ? 2 : 1;
      for (let k = 0; k < n; k++) later(0.3 + k * 0.12, () => traitAgain(H.again * P.hv));
    },
    tick(dt, H) {
      const p = P; if (p.ht > 0 || waveState !== 'fight') return;
      p.hm += dt;
      if (p.hm >= H.need) { p.hm = 0; p.ht = H.t * p.hv; run.springs = (run.springs || 0) + 1; SFX.lvl(); if (!SIM) { fxRing(p.x, p.y, 120, '#ffd84a', { w: 7 }); heroSay('태엽 발동', '#ffd84a', 30); } }
    },
    spd: H => P.ht > 0 ? H.spd : 0,
    meter: H => P.ht > 0 ? ['태엽', P.ht / (H.t * P.hv), '공격 속도 증가 중'] : ['태엽', P.hm / H.need, ''],
  },
  // 도박꾼: a die for every swing. Three of a kind on the third is the jackpot. A dash after the second swing throws the second die
  // again and goes on to the third (rule judge, 2026-12-30: nothing for the player to decide)
  gambler: {
    start(step, H) {
      const p = P, d = 1 + (Math.random() * 6 | 0);
      if (step === 0 || !p.dice) p.dice = []; p.diceUp = 0;
      p.dice[step] = d; p.diceT = time; p.jackT = 0; p.dm = H.face[d - 1];
      if (step < 2) return;
      const s = [...p.dice].sort();
      if (s[0] === s[2]) {
        p.jackT = 1.1; p.dm = H.jack * p.hv * (d === 6 ? 2 : 1); run.jacks = (run.jacks || 0) + 1; if (d === 6) run.six = 1;
        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.1); addGauge(35);
        if (!SIM) { for (let i = 0; i < 3; i++) fxRing(p.x, p.y, 130 + i * 90, i % 2 ? '#ffffff' : '#ffd84a', { w: 9, delay: i * 0.07 }); burstPix(['coin'], 16, p.x, p.y - 60, { g: 900, s: 2, d: 0.9 }); heroSay(`잭팟 ${d}${d}${d}`, '#ffd84a', 44); flashT = Math.max(flashT, 0.06); }
        addShake(12); SFX.massKill();
      } else if (s[1] === s[0] + 1 && s[2] === s[1] + 1) { p.dm = H.row * p.hv; if (!SIM) heroSay('스트레이트', '#ffe98a', 24); }
    },
    dash() {
      const p = P; if (!p.dice || p.dice.length !== 2 || time - p.diceT > 1 || noFin()) return;
      p.dice[1] = 1 + (Math.random() * 6 | 0); p.diceT = p.diceUp = time; if (!SIM) heroSay('다시 굴리기', '#ffe98a', 15);
    },
    swing(h) { if (h.fin && P.jackT > 0) { P.jackT = 0.9; later(0.12, () => traitAgain(1)); later(0.26, () => traitAgain(1)); } },
    mul: (e, h, crit, wp) => wp || h.src === 'wpn' ? P.dm || 1 : 1,
    meter: () => ['주사위', null, `잭팟 ${run.jacks || 0}번`],
  },
  // 마녀: weak swings, strong abilities; a dash brings the stars down
  witch: {
    mul: (e, h, crit, wp, H) => h.src === 'wpn' ? 1 + H.wpn * P.hv : wp ? H.atk : 1,
    dash(H) {
      const list = wpnNear(24, P, 620 * areaMul()), r = H.r * areaMul();
      if (!SIM) heroSay('별똥별', '#a6fcdb', 30);
      for (let i = 0; i < H.n; i++) later(0.05 + i * 0.09, () => {
        const o = list.filter(q => !q.dead)[i % Math.max(1, list.length)] || nearestEnemy(700); if (!o || o.dead) return;
        const { x, y } = o; run.stars = (run.stars || 0) + 1;
        if (!SIM) fxAdd({ k: 'drop', n: 'meteor', x, y, up: 18, fall: 0.16, s: 3, d: 0.3 });
        later(0.16, () => { if (!SIM) { fxStar(x, y - 20, 90, i % 2 ? '#ffffff' : '#a6fcdb'); fxRing(x, y, r, '#4ff0d0', { w: 6 }); } addShake(4); SFX.boom && SFX.boom(); heroHitR(x, y, r, hh(H.dmg, 240)); });
      });
    },
    meter: () => ['별똥별', null, `${run.stars || 0}개`],
  },
};
// ---- the watchman's bolts. A volley goes at the enemies ahead, nearest first; with only one there, all of them go at him. Each bolt is
// a full blow of the swing (crits, the weapon's ability, every on-hit skill) at a share of its damage, from him or from a clone (o)
const boltN = H => H.n + (run.arrows || 0), boltGoal = H => { let g = 0; for (let i = 0; i <= (run.arrows || 0); i++) g += H.need * H.more ** i; return g; };
const boltReach = () => hNum().range * areaMul() * (0.5 + 0.5 * WPN.reach), BOLT = { v: 1300, live: 150, vol: 26, r: 14, ring: 22 };
function shootBolts(h, o, mul) {
  const H = hNum(), R = boltReach(), want = h.radius ? BOLT.ring + (o === P ? 2 * (run.arrows || 0) : 0) : (o === P ? boltN(H) : H.n) * (h.fin ? H.fin : 1), c = Math.max(1, Math.min(want, BOLT.vol, BOLT.live - bolts.length));
  const a0 = Math.atan2(o.ay, o.ax), near = h.radius ? [] : wpnNear(14, o, R).filter(e => angGap(gAng(o.x, o.y, e.x, e.y), a0) < 1.1);
  // more than fit on the screen: each stands for several
  const k = Math.max(1, Math.round(want / c)), q = { ...h, kb: h.kb * 0.3, lift: h.fin ? h.lift : 0, n: (h.n || 1) * k, shot: o !== P ? 'clone' : h.radius ? 'ult' : 'atk' };
  for (let i = 0; i < c; i++) {
    const e = near.length ? near[i % near.length] : null, s = (i - (c - 1) / 2) * Math.min(9, 70 / c), a = h.radius ? a0 + i * TAU / c : e ? gAng(o.x, o.y, e.x, e.y) : a0 + (i - (c - 1) / 2) * 0.07, x = Math.cos(a), y = Math.sin(a);
    bolts.push({ x: o.x + x * 26 - y * s, y: o.y + (y * 26 + x * s) / 1.4, vx: x * BOLT.v, vy: y * BOLT.v / 1.4, o: { x: o.x, y: o.y, ax: x, ay: y }, h: q, m: mul * H.dmg * k, left: h.fin || h.radius ? H.finPierce : H.pierce, t: R / BOLT.v, big: !!h.fin || !!h.radius, hit: new Set() });
  }
  if (o === P && !SIM) spawnFx('fx_spark', o.x + o.ax * 50, o.y - 40 + o.ay * 36, 1, 0.12, 0.5, { rt: true });
  return near.length || (h.radius ? 1 : 0);
}
let boltSnd = 0;
function boltTick(dt) {
  const r = BOLT.r * areaMul();
  for (const b of bolts) {
    b.x += b.vx * dt; b.y += b.vy * dt; if ((b.t -= dt) <= 0 || b.x < 0 || b.y < 0 || b.x > ARENA.w || b.y > ARENA.h) b.left = -1;
    for (const e of enemies) {
      if (b.left < 0) break;
      if (e.dead || e.spawnT > 0.2 || Math.abs(e.x - b.x) > r + e.r || b.hit.has(e) || gDist(b.x, b.y, e.x, e.y) > r + e.r) continue;
      b.hit.add(e); b.left--; damageEnemy(e, b.h, b.o, b.m);
      if (!SIM && time - boltSnd > 0.06) { boltSnd = time; SFX.hit(b.big, e); }
    }
    for (const pr of projs) if (b.left >= 0 && !pr.dead && !pr.back && gDist(b.x, b.y, pr.x, pr.y) < 26) { if (!shotBack(pr)) pr.dead = true; }
  }
  bolts = bolts.filter(b => b.left >= 0);
}
// ---- hooks. P.hm = the meter, P.ht = seconds left of what it set off, P.hcd = a rate limit, P.hv = strength of the ability
const hAct = () => HACT[P.char] || HACT.reaper, hNum = () => P.H || HERO.reaper;   // P.H: with what a finished job added (10l_ledger.js DUE)
function heroStart() {
  const p = P, lv = heroLv(p.char), H = p.H = heroNum(p.char);
  p.hlv = lv; p.hv = 1 + HUP.own * (lv - 1); p.hm = 0; p.ht = 0; p.hcd = 0; p.dice = null; p.jackT = 0; p.dm = 1; p.endWave = -1;
  p.maxHp += HUP.hp * (lv - 1); p.hp = p.hpLag = p.maxHp;
  p.fit = heroFit(p.char, WPN.def);
  if (p.char === 'knight') p.hm = H.max;
  if (H.start) addSkill(H.start, 1);
}
function heroMul(e, h, crit, wp) {
  const A = hAct(); let m = 1 + HUP.dmg * (P.hlv - 1);
  if (P.fit && (wp || h.src === 'wpn')) m *= 1 + FIT;
  return A.mul ? m * A.mul(e, h, crit, wp, hNum()) : m;
}
const heroSpd = () => { const A = hAct(); return A.spd ? 1 + A.spd(hNum()) : 1; };
const heroCdm = () => { const A = hAct(); return A.cdm ? A.cdm(hNum()) : 0; };
const heroCrit = h => { const A = hAct(); return !!A.crit && !h.soft && A.crit(h); };
const heroCull = (e, h) => { const A = hAct(); return Math.max(h.cull || 0, A.cull && !h.dot ? A.cull(e, h, hNum()) : 0); };
const heroHead = e => { const A = hAct(); if (A.head) A.head(e); };
const heroHit = (e, h, crit, wp) => { const A = hAct(); if (A.hit && !h.dot && h.src !== 'hero' && h.src !== 'relic') A.hit(e, h, hNum(), crit, wp); };
const heroKill = (e, h, crit) => { const A = hAct(); if (A.kill && h.src !== 'relic') A.kill(e, hNum(), crit); };
const heroSwing = h => { const A = hAct(); if (A.swing && P.state === 'attack') A.swing(h, hNum()); };
const heroBegin = step => { const A = hAct(); if (A.start) A.start(step, hNum()); };
const heroDash = () => { const A = hAct(); if (A.dash) A.dash(hNum()); };
const heroBlock = sx => { const A = hAct(); return !!A.block && A.block(sx, hNum()); };
const heroSave = () => { const A = hAct(); return !!A.save && A.save(hNum()); };
function heroTick(dt) {
  const p = P, A = hAct();
  p.ht = Math.max(0, p.ht - dt); p.hcd -= dt;
  if (p.jackT > 0 && (p.jackT -= dt) <= 0) p.dm = 1;
  if (A.tick) A.tick(dt, hNum());
  dueTick(dt);
}
// waves fought go to the hero (09_player.js buildTally); returns the new level if there is one
function heroPay(n) {
  const id = P.char, a = heroLv(id);
  SAVE.heroXp = { ...SAVE.heroXp, [id]: heroXp(id) + Math.max(0, n) };
  const b = heroLv(id); return b > a ? b : 0;
}
// ---- drawing. Under the hero, over him, and the line in the HUD
function drawHeroUnder() {
  const p = P, c = p.char; if (p.state === 'dead') return;
  if (c === 'witch') { const k = p.hm / hNum().need; if (k > 0.05) for (let i = 0; i < Math.ceil(k * 8); i++) { const a = time * 0.8 + i * 0.7854; drawPix('spark4', p.x + Math.cos(a) * 46, p.y + Math.sin(a) * 26, 0, 1); } }
  if (c === 'reaper') { const n = Math.floor(p.hm / hNum().need * 5), full = p.hm >= hNum().need; for (let i = 0; i < n; i++) { const a = time * (full ? 4 : 1.7) + i * 1.2566, y = Math.sin(a) * 22; if (y < 0) drawPix('soul', p.x + Math.cos(a) * 44, p.y - 42 + y, 0, 1); } }
}
function drawHeroOver() {
  const p = P, c = p.char; if (p.state === 'dead') return;
  if (c === 'reaper') { const n = Math.floor(p.hm / hNum().need * 5), full = p.hm >= hNum().need; for (let i = 0; i < n; i++) { const a = time * (full ? 4 : 1.7) + i * 1.2566, y = Math.sin(a) * 22; if (y >= 0) drawPix('soul', p.x + Math.cos(a) * 44, p.y - 42 + y, 0, full ? 2 : 1); } }
  else if (c === 'knight') { for (let i = 0; i < Math.floor(p.hm); i++) { const a = time * 1.5 + i * 3.1416; drawPix('shield', p.x + Math.cos(a) * 46, p.y - 44 + Math.sin(a) * 16, 0, 1); } }
  else if (c === 'dancer') { if (p.ht > 0) for (let i = 0; i < 4; i++) { const a = -time * 7 + i * 1.5708; drawPix('spark4', p.x + Math.cos(a) * 40, p.y - 46 + Math.sin(a) * 26, 0, 1); } }
  else if (c === 'berserker') { const k = p.ht > 0 ? 6 : Math.floor((1 - p.hp / p.maxHp) * 5); for (let i = 0; i < k; i++) { const f = (time * 1.7 + i * 0.37) % 1; drawPix('gore', p.x + ((i * 29) % 7 - 3) * 9, p.y - 20 - f * 74, 3.14, p.ht > 0 ? 2 : 1); } }
  else if (c === 'doll') { if (p.ht > 0) for (let i = 0; i < 3; i++) { const f = (time * 2.2 + i * 0.33) % 1; drawPix('spark4', p.x - p.face * (24 + f * 30), p.y - 46 - f * 26 + i * 12, 0, 1); } }
  else if (c === 'gambler' && p.dice && time - p.diceT < 1.6) {
    // the three dice over the head; the last one tumbles for a moment
    for (let i = 0; i < p.dice.length; i++) { const last = i === p.dice.length - 1, roll = last && time - p.diceT < 0.12; drawPix('die' + (roll ? 1 + ((time * 40) | 0) % 6 : p.dice[i]), p.x + (i - 1) * 24, p.y - 162 - (last ? Math.max(0, 0.18 - (time - p.diceT)) * 90 : 0), roll ? time * 20 : 0, p.jackT > 0 && blink(12) ? 2 : 1.5); }
  }
}
function heroHud(x0, y, w) {
  const A = hAct(), q = A.meter && A.meter(hNum()); if (!q) return;
  const [nm, k, txt] = q, full = k != null && k >= 1; box(x0, y, w, 40, PAL.ink); box(x0 + 2, y + 2, w - 4, 36, PAL.stone);
  setFont(12, 700); ptext(nm, x0 + 8, y + 17, full ? PAL.candle : PAL.bone, { sh: PAL.ink });
  if (txt) { setFont(12, 400); ptext(txt, x0 + w - 8, y + 17, full ? PAL.candle : PAL.bone2, { align: 'right', sh: PAL.ink }); }
  if (k != null) tube(x0 + 8, y + 26, w - 16, 6, clamp01(k), null, full ? [PAL.candle, PAL.flame, PAL.candle0] : [PAL.teal2, PAL.teal2, PAL.teal]);
}
