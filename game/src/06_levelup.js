"use strict";
// ================================================================ level-up system (experience orbs '경험치 구슬', cards)
const RAR = [
  // rarity colours from the sprite palette: ash, ghost teal, steel blue, fire gold, blood red (no saturated purple)
  { name: '일반', col: '#b4b4b4', glow: '180,180,180', p: 66 },
  { name: '고급', col: '#20d6c7', glow: '32,214,199', p: 22 },
  { name: '희귀', col: '#8b93af', glow: '139,147,175', p: 9 },
  { name: '영웅', col: '#ffd541', glow: '255,213,65', p: 2.6 },
  { name: '전설', col: '#df3e23', glow: '223,62,35', p: 0.4 },
];
// t = the card's value at each rarity (common, uncommon, rare, epic, legendary): every card has its own row, like
// Brotato's item tiers, instead of one multiplier for all cards. cap = most the stat can reach, ic = text glyph if the icon sheet is missing.
// lab + val(v) = the effect line ("공격력" "+8%"). Under it every stat card shows one number line in one form,
// '현재 A, 최대 B' (tot(total) = how the total reads, default val; base = the stat already has a value before any card),
// then note = a short plain description when there is room.
const pc = v => Math.round(v * 100) + '%';
const CARDS = [
  { id: 'dmg', name: '백정의 칼', ic: '⚔', t: [0.05, 0.10, 0.15, 0.20, 0.30], lab: '공격력', val: v => `+${pc(v)}` },
  { id: 'aspd', name: '칼바람', ic: '≫', t: [0.04, 0.05, 0.10, 0.15, 0.20], cap: 0.6, lab: '공격 속도', val: v => `+${pc(v)}` },
  { id: 'crit', name: '급소 찌르기', ic: '◎', t: [0.03, 0.04, 0.05, 0.10, 0.15], lab: '치명타 확률', val: v => `+${pc(v)}`, tot: t => pc(0.15 + t), base: true },
  { id: 'critDmg', name: '충혈된 눈', ic: '✸', t: [0.20, 0.25, 0.35, 0.45, 0.60], lab: '치명타 피해', val: v => `+${pc(v)}`, tot: t => pc(1.8 + t), base: true },
  { id: 'hp', name: '소 심장', ic: '♥', t: [15, 20, 25, 30, 45], lab: '최대 체력', val: v => `+${Math.round(v)}`, tot: t => String(Math.round(P.maxHp - P.st.hp + t)), base: true, note: '늘어난 만큼 체력도 찹니다.' },
  { id: 'spd', name: '깃털 장화', ic: '➤', t: [0.05, 0.08, 0.12, 0.20, 0.30], cap: 0.5, lab: '이동 속도', val: v => `+${pc(v)}` },
  { id: 'area', name: '공격 범위', ic: '◠', t: [0.05, 0.10, 0.20, 0.25, 0.35], cap: 0.8, lab: '공격 범위', val: v => `+${pc(v)}`, note: '기술과 무기 능력도 넓어집니다.' },
  { id: 'comboT', name: '모래시계', ic: '♪', t: [0.36, 0.48, 0.6, 0.72, 1.08], cap: 3, lab: '콤보 유지 시간', val: v => `+${Math.round(v / 2.4 * 100)}%` },
  { id: 'heat', name: '불붙은 해골', ic: '♨', t: [0.010, 0.015, 0.020, 0.025, 0.035], lab: '콤보 피해', val: v => `+${pc(v * 10)}`, note: '콤보 100마다 늘고 60%까지 오릅니다.' },
  { id: 'steal', name: '송곳니 빨대', ic: '✚', t: [0.02, 0.03, 0.04, 0.05, 0.10], cap: 0.15, lab: '흡혈 확률', val: v => `+${pc(v)}`, note: '때릴 때 이 확률로 체력이 1 찹니다.' },
  { id: 'armor', name: '사슬 방패', ic: '⛨', t: [5, 10, 15, 20, 30], lab: '방어력', val: v => `+${Math.round(v)}`, totLab: '받는 피해', tot: t => `-${Math.round(t / (t + 50) * 100)}%` },
  { id: 'magnet', name: '말굽 자석', ic: '◉', t: [0.20, 0.25, 0.35, 0.45, 0.70], cap: 2, lab: '획득 범위', val: v => `+${pc(v)}` },
  { id: 'xp', name: '제3의 눈', ic: '✦', t: [0.05, 0.10, 0.15, 0.20, 0.35], lab: '경험치 획득량', val: v => `+${pc(v)}` },
  { id: 'rage', name: '움켜쥔 주먹', ic: '⚡', t: [0.10, 0.15, 0.20, 0.25, 0.35], cap: 1, lab: '필살기 게이지 획득량', val: v => `+${pc(v)}` },
  { id: 'kb', name: '묵직한 일격', ic: '✺', t: [0.15, 0.20, 0.25, 0.35, 0.50], lab: '넉백 거리', val: v => `+${pc(v)}` },
];
for (const c of CARDS) c.fmt = v => `${c.lab} ${c.val(v)}`;
const needXp = L => Math.round(0.35 * L * L + 5.25 * L - 0.6);
const comboMax = () => 2.4 + P.st.comboT;
const GEMV = { ghoul: 1, bat: 1, skull: 2, ghoulC: 2, batX: 2, brute: 8, knight: 60 };
// blood gems (only the magnet pickup still uses drawGem; the experience orbs are drawn in 11_render.js drawXpOrb)
const GEMT = [
  { c: ['#f5a097', '#df3e23', '#73172d'] },
  { c: ['#f5a097', '#e86a73', '#b4202a'] },
  { c: ['#f5a097', '#b4202a', '#73172d'] },
  { c: ['#fef3c0', '#ffd541', '#bb7547'] },
];
const gemTier = v => v >= 60 ? 3 : v >= 8 ? 2 : v >= 2 ? 1 : 0;
let gemSprites = null;
// small pixel crystals, one pixel per texel (drawn at the world texel size)
function makeGemSprites() {
  const rows = PIXMAPS.crystal;
  gemSprites = GEMT.map(({ c: [H, M, D] }) => {
    const c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length;
    const g = c.getContext('2d'), pal = { o: '#060608', H, L: H, M, D };
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(i, j, 1, 1); } }));
    return c;
  });
}
function dropGems(e) {
  const v = (GEMV[e.type] || 1) * (e.elite ? 12 * AR.drop : 1) * mixXp();
  gems.push({ x: e.x + rand(-10, 10), y: e.y + rand(-6, 6), z: 10, vz: rand(160, 280), vx: rand(-70, 70), vy: rand(-35, 35), v, tier: gemTier(v), age: 0, sp: 0 });
  // 1%: magnet, pulls every orb on the floor
  if (!e.boss && Math.random() < 0.01) gems.push({ x: e.x, y: e.y, z: 10, vz: 300, vx: 0, vy: 0, v: 0, mag: true, age: 0, sp: 0 });
}
function gainXp(v) {
  const p = P;
  p.xp += v * (1 + p.st.xp + 0.1 * run.curse) * AR.xp;
  let n = 0;
  while (p.xp >= needXp(p.lv)) { p.xp -= needXp(p.lv); p.lv++; n++; }
  if (!n) return;
  pendingLv += n;
  if (lvT > 0 || lvUI) return;
  lvT = 0.4;
  slowT = Math.max(slowT, 0.4); slowScale = Math.min(slowScale, 0.15); flashT = Math.max(flashT, 0.12);
  SFX.lvl();
  spawnFx('fx_ring', p.x, p.y, 1, 0.45, 2.6, { rt: true });
  parts.push({ t: 'glow', x: p.x, y: p.y - 60, r: 200, life: 0.4, max: 0.4, c: '255,200,60' });
  // shove nearby enemies back so the player gets a breath after the cards
  for (const e of enemies) {
    if (e.dead) continue;
    const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
    if (d < 240) { e.kx = dx / d * 700 / e.mass; e.ky = dy / d * 500 / e.mass; e.stun = Math.max(e.stun, 0.3); }
  }
}
function updateGems(dt) {
  const R = 90 * (1 + P.st.magnet);
  for (const g of gems) {
    g.age += dt;
    if (g.z > 0 || g.vz > 0) {
      g.vz -= 900 * dt; g.z += g.vz * dt; g.x += g.vx * dt; g.y += g.vy * dt;
      if (g.z <= 0) { g.z = 0; g.vz = g.vz < -120 ? -g.vz * 0.35 : 0; g.vx *= 0.5; g.vy *= 0.5; }
    }
    if (state !== 'play' || g.age < 0.3) continue;
    const dx = P.x - g.x, dy = P.y - 20 - g.y, d = Math.hypot(dx, dy * 1.2) || 1;
    if (g.pull || d < R) {
      g.sp = Math.min(1600, (g.sp || 220) + 2600 * dt);
      const m = Math.min(d, g.sp * dt);
      g.x += dx / d * m; g.y += dy / d * m;
    }
    if (d < 26) {
      g.dead = true;
      if (g.mag) {
        for (const o of gems) o.pull = true;
        SFX.orb(); flashT = Math.max(flashT, 0.08);
        parts.push({ t: 'glow', x: P.x, y: P.y - 50, r: 260, life: 0.5, max: 0.5, c: '255,30,60' });
        continue;
      }
      gemChain = time - gemLastT < 0.6 ? gemChain + 1 : 0; gemLastT = time;
      SFX.gem(gemChain); relPin();
      gainXp(g.v);
    }
  }
  gems = gems.filter(g => !g.dead);
  // too many on the floor: fold the oldest 60 into one crystal
  if (gems.length > 300) {
    const old = gems.splice(0, 60), v = old.reduce((s, g) => s + g.v, 0);
    gems.push({ x: old[0].x, y: old[0].y, z: 0, vz: 0, vx: 0, vy: 0, v, tier: gemTier(v), age: 1, sp: 0, pull: old.some(g => g.pull) });
  }
}
function drawGem(g) {
  const T = ATLAS_PX, bob = (((time * 4 + g.x * 0.01) | 0) % 2) * T, y = g.y - g.z - 10 - bob;
  pxEllipse(g.x, g.y, 7, 2.5, 'rgba(0,0,0,0.35)', T);
  if (g.mag) {
    // flat red halo that switches between two sizes
    ctx.globalCompositeOperation = 'lighter';
    pxEllipse(g.x, y, blink(5) ? 28 : 24, blink(5) ? 28 : 24, 'rgba(223,62,35,0.25)', T);
    ctx.globalCompositeOperation = 'source-over';
    if (ATLAS.it_magnet) { drawA(atlasImg, 'it_magnet', 0, g.x, y, 1); return; }
    ctx.lineWidth = 6; ctx.strokeStyle = '#1a0008'; ctx.beginPath(); ctx.arc(g.x, y, 13, Math.PI * 0.15, Math.PI * 0.85, true); ctx.stroke();
    ctx.lineWidth = 4; ctx.strokeStyle = '#ff3355'; ctx.stroke();
    return;
  }
  const s = gemSprites[g.tier], w = s.width * T, h = s.height * T;
  ctx.drawImage(s, Math.round((g.x - w / 2) / T) * T, Math.round((y - h / 2) / T) * T, w, h);
}
function rollRarity() {
  let r = Math.random() * 100;
  for (let i = 0; i < RAR.length; i++) { const p = RAR[i].p; if (r < p) return i; r -= p; }
  return 0;
}
function rollCards(n = P.choices || 3, keep = []) {
  const taken = new Set(keep.map(k => k.c.id));
  const stats = CARDS.filter(c => !taken.has(c.id) && !P.banned[c.id] && !(c.cap != null && P.st[c.id] >= c.cap - 1e-9)).map(c => ({ c, kind: 'stat' }));
  // skills: new ones while a slot is free (6 max), otherwise only upgrades of owned ones
  const free = P.skOrder.length < 6;
  const skills = SKILLS.filter(s => !taken.has(s.id) && !P.banned[s.id] && (P.sk[s.id] ? P.sk[s.id].lv < 5 : free)).map(c => ({ c, kind: 'skill' }));
  // a card dealt on the last screen and not picked comes back at REPEAT_W of the usual weight (a first player saw the
  // same unpicked skill three screens in a row)
  const wOf = e => P.lastDealt && P.lastDealt.has(e.c.id) ? REPEAT_W : 1;
  const out = [], take = arr => {
    let r = Math.random() * arr.reduce((t, e) => t + wOf(e), 0), i = 0;
    while (i < arr.length - 1 && (r -= wOf(arr[i])) > 0) i++;
    return arr.splice(i, 1)[0];
  };
  if (skills.length && !keep.some(k => k.kind === 'skill')) out.push(take(skills));   // at least one skill card
  // one card of the place the run is in (06b_areas.js), unless there is one among those kept
  const A = areaNow(), here = A ? stats.filter(e => A.cards.includes(e.c.id)) : [];
  if (here.length && out.length < n && !keep.some(k => A.cards.includes(k.c.id) && !P.banned[k.c.id])) { const e = take(here); e.here = true; stats.splice(stats.indexOf(e), 1); out.push(e); }
  const all = stats.concat(skills);
  while (out.length < n && all.length) out.push(take(all));
  for (let i = out.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [out[i], out[j]] = [out[j], out[i]]; }
  P.lastDealt = new Set([...keep.map(k => k.c.id), ...out.map(e => e.c.id)]);
  // a skill the player doesn't have yet comes plain: no rarity, always Lv1 (Vampire Survivors' new weapons, audit 33)
  const rOf = e => e.kind !== 'skill' ? rollRarity() : P.sk[e.c.id] ? SKILL_RAR[rollRarity()] : 0;
  return out.map((e, i) => withView({ c: e.c, kind: e.kind, here: e.here, r: rOf(e), plain: e.kind === 'skill' && !P.sk[e.c.id], shown: false, at: 0.12 + i * 0.09 }));
}
const REPEAT_W = 0.3;
// owned skill cards: higher rarity = more levels at once. Only three steps exist (+1, +2, +3), so a skill card is common,
// rare or legendary: an uncommon roll counts as common and an epic one as rare (same odds of each gain as before,
// and no '고급' card that does exactly what the '일반' one does)
const SKILL_RAR = [0, 0, 2, 2, 4];
const skillGain = k => 1 + (k.r >= 4 ? 2 : k.r >= 2 ? 1 : 0);
const cardVal = k => k.c.t[k.r];
// everything a card shows, worked out once when it is dealt, so the card reads the same before and after the pick.
// desc = main effect (up to 2 lines); extra = small lines under it. The card body never goes past 4 lines (see cardRows).
function cardView(k) {
  const R = RAR[k.r], c = k.c, w = { extra: [] };
  if (k.kind === 'skill') {
    const own = P.sk[c.id], from = own ? own.lv : 0, to = Math.min(5, from + skillGain(k));
    // owned: both levels ('Lv3' alone read as 'needs Lv3'); a small pointer between them, not an arrow (C-32)
    w.tag = own ? `Lv${from} ▸ Lv${to}` : to > 1 ? `새 기술 Lv${to}` : '새 기술';
    w.tagCol = own ? PAL.blood : PAL.teal;
    const mate = !own && fusMate(c.id); if (mate) { w.tag = `합체 짝: ${mate.name}`; w.tagCol = PAL.candle0; }   // evolved, the two fuse (07d_fusions.js)
    w.head = k.plain ? '' : R.name;
    w.desc = c.desc(to);
    const card = CARDS.find(x => x.id === c.evoCard), cnt = Math.min(3, P.cnt[c.evoCard] || 0);
    // the stat card named here may not have been seen yet: its icon is drawn in front of its name
    w.evo = { name: c.evoName, card, cnt };
  } else {
    const v = cardVal(k), cur = P.st[c.id] || 0;
    w.tag = k.here && areaNow() ? `${areaNow().mat} 재료` : '능력치'; w.tagCol = k.here ? PAL.candle0 : PAL.iron;
    w.head = R.name;
    w.desc = c.fmt(v);
    // what the player has now ('현재 +8%', '현재 받는 피해 -14%') and the cap; the card's own line already says what it adds
    const tot = c.tot || c.val, has = c.base || cur > 1e-9;
    const nums = [has ? `현재 ${c.totLab ? c.totLab + ' ' : ''}${tot(cur)}` : '', c.cap != null ? `최대 ${c.val(c.cap)}` : ''].filter(Boolean);
    if (nums.length) w.extra.push({ t: nums.join(', '), col: '#d9c4cb', keep: 2 });
    if (c.note) w.extra.push({ t: c.note, col: '#a8949c', keep: 1 });
    // material for an owned skill's evolution: same form as the skill cards' line, with the count it moves to
    const ev = SKILLS.filter(s => s.evoCard === c.id && P.sk[s.id] && !P.sk[s.id].evo).sort((a, b) => P.sk[b.id].lv - P.sk[a.id].lv)[0];   // two skills may share a card
    if (ev) { const n0 = Math.min(3, P.cnt[c.id] || 0); w.extra.push({ pre: '', ic: ev, t: `${ev.name} 진화 재료`, col: '#e8c27a', keep: 3 }, { t: `이 카드 ${n0}/3장`, col: '#e8c27a', keep: 3 }); }
  }
  return w;
}
const withView = k => { k.view = cardView(k); return k; };
function applyCard(k) {
  if (P.lastDealt) P.lastDealt.delete(k.c.id);
  if (k.kind === 'skill') { addSkill(k.c.id, skillGain(k)); return; }
  const p = P, c = k.c, v = cardVal(k);
  p.st[c.id] = c.cap != null ? Math.min(c.cap, p.st[c.id] + v) : p.st[c.id] + v;
  // whole points only: a fractional max (rarity x1.3) showed as '126 / 125' (ceil of HP over round of max)
  if (c.id === 'hp') { const hv = Math.round(v); p.maxHp = Math.round(p.maxHp + hv); p.hp = Math.min(p.maxHp, p.hp + hv); }
  p.cnt[c.id] = (p.cnt[c.id] || 0) + 1;
}
// cover after a card window closes: 0.6s, or until a wind-up already aimed near the hero has gone off (the cards hid
// a brute's slam circle and it landed right after the pick: final player test, item 4), at most 1.5s
function afterWindowInv() {
  let t = 0.6;
  for (const e of enemies) if (!e.dead && e.atk > 0 && Math.hypot(e.x - P.x, (e.y - P.y) * 1.4) < 420) t = Math.max(t, e.atk + 0.15);
  return Math.min(1.5, t);
}
function openLevelUp() {
  state = 'levelup';
  lvUI = { cards: rollCards(), t: 0, sel: 1, picked: -1, pickT: 0, left: pendingLv, arm: -1, armSkip: false,
    lock: TOUCH.stick || Object.keys(TOUCH.btn).length ? 0.9 : 0.5 };   // a thumb that was on the stick comes down again where the first card is
}
// health from E skips, shown as '+20' over the player once the cards are gone (not on top of the level-up screen)
let lvHealShow = 0;
// confirm keys go through the shared guard (02b_ui.js okHit / gateInput) so an attack mash never picks a card.
// J (attack) and Z are never confirm keys in a menu: Enter / Space / click, or the card's number
const lvHit = (...ks) => typeof okHit === 'function' ? okHit(...ks) : hit(...ks);
const CW = 244, CH = 340, CG = 30, PICK_T = 0.62, ART_Y = 38, ART_H = 112;   // art window: top offset inside the card, height
function cardRect(i, n) {
  const x0 = W / 2 - (n * CW + (n - 1) * CG) / 2;
  return [x0 + i * (CW + CG), H / 2 - CH / 2 + 40];
}
function cardAt(x, y) {
  const n = lvUI.cards.length;
  for (let i = 0; i < n; i++) { const [cx, cy] = cardRect(i, n); if (x >= cx && x <= cx + CW && y >= cy && y <= cy + CH) return i; }
  return -1;
}
function updateLevelUp(dt) {
  const u = lvUI;
  u.t += dt;
  for (const k of u.cards) k.shine = (k.shine == null ? 9 : k.shine) + dt;
  if (u.burst) for (const b of u.burst) { b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= Math.exp(-3 * dt); b.vy = b.vy * Math.exp(-3 * dt) + 500 * dt; b.life -= dt; }
  u.cards.forEach(k => {
    if (!k.shown && u.t > k.at + 0.15) { k.shown = true; SFX.card(k.r); if (k.r >= 3) flashT = Math.max(flashT, 0.15); }
  });
  if (u.picked >= 0) {
    u.pickT += dt; if (hit('KeyL', 'KeyC', 'Mouse2')) u.spc = true;   // the ultimate pressed while the card flies off goes out with the first frame of play
    if (u.pickT > PICK_T) {
      if (pendingLv > 0) { lvUI = { cards: rollCards(), t: 0.15, sel: 1, picked: -1, pickT: 0, left: pendingLv, arm: -1, armSkip: false }; if (typeof gateInput === 'function') gateInput(0.45); }
      else {
        lvUI = null; state = 'play'; P.inv = Math.max(P.inv, afterWindowInv()); P.buf = 0; P.sbuf = u.spc ? 0.3 : 0;
        if (lvHealShow > 0) { nums.push({ x: P.x, y: P.y - 130, v: '+' + Math.round(lvHealShow), heal: true, life: 0.9, max: 0.9, vy: -120 }); lvHealShow = 0; }
      }
    }
    return;
  }
  const n = u.cards.length, hv = cardAt(mx, my), prevSel = u.sel;
  if (mouseMoved && hv >= 0) u.sel = hv;
  // short lock so mashing attack through a level-up doesn't pick a card blind
  // (a number key says which card: nobody mashes those)
  if (u.t < (u.lock || 0.5) && !(u.t > 0.2 && u.cards.some((k, i) => keys['Digit' + (i + 1)] || keys['Numpad' + (i + 1)]))) return;
  if (hit('KeyA', 'ArrowLeft')) u.sel = (u.sel + n - 1) % n;
  if (hit('KeyD', 'ArrowRight')) u.sel = (u.sel + 1) % n;
  if (u.sel !== prevSel) { u.cards[u.sel].shine = 0; SFX.hover(); u.arm = -1; u.armSkip = false; }
  let pick = -1;
  for (let i = 0; i < n; i++) if (hit('Digit' + (i + 1), 'Numpad' + (i + 1))) pick = i;
  if (lvHit('Enter', 'NumpadEnter', 'Space')) pick = u.sel;
  const b = clickedBtn();
  if (!b && hv >= 0 && lvHit('Mouse0')) pick = hv;
  if ((hit('KeyR') || b === 'reroll') && P.rerolls > 0 && !u.gift) {
    P.rerolls--; u.cards = rollCards(); u.t = 0.12; u.lock = 0.5; u.arm = -1; u.armSkip = false; u.cards.forEach(k => k.at += 0.12); SFX.whoosh(); SFX.card(1);
    return;
  }
  // erase takes two presses on the same card: the first marks it, the second removes it from this run
  if ((hit('KeyQ') || b === 'banish') && P.banishes > 0 && u.cards.length > 1 && !u.gift) {
    if (u.arm !== u.sel) { u.arm = u.sel; u.armSkip = false; SFX.hover(); return; }
    const k = u.cards[u.sel]; P.banned[k.c.id] = true; P.banishes--; u.arm = -1;
    const nw = rollCards(1, u.cards)[0];
    if (nw) { nw.at = u.t + 0.05; u.cards[u.sel] = nw; } else { u.cards.splice(u.sel, 1); u.sel = 0; }
    SFX.banish();
    return;
  }
  if (pick >= 0) { u.arm = -1; u.armSkip = false; }
  // skip also takes two presses (like erase): the first only arms it, so a finger slipping off W onto E costs nothing
  if ((hit('KeyE') || b === 'skip') && P.skips > 0 && !u.gift) {
    if (!u.armSkip) { u.armSkip = true; u.arm = -1; SFX.hover(); return; }
    const gain = Math.min(20, P.maxHp - P.hp);
    P.skips--; P.hp += gain; pendingLv--; u.armSkip = false;
    u.picked = u.cards.length; u.pickT = 0;
    if (gain > 0) lvHealShow += gain;
    SFX.orb();
    return;
  }
  if (pick >= 0) {
    u.picked = pick; u.sel = pick; u.pickT = 0;
    applyCard(u.cards[pick]); if (!u.gift) pendingLv--;
    SFX.pick(); if (u.cards[pick].r >= 3) SFX.card(u.cards[pick].r);
    // burst of rarity-coloured sparks from the chosen card (screen space)
    const [x, y] = cardRect(pick, n), R = RAR[u.cards[pick].r];
    u.burst = [];
    for (let i = 0; i < 46; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(160, 620);
      u.burst.push({ x: x + CW / 2, y: y + CH / 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, life: rand(0.4, 0.8), col: Math.random() < 0.4 ? '#ffffff' : R.col });
    }
  }
}
// word wrap that keeps a bracketed group '(보스 제외)' on one line
function wrapKeep(str, maxW) {
  const toks = [];
  for (const t of str.split(' ')) {
    const last = toks[toks.length - 1];
    if (last && last.includes('(') && !last.includes(')')) toks[toks.length - 1] = last + ' ' + t; else toks.push(t);
  }
  const lines = []; let cur = '';
  for (const t of toks) {
    const c = cur ? cur + ' ' + t : t;
    if (cur && ctx.measureText(c).width > maxW) { lines.push(cur); cur = t; } else cur = c;
  }
  if (cur) lines.push(cur);
  // no lone word on the last line ('+33%'): pull the previous line's last word down with it
  const n = lines.length;
  if (n > 1 && !lines[n - 1].includes(' ')) {
    const prev = lines[n - 2], cut = prev.lastIndexOf(' ');
    if (cut > 0) { const moved = prev.slice(cut + 1) + ' ' + lines[n - 1]; if (ctx.measureText(moved).width <= maxW) { lines[n - 2] = prev.slice(0, cut); lines[n - 1] = moved; } }
  }
  return lines;
}
// one fact per line: breaks at '\n' first, and only wraps a line that is still too wide
function descLines(str, maxW) {
  const out = [];
  for (const part of str.split('\n')) {
    if (ctx.measureText(part).width <= maxW) out.push(part);
    else out.push(...wrapKeep(part, maxW));
  }
  return out;
}
function fitText(str, x, y, size, maxW, col, weight = 800) {
  setFont(size, weight);
  while (size > 10 && ctx.measureText(str).width > maxW) { size--; setFont(size, weight); }
  text(str, x, y, size, col, 'center', weight, 4);
}
function drawLevelUp() {
  const u = lvUI;
  if (!u) return;
  const n = u.cards.length, out = u.picked >= 0 && u.pickT > 0.32;
  // backdrop: a flat dark veil
  ctx.fillStyle = 'rgba(6,6,8,0.72)'; ctx.fillRect(0, 0, W, H);
  if (out) return;
  // title: the word in the big pixel face, and how many level-ups are still waiting
  const word = u.gift ? '두고 간 기술' : '레벨 업!'; setFont(36, 700);
  const tw = ctx.measureText(word).width, more = u.left > 1 ? `×${u.left}` : '';
  setFont(24, 700); const mw = more ? ctx.measureText(more).width + 12 : 0;
  const tx = Math.round(W / 2 - (tw + mw) / 2);
  setFont(36, 700); ptext(word, tx, 118, PAL.flame, { out: PAL.ink, sh: PAL.candle0, k: 3 });
  if (more) { setFont(24, 700); ptext(more, tx + tw + 12, 118, PAL.candle, { out: PAL.ink }); }
  // the level, and what it did to the weapon's ability (10c_gacha.js traitUp)
  const lvN = P.lv - pendingLv + (u.picked >= 0 ? 0 : 1), lvT0 = u.gift ? '하나만 챙기기' : `레벨 ${lvN}`, upT = !u.gift && traitHurts(WPN.def) ? `무기 능력 피해 +${Math.round(TRAIT_LV * (lvN - 1) * 100)}%` : '';
  setFont(15, 400);
  const lw = ctx.measureText(lvT0).width, uw = upT ? ctx.measureText(upT).width + 18 : 0, lx = Math.round(W / 2 - (lw + uw) / 2);
  ptext(lvT0, lx, 152, PAL.bone, { sh: PAL.ink }); if (upT) ptext(upT, lx + lw + 18, 152, PAL.candle, { sh: PAL.ink });
  // cards
  setFont(15, 400); u.small = u.cards.some(k => cardRows(k, k.view || cardView(k)).some(r => { setFont(15, 400); return r.main && ctx.measureText(r.t).width > BODY_W; }));
  u.cards.forEach((k, i) => drawCard(u, k, i, n));
  // pick sparks: 4px squares
  if (u.burst) for (const b of u.burst) if (b.life > 0.15) box(px2(b.x) - 2, px2(b.y) - 2, 4, 4, b.col);
  // tools: reroll / banish / skip
  if (u.picked < 0 && !u.gift && (P.rerolls || P.banishes || P.skips || rk('reroll') + rk('banish') + rk('skip') > 0)) {
    const on = u.t > 0.5, bw = 250, by = cardRect(0, n)[1] + CH + 26;
    const armed = u.arm >= 0 && u.arm === u.sel, full = P.hp >= P.maxHp - 0.5;
    const K = k => TOUCH.on ? '' : k + '  ';
    uiButton('reroll', W / 2 - bw * 1.5 - 14, by, bw, 36, `${K('R')}다시 뽑기 ${P.rerolls}회`, on && P.rerolls > 0);
    uiButton('banish', W / 2 - bw / 2, by, bw, 36, armed ? `${K('Q')}지우기 확인` : `${K('Q')}지우기 ${P.banishes}회`, on && P.banishes > 0 && n > 1, null, armed);
    uiButton('skip', W / 2 + bw / 2 + 14, by, bw, 36, u.armSkip ? `${K('E')}건너뛰기 확인` : `${K('E')}건너뛰기 ${P.skips}회`, on && P.skips > 0, null, u.armSkip);
    // what the armed skip will do, under the buttons
    if (u.armSkip) { setFont(12, 700); ptext(full ? '체력이 이미 가득' : `카드 대신 체력 +${Math.round(Math.min(20, P.maxHp - P.hp))}`, W / 2, by + 58, full ? PAL.blood3 : PAL.moss, { align: 'center', sh: PAL.ink }); }
  }
  if (u.t > 0.5 && u.picked < 0) {
    const hints = [[n === 4 ? '1-4' : '1-3', '바로 선택'], ['A/D', '이동'], ['Enter', '선택']];
    if (!u.gift) { if (rk('reroll')) hints.push(['R', '다시 뽑기']); if (rk('banish')) hints.push(['Q', '지우기']); if (rk('skip')) hints.push(['E', '건너뛰기']); }
    hintRow(hints, W / 2, H - 26, 11);
  }
}
// one level-up card. Cards turn up one after another (the rarity sound plays then) but don't fly in, flip or tilt.
// The selected card rises 4px inside a bone-white outer frame; the picked card stays while the others go.
function drawCard(u, k, i, n) {
  if (u.t < k.at) return;
  if (u.picked >= 0 && u.picked !== i) return;
  const R = RAR[k.r];
  const [bx, by] = cardRect(i, n);
  const sel = u.sel === i && u.picked < 0, x0 = px2(bx), y0 = px2(by) - (sel || u.picked === i ? 4 : 0);
  ctx.save(); ctx.translate(x0 + CW / 2, y0 + CH / 2);
  drawCardFace(u, k, i, R, sel ? 1 : 0);
  // selection: a thick bone-white frame 6px outside the card (a gold frame looked like the '영웅' rarity band)
  if (sel) {
    const o = 6, X = -CW / 2 - o, Y = -CH / 2 - o, w = CW + 2 * o, h = CH + 2 * o;
    for (const [c, d] of [[PAL.ink, 0], [PAL.bone2, 2]]) {
      box(X + d, Y + d, w - 2 * d, 4, c); box(X + d, Y + h - 4 - d, w - 2 * d, 4, c);
      box(X + d, Y + d, 4, h - 2 * d, c); box(X + w - 4 - d, Y + d, 4, h - 2 * d, c);
    }
  }
  if (u.arm === i && u.picked < 0) {   // first Q press: mark the card that the second press will erase
    const on = blink(4);
    pframe(-CW / 2, -CH / 2, CW, CH, { edge: on ? PAL.blood2 : PAL.blood, hi: on ? PAL.blood3 : PAL.blood2, fill: 'rgba(0,0,0,0)' });
    const my0 = -CH / 2 + ART_Y + ART_H / 2;   // over the art window, clear of the text
    box(-CW / 2 + 16, my0 - 30, CW - 32, 62, PAL.ink);
    setFont(12, 700); ptext('다시 누르면 지우기', 0, my0 - 4, PAL.blood3, { align: 'center' });
    setFont(12, 400); ptext('이번 판에서 제외', 0, my0 + 18, PAL.bone, { align: 'center' });
  }
  ctx.restore();
}
function drawCardFace(u, k, i, R, hv) {
  const x0 = -CW / 2, y0 = -CH / 2;
  // frame: the band is always the rarity colour (selection is drawn outside it, see drawCard), then the stone face
  plate('card', x0, y0, CW, CH, { rank: k.r, at: [20, 53, 98], seed: 2 });
  for (const [a, b, q, e] of [[4, 4, CW - 8, 2], [4, CH - 6, CW - 8, 2], [4, 4, 2, CH - 8], [CW - 6, 4, 2, CH - 8]]) box(x0 + a, y0 + b, q, e, R.col);
  const w = k.view || cardView(k), ay = y0 + 40, ah = 106;
  setFont(12, 700); ptext(w.head, 0, y0 + 31, R.col, { align: 'center', sh: PAL.ink });
  if (k.kind === 'skill' && isSande() && CASTS[k.c.id]) { setFont(12, 700); ptext('질주 연계', 0, ay + 18, NEON[1], { align: 'center', sh: PAL.ink }); }
  pxEllipse(0, ay + ah - 14, 44, 6, 'rgba(0,0,0,0.6)'); drawIcon(k.c.id, k.c.ic, 0, ay + ah / 2 - 4, 96, '#fff');   // 24 texels at 4px (twice the 2px grid; 86 gave 3px: final audit, item 16)
  // the name on a cloth band that hangs over both edges
  const bw = CW + 12, by = y0 + 150; box(-bw / 2, by, bw, 42, PAL.ink); box(-bw / 2 + 2, by + 2, bw - 4, 36, RIB[k.r][0]); box(-bw / 2 + 2, by + 2, bw - 4, 2, RIB[k.r][1]); box(-bw / 2 + 2, by + 34, bw - 4, 4, RIB[k.r][2]); for (const s of [-1, 1]) { const e = s < 0 ? -bw / 2 : bw / 2 - 8; box(e, by + 42, 8, 4, PAL.ink); }
  let ns = 24; setFont(ns, 700); while (ns > 12 && ctx.measureText(k.c.name).width > CW - 20) setFont(ns = ns > 15 ? 15 : 12, 700);
  ptext(k.c.name, 0, by + (ns > 15 ? 29 : 25), PAL.bone2, { align: 'center', sh: PAL.ink });
  pill(w.tag, 0, by - 6, w.tagCol, 12);
  inkOn = true; cardBody(k, w, R); inkOn = false;
  // its key on a stud at the foot
  box(-14, CH / 2 - 26, 28, 24, PAL.ink); box(-12, CH / 2 - 24, 24, 18, hv ? PAL.candle : PAL.stone3); box(-12, CH / 2 - 8, 24, 2, hv ? PAL.candle0 : PAL.iron); setFont(15, 400); ptext(String(i + 1), 0, CH / 2 - 9, hv ? PAL.ink : PAL.bone2, { align: 'center' });
}
// cloth of the name band by rarity: face, lit, shade
const RIB = [['#3d3d3d', '#5d5d5d', '#272727'], ['#477d85', '#20d6c7', '#333941'], ['#4a5462', '#8b93af', '#333941'], ['#bb7547', '#ffd541', '#71413b'], ['#b4202a', '#df3e23', '#73172d']];
// card body under the name: the effect (1-2 lines, 3 small ones for the longest) and at most 4 lines in all.
// skills: effect + the evolution condition
// stats: effect + current total and cap + evolution material
const BODY_W = CW - 28;
function cardRows(k, w) {
  let ds = 16; setFont(ds, 700);
  let dl = descLines(w.desc, BODY_W);
  while (dl.length > 2 && ds > 12) { setFont(--ds, 700); dl = descLines(w.desc, BODY_W); }
  const rows = dl.slice(0, 3).map(t => ({ t, size: ds, weight: 700, main: true }));
  let extra = w.extra.slice();
  // evolution: two short lines, the skill's own level and the stat card's count, each with its subject
  // (one line 'Lv5 + [icon] 깃털 장화 1/3' left players unsure whose level and whose count it was)
  if (w.evo) { const col = w.evo.cnt >= 3 ? PAL.moss : PAL.candle; extra = [{ t: '진화: 이 기술 Lv5와 카드 3장', col, keep: 3 }, { pre: '', ic: w.evo.card, t: `${w.evo.card.name} 카드 ${w.evo.cnt}/3장`, col, keep: 3 }]; }
  // too many lines: drop the least useful extra line (keep = priority), and keep the rest in their order
  while (Math.min(rows.length, 2) + extra.length > 4) { let lo = 0; extra.forEach((e, j) => { if ((e.keep || 0) < (extra[lo].keep || 0)) lo = j; }); extra.splice(lo, 1); }
  return rows.concat(extra.map(e => ({ ...e, size: 13, weight: 600 })));
}
function cardBody(k, w, R) {
  const rows = cardRows(k, w), mains = rows.filter(r => r.main); setFont(15, 400); const FS = lvUI && lvUI.small || mains.length > 2 || mains.some(r => ctx.measureText(r.t).width > BODY_W) ? 12 : 15;   // one size for all lines of the effect, and for all cards of the row
  let y = 50;
  rows.forEach((r, j) => {
    if (j && !r.main && rows[j - 1].main) y += 4;   // small gap between the effect and the small lines
    const fs = r.main ? FS : 12; setFont(fs, r.main ? 400 : 400);
    const icS = r.ic ? 24 : 0, widthOf = () => ctx.measureText((r.pre || '') + r.t).width + (icS ? icS + 4 : 0);
    const col = r.main ? PAL.bone2 : r.col;
    if (!r.ic) ptext(r.t, 0, y, col, { align: 'center', sh: PAL.ink });
    else {
      // '진화: Lv5 + [icon] 깃털 장화 1/3' laid out left to right, centred as a whole
      const pw = ctx.measureText(r.pre).width, x0 = Math.round(-widthOf() / 2);
      ptext(r.pre, x0, y, r.col, { sh: PAL.ink });
      well(x0 + pw + 2, y - 18, icS, icS);
      drawIcon(r.ic.id, r.ic.ic, x0 + pw + 2 + icS / 2, y - 6, 22, r.col);
      ptext(r.t, x0 + pw + icS + 6, y, r.col, { sh: PAL.ink });
    }
    y += r.main ? mains.length > 2 ? 17 : 22 : 20;
  });
}
