"use strict";
// ================================================================ standing in (대타, docs/design/team-3-meta.md 4.3)
// Somebody is off today: his body, a weapon out of the armoury and the rule of the weekday, all three given by the date. It is where the
// twenty weapons nobody holds any more get used, and where a hero can be tried before he is bought. Every borrowed weapon is as strong as
// a usagi_x one (DUTY.g), so only its hand counts; shop and mastery are the player's own. It ends at wave 20 (15 on wednesdays): five to ten
// minutes. As often as one likes, the extra pay comes with the first one finished on a day. No streak, and nothing about days missed
// SAVE: best.dutyDay (20261229: the day last paid), best.dutyNow (that day x 1000 + its best wave), totals.duty (days finished)
const DUTY = { g: 'usagi_x', pay: 15000, wave: 600,
  // ten heroes and twenty-one weapons go round, one step a day: 210 days before a pair comes back
  heroes: ['knight', 'witch', 'gravekeeper', 'gambler', 'headsman', 'dancer', 'plague', 'reaper', 'doll', 'berserker'],
  wpns: ['frostHook', 'pocketHammer', 'gravebell', 'dawnUmbrella', 'rustyHoe', 'rubberScythe', 'chainFlail', 'moonPestle', 'twinSickle', 'rasengan', 'leechBlade', 'millionVolt', 'miranHorn', 'emberAxe', 'cqc', 'longScythe', 'wiggleHammer', 'boneClub', 'sandevistan', 'moonCleaver', 'reaper'],
  // why he is not here
  off: { reaper: '병원 예약이 있다고 한다.', gravekeeper: '허리를 삐끗했다.', headsman: '도끼 갈러 갔다.', knight: '기사단 동창회에 갔다. 안 가면 전화가 온다고 한다.', plague: '아프다고 한다. 병명은 말을 안 한다.',
    berserker: '예비군이다.', dancer: '오늘만 행사가 세 건이다.', witch: '집에서 안 나온다.', doll: '수리 맡겼다.', gambler: '연락이 안 된다.' },
  // by weekday, sunday first. end: the wave of the last boss
  day: [
    { name: '당직', txt: '부활은 없고 필살기가 두 배 빨리 찬다.', noRev: true, gauge: 2 },
    { name: '월요일', txt: '처음 세 웨이브에 적이 두 배로 온다.', first: 2 },
    { name: '화장하는 날', txt: '시체 폭발을 들고 나가지만 회복 구슬이 없다.', skill: ['boom', 3], noOrb: true },
    { name: '가정의 날', txt: '15웨이브에서 퇴근한다. 그만큼 적이 질기다.', end: 15, hp: 2.5 },
    { name: '회식', txt: '웨이브마다 한꺼번에 몰려온다.', horde: true },
    { name: '월급날', txt: '황금 구울이 웨이브마다 나온다.', gold: true },
    { name: '특근', txt: '적이 질기고 혼석은 1.5배.', hp: 1.3, stone: 1.5 },
  ] };
// n: days since 1970 by the clock of the device
function dayNo() { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
const dutyOf = n => ({ key: dayKey(), hero: DUTY.heroes[n % 10], wpn: DUTY.wpns[n % 21], rule: DUTY.day[(n + 4) % 7], end: DUTY.day[(n + 4) % 7].end || FINAL_WAVE });
const dutyOpen = () => OPEN_ALL || SAVE.totals.wins > 0, dutyPaid = () => (SAVE.best.dutyDay | 0) >= dayKey();
const dutyBest = () => { const v = SAVE.best.dutyNow || 0; return Math.floor(v / 1000) === dayKey() ? v % 1000 : 0; };
const dutyPay = () => DUTY.pay + DUTY.wave * SAVE.best.wave;
let duty = null;   // the one being run (12_main.js startRun)
const dz = k => duty ? duty.rule[k] : 0;
// ---- into the run: the weapon (10c_gacha.js wpnApply), the rest (03_state.js resetGame, after heroStart)
const dutyG = () => GRADES.find(g => g.id === DUTY.g);
const dutyMul = w => dutyG().pow / GRADES[w.g].pow;
function dutyWpn() { const def = WPN_BY[duty.wpn], J = dutyG(); return { def, ref: 0, own: 1, mul: def.mul * dutyMul(def), sk: J.sk, boss: def.boss, hurt: 1 - J.guard / 100, spd: def.spd, reach: def.reach, kb: def.kb, crit: def.crit || 0, cdm: def.cdm || 0 }; }
function dutyStart() {
  if (!duty) return; run.duty = duty; run.free = true; run.curse = 0;
  if (duty.rule.noRev) P.revives = 0; if (duty.rule.skill) addSkill(...duty.rule.skill);
}
// ---- the pay (10c_gacha.js gachaPayout): what the run earned, x the weekday, and the day's extra for the first one finished
const dutyStone = sum => Math.round(sum * (dz('stone') || 1));
function dutyDone() {
  if (!run.duty) return 0; const B = SAVE.best, k = run.duty.key;
  B.dutyNow = Math.max(B.dutyNow || 0, k * 1000 + Math.min(999, wave)); if (!run.win || (B.dutyDay | 0) >= k) return 0;
  const n = dutyPay(); B.dutyDay = k; SAVE.totals.duty = (SAVE.totals.duty | 0) + 1; return run.dutyPay = n;
}
// ---- the screen, reached from the character screen
const dutyUI = { sel: 1 };
function openDuty() { dutyUI.sel = 1; state = 'duty'; }
function updateDuty() {
  const b = clickedBtn(), go = id => { SFX.ui(); if (id === 'start') startRun(dutyOf(dayNo())); else openChars(); };
  if (navBack()) return go('back'); if (b) return go(b);
  if (navLeft() || navRight()) { dutyUI.sel = 1 - dutyUI.sel; SFX.hover(); }
  if (navOk()) go(dutyUI.sel ? 'start' : 'back');
}
function drawDuty() {
  const d = dutyOf(dayNo()), c = CHAR_BY[d.hero], w = WPN_BY[d.wpn], n = SAVE.totals.duty | 0, best = dutyBest();
  menuBackdrop(0.8); screenHeader('대타', n ? `지금까지 ${n}일` : '남의 자리에서 빌린 무기로');
  // the one who is not here
  const x = 44, y = 114, lw = 380, h = 510, rx = x + lw + 20, rw = W - 44 - rx; pframe(x, y, lw, h); well(x + 28, y + 28, lw - 56, 300);
  const pa = (c.pre || '') + 'idle', fi = (time * 6 | 0) % NF(pa);
  ctx.save(); ctx.beginPath(); ctx.rect(x + 32, y + 32, lw - 64, 292); ctx.clip(); ctx.imageSmoothingEnabled = false; pxEllipse(x + lw / 2, y + 296, 78, 14, 'rgba(0,0,0,0.5)'); drawA(atlasImg, pa, fi, x + lw / 2 + slotDx(pa) * 2, y + 296, 1, { s: 2.5 }); ctx.restore();
  setFont(24, 700); ptext(c.name, x + 28, y + 370, PAL.bone2, { sh: PAL.ink }); if (!SAVE.chars[c.id]) { setFont(12, 700); ptext('아직 없는 캐릭터', x + lw - 28, y + 368, PAL.bone0, { align: 'right' }); }
  setFont(15, 400); plines(wrapLines(DUTY.off[c.id], lw - 56), x + 28, y + 402, PAL.bone, 24, { sh: PAL.ink });
  // today, the weapon, the pay
  pframe(rx, y, rw, h); const L = rx + 32, R = rx + rw - 32, tw = R - L;
  setFont(24, 700); ptext(d.rule.name, L, y + 50, PAL.candle, { sh: PAL.ink }); setFont(15, 400); ptext(d.rule.txt, L, y + 80, PAL.bone, { sh: PAL.ink }); ptext(`웨이브 ${d.end}에서 퇴근`, R, y + 50, PAL.bone0, { align: 'right', sh: PAL.ink });
  divider(rx + rw / 2, y + 106, tw);
  well(L, y + 128, 72, 72); drawIcon(w.ic, '⚔', L + 36, y + 164, 48, w.c && !ANIM_COL[w.c] ? w.c : '#fff');
  setFont(15, 400); ptext('빌린 무기', L + 92, y + 150, PAL.bone0, { sh: PAL.ink }); setFont(24, 700); ptext(w.name, L + 92, y + 184, PAL.bone2, { sh: PAL.ink });
  if (heroFit(c.id, w)) { setFont(12, 700); ptext('잘 맞는 무기', R, y + 182, PAL.moss, { align: 'right', sh: PAL.ink }); }
  setFont(15, 400); let ty = y + 230; const txt = wrapLines(w.desc.replace(/\{(\w+)\}/g, (_, k) => Math.round(w.trait[k] * w.mul * dutyMul(w)).toLocaleString()), tw); plines(txt, L, ty, PAL.bone, 24, { sh: PAL.ink }); ty += txt.length * 24;
  setFont(12, 400); ptext(`어떤 무기든 ${dutyG().name} 등급의 힘으로 맞춰 나온다.`, L, ty + 4, PAL.bone0);
  divider(rx + rw / 2, y + h - 170, tw);
  setFont(15, 400); heroTraits(c.id, heroLv(c.id)).forEach((t, k) => ptext(t, L, y + h - 138 + k * 24, PAL.bone, { sh: PAL.ink }));
  const paid = dutyPaid(); setFont(15, 700); ptext(paid ? '오늘 몫은 받았다.' : `처음 끝내면 혼석 ${dutyPay().toLocaleString()}`, R, y + h - 28, paid ? PAL.bone0 : PAL.teal2, { align: 'right', sh: PAL.ink });
  if (best) { setFont(15, 400); ptext(`오늘 최고 ${best}웨이브`, L, y + h - 28, PAL.bone0, { sh: PAL.ink }); }
  uiButton('back', 44, H - 58, 160, 40, '뒤로', true, null, dutyUI.sel === 0); uiButton('start', W - 244, H - 58, 200, 40, '출격', true, null, dutyUI.sel === 1);
  hintRow([['A/D', '이동'], ['Enter', '선택'], ['Esc', '뒤로']], W / 2, H - 38, 11);
}
