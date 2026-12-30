"use strict";
// ================================================================ game state
let state = 'title';
let P, enemies, parts, nums, ghosts, projs, orbs, fxs, gems, embers = [];
let pendingLv = 0, lvT = 0, lvUI = null, gemChain = 0, gemLastT = 0;
let run = { bossKills: 0, brutes: 0, skipped: 0, curse: 0 }, tally = null, shop = null, uiBtns = [];
let booms = [], pools = [], shots = [], cloneQ = [], bolts = [], ringQ = [], chests = [], chestUI = null, goldT = 0;

// ================================================================ meta progression (blood crystals, saved in localStorage)
const SAVE_KEY = 'crimsonReaper.save.v1';
const defSave = () => ({ heroXp: {}, blood: 0, up: {}, upV: 2, best: { wave: 0, score: 0, combo: 0, winCurse: -1, winChars: {} }, curse: 0, startWave: 1, totals: { runs: 0, bosses: 0, brutes: 0, kills: 0, wins: 0, evos: 0, ghoulC: 0, batX: 0, cleanBoss: 0 }, chars: { reaper: true }, char: 'reaper', ach: {}, opt: { nums: 0, fx: 0, vol: 0, music: 0, shake: 0, flash: 0 } });
function loadSave() {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s) return fixSave(s); } catch (e) {}
  return defSave();
}
// any save from outside (localStorage, the cloud) with what it lacks filled in and what is old brought up to date
function fixSave(s) {
  const d = defSave(), o = { ...d, ...s, best: { ...d.best, ...s.best }, totals: { ...d.totals, ...s.totals }, up: s.up || {}, chars: { reaper: true, ...s.chars }, opt: { ...d.opt, ...s.opt } };
  // saves from before the win rule (no best.winCurse): the curse step chosen then stays open
  if (!s.best || s.best.winCurse == null) o.curseKeep = s.curse || 0;
  o.curse = Math.min(o.curse || 0, curseMaxOf(o));
  // magnet and luck left the shop on 2026-12-22 (audit G-10) before any save with upV had shipped
  for (const id of ['magnet', 'luck']) delete o.up[id];
  return s.upV ? o : refundOldShop(o);
}
// shop prices before 2026-12-22 (upV missing): base price per item × one shared table. Steps and prices changed for
// every item, so such a save gets back all the blood it spent in the shop and starts the shop empty; refund = that
// amount, shown once when the shop opens (10_menus.js openShop)
const OLD_SHOP = {
  base: { dmg: 20, crit: 30, critDmg: 30, aspd: 30, heat: 40, spc: 30, boss: 40, overcrit: 1000, hp: 20, regen: 30, armor: 30, dashCd: 40, revive: 800,
    xp: 20, magnet: 20, greed: 30, luck: 30, startLv: 200, gauge: 40, choices: 1000, reroll: 50, banish: 50, skip: 30, march: 300 },
  mult: [1, 2, 6, 16, 36, 70, 116.8, 181.6, 267.4, 377.2],
};
function refundOldShop(s) {
  let n = 0;
  for (const id in s.up) for (let k = 0; k < (s.up[id] | 0); k++) {
    const x = (OLD_SHOP.base[id] || 0) * (OLD_SHOP.mult[k] || OLD_SHOP.mult[9]);
    n += x < 100 ? Math.round(x / 5) * 5 : x < 1000 ? Math.round(x / 10) * 10 : Math.round(x / 50) * 50;
  }
  s.up = {}; s.upV = 2; s.blood = (s.blood || 0) + n;
  if (n > 0) s.refund = n;
  return s;
}
// curse steps open one at a time: a win at step N opens N+1 (Brotato's danger levels). curseKeep: see loadSave
function curseMaxOf(s) { return Math.min(5, Math.max(s.best.winCurse + 1, s.curseKeep || 0)); }
let SAVE = loadSave(), OPEN_ALL = false;   // OPEN_ALL: the owner's account is signed in
const curseMax = () => curseMaxOf(SAVE);
function persist() { if (SIM || typeof keepDry !== 'undefined' && keepDry) return; if (OPEN_ALL) openAll(); try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); if (typeof midRun === 'function' && localStorage.getItem(KEEP_KEY) && midRun()) keepRun(); } catch (e) {} if (typeof cloudDirty === 'function') cloudDirty(); }
const fmtPct = v => Math.round(v * 100) + '%';
// Korean particle after a name or a number: josa('광전사', '을', '를') -> '광전사를'. A number reads by its last digit
// (0 영/십/백, 1 일, 3 삼, 6 육, 7 칠, 8 팔 end in a consonant).
const hasFinal = w => { const ch = String(w).trim().slice(-1); if (/[0-9]/.test(ch)) return '013678'.includes(ch); const c = ch.charCodeAt(0) - 0xAC00; return c >= 0 && c < 11172 && c % 28 > 0; };
const josa = (w, withFinal, without) => `${w}${hasFinal(w) ? withFinal : without}`;
// 5th-wave boss: one name for the banner, the boss bar and any other text (the playable '망령 기사' is a different character)
const BOSS_NAME = '파문 기사 오스발트';
// shop upgrades ('단계' on screen). per = effect per step; fmt(total) = '<name> <value>' (the shop row drops the name and shows the value);
// desc = one plain line on how it works (shop detail panel). Price: see upPrice.
const UPG = [
  { id: 'dmg', col: 0, name: '공격력', max: 8, per: 0.05, cost: [25, 80, 200, 450, 950, 1400, 2000, 2700], fmt: v => `공격력 +${fmtPct(v)}` },
  { id: 'crit', col: 0, name: '치명타 확률', max: 4, per: 0.05, cost: [60, 560, 1100, 2000], fmt: v => `치명타 확률 +${fmtPct(v)}` },
  { id: 'critDmg', col: 0, name: '치명타 피해', max: 5, per: 0.2, cost: [30, 110, 450, 1100, 1800], fmt: v => `치명타 피해 +${fmtPct(v)}` },
  { id: 'aspd', col: 0, name: '공격 속도', max: 5, per: 0.05, cost: [45, 340, 700, 1200, 2000], fmt: v => `공격 속도 +${fmtPct(v)}`,
    desc: '레벨 업 카드로 얻은 것까지 합쳐 60%까지 오릅니다.' },
  { id: 'heat', col: 0, name: '콤보 피해', max: 4, per: 0.005, cost: [45, 280, 650, 1100], fmt: v => `콤보 피해 +${fmtPct(v * 10)}`,
    desc: '콤보 100마다 이만큼 늘어나고, 60%까지 오릅니다.' },
  { id: 'spc', col: 0, name: '필살기 피해', max: 4, per: 0.1, cost: [30, 170, 650, 1100], fmt: v => `필살기 피해 +${fmtPct(v)}` },
  { id: 'boss', col: 0, name: '엘리트 피해', max: 3, per: 0.1, cost: [100, 480, 1100], fmt: v => `엘리트 피해 +${fmtPct(v)}`,
    desc: '보스를 때릴 때도 적용됩니다.' },
  { id: 'overcrit', col: 0, name: '이중 치명타', max: 1, per: 1, cost: [1500], req: [8],
    fmt: v => `이중 치명타 ${v ? '보유' : '없음'}`,
    desc: '치명타 확률이 100%를 넘으면 넘은 만큼 치명타가 한 번 더 터집니다.' },
  { id: 'hp', col: 1, name: '최대 체력', max: 8, per: 10, cost: [20, 70, 180, 420, 900, 1300, 1800, 2400], fmt: v => `최대 체력 +${v}` },
  { id: 'regen', col: 1, name: '체력 재생', max: 3, per: 0.5, cost: [100, 450, 1000], fmt: v => `체력 재생 10초마다 +${Math.round(v * 10)}` },
  { id: 'dashHit', col: 1, name: '스쳐 베기', max: 3, per: 10, cost: [120, 450, 1000], fmt: v => v ? `스쳐 베기 피해 ${v}` : '없음',
    desc: '대시로 지나간 적에게 피해를 줍니다.' },
  { id: 'armor', col: 1, name: '방어력', max: 5, per: 4, cost: [30, 100, 250, 700, 1200], fmt: v => `방어력 +${v}`,
    desc: '방어력이 50이면 받는 피해가 절반으로 줄어듭니다.' },
  { id: 'dashCd', col: 1, name: '대시 쿨타임', max: 2, per: 0.1, cost: [150, 600], fmt: v => `대시 쿨타임 ${v ? '-' + fmtPct(v) : '0%'}` },
  { id: 'revive', col: 1, name: '부활', max: 2, per: 1, cost: [800, 1600], req: [5, 10], fmt: v => `부활 ${v}회`,
    desc: '쓰러져도 체력 절반으로 다시 일어납니다.' },
  { id: 'xp', col: 2, name: '경험치', max: 5, per: 0.1, cost: [30, 110, 400, 1100, 1800], fmt: v => `경험치 +${fmtPct(v)}` },
  { id: 'comboKeep', col: 2, name: '콤보 유지', max: 3, per: 0.36, cost: [40, 220, 600], fmt: v => `콤보 유지 시간 +${fmtPct(v / 2.4)}`,
    desc: '적을 못 때려도 콤보가 끊기지 않고 버티는 시간입니다.' },
  { id: 'greed', col: 2, name: '탐욕', max: 6, per: 0.1, cost: [60, 320, 650, 1100, 1700, 2500], fmt: v => `혈정 +${fmtPct(v)}` },
  { id: 'third', col: 2, name: '3타 위력', max: 4, per: 0.15, cost: [80, 400, 900, 1600], fmt: v => `3타 피해 +${fmtPct(v)}` },
  { id: 'startLv', col: 2, name: '시작 카드', max: 3, per: 1, cost: [200, 500, 1200], fmt: v => `시작 카드 ${v}장`,
    desc: '시작하자마자 레벨 업 카드를 고릅니다.' },
  { id: 'gauge', col: 2, name: '시작 필살기 게이지', max: 4, per: 0.25, cost: [35, 200, 500, 950], fmt: v => `시작 필살기 게이지 ${fmtPct(v)}` },
  { id: 'choices', col: 3, name: '카드 선택지', max: 1, per: 1, cost: [1200], req: [8], fmt: v => `레벨 업 카드 ${3 + v}장`,
    desc: '레벨 업 카드가 한 번에 4장씩 나옵니다.' },
  { id: 'reroll', col: 3, name: '다시 뽑기', max: 4, per: 1, cost: [60, 200, 450, 900], fmt: v => `다시 뽑기 ${v}회`,
    desc: '마음에 드는 카드가 없으면 전부 새로 뽑습니다.' },
  { id: 'banish', col: 3, name: '지우기', max: 3, per: 1, cost: [60, 250, 550], fmt: v => `지우기 ${v}회`,
    desc: '고른 카드가 이번 판에는 다시 나오지 않습니다.' },
  { id: 'skip', col: 3, name: '건너뛰기', max: 3, per: 1, cost: [40, 100, 300], fmt: v => `건너뛰기 ${v}회`,
    desc: '카드를 받지 않는 대신 체력을 20 회복합니다.' },
  { id: 'march', col: 3, name: '시작 웨이브', max: 3, per: 1, cost: [300, 700, 1800], req: [10, 15, 20], fmt: v => v ? `웨이브 ${[1, 4, 7, 11][v]}까지 선택` : '없음',
    desc: '건너뛴 웨이브에서는 혈정을 절반만 받습니다.' },
  { id: 'curse', col: 3, name: '저주', max: 5, free: true, per: 1, fmt: v => v ? `적 +${v * 10}%, 혈정 +${v * 15}%` : '꺼짐',
    desc: '한 단계마다 적이 10%씩 튼튼해지고 많아집니다. 대신 경험치는 10%, 혈정은 15%씩 더 받습니다.' },
];
const UPG_BY = Object.fromEntries(UPG.map(u => [u.id, u]));
const rk = id => id === 'curse' ? SAVE.curse : SAVE.up[id] || 0;
const M = id => rk(id) * UPG_BY[id].per;
// price of step k (0-based) = cost[k]: each item has its own list, written by hand (like Hades' mirror), and its own
// number of steps. Big items (attack, health, greed) have more steps, one-off items (revive, extra card) cost a lot once.
// Until 2026-12-22 every item shared one table, base × [1, 2, 6, 16, 36, 70, 117, 182, 267, 377], over 10 steps of
// small amounts (+4%, +2% ...). Now the steps are fewer and bigger (+5%, +10% ...); a save from before is refunded (loadSave).
// simCampaign(20), 156 campaigns: runs 1-5 / 6-10 / 11-20 die at wave 7.9 / 12.6 / 15.7 (before, 84 campaigns: 8.0 / 12.6 / 15.7)
const upPrice = (u, r) => u.cost[Math.min(r, u.cost.length - 1)];
const upLocked = u => u.req && rk(u.id) < u.max && SAVE.best.wave < u.req[Math.min(rk(u.id), u.req.length - 1)];
// with the owner's account (OPEN_ALL, 10i_cloud.js) any wave can be picked on the title; otherwise only those the shop item opened. Up to the wave the shop item allows, a run counts as before;
// past it the skipped waves pay nothing and the wave and score records stay as they were (09_player.js buildTally)
const START_MAX = 150;   // the user's number (2026-12-29)
const startWaveOf = () => { const s = clamp(SAVE.startWave | 0 || 1, 1, START_MAX); return OPEN_ALL ? s : marchWaves().filter(w => w <= s).at(-1); };
const marchWaves = () => [1, 4, 7, 11].slice(0, rk('march') + 1);
function affordCount() {
  return UPG.filter(u => !u.free && rk(u.id) < u.max && !upLocked(u) && upPrice(u, rk(u.id)) <= SAVE.blood).length;
}
// rough level a player has reached by the start of wave s (for march starts)
function estLevel(s) {
  let xp = 0; for (let w = 1; w < s; w++) xp += 1.25 * (26 + 14 * w);
  let L = 1; while (xp >= needXp(L)) { xp -= needXp(L); L++; }
  return L;
}
// zoom: world -> screen. One texel of the world sprites (ATLAS_PX world units) is exactly two screen pixels
const TEX_SCREEN = 2;
const cam = { x: ARENA.w / 2, y: ARENA.h / 2, shake: 0, zoom: TEX_SCREEN / ATLAS_PX, zoomKick: 0 };
let freeze = 0, slowT = 0, slowScale = 1, flashT = 0, hurtFlash = 0, titleT = 0, overT = 0, time = 0;
let wave, waveState, waveTimer, toSpawn, spawnTimer, maxAlive, kills, score, combo, comboT, comboPop, bestCombo, banner, boss;

// ================================================================ characters
// ready=false: waiting for its sprite sheet (stats are defined so only the art is missing)
// map: hero animation name/frame -> this character's atlas animation; scale brings its sprite to hero size
// characters drawn from their own sheet (prefix_idle, _run, _atk1-3, _dash, _hurt, _death); special = atk3
// the night watchman shoots every blow of the combo from the one stance (hero_art.py SHOOT)
for (const k of Object.keys(ATLAS)) if (k.startsWith('nw_atk1')) for (const n of '23') ATLAS[k.replace('atk1', 'atk' + n)] = ATLAS[k];
const sheetMap = pre => (an, fi) => {
  // directional frames (run_s, idle_ne ...): 09_player.js dirAnim only asks for the ones this character has
  if (ATLAS[pre + '_' + an] && /_(s|se|ne|n)$/.test(an)) return [pre + '_' + an, fi % NF(pre + '_' + an)];
  const n = k => NF(pre + '_' + k), clampF = (k, f) => [pre + '_' + k, Math.min(n(k) - 1, f)];
  switch (an) {
    case 'run': return [pre + '_run', fi % n('run')];
    case 'dash': return [pre + '_dash', fi % n('dash')];
    case 'hurt': return clampF('hurt', fi);
    case 'death': return clampF('death', fi);
    case 'atk1': case 'atk2': case 'atk3': return clampF(an, fi);
    case 'charge': return clampF(ATLAS[pre + '_spc'] ? 'spc' : 'atk3', 0);
    case 'spc': return clampF(ATLAS[pre + '_spc'] ? 'spc' : 'atk3', fi);
    default: return [pre + '_idle', ((time * 8) | 0) % n('idle')];
  }
};
// character-select portraits: two screen pixels per texel, like the world sprites (02_sprites.js drawA rounds any scale)
const PORTRAIT_S = 2 / ATLAS_PX;
// what opens a hero says something about him. was: his note was shown under the rule before (2026-12-30), and stays shown
const opens = (was, now, need, txt) => { const n = () => SAVE.achSeen && SAVE.achSeen[was] ? need : Math.min(need, now() | 0); return { cond: () => n() >= need, condTxt: () => `${txt} (${n()}/${need})` }; };
const newHero = (id, pre, name, price, now, need, txt) => ({ id, name, price, ready: !!ATLAS[pre + '_idle'], pre: pre + '_', map: sheetMap(pre), scale: 1, portrait: [pre + '_idle', 0, PORTRAIT_S],
  cond: () => now() >= need, condTxt: () => `${txt} (${Math.min(need, now()).toLocaleString()}/${need.toLocaleString()})` });
const CHARS = [
  { id: 'reaper', name: '사신', price: 0, ready: true,
    cond: () => true, condTxt: () => '' },
  { id: 'berserker', name: '광전사', price: 500, ready: !!ATLAS.bz_idle, pre: 'bz_', map: sheetMap('bz'), scale: 1, portrait: ['bz_idle', 0, PORTRAIT_S],
    ...opens('unlockBz', () => SAVE.totals.lowBoss, 1, '체력이 30% 이하일 때 보스를 잡으세요.'),
    mod: p => { p.lowHpDmg = 1.2; } },
  { id: 'gravekeeper', name: '야경꾼', price: 800, ready: !!ATLAS.nw_idle, pre: 'nw_', map: sheetMap('nw'), scale: 1, portrait: ['nw_idle', 0, PORTRAIT_S],
    ...opens('unlockGk', () => (SAVE.totals.k_skull | 0) + (runLive() ? run.k.skull | 0 : 0), 300, '해골을 300마리 잡으세요.'),
    mod: p => { p.maxHp = p.hp = Math.round(p.maxHp * 0.8); p.shoots = true; } },   // the id stays: it is in every save
  { id: 'dancer', name: '칼춤꾼', price: 1200, ready: !!ATLAS.dn_idle, pre: 'dn_', map: sheetMap('dn'), scale: 1, portrait: ['dn_idle', 0, PORTRAIT_S],
    ...opens('unlockDn', () => SAVE.totals.cleanWave, 10, '한 대도 안 맞고 웨이브를 10번 넘기세요.'),
    mod: p => { p.st.crit += 0.15; p.dash2 = true; } },
  { id: 'knight', name: '흑기사', price: 2000, ready: true,
    cond: () => SAVE.totals.bosses >= 10, condTxt: () => `보스를 10마리 잡으세요. (${Math.min(10, SAVE.totals.bosses)}/10)`,
    mod: p => { p.hurtMul = 0.75; p.dashSlash += 20; },
    ...(ATLAS.kn_idle ? { pre: 'kn_', map: sheetMap('kn'), scale: 1, portrait: ['kn_idle', 0, PORTRAIT_S] } : { scale: 0.6, portrait: ['knight_walk', 0, 0.95], map: (an, fi) => {
      switch (an) {
        case 'run': return ['knight_walk', fi % 6];
        case 'death': return ['knight_death', Math.min(5, fi)];
        case 'dash': return ['knight_dash', 1 + fi % 5];
        case 'atk1': case 'atk2': case 'spc': return ['knight_atk', Math.min(5, fi)];
        case 'atk3': return fi < 3 ? ['knight_dash', [0, 2, 4][fi]] : ['knight_atk', fi];
        case 'charge': return ['knight_atk', 0];
        default: return ['knight_walk', 0];   // idle, hurt
      }
    } }) },
  // the five of 2026-12-29: repainted from the others until they get sheets of their own (hero_art.py)
  newHero('headsman', 'ex', '집행인', 1500, () => SAVE.totals.critKill | 0, 1500, '치명타로 적을 1,500마리 잡으세요.'),
  newHero('plague', 'pd', '역병의', 1500, () => SAVE.totals.dotKill | 0, 500, '독이나 상처, 웅덩이로 적을 500마리 잡으세요.'),
  newHero('doll', 'dl', '태엽 인형', 2500, () => SAVE.totals.wins, 1, '웨이브 20의 보스를 이기세요.'),
  newHero('gambler', 'gb', '여우 도박꾼', 3000, () => gachaSave().pulls, 1000, '무기를 1,000번 소환하세요.'),
  newHero('witch', 'wt', '마녀', 4000, () => SAVE.best.wave, 25, '웨이브 25까지 가세요.'),
];
const CHAR_BY = Object.fromEntries(CHARS.map(c => [c.id, c]));
// the character picked in the save (menus); the one being played is CHAR_BY[P.char]
const curChar = () => { const c = CHAR_BY[SAVE.char]; return c && c.ready && SAVE.chars[c.id] ? c : CHARS[0]; };
// draws a hero animation frame as the current character
function charA(src, an, fi, x, y, face, o, c = CHAR_BY[P.char] || CHARS[0]) {
  if (c.map) { [an, fi] = c.map(an, fi); o = { ...(o || {}), s: ((o && o.s) || 1) * c.scale }; }
  drawA(src, an, fi, x, y, face, o);
}
const twoDash = p => p.dash2 || p.sk.dash && p.sk.dash.evo;

function newPlayer() {
  const mhp = 100 + M('hp');
  const p = {
    x: ARENA.w / 2, y: ARENA.h / 2, face: 1, kx: 0, ky: 0,
    hp: mhp, maxHp: mhp, hpLag: mhp, gauge: Math.min(100, M('gauge') * 100),
    state: 'idle', anim: 'idle', fi: 0, ft: 0, dir: '', runT: 0,   // dir, runT: 09_player.js moveDir, runFrame
    def: null, step: 0, buf: 0, sbuf: 0, lungeT: 0, lungeV: 0, ax: 1, ay: 0, sinceHit: 0, hitDone: false,
    rel: {}, relOrder: [], rs: relicFresh(),   // relics and habits of this run (07c_relics.js)
    dashT: 0, dashCd: 0, dashMax: 1, atkLock: 0, spcCd: 0, dx: 1, dy: 0, inv: 0, ghostT: 0, dustT: 0, hurtT: 0, deathT: 0,
    lv: 1, xp: 0, stealCd: 0, cnt: {},
    st: { dmg: M('dmg'), aspd: M('aspd'), crit: M('crit'), critDmg: M('critDmg'), hp: 0, spd: 0, area: 0, comboT: M('comboKeep'), heat: M('heat'), steal: 0, armor: M('armor'), magnet: 0, xp: M('xp'), rage: 0, kb: 0 },
    // shop upgrades that are not level-up stats
    spc: M('spc'), bossDmg: M('boss'), regen: M('regen'), third: M('third'), dashMul: 1 - M('dashCd'), revives: rk('revive'), overcrit: rk('overcrit') > 0,
    choices: 3 + rk('choices'), rerolls: rk('reroll'), banishes: rk('banish'), skips: rk('skip'), banned: {},
    sk: {}, skOrder: [], fus: {}, dashCd2: 0, dashHit: null, boltT: 1, spatCd: 0, brandCd: 0, thornT: 3,
    char: duty ? duty.hero : curChar().id,
    dashSlash: M('dashHit'), hurtMul: 1, lowHpDmg: 0, dash2: false,
  };
  const c = CHAR_BY[p.char];
  if (c.mod) c.mod(p);
  p.hpLag = p.hp;
  return p;
}
function resetGame() {
  if (typeof wpnApply === 'function') wpnApply();
  P = newPlayer();
  enemies = []; haz = []; parts = []; nums = []; ghosts = []; projs = []; orbs = []; fxs = []; gems = [];
  pendingLv = 0; lvT = 0; lvUI = null; gemChain = 0; tally = null;
  gifts = []; helper = null; nickHaste = null; booms = []; pools = []; shots = []; cloneQ = []; ringQ = []; bolts = []; kinQ = []; kinB = 0; chests = []; chestUI = null; goldT = 0;
  wave = 0; kills = 0; score = 0; combo = 0; comboT = 0; comboPop = 0; bestCombo = 0;
  // best0: the records before this run, so the result screen can say what was beaten
  run = { bossKills: 0, brutes: 0, skipped: 0, curse: SAVE.curse, best0: { ...SAVE.best }, dmg: {} };
  ledgerStart();   // 10l_ledger.js
  // march: start later, with the level a player would have there; start-level upgrade adds picks
  if (typeof heroStart === 'function') heroStart();
  const sw = duty ? 1 : startWaveOf(); run.test = !duty && isTest(); run.free = run.test || sw > marchWaves().at(-1); dutyStart();   // 10n_duty.js
  areaSet(''); if (sw > 5) { if (run.test) areaSet(testArea()); else run.areaDue = 1; }   // begun past the first boss: the place first (06b_areas.js)
  let bonus = rk('startLv');
  if (sw > 1) { P.inv = 2.5; wave = sw - 1; run.skipped = sw - 1; bonus += estLevel(sw) - 1; }
  P.lv += bonus; pendingLv = bonus;
  if (run.test) { testApply(); run.names = testNames(); }   // the owner's account: level and cards as set up (10j_test.js), no card screens before the fight
  freeze = 0; slowT = 0; flashT = 0; hurtFlash = 0; overT = 0;
  banner = null; boss = null;
  if (dctx) dctx.clearRect(0, 0, decal.width, decal.height);
  cam.x = P.x; cam.y = P.y;
  nextWave();
}
