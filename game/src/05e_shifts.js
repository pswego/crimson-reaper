"use strict";
// ================================================================ waves that are not like the last one (docs/design/team-2-endless.md 6)
// From wave 21 the second wave of every five has a crowd of its own (MIXES) and, already from wave 8, the third one an errand (JOBS): something
// to do besides killing, with a gift, and nothing lost by leaving it alone. The fourth shows the next boss (05c_elders.js), the fifth is
// the boss. One rolled lately does not come again: the last three of the five, the last two of the four.
// n: × how many come, hp: × their health, type: who (nothing: the usual crowd)
const MIXES = [
  { id: 'door', name: '단체 입장', sub: '적이 한 방향에서만 등장합니다.', n: 0.9, hp: 1 },
  { id: 'bats', name: '박쥐 철', sub: '박쥐와 자폭 박쥐만 등장합니다.', n: 0.8, hp: 2.2, type: () => Math.random() < 0.6 ? 'bat' : 'batX' },
  { id: 'drill', name: '돌진 연수', sub: '돌진 구울이 대량으로 등장합니다.', n: 0.6, hp: 2, type: () => Math.random() < 0.8 ? 'ghoulC' : 'ghoul' },
  { id: 'range', name: '해골 사격장', sub: '해골이 던지는 불덩이의 피해가 증가합니다.', n: 0.5, hp: 2, type: () => Math.random() < 0.6 && count('skull') < 14 ? 'skull' : 'ghoul' },
  { id: 'feast', name: '거한 회식', sub: '거한 8마리가 구울 30마리를 데리고 왔습니다.', n: 0, hp: 2.5, type: () => run.mix.b < 8 && Math.random() < 0.3 ? (run.mix.b++, 'brute') : 'ghoul' },
  { id: 'leave', name: '퇴근 시간', sub: '35초 뒤 적이 모두 퇴근합니다. 그때까지 경험치를 1.5배로 획득합니다.', n: 1.15, hp: 1 },
  { id: 'works', name: '바닥 공사', sub: '바닥에서 가시가 올라옵니다. 적도 피해를 받습니다.', n: 1, hp: 1.4 },
  { id: 'swap', name: '인사 이동', sub: '처치한 구울이 33% 확률로 박쥐로 부활합니다.', n: 0.85, hp: 1 },
];
// leave: at t seconds everybody still there turns round and runs for home, no reward for those. What falls before that gives xp times the usual
// works: every gap seconds blades come up under a crowd and, every other time, under the player: they hurt whoever stands there
// swap: a ghoul that falls is moved to another department
const MIX = { leaveT: 35, leaveXp: 1.5, homeT: 1.7, homeSpd: 330, gap: 1.15, warn: 0.95, r: 98, cut: 0.5, cutBig: 0.12, dmg: 20, back: 1 / 3 };
const JOBS = [
  { id: 'help', name: '옆 부서 지원', sub: '동료보다 많이 처치하면 혼석과 체력을 얻습니다.' },
  { id: 'altar', name: '현장 보존', sub: '제단 옆 원 안에서 12초 동안 버티세요.' },
  { id: 'gold', name: '황금 구울 단속', sub: '황금 구울 3마리가 차례로 지나갑니다.' },
  { id: 'chief', name: '담당자 한 명', sub: '담당자가 구울 40마리를 데리고 직접 나왔습니다.', from: 23 },
];
const JOB = { from: 8, altarR: 170, altarT: 12, helpRate: 0.85, helpSpd: 330, swing: 0.5, stone: w => 300 + 20 * w, chiefStone: w => 300 + 15 * w, chiefHp: 0.6, chiefN: 40 };
const DOORS = [[-760, 0], [760, 0], [0, -480], [0, 480]];
const count = t => enemies.reduce((n, e) => n + (e.type === t && !e.dead ? 1 : 0), 0);
let helper = null;
const lately = (list, log, n) => { const l = list.filter(q => !(run[log] || []).slice(-n).includes(q.id)), q = pick(l); run[log] = [...(run[log] || []), q.id]; return q; };
// at the end of nextWave: what this wave is, and one line about it on the banner
function shiftRoll() {
  run.mix = run.job = run.door = null; helper = null; const w = wave % 5; if (wave % 5 === 0 || isHorde(wave)) return;
  let q = null;
  if (w === 2 && wave > FINAL_WAVE) { q = lately(MIXES, 'mixLog', 3); run.mix = { ...q, b: 0 }; toSpawn = q.id === 'feast' ? 38 : Math.round(toSpawn * q.n); if (q.id === 'door') run.door = { s: (Math.random() * 4) | 0, t: 10, next: -1 }; }
  else if (w === 3 && wave >= JOB.from) { q = lately(JOBS.filter(j => wave >= (j.from || 0)), 'jobLog', 2); run.job = { id: q.id, t: 0 }; jobStart(run.job); }
  if (q && banner) { banner.text = `웨이브 ${wave}, ${q.name}`; banner.sub = q.sub; if (wave <= FINAL_WAVE) banner.dur = 3.2; }
}
const mixType = () => run.mix && run.mix.type ? run.mix.type() : run.job && run.job.id === 'chief' ? 'ghoul' : null;
const mixHp = e => { const m = run.mix; if (m && m.hp > 1) { e.hp *= m.hp; e.maxHp *= m.hp; } if (m && m.id === 'range' && e.type === 'skull') e.shot = e.dmg * 0.6; };
// no more than six at a time run at the hero while everybody can
const mayCharge = () => !run.mix || run.mix.id !== 'drill' || enemies.reduce((n, e) => n + (!e.dead && e.wkind === 'charge' && (e.atk > 0 || e.dash > 0) ? 1 : 0), 0) < 6;
// everybody through one side of the screen. It changes every ten seconds, and the arrow says so a second and a half before
function doorSpot() {
  const at = s => [clamp(P.x + DOORS[s][0], 60, ARENA.w - 60), clamp(P.y + DOORS[s][1], 80, ARENA.h - 40)], ok = s => { const [x, y] = at(s); return Math.hypot(x - P.x, (y - P.y) * 1.4) >= SPAWN_MIN; };
  const d = run.door; if (!ok(d.s)) d.s = ok(d.s ^ 1) ? d.s ^ 1 : [0, 1, 2, 3].find(ok) || 0;
  const [x, y] = at(d.s); return DOORS[d.s][0] ? [x, clamp(y + rand(-170, 170), 80, ARENA.h - 40)] : [clamp(x + rand(-300, 300), 60, ARENA.w - 60), y];
}
function jobStart(j) {
  if (j.id === 'gold') { toSpawn = Math.round(toSpawn * 0.7); run.goldQ = 3; run.goldIn = 3; }
  if (j.id === 'altar') { const a = Math.random() * 6.28; j.x = clamp(P.x + Math.cos(a) * 340, 200, ARENA.w - 200); j.y = clamp(P.y + Math.sin(a) * 240, 220, ARENA.h - 160); }
  if (j.id === 'chief') toSpawn = JOB.chiefN;
  if (j.id === 'help') {
    const c = pick(CHARS.filter(q => q.id !== P.char)), l = (run.pace || []).slice(-3), n = l.reduce((a, q) => a + q[0], 0), t = l.reduce((a, q) => a + q[1], 0);
    j.rate = clamp(t > 0 ? n / t : 1.5, 0.8, 12) * JOB.helpRate; j.k0 = kills; j.n = 0;
    helper = { c, x: clamp(P.x + (P.x < ARENA.w / 2 ? 420 : -420), 80, ARENA.w - 80), y: P.y, face: 1, a: 0, cd: 1.6, sw: 0, step: 0, pay: 0, anim: 0, bye: 0 };
  }
}
const jobHolds = () => { const j = run.job; return !!run.mix && !!run.mix.back && run.mix.back.length > 0 || !!j && (j.id === 'chief' && !j.came || j.id === 'gold' && run.goldIn > 0); };   // the wave waits for whoever is still to come
function chiefCome() {
  const [x, y] = edgeSpot(), e = spawnEnemy('brute', x, y), n = { id: 'chief', type: 'brute', name: '담당자', col: '#b06a2a' };
  e.hp = e.maxHp = MT.knight.hp * BAL.bossHp * hpCurve(wave) / hpCurve(5) * JOB.chiefHp * (1 + 0.1 * run.curse) * AR.hp;
  Object.assign(e, { nick: n, elite: true, gift: 'stone', nCd: 9, steps: [], busy: 0, slam: 0, mass: e.mass * 1.6, r: e.r * 1.3, hgt: e.hgt * 1.4 }); if (!SIM) nickArt(n);
}
function chiefSlam(e) { if (e.nick && e.nick.id === 'chief' && ++e.slam % 3 === 0) { const a = Math.random() * TAU; addHaz('wave', e, 0.3, 0.3, 0.7, { x: e.x + e.face * 40, y: e.y, R: 58, v: 330, max: 520, half: 0.46, gaps: [0, 1, 2].map(k => a + k * TAU / 3) }); } }
const allyKill = (e, by) => { e.hp = 0; killEnemy(e, Math.sign(e.x - by.x) || 1, { src: 'ally', kb: 260, radius: 1, gen: 9 }, by); };
const mixXp = () => run.mix && run.mix.id === 'leave' && !run.mix.out ? MIX.leaveXp : 1;
function everybodyHome(m) {
  m.out = true; toSpawn = 0; let n = 0;
  for (const e of enemies) if (!e.dead && !e.gold && !e.nick) { e.home = MIX.homeT * rand(0.7, 1.1); e.atk = e.rec = e.dash = 0; n++; if (!SIM && n % 6 === 1 && n < 40) nums.push({ x: e.x, y: hitY(e) - 50, txt: '퇴근', size: 22, life: 1, max: 1, vy: -30, ev: true }); }
  if (!SIM) { banner = { text: '퇴근 시간', sub: n ? `${n}마리 귀가` : '전원 처치', t: 0, dur: 2.2, thin: true }; SFX.card(2); }
}
// on the way out (05_enemies.js updateEnemy). He can still be cut down
function goHome(e, dt) {
  const a = Math.atan2(e.y - P.y, e.x - P.x); e.face = Math.cos(a) < 0 ? -1 : 1; e.x += Math.cos(a) * MIX.homeSpd * dt; e.y += Math.sin(a) * MIX.homeSpd * 0.8 * dt;
  if ((e.home -= dt) <= 0) { e.dead = e.remove = true; if (!SIM && fxs.length < 40) spawnFx('fx_dust', e.x, e.y, 1, 0.35, 0.5, { add: false }); }
}
// the floor men: nobody's boss, so what they do is theirs (causeOf, 05f_words.js)
function digUp(m) {
  const own = { works: true, type: 'works', dmg: MIX.dmg * dmgCurve(wave), bt: { blade: 'iron' }, x: P.x, y: P.y }, l = enemies.filter(e => !e.dead && !e.gold && e.spawnT <= 0 && gDist(e.x, e.y, P.x, P.y) < 620), at = [];
  let best = null, bn = -1; for (let i = 0; i < 6 && l.length; i++) { const e = pick(l), n = l.reduce((s, q) => s + (gDist(e.x, e.y, q.x, q.y) < MIX.r ? 1 : 0), 0); if (n > bn) { bn = n; best = e; } }
  if (best) at.push([best.x, best.y]); if ((m.k = (m.k || 0) + 1) % 2 || !best) at.push([P.x, P.y]);
  for (const [x, y] of at) zone(own, sDisc(...inArena(x, y), MIX.r), MIX.warn, MIX.warn, 1, { shake: 3, then(h) {
    for (const e of enemies) if (!e.dead && !e.gold && !e.boss && shapeAt(h.s, e.x, e.y) <= 1.05) { e.hp -= e.maxHp * (e.nick || e.elite || e.armor ? MIX.cutBig : MIX.cut); e.flash = 0.12; if (e.hp <= 0) allyKill(e, { x: h.s.x, y: h.s.y, ax: 0, ay: 0 }); else if (!e.fly && !e.armor) e.vz = 260; }
  } });
}
function mixTick(m, dt) {
  if (m.id === 'leave' && !m.out && waveT >= MIX.leaveT) everybodyHome(m);
  if (m.back && m.back.length) {
    const go = m.back.filter(q => (q.t -= dt) <= 0); m.back = m.back.filter(q => q.t > 0);
    for (const q of go) { spawnEnemy(Math.random() < 0.25 ? 'batX' : 'bat', q.x, q.y).kx = rand(-160, 160); if (!SIM && fxs.length < 40) spawnFx('fx_dust', q.x, q.y - 20, 1, 0.35, 0.5, { add: false }); }
  }
  if (m.id === 'works' && (toSpawn > 0 || enemies.some(e => !e.dead && !e.gold)) && (m.t = (m.t == null ? 1.6 : m.t) - dt) <= 0) { m.t = MIX.gap; digUp(m); }
}
// somebody fell (killEnemy)
function mixFell(e) {
  if (!run.mix || run.mix.id !== 'swap' || e.type.slice(0, 5) !== 'ghoul' || e.elite || e.gold || e.nick || Math.random() >= MIX.back || enemies.length > maxAlive + 30) return;
  (run.mix.back = run.mix.back || []).push({ t: 0.25, x: e.x, y: e.y });   // a list of its own: toSpawn is what the wave's spawner draws from. jobHolds keeps the wave open for them
}
// while the wave runs (updateWaves)
function shiftTick(dt, alive) {
  if (run.mix) mixTick(run.mix, dt);
  const d = run.door, j = run.job;
  if (j && j.id === 'gold' && !alive && toSpawn <= 0 && run.goldIn > 0.5) run.goldIn = 0.5;   // nobody left: the next one comes at once
  if (d) { d.t -= dt; if (d.t < 1.5 && d.next < 0) { d.next = pick([0, 1, 2, 3].filter(s => s !== d.s)); if (!SIM) SFX.card(1); } if (d.t <= 0) { d.s = d.next; d.next = -1; d.t = 10; } }
  if (!j || j.done) return;
  if (j.id === 'chief' && !j.came && waveT > 1.4) { j.came = true; chiefCome(); }
  if (j.id === 'altar') {
    j.in = P.state !== 'dead' && gDist(P.x, P.y, j.x, j.y) < JOB.altarR; if (!j.in) return;
    const s0 = Math.floor(j.t); j.t += dt; if (Math.floor(j.t) !== s0 && !SIM) SFX.card(0);
    if (j.t < JOB.altarT) return;
    j.done = true; toSpawn = 0; run.nickDue = false; for (const e of enemies) if (!e.dead && !e.gold && !e.nick) allyKill(e, j);
    for (let i = -1; i < 2; i++) orbs.push({ x: j.x + i * 44, y: j.y + 34, z: 20, vz: 320, life: 15, heal: 25 });
    if (!SIM) { fxRing(j.x, j.y, 420, '#4ff0d0', { w: 8 }); addShake(12); SFX.special(); }
  }
  if (j.id === 'help') helperTick(helper, j, dt);
}
function helperTick(a, j, dt) {
  a.anim += dt * 11; a.cd -= dt; if (a.sw > 0) a.sw -= dt; a.pay = Math.min(a.pay + j.rate * dt, Math.max(4, j.rate * 2.5));
  let t = null, bd = 1e9; for (const e of enemies) if (!e.dead && !e.boss && !e.gold && !e.nick && e.spawnT <= 0) { const d = gDist(a.x, a.y, e.x, e.y) + (gDist(P.x, P.y, e.x, e.y) < 150 ? 260 : 0); if (d < bd) { bd = d; t = e; } }   // leaves those around the hero to him
  if (!t) { a.go = false; return; }
  a.a = gAng(a.x, a.y, t.x, t.y); a.face = Math.cos(a.a) < 0 ? -1 : 1; const d = gDist(a.x, a.y, t.x, t.y); a.go = d > 90 && a.sw <= 0;
  if (a.go) { a.x += Math.cos(a.a) * JOB.helpSpd * dt; a.y += Math.sin(a.a) / 1.4 * JOB.helpSpd * dt; }
  if (d > 130 || a.cd > 0 || a.pay < 1) return;
  a.cd = JOB.swing; a.sw = 0.3; a.step++; if (!SIM) { SFX.swing(1.2); spawnFx('fx_slashH', a.x + a.face * 50, a.y - 44, a.face, 0.18, 1, { rt: true }); }
  for (const e of enemies.filter(q => !q.dead && !q.boss && !q.gold && !q.nick && gDist(a.x, a.y, q.x, q.y) < 230).sort((p, q) => gDist(a.x, a.y, p.x, p.y) - gDist(a.x, a.y, q.x, q.y))) {
    const c = e.type === 'brute' || e.elite ? 4 : 1; if (a.pay < c) break; a.pay -= c; j.n++; allyKill(e, { x: a.x, y: a.y, ax: Math.cos(a.a), ay: Math.sin(a.a) });
  }
}
const mineOf = j => kills - j.k0 - j.n;
// the wave is over: what the errand was worth. Also keeps the pace of the last waves for the helper
function shiftDone() {
  if (wave % 5) (run.pace = run.pace || []).push([kills - waveKills0 - (run.job && run.job.n || 0), Math.max(4, waveT)]);
  const j = run.job; run.door = null; if (run.mix && run.mix.id === 'works') haz = haz.filter(h => !h.own.works); if (!j) return;
  if (j.id === 'help' && helper) { const m = mineOf(j), won = m >= j.n; helper.bye = 1.6; helper.won = !won; if (won) { stoneAdd('job', JOB.stone(wave), P.x, P.y - 165); healP(P.maxHp / 2); } run.jobSay = won ? `${helper.c.name}보다 ${(m - j.n).toLocaleString()}마리 많이 처치` : `${helper.c.name}보다 ${(j.n - m).toLocaleString()}마리 적게 처치`; }
  run.job = null; run.mix = null;
}
// ---- pictures
const helperPic = a => { const pre = a.c.pre || '', an = a.sw > 0 ? elderDir(pre, a.step % 2 ? 'atk1' : 'atk2', a.a) : a.go ? elderDir(pre, 'run', a.a) : pre + 'idle', n = NF(an); return [an, a.sw > 0 ? Math.min(n - 1, ((1 - a.sw / 0.3) * n) | 0) : (a.anim * (a.go ? 1 : 0.6) | 0) % n]; };
function drawHelper(a) { pxEllipse(a.x, a.y, 26, 9, 'rgba(0,0,0,0.45)', ATLAS_PX); drawA(atlasImg, ...helperPic(a), a.x, a.y, a.face, a.bye > 0 && a.bye < 0.5 ? { alpha: a.bye * 2 } : undefined); }
function drawAltarFloor() {
  const j = run.job; if (!j || j.id !== 'altar') return; const k = Math.min(1, j.t / JOB.altarT);
  pxRing(j.x, j.y, JOB.altarR, j.in ? 3 : 2, j.in ? PAL.moss : PAL.teal2); if (k > 0) pxEllipse(j.x, j.y, JOB.altarR * k, JOB.altarR * k / 1.4, 'rgba(32,176,164,0.16)', ATLAS_PX);
}
const drawJobAltar = j => { pxEllipse(j.x, j.y, 34, 11, 'rgba(0,0,0,0.45)', ATLAS_PX); drawA(atlasImg, 'prop2', 7, j.x, j.y, 1); };
// left word, right word, and how far along (0..1)
function jobBox(a, b, ca, cb, k) {
  setFont(15, 700); const y = banner && banner.thin ? 104 : 66, hw = px2(Math.max(96, (ctx.measureText(a).width + ctx.measureText(b).width) / 2 + 14));
  box(W / 2 - hw - 14, y, hw * 2 + 28, 26, PAL.iron); box(W / 2 - hw - 12, y + 2, hw * 2 + 24, 22, PAL.ink); if (k > 0) box(W / 2 - hw - 12, y + 20, px2((hw * 2 + 24) * Math.min(1, k)), 4, PAL.teal2);
  setFont(15, 700); ptext(a, W / 2 - hw, y + 18, ca); ptext(b, W / 2 + hw, y + 18, cb, { align: 'right' });
}
// one line under the top banner and the numbers over the helper and the altar, in screen space
function drawJobText() {
  const j = run.job, put = (x, y, t, c, s = 15) => { setFont(s, 700); ptext(t, x, y, c, { align: 'center', out: PAL.ink }); };
  if (j && j.id === 'altar' && !j.done) { const [x, y] = toScreen(j.x, j.y - 104); const s = `${Math.ceil(JOB.altarT - j.t)}초`; if (!inRects(hudRects(), x, y, 10)) put(x, y, s, j.in ? PAL.moss : PAL.bone); jobBox('제단 지키기', s, j.in ? PAL.moss : PAL.bone0, j.in ? PAL.moss : PAL.bone0, j.t / JOB.altarT); }
  if (run.mix && run.mix.id === 'leave' && !run.mix.out && waveState === 'fight') { const s = Math.max(0, MIX.leaveT - waveT); jobBox('퇴근까지', `${Math.ceil(s)}초`, PAL.bone, s < 10 ? PAL.candle : PAL.bone2, 1 - s / MIX.leaveT); }
  if (j && j.id === 'help' && helper) { const m = mineOf(j); jobBox(`나 ${m.toLocaleString()}마리`, `${helper.c.name} ${j.n.toLocaleString()}마리`, m >= j.n ? PAL.candle : PAL.bone0, m >= j.n ? PAL.bone0 : PAL.teal2, 0); }
  if (helper) { const [x, y] = toScreen(helper.x, helper.y - 128); if (x > 0 && x < W && y > 0 && y < H && !inRects(hudRects(), x, y, 10)) { setFont(12, 700); ptext(helper.bye > 0 ? helper.won ? '먼저 갑니다.' : '졌네.' : helper.c.name, x, y, PAL.teal2, { align: 'center', out: PAL.ink }); } }
}
// arrows at the edge: the side they come from, the altar while it is out of sight
function shiftArrows(t) {
  const d = run.door, j = run.job; if (waveState !== 'fight') return;
  const s = d ? d.next < 0 ? d.s : d.next : 0;
  if (d && toSpawn > 0 && (d.next < 0 || blink(5))) for (const k of [-1, 0, 1]) t.push([P.x + DOORS[s][0] * 3, P.y + DOORS[s][1] * 3, '#ff5a6e', null, DOORS[s][0] ? [0, k * 34] : [k * 34, 0]]);
  if (j && j.id === 'altar' && !j.done) t.push([j.x, j.y - 40, PAL.moss]);
}
