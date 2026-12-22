"use strict";
// ================================================================ game state
let state = 'title';
let P, enemies, parts, nums, ghosts, projs, orbs, fxs, gems, embers = [];
let pendingLv = 0, lvT = 0, lvUI = null, gemChain = 0, gemLastT = 0;
let run = { bossKills: 0, brutes: 0, skipped: 0, curse: 0 }, tally = null, shop = null, uiBtns = [];
let booms = [], pools = [], shots = [], cloneQ = [], ringQ = [], chests = [], chestUI = null, goldT = 0;

// ================================================================ meta progression (blood crystals, saved in localStorage)
const SAVE_KEY = 'crimsonReaper.save.v1';
const defSave = () => ({ blood: 0, up: {}, best: { wave: 0, score: 0, combo: 0 }, curse: 0, startWave: 1, totals: { runs: 0, bosses: 0, brutes: 0, kills: 0 }, chars: { reaper: true }, char: 'reaper', opt: { nums: 0, fx: 0, vol: 0, music: 0, shake: 0 } });
function loadSave() {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s) { const d = defSave(); return { ...d, ...s, best: { ...d.best, ...s.best }, totals: { ...d.totals, ...s.totals }, up: s.up || {}, chars: { reaper: true, ...s.chars }, opt: { ...d.opt, ...s.opt } }; } } catch (e) {}
  return defSave();
}
let SAVE = loadSave();
function persist() { if (SIM) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) {} }
const fmtPct = v => Math.round(v * 100) + '%';
// 5th-wave boss: one name for the banner, the boss bar and any other text (the playable '망령 기사' is a different character)
const BOSS_NAME = '타락한 성기사';
// shop upgrades ('단계' on screen). per = effect per step; fmt(total) = '<name> <value>' (the shop row drops the name and shows the value);
// desc = one plain line on how it works (shop detail panel). Price: see upPrice.
const UPG = [
  { id: 'dmg', col: 0, name: '공격력', max: 10, base: 20, per: 0.04, fmt: v => `공격력 +${fmtPct(v)}`,
    desc: '모든 공격과 기술의 피해 증가' },
  { id: 'crit', col: 0, name: '치명타 확률', max: 10, base: 30, per: 0.02, fmt: v => `치명타 확률 +${fmtPct(v)}`,
    desc: '기본 치명타 확률 15%에 더함' },
  { id: 'critDmg', col: 0, name: '치명타 피해', max: 10, base: 30, per: 0.1, fmt: v => `치명타 피해 +${fmtPct(v)}`,
    desc: '기본 치명타 피해 180%에 더함' },
  { id: 'aspd', col: 0, name: '공격 속도', max: 8, base: 30, per: 0.03, fmt: v => `공격 속도 +${fmtPct(v)}`,
    desc: '베기 동작이 빨라짐 (카드와 합쳐 최대 +60%)' },
  { id: 'heat', col: 0, name: '연타 피해', max: 5, base: 40, per: 0.004, fmt: v => `연타 피해 +${fmtPct(v * 10)}`,
    desc: '연타 100마다 이만큼 피해 증가 (카드와 합쳐 최대 +60%)' },
  { id: 'spc', col: 0, name: '필살기 피해', max: 5, base: 30, per: 0.08, fmt: v => `필살기 피해 +${fmtPct(v)}`,
    desc: '필살기(L) 베기의 피해 증가' },
  { id: 'boss', col: 0, name: '보스·엘리트 피해', max: 5, base: 40, per: 0.05, fmt: v => `보스·엘리트 피해 +${fmtPct(v)}`,
    desc: '보스와 엘리트(머리 위에 체력 막대가 보이는 큰 적)에게 주는 피해 증가' },
  { id: 'overcrit', col: 0, name: '이중 치명타', max: 1, base: 1000, per: 1, req: [8],
    fmt: v => `이중 치명타 ${v ? '보유' : '없음'}`,
    desc: '치명타 확률이 100%를 넘으면 넘은 만큼의 확률로 치명타 피해가 한 번 더 곱해짐' },
  { id: 'hp', col: 1, name: '최대 체력', max: 10, base: 20, per: 8, fmt: v => `최대 체력 +${v}`,
    desc: '기본 체력 100에 더함' },
  { id: 'regen', col: 1, name: '체력 재생', max: 5, base: 30, per: 0.3, fmt: v => `체력 재생 10초마다 +${Math.round(v * 10)}`,
    desc: '전투 중 10초마다 이만큼 체력 회복' },
  { id: 'armor', col: 1, name: '방어', max: 5, base: 30, per: 4, fmt: v => `방어 +${v}`,
    desc: '받는 피해 감소 (방어 4: -7%, 방어 20: -29%)' },
  { id: 'dashCd', col: 1, name: '대시 쿨타임', max: 4, base: 40, per: 0.05, fmt: v => `대시 쿨타임 ${v ? '-' + fmtPct(v) : '0%'}`,
    desc: '대시(K)를 더 자주 사용' },
  { id: 'revive', col: 1, name: '부활', max: 2, base: 800, per: 1, req: [5, 10], fmt: v => `부활 ${v}회`,
    desc: '한 판에 이 횟수만큼, 쓰러지면 체력 절반으로 다시 일어나 주변 적을 밀쳐 냄' },
  { id: 'xp', col: 2, name: '경험치', max: 10, base: 20, per: 0.05, fmt: v => `경험치 +${fmtPct(v)}`,
    desc: '경험치 구슬에서 얻는 경험치 증가' },
  { id: 'magnet', col: 2, name: '줍기 반경', max: 5, base: 20, per: 0.15, fmt: v => `줍기 반경 +${fmtPct(v)}`,
    desc: '경험치 구슬을 더 멀리서 끌어옴' },
  { id: 'greed', col: 2, name: '탐욕', max: 10, base: 30, per: 0.06, fmt: v => `혈정 +${fmtPct(v)}`,
    desc: '판이 끝날 때 받는 혈정 증가' },
  { id: 'luck', col: 2, name: '행운', max: 10, base: 30, per: 1, fmt: v => `행운 +${v * LUCK_STEP}%`,
    desc: '레벨업 카드가 고급 이상 등급으로 나올 확률 증가' },
  { id: 'startLv', col: 2, name: '시작 카드', max: 3, base: 200, per: 1, fmt: v => `시작 카드 ${v}장`,
    desc: '판을 시작하자마자 레벨업 카드를 이 장수만큼 고름' },
  { id: 'gauge', col: 2, name: '시작 필살 게이지', max: 5, base: 40, per: 0.2, fmt: v => `시작 필살 게이지 ${fmtPct(v)}`,
    desc: '판을 시작할 때 필살 게이지가 이만큼 차 있음' },
  { id: 'choices', col: 3, name: '카드 선택지', max: 1, base: 1000, per: 1, req: [8], fmt: v => `레벨업 카드 ${3 + v}장`,
    desc: '레벨업 때 카드가 3장 대신 4장 나옴' },
  { id: 'reroll', col: 3, name: '다시 뽑기', max: 5, base: 50, per: 1, fmt: v => `다시 뽑기 ${v}회`,
    desc: '레벨업 화면에서 R 을 누르면 카드를 모두 새로 뽑음 · 판마다 이 횟수만큼' },
  { id: 'banish', col: 3, name: '지우기', max: 5, base: 50, per: 1, fmt: v => `지우기 ${v}회`,
    desc: '레벨업 화면에서 Q 를 두 번 누르면 고른 카드가 새 카드로 바뀌고, 이번 판에는 다시 나오지 않음 · 판마다 이 횟수만큼' },
  { id: 'skip', col: 3, name: '건너뛰기', max: 3, base: 30, per: 1, fmt: v => `건너뛰기 ${v}회`,
    desc: '레벨업 화면에서 E 를 두 번 누르면 카드 대신 체력 20 회복 · 판마다 이 횟수만큼' },
  { id: 'march', col: 3, name: '시작 웨이브', max: 3, base: 300, per: 1, req: [10, 15, 20], fmt: v => v ? `웨이브 ${[1, 4, 7, 11][v]}까지 선택` : '없음',
    desc: '타이틀의 출격에서 A/D 로 시작 웨이브를 고름 · 건너뛴 웨이브의 혈정은 절반' },
  { id: 'curse', col: 3, name: '저주', max: 5, free: true, per: 1, fmt: v => v ? `적 +${v * 10}% · 혈정 +${v * 15}%` : '저주 없음',
    desc: '단계마다 적의 체력과 수 +10%, 경험치 +10%, 혈정 +15% · 무료이며 언제든 바꿀 수 있음' },
];
const UPG_BY = Object.fromEntries(UPG.map(u => [u.id, u]));
const rk = id => id === 'curse' ? SAVE.curse : SAVE.up[id] || 0;
const M = id => rk(id) * UPG_BY[id].per;
// price of step k (0-based) = base × UP_MULT[k]. Step to step: ×2.0, ×3.0, ×2.7, ×2.3, ×1.9, ×1.7, ×1.6, ×1.5, ×1.4 (20 → 40 → 120 → 320).
// Was base × (1 + 1.3·k + 0.5·k³): the 2nd step already cost ×2.8 the 1st (20 → 55 → 150), which read as a wall right after
// the first purchase. The 2nd step is much cheaper, the 3rd and 4th a little; from the 5th step on the totals match the old curve
// (all steps bought: 3 steps ×9 base (was ×11.4), 5 steps ×61 (×68), 7 steps ×248 (×255), 10 steps ×1,074 (×1,081)).
// simCampaign, 40 campaigns of 20 runs, only this change against HEAD: runs 1-5 / 6-10 / 11-20 die at wave 7.2 / 12.3 / 15.7
// (was 6.6 / 11.8 / 14.9). A smoother ×2.0, ×2.7, ×2.6 … curve gave 8.1 / 13.0 / 16.3, too big a jump.
const UP_MULT = [1, 2, 6, 16, 36, 70, 116.8, 181.6, 267.4, 377.2];
const nicePrice = x => x < 100 ? Math.round(x / 5) * 5 : x < 1000 ? Math.round(x / 10) * 10 : Math.round(x / 50) * 50;
const upPrice = (u, r) => nicePrice(u.base * (UP_MULT[r] || UP_MULT[UP_MULT.length - 1] * 1.4 ** (r - UP_MULT.length + 1)));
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
const cam = { x: ARENA.w / 2, y: ARENA.h / 2, shake: 0, zoom: 1.25, zoomKick: 0 };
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
const CHARS = [
  { id: 'reaper', name: '진홍의 사신', price: 0, ready: true, traits: ['균형형 · 가장 다루기 쉬움', '체력 100', '치명타 확률 15%'],
    cond: () => true, condTxt: () => '' },
  { id: 'berserker', name: '혈랑 광전사', price: 500, ready: !!ATLAS.bz_idle, map: sheetMap('bz'), scale: 1, portrait: ['bz_idle', 0, 1.6], traits: ['공격 속도 +25%', '최대 체력 -30%', '체력이 낮을수록 공격력 증가'],
    cond: () => SAVE.best.combo >= 100, condTxt: () => `최고 연타 ${Math.min(100, SAVE.best.combo)}/100`,
    mod: p => { p.st.aspd += 0.25; p.maxHp = p.hp = Math.round(p.maxHp * 0.7); p.lowHpDmg = 0.6; } },
  { id: 'gravekeeper', name: '묘지기', price: 800, ready: !!ATLAS.gk_idle, map: sheetMap('gk'), scale: 1, portrait: ['gk_idle', 0, 1.6], traits: ['넉백·공격 범위 +30%', '이동 속도 -15%', '3타가 땅을 내리쳐 주변 적을 띄움'],
    cond: () => SAVE.totals.brutes >= 100, condTxt: () => `엘리트 처치 ${Math.min(100, SAVE.totals.brutes)}/100`,
    mod: p => { p.st.kb += 0.3; p.st.area += 0.3; p.st.spd -= 0.15; p.quake = true; } },
  { id: 'dancer', name: '그림자 무희', price: 1200, ready: !!ATLAS.dn_idle, map: sheetMap('dn'), scale: 1, portrait: ['dn_idle', 0, 1.6], traits: ['치명타 확률 +15%', '대시를 연속 2번 사용', '최대 체력 -20%'],
    cond: () => SAVE.best.wave >= 15, condTxt: () => `최고 웨이브 ${Math.min(15, SAVE.best.wave)}/15`,
    mod: p => { p.st.crit += 0.15; p.dash2 = true; p.maxHp = p.hp = Math.round(p.maxHp * 0.8); } },
  { id: 'knight', name: '망령 기사', price: 2000, ready: true, traits: ['방어 +10', '대시로 지나간 적에게 피해 18', '3타 돌진 거리 1.7배'],
    cond: () => SAVE.totals.bosses >= 10, condTxt: () => `보스 처치 ${Math.min(10, SAVE.totals.bosses)}/10`,
    mod: p => { p.st.armor += 10; p.dashSlash = 18; p.lungeMul = 1.7; },
    ...(ATLAS.kn_idle ? { map: sheetMap('kn'), scale: 1, portrait: ['kn_idle', 0, 1.6] } : { scale: 0.6, portrait: ['knight_walk', 0, 0.95], map: (an, fi) => {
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
    st: { dmg: M('dmg'), aspd: M('aspd'), crit: M('crit'), critDmg: M('critDmg'), hp: 0, spd: 0, area: 0, comboT: 0, heat: M('heat'), steal: 0, armor: M('armor'), magnet: M('magnet'), xp: M('xp'), rage: 0, kb: 0 },
    // shop upgrades that are not level-up stats
    spc: M('spc'), bossDmg: M('boss'), regen: M('regen'), dashMul: 1 - M('dashCd'), revives: rk('revive'), overcrit: rk('overcrit') > 0,
    luck: rk('luck'), choices: 3 + rk('choices'), rerolls: rk('reroll'), banishes: rk('banish'), skips: rk('skip'), banned: {},
    sk: {}, skOrder: [], dashCd2: 0, dashHit: null, boltT: 1, thornT: 3,
    char: CHAR_BY[SAVE.char] && CHAR_BY[SAVE.char].ready && SAVE.chars[SAVE.char] ? SAVE.char : 'reaper',
    dashSlash: 0, lungeMul: 1, lowHpDmg: 0, dash2: false,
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
  run = { bossKills: 0, brutes: 0, skipped: 0, curse: SAVE.curse, best0: { ...SAVE.best } };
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
