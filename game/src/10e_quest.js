"use strict";
// ================================================================ errands (의뢰) and the daily gift: steady soul stones
// Three errands are open at all times, sized to the best wave reached. One is replaced as soon as it is paid, so there
// is always one about to finish. Progress is added when a run ends (gachaPayout), listed and paid on the summon screen.
const QUEST = [
  { k: 'kill', mul: 1, n: b => Math.max(100, Math.round(b * b * 5 / 50) * 50), t: n => `적 ${n.toLocaleString()}마리 처치`, add: () => kills },
  { k: 'elite', mul: 1, n: b => Math.max(2, Math.round(b * 0.8)), t: n => `엘리트 ${n}마리 처치`, add: () => run.elites || 0 },
  { k: 'boss', mul: 1.2, n: b => Math.max(1, Math.round(b / 4)), t: n => `보스 ${n}마리 처치`, add: () => run.bossKills },
  { k: 'wave', mul: 1, n: b => Math.max(5, Math.round(b * 1.4)), t: n => `웨이브 ${n}개 돌파`, add: () => Math.max(0, wave - 1 - run.skipped) },
  { k: 'combo', mul: 0.8, max: true, n: b => clamp(Math.round(b * 0.8) * 10, 40, 300), t: n => `한 판에서 콤보 ${n} 달성`, add: () => bestCombo },
  { k: 'run', mul: 0.8, n: () => 2, t: n => `출격 ${n}회`, add: () => 1 },
];
const QUEST_BY = Object.fromEntries(QUEST.map(q => [q.k, q]));
const QUEST_PAY = { base: 400, wave: 30 };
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
function questClaimAll() { let t = 0; for (let i = 0; i < 3; i++) t += questClaim(i); return t; }
// one gift per calendar day, given when the altar is opened
const DAY_GEMS = 1000;
const dayKey = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const dayReady = () => gachaSave().day !== dayKey();
function dayGift() { const s = gachaSave(); if (!dayReady()) return 0; s.day = dayKey(); s.gems += DAY_GEMS; persist(); return DAY_GEMS; }
