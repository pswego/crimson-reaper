"use strict";
// ================================================================ relics and habits (docs/design/team-1-run.md 2-3, team-2-endless.md 7)
// What people left behind: ten relics from the named elites (05d_nicks.js), two for each place, and a habit from every boss who had the
// job before (05c_elders.js). They last for the run. A relic changes how something works rather than adding a number: none of them
// multiplies all damage, each has a limit in count or time, and alone it is worth about one skill card. What a relic does itself is
// marked src 'relic': it bleeds, poisons and brands like any blow, but sets off no other relic and no hero's ability, so no ring of
// them can feed itself. Every distance is multiplied by areaMul()
const RELICS = [
  { id: 'hook', area: 'meat', name: '고기 갈고리', txt: '3타가 적중한 적을 최대 8마리까지 끌어당깁니다.', ic: 'rHook' },
  { id: 'lunch', area: 'meat', name: '남긴 도시락', txt: '초과 회복량만큼 주변 적에게 피해를 줍니다.', ic: 'rLunch' },
  { id: 'hammer', area: 'forge', name: '반장 망치', txt: '3타로 처치한 적이 폭발합니다.', ic: 'sledge' },
  { id: 'bell', area: 'forge', name: '퇴근 종', txt: '필살기가 끝나면 종이 3번 울려 주변에 피해를 줍니다.', ic: 'w_gravebell' },
  { id: 'late', area: 'clock', name: '지각 사유서', txt: '대시 직후의 첫 공격이 3타로 나갑니다.', ic: 'rLate' },
  { id: 'shift', area: 'clock', name: '교대 근무표', txt: '50콤보마다 교대 근무자가 나타나 주변 적을 공격합니다.', ic: 'rShift' },
  { id: 'pencil', area: 'gallows', name: '붉은 색연필', txt: '치명타가 적중한 적에게 다음 공격도 치명타로 적중합니다.', ic: 'rPencil' },
  { id: 'ticket', area: 'gallows', name: '대기 번호표', txt: '필살기로 적을 처치할 때마다 필살기 쿨타임이 0.3초 감소합니다.', ic: 'rTicket' },
  { id: 'papers', area: 'files', name: '미결 서류', txt: '적을 처치하면 초과 피해와 출혈의 50%가 근처 적에게 옮겨갑니다.', ic: 'rPapers' },
  { id: 'pins', area: 'files', name: '압정 통', txt: '경험치 구슬을 획득하면 가까운 적에게 압정이 날아갑니다.', ic: 'pin' },
];
// the relics that had borrowed a shop icon (a pencil shown as a crosshair) have their own, 16 texels a side
Object.assign(PIXMAPS, {
  rHook: ['.......oooo.....', '......oSWWSo....', '.....oSo..oWo...', '.....oo...oWo...', '..........oWo...', '.........oWSo...', '........oWSo....', '.......oWSo.....', '......oWSo......', '......oWo.......', '..oo..oWo...oo..', '.oWo..oSo..oRo..', '.oSWo..oo.oSRo..', '..oSWoooooSSo...', '...oSSWWWSSo....', '....ooooooo.....'],
  rLunch: ['................', '................', '.oooooooooooooo.', 'oWWWWWWWWWWWWWWo', 'oSooooooooooooSo', 'oSobbbbbooYYyoSo', 'oSobbbbbooYYyoSo', 'oSobbRRbooooooSo', 'oSobbRRbooGGgoSo', 'oSobbbbboogGGoSo', 'oSobbbbbooRrRoSo', 'oSobbbbboorRroSo', 'oSooooooooooooSo', 'oDSSSSSSSSSSSSDo', '.oDDDDDDDDDDDDo.', '..oooooooooooo..'],
  rLate: ['..oooooooooo....', '.obbbbbbbbboo...', '.obnnnnnbbbodo..', '.obbbbbbbbboooo.', '.obnnnnnnnbbbbo.', '.obbbbbbbbbbbbo.', '.obnnnnnnnnnbbo.', '.obbbbbbbbbbbbo.', '.obnnnnnnbbbbbo.', '.obbbbbbbbbbbbo.', '.obbbbbbRRRRbbo.', '.obnnnbRbbbbRbo.', '.obbbbbRbRRbRbo.', '.obnnbbRbbbbRbo.', '.obbbbbbRRRRbbo.', '.oooooooooooooo.'],
  rShift: ['.....oooooo.....', '.ooooSSWWSSoooo.', '.oBBBoooooooBBo.', '.oBbbbbbbbbbbBo.', '.oBbnnnnnnnnbBo.', '.oBbbbbbbbbbbBo.', '.oBnnnnnnnnnnBo.', '.oBnRRnbbnbbnBo.', '.oBnRRnbbnbbnBo.', '.oBnnnnnnnnnnBo.', '.oBnbbnRRnbbnBo.', '.oBnbbnRRnbbnBo.', '.oBnnnnnnnnnnBo.', '.oBnbbnbbnRRnBo.', '.oBBBBBBBBBBBBo.', '..oooooooooooo..'],
  rPencil: ['............oo..', '...........oPPo.', '..........oSPPPo', '.........oSWSPPo', '........oRSWSSo.', '.......oRRRSSo..', '......oRLRRro...', '.....oRLRRro....', '....oRLRRro.....', '...oRLRRro......', '..ooLRRro.......', '..obbRro........', '.oobbbo.........', '.oRobo..........', '.orRo...........', '..oo............'],
  rTicket: ['................', '.ooooooooooooo..', '.obbbbbbbbbbbo..', '.obnnnnnnnnnbo..', '.obbbbbbbbbbbo..', '.obbRRRbRRRbbo..', '.obbRbRbbbRbbo..', '.obbRRRbbRbbbo..', '.obbRbRbbRbbbo..', '.obbRRRbbRbbbo..', '.obbbbbbbbbbbo..', '.obnnnnnnnnnbo..', '.obbbbbbbbbbbo..', '.obobbobbobbob..', '.oo.oo.oo.oo.o..', '................'],
  rPapers: ['...oooooooooo...', '..obbbbbbbbbbo..', '..obnnnnnnbbbo..', '.oobbbbbbbbbboo.', '.obbbbbbbbbbbbo.', '.odddddddddddbo.', 'oobbbbbbbbbbbdoo', 'obbbbbbbbbbbbbbo', 'odddddRRddddddbo', 'obbbbbRrbbbbbbdo', 'RRRRRRRRRRRRRRRR', 'rrrrrrRRrrrrrrrr', 'obbbbbRrbbbbbbbo', 'odddddRrdddddddo', 'obbbbbbbbbbbbbbo', 'oooooooooooooooo'],
});
for (const n of ['rHook', 'rLunch', 'rLate', 'rShift', 'rPencil', 'rTicket', 'rPapers']) PIXCOL[n] = { o: PAL.ink, W: '#dae0ea', S: '#8b93af', D: '#4a5462', R: '#b4202a', r: '#73172d', L: '#f5a097', b: '#e4d2aa', d: '#c7b08b', n: '#a08662', Y: '#ffd541', y: '#f9a31b', G: '#8fdc3c', g: '#3f8a24', B: '#71413b', P: '#df3e23' };
// h: the hero who had the job before
const HABITS = [
  { id: 'h_reaper', h: 'reaper', name: '야근하던 버릇', txt: '60마리를 처치할 때마다 다음 3타가 주변 전체를 공격합니다.', ic: 'scythe' },
  { id: 'h_berserker', h: 'berserker', name: '성질 급한 버릇', txt: '잃은 체력 10%마다 공격 속도가 1.5% 증가합니다.', ic: 'face_bz' },
  { id: 'h_gravekeeper', h: 'gravekeeper', name: '멀리서 보는 버릇', txt: '멀리 있는 적에게 주는 피해가 15% 증가합니다.', ic: 'face_nw' },
  { id: 'h_dancer', h: 'dancer', name: '스텝 밟는 버릇', txt: '대시 후 0.6초 동안 치명타 확률이 30% 증가합니다.', ic: 'face_dn' },
  { id: 'h_knight', h: 'knight', name: '일단 막는 버릇', txt: '35초마다 피해를 1번 막습니다.', ic: 'face_kn' },
  { id: 'h_headsman', h: 'headsman', name: '목부터 보는 버릇', txt: '체력이 3% 이하인 일반 적을 즉시 처형합니다.', ic: 'face_ex' },
  { id: 'h_plague', h: 'plague', name: '손 안 씻는 버릇', txt: '독, 출혈, 화상으로 주는 피해가 10% 증가합니다.', ic: 'face_pd' },
  { id: 'h_doll', h: 'doll', name: '태엽 감는 버릇', txt: '공격이 200번 적중할 때마다 3초 동안 공격 속도가 15% 증가합니다.', ic: 'face_dl' },
  { id: 'h_gambler', h: 'gambler', name: '판돈 올리는 버릇', txt: '3타가 6분의 1 확률로 2배의 피해를 줍니다.', ic: 'face_gb' },
  { id: 'h_witch', h: 'witch', name: '별 떨구는 버릇', txt: '공격이 90번 적중할 때마다 별똥별이 3개 떨어집니다.', ic: 'face_wt' },
];
const KEEP_BY = Object.fromEntries([...RELICS, ...HABITS].map(k => [k.id, k]));
const REL = { hook: { n: 8, cd: 1, at: 60 }, lunch: { dmg: 5, n: 3, gap: 0.5 }, hammer: { r: 110, dmg: 24 }, bell: { r: 170, dmg: 40, gap: 0.5, n: 3 }, late: 0.6, shift: { every: 50, mul: 0.6, cd: 0.5 },
  ticket: { cut: 0.3, most: 9 }, papers: { f: 0.5, r: 200, cd: 1 / 12 }, pins: { dmg: 10, cd: 1 / 8, r: 420 },
  reaper: { need: 60, r: 180, dmg: 40 }, knight: 35, witch: { need: 90, n: 3, dmg: 35, r: 100 }, doll: { need: 200, t: 3, spd: 0.15 } };
const relicFresh = () => ({ hookT: 0, over: 0, overT: 0, shiftT: 0, cut: 0, paperT: 0, pinT: 0, souls: 0, guard: 0, hits: 0, wind: 0, windT: 0, dashAt: -9, late: false, x2: 1 });
// the relic of a place: the one of its two not yet in hand, otherwise any other, null once all ten are there
const areaRelic = a => (a && RELICS.find(k => k.area === a.id && !P.rel[k.id])) || pick(RELICS.filter(k => !P.rel[k.id])) || null;
const relicNext = () => { const k = run.relicNext && !P.rel[run.relicNext] ? KEEP_BY[run.relicNext] : areaRelic(areaNow()); return k ? { kind: 'relic', k } : null; };
function relicTake(k) {
  if (P.rel[k.id]) return;
  P.rel[k.id] = 1; P.relOrder.push(k.id); run.relicNext = ''; SAVE.totals['r_' + k.id] = (SAVE.totals['r_' + k.id] || 0) + 1;
}
const relHit0 = (dmg, kb = 160, o) => ({ dmg, kb, radius: 1, stop: 0, gauge: 0.1, skill: true, src: 'relic', ...o });
function relBlast(x, y, r, dmg, kb = 300) { r *= areaMul(); const h = relHit0(dmg, kb); for (const e of enemies) if (!e.dead && Math.hypot(e.x - x, (e.y - y) * 1.4) < r + e.r) damageEnemy(e, h, { x, y: y - 1, ax: 0, ay: 0 }); return r; }
// every heal of the hero that can run over goes through here
function healP(v) { const p = P, was = p.hp; p.hp = Math.min(p.maxHp, p.hp + v); if (p.rel.lunch) p.rs.over += v - (p.hp - was); return p.hp - was; }
const canHeal = () => P.hp < P.maxHp || !!P.rel.lunch;
// ---- read by damageEnemy, aspdEff, hurtPlayer (04_combat.js, 05_enemies.js)
const relCc = () => P.rel.h_dancer && time - P.rs.dashAt < 0.6 ? 0.3 : 0;
const relCrit = (e, h) => !!e.penc && !h.soft && h.src !== 'relic';
const relMul = (e, h) => (P.rel.h_gravekeeper && gDist(P.x, P.y, e.x, e.y) > 200 ? 1.15 : 1) * (P.rel.h_plague && h.dot ? 1.1 : 1) * (h.fin ? P.rs.x2 : 1);
const relCull = (e, h) => P.rel.h_headsman && !h.dot ? 0.03 : 0;
const relSpd = () => 1 + (P.rel.h_berserker ? (1 - Math.max(0, P.hp) / P.maxHp) * 0.15 : 0) + (P.rs.windT > 0 ? REL.doll.spd : 0);
function relBlock(sx) {
  const p = P; if (!p.rel.h_knight || p.rs.guard > 0) return false;
  p.rs.guard = REL.knight; p.inv = Math.max(p.inv, 0.7); addShake(6); SFX.slam();
  if (!SIM) { fxPix('shield', p.x + (Math.sign(sx - p.x) || p.face) * 34, p.y - 48, { s: 2, d: 0.35 }); heroSay('막음', '#dff6ff', 24); }
  return true;
}
// a dash: what waits for the next blow
function relDash() { P.rs.dashAt = time; P.rs.late = true; }
// the step a fresh combo starts with
function firstStep() { const p = P; if (p.diceUp && time - p.diceUp < 0.9) { p.diceUp = 0; return COMBO.length - 1; } if (!p.rel.late || !p.rs.late || time - p.rs.dashAt > REL.late) return 0; p.rs.late = false; return COMBO.length - 1; }
function relBegin(step) { P.rs.x2 = P.rel.h_gambler && step === COMBO.length - 1 && Math.random() < 1 / 6 ? 2 : 1; if (P.rs.x2 > 1 && !SIM) heroSay('두 배', '#ffd84a', 24); }
// a swing or the ultimate has just landed (04_combat.js enterFrame)
function relSwing(h) {
  const p = P, R = p.rel, s = p.rs; if (!h.fin && !h.slam) return;
  if (h.slam && R.bell) for (let i = 1; i <= REL.bell.n; i++) later(REL.bell.gap * i, () => { if (P !== p || p.hp <= 0) return; const r = relBlast(p.x, p.y, REL.bell.r, REL.bell.dmg, 420); SFX.bell ? SFX.bell() : SFX.slam(); if (!SIM) { fxRing(p.x, p.y, r, '#ffd541', { w: 7 }); fxPix('bell', p.x, p.y - 150, { s: 1, d: 0.4 }); } });
  if (!h.fin) return;
  if (R.h_reaper && s.souls >= REL.reaper.need) { s.souls = 0; const r = relBlast(p.x, p.y, REL.reaper.r, REL.reaper.dmg, 260); if (!SIM) { fxAdd({ k: 'swirl', n: 'reap', x: p.x, y: p.y - 30, s: r / 75, d: 0.36 }); fxRing(p.x, p.y, r, '#4ff0d0', { w: 6 }); } }
  if (R.hook && s.hookT <= 0) {
    const tx = p.x + p.ax * REL.hook.at, ty = p.y + p.ay * REL.hook.at * 0.72; let n = 0;
    for (const e of enemies) {
      if (n >= REL.hook.n) break; if (e.dead || e.boss || e.nick || e.type === 'brute' || !inHitbox(h, e.x, e.y, e.r)) continue;
      // the drag that slows a knock-back is 7 a second (updateEnemy): seven times the way is just enough
      n++; if (!SIM && wFx.length < 46) fxAdd({ k: 'cut', x0: p.x, y0: p.y - 40, x1: e.x, y1: hitY(e), d: 0.14 });
      e.kx = (tx + rand(-26, 26) - e.x) * 7; e.ky = (ty + rand(-16, 16) - e.y) * 7; e.vz = Math.min(e.vz, 120); e.stun = Math.max(e.stun, 0.35);
    }
    if (n) s.hookT = REL.hook.cd;
  }
}
// every blow that is not a relic's own and not damage over time
function relOnHit(e, h, crit) {
  const p = P, R = p.rel, s = p.rs; if (!p.relOrder.length || h.dot || h.src === 'relic') return;
  if (R.pencil) { if (e.penc) e.penc = 0; else if (crit) e.penc = 1; }
  if (R.h_doll && s.windT <= 0 && ++s.wind >= REL.doll.need) { s.wind = 0; s.windT = REL.doll.t; if (!SIM) fxRing(p.x, p.y, 90, '#ffd84a', { w: 5 }); }
  if (R.h_witch && ++s.hits >= REL.witch.need) {
    s.hits = 0; const l = wpnNear(12, p, 560 * areaMul());
    for (let i = 0; i < REL.witch.n; i++) later(0.06 + i * 0.12, () => {
      const o = l.filter(q => !q.dead)[i] || nearestEnemy(600); if (!o || o.dead) return; const { x, y } = o;
      if (!SIM) fxAdd({ k: 'drop', n: 'meteor', x, y, up: 18, fall: 0.16, s: 2, d: 0.3 });
      later(0.16, () => { const r = relBlast(x, y, REL.witch.r, REL.witch.dmg, 200); if (!SIM) fxRing(x, y, r, '#a6fcdb', { w: 5 }); });
    });
  }
}
function relCombo() {
  const p = P, s = p.rs; if (!p.rel.shift || combo % REL.shift.every || s.shiftT > 0) return;
  s.shiftT = REL.shift.cd; const h = { ...COMBO[2].hits[3], fin: false, src: 'relic', gauge: 0.5 }, f = atkFrame(p, ['atk3', 3]);
  cloneQ.push({ t: 0.12, h, o: { x: p.x, y: p.y, ax: p.ax || p.face, ay: p.ay || 0 }, mul: REL.shift.mul, anim: f[0], fi: f[1], face: p.face });
}
function relOnKill(e, h, over) {
  const p = P, R = p.rel, s = p.rs; if (!p.relOrder.length) return;
  if (R.h_reaper && s.souls < REL.reaper.need) s.souls++;
  if (R.ticket && p.state === 'special' && s.cut < REL.ticket.most) { s.cut += REL.ticket.cut; p.spcCd -= REL.ticket.cut; }
  if (h.src === 'relic') return;
  if (R.hammer && h.fin && booms.length < 30) booms.push({ x: e.x, y: e.y, t: 0.06, gen: 9, r: REL.hammer.r, dmg: REL.hammer.dmg, src: 'relic' });
  // what he had left goes to whoever stands next to him: half of the damage that went through him, of his wounds, his brand, his beating
  if (R.papers && s.paperT <= 0) {
    const o = wpnNear(2, e, REL.papers.r * areaMul()).find(q => q !== e && !q.gold && !q.dead); if (!o) return;
    s.paperT = REL.papers.cd; const f = REL.papers.f, w = Math.floor((e.wnd || 0) * f), b = Math.floor((e.brand || 0) * f), g = Math.floor((e.grd || 0) * f), d = over * f;
    if (w && p.sk.wound) addWound(o, w); if (b && p.sk.brand) o.brand = Math.max(o.brand || 0, b); if (g > (o.grd || 0) && p.sk.grudge) { o.grd = g; o.grdT = SKL.grudge.t; }
    if (!SIM && wFx.length < 46) fxPix('scrap', e.x, hitY(e), { vx: (o.x - e.x) * 4, vy: (hitY(o) - hitY(e)) * 4, d: 0.25, s: 2, va: 9 });
    if (d >= 1) later(0.1, () => { if (!o.dead) damageEnemy(o, relHit0(d / grudgeMul(o), 60, { raw: true }), { x: e.x, y: e.y - 1, ax: 0, ay: 0 }); });
  }
}
// an experience orb picked up
function relPin() {
  const p = P; if (!p.rel.pins || p.rs.pinT > 0) return;
  const o = nearestEnemy(REL.pins.r * areaMul()); if (!o) return; p.rs.pinT = REL.pins.cd;
  if (!SIM && wFx.length < 46) fxPix('pin', p.x, p.y - 50, { vx: (o.x - p.x) * 7, vy: (hitY(o) - p.y + 50) * 7, d: 0.14, s: 1 });
  later(0.12, () => { if (!o.dead) damageEnemy(o, relHit0(REL.pins.dmg, 40), { x: p.x, y: p.y, ax: 0, ay: 0 }); });
}
function relTick(dt) {
  const s = P.rs; for (const k of ['hookT', 'shiftT', 'paperT', 'pinT', 'guard', 'windT']) if (s[k] > 0) s[k] -= dt;
  if (P.state !== 'special') s.cut = 0;
  if ((s.overT -= dt) > 0) return; s.overT = REL.lunch.gap;
  if (s.over < 0.5) return;
  const d = s.over * REL.lunch.dmg, l = wpnNear(REL.lunch.n, P, 420 * areaMul()); if (!l.length) { s.over = Math.min(s.over, 40); return; }
  s.over = 0; for (const o of l) { if (!SIM && wFx.length < 46) fxAdd({ k: 'blood', x0: P.x, y0: P.y - 50, e: o, x1: o.x, y1: hitY(o), d: 0.2 }); damageEnemy(o, relHit0(d, 60), P); }
}
// ---- pictures
const keepIcon = (k, x, y, size) => PIXMAPS[k.ic] ? pixmap(k.ic, x, y, Math.max(1, Math.round(size / 18))) : drawIcon(k.ic, '', x, y, size, '#fff');
// a row over the skill slots (with the stick in that corner: under them)
function drawKeeps() {
  const l = P.relOrder; if (!l.length) return;
  const n = P.skOrder.filter(id => id && P.sk[id]).length, rows = Math.ceil(n / 6) * 48;
  l.forEach((id, i) => { const k = KEEP_BY[id], x = 16 + i % 10 * 29, y = TOUCH.on ? 116 + rows + (i / 10 | 0) * 30 : H - 46 - rows - (i / 10 | 0) * 30; box(x, y, 26, 26, k.h ? PAL.steel : PAL.candle0); box(x + 2, y + 2, 22, 22, PAL.ink2); keepIcon(k, x + 13, y + 13, 20); });
}
// the pause screen: what each of them does. More than the space holds: names in two columns and one line for the one under the pointer
// (or the last one taken)
function drawKeepList(x, y, w) {
  const l = P.relOrder.map(id => KEEP_BY[id]), n = l.length; if (!n) return;
  const room = H - 8 - y, full = n * 38 + 14 <= room, rows = full ? n : Math.ceil(n / 2), rh = full ? 38 : Math.min(28, Math.floor((room - 38) / rows)), at = i => full ? [x + 14, y + 9 + i * rh] : [x + 14 + (i / rows | 0) * (w / 2 - 6), y + 8 + i % rows * rh];
  panel(x, y, w, rows * rh + (full ? 14 : 36));
  let cur = n - 1; if (!full) l.forEach((k, i) => { const [kx, ky] = at(i); if (mx >= kx && mx < kx + w / 2 - 10 && my >= ky && my < ky + rh) cur = i; });
  l.forEach((k, i) => {
    const [kx, ky] = at(i), ty = full ? ky + 14 : ky + (rh >> 1) + 5;
    keepIcon(k, kx + 12, full ? ky + 17 : ky + (rh >> 1), 22); setFont(12, 700); ptext(k.name, kx + 32, ty, !full && i === cur ? PAL.bone2 : k.h ? PAL.steel2 : PAL.candle, { sh: PAL.ink });
    if (full) { setFont(12, 400); ptext(k.txt, kx + 32, ky + 30, PAL.bone, { sh: PAL.ink }); }
  });
  if (!full) { divider(x + w / 2, y + rows * rh + 10, w - 24); setFont(12, 400); ptext(l[cur].txt, x + w / 2, y + rows * rh + 28, PAL.bone, { align: 'center', sh: PAL.ink }); }
}
