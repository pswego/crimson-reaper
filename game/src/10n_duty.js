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
  off: { reaper: '병원 예약이 있다고 한다.', gravekeeper: '허리를 삐끗했다.', headsman: '도끼 갈러 갔다.', knight: '기사단 동창회에 갔다.', plague: '아프다고 한다. 병명은 말을 안 한다.',
    berserker: '예비군이다.', dancer: '오늘만 행사가 세 건이다.', witch: '집에서 안 나온다.', doll: '수리 맡겼다.', gambler: '연락이 안 된다.' },
  // by weekday, sunday first. end: the wave of the last boss
  day: [
    { name: '당직', txt: '부활할 수 없는 대신 필살기 게이지가 2배로 충전됩니다.', noRev: true, gauge: 2 },
    { name: '월요일', txt: '웨이브 3까지 적 수 2배', first: 2 },
    { name: '화장하는 날', txt: '시체 폭발 기술을 가지고 시작하지만 회복 구슬이 나오지 않습니다.', skill: ['boom', 3], noOrb: true },
    { name: '가정의 날', txt: '웨이브 15에서 끝나지만 적 체력이 2.5배로 증가합니다.', end: 15, hp: 2.5 },
    { name: '회식', txt: '웨이브마다 적이 한꺼번에 몰려옵니다.', horde: true },
    { name: '월급날', txt: '웨이브마다 황금 구울 1마리 등장', gold: true },
    { name: '특근', txt: '적 체력이 30% 증가하고 혼석을 1.5배로 획득합니다.', hp: 1.3, stone: 1.5 },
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
function drawDuty() {   // the one who is not here on the left, the filled-in duty sheet on the right
  const d = dutyOf(dayNo()), c = CHAR_BY[d.hero], w = WPN_BY[d.wpn], n = SAVE.totals.duty | 0, best = dutyBest(), paid = dutyPaid();
  menuBackdrop(0.8); screenHeader('대타', n ? `지금까지 ${n}일` : '캐릭터와 무기가 매일 바뀌는 출격');
  const lx = 220, fy = 520, pa = (c.pre || '') + 'idle', fi = (time * 6 | 0) % NF(pa);
  pxEllipse(lx, fy, 160, 38, 'rgba(66,57,52,0.55)'); pxEllipse(lx, fy, 96, 18, 'rgba(0,0,0,0.5)'); ctx.imageSmoothingEnabled = false; drawA(atlasImg, pa, fi, lx + slotDx(pa) * 2.5, fy, 1, { s: 3.75 });
  setFont(24, 700); ptext(c.name, lx, fy + 74, PAL.bone2, { align: 'center', sh: PAL.ink }); if (!SAVE.chars[c.id]) { setFont(12, 700); ptext('아직 없는 캐릭터', lx, fy + 96, PAL.bone0, { align: 'center', sh: PAL.ink }); }
  const x = 440, y = 108, pw = W - 44 - x, h = 520, L = x + 40, V = L + 118, R = x + pw - 40, tw = R - V;
  paper(x, y, pw, h); setFont(24, 700); ptext('대타 근무표', L, y + 50, INKED.text); setFont(12, 400); ptext(best ? `오늘 최고: 웨이브 ${best}` : '', R - 20, y + 48, INKED.dim, { align: 'right' }); box(L, y + 64, R - L, 4, INKED.text);
  let ty = y + 94; const row = (k, lines, bold) => {
    setFont(12, 700); ptext(k, L, ty, INKED.dim); lines.forEach(([t, b], i) => { setFont(15, b ? 700 : 400); ptext(t, V, ty + i * 24, INKED.text); }); ty += lines.length * 24; box(L, ty - 14, R - L, 2, INKED.line); ty += 14;
  }, fit = t => { setFont(15, 400); return wrapLines(t, tw).map(q => [q]); };
  row('못 나온 이유', fit(DUTY.off[c.id])); row('오늘', [[`${d.rule.name}, 웨이브 ${d.end} 보스를 처치하면 퇴근`, true], ...fit(d.rule.txt)]);
  const wy = ty; row('빌린 무기', [[w.name, true], ...fit(w.desc.replace(/\{(\w+)\}/g, (_, k) => Math.round(w.trait[k] * w.mul * dutyMul(w)).toLocaleString())), ['위력은 어떤 무기를 빌려도 같다.']]);
  well(L, wy + 10, 52, 52); drawIcon(w.ic, '⚔', L + 26, wy + 36, 40, w.c && !ANIM_COL[w.c] ? w.c : '#fff'); if (heroFit(c.id, w)) { setFont(12, 700); ptext('시너지 무기', R, wy, PAL.blood, { align: 'right' }); }
  row('특기', heroTraits(c.id, heroLv(c.id)).flatMap(fit)); row('최초 클리어 보상', [[`혼석 ${dutyPay().toLocaleString()}`, true]]);
  // the boxes to sign: two filled in long ago, the last one when the day is paid
  ['담당', '팀장', '총장'].forEach((t, i) => { const bx = R - 270 + i * 90, by = y + h - 104; box(bx, by, 92, 82, INKED.dim); box(bx + 2, by + 2, 88, 20, '#a08662'); box(bx + 2, by + 24, 88, 56, PAL.bone); setFont(12, 700); ptext(t, bx + 46, by + 17, INKED.text, { align: 'center' }); if (i < 2) stamp(['묘', '흑'][i], bx + 46, by + 52, 15, PAL.blood); else if (paid) stamp('지급', bx + 46, by + 52, 15, PAL.blood); });
  uiButton('back', 44, H - 58, 160, 40, '뒤로', true, null, dutyUI.sel === 0); uiButton('start', W - 244, H - 58, 200, 40, '출격', true, null, dutyUI.sel === 1);
  hintRow([['A/D', '이동'], ['Enter', '선택'], ['Esc', '뒤로']], W / 2, H - 38, 11);
}
