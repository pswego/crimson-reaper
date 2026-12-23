"use strict";
// ================================================================ game state
let state = 'title';
let P, enemies, parts, nums, ghosts, projs, orbs, fxs, gems, embers = [];
let pendingLv = 0, lvT = 0, lvUI = null, gemChain = 0, gemLastT = 0;
let run = { bossKills: 0, brutes: 0, skipped: 0, curse: 0 }, tally = null, shop = null, uiBtns = [];
let booms = [], pools = [], shots = [], cloneQ = [], ringQ = [], chests = [], chestUI = null, goldT = 0;

// ================================================================ meta progression (blood crystals, saved in localStorage)
const SAVE_KEY = 'crimsonReaper.save.v1';
const defSave = () => ({ blood: 0, up: {}, upV: 2, best: { wave: 0, score: 0, combo: 0, winCurse: -1, winChars: {} }, curse: 0, startWave: 1, totals: { runs: 0, bosses: 0, brutes: 0, kills: 0, wins: 0, evos: 0, ghoulC: 0, batX: 0, cleanBoss: 0 }, chars: { reaper: true }, char: 'reaper', ach: {}, opt: { nums: 0, fx: 0, vol: 0, music: 0, shake: 0, flash: 0 } });
function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (s) {
      const d = defSave(), o = { ...d, ...s, best: { ...d.best, ...s.best }, totals: { ...d.totals, ...s.totals }, up: s.up || {}, chars: { reaper: true, ...s.chars }, opt: { ...d.opt, ...s.opt } };
      // saves from before the win rule (no best.winCurse): the curse step chosen then stays open
      if (!s.best || s.best.winCurse == null) o.curseKeep = s.curse || 0;
      o.curse = Math.min(o.curse || 0, curseMaxOf(o));
      // magnet and luck left the shop on 2026-12-22 (audit G-10) before any save with upV had shipped
      for (const id of ['magnet', 'luck']) delete o.up[id];
      return s.upV ? o : refundOldShop(o);
    }
  } catch (e) {}
  return defSave();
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
let SAVE = loadSave();
const curseMax = () => curseMaxOf(SAVE);
function persist() { if (SIM) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) {} }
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
  { id: 'dmg', col: 0, name: '공격력', max: 8, per: 0.05, cost: [25, 80, 200, 450, 950, 1400, 2000, 2700], fmt: v => `공격력 +${fmtPct(v)}`,
    desc: '모든 공격과 기술의 피해가 증가한다.' },
  { id: 'crit', col: 0, name: '치명타 확률', max: 4, per: 0.05, cost: [60, 560, 1100, 2000], fmt: v => `치명타 확률 +${fmtPct(v)}`,
    desc: '공격과 기술이 치명타로 적중할 확률이 증가한다.' },
  { id: 'critDmg', col: 0, name: '치명타 피해', max: 5, per: 0.2, cost: [30, 110, 450, 1100, 1800], fmt: v => `치명타 피해 +${fmtPct(v)}`,
    desc: '치명타 적중 시 피해 배율이 증가한다.' },
  { id: 'aspd', col: 0, name: '공격 속도', max: 5, per: 0.05, cost: [45, 340, 700, 1200, 2000], fmt: v => `공격 속도 +${fmtPct(v)}`,
    desc: '기본 공격 속도가 증가한다. 단, 레벨 업 카드를 포함해 최대 +60%까지만 적용된다.' },
  { id: 'heat', col: 0, name: '콤보 피해', max: 4, per: 0.005, cost: [45, 280, 650, 1100], fmt: v => `콤보 피해 +${fmtPct(v * 10)}`,
    desc: '콤보 100당 모든 피해가 증가한다(최대 +60%).' },
  { id: 'spc', col: 0, name: '필살기 피해', max: 4, per: 0.1, cost: [30, 170, 650, 1100], fmt: v => `필살기 피해 +${fmtPct(v)}`,
    desc: '필살기 사용 중 주는 피해가 증가한다.' },
  { id: 'boss', col: 0, name: '엘리트 피해', max: 3, per: 0.1, cost: [100, 480, 1100], fmt: v => `엘리트 피해 +${fmtPct(v)}`,
    desc: '엘리트와 보스에게 주는 피해가 증가한다.' },
  { id: 'overcrit', col: 0, name: '이중 치명타', max: 1, per: 1, cost: [1500], req: [8],
    fmt: v => `이중 치명타 ${v ? '보유' : '없음'}`,
    desc: '치명타 확률이 100%를 넘으면 초과한 만큼의 확률로 치명타 배율이 한 번 더 곱해진다.' },
  { id: 'hp', col: 1, name: '최대 체력', max: 8, per: 10, cost: [20, 70, 180, 420, 900, 1300, 1800, 2400], fmt: v => `최대 체력 +${v}`,
    desc: '최대 체력이 증가한다.' },
  { id: 'regen', col: 1, name: '체력 재생', max: 3, per: 0.5, cost: [100, 450, 1000], fmt: v => `체력 재생 10초마다 +${Math.round(v * 10)}`,
    desc: '전투 중 체력이 서서히 회복된다.' },
  { id: 'dashHit', col: 1, name: '대시 베기', max: 3, per: 10, cost: [120, 450, 1000], fmt: v => v ? `대시 베기 피해 ${v}` : '없음',
    desc: '대시 경로에 닿은 모든 적에게 피해를 준다.' },
  { id: 'armor', col: 1, name: '방어력', max: 5, per: 4, cost: [30, 100, 250, 700, 1200], fmt: v => `방어력 +${v}`,
    desc: '받는 피해가 감소하며 방어력 50일 때 받는 피해가 50% 줄어든다.' },
  { id: 'dashCd', col: 1, name: '대시 쿨타임', max: 2, per: 0.1, cost: [150, 600], fmt: v => `대시 쿨타임 ${v ? '-' + fmtPct(v) : '0%'}`,
    desc: '' },
  { id: 'revive', col: 1, name: '부활', max: 2, per: 1, cost: [800, 1600], req: [5, 10], fmt: v => `부활 ${v}회`,
    desc: '체력이 0이 되면 최대 체력의 50%로 부활해 주변 적을 밀쳐 내고 2.2초 동안 무적이 된다.' },
  { id: 'xp', col: 2, name: '경험치', max: 5, per: 0.1, cost: [30, 110, 400, 1100, 1800], fmt: v => `경험치 +${fmtPct(v)}`,
    desc: '경험치 구슬로 얻는 경험치가 증가한다.' },
  { id: 'comboKeep', col: 2, name: '콤보 유지', max: 3, per: 0.36, cost: [40, 220, 600], fmt: v => `콤보 유지 시간 +${fmtPct(v / 2.4)}`,
    desc: '' },
  { id: 'greed', col: 2, name: '탐욕', max: 6, per: 0.1, cost: [60, 320, 650, 1100, 1700, 2500], fmt: v => `혈정 +${fmtPct(v)}`,
    desc: '판 종료 시 정산되는 혈정이 증가한다.' },
  { id: 'third', col: 2, name: '3타 위력', max: 4, per: 0.15, cost: [80, 400, 900, 1600], fmt: v => `3타 피해 +${fmtPct(v)}`,
    desc: '3타 적중 시 주는 피해가 증가한다.' },
  { id: 'startLv', col: 2, name: '시작 카드', max: 3, per: 1, cost: [200, 500, 1200], fmt: v => `시작 카드 ${v}장`,
    desc: '판 시작 시 레벨 업 카드를 먼저 받는다.' },
  { id: 'gauge', col: 2, name: '시작 필살기 게이지', max: 4, per: 0.25, cost: [35, 200, 500, 950], fmt: v => `시작 필살기 게이지 ${fmtPct(v)}`,
    desc: '판 시작 시 필살기 게이지가 채워진 상태로 출격한다.' },
  { id: 'choices', col: 3, name: '카드 선택지', max: 1, per: 1, cost: [1200], req: [8], fmt: v => `레벨 업 카드 ${3 + v}장`,
    desc: '레벨 업 시 카드가 4장 나온다.' },
  { id: 'reroll', col: 3, name: '다시 뽑기', max: 4, per: 1, cost: [60, 200, 450, 900], fmt: v => `다시 뽑기 ${v}회`,
    desc: '판마다 이 횟수만큼 레벨 업 카드를 모두 다시 뽑는다.' },
  { id: 'banish', col: 3, name: '지우기', max: 3, per: 1, cost: [60, 250, 550], fmt: v => `지우기 ${v}회`,
    desc: '판마다 이 횟수만큼 레벨 업 카드 하나를 그 판의 후보에서 제외한다.' },
  { id: 'skip', col: 3, name: '건너뛰기', max: 3, per: 1, cost: [40, 100, 300], fmt: v => `건너뛰기 ${v}회`,
    desc: '판마다 이 횟수만큼 카드 대신 체력을 20 회복한다.' },
  { id: 'march', col: 3, name: '시작 웨이브', max: 3, per: 1, cost: [300, 700, 1800], req: [10, 15, 20], fmt: v => v ? `최대 웨이브 ${[1, 4, 7, 11][v]}` : '없음',
    desc: '출격 시 시작 웨이브를 고른다. 단, 건너뛴 웨이브의 혈정은 절반만 정산된다.' },
  { id: 'curse', col: 3, name: '저주', max: 5, free: true, per: 1, fmt: v => v ? `적 +${v * 10}%, 혈정 +${v * 15}%` : '꺼짐',
    desc: '단계마다 적의 체력과 수가 10%, 획득 경험치가 10%, 정산 혈정이 15% 증가한다.' },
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
const sheetMap = pre => (an, fi) => {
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
const CHARS = [
  { id: 'reaper', name: '사신', price: 0, ready: true, traits: ['체력 100', '치명타 확률 15%'],
    cond: () => true, condTxt: () => '' },
  { id: 'berserker', name: '광전사', price: 500, ready: !!ATLAS.bz_idle, map: sheetMap('bz'), scale: 1, portrait: ['bz_idle', 0, PORTRAIT_S], traits: ['잃은 체력 10%당 피해 +10%', '최대 체력 -30%'],
    cond: () => SAVE.best.combo >= 100, condTxt: () => `콤보 100 달성 (${Math.min(100, SAVE.best.combo)}/100)`,
    mod: p => { p.maxHp = p.hp = Math.round(p.maxHp * 0.7); p.lowHpDmg = 1; } },
  { id: 'gravekeeper', name: '묘지기', price: 800, ready: !!ATLAS.gk_idle, map: sheetMap('gk'), scale: 1, portrait: ['gk_idle', 0, PORTRAIT_S], traits: ['3타 시 지면을 내리쳐 주변 적 띄우기', '넉백 거리 +100%'],
    cond: () => SAVE.totals.brutes >= 100, condTxt: () => `엘리트 100마리 처치 (${Math.min(100, SAVE.totals.brutes)}/100)`,
    mod: p => { p.st.kb += 1; p.quake = true; } },
  { id: 'dancer', name: '칼춤꾼', price: 1200, ready: !!ATLAS.dn_idle, map: sheetMap('dn'), scale: 1, portrait: ['dn_idle', 0, PORTRAIT_S], traits: ['대시 2회 충전', '치명타 확률 30%'],
    cond: () => SAVE.best.wave >= 15, condTxt: () => `웨이브 15 도달 (${Math.min(15, SAVE.best.wave)}/15)`,
    mod: p => { p.st.crit += 0.15; p.dash2 = true; } },
  { id: 'knight', name: '흑기사', price: 2000, ready: true, traits: ['받는 피해 -25%', '대시 경로의 적에게 피해 20'],
    cond: () => SAVE.totals.bosses >= 10, condTxt: () => `보스 10마리 처치 (${Math.min(10, SAVE.totals.bosses)}/10)`,
    mod: p => { p.hurtMul = 0.75; p.dashSlash += 20; },
    ...(ATLAS.kn_idle ? { map: sheetMap('kn'), scale: 1, portrait: ['kn_idle', 0, PORTRAIT_S] } : { scale: 0.6, portrait: ['knight_walk', 0, 0.95], map: (an, fi) => {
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
    state: 'idle', anim: 'idle', fi: 0, ft: 0,
    def: null, step: 0, buf: 0, sbuf: 0, lungeT: 0, lungeV: 0, ax: 1, ay: 0, sinceHit: 0, hitDone: false,
    dashT: 0, dashCd: 0, dashMax: 1, atkLock: 0, spcCd: 0, dx: 1, dy: 0, inv: 0, ghostT: 0, dustT: 0, hurtT: 0, deathT: 0,
    lv: 1, xp: 0, stealCd: 0, cnt: {},
    st: { dmg: M('dmg'), aspd: M('aspd'), crit: M('crit'), critDmg: M('critDmg'), hp: 0, spd: 0, area: 0, comboT: M('comboKeep'), heat: M('heat'), steal: 0, armor: M('armor'), magnet: 0, xp: M('xp'), rage: 0, kb: 0 },
    // shop upgrades that are not level-up stats
    spc: M('spc'), bossDmg: M('boss'), regen: M('regen'), third: M('third'), dashMul: 1 - M('dashCd'), revives: rk('revive'), overcrit: rk('overcrit') > 0,
    choices: 3 + rk('choices'), rerolls: rk('reroll'), banishes: rk('banish'), skips: rk('skip'), banned: {},
    sk: {}, skOrder: [], dashCd2: 0, dashHit: null, boltT: 1, thornT: 3,
    char: CHAR_BY[SAVE.char] && CHAR_BY[SAVE.char].ready && SAVE.chars[SAVE.char] ? SAVE.char : 'reaper',
    dashSlash: M('dashHit'), hurtMul: 1, lowHpDmg: 0, dash2: false,
  };
  const c = CHAR_BY[p.char];
  if (c.mod) c.mod(p);
  p.hpLag = p.hp;
  return p;
}
function resetGame() {
  P = newPlayer();
  enemies = []; parts = []; nums = []; ghosts = []; projs = []; orbs = []; fxs = []; gems = [];
  pendingLv = 0; lvT = 0; lvUI = null; gemChain = 0; tally = null;
  booms = []; pools = []; shots = []; cloneQ = []; ringQ = []; chests = []; chestUI = null; goldT = 0;
  wave = 0; kills = 0; score = 0; combo = 0; comboT = 0; comboPop = 0; bestCombo = 0;
  // best0: the records before this run, so the result screen can say what was beaten
  run = { bossKills: 0, brutes: 0, skipped: 0, curse: SAVE.curse, best0: { ...SAVE.best }, dmg: {} };
  // march: start later, with the level a player would have there; start-level upgrade adds picks
  const sw = Math.min(SAVE.startWave || 1, marchWaves().at(-1));
  let bonus = rk('startLv');
  if (sw > 1) { wave = sw - 1; run.skipped = sw - 1; bonus += estLevel(sw) - 1; }
  P.lv += bonus; pendingLv = bonus;
  freeze = 0; slowT = 0; flashT = 0; hurtFlash = 0; overT = 0;
  banner = null; boss = null;
  if (dctx) dctx.clearRect(0, 0, decal.width, decal.height);
  cam.x = P.x; cam.y = P.y;
  nextWave();
}
