"use strict";
// ================================================================ errands (의뢰) and the other rewards on the summon screen: steady soul stones
// Three errands are open at all times, sized to the best wave reached. One is replaced as soon as it is paid, so there
// is always one about to finish. Progress is added when a run ends (gachaPayout), listed and paid on the summon screen.
const QUEST = [
  { k: 'kill', mul: 1, n: b => Math.max(100, Math.round(b * b * 3 / 50) * 50), t: n => `적을 ${n.toLocaleString()}마리 잡으세요.`, add: () => kills },
  { k: 'elite', mul: 1, n: b => Math.max(2, Math.round(b * 0.5)), t: n => `엘리트를 ${n}마리 잡으세요.`, add: () => run.elites || 0 },
  { k: 'boss', mul: 1.2, n: b => Math.max(1, Math.round(b / 7)), t: n => `보스를 ${n}마리 잡으세요.`, add: () => run.bossKills },
  { k: 'wave', mul: 1, n: b => Math.max(4, Math.round(b * 0.9)), t: n => `웨이브를 ${n}개 넘기세요.`, add: () => Math.max(0, wave - 1 - run.skipped) },
  { k: 'combo', mul: 0.8, max: true, n: b => clamp(Math.round(b * 0.5) * 10, 30, 200), t: n => `한 판에서 콤보 ${n}을 이으세요.`, add: () => bestCombo },
  { k: 'run', mul: 0.8, n: () => 1, t: n => n > 1 ? `${n}번 출격하세요.` : '한 번 출격하세요.', add: () => 1 },
];
const QUEST_BY = Object.fromEntries(QUEST.map(q => [q.k, q]));
const QUEST_PAY = { base: 800, wave: 60 };
function questNew(s) {
  const b = Math.max(5, SAVE.best.wave), d = pick(QUEST.filter(q => !s.quest.some(x => x.k === q.k) && q.k !== s.questLast));
  s.quest.push({ k: d.k, n: d.n(b), p: 0, r: Math.round((QUEST_PAY.base + QUEST_PAY.wave * b) * d.mul / 50) * 50 });
}
function questList() {
  const s = gachaSave(); if (!s.quest) s.quest = [];
  s.quest = s.quest.filter(q => QUEST_BY[q.k]); while (s.quest.length < 3) questNew(s);
  return s.quest;
}
function questRun() { for (const q of questList()) { const d = QUEST_BY[q.k], v = d.add(); q.p = Math.min(q.n, d.max ? Math.max(q.p, v) : q.p + v); } }
const questReady = () => questList().filter(q => q.p >= q.n).length;
function questClaim(i) {
  const s = gachaSave(), q = questList()[i];
  if (!q || q.p < q.n) return 0;
  s.gems += q.r; s.questLast = q.k; s.quest.splice(i, 1); questNew(s); s.quest.splice(i, 0, s.quest.pop()); persist();
  return q.r;
}
// attendance: once a calendar day, given when the altar is opened. A missed day costs nothing, the count just goes on
const DAY_GEMS = [2000, 2500, 3000, 3500, 4000, 5000, 8000];
const dayKey = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const dayReady = () => gachaSave().day !== dayKey();
function dayGift() {
  const s = gachaSave(); if (!dayReady()) return 0;
  const n = DAY_GEMS[(s.dayN || 0) % DAY_GEMS.length];
  s.day = dayKey(); s.dayN = (s.dayN || 0) + 1; s.gems += n; s.medal += MEDAL_DAY; persist(); return n;
}
// stones gather on the altar by the clock, also with the game closed (the AFK chest of idle games), up to AFK.cap hours
const AFK = { hour: 200, wave: 20, cap: 12 };
const afkRate = () => AFK.hour + AFK.wave * SAVE.best.wave;
function afkHours() {
  const s = gachaSave(), now = Date.now();
  if (!s.afk || s.afk > now) s.afk = now;   // first visit, or the clock was set back
  return Math.min(AFK.cap, (now - s.afk) / 3600000);
}
const afkGems = () => Math.floor(afkHours() * afkRate() / 10) * 10;
// one payment for every 5 waves of the best record, once each
const MILE = { step: 5, base: 1500, add: 500 };
const mileNext = () => ((gachaSave().mile || 0) + 1) * MILE.step, mileGems = () => MILE.base + MILE.add * (gachaSave().mile || 0);
// blood that the shop no longer needs. Never part of 'claim all'
const SWAP = { blood: 500, gems: 1500 };
function rewardRows() {
  const h = afkHours(), a = afkGems(), m = mileNext(), bw = SAVE.best.wave;
  return [
    ...questList().map((q, i) => ({ id: 'q' + i, name: QUEST_BY[q.k].t(q.n), gems: q.r, k: q.p / q.n, sub: `${q.p.toLocaleString()}/${q.n.toLocaleString()}`, ok: q.p >= q.n })),
    { id: 'afk', name: '제단에 쌓인 혼석', gems: a, k: h / AFK.cap, sub: h >= AFK.cap ? '가득 참' : `시간당 ${afkRate().toLocaleString()}`, ok: a >= 100 },
    { id: 'mile', name: `웨이브 ${m} 도달`, gems: mileGems(), k: bw / m, sub: `${Math.min(bw, m)}/${m}`, ok: bw >= m },
    { id: 'swap', name: `혈정 ${SWAP.blood}개 교환`, gems: SWAP.gems, k: SAVE.blood / SWAP.blood, sub: `보유 ${SAVE.blood.toLocaleString()}`, ok: SAVE.blood >= SWAP.blood },
  ];
}
const rewardReady = () => rewardRows().filter(r => r.ok && r.id !== 'swap').length;
function rewardClaim(id) {
  const s = gachaSave(), r = rewardRows().find(r => r.id === id);
  if (!r || !r.ok) return 0;
  if (id[0] === 'q') return questClaim(+id[1]);
  if (id === 'afk') s.afk = Date.now(); else if (id === 'mile') s.mile = (s.mile || 0) + 1; else SAVE.blood -= SWAP.blood;
  s.gems += r.gems; persist();
  return r.gems;
}
function rewardClaimAll() {
  let t = 0;
  for (const id of ['q0', 'q1', 'q2', 'afk']) t += rewardClaim(id);
  for (let n; (n = rewardClaim('mile'));) t += n;
  return t;
}
