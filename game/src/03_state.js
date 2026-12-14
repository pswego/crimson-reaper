"use strict";
// ================================================================ game state
let state = 'title';
let P, enemies, parts, nums, ghosts, projs, orbs, fxs, gems, embers = [];
let pendingLv = 0, lvT = 0, lvUI = null, gemChain = 0, gemLastT = 0;
let run = { bossKills: 0, brutes: 0, skipped: 0, curse: 0 }, tally = null, shop = null, uiBtns = [];
let booms = [], pools = [], shots = [], cloneQ = [], ringQ = [], chests = [], chestUI = null, goldT = 0;

// ================================================================ meta progression (blood crystals, saved in localStorage)
const SAVE_KEY = 'crimsonReaper.save.v1';
const defSave = () => ({ blood: 0, up: {}, best: { wave: 0, score: 0, combo: 0 }, curse: 0, startWave: 1, totals: { runs: 0, bosses: 0, brutes: 0, kills: 0 }, chars: { reaper: true }, char: 'reaper', opt: { nums: 0, fx: 0, vol: 0, shake: 0 } });
function loadSave() {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s) { const d = defSave(); return { ...d, ...s, best: { ...d.best, ...s.best }, totals: { ...d.totals, ...s.totals }, up: s.up || {}, chars: { reaper: true, ...s.chars }, opt: { ...d.opt, ...s.opt } }; } } catch (e) {}
  return defSave();
}
let SAVE = loadSave();
function persist() { if (SIM) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) {} }
const fmtPct = (v, d = 0) => (v * 100).toFixed(d) + '%';
// per = effect per rank; price of rank k (0-based) = base × (k+1)^BAL.priceExp (2.4)
const UPG = [
  { id: 'dmg', col: 0, name: '공격력', max: 10, base: 20, per: 0.04, fmt: v => `공격력 +${fmtPct(v)}` },
  { id: 'crit', col: 0, name: '크리 확률', max: 10, base: 25, per: 0.015, fmt: v => `크리 확률 +${fmtPct(v, 1)}p` },
  { id: 'critDmg', col: 0, name: '크리 데미지', max: 10, base: 25, per: 0.1, fmt: v => `크리 데미지 +${fmtPct(v)}p` },
  { id: 'aspd', col: 0, name: '공격 속도', max: 8, base: 30, per: 0.03, fmt: v => `공격 속도 +${fmtPct(v)}` },
  { id: 'heat', col: 0, name: '콤보 데미지', max: 5, base: 40, per: 0.003, fmt: v => `콤보 10당 피해 +${fmtPct(v, 1)}` },
  { id: 'spc', col: 0, name: '필살기 피해', max: 5, base: 30, per: 0.08, fmt: v => `필살기 피해 +${fmtPct(v)}` },
  { id: 'boss', col: 0, name: '보스·엘리트 피해', max: 5, base: 35, per: 0.05, fmt: v => `보스·브루트 피해 +${fmtPct(v)}` },
  { id: 'overcrit', col: 0, name: '오버크리 해금', max: 1, base: 1500, per: 1, req: [8], fmt: v => v ? '100% 넘는 크리 → 2중 크리' : '크리 100% 초과분이 2중 크리로' },
  { id: 'hp', col: 1, name: '최대 체력', max: 10, base: 15, per: 8, fmt: v => `최대 체력 +${v}` },
  { id: 'regen', col: 1, name: '체력 재생', max: 5, base: 30, per: 0.2, fmt: v => `초당 HP +${v.toFixed(1)}` },
  { id: 'armor', col: 1, name: '철갑', max: 5, base: 30, per: 3, fmt: v => `방어 +${v} (피해 감소)` },
  { id: 'dashCd', col: 1, name: '대시 쿨타임', max: 4, base: 40, per: 0.05, fmt: v => `대시 쿨타임 -${fmtPct(v)}` },
  { id: 'revive', col: 1, name: '부활', max: 2, base: 800, per: 1, req: [5, 10], fmt: v => `판마다 부활 ${v}회` },
  { id: 'xp', col: 2, name: '경험치', max: 10, base: 20, per: 0.05, fmt: v => `경험치 +${fmtPct(v)}` },
  { id: 'magnet', col: 2, name: '줍기 반경', max: 5, base: 15, per: 0.15, fmt: v => `줍기 반경 +${fmtPct(v)}` },
  { id: 'greed', col: 2, name: '탐욕', max: 10, base: 25, per: 0.06, fmt: v => `혈정 획득 +${fmtPct(v)}` },
  { id: 'luck', col: 2, name: '행운', max: 10, base: 30, per: 1, fmt: v => `행운 +${v} (카드 등급↑)` },
  { id: 'startLv', col: 2, name: '시작 레벨', max: 3, base: 200, per: 1, fmt: v => `시작할 때 카드 ${v}장` },
  { id: 'gauge', col: 2, name: '시작 게이지', max: 5, base: 40, per: 0.2, fmt: v => `SP ${fmtPct(v)} 차서 시작` },
  { id: 'choices', col: 3, name: '카드 선택지', max: 1, base: 1200, per: 1, req: [8], fmt: v => `카드 ${3 + v}장 중 선택` },
  { id: 'reroll', col: 3, name: '리롤', max: 5, base: 60, per: 1, fmt: v => `판마다 리롤 ${v}회 [R]` },
  { id: 'banish', col: 3, name: '지우기', max: 5, base: 50, per: 1, fmt: v => `판마다 지우기 ${v}회 [Q]` },
  { id: 'skip', col: 3, name: '건너뛰기', max: 3, base: 30, per: 1, fmt: v => `건너뛰기 ${v}회, HP 20 [E]` },
  { id: 'march', col: 3, name: '진군', max: 3, base: 300, per: 1, req: [10, 15, 20], fmt: v => `시작 웨이브 ${[1, 4, 7, 11][v]}까지 선택` },
  { id: 'curse', col: 3, name: '저주', max: 5, free: true, per: 1, fmt: v => v ? `적 +${v * 10}% · 혈정 +${v * 15}%` : '적 강화 없음' },
];
const UPG_BY = Object.fromEntries(UPG.map(u => [u.id, u]));
const rk = id => id === 'curse' ? SAVE.curse : SAVE.up[id] || 0;
const M = id => rk(id) * UPG_BY[id].per;
const upPrice = (u, r) => Math.round(u.base * Math.pow(r + 1, BAL.priceExp));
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
  { id: 'reaper', name: '진홍의 사신', price: 0, ready: true, traits: ['균형형', '기본 캐릭터'],
    cond: () => true, condTxt: () => '' },
  { id: 'berserker', name: '혈랑 광전사', price: 1000, ready: !!ATLAS.bz_idle, map: sheetMap('bz'), scale: 1, portrait: ['bz_idle', 0, 1.6], traits: ['공속 +25%', '체력 -30%', '체력이 낮을수록 공격력 증가'],
    cond: () => SAVE.best.combo >= 100, condTxt: () => `최고 콤보 ${Math.min(100, SAVE.best.combo)}/100`,
    mod: p => { p.st.aspd += 0.25; p.maxHp = p.hp = Math.round(p.maxHp * 0.7); p.lowHpDmg = 0.6; } },
  { id: 'gravekeeper', name: '묘지기', price: 1500, ready: !!ATLAS.gk_idle, map: sheetMap('gk'), scale: 1, portrait: ['gk_idle', 0, 1.6], traits: ['넉백·범위 +30%', '이속 -15%', '3타가 지진'],
    cond: () => SAVE.totals.brutes >= 100, condTxt: () => `브루트 처치 ${Math.min(100, SAVE.totals.brutes)}/100`,
    mod: p => { p.st.kb += 0.3; p.st.area += 0.3; p.st.spd -= 0.15; p.quake = true; } },
  { id: 'dancer', name: '그림자 무희', price: 2500, ready: !!ATLAS.dn_idle, map: sheetMap('dn'), scale: 1, portrait: ['dn_idle', 0, 1.6], traits: ['크리 +15%p', '대시 2회 충전', '체력 -20%'],
    cond: () => SAVE.best.wave >= 15, condTxt: () => `최고 웨이브 ${Math.min(15, SAVE.best.wave)}/15`,
    mod: p => { p.st.crit += 0.15; p.dash2 = true; p.maxHp = p.hp = Math.round(p.maxHp * 0.8); } },
  { id: 'knight', name: '망령 기사', price: 5000, ready: true, traits: ['철갑 +10', '돌진 베기: 대시가 적을 벤다', '3타가 긴 돌진 베기'],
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
  run = { bossKills: 0, brutes: 0, skipped: 0, curse: SAVE.curse };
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
