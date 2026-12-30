"use strict";
// ================================================================ elites with a name (docs/design/team-1-run.md 2-2, 2026-12-29)
// One in the second and one in the fourth wave of every five, from wave 7 on: an enemy that can be waited for, with one trick of its own
// and a sure gift. The second wave's brings a stat card for the skill nearest to its evolution, the fourth wave's the relic written on
// the card of the place (06b_areas.js, 07c_relics.js). Ordinary elites stay nameless: a hundred of them come by before wave 20.
// The tricks lay the same shapes on the floor as the bosses' (05b_bosses.js zone, addHaz), so the picture, the hit test and the
// bot's dodge need nothing new. A heavy blow before the shape goes off stops it, at most once in NICK.poise seconds
// hp: 240 up to wave 9, 390 from wave 14 on: at full weight the first two ended one first run in ten
const NICK = { from: 7, hp: w => 240 + 30 * clamp(w - 9, 0, 5), less: 8, at: 1.4, cd: 4.5, first: 2, poise: 5, orb: 15, haste: 1.25, hasteR: 240, rise: 0.4, lie: 1.2 };
const NICKS = [
  { id: 'butcher', type: 'ghoul', area: 'meat', name: '고기 써는 맏이', say: '앞을 공격한 뒤 곧바로 뒤쪽도 공격합니다.', col: '#c02a30' },
  { id: 'spark', type: 'ghoulC', area: 'forge', name: '불똥 튀는 견습공', say: '지나간 자리에 불이 남아 잠시 후 폭발합니다.', col: '#e86a1a' },
  { id: 'early', type: 'bat', area: 'clock', name: '늘 일찍 오는 박쥐', say: '주변 적의 이동 속도가 증가합니다.', col: '#dba463' },
  { id: 'stay', type: 'ghoul', area: 'gallows', name: '퇴근 못 한 구울', say: '쓰러지면 체력을 회복하고 한 번 부활합니다.', col: '#6d88b0' },
  { id: 'clerk', type: 'skull', area: 'files', name: '줄 긋는 서기', say: '바닥에 선을 긋고 그 위를 칼로 내려쳐 피해를 줍니다.', col: '#20b0a4' },
  { id: 'sigh', type: 'ghoul', area: '', name: '한숨 쉬는 구울', say: '숨을 들이쉬어 플레이어를 끌어당깁니다.', col: '#6a9a3a' },
];
const NICK_BY = Object.fromEntries(NICKS.map(n => [n.id, n]));
const nickWave = w => w >= NICK.from && (w % 5 === 2 || w % 5 === 4);
// reach: how near the player has to be. cast lays the shapes and returns how long he is busy with it
const NICK_ACT = {
  butcher: { reach: 240, cast(e) {
    const a = aimP(e), w = 0.7; look(e, a); wind(e, w);
    zone(e, sFan(e.x, e.y, a, 170, 0.7), w, w, 1, { shake: 6, then: () => { shove(e, a, 180); startRec(e, 0.3); } });
    zone(e, sFan(e.x, e.y, a + Math.PI, 170, 0.7), w + 0.5, 0.6, 1, { shake: 6, then: () => { e.face = -e.face; startRec(e, 0.45); } });
    return w + 0.5;
  } },
  // the band he ran down goes off half a second later: do not chase him along it
  spark: { reach: 420, cast(e) {
    const a = aimP(e), w = 0.6, x = e.x, y = e.y; look(e, a); wind(e, w); e.wkind = 'charge';
    addHaz('run', e, w, w, 1, { body: e, spd: 900, front: 0, s: sBeam(x, y, a, 360, 30), then: h => { startRec(e, 0.6); zone(e, h.s, 0.5, 0.5, 0.8, { shake: 5 }); } });
    return w + 0.5;
  } },
  early: { tick(e) { nickHaste = e; } },
  stay: {},
  clerk: { reach: 560, cast(e) {
    const w = 0.9, line = (t, d) => zone(e, sBeam(e.x, e.y, aimP(e), 620, 26), t, d, 1, { shake: 5, from: e.x, aim: h => { const a = aimP(e); look(e, a); h.s = sBeam(e.x, e.y, a, 620, 26); } });
    wind(e, w); line(w, w); line(w + 0.55, 0.55); return w + 0.6;
  } },
  sigh: { reach: 250, cast(e) { wind(e, 1); zone(e, sDisc(e.x, e.y, 130), 1, 1, 1, { pull: 90, pullR: 260, shake: 8, then: () => startRec(e, 0.5) }); return 1.05; } },
};
let nickHaste = null;
// who comes in this wave: the place's own in the fourth, in the second whoever has stayed away the longest
function nickPick(w) {
  const seen = run.nickAt || {}, own = areaNow() && NICKS.find(n => n.area === run.area);
  if (w % 5 === 4 && own) return own;
  const l = NICKS.filter(n => n !== own), at = Math.min(...l.map(n => seen[n.id] || 0));
  return pick(l.filter(n => (seen[n.id] || 0) === at));
}
// at the start of a wave (nextWave) and while it runs (updateWaves). He comes even if everyone else is already dead
function nickRoll() {
  nickHaste = null; run.nickSay = null; run.nickDue = nickWave(wave);
  if (run.nickDue) toSpawn = Math.max(6, toSpawn - NICK.less);
}
function nickCome(alive) {
  if (run.nickSay && (!banner || banner.thin)) { banner = { text: run.nickSay.name, sub: run.nickSay.say, t: 0, dur: 3, thin: true }; run.nickSay = null; }   // once the wave's own banner has gone
  if (!run.nickDue || waveT < NICK.at && (alive || toSpawn > 0)) return;
  run.nickDue = false; const n = nickPick(wave), [x, y] = edgeSpot(); run.nickAt = { ...run.nickAt, [n.id]: wave };
  const e = spawnEnemy(n.type, x, y); e.hp = e.maxHp = NICK.hp(wave) * hpCurve(wave) * (1 + 0.1 * run.curse) * AR.hp;
  Object.assign(e, { nick: n, elite: true, gift: wave % 5 === 4 ? 'relic' : 'card', nCd: NICK.first, steps: [], busy: 0, dmg: Math.round(e.dmg * 1.5) });
  e.r *= 1.3; e.hgt *= 1.3; e.mass *= 2.4; e.speed *= 1.1; e.score *= 10;
  if (!SIM) { nickArt(n); run.nickSay = n; SFX.roar(x); }
}
// true: busy with the trick, nothing else moves him
function nickTick(e, dt) {
  const A = NICK_ACT[e.nick.id] || {}; if (A.tick) A.tick(e);
  if (e.busy > 0) { e.busy -= dt; e.atk = Math.max(0, e.atk - dt); return true; }
  if (A.cast && (e.nCd -= dt) <= 0 && gDist(e.x, e.y, P.x, P.y) < A.reach) { e.nCd = NICK.cd; e.busy = A.cast(e); return true; }
  return false;
}
function nickStagger(e, big) {
  if (!big || e.poise > time) return;
  e.poise = time + NICK.poise; haz = haz.filter(h => h.own !== e || h.done);
  if (e.busy > 0) e.nCd = Math.max(e.nCd, 2.5);
  e.busy = e.atk = e.rec = e.dash = 0; e.stun = Math.max(e.stun, 0.5); if (e.me) { e.steps = []; e.pose = null; }
}
// the one who cannot go home: down for a moment, then up again with part of his health
function nickRises(e) {
  if (!e.nick || e.nick.id !== 'stay' || e.rose) return false;
  e.rose = true; e.hp = e.maxHp * NICK.rise; e.lieT = NICK.lie; e.busy = e.atk = e.rec = e.dash = 0; e.stun = NICK.lie; e.kx = e.ky = 0;
  if (!SIM) nums.push({ x: e.x, y: e.y - e.hgt - 20, txt: '아직 퇴근 못 함', life: 1.2, max: 1.2, vy: -30, size: 15, col: '#b3b9d1' });
  return true;
}
const nickLie = e => { const p = 1 - e.lieT / NICK.lie; return p < 0.4 ? p / 0.4 : p > 0.7 ? (1 - p) / 0.3 : 1; };   // how far down he is
function nickFell(e) {
  if (e.me) return boneFell(e);   // 10m_bones.js
  if (nickHaste === e) nickHaste = null;
  haz = haz.filter(h => h.own !== e); run.nicks = (run.nicks || 0) + 1;
  if (NICK_BY[e.nick.id]) SAVE.totals['n_' + e.nick.id] = (SAVE.totals['n_' + e.nick.id] || 0) + 1;
  orbs.push({ x: e.x, y: e.y, z: 20, vz: 300, life: 15, heal: NICK.orb });
  if (e.gift === 'stone') { stoneAdd('job', JOB.chiefStone(wave), P.x, P.y - 165); return; }   // 05e_shifts.js
  giftDrop(e.x, e.y, e.gift === 'relic' ? relicNext() || nickCard(4) : nickCard(2));
}
// a card for the owned skill that is nearest to its evolution and still short of it, otherwise one of the place's three
function nickCard(r) {
  const open = c => c && !P.banned[c.id] && !(c.cap != null && P.st[c.id] >= c.cap - 1e-9), of = id => CARDS.find(c => c.id === id);
  const sk = SKILLS.filter(s => P.sk[s.id] && !P.sk[s.id].evo && (P.cnt[s.evoCard] || 0) < 3 && open(of(s.evoCard))).sort((a, b) => P.sk[b.id].lv + 2 * (P.cnt[b.evoCard] || 0) - P.sk[a.id].lv - 2 * (P.cnt[a.evoCard] || 0))[0];
  const c = sk ? of(sk.evoCard) : pick(((areaNow() || {}).cards || []).map(of).filter(open)) || pick(CARDS.filter(open));
  return { kind: 'card', c, r, sk };
}
// ---- the gift: lies a moment, then flies to the hero, so there is nothing to go and look for
let gifts = [];
function giftDrop(x, y, g) { if (g) gifts.push({ ...g, x, y, z: 20, vz: 420, t: 0 }); }
function giftTick(dt) {
  for (const g of gifts) {
    g.t += dt; g.vz -= 1100 * dt; g.z = Math.max(26, g.z + g.vz * dt);
    if (g.t < 0.6) continue;
    const dx = P.x - g.x, dy = P.y - g.y, d = Math.hypot(dx, dy) || 1, v = Math.min(d, (520 + (g.t - 0.6) * 900) * dt); g.x += dx / d * v; g.y += dy / d * v;
    if (d < 34) { g.done = true; giftTake(g); }
  }
  gifts = gifts.filter(g => !g.done);
}
function giftTake(g) {
  let sub;
  if (g.kind === 'relic') { relicTake(g.k); sub = g.k.txt; }
  else {
    applyCard({ c: g.c, kind: 'stat', r: g.r }); sub = g.c.fmt(g.c.t[g.r]);
    if (g.sk) sub += `, ${g.sk.evoName} 재료 ${Math.min(3, P.cnt[g.c.id])}/3`;
  }
  if (SIM) return;
  banner = { text: g.kind === 'relic' ? g.k.name : g.c.name, sub, t: 0, dur: 3.2, thin: true };
  SFX.card(g.kind === 'relic' ? 4 : 3); fxStar(P.x, P.y - 50, 80, g.kind === 'relic' ? '#ffd541' : RAR[g.r].col);
}
function drawGift(g) {
  const col = g.kind === 'relic' ? PAL.flame : RAR[g.r].col, y = g.y - g.z;
  pxEllipse(g.x, g.y, 16, 6, 'rgba(0,0,0,0.4)', ATLAS_PX);
  ctx.globalCompositeOperation = 'lighter'; pxEllipse(g.x, y, blink(5) ? 36 : 32, blink(5) ? 36 : 32, 'rgba(219,164,99,0.22)', ATLAS_PX); ctx.globalCompositeOperation = 'source-over';
  if (g.kind === 'relic') keepIcon(g.k, g.x, y, 40); else drawIcon(g.c.id, g.c.ic, g.x, y, 40, col);
}
// ---- his looks: the base sheet recoloured onto a small page of its own the first time he comes (like the damage digits, 02_sprites.js)
function nickArt(n) {
  const pre = 'nk_' + n.id; if (ATLAS[pre + '_walk'] || !ready) return;
  const list = Object.keys(ATLAS).filter(a => a.startsWith(n.type + '_') && !a.includes('@')), fr = list.flatMap(a => ATLAS[a].map((f, i) => ({ a, i, f, w: Math.round(f[2] / texOf(f)), h: Math.round(f[3] / texOf(f)) })));
  const cw = Math.max(...fr.map(q => q.w)) + 2, ch = Math.max(...fr.map(q => q.h)) + 2, cols = 8, c = document.createElement('canvas'), page = atlasImg.length;
  c.width = cw * cols; c.height = ch * Math.ceil(fr.length / cols);
  const g = c.getContext('2d'), put = () => fr.forEach((q, k) => g.drawImage(atlasImg[pageOf(q.f)], q.f[0], q.f[1], q.w, q.h, k % cols * cw, (k / cols | 0) * ch, q.w, q.h));
  put(); g.globalCompositeOperation = 'color'; g.globalAlpha = 0.5; g.fillStyle = n.col; g.fillRect(0, 0, c.width, c.height);
  g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in';
  const m = document.createElement('canvas'); m.width = c.width; m.height = c.height; const mg = m.getContext('2d');
  fr.forEach((q, k) => mg.drawImage(atlasImg[pageOf(q.f)], q.f[0], q.f[1], q.w, q.h, k % cols * cw, (k / cols | 0) * ch, q.w, q.h)); g.drawImage(m, 0, 0);
  fr.forEach((q, k) => { const nm = pre + q.a.slice(n.type.length), f = q.f; (ATLAS[nm] = ATLAS[nm] || [])[q.i] = [k % cols * cw, (k / cols | 0) * ch, f[2], f[3], f[4], f[5], page, texOf(f)]; });
  atlasImg.push(c);
}
const nickSkin = (an, e) => { const nm = 'nk_' + e.nick.id + an.slice(an.indexOf('_')); return ATLAS[nm] ? nm : an; };
// his name over the health bar, in screen space
function drawNickNames() {
  for (const e of enemies) {
    if (!e.nick || e.dead) continue;
    const [x, y] = toScreen(e.x, e.y - e.z - e.hgt - 24); if (x < 0 || x > W || y < 10 || y > H || inRects(hudRects(), x, y, 14)) continue;
    setFont(12, 700); ptext(e.nick.name, x, y, PAL.flame, { align: 'center', out: PAL.ink });
  }
}
