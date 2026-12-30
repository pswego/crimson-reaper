"use strict";
// ================================================================ the endless waves' bosses: everyone who had this job before (전임자)
// docs/design/team-2-endless.md. Until 2026-12-29 three old knights went round for ever after wave 20. Now the ten heroes stand there,
// each asking for one thing nobody else asks for (hide, stand still, get behind him), the hero in hand comes last, as his own successor
// at wave 50 with the skills of this very run, and that is the second ending.
// ---- the drawing. A tier with hero: '<character id>' wears that character's sheet, all five directions, half again as big (three screen
// pixels a texel, like elites). The moves go on naming the knight's drawings: 'knight_atk' 0-1 winding up, 2 blade raised, 3 the cut,
// 4-5 the blow into the floor, 'knight_dash' the run. POSE says which hero frame that is
// the gravekeeper retired and the night watchman has his place: the elder is still the old man with the shovel
const elderPre = bt => bt.hero === 'gravekeeper' && !bt.rim && bt.name !== BONE_ID.name ? 'gk_' : (CHAR_BY[bt.hero] || {}).pre || '';
const POSE = [['atk3', 0], ['', 0], ['', 1], ['', 2], ['atk3', 3], ['atk3', 5]];   // '' = the 1st or the 2nd swing, in turn
const elderDir = (pre, an, a) => { const d = moveDir(Math.cos(a), Math.sin(a) / 1.4); return d && ATLAS[pre + an + '_' + d] ? pre + an + '_' + d : pre + an; };
function elderFrame(e) {
  const pre = elderPre(e.bt), n = a => NF(pre + a);
  if (e.dead) return [pre + 'death', Math.min(n('death') - 1, (e.deathT / e.deathDur * n('death')) | 0)];
  const a = e.la == null ? gAng(e.x, e.y, P.x, P.y) : e.la;
  if (e.roar > 0) return [elderDir(pre, 'atk3', a), e.roar > 0.8 ? 0 : 1];
  if (e.pose && e.busy > 0) {
    const [k, i] = e.pose; if (k === 'knight_dash') return [pre + 'dash', 0];
    const [m, f] = POSE[i], an = m || (e.sw % 2 ? 'atk2' : 'atk1'); return [elderDir(pre, an, a), f];
  }
  if (e.dash > 0) return [pre + 'dash', 1 + ((e.anim * 1.6) | 0) % 3];
  if (e.stun > 0.1) return [pre + 'hurt', e.stun > 0.28 ? 0 : 1];
  if (e.busy > 0 || e.still > 0) { const an = elderDir(pre, 'idle', a); return [an, (time * (an === pre + 'idle' ? 8 : 2.7) | 0) % NF(an)]; }
  const an = elderDir(pre, 'run', gAng(e.x, e.y, P.x, P.y)); return [an, ((e.anim * 1.4) | 0) % NF(an)];
}
// ---- who they are. kit as in BOSS_TIERS (05_enemies.js); sig: the move that is theirs, always the first of a phase. hp: × the usual
// boss HP. say: on entering, when met again after a win, when falling. The order is the order in which they held the job (the ledger, 10l)
const elder = (hero, name, hp, sig, kit, say, o) => ({ hero, name, hp, sig, kit, say, fast: 0.14, scale: 1.5, gap: [0.6, 1], hold: true, ...o });
const ELDERS = [
  elder('reaper', '만근한 사신', 1, 'reap', { swing: [0, 0, 215], reap: [0, 0, 300, 7, 9], toss: [0, 180, 460, 5, 7] }, ['사흘만 봐 달라고 했는데.', '낫은 놓고 가라.'], { blade: 'P' }),
  elder('gravekeeper', '정년 넘긴 묘지기', 1.1, 'coffins', { swing: [0, 0, 215], coffins: [0, 0, 440, 8, 10], quake: [0, 0, 560, 6, 8] }, ['자리는 봐 뒀네.', '옆자리는 비워 두게.']),
  elder('headsman', '인사과에서 온 집행인', 1, 'still', { swing: [0, 0, 215], still: [0, 0, 420, 6, 8], quake: [0, 0, 560, 6, 8], lanes: [2, 0, FAR, 8, 10] }, ['줄 서시오.', '다음.'], { blade: 'red' }),
  elder('knight', '파견 나온 흑기사', 1.1, 'guard', { swing: [0, 0, 215], guard: [0, 0, 260, 6, 8], charge: [0, 290, FAR, 4, 6], cross: [2, 0, 330, 6, 8] }, ['파견 연장하러 왔습니다.', '복귀하겠습니다.']),
  elder('plague', '병가 낸 역병의', 0.95, 'spill', { thrust: [0, 0, 310], spill: [0, 0, FAR, 3, 4], cork: [0, 0, FAR, 7, 9], inout: [2, 0, 430, 7, 9] }, ['어디가 아파서 오셨소.', '내 약은 내가 못 먹겠소.'], { blade: 'P' }),
  elder('berserker', '휴가 못 쓴 광전사', 0.9, 'flurry', { swing: [0, 0, 215], flurry: [0, 0, 260, 4, 6], charge: [0, 290, FAR, 4, 6], chain: [2, 230, FAR, 5, 7] }, ['내 이름 또 적었냐.', '이번 장은 맛이 없네.'], { blade: 'red', stand: true }),
  elder('dancer', '회식 끝난 칼춤꾼', 0.9, 'waltz', { cut: [0, 0, FAR], waltz: [0, 0, FAR, 6, 8], chain: [0, 230, FAR, 5, 7], blink: [2, 0, FAR, 5, 7] }, ['앙코르 받고 왔다.', '박수는?'], { blade: 'red' }),
  elder('witch', '재택하던 마녀', 0.9, 'stars', { cut: [0, 0, FAR], stars: [0, 0, FAR, 7, 9], pull: [0, 0, 400, 8, 10], marks: [2, 0, FAR, 7, 9] }, ['출근은 이번 한 번뿐이야.', '나머지는 집에서 할게.'], { blade: 'P' }),
  elder('doll', '보증 끝난 태엽 인형', 1, 'march', { thrust: [0, 0, 310], march: [0, 0, FAR, 7, 9], arms: [1, 0, 280, 9, 11], clones: [2, 0, FAR, 8, 10] }, ['근무를 재개합니다.', '태엽을 감아 주십시오.'], { blade: 'gold', wind: 3 }),
  elder('gambler', '가불 받은 도박꾼', 0.95, 'dice', { cut: [0, 0, FAR], dice: [0, 0, FAR, 4, 6], blink: [0, 0, FAR, 5, 7] }, ['한 판 할까?', '삼세판이지?'], { blade: 'gold' }),
];
const ELDER_BY = Object.fromEntries(ELDERS.map(t => [t.hero, t]));
// the successor (wave 50): the hero in hand, with a boss's version of the skills this run has grown the most
const HEIR = { hp: 1.8, dmg: 0.85, ph: [0.75, 0.5, 0.25], std: { swing: [0, 0, 215], thrust: [0, 0, 310], cut: [0, 0, FAR] },
  of: { wave: 'thrust', scythe: 'arms', bolt: 'marks', exec: 'still', boom: 'quake', clone: 'clones', dash: 'chain', pool: 'spill', ring: 'wave', hunter: 'leap',
    wound: 'cut', spat: 'cross', brand: 'inout', venom: 'cork', kin: 'march', grudge: 'flurry', ledger: 'lanes' },
  kit: { arms: [0, 280, 9, 11], marks: [0, FAR, 7, 9], still: [0, 420, 7, 9], quake: [0, 560, 6, 8], clones: [0, FAR, 7, 9], chain: [0, FAR, 5, 7], spill: [0, FAR, 4, 6], cork: [0, FAR, 7, 9],
    wave: [0, 430, 7, 9], leap: [0, FAR, 5, 7], cut: [0, FAR, 3, 4], cross: [0, 330, 6, 8], inout: [0, 430, 7, 9], march: [0, FAR, 7, 9], flurry: [0, 260, 5, 7], lanes: [0, FAR, 8, 10], thrust: [0, 310, 4, 5], charge: [0, FAR, 4, 6] } };
function heirTier() {
  const own = ELDER_BY[P.char] || ELDERS[0], base = own.kit.cut ? 'cut' : own.kit.thrust ? 'thrust' : 'swing', kit = { [base]: HEIR.std[base] }, sigs = [own.sig];
  kit[own.sig] = [0, ...own.kit[own.sig].slice(1)];
  const mine = P.skOrder.filter(id => HEIR.of[id]).sort((a, b) => (P.sk[b].evo - P.sk[a].evo) || P.sk[b].lv - P.sk[a].lv).map(id => HEIR.of[id]);
  for (const m of [...mine, 'cross', 'charge', 'quake']) {
    if (sigs.length > 3) break;
    if (kit[m]) continue;
    kit[m] = [sigs.length, ...HEIR.kit[m]]; if (m === 'cork' && !kit.spill) kit.spill = [0, ...HEIR.kit.spill];
    sigs.push(m);
  }
  return { ...own, name: '후임', hp: HEIR.hp, dmg: HEIR.dmg, ph: HEIR.ph, kit, sigs, rim: true, stand: false, say: ['오늘부터 출근입니다.', '뭐부터 하면 되죠.'], fast: 0.16 };
}
// one body, several people: at each roar the next one steps in
const relay = (name, list, ph, o) => { const all = list.map((t, i) => ({ ...t, ph, hp: o.hp, dmg: o.dmg, hold: true, stand: false, wind: 0, name: `${name}, ${t.name}`, say: i ? [t.say && t.say[0]] : [o.say[0], o.say[1]], last: o.say[1], team: o.team })); for (const t of all) t.relay = all; return all[0]; };
const evenPh = n => Array.from({ length: n - 1 }, (_, i) => 1 - (i + 1) / n);
const AUDIT_SIG = ['cross', 'blink', 'inout'];
const auditTier = () => relay('합동 감사', END_BOSSES.map((t, i) => ({ ...t, sig: AUDIT_SIG[i], say: [auditSay(i)] })), evenPh(3), { hp: 1.5, dmg: 0.9, say: ['셋이 같이 왔네.', '감사는 다음 달에 또 있네.'], team: 'audit' });
const partyTier = n => relay('환송회', run.deck.slice(0, n).map(id => ELDER_BY[id]), evenPh(n), { hp: n > 5 ? 3 : 2.2, dmg: 0.8, say: ['환송회 하러 왔다.', '다음 주에 또 봐.'], team: 'party' });
// who stands at which wave. Those never beaten come first, in the order of the job; the hero in hand is left out, he is the successor
const REHIRED = ['경력직으로 다시 왔다.', '나가 보니 밖은 더 춥더라.', '연봉은 그대로래.', '자리가 그대로 있네.', '이번에는 계약직이래.'];
const beaten = id => SAVE.totals['v_' + id] | 0;
function elderDeck() {
  const all = ELDERS.map(t => t.hero).filter(id => id !== P.char), fresh = all.filter(id => !beaten(id)), old = all.filter(beaten);
  for (let i = old.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [old[i], old[j]] = [old[j], old[i]]; }
  return [...fresh, ...old];
}
const HEIR_WAVE = 50, endTiers = {};
function endBoss(w) {
  if (!run.deck) run.deck = elderDeck();
  if (!run.ends) run.ends = {};
  if (run.ends[w]) return run.ends[w];
  let t;
  if (w === HEIR_WAVE) t = heirTier();
  else if (w % 50 === 25 && w > 50) t = auditTier();
  else if (w % 50 === 0) t = partyTier(w >= 150 ? 9 : 5);
  else {
    let n = 0; for (let k = 25; k < w; k += 5) if (k % 50 && !(k % 50 === 25 && k > 50)) n++;
    t = ELDER_BY[run.deck[n % run.deck.length]]; if (n >= run.deck.length) t = { ...t, again: true, name: `${n >= run.deck.length * 2 ? '또 재입사한' : '재입사한'} ${CHAR_BY[t.hero].name}`, say: [REHIRED[n % REHIRED.length], t.say[1]] };   // hired again: every phase as the last one
  }
  return w === HEIR_WAVE ? t : run.ends[w] = t;   // the successor is made up when he comes: the skills are not settled before
}
// how a boss is set up when his wave begins (05_enemies.js nextWave)
function bossDress(e, bt) {
  e.bt = bt; e.fresh = bt.hero && !beaten(bt.hero); e.spN = 0; if (bt.hold && !e.steps) e.open = 1;   // held from the first moment: a blow can land before his first tick
  if (bt.hero) { e.r = 40; e.hgt = ATLAS[elderPre(bt) + 'idle'][0][5] * bt.scale; } else { e.r = MT.knight.r * bt.scale; e.hgt = ATLAS.knight_walk[0][5] * bt.scale; }
}
function relayNext(e, ph) {
  const bt = e.bt.relay[Math.min(ph, e.bt.relay.length - 1)]; if (bt === e.bt) return;
  bossPuff(e); bossDress(e, bt); bossPuff(e); e.cds = {}; for (const m in bt.kit) e.cds[m] = bt.kit[m][3] ? rand(1, 3) : 0; e.stood = false;
  bossSay(e, bt.say && bt.say[0]); if (!SIM) teleAhead(fixedShapes(bt));
}
// what a boss says: a line over the head on entering, one where he fell (11_render.js drawSay)
function bossSay(e, txt, down) { if (SIM || !txt) return; run.say = { txt, t0: time, d: down ? 2.6 : 3.2, x: e.x, y: e.y - (down ? 50 : e.hgt + 34), of: down ? null : e }; }
function dollWind(e) { e.still = 1.6; if (!SIM) nums.push({ x: e.x, y: e.y - e.hgt - 20, txt: '태엽 감는 중', size: 20, life: 1.5, max: 1.5, vy: -12 }); }
// ---- the four rules for all of them
// 1. hold (결재 대기): the HP waits at the next mark until the first move of the phase is over. A strong weapon ended a phase in two or
//    three seconds, and nobody would ever have seen what the new bosses do. OPEN_MAX: never longer than this
const OPEN_MAX = 5;
const bossHeld = e => e.open > 0 && e.hp <= e.maxHp * (((e.bt.ph || KNIGHT.ph)[e.phase || 0]) || LAST) * (1 + 1e-6) + 2;
// in the last phase he waits at LAST of his HP: at 1 the bar looked empty and the fight looked broken (blind test 2026-12-29)
const LAST = 0.05, holdFloor = e => { const k = (e.bt.ph || KNIGHT.ph)[e.phase || 0]; return k ? e.maxHp * k * (1 + 1e-9) + 1 : e.open > 0 ? Math.max(1, e.maxHp * LAST) : 1; };
// how long the hold can still last, for the bar
const holdLeft = e => Math.max(0.1, Math.min(OPEN_MAX - (e.openT || 0), e.open === 2 ? e.busy : OPEN_MAX));
// which shapes a move uses: the phase, but someone hired again starts with the last ones, and in a relay everybody shows the middle ones
const bossPh = e => e.bt.again ? 2 : e.bt.relay ? 1 : e.phase || 0;
// 2. behind the shield (guard): from the front a blow does 15%, from behind 140%
const GUARD = { front: 0.15, back: 1.4 };
const guardMul = e => e.guard == null ? 1 : angGap(gAng(e.x, e.y, P.x, P.y), e.guard) < Math.PI / 2 ? GUARD.front : GUARD.back;
// 3. what runs besides the moves, every tick. true: nothing else for the boss to do
function elderTick(e, dt) {
  const bt = e.bt;
  if (e.open > 0) { e.openT = (e.openT || 0) + dt; if (e.openT > OPEN_MAX || e.open === 2 && !(e.busy > 0)) { e.open = 0; e.openT = 0; } }
  if (e.still > 0) { e.still -= dt; if (e.open !== 1) return true; }
  if (e.standT != null) {   // the berserker's last stand: he does not fall, and every blow shortens it
    e.standT -= dt; e.standMin -= dt;
    if (e.standT <= 0 && e.standMin <= 0 || e.standMin < -4) { e.standT = null; e.hp = 0; bossStop(e); killEnemy(e, 1, hh(1, 260), P); return true; }
  } else if (bt.stand && !e.stood && e.phase >= (bt.ph || KNIGHT.ph).length && e.hp <= 1.5 && !e.open) {
    e.stood = true; e.standT = STAND.t; e.standMin = STAND.min; bossStop(e); addShake(12); SFX.roar(e.x); flashT = 0.1;
    nums.push({ x: e.x, y: e.y - e.hgt - 30, txt: '버티는 중', size: 30, life: 1.4, max: 1.4, vy: -30 });
    bossMove(e, 'flurry', 1.2);
  }
  return false;
}
const STAND = { t: 3.5, min: 1.5, hit: 0.03 };
// 4. what a boss still does after his last blow
function bossFell(e) {
  const bt = e.bt; guest = null; bossSay(e, sayOut(bt), true); ledgerBoss(e);
  if (wave <= FINAL_WAVE) return;
  run.elders = (run.elders || 0) + 1;
  const hb = bt.hero && !bt.relay && HABITS.find(k => k.h === bt.hero); if (hb && !P.rel[hb.id]) giftDrop(e.x, e.y, { kind: 'relic', k: hb });   // his habit stays (07c_relics.js)
  endPay(e);
}
// ---- the moves they bring. Same contract as MOVES in 05b_bosses.js. A place to stand has at least 0.4 s of thinking time (counted from
// the first paint, without the dash); whoever stands still beside the boss is hit from every side, except where standing still is the answer
const WHEN = { cork: () => haz.filter(h => h.k === 'pool').length >= 3 };
const reapAng = k => Math.round(k) * Math.PI / 3;
Object.assign(MOVES, {
  // 사신: the floor round him in six slices, one after the other, beginning behind the player's back: step into the slice that has just gone off
  reap(e, ph) {
    const w = 0.95, k0 = Math.round((aimP(e) + Math.PI) / (Math.PI / 3)), two = ph === 1, gap = two ? 0.38 : 0.32, cut = (t, k) =>
      zone(e, sFan(e.x, e.y, reapAng(k), 290, Math.PI / 6), t, Math.min(t, 0.95), 0.8, { shake: 5, then: () => { e.la = reapAng(k); pose(e, 3); e.sw++; } });
    pose(e, 1); wind(e, w); look(e, aimP(e)); at(e, w * 0.6, () => pose(e, 2));
    for (let i = 0; i < 6; i++) { cut(w + i * gap, k0 + i); if (two) cut(w + i * gap, k0 + i + 3); }
    if (ph < 2) return w + 5 * gap + 0.5;
    for (let i = 0; i < 6; i++) cut(w + 5 * gap + 0.5 + i * gap, k0 + 4 - i);
    return w + 10 * gap + 1;
  },
  // the scythe leaves his hand, waits at the far end and comes back down the same lane
  toss(e, ph) {
    const w = 0.6, n = ph >= 2 ? 3 : 1, L = 440; pose(e, 1); wind(e, w); at(e, w * 0.7, () => pose(e, 2)); at(e, w, () => { pose(e, 3); SFX.whoosh(); });
    for (let i = 0; i < n; i++) { const off = (i - (n - 1) / 2) * 0.55;
      addHaz('run', e, w, w, 0.6, { thing: 'sk_scythe', spd: 780, front: 0, s: sBeam(e.x, e.y, aimP(e) + off, L, 34),
        aim(h) { const a = aimP(e); look(e, a); h.s = sBeam(e.x, e.y, a + off, L, 34); },
        then(h) { const s = h.s; addHaz('run', e, 0.45, 0.45, 0.6, { thing: 'sk_scythe', spd: 900, front: 0, s: { ...sBeam(s.x, s.y, s.a + Math.PI, L, 34), x: s.x + Math.cos(s.a) * L, y: s.y + Math.sin(s.a) * L / 1.4 } }); } }); }
    return w + 1.7;
  },
  // 광전사: five cuts, each a step nearer. To the side they catch you; straight back they never do
  flurry(e, ph) {
    const n = e.standT != null ? 8 : ph >= 1 ? 6 : 5, w = 0.8, gap = 0.6, mul = e.standT != null ? 0.5 : 0.45; pose(e, 1); wind(e, w); look(e, aimP(e));
    for (let i = 0; i < n; i++) zone(e, null, w + i * gap, i ? 0.5 : w, mul, { shake: 5,
      aim(h) { const a = aimP(e); e.kx = e.ky = 0; h.s = sFan(e.x, e.y, a, 165, 0.75); look(e, a); pose(e, 2); },
      then() { pose(e, 3); e.sw++; if (i < n - 1) shove(e, aimP(e), 1100); } });
    at(e, w + (n - 1) * gap + 0.25, () => { e.pose = null; });
    return w + (n - 1) * gap + (e.standT != null ? 0.1 : 1.3);
  },
  // 묘지기: coffins fall, then a ring without a gap. The only shelter is behind one of them
  coffins(e, ph) {
    const w = 0.9, n = ph >= 1 ? 2 : 3, a0 = aimP(e), list = [], wait = 1.25; pose(e, 1); wind(e, w); look(e, a0); at(e, w * 0.6, () => pose(e, 2)); at(e, w, () => pose(e, 4));
    const put = (a, d) => { const [x, y] = inArena(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d / 1.4), c = { x: snap(x), y: snap(y) }; list.push(c);
      zone(e, sDisc(x, y, 78), w, w, 0.6, { shake: 8, pins: 0, then: () => haz.push({ k: 'cover', own: e, on: true, x: c.x, y: c.y, t: wait + 1.4 + (ph >= 2 ? 1.2 : 0), t0: time }) }); };
    put(a0, clamp(gDist(e.x, e.y, P.x, P.y), 150, 330)); for (let i = 0; i < n; i++) put(a0 + (i + 1) * TAU / (n + 1), 190);
    at(e, w + 0.02, () => { const cover = list.map(c => { const d = gDist(e.x, e.y, c.x, c.y); return { a: gAng(e.x, e.y, c.x, c.y), d, w: Math.atan(58 / d) }; });
      for (const c of cover) for (const t of ph >= 2 ? [wait + 0.9, wait + 2.1] : [wait + 0.9]) haz.push({ k: 'mark', own: e, on: true, s: { ...sBeam(e.x + Math.cos(c.a) * (c.d + 14), e.y + Math.sin(c.a) * (c.d + 14) / 1.4, c.a, 120, 44), pal: 'cold' }, t });
      for (let i = 0; i < (ph >= 2 ? 2 : 1); i++) addHaz('wave', e, wait + i * 1.2, wait, 0.8, { x: e.x, y: e.y, R: 58, v: 340, max: 520, half: 0, gaps: [], cover }); });
    return w + wait + (ph >= 2 ? 1.2 : 0) + 1.4;
  },
  // 칼춤꾼: round the player along the sides of a square, then the inside goes off: be out before it closes
  waltz(e, ph) {
    const n = ph >= 2 ? 5 : 4, R = n === 5 ? 205 : 212, side = 2 * R * Math.sin(Math.PI / n), step = 0.42, once = T0 => {
      const [cx, cy] = [clamp(P.x, 250, ARENA.w - 250), clamp(P.y, 220, ARENA.h - 180)], dir = Math.random() < 0.5 ? 1 : -1, a0 = Math.PI / n + (n === 5 ? 0 : 0);
      const pt = i => [cx + Math.cos(a0 + dir * i * TAU / n) * R, cy + Math.sin(a0 + dir * i * TAU / n) * R / 1.4];
      const k0 = [...Array(n).keys()].sort((a, b) => gDist(...pt(a), e.x, e.y) - gDist(...pt(b), e.x, e.y))[0], t0 = e.moveT;
      bossPuff(e); [e.x, e.y] = pt(k0); e.kx = e.ky = 0; bossPuff(e); SFX.whoosh();
      for (let i = 0; i < n; i++) { const [x, y] = pt(k0 + i), [x1, y1] = pt(k0 + i + 1), a = gAng(x, y, x1, y1), t = 0.5 + i * step;
        addHaz('run', e, t, Math.min(t, 0.6), 0.45, { body: e, spd: side / 0.34, front: 0, s: { k: 'beam', x: snap(x), y: snap(y), a, c: Math.cos(a), n: Math.sin(a), len: Math.round(side), hw: 28, back: 0 } }); }
      const T = 0.5 + n * step + 0.35; zone(e, sDisc(cx, cy, 150), T, 1, 0.9, { shake: 12 });
      at(e, t0 + T - 0.12, () => { bossPuff(e); e.x = cx; e.y = cy; e.dash = 0; pose(e, 4); }); return T;
    };
    pose(e, 0, 'knight_dash'); const T = once(0) + 0.5; if (ph >= 1) at(e, T, () => once(T));
    return ph >= 1 ? T * 2 + 0.7 : T + 0.7;
  },
  // 흑기사: a wall of a shield in front, then a push. Behind him is where it is safe and where it hurts him
  guard(e, ph) {
    const a = aimP(e), w = 1.5; look(e, a); pose(e, 1); wind(e, w); e.guard = a;
    zone(e, sFan(e.x, e.y, a, 240, Math.PI / 2), w, w, 1.1, { shake: 12, then: () => { pose(e, 3); shove(e, a, 420); e.guard = null; } });
    if (ph >= 1) zone(e, sFan(e.x, e.y, a + Math.PI, 240, Math.PI / 2), w + 0.7, 0.7, 0.9, { shake: 10, then: () => { e.la = a + Math.PI; e.face = -e.face; pose(e, 3); } });
    at(e, w + 0.3 + (ph >= 1 ? 0.7 : 0), () => { e.pose = null; });
    return w + (ph >= 1 ? 0.7 : 0) + 1.4;
  },
  // 집행인: whoever moves when the axe comes down is hit, wherever he is. Hands off, only the blade may go on
  still(e, ph) {
    const w = 1.05, gap = 0.95, n = ph >= 1 ? 2 : 1, soft = e.fresh ? 0.45 : 0.9; pose(e, 1); wind(e, w); look(e, aimP(e)); at(e, w * 0.6, () => pose(e, 2));
    for (let i = 0; i < n; i++) {
      zone(e, { ...sDisc(e.x, e.y, 460), pal: 'cold' }, w + i * gap, i ? gap * 0.85 : w, soft, { still: true, shake: 12, pins: 0, then: () => { pose(e, 4); for (const o of enemies) if (!o.boss && !o.dead) o.stun = Math.max(o.stun, 1); } });
      at(e, w + i * gap - 0.5, () => { if (!SIM) heroSay('움직이지 말 것', '#a6fcdb', 36); if (i) pose(e, 2); });
    }
    return w + (n - 1) * gap + 1.1;
  },
  // 역병의: what he spills stays on the floor. Lead it into a corner and leave it there
  spill(e, ph) {
    const w = 0.85, n = ph >= 1 ? 3 : 2; pose(e, 2); wind(e, w); look(e, aimP(e));
    for (let i = 0; i < n; i++) zone(e, null, w + i * 0.4, w, 0.5, { shake: 4, pins: 0, aim(h) { h.s = sDisc(...inArena(P.x, P.y), 86); },
      then(h) { const L = haz.filter(q => q.k === 'pool'); if (L.length >= 6) L[0].gone = true; haz.push({ k: 'pool', own: e, on: true, s: { ...h.s, pal: 'acid' }, life: 8, dmg: Math.max(1, Math.round(e.dmg * 0.2)) }); if (!SIM) burstPix(['slime', 'bub'], 6, h.s.x, h.s.y - 10, { g: 600 }); } });
    at(e, w, () => pose(e, 3));
    return w + (n - 1) * 0.4 + 0.6;
  },
  // and then he claps, and every puddle goes up at once
  cork(e) {
    const w = 1.1; pose(e, 1); wind(e, w); at(e, w * 0.6, () => pose(e, 2)); at(e, w, () => pose(e, 4));
    haz.filter(h => h.k === 'pool').forEach((q, i) => { q.life = Math.max(q.life, w + 0.1); zone(e, sDisc(q.s.x, q.s.y, 128), w, w, 0.8, { shake: 7, snd: i ? 0 : null, then: () => { q.gone = true; } }); });
    return w + 0.6;
  },
  // 태엽 인형: her doubles march past in five files, one file short. The gap moves with every row
  march(e, ph) {
    const w = 0.8, gap = 0.95, rows = 3, a = Math.round(aimP(e) / (Math.PI / 12)) * Math.PI / 12, x0 = P.x, y0 = P.y; let k = Math.random() < 0.5 ? 1 : 3; pose(e, 2); wind(e, w); look(e, a);
    for (let r = 0; r < rows; r++) {
      for (let i = 0; i < 5; i++) if (i !== k) { const o = (i - 2) * 100, t = w + r * gap, x = x0 - Math.cos(a) * 400 - Math.sin(a) * o, y = y0 + (-Math.sin(a) * 400 + Math.cos(a) * o) / 1.4;
        addHaz('run', e, t, Math.min(t, 0.85), 0.6, { spd: 900, front: 0, bare: true, s: sBeam(x, y, a, 800, 42) }); }
      const s = ph >= 1 ? 2 : 1; k = k - s < 0 ? k + s : k + s > 4 ? k - s : k + (Math.random() < 0.5 ? s : -s);
    }
    return w + (rows - 1) * gap + 0.9;
  },
  // 도박꾼: nine squares round the player, and the die says which go off. Odd: get out of the middle. Even: stay in it
  dice(e, ph) {
    const w = 0.95, gap = 0.85, n = 1 + ph, PIP = ['4', '26', '246', '0268', '02468', '023568']; pose(e, 1); wind(e, w); look(e, aimP(e));
    if (ph >= 2 && Math.random() < 0.125) {   // his own jackpot: nothing goes off, he stands there, and it rains coins
      if (!SIM) { heroSay('잭팟', '#ffd84a', 34); burstPix(['coin'], 18, e.x, e.y - 90, { g: 900, s: 2, d: 0.9 }); }
      stoneAdd('drop', 500 + 20 * wave, e.x, e.y - 120); at(e, 0.4, () => { e.pose = null; }); return 2.4;
    }
    for (let i = 0; i < n; i++) {
      const f = Math.random() * 6 | 0, t = w + i * gap; let c = null;
      at(e, t - (i ? gap * 0.95 : w) + 0.001, () => { if (!SIM) fxPix('die' + (f + 1), e.x + (e.face < 0 ? 74 : -74), e.y - e.hgt + 20, { s: 5, d: 0.85 }); });
      [...PIP[f]].forEach((q, j) => zone(e, null, t, i ? gap * 0.95 : w, 0.7, { shake: 5, snd: j ? 0 : null, aim(h) { c = c || [P.x, P.y]; h.s = sDisc(c[0] + (q % 3 - 1) * 118, c[1] + ((q / 3 | 0) - 1) * 118 / 1.4, 60); } }));
      at(e, t, () => { pose(e, 3); e.sw++; });
    }
    return w + (n - 1) * gap + 0.8;
  },
  // 마녀: stars round the player, then the lines between them, then the middle: wait inside, and leave when the lines have gone
  stars(e, ph) {
    const w = 0.85, n = ph >= 1 ? 6 : 5, [cx, cy] = [P.x, P.y], a0 = -Math.PI / 2 + (Math.random() - 0.5) * 0.5, R = 205, pt = i => [cx + Math.cos(a0 + i * TAU / n) * R, cy + Math.sin(a0 + i * TAU / n) * R / 1.4]; pose(e, 2); wind(e, w); look(e, aimP(e));
    for (let i = 0; i < n; i++) {
      const [x, y] = pt(i), [x1, y1] = pt(i + 2);
      zone(e, sDisc(x, y, 46), w, w, 0.6, { shake: 4, snd: i ? 0 : null, then: () => { if (!SIM) fxStar(x, y - 20, 70, '#a6fcdb'); } });
      zone(e, sBeam(x, y, gAng(x, y, x1, y1), gDist(x, y, x1, y1), 16), w + 0.7, 0.68, 0.7, { shake: 5, snd: i ? 0 : 'swing' });
    }
    zone(e, sDisc(cx, cy, 95), w + 1.45, 0.72, 0.7, { shake: 8 });
    at(e, w + 1.45, () => pose(e, 4));
    return w + 1.45 + 0.5;
  },
  // the pot: everything slides toward her, and then it boils over. Run the other way, or take the ride and dash out
  pull(e) {
    const w = 1.6; pose(e, 2); wind(e, w); look(e, aimP(e)); at(e, w, () => pose(e, 4));
    zone(e, sDisc(e.x, e.y, 190), w, w, 1, { shake: 14, pull: 130 }); if (!SIM) for (let i = 0; i < 3; i++) at(e, i * 0.5, () => fxAdd({ k: 'swirl', n: 'whirl', x: e.x, y: e.y - 6, s: 2.2, d: 0.3 }));
    return w + 0.6;
  },
});
FIXED.reap = () => [0, 1, 2, 3, 4, 5].map(k => sFan(0, 0, reapAng(k), 290, Math.PI / 6));
FIXED.waltz = () => [DISC_SH(150)]; FIXED.coffins = () => [DISC_SH(78)]; FIXED.spill = () => [DISC_SH(86)]; FIXED.cork = () => [DISC_SH(128)]; FIXED.dice = () => [DISC_SH(60)];
FIXED.stars = () => [DISC_SH(46), DISC_SH(95)]; FIXED.pull = () => [DISC_SH(190)]; FIXED.still = () => [{ ...DISC_SH(460), pal: 'cold' }];
// ---- things that stay on the floor
HAZ.pool = (h, dt) => {
  if ((h.life -= dt) <= 0) h.gone = true;
  if (shapeAt(h.s, P.x, P.y) <= 1 && time > (P.poolT || 0)) { P.poolT = time + 0.8; hurtTick(h.dmg, h.own); }
};
HAZ.cover = HAZ.mark = (h, dt) => { if ((h.t -= dt) <= 0) h.gone = true; };
// damage from the floor: no stagger, no shove, the combo stays. The last drop goes the usual way (revive, the berserker's stand)
function hurtTick(dmg, by) {
  const p = P; if (state !== 'play' || p.inv > 0 || p.state === 'dash' || p.state === 'sande' || p.state === 'special') return;
  const d = dmg * (1 - p.st.armor / (p.st.armor + 50)) * p.hurtMul * WPN.hurt;
  if (p.hp - d <= 0) return hurtPlayer(dmg, p.x, by);
  p.hp -= d; hurtFlash = Math.max(hurtFlash, 0.2); if (boss) run.bossHit = true;
  nums.push({ x: p.x + rand(-8, 8), y: p.y - 125, v: Math.max(1, Math.round(d)), hurt: true, life: 0.7, max: 0.7, vy: -90 });
}
// is the player holding a direction just now? (still) Being pushed or lunging with a swing does not count; a dash passes through, as always
const isMoving = () => time - (P.mvT || -9) < 0.13;
// ---- the wave before: the next boss looks in, shows the one move that is his and goes. Not an enemy: no HP, and the wave does not wait
const GUEST = { at: 6, mul: 0.4, in: 0.7 };
let guest = null;
function guestTick(dt) {
  if (wave <= FINAL_WAVE || wave % 5 !== 4) { guest = null; return; }
  if (!guest) {
    if (run.guestW === wave || waveState !== 'fight' || waveT < GUEST.at || wave + 1 === HEIR_WAVE) return;
    run.guestW = wave; const bt = endBoss(wave + 1); if (!bt.hero) return;
    const s = P.x < ARENA.w / 2 ? 1 : -1, [x, y] = inArena(P.x + s * 190, P.y - 40);
    guest = { x, y, z: 0, baseZ: 0, kx: 0, ky: 0, face: -s, bt, phase: 0, dmg: dmgCurve(wave) * MT.knight.dmg * GUEST.mul, steps: [], cds: {}, busy: 0, moveT: 0, t: 0, hgt: ATLAS[elderPre(bt) + 'idle'][0][5] * bt.scale, anim: 0, guest: true, fresh: true, stun: 0, flash: 0, type: 'knight', wob: 0, r: 40 };
    bossPuff(guest); SFX.whoosh(); bossSay(guest, bt.say[0]); return;
  }
  const g = guest; g.t += dt; g.anim += dt * 7; g.x += g.kx * dt; g.y += g.ky * dt; g.kx *= Math.exp(-7 * dt); g.ky *= Math.exp(-7 * dt);
  if (waveState !== 'fight') { bossPuff(g); haz = haz.filter(h => h.own !== g); guest = null; return; }
  if (!g.did && g.t > GUEST.in) { g.did = true; bossMove(g, g.bt.sig); g.end = g.t + g.busy + 0.3; }
  if (g.busy > 0) { g.busy -= dt; g.moveT += dt; g.atk = Math.max(0, (g.atk || 0) - dt); for (const s of g.steps) if (!s.ok && g.moveT >= s.t) { s.ok = true; s.f(); } }
  if (g.did && g.t > g.end) { bossPuff(g); guest = null; }
}
// ---- what the endless waves pay. Every 25 waves the books are closed: a bonus, and the way home (12_main.js openWin)
const QUARTER = { 25: 6000, 75: 25000 }, QUIT = { 50: 1500 };
const quarterPay = w => w % 50 === 0 && w < 100 ? 0 : QUARTER[w] || 45000, quitPay = w => w % 50 ? 0 : QUIT[w] || 5000;
const ELDER_PAY = { stone: 2500, blood: 150 };
const runBlood = (label, txt, n) => { (run.extra || (run.extra = [])).push([label, txt, n]); };
function endPay(e) {
  const bt = e.bt, T = SAVE.totals, solo = bt.hero && !bt.relay && !bt.rim;
  if (solo && !run.free) {
    if (!beaten(bt.hero)) { stoneAdd('elder', ELDER_PAY.stone, e.x, e.y - 160); runBlood(bt.name, '첫 승리', ELDER_PAY.blood); }
    T['v_' + bt.hero] = beaten(bt.hero) + 1;
  }
  if (wave % 25 === 0) { stoneAdd('elder', quarterPay(wave), P.x, P.y - 165); if (quitPay(wave)) runBlood('퇴직금', `웨이브 ${wave}`, quitPay(wave)); }
  if (wave === HEIR_WAVE) {
    stoneAdd('elder', 20000, P.x, P.y - 165); run.out = runClock;
    if (!run.free) { const o = SAVE.best.out || (SAVE.best.out = {}); if (!o[P.char]) { stoneAdd('elder', 20000, P.x, P.y - 165); o[P.char] = 1; } }
  }
  if (wave % 25 === 0) { run.winAt = time + WIN.wait; run.winKind = wave === HEIR_WAVE ? 'out' : 'quarter'; }
  if (!run.free) persist();
}
