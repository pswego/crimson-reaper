"use strict";
// ================================================================ weapons and summoning (gacha)
// Weapons change the basic attack and the ultimate: damage, swing speed, reach, crit, knockback, and one trait each.
// They come from the summon altar, paid with 혼석 (soul stones) earned at the end of every run.
// References (how the big mobile gachas do it):
//  - rates shown on the screen, a 10-pull with one B-or-better guaranteed, soft pity from pull 50 and a hard
//    guarantee of S-or-better at 70 (Genshin Impact, Honkai: Star Rail)
//  - the colour of the light tells the best result before the cards turn (Genshin's meteor, Blue Archive's envelope)
//  - tap-to-upgrade suspense: the altar's colour climbs a step at a time and may stall before a jump (Brawl Stars star drop)
//  - cards turn one by one, the rare ones stop the line with a full-screen splash (FGO, NIKKE); a skip key for repeats
//  - copies refine the weapon (+1..+5) instead of being wasted, extras past +5 turn back into stones (Genshin refinement)
// The default 사신의 낫 is grade C, so a save without the gacha plays exactly as before (the balance bot uses it).

// pow: how strong a weapon of the grade is against the first scythe (C = 1), measured, crowd and boss alike; every grade is
// about 1.5 times the one below (enemy HP grows x1.28 a wave past 20, so a grade is worth a wave and a half before guard and the
// shop). `mul` and `boss` of each weapon below are set to land on it (README '밸런스 조절').
// guard: percent less damage taken, a few points a grade: hits grow with the waves too
// back: stones for a copy past +5. sk: how far the weapon lifts the skills and the ultimate, so cards still count with a strong weapon
const GRADES = [
  { id: 'd', name: 'D', col: '#8a8f98', back: 5, pow: 0.75, sk: 0.9, guard: 0 },
  { id: 'c', name: 'C', col: '#6fbf5e', back: 8, pow: 1, sk: 1, guard: 0 },
  { id: 'b', name: 'B', col: '#4a8fe0', back: 12, pow: 1.45, sk: 1.35, guard: 4 },
  { id: 'a', name: 'A', col: '#c94fd0', back: 16, pow: 2.1, sk: 1.95, guard: 10 },
  { id: 's', name: 'S', col: '#f2b134', back: 22, pow: 3.2, sk: 3, guard: 16 },
  { id: 'pikachu', name: 'pikachu', col: '#ffe03a', back: 32, pow: 4.8, sk: 4, guard: 20 },
  { id: 'usagi_x', name: 'usagi_x', col: '#ff8fc8', back: 45, pow: 7.2, sk: 7, guard: 23 },
  { id: 'jjangu', name: 'jjangu', col: '#ff4b3a', back: 65, pow: 10.8, sk: 10, guard: 27 },
  { id: 'sumin', name: 'sumin', col: '#4ff0d0', back: 90, pow: 16, sk: 15, guard: 31 },
  { id: 'doraimon', name: 'doraimon', col: '#3cb4ff', back: 130, pow: 24, sk: 22, guard: 36 },
  { id: 'ruphie', name: 'ruphie', col: 'rainbow', back: 190, pow: 36, sk: 35, guard: 40 },
  { id: 'conan', name: 'conan', col: '#7dff5a', back: 280, pow: 54, sk: 53, guard: 44 },
  { id: 'naruto', name: 'naruto', col: 'fire', back: 420, pow: 80, sk: 75, guard: 50 },
  { id: 'kimbujang', name: 'kimbujang', col: '#f4f0ff', back: 650, pow: 120, sk: 107, guard: 55 },
  // new grades go here, above david: david stays the top grade whatever is added (its weapon and the big scene use G_TOP)
  { id: 'david', name: 'david', col: 'neon', back: 1000, pow: 185, sk: 180, guard: 62 },
];
const G_TOP = GRADES.length - 1;
const G_S = 4;                       // index of S: S and up is the 'top' pool the pity counts toward
const PULL_COST = 100, PULL10_COST = 1000, PULL100_COST = 10000, PITY = 60, GIFT_GEMS = 3000, REFINE_MAX = 5, REFINE_PER = 0.04;
// 11 weapons for ten pulls' price, 110 for a hundred's (용구 탄생의 비밀 sells 11 for 1,000 diamonds)
const PACK = { 10: 11, 100: 110 };
// what a weapon adds just by being owned, in % attack for everything the hero does, whatever is in hand (the 'owned effect' of
// 슬레이어 키우기). It grows a level each time the copies ever drawn double (1, 2, 4, 8 … 512), so even a D from pull 5,000 counts.
// The whole shelf moves up by a tenth when a new grade joins it, a fifth or so of what the grade in hand gives
const OWN = [0.2, 0.4, 0.8, 1, 1.5, 2.5, 4, 5, 7, 9, 12, 15, 19, 25, 35], OWN_MAX = 10, OWN_PER = 0.25;
// fusion: FUSE[g] spare copies of grade g → 1 random weapon of grade g+1. Low grades need many, high ones few
// (doraimon 5 → ruphie 1, the user's number), and the row never rises. Above doraimon it stays at 5: with 3 or 4 the spares alone
// carried a player from conan to david. Fusion into a grade starts FUSE_LAG levels after the altar has it, so the altar goes first
// and saved-up spares do not turn into the new grade the moment it opens. About one new best grade in twenty comes from here.
// one number per step, so a grade added above needs one here too
const FUSE = [300, 240, 195, 150, 120, 90, 63, 38, 18, 5, 5, 5, 5, 5], FUSE_LAG = 3;
// ---- summon level, 50 steps. The table is a window that slides up, as in Legend of Mushroom's lamp (theriagames.com,
// lom-magic-lamp: common gear is gone by level 10, mythic opens at 7, the top one at 24) and MapleStory Idle's weapon
// summon: low grades fade to nothing, a high grade is not in the pool at all until its level, then starts thin.
// Rows: percent at the levels of RATE_LV, straight lines between; B and A take what is left over (see ratesAt).
// A column stands where a grade opens. The new grade starts at 0.05 to 0.1%, about one in ten 110-pulls to one in
// twenty, stays low until the next one is about to open and climbs three- or fourfold a column: a run pays for hundreds of pulls,
// so a faster start gives the next weapon before this one was used
const RATE_LV = [1, 4, 7, 9, 11, 15, 20, 27, 32, 37, 42, 47, 50];
const RATE = [
  [62, 48, 40, 33, 24, 12, 0, 0, 0, 0, 0, 0, 0],                         // D
  [30, 35, 36, 35, 32, 27, 20, 11, 6, 0, 0, 0, 0],                       // C
  [8, 15, 20, 25, 32, 38, 41, 38, 32, 26, 20, 15, 12],                   // B
  [0, 1.5, 3.5, 6, 11, 18, 27, 35, 40, 42, 42, 40, 38],                  // A
  [0, 0.1, 0.25, 0.7, 1.8, 4.5, 8, 12, 15, 18, 20.5, 22.5, 24],          // S
  [0, 0, 0.1, 0.18, 0.5, 1.6, 3.2, 5, 6.8, 8.2, 9.3, 10.3, 11],          // pikachu
  [0, 0, 0, 0.08, 0.13, 0.45, 1.4, 2.6, 3.6, 4.5, 5.2, 5.8, 6.2],        // usagi_x
  [0, 0, 0, 0, 0.06, 0.1, 0.45, 1.3, 2, 2.6, 3.1, 3.5, 3.8],             // jjangu
  [0, 0, 0, 0, 0, 0.05, 0.09, 0.5, 1.1, 1.5, 1.8, 2.1, 2.3],             // sumin
  [0, 0, 0, 0, 0, 0, 0.05, 0.09, 0.4, 0.8, 1.1, 1.35, 1.5],              // doraimon
  [0, 0, 0, 0, 0, 0, 0, 0.05, 0.12, 0.42, 0.65, 0.85, 1],                // ruphie
  [0, 0, 0, 0, 0, 0, 0, 0, 0.05, 0.12, 0.36, 0.6, 0.75],                 // conan
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0.05, 0.12, 0.36, 0.5],                    // naruto
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.05, 0.12, 0.35],                      // kimbujang
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.03, 0.2],                             // david
];
// the level each grade opens at. From jjangu up that is two or three levels before its column, at 0.02 to 0.04%: with nothing better in
// the pool a stretch of pulls has no hope in it (a tester counted 64% of all pulls). Below this level nothing at all
const RATE_FROM = { s: 5, pikachu: 7, usagi_x: 9, jjangu: 10, sumin: 13, doraimon: 18, ruphie: 24, conan: 29, naruto: 34, kimbujang: 39, david: 45 };
// pulls from one level to the next (49 steps); LV_PULLS = the running total. The level is what holds the top grades back.
// 2026-12-28: 96,840 to the top was far too long (the owner's word), david took over a hundred thousand pulls. Now 36,080: about 31 runs
// for a player who gets four fifths of the bots' waves, 24 for the bots, and each grade from A up stays in hand for two to four runs
const LV_STEP = [80, 100, 140, 200, 250, 310, 350, 380, 400, 430, 450, 470, 490, 510, 530, 550, 570, 580, 590, 610, 630, 640, 650, 660, 670, 690, 710, 730, 750, 770, 790, 820, 840, 860, 880, 900, 940, 980, 1030, 1080, 1130, 1180, 1230, 1280, 1340, 1400, 1460, 1500, 1550];
const LV_PULLS = [0]; for (const n of LV_STEP) LV_PULLS.push(LV_PULLS.at(-1) + n);
const CODEX = 300;                     // first copy of a weapon: 300 stones a grade step (D 300 … david 4,500)
const lvGift = lv => 200 + 20 * lv;   // stones for reaching a level
// level tables of older saves, by gacha.xpV (1 or none: 39,528 pulls to the top, 2: 96,840), kept to move them over: same level, same
// share of the bar. Changing LV_STEP: put the old row here under the next number and raise LV_VER
const LV_VER = 3, LV_OLD = {
  1: [80, 96, 112, 128, 144, 168, 192, 216, 240, 264, 288, 312, 344, 376, 408, 440, 472, 504, 536, 568, 600, 640, 680, 720, 760, 800, 840, 880, 920, 960, 1000, 1040, 1080, 1120, 1160, 1200, 1240, 1280, 1320, 1360, 1400, 1440, 1480, 1520, 1560, 1600, 1640, 1680, 1720],
  2: [100, 130, 150, 180, 210, 250, 290, 330, 380, 430, 480, 530, 590, 660, 730, 800, 880, 960, 1030, 1120, 1200, 1300, 1410, 1520, 1630, 1740, 1860, 1980, 2100, 2220, 2350, 2480, 2610, 2750, 2890, 3030, 3170, 3320, 3470, 3620, 3780, 3940, 4100, 4260, 4430, 4600, 4770, 4950, 5130],
};
const XP_K = 39528 / 9882;   // and the first 50-level table before those (9,882 pulls to the top)
function xpMove(xp, T) {
  let l = 0; while (l < T.length && xp >= T[l]) xp -= T[l++];
  return l >= T.length ? LV_PULLS.at(-1) + xp : Math.floor(LV_PULLS[l] + LV_STEP[l] * xp / T[l]);
}
const G_NEW = GRADES.findIndex(g => g.id === 'conan');   // from here up a grade takes over the whole screen; below it only its card lights up
const sumLv = n => LV_PULLS.filter(v => n >= v).length;
const rateMemo = {};
function ratesAt(lv) {
  if (rateMemo[lv]) return rateMemo[lv];
  let i = 0; while (i < RATE_LV.length - 2 && lv >= RATE_LV[i + 1]) i++;
  const k = (lv - RATE_LV[i]) / (RATE_LV[i + 1] - RATE_LV[i]);
  const r = RATE.map((row, g) => { if (lv < (RATE_FROM[GRADES[g].id] || 0)) return 0; const v = row[i] + (row[i + 1] - row[i]) * k; return v >= 1 ? Math.round(v * 10) / 10 : Math.round(v * 10000) / 10000; });
  const big = r.indexOf(Math.max(...r)); r[big] += 100 - r.reduce((a, b) => a + b, 0);
  return rateMemo[lv] = r;
}
const openLv = g => { for (let l = 1; l <= LV_PULLS.length; l++) if (ratesAt(l)[g] > 0) return l; return LV_PULLS.length; };
// no leaps: nothing more than JUMP grades above the best weapon owned can come out, whatever the level's table says
const JUMP = 3;
const bestOwned = () => { const o = gachaSave().owned; return Math.max(...WEAPONS.map(w => o[w.id] ? w.g : 0)); };
function liveRates(lv, best = bestOwned()) {
  const key = lv * 100 + best; if (rateMemo[key]) return rateMemo[key];
  const r = ratesAt(lv).map((v, g) => g > best + JUMP ? 0 : v), t = r.reduce((a, b) => a + b, 0);
  return rateMemo[key] = t > 99.9999 ? r : r.map(v => v * 100 / t);
}
// the level in use: the player may turn it down (lvSel), never past the level reached
const myLv = () => sumLv(gachaSave().xp);
const useLv = () => { const s = gachaSave(), l = myLv(); return s.lvSel ? Math.min(s.lvSel, l) : l; };
// the highest grade that comes up (it or better) at least p percent of the time
const gradeAt = (R, p) => { let t = 0; for (let g = G_TOP; g > 0; g--) if ((t += R[g]) >= p) return g; return 0; };
const pityG = R => gradeAt(R, 4), floorG = R => gradeAt(R, 12);
const pct = v => (v >= 10 ? v.toFixed(1) : v >= 1 ? v.toFixed(2) : v.toFixed(v >= 0.1 ? 3 : 4)).replace(/\.?0+$/, '') + '%';
const PILLAR = ['#ff5a5a', '#ffb13a', '#ffe98a', '#6fe07a', '#4fb4ff', '#ff8fc8'];   // the light behind a card of a grade whose colour moves
const G_EPIC = 5;                    // pikachu and up: cut-in, confetti, stars; higher grades stack more on top
const ANIM_COL = {
  rainbow: () => `hsl(${(time * 220) % 360},95%,62%)`,
  // yellow to cyan and back, slow enough not to strobe
  neon: () => { const k = 0.5 + 0.5 * Math.sin(time * 5), m = (a, b) => Math.round(a + (b - a) * k).toString(16).padStart(2, '0'); return '#' + m(252, 0) + m(238, 240) + m(10, 255); },
  fire: () => `hsl(${22 + 22 * Math.sin(time * 11)},100%,56%)`,
};
const gradeCol = g => ANIM_COL[GRADES[g].col] ? ANIM_COL[GRADES[g].col]() : GRADES[g].col;

// spd: swing speed ×, reach: hit length ×, crit: chance +, cdm: crit damage +, kb: knockback ×
// c: the weapon's colour (slash, rings, sparks). trait k: its entry in TRAITS (10d_weaponfx.js); g sorts the damage too
const WEAPONS = [
  { id: 'rustyHoe', name: '녹슨 괭이', g: 0, fit: 'fin heavy', mul: 0.612, boss: 1.09, ic: 'dmg', c: '#b98a5a', spd: 0.92, reach: 0.9, kb: 1, trait: { k: 'dirt', r: 95, dmg: 8, slow: 0.8 }, desc: '3타로 흙을 퍼 올려 가까이 있는 적에게 {dmg}의 피해를 줍니다. 흙을 뒤집어쓴 적은 0.8초 동안 느려집니다.' },
  { id: 'boneClub', name: '정강이뼈 몽둥이', g: 0, fit: 'heavy fin', mul: 0.87, boss: 0.46, ic: 'kb', c: '#e8dcc0', spd: 1.05, reach: 0.82, kb: 1.5, trait: { k: 'shard', dmg: 9 }, desc: '맞은 적이 1.5배 멀리 날아갑니다. 3타를 치면 뼛조각 3개가 튀어 적을 2마리까지 뚫고 {dmg}의 피해를 줍니다.' },
  { id: 'reaper', name: '사신의 낫', g: 1, fit: 'far', mul: 1, boss: 1, ic: 'scythe', spd: 1, reach: 1, kb: 1, trait: { k: 'soul', n: 25 }, desc: '처음부터 들고 있던 낫입니다. 적을 25마리 처치할 때마다 체력을 1 회복합니다.' },
  { id: 'twinSickle', name: '쌍낫', g: 1, fit: 'fast crit', mul: 0.952, boss: 0.767, ic: 'clone', c: '#9fe07a', spd: 1.2, reach: 0.85, kb: 0.8, crit: 0.05, trait: { k: 'twin', mul: 0.2 }, desc: '양손에 하나씩 듭니다. 1.2배 빠르고, 공격할 때마다 왼손 낫이 20% 위력으로 한 번 더 벱니다.' },
  { id: 'longScythe', name: '장대 낫', g: 1, fit: 'far heavy', mul: 0.77, boss: 1.55, ic: 'area', c: '#a8d0c0', spd: 0.85, reach: 1.35, kb: 1.1, trait: { k: 'tip', min: 130, dmg: 5 }, desc: '길고 느립니다. 낫 끝에 맞은 적은 {dmg}의 피해를 더 입습니다.' },
  { id: 'frostHook', name: '서리 갈고리', g: 2, fit: 'fin', mul: 0.981, boss: 1.05, ic: 'comboT', c: '#7fd0ff', spd: 1, reach: 1.05, kb: 0.9, trait: { k: 'frost', t: 0.7, dmg: 22 }, desc: '3타를 치면 가까운 적 5마리의 발밑에서 얼음이 솟아 {dmg}의 피해를 주고 0.7초 동안 붙잡아 둡니다.' },
  { id: 'leechBlade', name: '거머리 칼', g: 2, fit: 'fast fin', mul: 1.03, boss: 0.941, ic: 'steal', c: '#e0314f', spd: 1.1, reach: 0.95, kb: 1, trait: { k: 'leech', p: 0.06, v: 1, dmg: 26 }, desc: '때릴 때 6% 확률로 체력을 1 회복합니다. 3타는 가까운 적 4마리를 끌어당기면서 {dmg}의 피해를 줍니다.' },
  { id: 'emberAxe', name: '불씨 도끼', g: 3, fit: 'heavy fin', mul: 0.794, boss: 1.51, ic: 'heat', c: '#ff8a2a', spd: 1, reach: 1.05, kb: 1.3, trait: { k: 'burn', dps: 6, t: 3, dmg: 18 }, desc: '맞은 적은 3초 동안 불이 붙어 1초마다 {dps}의 피해를 입습니다. 3타를 치면 앞으로 불기둥 4개가 솟아 {dmg}의 피해를 줍니다.' },
  { id: 'chainFlail', name: '사슬 도리깨', g: 3, fit: 'fin far', mul: 1.13, boss: 1.2, ic: 'ring', c: '#a9b8ff', spd: 1.1, reach: 1.2, kb: 1, trait: { k: 'chain', n: 6, dmg: 28 }, desc: '3타에 맞은 적에게서 전류가 옆으로 튀어 6마리까지 {dmg}의 피해를 줍니다.' },
  { id: 'moonCleaver', name: '월식 대낫', g: 4, fit: 'fin crit far', mul: 1.38, boss: 0.712, ic: 'wave', c: '#f2c044', spd: 1.15, reach: 1.15, kb: 1.1, cdm: 0.3, trait: { k: 'wave', n: 5, dmg: 22, pierce: 8 }, desc: '3타를 치면 초승달 5개가 날아가 적을 8마리까지 꿰뚫고 {dmg}의 피해를 줍니다. 들고 있으면 치명타 피해가 30% 늘어납니다.' },
  { id: 'gravebell', name: '조종 망치', g: 4, fit: 'heavy fin', mul: 1.41, boss: 1.09, ic: 'boom', c: '#d9a63a', spd: 1.1, reach: 1, kb: 1.6, trait: { k: 'bell', r: 170, dmg: 32, echo: 13 }, desc: '3타를 치면 커다란 종이 떨어져 {dmg}의 피해를 줍니다. 종소리도 두 번 더 퍼져 {echo}의 피해를 줍니다.' },
  { id: 'millionVolt', name: '백만 볼트 낫', g: 5, fit: 'fast crit', mul: 1.82, boss: 1.02, ic: 'bolt', c: '#ffe03a', spd: 1.15, reach: 1.05, kb: 0.9, crit: 0.1, trait: { k: 'volt', n: 4, dmg: 18, finN: 10 }, desc: '때릴 때마다 벼락이 옆의 적 4마리에게 옮겨붙어 {dmg}의 피해를 줍니다. 3타를 치면 10마리까지 옮겨붙습니다.' },
  { id: 'moonPestle', name: '우나야하', g: 6, fit: 'heavy fin', mul: 2.55, boss: 1.19, ic: 'u_curse', c: '#ff9fd0', spd: 1.15, reach: 1, kb: 1.4, trait: { k: 'quake', r: 240, dmg: 45, slow: 0.8 }, desc: '3타를 치면 떡메가 두 번 떨어집니다. 처음에는 {dmg}의 피해를 주고 0.8초 동안 느리게 만들고, 두 번째에는 더 넓게 절반의 피해를 줍니다.' },
  { id: 'wiggleHammer', name: '씰룩씰룩 엉덩이 망치', g: 7, fit: 'heavy fin', mul: 3.23, boss: 1.98, ic: 'hunter', c: '#ff5a3a', spd: 1.05, reach: 1.15, kb: 1.2, trait: { k: 'vortex', r: 420, dmg: 35, slow: 1.5 }, desc: '3타를 치면 망치가 씰룩거리면서 멀리 있는 적까지 끌어모은 다음 내려찍어 {dmg}의 피해를 줍니다. 맞은 적은 1.5초 동안 느려집니다.' },
  { id: 'dawnUmbrella', name: '현우', g: 8, fit: 'fast far', mul: 4.2, boss: 0.688, ic: 'letter', c: '#4ff0d0', spd: 1.2, reach: 1.2, kb: 1, crit: 0.08, trait: { k: 'mail', n: 2, finN: 9, r: 75, dmg: 14, push: 210 }, desc: '공격할 때마다 편지를 2통씩, 3타에는 9통을 날립니다. 편지는 적을 끝까지 쫓아가 터지면서 {dmg}의 피해를 줍니다. 3타는 주변 적을 밀쳐내고, 싸우는 도중에 끌 수도 있습니다.' },
  { id: 'pocketHammer', name: '공기포', g: 9, fit: 'far crit', mul: 5.67, boss: 0.772, ic: 'u_overcrit', c: '#6fd0ff', spd: 1.1, reach: 1.35, kb: 1.3, cdm: 0.5, trait: { k: 'cannon', n: 3, dmg: 70, r: 230 }, desc: '3타를 치면 압축 공기를 3발 쏴서 한 줄로 선 적을 전부 뚫고 {dmg}의 피해를 줍니다. 쏘는 순간 옆에 있던 적도 밀려납니다. 치명타 피해가 50% 늘어납니다.' },
  { id: 'rubberScythe', name: '고무고무', g: 10, fit: 'fast far', mul: 7.84, boss: 0.845, ic: 'dash', c: 'rainbow', spd: 1.3, reach: 1.9, kb: 1.5, crit: 0.12, cdm: 0.6, trait: { k: 'gatling', echo: 2, r: 320, dmg: 110 }, desc: '팔이 늘어나 1.9배 먼 곳까지 닿고, 공격할 때마다 주먹이 두 번 더 때립니다. 3타를 치면 커다란 주먹이 떨어져 {dmg}의 피해를 줍니다.' },
  { id: 'miranHorn', name: '미란이의 뿔', g: 11, fit: 'crit heavy fin', mul: 10, boss: 0.696, ic: 'u_crit', c: '#7dff5a', spd: 1.25, reach: 1.8, kb: 1.4, crit: 0.15, cdm: 0.6, trait: { k: 'horn', len: 640, w: 74, dmg: 100, side: 50, slow: 1.2 }, desc: '3타를 치면 거대한 뿔이 앞으로 솟아 한 줄에 선 적에게 치명타로 {dmg}의 피해를 주고 1.2초 동안 느리게 만듭니다. 양옆으로 솟는 작은 뿔은 {side}의 피해를 줍니다.' },
  { id: 'rasengan', name: '나선환', g: 12, fit: 'fin fast', mul: 12.9, boss: 1.2, ic: 'xp', c: '#4fb4ff', spd: 1.3, reach: 1.6, kb: 1.2, crit: 0.15, cdm: 0.8, trait: { k: 'spiral', r: 120, tick: 14, dmg: 130, palm: 30, slow: 1 }, desc: '1타와 2타에는 회오리가 붙어 {palm}의 피해를 더 줍니다. 3타로 던진 구슬은 닿는 동안 {tick}씩 갈아 대다가 터지면서 {dmg}의 피해를 줍니다.' },
  { id: 'cqc', name: 'CQC', g: 13, fit: 'fast crit', mul: 19, boss: 0.635, ic: 'rage', c: '#c4d0ff', spd: 1.6, reach: 1.45, kb: 0.8, crit: 0.2, cdm: 0.9, trait: { k: 'cqc', stun: 0.3, dmg: 65, r: 260, slam: 95 }, desc: '맞은 적은 0.3초 동안 기절합니다. 공격할 때마다 가장 가까운 적을 메쳐 {dmg}의 피해를 주고, 3타를 치면 주변 전체에 {slam}의 피해를 줍니다.' },
  { id: 'sandevistan', name: '싼데비슷한', g: G_TOP, fit: 'crit fast fin', mul: 31.7, boss: 0.3, ic: 'u_aspd', c: 'neon', spd: 1.7, reach: 1.8, kb: 1.4, crit: 0.25, cdm: 1.2, trait: { k: 'sande', echo: 2, n: 14, over: 24, dmg: 200, again: 140, slow: 2 }, desc: '잔상이 두 번 더 벱니다. 3타를 치면 적 14마리 사이를 질주하며 {dmg}의 피해를 주고, 벨 때마다 가진 기술이 차례로 터집니다. 기술이 맞을수록 과부하가 차고, 다 차면 다음 질주는 24마리까지 이어집니다.' },
];
// a weapon's own picture (weapons_1.png, weapons_2.png) once the atlas has it; until then the icon it borrows above
for (const w of WEAPONS) if (ATLAS['ic_w_' + w.id]) w.ic = 'w_' + w.id;
// trait numbers in a description ({dmg}) are filled with what the weapon deals now, refinement included
const wMul = w => w.mul * (1 + REFINE_PER * refineOf(w.id)) * (1 + ownAll() / 100);
const ownLv = id => { const n = (SAVE.gacha && SAVE.gacha.got && SAVE.gacha.got[id]) || 0; return n ? Math.min(OWN_MAX, 1 + Math.floor(Math.log2(n))) : 0; };
const ownOf = w => { const l = ownLv(w.id); return l ? OWN[w.g] * (1 + OWN_PER * (l - 1)) : 0; };   // %
const ownAll = () => WEAPONS.reduce((a, w) => a + ownOf(w), 0);
// one big number for the summon screens: grade, refinement and everything owned
const power = (w = WPN_BY[gachaSave().eq]) => Math.round(1000 * GRADES[w.g].pow * (1 + REFINE_PER * refineOf(w.id)) * (1 + ownAll() / 100));
let powerSeen = 0;
const bestWpn = () => WEAPONS.filter(w => gachaSave().owned[w.id]).sort((a, b) => b.g - a.g || refineOf(b.id) - refineOf(a.id))[0];
const wDesc = w => w.desc.replace(/\{(\w+)\}/g, (_, k) => Math.round(w.trait[k] * wMul(w)).toLocaleString());
const WPN_BY = Object.fromEntries(WEAPONS.map(w => [w.id, w]));
// a weapon ability grows with the hero's level in the run (user, 2026-12-28): its damage was the same at level 40 as at 1, so
// it fell from 24-57% of all damage in the first waves to 8-13% by wave 20, while cards and skills piled up around it
const TRAIT_LV = 0.05;
const traitUp = () => 1 + TRAIT_LV * (P.lv - 1);
// abilities that deal damage: every one but the first scythe's, which only heals
const traitHurts = w => w.trait.k !== 'soul';
// current run's weapon numbers, read by 04_combat.js (damage, crit, reach, knockback) and 09_player.js (swing speed)
let WPN = { def: WPN_BY.reaper, ref: 0, mul: 1, spd: 1, reach: 1, kb: 1, crit: 0, cdm: 0, sk: 1, boss: 1, hurt: 1, own: 1 };
let simWpn = false;   // the campaign simulator with summoning (08_debug.js simGacha) plays with what it drew

function gachaSave() {
  const s = SAVE.gacha || (SAVE.gacha = {});
  s.gems = s.gems || 0; s.owned = s.owned || {}; if (!s.owned.reaper) s.owned.reaper = 1;
  if (!WPN_BY[s.eq]) s.eq = 'reaper';
  s.pity = s.pity || 0; s.pulls = s.pulls || 0; s.medal = s.medal || 0;
  if (s.xp == null) { s.xp = Math.ceil(s.pulls * XP_K); s.xpV = 0; }
  if (s.xpV !== LV_VER) { s.xp = xpMove(s.xp, LV_OLD[s.xpV || 1] || LV_STEP); s.xpV = LV_VER; }   // pulls counted toward the summon level
  if (!s.got) s.got = { ...s.owned };   // copies ever drawn: refinement counts these, so fusing spares never weakens a weapon
  for (const k in s.owned) s.got[k] = Math.max(s.got[k] || 0, s.owned[k]);
  return s;
}
const refineOf = id => Math.min(REFINE_MAX, Math.max(0, ((SAVE.gacha && SAVE.gacha.got && SAVE.gacha.got[id]) || 1) - 1));
// called by newPlayer (03_state.js); the simulator and the bot always use the default weapon
function wpnApply() {
  const lent = duty ? dutyWpn() : null;   // 10n_duty.js
  const s = (!SIM || simWpn) && SAVE && SAVE.gacha ? gachaSave() : null;
  const def = lent ? lent.def : WPN_BY[s ? s.eq : 'reaper'] || WPN_BY.reaper, ref = s ? refineOf(def.id) : 0;
  wOrbs = []; wHorns = []; wRun = null; wCuts = []; wTrail = []; wTint = 0; wRing = null; wOver = 0; wSum = null; if (typeof wpnFxReset === 'function') wpnFxReset();
  WPN = lent || { def, ref, own: s ? 1 + ownAll() / 100 : 1, mul: def.mul * (1 + REFINE_PER * ref), sk: GRADES[def.g].sk, boss: def.boss, hurt: 1 - GRADES[def.g].guard / 100, spd: def.spd, reach: def.reach, kb: def.kb, crit: def.crit || 0, cdm: def.cdm || 0 };
  if (!SIM && typeof wpnSheet === 'function') wpnSheet(def);
}
let wRun = null, wCuts = [], wTrail = [], wTint = 0, wGhostN = 0, wRing = null, wOver = 0, wSum = null;   // david's run (and 10g_sande.js)
let wOrbs = [], wHorns = [];         // naruto's spirals and conan's horns on the field
// ---- where stones come from. Reference for the pace: idle summon games keep a ten-pull at hand almost all the time and hold
// the player back with the summon level, not with the purse (MapleStory Idle, Legend of Mushroom). So: every run pays
// several ten-pulls, and the level table above decides how good they can be.
// in the run (04_combat.js killEnemy): elites and bosses drop stones on the spot
// kinds are kept apart (run.st) for the settlement rows
let stoneNum = null;
function stoneAdd(k, n, x, y, small) {
  if (SIM && !simWpn || !(n > 0)) return;
  const st = run.st || (run.st = {}); st[k] = (st[k] || 0) + n;
  if (SIM) return;
  // one number that adds up: a wide blow used to leave five of them on top of each other and on the hero (visual test 2026-12-29)
  const q = stoneNum && nums.includes(stoneNum) ? stoneNum : (nums.push(stoneNum = { sum: 0, x, y, size: 15, vy: 0, col: PAL.teal2 }), stoneNum);
  q.sum += n; q.txt = `혼석 +${q.sum.toLocaleString()}`; q.life = q.max = small ? 0.8 : 1.2; if (!small) q.size = 24;
  if (Math.hypot(q.x - x, q.y - y) > 260 || Math.hypot(x - P.x, y - P.y + 60) < 90) { q.x = P.x; q.y = P.y - 165; }   // over the head, never on it
  if (!small) play('gem', { rate: 0.8 });
}
function stoneKill(e) {
  if (e.boss) stoneAdd('drop', Math.round((STONE.boss[wave] || STONE.bossX) * AR.stB), e.x, hitY(e) - 50);
  else if (e.elite || e.type === 'brute') stoneAdd('drop', Math.round((wave > FINAL_WAVE ? STONE.eliteX : STONE.elite) * (e.elite ? AR.stE + (knack('elite') ? KN.stone - 1 : 0) : 1)), e.x, hitY(e) - 50);
  else if (Math.random() < STONE.bitP) stoneAdd('drop', wave > FINAL_WAVE ? STONE.bitX : STONE.bit, e.x, hitY(e) - 30, true);
}
const stoneWave = w => STONE.clear * (1 + Math.floor(w / 10));
const stoneChest = n => n * (STONE.chest[wave] || STONE.chestX);
// every 50 combo, each step once a run: 50 stones for 50, 100 for 100, up to 500
function stoneCombo() {
  if (combo % 50 || combo > 500 || combo <= (run.comboSt || 0)) return;
  run.comboSt = combo; stoneAdd('combo', combo, P.x, P.y - 170);
}
const STONE = { base: 600, wave: 90, exp: 1.2, elite: 50, eliteX: 100, boss: { 5: 500, 10: 700, 15: 700, 20: 1500 }, bossX: 1200, bitP: 0.08, bit: 20, bitX: 40, clear: 100, chest: { 5: 150, 10: 200, 15: 250, 20: 500 }, chestX: 500, win: 2000, rec: 200, curse: 0.25 };
// at the end (09_player.js buildTally, before the records are updated): waves, new-record waves, a win; curse adds 20% a step
function gachaPayout() {
  if (SIM && !simWpn) return;
  const s = gachaSave(), w = Math.max(0, wave - (run.free ? run.skipped : 0));
  const base = Math.round(((w ? STONE.base : 0) + STONE.wave * w ** STONE.exp + (run.win ? STONE.win : 0)) * (1 + STONE.curse * run.curse) / 10) * 10;
  const rec = run.free ? 0 : STONE.rec * Math.max(0, wave - SAVE.best.wave);
  const st = run.st || {}, sum = dutyStone(Object.values(st).reduce((a, b) => a + b, 0)), extra = dutyDone();
  run.gemRows = [['정산', base], ['웨이브', st.wave], ['처치', st.drop], ['황금 구울', st.gold], ['콤보', st.combo], ['상자', st.chest], ['전임자와 상여', st.elder], ['돌발 임무', st.job], ['지난 판 무덤', st.bone], ['대타', extra], ['신기록', rec]].filter(r => r[1] > 0);
  run.gems = dutyStone(base) + sum + rec + extra; s.gems += run.gems; run.medals = medalRun(w); s.medal += run.medals;
  if (!run.free || run.duty) questRun();
}

// ---------------------------------------------------------------- weapon traits in combat
// traits and their looks: 10d_weaponfx.js. David's run stays here
// david: echoes on every swing. The 3rd one starts a run: the field goes dark, enemies crawl, and the hero sprints from
// one enemy to the next with neon afterimages behind. The cuts are only marked on the way and all go off at the end
function wpnSande(t, h, fin) {
  const [anim, fi] = atkFrame(P, P.def.frames[P.fi]);
  for (let k = 0; k < t.echo; k++) cloneQ.push({ t: 0.05 + k * 0.05, h: { ...h, src: 'wpn' }, o: { x: P.x + P.ax * 30 * (k + 1), y: P.y + P.ay * 22 * (k + 1), ax: P.ax, ay: P.ay }, mul: 0.6, anim, fi, face: P.face });
  const over = wOver >= OVER.need;
  if ((fin || over) && !wRun && sandeNext(P, new Set())) sandeStart(t, h, over);
}
const SANDE_SEG = 0.06;   // seconds per dash
function sandeNext(o, seen) {
  let best = null, bd = 460 * areaMul();
  for (const e of enemies) {
    if (e.dead || e.spawnT > 0.2 || seen.has(e)) continue;
    const d = Math.hypot(e.x - o.x, (e.y - o.y) * 1.4);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
// player state 'sande' (09_player.js updatePlayer). No damage taken; only the ultimate breaks it off. The dash key used to as well,
// and whoever dashed out of habit lost ten of the fourteen cuts: now it lengthens the run (10g_sande.js sandeMore)
function sandeMove(p, dt) {
  const r = wRun; if (!r) return toIdle(p);
  p.inv = Math.max(p.inv, 0.45);
  while (dt > 0) {
    if (r.end > 0) { r.end -= dt; if (r.end <= 0) { sandeBurst(); comboRecover(p); toIdle(p); } return; }
    if (!r.seg) {
      let e = r.i < r.n ? sandeNext(p, r.seen) : null;
      if (!e && r.i < r.min && r.last && !r.last.dead) e = r.last;
      if (!e) { r.end = 0.16; r.pose = true; return; }
      const again = r.seen.has(e); r.seen.add(e); r.last = e; r.i++;
      let dx = e.x - p.x, dy = e.y - p.y; const l = Math.hypot(dx, dy);
      if (l < 12) { dx = p.face; dy = 0; } else { dx /= l; dy /= l; }
      if (again) { const a = Math.atan2(dy, dx) + rand(-0.5, 0.5); dx = Math.cos(a); dy = Math.sin(a); }
      const over = 60 + e.r;
      r.seg = { x0: p.x, y0: p.y, x1: clamp(e.x + dx * over, 40, ARENA.w - 40), y1: clamp(e.y + dy * over * 0.7, 60, ARENA.h - 20), t: 0, e, again, cut: false, g: 0 };
      if (Math.abs(dx) > 0.1) p.face = Math.sign(dx);
      play('dash', { rate: 1 + r.i * 0.06 });
    }
    const s = r.seg, step = Math.min(dt, SANDE_SEG - s.t, 0.012);
    s.t += step; dt -= step; s.g -= step;
    const k = Math.min(1, s.t / SANDE_SEG);
    p.x = s.x0 + (s.x1 - s.x0) * k; p.y = s.y0 + (s.y1 - s.y0) * k;
    r.slash = k > 0.45;
    if (s.g <= 0) {
      s.g = 0.02; const [anim, fi] = playerFrame();
      ghosts.push({ anim, fi, x: p.x, y: p.y, face: p.face, life: 0.55, max: 0.55 });
    }
    if (!s.cut && k > 0.5) {
      s.cut = true; const e = s.e, a = Math.atan2(s.y1 - s.y0, s.x1 - s.x0);
      wCuts.push({ e, x: e.x, y: hitY(e), a: a + rand(-0.35, 0.35), t: 0, hot: -1, dmg: s.again ? r.t.again : r.t.dmg, side: p.face });
      if (!e.boss) e.stun = Math.max(e.stun || 0, 0.25);
      burstSparks(e.x, hitY(e), p.face, 5, NEON[r.i % 3]);
      sandeCast(r, s);
    }
    if (k >= 0.999) { wTrail.push({ x0: s.x0, y0: s.y0, x1: s.x1, y1: s.y1, t: 0 }); r.seg = null; }
  }
}
// sword down: every marked cut opens, one after another within a fraction of a second
function sandeBurst() {
  if (!wRun) return;
  let n = 0; for (const c of wCuts) if (c.hot < 0 && !c.done) c.wait = 0.02 * n++;
  wRun = null;
  if (!n) return;
  if (wSum) wSum.open = 0.02 * n + 0.2;
  addShake(10 + Math.min(8, n)); freeze = Math.max(freeze, 0.05); SFX.special(); if (n > 5) SFX.slam();
  wRing = { x: P.x, y: P.y, t: 0 };
  parts.push({ t: 'glow', x: P.x, y: P.y - 40, r: 240, life: 0.2, max: 0.2, c: '0,240,255', a: 0.45 });
}
function sandeTick(dt) {
  if (wRun && P.state !== 'sande') {
    if (wRun.wait > 0 && P.state !== 'dead') {        // the 3rd blow lands first, then he goes
      wRun.wait -= dt;
      if (wRun.wait <= 0) {
        P.state = 'sande'; P.fi = 0; P.ft = 0; P.lungeT = 0; P.kx = P.ky = 0;
        for (const e of enemies) if (!e.dead && !e.boss) e.slowT = Math.max(e.slowT || 0, wRun.t.slow);
        SFX.special(); freeze = Math.max(freeze, 0.04);
      }
    } else sandeBurst();                              // broken off: what is marked still goes off
  }
  wTint = clamp(wTint + (wRun && P.state === 'sande' ? dt * 9 : -dt * 4), 0, 1);
  if (wRing && (wRing.t += dt) > 0.32) wRing = null;
  for (const q of wTrail) q.t += dt;
  wTrail = wTrail.filter(q => q.t < 0.3);
  for (const c of wCuts) {
    c.t += dt;
    if (!c.e.dead) { c.x = c.e.x; c.y = hitY(c.e); }
    if (c.hot >= 0) { c.hot += dt; continue; }
    if (c.wait == null || (c.wait -= dt) > 0) continue;
    c.hot = 0; c.done = true;
    if (c.e.dead) continue;
    spawnFx('fx_slashX', c.x, c.y, c.side, 0.2, 0.85, { rt: true });
    damageEnemy(c.e, wh(c.dmg, 320), { x: c.e.x - c.side * 40, y: c.e.y, ax: c.side, ay: 0 });
  }
  wCuts = wCuts.filter(c => c.hot < 0.24);
}
// a straight pixel streak in world units: w wide in the middle, pointed as tip says
function neonLine(x0, y0, x1, y1, w, col, tip) {   // tip: true = both ends, 'head' = only the start
  const u = ATLAS_PX, n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / u));
  ctx.fillStyle = col;
  let rx = 0, ry = 0, rh = -1, rn = 0;      // neighbours on the same rows go out as one rect
  const dx = Math.sign(x1 - x0) || 1;
  for (let i = 0; i <= n; i++) {
    const k = i / n, h = Math.max(u, Math.round(w * (tip === 'head' ? k : tip ? 1 - Math.abs(k * 2 - 1) : 1) / u) * u);
    const X = Math.round((x0 + (x1 - x0) * k) / u), Y = Math.round((y0 + (y1 - y0) * k - h / 2) / u);
    if (Y === ry && h === rh && (X - rx) * dx <= rn) { rn = Math.max(rn, (X - rx) * dx + 1); continue; }
    if (rh > 0) ctx.fillRect((dx > 0 ? rx : rx - rn + 1) * u, ry * u, rn * u, rh);
    rx = X; ry = Y; rh = h; rn = 1;
  }
  ctx.fillRect((dx > 0 ? rx : rx - rn + 1) * u, ry * u, rn * u, rh);
}
// under the fighters: the field sinks into a dark teal while he runs (11_render.js)
function wpnUnder(x0, y0, x1, y1) {
  if (wTint <= 0) return;
  ctx.fillStyle = `rgba(0,26,34,${(Math.ceil(wTint * 4) / 4 * 0.72 * optVal('fx')).toFixed(2)})`; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
}
function drawSande() {
  const segs = wTrail.slice(); if (wRun && wRun.seg) segs.push({ x0: wRun.seg.x0, y0: wRun.seg.y0, x1: P.x, y1: P.y, t: 0 });
  for (const q of segs) {
    // speed streaks: a sharp tail that catches up with him, thick at the head; short loose ones beside the main cut of light
    const age = q.t / 0.3; if (age >= 1) continue;
    const dx = q.x1 - q.x0, dy = q.y1 - q.y0, at = f => [q.x0 + dx * f, q.y0 + dy * f], sd = (q.x0 * 7 + q.y0 * 3) | 0;
    for (let i = 0; i < 9; i++) {
      const r = ((sd + i * 37) % 23) / 23, a = Math.max(age, r * 0.55), b = Math.min(1, a + 0.3 + r * 0.4), y = -84 + i * 10 + r * 6;
      if (a < b) { const [xa, ya] = at(a), [xb, yb] = at(b); neonLine(xa, ya + y, xb, yb + y, 4, NEON[(i + (sd & 1)) % 3], 'head'); }
    }
    const [xa, ya] = at(age); neonLine(xa, ya - 42, q.x1, q.y1 - 42, 20 * (1 - age), NEON[1], 'head'); neonLine(xa, ya - 42, q.x1, q.y1 - 42, 9 * (1 - age), '#ffffff', 'head');
  }
  if (wRing) {          // the stop: two broken neon rings race outwards
    const u = ATLAS_PX, k = wRing.t / 0.32, r = 60 + 340 * Math.sqrt(k);
    [[r, NEON[1]], [r * 0.82, NEON[2]]].forEach(([R, c], i) => {
      ctx.fillStyle = c; const n = Math.ceil(R * 6.28 / u), h = Math.max(1, Math.round(5 * (1 - k))) * u;
      for (let q = 0; q < n; q++) { if (((q / 14 | 0) * 7 + i * 3) % 5 < 1 + k * 3) continue; const a = q / n * 6.283; ctx.fillRect(Math.round((wRing.x + Math.cos(a) * R) / u) * u, Math.round((wRing.y + Math.sin(a) * R * 0.5) / u) * u, u, h); }
    });
  }
  for (const c of wCuts) {
    const L = c.hot < 0 ? 46 : 150 + c.hot * 600, w = c.hot < 0 ? 3 : 26 * (1 - c.hot / 0.24), dx = Math.cos(c.a) * L, dy = Math.sin(c.a) * L;
    if (c.hot >= 0) neonLine(c.x - dx, c.y - dy, c.x + dx, c.y + dy, w + 10, NEON[(c.a * 7 | 0) % 2 ? 1 : 2], true);
    neonLine(c.x - dx * 0.92, c.y - dy * 0.92, c.x + dx * 0.92, c.y + dy * 0.92, w, '#ffffff', true);
  }
}
// afterimages of the hero in this weapon's three colours, the drawing still showing through (11_render.js drawGhost)
function drawNeonGhost(g) {
  if (!g.c) g.c = NEON[wGhostN++ % 3];
  let { anim, fi } = g, s = 1; const ch = CHAR_BY[P.char] || CHARS[0];
  if (ch.map) { [anim, fi] = ch.map(anim, fi); s = ch.scale; }
  const f = ATLAS[anim] && ATLAS[anim][fi]; if (!f || !ready) return;
  const u = ATLAS_PX;
  ctx.save(); ctx.globalAlpha = Math.ceil(g.life / g.max * 4) / 4 * 0.95 * optVal('fx'); ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(g.x / u) * u, Math.round(g.y / u) * u); ctx.scale(g.face < 0 ? -1 : 1, 1);
  ctx.drawImage(tinted(anim, fi, g.c, 0.6), -f[4] * s, -f[5] * s, f[2] * s, f[3] * s); ctx.restore();
}
function wpnTick(dt) {
  sandeTick(dt); overTick(dt); wpnFxTick(dt);
  for (const h of wHorns) h.t += dt;
  wHorns = wHorns.filter(h => h.t < 0.32);
  const t = wOrbs.length ? wTrait() : null, A = areaMul();
  for (const o of wOrbs) {
    o.x += o.vx * dt; o.y += o.vy * dt; o.t -= dt; o.tick -= dt;
    if ((o.tr = (o.tr || 0) - dt) <= 0) { o.tr = 0.07; fxRing(o.x, o.y, 105 * A, wCol(), { w: 4 }); burstSparks(o.x, o.y - 40, -Math.sign(o.vx) || 1, 2, '#bfe6ff'); }
    if (o.t <= 0) {
      const { x, y } = o; wHitR(x, y, 210 * A, t.dmg, 560, 0, 420); fxStar(x, y - 40, 220, wCol(), { d: 0.22 }); fxAdd({ k: 'swirl', x, y: y - 40, s: Math.round(7 * A), d: 0.3 }); groundHit(x, y, 210 * A); addShake(14); SFX.slam();
      for (let i = 0; i < 3; i++) fxRing(x, y, (160 + i * 70) * A, i & 1 ? '#ffffff' : wCol(), { delay: i * 0.05, w: 8 });
      continue;
    }
    if (o.tick > 0) continue;
    o.tick = 0.12;
    for (const e of enemies) if (!e.dead && Math.hypot(e.x - o.x, (e.y - o.y) * 1.4) < t.r + e.r) {
      damageEnemy(e, { ...wh(t.tick, 0), dot: true }, { x: o.x, y: o.y, ax: 0, ay: 0 }); wSlow(e, t.slow);
      if (!e.boss) { e.kx = (o.x - e.x) * 3 + o.vx; e.ky = (o.y - e.y) * 3 + o.vy; }
    }
  }
  wOrbs = wOrbs.filter(o => o.t > 0);
}
// drawn with the shots (07_skills.js drawShots)
function wpnDraw() {
  const A = areaMul();
  drawSande();
  drawWFx();
  for (const h of wHorns) {
    const k = Math.min(1, h.t / 0.08), fade = h.t > 0.2 ? 1 - (h.t - 0.2) / 0.12 : 1, L = h.len * k;
    if (drawHorn(h, h.x + h.ax * 30, h.y - 40 + h.ay * 22, h.ax * (h.len - 30), h.ay * (h.len - 30) * 0.72, 44 * A + 10, k, fade, 26)) continue;   // 10d_weaponfx.js
    for (const rim of [true, false]) for (let d = 30; d < L; d += 8) {   // the dark rim first, whole, then the horn over it
      const w = px2(44 * A * (1 - d / h.len) * fade) + 2, x = px2(h.x + h.ax * d), y = px2(h.y - 40 + h.ay * d * 0.72 - Math.sin(d / h.len * Math.PI) * 26);
      if (rim) { ctx.fillStyle = PAL.ink; ctx.fillRect(x - 8, y - w / 2 - 4, 18, w + 8); continue; }
      ctx.fillStyle = d % 48 < 8 ? '#5a4a3a' : '#e8dcc0'; ctx.fillRect(x - 4, y - w / 2, 10, w);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 4, y - w / 2, 10, Math.max(2, px2(w / 5)));
    }
  }
  for (const o of wOrbs) {
    const y = o.y - 40, r = (52 + 6 * Math.sin(time * 30)) * A;
    pxEllipse(o.x, y, r + 8, r + 8, '#1c5fd0'); pxEllipse(o.x, y, r, r, '#58b8ff'); pxEllipse(o.x, y, r * 0.45, r * 0.45, '#ffffff');
    drawPix('swirl', o.x, y, -time * 16, Math.round(2 * A));
  }
}
// per frame while fighting (07_skills.js updateSkills): burns tick, the umbrella's rain falls
function wpnUpdate(dt) {
  wpnTick(dt);
  for (const e of enemies) {
    if (e.dead || !(e.wBurn > 0)) continue;
    e.wBurn -= dt; e.wBurnTick = (e.wBurnTick || 0) - dt;
    if (e.wBurnTick <= 0) {
      e.wBurnTick = 0.5;
      damageEnemy(e, { dmg: e.wBurnD * 0.5, kb: 0, radius: 1, stop: 0, gauge: 0.1, skill: true, src: 'wpn', dot: true }, { x: e.x, y: e.y - 1, ax: 0, ay: 0 });
      parts.push({ t: 'spark', x: e.x + rand(-10, 10), y: hitY(e), vx: rand(-30, 30), vy: -rand(80, 160), life: 0.3, max: 0.3, c: '#ff8a3a', w: 2 });
    }
  }
}
function hexRgb(c) {
  if (c[0] === '#') { const n = parseInt(c.slice(1), 16); return `${n >> 16 & 255},${n >> 8 & 255},${n & 255}`; }
  const m = c.match(/hsl\(([\d.]+)/); if (!m) return '255,255,255';
  const h = +m[1] / 60, x = 1 - Math.abs(h % 2 - 1), [r, g, b] = h < 1 ? [1, x, 0] : h < 2 ? [x, 1, 0] : h < 3 ? [0, 1, x] : h < 4 ? [0, x, 1] : h < 5 ? [x, 0, 1] : [1, 0, x];
  return `${r * 255 | 0},${g * 255 | 0},${b * 255 | 0}`;
}

// ---------------------------------------------------------------- the draw
// ---- the climb: from B up, RISE[g] pulls without a better weapon than the best one owned give exactly the next grade g.
// Only pulls at a level that has grade g open count, and any new best grade (altar or fusion) starts the count again.
// Shown as a bar on the altar, so there is always a known end to a dry spell. It catches the unlucky third or less of each grade
const RISE = [0, 0, 0, 200, 550, 850, 1150, 1600, 2100, 2600, 3000, 3300, 3500, 3800, 4200];
function riseOf(R = liveRates(useLv())) {   // { g: the next grade, left: pulls to go, n } or null at the top or while it is shut
  const s = gachaSave(), b = bestOwned(), g = b + 1;
  if (s.riseG !== b) { s.riseG = b; s.rise = 0; }
  return g > G_TOP || !RISE[g] || !(R[g] > 0) ? null : { g, n: RISE[g], left: Math.max(1, RISE[g] - s.rise) };
}
function rollGrade(R) {
  let r = Math.random() * 100;
  for (let i = 0; i < R.length; i++) { r -= R[i]; if (r < 0) return i; }
  return R.indexOf(Math.max(...R));
}
function gainWeapon(g) {
  const s = gachaSave(), pool = WEAPONS.filter(w => w.g === g), w = pool[(Math.random() * pool.length) | 0];
  const had = s.got[w.id] || 0; s.got[w.id] = had + 1; s.owned[w.id] = (s.owned[w.id] || 0) + 1;
  const back = had > REFINE_MAX ? GRADES[g].back : 0;
  if (back) s.gems += back;
  const codex = had ? 0 : CODEX * (g + 1); s.gems += codex;
  return { w, g, isNew: !had, ref: Math.min(REFINE_MAX, had), back, codex };
}
function doPulls(n) {
  const s = gachaSave(), out = [];
  for (let i = 0; i < n; i++) {
    const R = liveRates(useLv()), P1 = pityG(R), F = floorG(R);
    let g = rollGrade(R); const g0 = g;
    // the guarantees give exactly their grade, never a lucky ticket to the top
    if (g < P1 && s.pity + 1 >= PITY) g = P1;
    else if (g < F && n === PACK[10] && i === n - 1 && !out.some(o => o.g >= F)) g = F;
    const up = riseOf(R);
    if (up) { if (g < up.g && up.left <= 1) g = up.g; else s.rise++; }
    s.pity = g >= P1 ? 0 : s.pity + 1; s.pulls++; s.xp++;
    out.push({ ...gainWeapon(g), sure: g !== g0, p: R[g] });   // p: the chance it was drawn at, a level-up in the same deal changes the table
  }
  persist();
  return out;
}

// spare copies of a grade: every copy past the first of each weapon (fusion never takes the last one)
const spareOf = g => WEAPONS.filter(w => w.g === g).reduce((n, w) => n + Math.max(0, (gachaSave().owned[w.id] || 0) - 1), 0);
// a grade the summon level has not opened yet cannot be fused either, and the altar has it FUSE_LAG levels before fusion does
const fuseLv = g => Math.min(LV_PULLS.length, openLv(g + 1) + FUSE_LAG);
const fuseOpen = g => myLv() >= fuseLv(g);
const fuseCount = g => g < FUSE.length && fuseOpen(g) ? Math.floor(spareOf(g) / FUSE[g]) : 0;
function doFuse(g, times) {
  const s = gachaSave(), out = [];
  for (let k = 0; k < times && fuseCount(g) > 0; k++) {
    // take from the weapon with the most spare copies, the equipped one last
    for (let need = FUSE[g]; need > 0; need--) {
      const pool = WEAPONS.filter(w => w.g === g && (s.owned[w.id] || 0) > 1).sort((a, b) => (a.id === s.eq) - (b.id === s.eq) || s.owned[b.id] - s.owned[a.id]);
      s.owned[pool[0].id]--;
    }
    out.push(gainWeapon(g + 1));
  }
  s.fused = (s.fused || 0) + out.length;
  persist();
  return out;
}
// every grade from the bottom up, so a big stack of D can climb several steps in one go
function fuseAll() {
  const out = [];
  for (let g = 0; g < FUSE.length; g++) out.push(...doFuse(g, 999));
  return out;
}

// ---------------------------------------------------------------- summon screen (state 'gacha')
// phases: 'menu' → 'charge' (the altar climbs through colours) → 'cards' (turn one by one, splash on S and up) → 'sum'
let gUI = null;
function openGacha() {
  const s = gachaSave();
  gUI = { ph: 'menu', t: 0, sel: 1, res: [], msg: '', msgT: 0, gift: !s.gift, fx: [] }; powerSeen = power();
  if (!s.gift) { s.gift = 1; s.gems += GIFT_GEMS; persist(); gUI.msg = `첫 소환 선물: 혼석 +${GIFT_GEMS.toLocaleString()}`; gUI.msgT = 3; }
  else { const d = dayGift(); if (d) { gUI.msg = `출석 ${s.dayN}일째: 혼석 +${d.toLocaleString()}, 메달 +${MEDAL_DAY}`; gUI.msgT = 3; SFX.lvl(); } }
  state = 'gacha';
}
// the summon level in use: down to 1, up to the level reached (0 in the save = always the newest)
function lvPick(d) {
  const s = gachaSave(), top = myLv(), l = clamp(useLv() + d, 1, top);
  if (l === useLv()) { SFX.deny(); return; }
  s.lvSel = l === top ? 0 : l; persist(); SFX.ui();
}
function rewardTake(id) {
  const n = id == null ? rewardClaimAll() : rewardClaim(id);
  if (!n) { SFX.deny(); if (id === 'swap') gMsg(`혈정 ${SWAP.blood}개부터 교환`); return; }
  SFX.lvl(); gMsg(`보상: 혼석 +${n.toLocaleString()}`); gBurst(24, PAL.teal2, 200, 300, 380);
}
function gMsg(m) { gUI.msg = m; gUI.msgT = 2.2; }
// auto: keeps dealing hundreds (tens when the purse is short) until the purse is empty, a new best grade from A up, or a stop
function startAuto() {
  gUI.auto = { on: true, n: 0, cnt: GRADES.map(() => 0), best: bestOwned() };
  startPull(gachaSave().gems >= PULL100_COST ? 100 : 10);
  if (gUI.ph === 'menu') gUI.auto = null;
}
function autoNext() {
  const a = gUI.auto, s = gachaSave(), b = bestOwned();
  if (b > a.best && b >= 3) a.hit = b;   // the summary says why it stopped
  a.on = a.on && s.gems >= PULL10_COST && !(b > a.best && b >= 3);
  if (a.on) startPull(s.gems >= PULL100_COST ? 100 : 10);
}
function startPull(n) {   // 10, 100 or 'free'
  const s = gachaSave(), cost = n === 100 ? PULL100_COST : n === 10 ? PULL10_COST : 0;
  if (n === 'free' && freeLeft()) { SFX.deny(); gMsg(`무료 소환은 ${mmss(freeLeft())} 뒤`); return; }
  if (s.gems < cost) { SFX.deny(); gMsg(`혼석 ${(cost - s.gems).toLocaleString()}개 부족`); return; }
  if (!(gUI.auto && gUI.auto.on)) gUI.auto = null;
  s.gems -= cost;
  const cards = PACK[n] || freeN(); if (n === 'free') { s.freeAt = Date.now(); s.freeN = (s.freeN || 0) + 1; }
  const l0 = myLv(), res = doPulls(cards), l1 = myLv();
  const codex = res.reduce((a, r) => a + (r.codex || 0), 0);
  startReveal(res, null);
  gUI.codex = codex;
  if (l1 > l0) {
    let gift = 0; for (let l = l0 + 1; l <= l1; l++) gift += lvGift(l);
    s.gems += gift; persist(); gUI.lvUp = l1; gUI.lvGift = gift;
    gUI.lvNew = GRADES.filter((g, i) => ratesAt(l0)[i] === 0 && ratesAt(l1)[i] > 0).map(g => g.name);
  }
}
// the summary's buttons sleep this long, and as long as the taps go on: 'one more hundred' comes up right where the finger was hurrying the cards
const SUM_HOLD = 0.45;
// the altar's climb and the card reveal, for pulls and for fusion results (back: the screen to return to)
function startReveal(res, back) {
  if (!gUI) gUI = { ph: 'menu', t: 0, sel: 1, msg: '', msgT: 0, fx: [] };
  if (state !== 'gacha') state = 'gacha';
  // more than ten cards (100 pulls, a big fusion) are dealt as a wall of small ones, rapid fire; the wall holds 110
  const rapid = res.length > 11 || !!(gUI.auto && !back), more = Math.max(0, res.length - 110);
  if (more) res = res.slice().sort((a, b) => b.g - a.g).slice(0, 110);
  if (back) gUI.auto = null;
  const pw = [powerSeen || power(), power()]; powerSeen = pw[1];
  const best = Math.max(...res.map(r => r.g));
  // the altar's climb: starts blue (B), one step per colour up to the best grade; S and up take bigger steps and stall
  const steps = []; for (let g = Math.min(2, best); g <= best; g++) steps.push(g);
  gUI = { ...gUI, back, pw, more, rapid, wait: gUI.auto ? 0.1 : 0.35, fast: !!gUI.auto, lvUp: 0, ot: [], ph: rapid ? 'rapid' : 'charge', t: 0, res, best, steps, step: 0, stepT: 0, stall: best >= G_S && Math.random() < 0.6, open: -1, flip: 0, splash: null, hold: SUM_HOLD, tallied: false, pwT: null, fx: [], rings: [] };
  SFX.charge();
}
function gBurst(n, col, x = W / 2, y = H / 2 - 20, sp = 700) {
  for (let i = 0; i < n; i++) { const a = rand(0, Math.PI * 2), v = rand(sp * 0.3, sp); gUI.fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.5, 1.2), max: 1.2, c: col, w: rand(2, 5) }); }
}
// the backdrop hides the camera shake and the world flash, so the altar keeps its own
function gShake(a) { gUI.shake = Math.max(gUI.shake || 0, a * optVal('shake')); }
function gWhite(a) { gUI.white = Math.max(gUI.white || 0, a * optVal('flash')); }
function gRing(col, x = W / 2, y = H / 2 - 20, max = 700) { (gUI.rings || (gUI.rings = [])).push({ t: 0, col, x, y, max }); }
function gConfetti(n, col) {
  for (let i = 0; i < n; i++) gUI.fx.push({ x: rand(0, W), y: rand(-200, -10), vx: rand(-60, 60), vy: rand(80, 260), life: rand(1.6, 2.8), max: 2.8, c: col || `hsl(${rand(0, 360) | 0},95%,62%)`, w: rand(5, 11), conf: true });
}
function gStepUp() {
  const u = gUI, g = u.steps[u.step], col = gradeCol(g);
  u.stepT = 0; u.up = 0;
  const big = g >= G_S;
  play(big ? 'cardEpic' : g >= 3 ? 'cardRare' : 'card', { rate: 0.85 + u.step * 0.07 });
  if (big) { SFX.roar(); gWhite(0.25 + Math.min(g - G_S, 8) * 0.05); }
  if (g >= G_EPIC) SFX.bolt();
  gShake(6 + g * 2.2); gRing(col, W / 2, H / 2 + 30, 500 + g * 60);
  gBurst(30 + g * 12, col, W / 2, H / 2 - 20, 500 + g * 80);
}
function gSplash(r) {
  gUI.splash = { g: r.g, r, t: 0, boom: false, next: 0, stars: 0, beat: 0 };
  if (gUI.auto && gUI.auto.on && !r.isNew) return gImpact(gUI.splash);   // auto: a repeat goes straight to the blow
  if (r.g === G_TOP) { gUI.fx = []; gUI.rings = []; SFX.die(); return; }   // david: the lights go out first (gDavidPre)
  if (r.g >= G_EPIC) SFX.charge(); else gImpact(gUI.splash);
}
// the moment the card lands (after the cut-in for pikachu and up)
function gImpact(sp) {
  const g = sp.g, col = gradeCol(g);
  sp.boom = true; SFX.boss(); play('cardEpic'); if (g >= G_EPIC) SFX.slam(); if (g >= 8) SFX.massKill();
  gWhite(0.4 + Math.min(g - G_S, 8) * 0.06); gShake(16 + (g - G_S) * 3);
  gRing(col, W / 2, H / 2 + 10, 900); gRing('#ffffff', W / 2, H / 2 + 10, 600);
  gBurst(120 + (g - G_S) * 40, col, W / 2, H / 2, 1400);
  if (g >= G_EPIC) gConfetti(60 + g * 10, g >= 9 ? null : col);
  if (g === G_TOP) {
    SFX.special(); SFX.roar(); play('clear'); gWhite(1); gShake(60); gConfetti(260, null);
    for (const [c, m] of [['#fcee0a', 1100], ['#00f0ff', 800], ['#ff2a6d', 500]]) { gRing(c, W / 2, H / 2, m); gBurst(160, c, W / 2, H / 2, 1900); }
  }
}
// david before the impact: heartbeats in the dark, then time crawls while afterimages of a runner cross the screen
const DAVID_PRE = 3;
function gDavidPre(sp) {
  const at = [0.15, 0.55, 0.95, 1.25, 1.5, 1.7, 1.88, 2.04, 2.18, 2.3, 2.42, 2.54, 2.66, 2.78, 2.9];
  while (sp.beat < at.length && sp.t >= at[sp.beat]) { play(sp.beat < 3 ? 'slam' : 'gem', { rate: sp.beat < 3 ? 0.6 : 0.7 + sp.beat * 0.09 }); if (sp.beat === 3) SFX.dash(); gShake(4 + sp.beat * 1.6); sp.beat++; }
}
function gUpdateFx(dt) {
  const u = gUI;
  u.shake = Math.max(0, (u.shake || 0) - dt * 60); u.white = Math.max(0, (u.white || 0) - dt * 2.2); u.up = (u.up || 0) + dt;
  for (const f of u.fx) {
    f.x += f.vx * dt; f.y += f.vy * dt; f.life -= dt;
    if (f.conf) f.x += Math.sin(f.life * 9 + f.w) * 70 * dt;
    else { f.vy += 600 * dt; f.vx *= Math.exp(-1.5 * dt); }
  }
  u.fx = u.fx.filter(f => f.life > 0);
  if (u.rings) { for (const r of u.rings) r.t += dt; u.rings = u.rings.filter(r => r.t < 0.6); }
}
function gUpdateSplash(dt, tap) {
  const u = gUI, sp = u.splash, g = sp.g;
  sp.t += dt;
  if (!sp.boom && g === G_TOP) { gDavidPre(sp); if (sp.t > DAVID_PRE || ((tap || hit('Escape')) && sp.t > 1)) { sp.t = 0; gImpact(sp); } return; }
  if (!sp.boom) { if (sp.t > 0.55 || (tap && sp.t > 0.2)) { sp.t = 0; gImpact(sp); } return; }
  // stars tick in one by one
  const want = Math.min(g - 3, Math.floor((sp.t - 0.25) / 0.09));   // S has one star, david one for every grade above A
  if (want > sp.stars) { sp.stars = want; play('gem', { rate: 0.9 + want * 0.08 }); gShake(3); }
  if (g >= G_EPIC && Math.random() < dt * 14) gConfetti(2, g >= 9 ? null : gradeCol(g));
  // fireworks from jjangu+, more often the higher the grade
  if (g >= 7 && (sp.next -= dt) <= 0) {
    sp.next = Math.max(0.16, 0.7 - (g - 7) * 0.07);
    const x = rand(120, W - 120), y = rand(80, H * 0.6), c = g >= 9 ? `hsl(${rand(0, 360) | 0},95%,62%)` : gradeCol(g);
    gBurst(40, c, x, y, 450); gRing(c, x, y, 140); play('slam', { rate: 1.3 }); if (g >= 11) gShake(8);
  }
  // the auto run goes on by itself past a weapon already owned; a new one waits for the tap
  const own = u.auto && u.auto.on && !sp.r.isNew, end = own ? 0.6 : g === G_TOP ? 1.6 : 0.7;
  if ((own || tap || hit('Escape')) && sp.t > end) { u.splash = null; u.flip = 0; }
}
const MENU_BTN = ['free', 'p10', 'p100', 'auto', 'armory', 'arcade'];
function updateGacha(dt) {
  const u = gUI, s = gachaSave(), b = clickedBtn();
  u.t += dt; u.ct = (u.ct || 0) + dt; u.msgT -= dt;
  gUpdateFx(dt);
  const tap = okHit('Enter', 'NumpadEnter', 'Space', 'Mouse0');
  if (u.ph === 'menu') {
    if (navBack() || b === 'back') { SFX.ui(); state = 'title'; return; }
    const go = [() => startPull('free'), () => startPull(10), () => startPull(100), startAuto, () => { SFX.ui(); openArmory('gacha'); }, () => { SFX.ui(); openArcade(); }], bi = MENU_BTN.indexOf(b);
    if (bi >= 0) return go[bi]();
    if (b === 'lvDn') return lvPick(-1);
    if (b === 'lvUp') return lvPick(1);
    if (b && b.startsWith('quest')) return rewardTake(b.slice(5));
    if (b === 'rwAll') return rewardTake();
    if (navUp()) lvPick(1);
    if (navDown()) lvPick(-1);
    if (hit('KeyE')) rewardTake();
    if (navLeft()) { u.sel = (u.sel + 5) % 6; SFX.hover(); }
    if (navRight()) { u.sel = (u.sel + 1) % 6; SFX.hover(); }
    if (navOk() && u.t > 0.4) go[u.sel]();
    return;
  }
  if (u.ph === 'charge') {
    u.stepT += dt;
    if (hit('Escape')) { u.step = u.steps.length - 1; u.stepT = 9; }
    // colours tick up faster and faster; before the last one (S and up) the altar holds its breath; a tap skips a step
    const last = u.step === u.steps.length - 1, stallHere = u.stall && u.step === u.steps.length - 2;
    const hold = (last ? 1.1 : Math.max(0.2, 0.6 - u.step * 0.04)) + (stallHere ? 1.1 : 0);
    if (stallHere && u.stepT > 0.3) { gShake(3 + u.stepT * 5); if (Math.random() < dt * 8) play('gem', { rate: 0.8 + u.stepT }); }
    if (u.stepT > hold || tap) {
      if (!last) { u.step++; gStepUp(); }
      else { u.ph = 'cards'; u.t = 0; u.open = -1; u.flip = 0; SFX.massKill(); gShake(14); gWhite(0.7); gRing(gradeCol(u.best), W / 2, H / 2, 900); gBurst(120, gradeCol(u.best), W / 2, H / 2 - 20, 1200); }
    }
    return;
  }
  if (u.ph === 'cards') {
    if (u.splash) return gUpdateSplash(dt, tap);
    const skip = hit('Escape');
    u.flip += dt;
    while (u.open < u.res.length - 1 && (u.flip > (u.res.length === 1 ? 0.2 : 0.16) || skip || tap)) {
      u.flip = 0; u.open++;
      const r = u.res[u.open];
      (u.ot = u.ot || [])[u.open] = u.ct;
      play(r.g >= G_S ? 'cardEpic' : r.g >= 2 ? 'cardRare' : 'card', { rate: 0.95 + Math.min(r.g, 6) * 0.04 });
      if (r.g >= G_NEW) return gSplash(r);   // never skipped past
      if (r.g >= G_S && !skip) {              // S to ruphie: the card itself goes off, and the next one waits a beat
        const n = u.res.length, c = n > 10 ? 6 : Math.min(5, n), k = r.g - G_S, col = gradeCol(r.g);
        const x = n === 1 ? W / 2 : W / 2 - (c * 172 - 22) / 2 + (u.open % c) * 172 + 75, y = n === 1 ? 330 : 245 + ((u.open / c) | 0) * 212;
        gRing(col, x, y, 180 + k * 40); gBurst(40 + k * 18, col, x, y, 520 + k * 60); gShake(5 + k * 2); if (k > 1) SFX.slam();
        u.flip = -0.15 - k * 0.06;
      }
      if (!skip) break;
    }
    if (u.open >= u.res.length - 1 && u.flip > 0.5) { u.ph = 'sum'; u.t = 0; }
    return;
  }
  if (u.auto && u.auto.on && (b === 'stop' || hit('Escape'))) { u.auto.on = false; SFX.ui(); }
  if (u.ph === 'rapid') return gUpdateRapid(dt, tap);
  if (u.ph === 'sum') {
    if (u.auto && !u.tallied) { u.tallied = true; u.auto.n += u.res.length; for (const r of u.res) u.auto.cnt[r.g]++; }
    if (u.auto && u.auto.on) { if (u.t > 0.45) autoNext(); return; }
    const top = Math.max(...u.res.map(r => r.g));
    if (top >= G_NEW && Math.random() < dt * (4 + top)) gConfetti(1, top >= 9 ? null : gradeCol(top));
    if (tap) u.hold = Math.max(u.hold, u.hold > 0 ? SUM_HOLD : 0);
    if ((u.hold -= dt) > 0) return;
    if (!u.back && b === 'again10') return startPull(10);
    if (!u.back && b === 'auto') return startAuto();
    if (b === 'eqBest') { const w = bestWpn(), p0 = power(); gachaSave().eq = w.id; persist(); SFX.lvl(); u.pw = [p0, power()]; u.pwT = u.ct; powerSeen = power(); gRing(gradeCol(w.g), W / 2, 110, 500); return; }
    if (!u.back && b === 'again100') return startPull(100);
    if (b === 'ok' || navBack() || (navOk() && u.t > 0.4)) {
      SFX.ui(); u.ph = 'menu'; u.t = 0;
      if (u.back === 'armory') { u.back = null; state = 'armory'; }
    }
  }
}
// 100 cards at 25 to 40 a second, the tick climbing in pitch; S and up make it catch its breath (longer the higher),
// conan and up stop everything for their full-screen moment. A tap doubles the pace, Esc turns the rest at once
function gUpdateRapid(dt, tap) {
  const u = gUI, n = u.res.length;
  if (u.splash) return gUpdateSplash(dt, tap);
  if (tap) u.fast = true;
  const skip = hit('Escape');
  u.wait -= dt * (u.fast ? 2.2 : 1);
  const rare = pityG(liveRates(useLv()));   // by level 50 half the wall is S and up, and only what comes 4% of the time still stops it
  while (u.open < n - 1 && (u.wait <= 0 || skip)) {
    const r = u.res[++u.open], i = u.open, [x, y] = gCell(i, n);
    u.ot[i] = u.ct;
    if (skip) { if (r.g >= G_NEW) return gSplash(r); continue; }
    // slow start, full speed in the middle, a drag over the last five
    u.wait += i < 12 ? 0.08 - i * 0.0045 : i > n - 7 ? 0.05 + (i - n + 7) * 0.025 : 0.025;
    play('gem', { rate: 0.75 + i / n * 0.9 });
    if (r.g === 3) play('card', { rate: 1.2 });
    if (r.g >= G_S) {
      const c = gradeCol(r.g), k = r.g - G_S;
      if (r.g >= G_NEW) { u.wait = 0.4; return gSplash(r); }
      if (r.g < rare && !r.isNew) { play('cardRare', { rate: 1 + k * 0.03 }); gRing(c, x + RC_W / 2, y + RC_H / 2, 90); gBurst(8, c, x + RC_W / 2, y + RC_H / 2, 360); continue; }
      u.wait = 0.16 + k * 0.05; play(k ? 'cardEpic' : 'cardRare', { rate: 1 + k * 0.03 }); if (k > 1) SFX.slam();
      gShake(5 + k * 3); gRing(c, x + RC_W / 2, y + RC_H / 2, 120 + k * 60); gBurst(18 + k * 14, c, x + RC_W / 2, y + RC_H / 2, 420 + k * 60); if (k > 1) gWhite(0.08 * k);
    }
  }
  if (u.open < n - 1) return;
  if (skip) u.wait = 0; else if (!u.ended) { u.ended = true; u.wait = 0.5; }
  if (u.wait > 0) return;
  u.ended = false; u.ph = 'sum'; u.t = 0; if (TOUCH.on) mx = my = -99;   // the last tap is no pointer: it opened a card's description
}
const RC_W = 54, RC_H = 84, RC_G = 2;
const gCell = (i, n) => { const c = Math.min(22, n); return [W / 2 - (c * (RC_W + RC_G) - RC_G) / 2 + (i % c) * (RC_W + RC_G), 134 + ((i / c) | 0) * (RC_H + RC_G)]; };
// the wall: tiny cards, a white pop as each lands, grade colour as frame and wash
function drawRapid(u) {
  const n = u.res.length;
  for (let i = 0; i < n; i++) {
    const [x, y] = gCell(i, n);
    if (i > u.open) { ctx.globalAlpha = 0.3; const bk = cardBack(x, y, RC_W, RC_H); ctx.globalAlpha = 1; if (bk) continue; ctx.fillStyle = PAL.stone; ctx.fillRect(x, y, RC_W, RC_H); ctx.fillStyle = PAL.ink2; ctx.fillRect(x + 2, y + 2, RC_W - 4, RC_H - 4); continue; }
    const r = u.res[i], col = gradeCol(r.g), age = u.ct - (u.ot[i] || 0), hop = age < 0.12 ? px2((1 - age / 0.12) * 10) : 0;
    ctx.fillStyle = col; ctx.fillRect(x, y - hop, RC_W, RC_H); ctx.fillStyle = PAL.ink2; ctx.fillRect(x + 2, y - hop + 2, RC_W - 4, RC_H - 4);
    if (r.g >= 2) { ctx.save(); ctx.globalAlpha = r.g >= G_S ? 0.38 : 0.16; ctx.fillStyle = col; ctx.fillRect(x + 2, y - hop + 2, RC_W - 4, RC_H - 4); ctx.restore(); }
    drawIcon(r.w.ic, '⚔', x + RC_W / 2, y - hop + 48, 32, col);
    setFont(10, 400); ptext(GRADES[r.g].name, x + RC_W / 2, y - hop + 16, col, { align: 'center', sh: PAL.ink });
    if (r.isNew) { setFont(10, 400); ptext('NEW', x + RC_W / 2, y - hop + RC_H - 6, PAL.candle, { align: 'center', sh: PAL.ink }); }
    if (r.g >= G_S) { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.strokeRect(x - 1, y - hop - 1, RC_W + 2, RC_H + 2); }
    if (age < 0.09) { ctx.fillStyle = `rgba(255,255,255,${0.8 * (1 - age / 0.09)})`; ctx.fillRect(x, y - hop, RC_W, RC_H); }
  }
  // running tally, best grade first
  const cnt = GRADES.map((_, g) => u.res.reduce((c, r, i) => c + (i <= u.open && r.g === g), u.auto && !u.tallied ? u.auto.cnt[g] : 0));
  if (u.auto && u.tallied) u.auto.cnt.forEach((c, g) => cnt[g] = c);
  let x = 48; setFont(12, 700);
  for (let g = G_TOP; g >= 0; g--) if (cnt[g]) x += ptext(`${GRADES[g].name} ${cnt[g]}`, x, 118, gradeCol(g), { sh: PAL.ink }) + 16;
}
// the drawn back (build.py pix_sheet), straight from the atlas: drawA would not narrow it while the card turns
function cardBack(x, y, w, h) {
  const fr = ATLAS.px_cardBack; if (!fr || !ready) return false;
  const f = fr.reduce((a, b) => Math.abs(b[2] - w) < Math.abs(a[2] - w) ? b : a);
  ctx.drawImage(atlasImg[pageOf(f)], f[0], f[1], Math.round(f[2] / texOf(f)), Math.round(f[3] / texOf(f)), x, y, w, h); return true;
}
// a weapon card: frame in the grade colour, icon, name; face-down shows the card back
function wCard(r, x, y, w, h, up, k = 1) {
  const col = gradeCol(r.g);
  if (!up) {
    if (cardBack(px2(x), px2(y), w, h)) return;
    pframe(x, y, w, h, { edge: PAL.iron, hi: PAL.iron2, fill: PAL.stone });
    setFont(24, 700); ptext('?', x + w / 2, y + h / 2 + 8, PAL.iron2, { align: 'center' });
    return;
  }
  const tw = w / 2, th = h / 2, nh = 20, at = [15, Math.round(th - 19 - nh), Math.round(th - nh - 3)];
  plate('card', x, y, w, h, { rank: r.g >= G_NEW ? 4 : r.g >= G_S ? 3 : r.g > 2 ? 2 : r.g > 0 ? 1 : 0, at, seed: 1 }); x = px2(x); y = px2(y);
  // the grade's own colour, let into the frame and washed over the wall behind the weapon
  for (const [a, b, q, e] of [[4, 4, w - 8, 2], [4, h - 6, w - 8, 2], [4, 4, 2, h - 8], [w - 6, 4, 2, h - 8]]) box(x + a, y + b, q, e, col);
  ctx.save(); ctx.globalAlpha = r.g >= G_S ? 0.3 + 0.08 * Math.sin(time * 6) : 0.14; box(x + 10, y + 32, w - 20, at[1] * 2 - 4, col); ctx.restore();
  setFont(12, 700); ptext(GRADES[r.g].name, x + w / 2, y + 24, col, { align: 'center', sh: PAL.ink });
  drawIcon(r.w.ic === 'chest' ? 'scythe' : r.w.ic, '⚔', x + w / 2, y + 30 + at[1], (w >= 130 ? 96 : Math.min(64, w - 20) * k), col);   // a big card shows the icon three pixels to the texel
  const nf = w >= 130 ? 15 : 10; setFont(nf, 400);
  const nm = r.w.name, sp = nm.lastIndexOf(' '), one = fitLine([nm], w - 24, nf), by = y + h - 12;   // a long name takes two lines
  if (one !== nm && sp > 0) { setFont(12, 400); ptext(nm.slice(0, sp), x + w / 2, by - 16, INKED.text, { align: 'center' }); ptext(nm.slice(sp + 1), x + w / 2, by - 1, INKED.text, { align: 'center' }); }
  else ptext(one, x + w / 2, by - 8, INKED.text, { align: 'center' });
  setFont(12, 700); const ty = y + h - 56, tag2 = r.isNew ? 'NEW' : r.back ? `${w > 90 ? '혼석 ' : ''}+${r.back}` : r.ref ? `+${r.ref}` : ''; if (tag2) ptext(tag2, x + w - 14, ty, r.isNew ? PAL.blood2 : PAL.candle, { align: 'right', out: PAL.ink });
}
function gemReadout(x, y) {
  const s = gachaSave();
  setFont(24, 700); const w = ptext(s.gems.toLocaleString(), x, y, PAL.bone2, { align: 'right', sh: PAL.ink });
  // the soul stone: a small teal diamond in 2px texels
  const cx = px2(x - w - 18), cy = px2(y - 9);
  ctx.fillStyle = PAL.ink; for (let i = -4; i <= 4; i++) ctx.fillRect(cx - (5 - Math.abs(i)) * 2, cy + i * 2, (5 - Math.abs(i)) * 4, 2);
  ctx.fillStyle = PAL.teal2; for (let i = -3; i <= 3; i++) ctx.fillRect(cx - (4 - Math.abs(i)) * 2, cy + i * 2, (4 - Math.abs(i)) * 4, 2);
  ctx.fillStyle = PAL.bone2; ctx.fillRect(cx - 2, cy - 4, 2, 2);
}
function drawGacha() {
  const u = gUI; if (!u) return;
  const s = gachaSave();
  menuBackdrop(u.ph === 'menu' ? 0.78 : 0.9);
  const sh = u.ph === 'menu' ? 0 : u.shake || 0;
  ctx.save(); ctx.translate(px2(rand(-sh, sh)), px2(rand(-sh, sh)));
  drawGachaBody(u, s);
  ctx.restore();
  if (u.white > 0) { ctx.fillStyle = `rgba(255,250,245,${Math.min(0.85, u.white)})`; ctx.fillRect(0, 0, W, H); }
}
// rays and rings are drawn a quarter of the size and blown up, so their edges step like the pictures' do (smooth vector edges until 2026-12-30)
let gLow = null;
function gCoarse(alpha, draw) {
  if (!gLow) { gLow = document.createElement('canvas'); gLow.width = W / 4; gLow.height = H / 4; }
  const g = gLow.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W / 4, H / 4); g.setTransform(0.25, 0, 0, 0.25, 0, 0); draw(g);
  ctx.save(); ctx.globalAlpha = alpha; ctx.imageSmoothingEnabled = false; ctx.drawImage(gLow, 0, 0, W, H); ctx.restore();
}
function gRays(x, y, rot, n, wide, col, alpha) {
  gCoarse(alpha, g => {
    g.translate(x, y); g.rotate(rot); g.fillStyle = col;
    for (let i = 0; i < n; i++) { g.rotate(Math.PI * 2 / n); g.beginPath(); g.moveTo(0, 0); g.lineTo(-wide, -1100); g.lineTo(wide, -1100); g.fill(); }
  });
}
// a jagged bolt in 4px texels, redrawn differently every frame
function gBolt(x0, y0, x1, y1, col) {
  let x = x0, y = y0;
  for (let i = 1; i <= 10; i++) {
    const nx = x0 + (x1 - x0) * i / 10 + (i < 10 ? rand(-40, 40) : 0), ny = y0 + (y1 - y0) * i / 10, steps = 8;
    for (let k = 0; k < steps; k++) { const px = px2(x + (nx - x) * k / steps), py = px2(y + (ny - y) * k / steps); ctx.fillStyle = col; ctx.fillRect(px - 4, py, 10, 8); ctx.fillStyle = '#fff'; ctx.fillRect(px - 1, py, 4, 8); }
    x = nx; y = ny;
  }
}
function drawGRings() {
  for (const r of gUI.rings || []) {
    const k = r.t / 0.6, rad = r.max * (1 - (1 - k) * (1 - k));
    gCoarse(1 - k, g => { g.strokeStyle = r.col; g.lineWidth = 4 + 18 * (1 - k); g.beginPath(); g.arc(r.x, r.y, rad, 0, Math.PI * 2); g.stroke(); });
  }
}
// big centred lettering with a drop shadow (and a red/cyan split while it is still landing)
function gBig(str, x, y, size, col, split = 0) {
  ctx.save(); ctx.font = `700 ${size | 0}px ${FONT_UI}`; ctx.textAlign = 'center';
  if (split > 0) { ctx.globalAlpha = 0.7; ctx.fillStyle = '#ff2850'; ctx.fillText(str, x - split, y); ctx.fillStyle = '#28e0ff'; ctx.fillText(str, x + split, y); ctx.globalAlpha = 1; }
  ctx.fillStyle = PAL.ink; for (const [dx, dy] of [[5, 5], [-3, 0], [3, 0], [0, -3]]) ctx.fillText(str, x + dx, y + dy);
  ctx.fillStyle = col; ctx.fillText(str, x, y); ctx.restore();
}
// the bar of the next grade's guarantee, centred on x
function drawRise(x, y, w = 300) {
  const up = riseOf(), g = bestOwned() + 1; if (g > G_TOP || !RISE[g]) return;
  // still shut: count down to the level that opens it, from the level that opened the best weapon in hand
  const at = LV_PULLS[openLv(g) - 1], xp = gachaSave().xp, from = LV_PULLS[openLv(g - 1) - 1], col = gradeCol(g), name = GRADES[g].name;
  const t = up ? `${name} 확정까지 ${up.left.toLocaleString()}회` : xp < at ? `${name} 등장까지 ${(at - xp).toLocaleString()}회` : `${name}: 확률을 레벨 ${openLv(g)} 이상으로 올리면 등장`;
  setFont(12, 700); ptext(t, x, y, col, { align: 'center', sh: PAL.ink });
  const k = up ? 1 - up.left / up.n : xp < at ? clamp01((xp - from) / (at - from)) : 0;
  box(px2(x - w / 2), y + 6, w, 6, PAL.stone3); box(px2(x - w / 2), y + 6, px2(w * k), 6, up ? col : PAL.iron2);
}
// a stone step in 3 px blocks; the chest stands at y in the middle of its top. col fills the groove round its front
function drawAltar(cx, y, w, col) {
  const b = (ww, dy, h, c) => box(cx - ww / 2, y + dy, ww, h, c);
  b(w - 30, -15, 6, PAL.ink); b(w - 18, -9, 6, PAL.ink); b(w + 6, -3, 30, PAL.ink); b(w - 24, 27, 39, PAL.ink); b(w + 18, 57, 24, PAL.ink);
  b(w - 36, -12, 6, PAL.stone3); b(w - 24, -6, 6, PAL.stone3); b(w - 12, 0, 6, PAL.stone3); b(w, 6, 3, PAL.iron2); b(w, 9, 9, PAL.iron); b(w, 18, 6, PAL.stone2);
  b(w - 30, 27, 30, PAL.stone2); b(w - 30, 27, 6, PAL.stone); b(w - 54, 36, 6, col);
  for (let i = -2; i <= 2; i++) box(cx + i * Math.round((w - 60) / 15) * 3 - 3, y + 42, 6, i % 2 ? 6 : 12, col);
  b(w + 12, 60, 3, PAL.iron2); b(w + 12, 63, 6, PAL.iron); b(w + 12, 69, 6, PAL.stone2);
}
function drawGachaBody(u, s) {
  if (u.ph === 'menu') {
    const top = myLv(), lv = useLv(), best = bestOwned(), R = liveRates(lv, best), PG = pityG(R), cx = W / 2 - 10;
    screenHeader('소환', `${GRADES[PG].name} 이상 확정까지 ${Math.max(1, PITY - s.pity)}회, 전투력 ${power().toLocaleString()}`);
    gemReadout(W - 48, 76);
    plate('stone', cx - 172, 464, 344, 72, { tone: 'cold' });
    // the altar: the boss chest on its stone, blood in the groove
    drawAltar(cx, 378, 228, Math.sin(u.t * 3) > 0 ? PAL.blood : PAL.blood0);
    if (ATLAS.it_chest) drawA(atlasImg, 'it_chest', 0, cx, 380, 1, { s: 1.8 });
    setFont(15, 400); ptext(`10+1회 소환은 ${GRADES[floorG(R)].name} 이상 1장 확정`, cx, 520, PAL.bone, { align: 'center' });
    drawRise(cx, 488);
    // summon level: the bar to the next one, and the level in use
    const nx = LV_PULLS[top], lx = cx - 150, k0 = nx ? (s.xp - LV_PULLS[top - 1]) / (nx - LV_PULLS[top - 1]) : 1;
    plate('iron', lx - 20, 118, 340, 106);
    setFont(15, 700); ptext(`소환 레벨 ${top}`, lx, 146, PAL.candle, { sh: PAL.ink });
    setFont(12, 400); ptext(nx ? `${(nx - s.xp).toLocaleString()}회 더 소환하면 혼석 +${lvGift(top + 1).toLocaleString()}` : '최고 레벨', lx + 300, 146, PAL.bone0, { align: 'right' });
    box(lx, 154, 300, 8, PAL.stone3); box(lx, 154, px2(300 * k0), 8, PAL.candle);
    uiButton('lvDn', cx - 150, 174, 44, 40, '−', lv > 1); uiButton('lvUp', cx + 106, 174, 44, 40, '+', lv < top);
    setFont(15, 700); ptext(`레벨 ${lv} 확률로 소환`, cx, 200, lv < top ? PAL.teal2 : PAL.bone2, { align: 'center', sh: PAL.ink });
    // rates: what a pull really gives now. Grades that cannot come out are not listed; the line below says when the next one opens
    const rx = W - 330, ry = 140, rows = GRADES.map((g, i) => i).filter(i => R[i] > 0), ng = rows.at(-1) + 1;
    const shut = ng <= G_TOP ? ratesAt(lv)[ng] > 0 ? `${GRADES[ng].name}: ${GRADES[ng - JUMP].name} 무기를 얻으면 등장` : `${GRADES[ng].name}: 레벨 ${openLv(ng)}부터 등장` : '';
    pframe(rx - 8, ry - 8, 306, 58 + rows.length * 25 + (shut ? 24 : 0), { mat: 'wood', tone: 'oak', fill: PAL.ink2 });
    setFont(12, 700); ptext('등급별 확률', rx + 16, ry + 24, PAL.bone2); ptext(`레벨 ${lv}`, rx + 274, ry + 24, PAL.candle, { align: 'right' });
    rows.forEach((g, i) => {
      const y = ry + 50 + i * 25;
      if (g === best) { ptext('보유', rx + 176, y, PAL.bone0, { align: 'right' }); }
      setFont(15, 700); ptext(GRADES[g].name, rx + 16, y, gradeCol(g), { sh: PAL.ink });
      setFont(12, 400); ptext(pct(R[g]), rx + 274, y, PAL.bone, { align: 'right' });
    });
    if (shut) { setFont(12, 400); ptext(shut, rx + 16, ry + 50 + rows.length * 25, PAL.bone0); }
    // rewards: errands, what gathered on the altar, the record steps, blood for stones. The whole row is the button
    const qx = 44, qh = 54;
    rewardRows().forEach((r, i) => {
      const y = 140 + i * (qh + 6), gold = r.ok && r.id !== 'swap', col = gold ? PAL.candle : r.ok ? PAL.bone0 : PAL.iron;   // blood for stones is a trade, not something to collect
      if (r.ok) uiButton('quest' + r.id, qx, y, 300, qh, '', true);
      box(qx + 4, y + 4, 300, qh, PAL.ink); plate('sheet', qx, y, 300, qh, { dark: !gold, seed: i }); if (gold) { box(qx + 140, y - 4, 10, 12, PAL.ink); box(qx + 142, y - 2, 6, 8, PAL.blood2); } inkOn = true;
      setFont(12, 700); ptext(r.name, qx + 12, y + 21, PAL.bone2);
      ptext(`+${r.gems.toLocaleString()}`, qx + 288, y + 21, PAL.teal2, { align: 'right', sh: PAL.ink });
      setFont(12, 400); const w = ptext(r.sub, qx + 288, y + 43, PAL.bone0, { align: 'right' }), bw = px2(260 - w);
      box(qx + 12, y + 34, bw, 6, PAL.iron); box(qx + 12, y + 34, px2(bw * clamp01(r.k)), 6, gold ? PAL.blood : PAL.ink2); inkOn = false;
    });
    const rn = rewardReady(); uiButton('rwAll', qx, 140 + 6 * (qh + 6) + 2, 300, 40, rn ? `모두 받기  ${rn}` : '모두 받기', rn > 0);
    const bw = 290, by = 560, fl = freeLeft();   // the four that summon in the row; the way to the other two rooms is down with '뒤로'
    [fl ? `무료  ${mmss(fl)}` : `무료 ${freeN()}회`, `10+1회  ${PULL10_COST.toLocaleString()}`, `100+10회  ${PULL100_COST.toLocaleString()}`, '자동 소환', `무기고  ${Object.keys(s.owned).length}/${WEAPONS.length}`, `오락실  메달 ${s.medal > 99999 ? manTxt(s.medal) : s.medal}`]
      .forEach((t, i) => i < 4 ? uiButton(MENU_BTN[i], 45 + i * (bw + 10), by, bw, 52, t, i !== 0 || !fl, null, u.sel === i) : uiButton(MENU_BTN[i], W - 444 + (i - 4) * 204, H - 58, 196, 40, t, true, null, u.sel === i));
    uiButton('back', 44, H - 58, 160, 40, '뒤로', true);
    if (u.msgT > 0) { setFont(15, 700); ptext(u.msg, cx, 546, PAL.candle, { align: 'center', sh: PAL.ink }); }
    hintRow([['A/D', '이동'], ['Enter', '소환'], ['W/S', '레벨'], ['E', '모두 받기'], ['Esc', '뒤로']], W / 2 - 100, H - 30, 11);
    drawGFx();
    return;
  }
  if (u.ph === 'charge') {
    const g = u.steps[u.step], col = gradeCol(g), k = Math.min(1, u.stepT / 0.25);
    // light rays from the altar, faster and wider with each step; a second layer turns the other way from S up
    gRays(W / 2, H / 2 - 20, u.t * (0.6 + g * 0.2), 10 + g, 40 + g * 4, col, Math.min(0.45, 0.14 + g * 0.025));
    if (g >= G_S) gRays(W / 2, H / 2 - 20, -u.t * (1.1 + g * 0.1), 7 + g, 16, '#ffffff', 0.08 + (g - G_S) * 0.012);
    if (g >= G_EPIC) for (let i = 0; i < Math.min(5, g - 4); i++) if (Math.random() < 0.6) gBolt(rand(0, W), -20, W / 2 + rand(-80, 80), H / 2 + 20, col);
    drawGRings();
    const sh = (g >= G_S ? 5 : 2) + g * 0.7;
    const jx = rand(-sh, sh) * (u.stepT < 0.35 ? 1 : 0.4), jy = rand(-sh, sh) * (u.stepT < 0.35 ? 1 : 0.4);
    const sc = 2 + 0.6 * (1 - k) + Math.min(g, 10) * 0.08;
    drawAltar(W / 2, H / 2 + 28, 246 + Math.min(g, 10) * 12, col);
    if (ATLAS.it_chest) drawA(atlasImg, 'it_chest', 0, W / 2 + jx, H / 2 + 30 + jy, 1, { s: sc });
    const stalled = u.stall && u.best >= G_NEW && u.step === u.steps.length - 2 && u.stepT > 0.35;
    const pop = Math.max(0, 1 - (u.up || 0) / 0.18);
    // the letters are kept for the new grades (and '???' just before one is the tell); the others show by colour alone
    if (stalled || g >= G_NEW) gBig(stalled ? '???' : GRADES[g].name, W / 2, 140, 48 + Math.min(g, 12) * 3 + pop * 50, stalled ? '#ffffff' : col, pop * 14);
    if (g >= G_NEW && u.up < 0.45) gBig('등급 상승', W / 2, 190 - u.up * 40, 24, PAL.bone2);
    setFont(15, 400); ptext(u.step < u.steps.length - 1 ? '누르기' : '...', W / 2, H - 80, PAL.bone, { align: 'center' });
    hintRow([['Enter', '빨리'], ['Esc', '건너뛰기']], W / 2, H - 22, 11);
    drawGFx();
    return;
  }
  // cards / summary
  const n = u.res.length, cw = n === 1 ? 200 : 150, ch = n === 1 ? 260 : 190;
  const cols = n > 10 ? 6 : Math.min(5, n), rows = Math.ceil(n / cols), gap = 22;
  const x0 = W / 2 - (cols * cw + (cols - 1) * gap) / 2, y0 = n === 1 ? 200 : 150;
  if (u.rapid) { drawRapid(u); drawGRings(); }
  else for (const lights of [true, false]) u.res.forEach((r, i) => {   // the lights of all of them first, under every card
    const x = x0 + (i % cols) * (cw + gap), y = y0 + ((i / cols) | 0) * (ch + gap);
    const age = i <= u.open ? u.ct - (u.ot[i] || 0) : -1, ft = 0.16;
    // a light pillar behind B and up, taller and brighter with the grade
    if (lights && age >= 0 && r.g >= 2) {
      // dithered on the texel grid, in four steps of height: a flat see-through rectangle stood here (blind test 2026-12-30)
      const c0 = GRADES[r.g].col, col = c0[0] === '#' ? c0 : PILLAR[(time * 8 + i | 0) % PILLAR.length], k = Math.min(4, 1 + (age / 0.06 | 0)) / 4, ry = ch / 2 + (24 + r.g * 12) * k, lit = kind => ({ key: kind + col, kind, rgb: col });
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.3 + r.g * 0.03;
      pxEllipse(x + cw / 2, y + ch / 2, cw * 0.68, ry, lit('q')); pxEllipse(x + cw / 2, y + ch / 2, cw * 0.56, ry * 0.84, lit('h')); ctx.restore();
    }
    if (lights) return;
    // the turn: the back narrows to a line, the face widens out of it
    if (age >= 0 && age < ft) {
      const k = age / ft, up = k > 0.5, sx = Math.max(0.04, Math.abs(1 - 2 * k));
      ctx.save(); ctx.translate(x + cw / 2, 0); ctx.scale(sx, 1); ctx.translate(-(x + cw / 2), 0);
      wCard(r, x, y, cw, ch, up, n === 1 ? 1.4 : 1); ctx.restore();
    } else wCard(r, x, y, cw, ch, age >= 0, n === 1 ? 1.4 : 1);
    // S and up: a bright band sweeps the face and the edge breathes
    if (age > ft && r.g >= G_S) {
      const col = gradeCol(r.g), sw = ((u.ct * 0.9 + i * 0.17) % 1.6) * (cw + 80) - 60;
      ctx.save(); ctx.beginPath(); ctx.rect(x + 3, y + 3, cw - 6, ch - 6); ctx.clip(); ctx.globalAlpha = 0.28; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(x + sw, y); ctx.lineTo(x + sw + 26, y); ctx.lineTo(x + sw - 24, y + ch); ctx.lineTo(x + sw - 50, y + ch); ctx.fill(); ctx.restore();
      const b = 4 + Math.round(2 + 2 * Math.sin(u.ct * 7 + i)); ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.strokeRect(x - b, y - b, cw + b * 2, ch + b * 2); ctx.restore();
    }
    if (age >= 0 && age < 0.25 && r.g >= 3) { ctx.fillStyle = `rgba(255,255,255,${0.6 * (1 - age / 0.25)})`; ctx.fillRect(x, y, cw, ch); }
  });
  if (u.ph === 'sum') {
    const s2 = gachaSave(), best = u.res.reduce((a, r) => r.g > a.g ? r : a, u.res[0]);
    const got = u.auto && u.auto.hit || (best.g >= G_NEW ? best.g : 0);
    setFont(24, 700); ptext(got ? `${GRADES[got].name} 등급 획득` : u.back ? '합성 결과' : u.auto ? `자동 소환 ${u.auto.n.toLocaleString()}회` : '소환 결과', W / 2, u.rapid ? 74 : 110, got ? gradeCol(got) : PAL.bone2, { align: 'center', sh: PAL.ink });
    gemReadout(W - 48, 76); if (!u.back) drawRise(W - 148, 98, 200);
    const by = u.rapid ? 590 : y0 + rows * (ch + gap) + 16;
    if (u.lvUp) { setFont(15, 700); ptext(`소환 레벨 ${u.lvUp} 달성. 혼석 +${u.lvGift.toLocaleString()}${u.lvNew.length ? `. 새 등급 ${u.lvNew.join(', ')} 등장` : ''}`, W / 2, by + 74, PAL.candle, { align: 'center', sh: PAL.ink }); }
    if (u.codex) { setFont(12, 700); ptext(`새 무기 보너스: 혼석 +${u.codex.toLocaleString()}`, W / 2, by + (u.lvUp ? 96 : 74), PAL.teal2, { align: 'center', sh: PAL.ink }); }
    if (u.more) { setFont(12, 400); ptext(`외 ${u.more}개`, W / 2, by - 6, PAL.bone0, { align: 'center' }); }
    // attack power, counted up from what it was before this draw
    if (u.pw) {
      const k = clamp01((u.pwT == null ? u.t : u.ct - u.pwT) / 0.6), v = Math.round(u.pw[0] + (u.pw[1] - u.pw[0]) * k), up = u.pw[1] - u.pw[0];
      setFont(15, 700); const tw = ptext(`전투력 ${v.toLocaleString()}`, 48, 60, PAL.bone2, { sh: PAL.ink }); if (up > 0) ptext(`+${up.toLocaleString()}`, 60 + tw, 60, PAL.moss, { sh: PAL.ink });
      const bw2 = bestWpn(); if (bw2.g > WPN_BY[s2.eq].g && !(u.auto && u.auto.on)) uiButton('eqBest', 48, 70, 240, 34, `${bw2.name} 장착`, true);
    }
    if (u.auto && u.auto.on) uiButton('stop', W / 2 - 115, by, 230, 48, '멈춤', true);
    else if (u.back) uiButton('ok', W / 2 - 115, by, 230, 48, '확인', true);
    else {
      uiButton('again10', W / 2 - 482, by, 230, 48, `10+1회 더  ${PULL10_COST.toLocaleString()}`, s2.gems >= PULL10_COST);
      uiButton('again100', W / 2 - 237, by, 230, 48, `100+10회 더  ${PULL100_COST.toLocaleString()}`, s2.gems >= PULL100_COST);
      uiButton('auto', W / 2 + 8, by, 230, 48, '자동 소환', s2.gems >= PULL10_COST);
      uiButton('ok', W / 2 + 253, by, 230, 48, '확인', true);
    }
  } else if (u.auto && u.auto.on) uiButton('stop', W / 2 - 115, 590, 230, 48, '멈춤', true);
  else hintRow([['Enter', u.rapid ? '더 빨리' : '넘기기'], ['Esc', '모두 열기']], W / 2, H - 22, 11);
  if (u.ph === 'sum') drawCardInfo(u);
  if (u.splash) drawSplash(u.splash);
  drawGFx();
}
// the summary: what the card under the pointer (or the tapped one) does
function gCardRect(i, u) {
  const n = u.res.length;
  if (u.rapid) { const [x, y] = gCell(i, n); return [x, y, RC_W, RC_H]; }
  const cw = n === 1 ? 200 : 150, ch = n === 1 ? 260 : 190, c = n > 10 ? 6 : Math.min(5, n);
  return [W / 2 - (c * cw + (c - 1) * 22) / 2 + (i % c) * (cw + 22), (n === 1 ? 200 : 150) + ((i / c) | 0) * (ch + 22), cw, ch];
}
function drawCardInfo(u) {
  const i = u.res.findIndex((_, q) => { const [x, y, w, h] = gCardRect(q, u); return mx >= x && mx <= x + w && my >= y && my <= y + h; });
  if (i < 0) return;
  const r = u.res[i], [x, y, w, h] = gCardRect(i, u), bw = 400;
  setFont(12, 400); const L = wrapText(wDesc(r.w), bw - 32), bh = 50 + L.length * 20, bx = clamp(x + w / 2 - bw / 2, 20, W - bw - 20), by = y + h + 8 + bh < 560 ? y + h + 8 : y - bh - 8;
  pframe(bx, by, bw, bh, { edge: gradeCol(r.g), hi: gradeCol(r.g), fill: PAL.ink2 });
  setFont(15, 700); const tw = ptext(r.w.name, bx + 16, by + 26, PAL.bone2, { sh: PAL.ink }); setFont(12, 700); ptext(GRADES[r.g].name, bx + 28 + tw, by + 26, gradeCol(r.g), { sh: PAL.ink });
  setFont(12, 400); plines(L, bx + 16, by + 48, PAL.bone, 20);
}
// the full-screen moment, for the new grades only (G_NEW and up): black cut-in with a slash of light first, then rays, rings,
// confetti, stars and the odds of the card; jjangu+ fireworks; the four top grades add lightning and speed lines
function drawSplash(sp) {
  const g = sp.g, col = gradeCol(g), r = sp.r;
  if (!sp.boom && g === G_TOP) return drawDavidPre(sp);
  if (!sp.boom) {
    ctx.fillStyle = '#030305'; ctx.fillRect(-40, -40, W + 80, H + 80);
    const k = Math.min(1, sp.t / 0.5), ww = W * 1.3 * k, hh = 2 + k * k * k * 90;
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-0.16);
    ctx.fillStyle = col; ctx.fillRect(-ww / 2, -hh / 2, ww, hh); ctx.fillStyle = '#fff'; ctx.fillRect(-ww / 2, -hh / 5, ww, hh / 2.5);
    ctx.restore();
    for (let i = 0; i < 3 + g; i++) { const a = rand(0, 6.28), d = 420 * (1 - k) + rand(20, 120); ctx.fillStyle = col; ctx.fillRect(px2(W / 2 + Math.cos(a) * d), px2(H / 2 + Math.sin(a) * d), 6, 6); }
    return;
  }
  const k = Math.min(1, sp.t / 0.22), pulse = 1 + 0.03 * Math.sin(sp.t * 9);
  ctx.fillStyle = 'rgba(4,4,6,0.9)'; ctx.fillRect(-40, -40, W + 80, H + 80);
  gRays(W / 2, H / 2 + 10, sp.t * 0.8, 16, 70, col, 0.26);
  if (g >= G_EPIC) gRays(W / 2, H / 2 + 10, -sp.t * 1.5, 24, 18, g >= 9 ? gradeCol(10) : '#ffffff', 0.14);
  if (g >= 11) {
    for (let i = 0; i < 40; i++) { const a = rand(0, 6.28), d = rand(260, 700), l = rand(60, 220); ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(a); ctx.globalAlpha = 0.5; ctx.fillStyle = col; ctx.fillRect(d, -2, l, 3); ctx.restore(); }
    for (let i = 0; i < g - 10; i++) if (Math.random() < 0.5) gBolt(rand(0, W), -20, rand(W * 0.15, W * 0.85), H + 20, col);
  }
  if (g === G_TOP) drawDavidBack(sp);
  drawGRings();
  pxEllipse(W / 2, H / 2 + 10, 150 * pulse, 150 * pulse, col);
  pxEllipse(W / 2, H / 2 + 10, 138 * pulse, 138 * pulse, PAL.ink);
  drawIcon(r.w.ic === 'chest' ? 'scythe' : r.w.ic, '⚔', W / 2, H / 2 + 10 + Math.sin(sp.t * 3) * 6, 160 + (1 - k) * 120, col);
  gBig(GRADES[g].name, W / 2, 168, 84 + (1 - k) * 160 + Math.min(g, 12) * 2, col, g === G_TOP ? 8 + 4 * Math.sin(sp.t * 6) + Math.max(0, 1 - sp.t / 0.5) * 30 : Math.max(0, 1 - sp.t / 0.5) * 18);
  if (sp.stars > 0) { setFont(24, 700); ptext('★'.repeat(sp.stars), W / 2, 214, PAL.candle, { align: 'center', sh: PAL.ink }); }
  gBig(r.w.name, W / 2, H / 2 + 196, 36, PAL.bone2);
  setFont(15, 400); wrapText(wDesc(r.w), 860).forEach((l, i) => ptext(l, W / 2, H / 2 + 226 + i * 22, PAL.bone, { align: 'center', sh: PAL.ink }));
  if (sp.t > 0.5 && (r.sure || r.p)) gBig(r.sure ? '확정' : `확률 ${pct(r.p)}`, W / 2 - 300, H / 2 + 20, 30 * pulse, col);
  if (r.isNew) gBig('NEW!', W / 2 + 300, H / 2 + 20, 44 * pulse, '#ff4a2a');
  else gBig(r.back ? `혼석 +${r.back}` : `강화 +${r.ref}`, W / 2 + 300, H / 2 + 20, 30, PAL.candle);
  if (sp.t > 0.7) { setFont(12, 400); ptext('눌러서 계속', W / 2, H - 22, PAL.bone0, { align: 'center' }); }
}
// one frame of the hero as a flat colour, cached
const NEON = ['#fcee0a', '#00f0ff', '#ff2a6d'], tintC = {};
function tinted(name, i, col, amt) {
  const key = name + i + (col || '') + amt; if (tintC[key]) return tintC[key];
  const f = ATLAS[name][i], k = texOf(f), w = Math.round(f[2] / k), h = Math.round(f[3] / k);
  const c = tintC[key] = document.createElement('canvas'); c.width = w; c.height = h;
  const q = c.getContext('2d'); q.drawImage(atlasImg[pageOf(f)], f[0], f[1], w, h, 0, 0, w, h);
  if (col) { q.globalCompositeOperation = 'source-atop'; q.globalAlpha = amt; q.fillStyle = col; q.fillRect(0, 0, w, h); }
  return c;
}
function gRunner(name, i, x, y, sc, col, alpha) {
  const f = ATLAS[name] && ATLAS[name][i]; if (!f || !ready) return;
  const k = texOf(f), w = Math.round(f[2] / k), h = Math.round(f[3] / k), c = tinted(name, i, col, 1);
  ctx.save(); ctx.globalAlpha = alpha; ctx.imageSmoothingEnabled = false;
  ctx.drawImage(c, px2(x - f[4] / k * sc), px2(y - f[5] / k * sc), w * sc, h * sc); ctx.restore();
}
function drawDavidPre(sp) {
  const t = sp.t;
  ctx.fillStyle = '#020204'; ctx.fillRect(-60, -60, W + 120, H + 120);
  if (t < 1.25) {      // three heartbeats: a line across the dark that jumps, brighter each time
    const n = t > 0.95 ? 3 : t > 0.55 ? 2 : t > 0.15 ? 1 : 0, since = t - [0, 0.15, 0.55, 0.95][n], a = n ? Math.max(0, 1 - since / 0.4) : 0;
    for (let x = 0; x < W; x += 6) { const d = Math.abs(x - W / 2), y = d < 120 ? Math.sin(x * 0.11) * 70 * n * a * (1 - d / 120) : 0; ctx.fillStyle = NEON[(n + 2) % 3]; ctx.fillRect(x, px2(H / 2 + y), 6, 4); }
    return;
  }
  // the run: he crosses fast, slows to a crawl in the middle, and the afterimages pile up behind
  const k = (t - 1.25) / (DAVID_PRE - 1.25), pos = q => -200 + (W / 2 + 200) * (1 - (1 - q) ** 3);
  for (let i = 0; i < 46; i++) { const y = (i * 97) % H, l = 120 + (i * 53) % 420, x = W - ((t * (2600 * (1 - k) + 200) + i * 211) % (W + l)); ctx.fillStyle = NEON[i % 3]; ctx.globalAlpha = 0.16 + k * 0.2; ctx.fillRect(px2(x), y, l, 2); }
  ctx.globalAlpha = 1;
  for (let i = 16; i > 0; i--) { const q = k - i * 0.028; if (q > 0) gRunner('run', Math.floor(q * 26) % 8, pos(q) - i * 26 * k, H / 2 + 170, 6, NEON[i % 3], 0.75 * (1 - i / 18)); }
  gRunner('run', Math.floor(k * 26) % 8, pos(k), H / 2 + 170, 6, null, 1);
  for (let i = 0; i < 24 * k; i++) { const a = i * 2.4 + t, d = 700 * (1 - k) + 160; ctx.fillStyle = NEON[i % 3]; ctx.fillRect(px2(W / 2 + Math.cos(a) * d), px2(H / 2 + Math.sin(a) * d), 8, 8); }
}
// behind the weapon after the impact: two lanes of runners, neon bars, a second fan of rays. The lower lane passes behind
// the ring and ends above the weapon's name: it used to run over the name and the text under it
function drawDavidBack(sp) {
  gRays(W / 2, H / 2 + 10, sp.t * 2.1, 9, 34, '#00f0ff', 0.2); gRays(W / 2, H / 2 + 10, -sp.t * 1.3, 11, 26, '#ff2a6d', 0.18);
  for (let r = 0; r < 2; r++) for (let i = 7; i >= 0; i--) {
    const x = ((sp.t * 520 + r * 700 - i * 44) % (W + 700)) - 250;
    gRunner('run', (((sp.t * 14) | 0) + 8 - i % 8) % 8, x, r ? H / 2 + 152 : 250, 4, i ? NEON[(i + r) % 3] : '#ffffff', i ? 0.6 * (1 - i / 9) : 0.95);
  }
  for (const [y, c] of [[28, '#fcee0a'], [H - 14, '#00f0ff']]) { ctx.fillStyle = c; for (let x = -((sp.t * 240) % 48) - 48; x < W + 48; x += 48) ctx.fillRect(px2(x), y - 8, 28, 8); }
}
function drawGFx() {
  for (const f of gUI.fx) {
    ctx.fillStyle = f.c; const s = px2(f.w * Math.min(1, f.life / 0.3));
    if (f.conf) ctx.fillRect(px2(f.x), px2(f.y), s, px2(Math.max(2, s * Math.abs(Math.sin(f.life * 7 + f.w)))));
    else ctx.fillRect(px2(f.x), px2(f.y), s, s);
  }
}

// ---------------------------------------------------------------- armory (state 'armory'): every weapon, equip one
let aUI = null;
const ARM_COLS = 7, ARM_X = 48, ARM_Y = 140, ARM_CW = 98, ARM_CH = 128, ARM_G = 8;
function openArmory(from = 'title') { const s = gachaSave(); powerSeen = power(); aUI = { from, sel: Math.max(0, WEAPONS.findIndex(w => w.id === s.eq)), msg: '', msgT: 0 }; state = 'armory'; }
function armAt(x, y) {
  for (let i = 0; i < WEAPONS.length; i++) {
    const cx = ARM_X + (i % ARM_COLS) * (ARM_CW + ARM_G), cy = ARM_Y + ((i / ARM_COLS) | 0) * (ARM_CH + ARM_G);
    if (x >= cx && x <= cx + ARM_CW && y >= cy && y <= cy + ARM_CH) return i;
  }
  return -1;
}
function armEquip(i) {
  const s = gachaSave(), w = WEAPONS[i];
  if (!s.owned[w.id]) { SFX.deny(); aUI.msg = '아직 없는 무기'; aUI.msgT = 1.6; return; }
  s.eq = w.id; persist(); powerSeen = power(); SFX.pick(); aUI.msg = `${w.name} 장착`; aUI.msgT = 1.6;
}
function updateArmory(dt) {
  const u = aUI, b = clickedBtn(), n = WEAPONS.length;
  u.msgT -= dt;
  if (navBack() || b === 'back') { SFX.ui(); if (u.from === 'gacha') { state = 'gacha'; gUI.ph = 'menu'; } else state = 'title'; return; }
  const hv = armAt(mx, my), was = u.sel;
  if (mouseMoved && hv >= 0 && hv !== u.sel) { u.sel = hv; SFX.hover(); }
  if (hv >= 0 && okHit('Mouse0')) { u.sel = hv; if (TOUCH.on && hv !== was) { SFX.hover(); return; } return armEquip(hv); }   // touch: first tap shows it, second equips
  if (navLeft()) { u.sel = (u.sel + n - 1) % n; SFX.hover(); }
  if (navRight()) { u.sel = (u.sel + 1) % n; SFX.hover(); }
  if (navUp()) { u.sel = (u.sel - ARM_COLS + n) % n; SFX.hover(); }
  if (navDown()) { u.sel = (u.sel + ARM_COLS) % n; SFX.hover(); }
  if (navOk() || b === 'equip') armEquip(u.sel);
  if (b === 'fuse' || hit('KeyF')) armFuse(WEAPONS[u.sel].g);
  if (b === 'fuseAll' || hit('KeyR')) armFuseAll();
}
function armFuse(g) {
  if (g >= FUSE.length) { SFX.deny(); aUI.msg = '최고 등급은 합성 불가'; aUI.msgT = 1.8; return; }
  const n = fuseCount(g);
  if (!fuseOpen(g)) { SFX.deny(); aUI.msg = `${GRADES[g + 1].name} 합성은 소환 레벨 ${fuseLv(g)}부터`; aUI.msgT = 1.8; return; }
  if (!n) { SFX.deny(); aUI.msg = `${GRADES[g].name} 무기 ${FUSE[g] - spareOf(g) % FUSE[g]}개 부족`; aUI.msgT = 1.8; return; }
  startReveal(doFuse(g, n), 'armory');
}
function armFuseAll() {
  const res = fuseAll();
  if (!res.length) {
    const g = FUSE.findIndex((n, i) => !fuseOpen(i) && spareOf(i) >= n);
    SFX.deny(); aUI.msg = g < 0 ? '합성할 무기 부족' : `${GRADES[g + 1].name} 합성은 소환 레벨 ${fuseLv(g)}부터`; aUI.msgT = 1.8; return;
  }
  startReveal(res, 'armory');
}
function drawArmory() {
  const u = aUI; if (!u) return;
  const s = gachaSave();
  menuBackdrop(0.82);
  screenHeader('무기고', `${WEAPONS.length}종 중 ${Object.keys(s.owned).filter(k => WPN_BY[k]).length}종 보유. 모든 보유 효과 합계 공격력 +${pc1(ownAll())}%`);
  gemReadout(W - 48, 76);
  const RKX = ARM_X - 14, RKY = ARM_Y - 14, RKW = ARM_COLS * (ARM_CW + ARM_G) + 20, RKH = 3 * (ARM_CH + ARM_G) + 20;
  plate('rack', RKX, RKY, RKW, RKH, { rows: 3, cols: ARM_COLS, x0: 7 + ARM_CW / 4, y0: 7, dx: (ARM_CW + ARM_G) / 2, dy: (ARM_CH + ARM_G) / 2, rail: 44 });
  if (!atlasDark && ready) atlasDark = tintPages(PAL.stone3);
  WEAPONS.forEach((w, i) => {
    const x = ARM_X + (i % ARM_COLS) * (ARM_CW + ARM_G), y = ARM_Y + ((i / ARM_COLS) | 0) * (ARM_CH + ARM_G), cx = x + ARM_CW / 2, own = s.owned[w.id], col = gradeCol(w.g);
    if (own) {
      drawIcon(w.ic, '⚔', cx, y + 48, 64, '#fff');
      if (w.g >= G_S) for (let k = 0; k < 3; k++) { const q = (time * 0.7 + k * 0.37 + i * 0.13) % 1.4; if (q < 0.4) glint(cx + [-22, 20, 4][k], y + 48 + [-14, 6, -28][k], q / 0.4, 2, col); }   // the good ones catch the light
    } else if (atlasDark && ATLAS['ic_' + w.ic]) { const f = ATLAS['ic_' + w.ic][0]; drawA(atlasDark, 'ic_' + w.ic, 0, cx, y + 48, 1, { s: 2 / texOf(f) }); setFont(24, 700); ptext('?', cx, y + 57, PAL.iron2, { align: 'center', out: PAL.ink }); }
    setFont(12, 700); ptext(GRADES[w.g].name, cx, y + 10, own ? col : PAL.iron2, { align: 'center', out: PAL.ink });
    // the name on a tag pinned to the rail
    if (own) {
      plate('sheet', x + 2, y + 90, ARM_CW - 4, 30, { seed: i % 5 }); setFont(10, 400);
      const nm = w.name, sp = nm.lastIndexOf(' '), two = ctx.measureText(nm).width > ARM_CW - 14 && sp > 0;
      if (two) { ptext(nm.slice(0, sp), cx, y + 102, INKED.text, { align: 'center' }); ptext(nm.slice(sp + 1), cx, y + 115, INKED.text, { align: 'center' }); } else ptext(nm, cx, y + 109, INKED.text, { align: 'center' });
      const rf = refineOf(w.id); if (rf) { setFont(12, 700); ptext(`+${rf}`, x + ARM_CW - 4, y + 82, PAL.candle, { align: 'right', out: PAL.ink }); }
    }
    if (s.eq === w.id) { box(x, y + 68, 40, 20, PAL.ink); box(x + 2, y + 70, 36, 16, PAL.blood); box(x + 2, y + 70, 36, 2, PAL.blood2); setFont(12, 700); ptext('장착', x + 20, y + 83, PAL.bone2, { align: 'center' }); }
    if (i === u.sel) focusRim(x, y - 4, ARM_CW, ARM_CH - 2);
  });
  // detail panel
  const w = WEAPONS[u.sel], own = s.owned[w.id], px = 800, py = 140, pw = 432, ph = 400;
  paper(px, py, pw, ph);
  const col = gradeCol(w.g);
  setFont(15, 700); const gw = ctx.measureText(GRADES[w.g].name).width; box(px + 14, py + 16, px2(gw + 16), 24, PAL.ink2); ptext(GRADES[w.g].name, px + 22, py + 34, col); inkOn = true; setFont(12, 400); ptext(`${GRADES.length}등급 중 ${w.g + 1}번째`, px + 42 + gw, py + 34, PAL.bone0);
  setFont(w.name.length > 9 ? 15 : 24, 700); ptext(w.name, px + 20, py + 66, own ? PAL.bone2 : PAL.bone0, { sh: PAL.ink });
  if (!own) tag('미보유', px + pw - 90, py + 24, PAL.bone0);
  else if (s.eq === w.id) tag('장착', px + pw - 76, py + 24, PAL.candle);
  else { inkOn = false; uiButton('equip', px + pw - 138, py + 26, 108, 40, '장착', true, null); inkOn = true; }
  // what it does comes first, in the bigger letters; the numbers under it
  divider(px + pw / 2, py + 80, pw - 40);
  setFont(15, 400); const dl = wrapText(wDesc(w), pw - 40); plines(dl, px + 20, py + 106, PAL.bone2, 24);
  if (traitHurts(w)) { setFont(12, 400); ptext(`레벨 업마다 무기 능력 피해 +${Math.round(TRAIT_LV * 100)}%`, px + 20, py + 106 + dl.length * 24, PAL.candle); }
  const ref = refineOf(w.id), pwr = power(w), ol = ownLv(w.id);
  const rows = [
    ['전투력', pwr.toLocaleString()], ['공격 속도', `×${w.spd.toFixed(2)}`], ['사거리', `×${w.reach.toFixed(2)}`], ['받는 피해', GRADES[w.g].guard ? `-${GRADES[w.g].guard}%` : '-'],
    ['치명타 확률', w.crit ? `+${Math.round(w.crit * 100)}%` : '-'], ['치명타 피해', w.cdm ? `+${Math.round(w.cdm * 100)}%` : '-'],
    ['강화', own ? `+${ref}, 최대 +${REFINE_MAX}` : '-'], ['같은 무기', own ? `${own}개` : '-'], ['보유 효과', ol ? `공격력 +${pc1(ownOf(w))}%` : `공격력 +${OWN[w.g]}%`], ['보유 효과 레벨', ol >= OWN_MAX ? '최대' : ol ? `${ol}, 다음까지 ${2 ** ol - s.got[w.id]}개` : '-'],
  ];
  rows.forEach(([k, v], i) => {
    const cx = px + 20 + (i % 2) * 206, y = py + 276 + (i >> 1) * 26;
    setFont(12, 400); ptext(k, cx, y, PAL.bone0); setFont(12, 700); ptext(v, cx + 186, y, PAL.bone2, { align: 'right' });
  });
  inkOn = false;
  // fusion for the selected weapon's grade
  const g = w.g, fy = py + ph + 16;
  if (g < FUSE.length) {
    const sp = spareOf(g), nx = GRADES[g + 1];
    setFont(12, 400); ptext(`남는 ${GRADES[g].name} 무기 ${sp}개. ${FUSE[g]}개를 합치면 ${nx.name} 1개`, px + 20, fy + 14, PAL.bone);
    uiButton('fuse', px, fy + 26, 210, 44, fuseCount(g) ? `합성 ×${fuseCount(g)}` : fuseOpen(g) ? '합성' : `레벨 ${fuseLv(g)}부터 합성`, fuseCount(g) > 0, null);
  } else { setFont(12, 400); ptext('최고 등급', px + 20, fy + 14, PAL.bone0); }
  const anyF = FUSE.some((_, i) => fuseCount(i) > 0);
  uiButton('fuseAll', px + 222, fy + 26, 210, 44, '모두 합성', anyF, null);
  if (u.msgT > 0) { setFont(15, 700); ptext(u.msg, W / 2, H - 76, PAL.candle, { align: 'center', sh: PAL.ink }); }
  uiButton('back', 44, H - 58, 160, 40, '뒤로', true);
  hintRow([['WASD', '이동'], ['Enter', '장착'], ['F', '합성'], ['R', '모두 합성'], ['Esc', '뒤로']], W / 2, H - 22, 11);
}
// result screen: the stones this run paid (drawScreens, over and win)
function drawGemGain() {
  if (!run || !(run.gems > 0) || overT < 1) return;
  const x = W / 2, y = 34;
  setFont(15, 700);
  const q = rewardReady(), t = `혼석 +${run.gems.toLocaleString()}${run.medals ? `, 메달 +${run.medals}` : ''}${q ? `. 받을 보상 ${q}개` : ''}`, w = ctx.measureText(t).width + 40;
  pframe(px2(x - w / 2), 12, px2(w), 34, { fill: PAL.ink2, edge: PAL.teal, hi: PAL.teal2 });
  ptext(t, x, y + 3, PAL.bone2, { align: 'center' });
}
