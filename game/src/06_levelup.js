"use strict";
// ================================================================ level-up system (experience orbs '경험치 구슬', cards)
const RAR = [
  { name: '일반', col: '#b8bcc4', glow: '200,205,215', mul: 1, p: 66 },
  { name: '고급', col: '#4aa3ff', glow: '70,160,255', mul: 1.3, p: 22 },
  { name: '희귀', col: '#b45cff', glow: '180,90,255', mul: 1.6, p: 9 },
  { name: '영웅', col: '#ffcc33', glow: '255,200,50', mul: 2, p: 2.6 },
  { name: '전설', col: '#ff2a4a', glow: '255,40,70', mul: 3, p: 0.4 },
];
// v = value of a common card (rarity multiplies it), cap = most the stat can reach, ic = text glyph if the icon sheet is missing.
// lab + val(v) = the effect line ("공격력" "+8%"). Under it every stat card shows one number line in one form,
// '현재 A → B' (tot(total) = how the total reads, default val; base = the stat already has a value before any card),
// then note = a short plain description when there is room.
const pc = v => Math.round(v * 100) + '%';
const CARDS = [
  { id: 'dmg', name: '벼린 칼날', ic: '⚔', v: 0.08, lab: '공격력', val: v => `+${pc(v)}`, note: '모든 공격과 기술의 피해' },
  { id: 'aspd', name: '속공', ic: '≫', v: 0.05, cap: 0.6, lab: '공격 속도', val: v => `+${pc(v)}`, note: '베기 동작이 빨라짐' },
  { id: 'crit', name: '약점 간파', ic: '◎', v: 0.04, lab: '치명타 확률', val: v => `+${pc(v)}`, tot: t => pc(0.15 + t), base: true, note: '치명타가 더 자주 터짐' },
  { id: 'critDmg', name: '치명상', ic: '✸', v: 0.2, lab: '치명타 피해', val: v => `+${pc(v)}`, tot: t => pc(1.8 + t), base: true, note: '치명타가 터질 때의 피해' },
  { id: 'hp', name: '강인함', ic: '♥', v: 15, lab: '최대 체력', val: v => `+${Math.round(v)}`, tot: t => String(Math.round(P.maxHp - P.st.hp + t)), base: true, note: '얻은 만큼 체력도 회복' },
  { id: 'spd', name: '질주', ic: '➤', v: 0.06, cap: 0.6, lab: '이동 속도', val: v => `+${pc(v)}`, note: '더 빨리 움직임' },
  { id: 'area', name: '넓은 베기', ic: '◠', v: 0.08, cap: 0.8, lab: '공격 범위', val: v => `+${pc(v)}`, note: '베기와 기술의 범위' },
  { id: 'comboT', name: '연타 유지', ic: '♪', v: 0.36, cap: 3, lab: '연타 유지 시간', val: v => `+${Math.round(v / 2.4 * 100)}%`, note: '연타가 끊기기까지의 시간' },
  { id: 'heat', name: '기세', ic: '♨', v: 0.01, lab: '연타 100마다 피해', val: v => `+${pc(v * 10)}`, note: '연타가 높을수록 강해짐 (최대 +60%)' },
  { id: 'steal', name: '흡혈', ic: '✚', v: 0.03, cap: 0.15, lab: '흡혈 확률', val: v => `+${pc(v)}`, note: '때릴 때마다 이 확률로 체력 1 회복' },
  { id: 'armor', name: '철갑', ic: '⛨', v: 8, lab: '방어', val: v => `+${Math.round(v)}`, totLab: '받는 피해', tot: t => `-${Math.round(t / (t + 50) * 100)}%`, note: '받는 피해를 줄임' },
  { id: 'magnet', name: '끌어당김', ic: '◉', v: 0.2, cap: 2, lab: '줍기 반경', val: v => `+${pc(v)}`, note: '경험치 구슬을 끌어오는 거리' },
  { id: 'xp', name: '성장', ic: '✦', v: 0.08, lab: '경험치 획득', val: v => `+${pc(v)}`, note: '레벨 업이 빨라짐' },
  { id: 'rage', name: '분노', ic: '⚡', v: 0.12, cap: 1, lab: '필살 게이지 충전', val: v => `+${pc(v)}`, note: '공격·처치로 차는 필살 게이지 양' },
  { id: 'kb', name: '묵직한 일격', ic: '✺', v: 0.15, lab: '넉백 거리', val: v => `+${pc(v)}`, note: '맞은 적이 더 멀리 밀려남' },
];
for (const c of CARDS) c.fmt = v => `${c.lab} ${c.val(v)}`;
const needXp = L => Math.round(0.35 * L * L + 5.25 * L - 0.6);
const comboMax = () => 2.4 + P.st.comboT;
const GEMV = { ghoul: 1, bat: 1, skull: 2, brute: 8, knight: 60 };
const GEMT = [
  { c: '#ff3a4a', g: '255,40,60', s: 6 },
  { c: '#ff1a6a', g: '255,30,110', s: 8 },
  { c: '#b45cff', g: '180,90,255', s: 11 },
  { c: '#ffd23a', g: '255,210,60', s: 16 },
];
const gemTier = v => v >= 60 ? 3 : v >= 8 ? 2 : v >= 2 ? 1 : 0;
let gemSprites = null;
function makeGemSprites() {
  gemSprites = GEMT.map(t => {
    const s = t.s, R = Math.ceil(s * 3.2), c = document.createElement('canvas');
    c.width = c.height = R * 2;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(R, R, 0, R, R, R);
    gr.addColorStop(0, `rgba(${t.g},0.55)`); gr.addColorStop(1, `rgba(${t.g},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, R * 2, R * 2);
    g.beginPath(); g.moveTo(R, R - s * 1.4); g.lineTo(R + s, R); g.lineTo(R, R + s * 1.4); g.lineTo(R - s, R); g.closePath();
    g.fillStyle = t.c; g.fill(); g.lineWidth = 2; g.strokeStyle = '#1a0008'; g.stroke();
    g.beginPath(); g.moveTo(R, R - s * 1.4); g.lineTo(R + s * 0.4, R - s * 0.1); g.lineTo(R, R + s * 0.2); g.lineTo(R - s * 0.45, R - s * 0.1); g.closePath();
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.fill();
    return c;
  });
}
function dropGems(e) {
  const v = (GEMV[e.type] || 1) * (e.elite ? 12 : 1);
  gems.push({ x: e.x + rand(-10, 10), y: e.y + rand(-6, 6), z: 10, vz: rand(160, 280), vx: rand(-70, 70), vy: rand(-35, 35), v, tier: gemTier(v), age: 0, sp: 0 });
  // 1%: magnet, pulls every orb on the floor
  if (!e.boss && Math.random() < 0.01) gems.push({ x: e.x, y: e.y, z: 10, vz: 300, vx: 0, vy: 0, v: 0, mag: true, age: 0, sp: 0 });
}
function gainXp(v) {
  const p = P;
  p.xp += v * (1 + p.st.xp + 0.1 * run.curse);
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
  nums.push(ATLAS.w_levelup ? { x: p.x, y: p.y - 150, word: 'w_levelup', wh: 40, ev: true, life: 1.1, max: 1.1, vy: -70 }
    : { x: p.x, y: p.y - 150, txt: '레벨 업', life: 1.1, max: 1.1, vy: -70 });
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
      SFX.gem(gemChain);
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
  const y = g.y - g.z - 10 - Math.sin(time * 5 + g.x) * 3;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(g.x, g.y, 7, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  if (g.mag) {
    const r = 13 + Math.sin(time * 10) * 2;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,40,70,0.35)'; ctx.beginPath(); ctx.arc(g.x, y, r * 2, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    if (ATLAS.it_magnet) { drawA(atlasImg, 'it_magnet', 0, g.x, y, 1, { rot: Math.sin(time * 6) * 0.15 }); return; }
    ctx.lineWidth = 6; ctx.strokeStyle = '#1a0008'; ctx.beginPath(); ctx.arc(g.x, y, r, Math.PI * 0.15, Math.PI * 0.85, true); ctx.stroke();
    ctx.lineWidth = 4; ctx.strokeStyle = '#ff3355'; ctx.stroke();
    return;
  }
  const s = gemSprites[g.tier];
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(s, g.x - s.width / 2, y - s.height / 2);
  ctx.globalCompositeOperation = 'source-over';
}
// rarity chance shift per point of luck: common -2, the rest +2 together (the shop shows '고급 이상 +2%' per point)
const LUCK = [-2, 1, 0.6, 0.3, 0.1], LUCK_STEP = 2;
function rollRarity() {
  let r = Math.random() * 100;
  for (let i = 0; i < RAR.length; i++) { const p = RAR[i].p + LUCK[i] * (P.luck || 0); if (r < p) return i; r -= p; }
  return 0;
}
function rollCards(n = P.choices || 3, keep = []) {
  const taken = new Set(keep.map(k => k.c.id));
  const stats = CARDS.filter(c => !taken.has(c.id) && !P.banned[c.id] && !(c.cap != null && P.st[c.id] >= c.cap - 1e-9)).map(c => ({ c, kind: 'stat' }));
  // skills: new ones while a slot is free (6 max), otherwise only upgrades of owned ones
  const free = P.skOrder.length < 6;
  const skills = SKILLS.filter(s => !taken.has(s.id) && !P.banned[s.id] && (P.sk[s.id] ? P.sk[s.id].lv < 5 : free)).map(c => ({ c, kind: 'skill' }));
  const out = [], take = arr => arr.splice((Math.random() * arr.length) | 0, 1)[0];
  if (skills.length && !keep.some(k => k.kind === 'skill')) out.push(take(skills));   // at least one skill card
  const all = stats.concat(skills);
  while (out.length < n && all.length) out.push(take(all));
  for (let i = out.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [out[i], out[j]] = [out[j], out[i]]; }
  return out.map((e, i) => withView({ c: e.c, kind: e.kind, r: rollRarity(), shown: false, at: 0.12 + i * 0.09 }));
}
// skill cards: higher rarity = more levels at once (common/uncommon +1, rare/epic +2, legendary +3)
const skillGain = k => 1 + (k.r >= 4 ? 2 : k.r >= 2 ? 1 : 0);
const cardVal = k => k.c.v * RAR[k.r].mul;
const rarBonus = r => Math.round((RAR[r].mul - 1) * 100);
// everything a card shows, worked out once when it is dealt, so the card reads the same before and after the pick.
// desc = main effect (up to 2 lines); extra = small lines under it. The card body never goes past 3 lines (see cardRows).
function cardView(k) {
  const R = RAR[k.r], c = k.c, w = { extra: [] };
  if (k.kind === 'skill') {
    const own = P.sk[c.id], from = own ? own.lv : 0, to = Math.min(5, from + skillGain(k)), up = to - from;
    // a new skill takes one of the 6 slots at the bottom left: the tag says which
    const slot = `칸 ${P.skOrder.length + 1}/6`;
    w.tag = own ? `기술 강화  Lv${from} → Lv${to}` : to > 1 ? `새 기술 · 바로 Lv${to} · ${slot}` : `새 기술 · ${slot}`;
    w.tagCol = own ? '#8a2a44' : '#2f7a46';
    w.head = up > 1 ? `${R.name}  ·  레벨 +${up}` : R.name;
    w.desc = c.desc(to);
    const card = CARDS.find(x => x.id === c.evoCard), cnt = Math.min(3, P.cnt[c.evoCard] || 0);
    // the stat card named here may not have been seen yet: its icon is drawn in front of its name
    w.evo = { name: c.evoName, card, cnt };
  } else {
    const v = cardVal(k), cur = P.st[c.id] || 0, after = c.cap != null ? Math.min(c.cap, cur + v) : cur + v;
    w.tag = '능력치'; w.tagCol = '#4a3a48';
    w.head = k.r ? `${R.name}  ·  효과 +${rarBonus(k.r)}%` : R.name;
    w.desc = c.fmt(v);
    // one number line for every stat card: '현재 +8% → +16%' (nothing yet reads '없음'), with the cap when there is one
    const tot = c.tot || c.val, now = !c.base && cur <= 1e-9 ? '없음' : tot(cur);
    w.extra.push({ t: `현재 ${c.totLab ? c.totLab + ' ' : ''}${now} → ${tot(after)}` + (c.cap != null ? `  (최대 ${c.val(c.cap)})` : ''), col: '#d9c4cb', keep: 2 });
    if (c.note) w.extra.push({ t: c.note, col: '#a8949c', keep: 1 });
    // material for an owned skill's evolution: same form as the skill cards' line, with the count it moves to
    const ev = SKILLS.find(s => s.evoCard === c.id && P.sk[s.id] && !P.sk[s.id].evo);
    if (ev) { const n0 = Math.min(3, P.cnt[c.id] || 0); w.extra.push({ pre: '진화 재료: ', ic: ev, t: `${ev.name} (${n0}/3 → ${Math.min(3, n0 + 1)}/3)`, col: '#e8c27a', keep: 3 }); }
  }
  return w;
}
const withView = k => { k.view = cardView(k); return k; };
function applyCard(k) {
  if (k.kind === 'skill') { addSkill(k.c.id, skillGain(k)); return; }
  const p = P, c = k.c, v = cardVal(k);
  p.st[c.id] = c.cap != null ? Math.min(c.cap, p.st[c.id] + v) : p.st[c.id] + v;
  if (c.id === 'hp') { p.maxHp += v; p.hp = Math.min(p.maxHp, p.hp + v); }
  p.cnt[c.id] = (p.cnt[c.id] || 0) + 1;
}
function openLevelUp() {
  state = 'levelup';
  lvUI = { cards: rollCards(), t: 0, sel: 1, picked: -1, pickT: 0, left: pendingLv, arm: -1, armSkip: false };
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
    u.pickT += dt;
    if (u.pickT > PICK_T) {
      if (pendingLv > 0) { lvUI = { cards: rollCards(), t: 0.15, sel: 1, picked: -1, pickT: 0, left: pendingLv, arm: -1, armSkip: false }; if (typeof gateInput === 'function') gateInput(0.45); }
      else {
        lvUI = null; state = 'play'; P.inv = Math.max(P.inv, 0.6); P.buf = 0; P.sbuf = 0;
        if (lvHealShow > 0) { nums.push({ x: P.x, y: P.y - 130, v: '+' + Math.round(lvHealShow), heal: true, life: 0.9, max: 0.9, vy: -120 }); lvHealShow = 0; }
      }
    }
    return;
  }
  const n = u.cards.length, hv = cardAt(mx, my), prevSel = u.sel;
  if (mouseMoved && hv >= 0) u.sel = hv;
  // short lock so mashing attack through a level-up doesn't pick a card blind
  if (u.t < 0.5) return;
  if (hit('KeyA', 'ArrowLeft')) u.sel = (u.sel + n - 1) % n;
  if (hit('KeyD', 'ArrowRight')) u.sel = (u.sel + 1) % n;
  if (u.sel !== prevSel) { u.cards[u.sel].shine = 0; SFX.hover(); u.arm = -1; u.armSkip = false; }
  let pick = -1;
  for (let i = 0; i < n; i++) if (lvHit('Digit' + (i + 1), 'Numpad' + (i + 1))) pick = i;
  if (lvHit('Enter', 'NumpadEnter', 'Space')) pick = u.sel;
  const b = clickedBtn();
  if (!b && hv >= 0 && lvHit('Mouse0')) pick = hv;
  if ((hit('KeyR') || b === 'reroll') && P.rerolls > 0) {
    P.rerolls--; u.cards = rollCards(); u.t = 0.12; u.arm = -1; u.armSkip = false; u.cards.forEach(k => k.at += 0.12); SFX.whoosh(); SFX.card(1);
    return;
  }
  // erase takes two presses on the same card: the first marks it, the second removes it from this run
  if ((hit('KeyQ') || b === 'banish') && P.banishes > 0 && u.cards.length > 1) {
    if (u.arm !== u.sel) { u.arm = u.sel; u.armSkip = false; SFX.hover(); return; }
    const k = u.cards[u.sel]; P.banned[k.c.id] = true; P.banishes--; u.arm = -1;
    const nw = rollCards(1, u.cards)[0];
    if (nw) { nw.at = u.t + 0.05; u.cards[u.sel] = nw; } else { u.cards.splice(u.sel, 1); u.sel = 0; }
    SFX.banish();
    return;
  }
  if (pick >= 0) { u.arm = -1; u.armSkip = false; }
  // skip also takes two presses (like erase): the first only arms it, so a finger slipping off W onto E costs nothing
  if ((hit('KeyE') || b === 'skip') && P.skips > 0) {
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
    applyCard(u.cards[pick]); pendingLv--;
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
// wraps a 'part · part · part' line at the separators first, so a number never ends up alone on a line
function descLines(str, maxW) {
  const out = [];
  for (const part of str.split(' · ')) {
    const cand = out.length ? out[out.length - 1] + ' · ' + part : null;
    if (cand && ctx.measureText(cand).width <= maxW) out[out.length - 1] = cand;
    else if (ctx.measureText(part).width <= maxW) out.push(part);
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
  const n = u.cards.length, out = u.picked >= 0 ? ease.in(clamp01((u.pickT - 0.32) / (PICK_T - 0.32))) : 0;
  const a = ease.out(u.t / 0.25) * (1 - out);
  // backdrop: dark veil, spotlight behind the cards, slow light rays behind the title
  ctx.fillStyle = `rgba(6,1,6,${0.72 * a})`; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalAlpha = a;
  const sp = ctx.createRadialGradient(W / 2, H / 2 + 40, 40, W / 2, H / 2 + 40, 520);
  sp.addColorStop(0, 'rgba(120,20,40,0.32)'); sp.addColorStop(1, 'rgba(120,20,40,0)');
  ctx.fillStyle = sp; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(W / 2, 112);
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6 + (i === 0 ? time * 0.15 : 0));
    const rg = ctx.createLinearGradient(0, 0, 0, -260); rg.addColorStop(0, 'rgba(255,170,110,0.065)'); rg.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.lineTo(46, -260); ctx.lineTo(-46, -260); ctx.fill();
  }
  ctx.restore();
  // title
  const ts = ease.back(u.t / 0.45);
  ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, 116); ctx.scale(0.6 + 0.4 * ts, 0.6 + 0.4 * ts);
  const lw = wordWidth('w_levelup', 62), off = u.left > 1 ? -36 : 0;
  if (lw && drawWord('w_levelup', off, 0, 62)) {
    if (u.left > 1) text(`×${u.left}`, off + lw / 2 + 12, -4, 46, '#ffcc33', 'left', 900, 8);
  } else text(u.left > 1 ? `레벨 업 ×${u.left}` : '레벨 업', 0, 0, 64, '#ffcc33', 'center', 900, 8);
  ctx.restore();
  ctx.globalAlpha = a * ease.out((u.t - 0.2) / 0.3);
  setFont(15, 500); ctx.textAlign = 'center'; ctx.fillStyle = '#e2cdd4';
  ctx.fillText(`레벨 ${P.lv - pendingLv + (u.picked >= 0 ? 0 : 1)}  ·  카드 한 장 고르기`, W / 2, 158);
  ctx.globalAlpha = 1;
  // cards
  u.cards.forEach((k, i) => drawCard(u, k, i, n));
  // pick sparks
  if (u.burst) {
    ctx.globalCompositeOperation = 'lighter';
    for (const b of u.burst) if (b.life > 0) { ctx.globalAlpha = Math.min(1, b.life * 2); ctx.fillStyle = b.col; ctx.fillRect(b.x - 2, b.y - 2, 4, 4); }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  // tools: reroll / banish / skip
  if (u.picked < 0 && (P.rerolls || P.banishes || P.skips || rk('reroll') + rk('banish') + rk('skip') > 0)) {
    const on = u.t > 0.5, bw = 250, by = cardRect(0, n)[1] + CH + 26;
    ctx.globalAlpha = ease.out((u.t - 0.45) / 0.3);
    const armed = u.arm >= 0 && u.arm === u.sel, full = P.hp >= P.maxHp - 0.5;
    uiButton('reroll', W / 2 - bw * 1.5 - 14, by, bw, 36, `R  다시 뽑기  ${P.rerolls}회`, on && P.rerolls > 0, '#4aa3ff');
    uiButton('banish', W / 2 - bw / 2, by, bw, 36, armed ? 'Q  한 번 더 누르면 지우기' : `Q  지우기  ${P.banishes}회`, on && P.banishes > 0 && n > 1, '#b45cff', armed);
    uiButton('skip', W / 2 + bw / 2 + 14, by, bw, 36, u.armSkip ? 'E  한 번 더 누르면 건너뛰기' : `E  건너뛰기 (${full ? '체력 가득' : '체력 +20'})  ${P.skips}회`, on && P.skips > 0, '#7dff9a', u.armSkip);
    // what the armed skip will do, under the buttons
    if (u.armSkip) {
      setFont(13, 600); ctx.textAlign = 'center'; ctx.fillStyle = full ? '#ffb0bd' : '#bfe8c8';
      ctx.fillText(full ? '체력이 가득 차 있어 회복되지 않음 · 이번 레벨의 카드는 받지 않음' : `체력 ${Math.round(Math.min(20, P.maxHp - P.hp))} 회복 · 이번 레벨의 카드는 받지 않음`, W / 2, by + 58);
    }
    ctx.globalAlpha = 1;
  }
  if (u.t > 0.5 && u.picked < 0) {
    ctx.globalAlpha = ease.out((u.t - 0.5) / 0.3);
    const hints = [[n === 4 ? '1-4' : '1-3', '바로 고르기'], ['A/D', '이동'], ['Enter', '고르기']];
    if (rk('reroll')) hints.push(['R', '다시 뽑기']); if (rk('banish')) hints.push(['Q', '지우기 (두 번)']); if (rk('skip')) hints.push(['E', '건너뛰기 (두 번)']);
    hintRow(hints, W / 2, H - 26, 11);
    ctx.globalAlpha = 1;
  }
}
// one level-up card: deal in from below, flip over, hover lift + tilt + light sweep, pick animation
function drawCard(u, k, i, n) {
  const d = u.t - k.at;
  if (d < 0) return;
  const R = RAR[k.r];
  const [bx, by] = cardRect(i, n);
  const deal = ease.out(d / 0.42), flip = clamp01((d - 0.22) / 0.26);
  const sel = u.sel === i && u.picked < 0 && flip >= 1;
  const hv = anim('lvc:' + i, sel ? 1 : 0, 13);
  let cx = bx + CW / 2, cy = by + CH / 2 + (1 - deal) * 380 + Math.sin(time * 1.8 + i * 1.3) * 3 * deal;
  let sc = 0.85 + 0.15 * deal + hv * 0.055, rot = (1 - deal) * (i - (n - 1) / 2) * 0.25, al = 1;
  cy -= hv * 18;
  if (sel && mx > 0) rot += clamp((mx - cx) / CW, -0.6, 0.6) * 0.06;
  if (u.picked >= 0) {
    const p = ease.out(u.pickT / 0.32);
    if (u.picked === i) { cx += (W / 2 - cx) * p; cy += (H / 2 + 10 - cy) * p; sc = 1 + 0.16 * p; rot *= 1 - p; al = 1 - ease.in(clamp01((u.pickT - 0.38) / 0.24)); }
    else { cy += ease.in(u.pickT / 0.34) * 420; rot += (i < u.picked ? -1 : 1) * p * 0.3; al = 1 - p; }
  }
  if (al <= 0) return;
  // anticipation: rare cards shiver and glow on their back before turning over
  const pre = flip < 1 && k.r >= 2 ? Math.sin(time * 70) * (1 - flip) * 2.5 : 0;
  const front = flip >= 0.5, fx = Math.max(0.02, Math.abs(Math.cos(flip * Math.PI)));
  ctx.save(); ctx.globalAlpha = al; ctx.translate(cx + pre, cy); ctx.rotate(rot); ctx.scale(sc * fx, sc);
  // glow + drop shadow
  ctx.shadowColor = front ? `rgba(${R.glow},${0.5 + hv * 0.4})` : `rgba(${R.glow},${k.r >= 2 ? 0.8 : 0.3})`;
  ctx.shadowBlur = (front ? (k.r >= 3 ? 36 : k.r >= 1 ? 22 : 12) : (k.r >= 2 ? 30 : 10)) + hv * 18 + (k.r >= 3 ? Math.sin(time * 5) * 6 : 0);
  ctx.fillStyle = '#12060c'; rrect(-CW / 2, -CH / 2, CW, CH, 14); ctx.fill();
  ctx.shadowBlur = 0;
  if (!front) drawCardBack(k, R);
  else drawCardFace(u, k, i, R, hv);
  if (front && u.arm === i && u.picked < 0) {   // first Q press: mark the card that the second press will erase
    const pulse = 0.5 + 0.5 * Math.sin(time * 9);
    ctx.fillStyle = 'rgba(40,8,60,0.35)'; rrect(-CW / 2, -CH / 2, CW, CH, 14); ctx.fill();
    ctx.setLineDash([8, 6]); ctx.lineWidth = 3; ctx.strokeStyle = `rgba(200,120,255,${0.6 + 0.4 * pulse})`; rrect(-CW / 2 + 2, -CH / 2 + 2, CW - 4, CH - 4, 13); ctx.stroke(); ctx.setLineDash([]);
    const my0 = -CH / 2 + ART_Y + ART_H / 2;   // over the art window, clear of the text
    ctx.fillStyle = 'rgba(10,2,16,0.8)'; rrect(-CW / 2 + 16, my0 - 30, CW - 32, 62, 8); ctx.fill();
    pill('Q 한 번 더 누르면 지움', 0, my0 - 10, '#7b2fb0', 13);
    setFont(12, 600); ctx.textAlign = 'center'; ctx.fillStyle = '#e6d2f2'; ctx.fillText('이번 판에는 다시 나오지 않음', 0, my0 + 20);
  }
  ctx.restore();
}
function drawCardBack(k, R) {
  const g = ctx.createLinearGradient(0, -CH / 2, 0, CH / 2); g.addColorStop(0, '#2a0c16'); g.addColorStop(1, '#10050a');
  ctx.fillStyle = g; rrect(-CW / 2, -CH / 2, CW, CH, 14); ctx.fill();
  ctx.strokeStyle = `rgba(${R.glow},0.85)`; ctx.lineWidth = 2; rrect(-CW / 2 + 1, -CH / 2 + 1, CW - 2, CH - 2, 13); ctx.stroke();
  ctx.strokeStyle = 'rgba(232,194,122,0.35)'; ctx.lineWidth = 1; rrect(-CW / 2 + 12, -CH / 2 + 12, CW - 24, CH - 24, 8); ctx.stroke();
  // crest
  ctx.save(); ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = `rgba(${R.glow},0.6)`; ctx.lineWidth = 2; ctx.strokeRect(-38, -38, 76, 76);
  ctx.strokeStyle = 'rgba(232,194,122,0.4)'; ctx.strokeRect(-26, -26, 52, 52);
  ctx.restore();
  ctx.fillStyle = `rgba(${R.glow},0.85)`; ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
}
function drawCardFace(u, k, i, R, hv) {
  const x0 = -CW / 2, y0 = -CH / 2;
  const g = ctx.createLinearGradient(0, y0, 0, -y0); g.addColorStop(0, '#24101a'); g.addColorStop(0.45, '#170a11'); g.addColorStop(1, '#0d0509');
  ctx.fillStyle = g; rrect(x0, y0, CW, CH, 14); ctx.fill();
  ctx.save(); rrect(x0, y0, CW, CH, 14); ctx.clip();
  // art window with rarity glow
  const ay = y0 + ART_Y, ah = ART_H;
  const ag = ctx.createRadialGradient(0, ay + ah / 2, 6, 0, ay + ah / 2, 130);
  ag.addColorStop(0, `rgba(${R.glow},0.55)`); ag.addColorStop(0.55, `rgba(${R.glow},0.12)`); ag.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x0 + 14, ay, CW - 28, ah);
  ctx.fillStyle = ag; ctx.fillRect(x0 + 14, ay, CW - 28, ah);
  if (k.r >= 3) {   // slow rays for epic and legendary
    ctx.save(); ctx.translate(0, ay + ah / 2); ctx.globalCompositeOperation = 'lighter'; ctx.rotate(time * 0.4);
    for (let r = 0; r < 8; r++) { ctx.rotate(Math.PI / 4); ctx.fillStyle = `rgba(${R.glow},0.10)`; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-10, -120); ctx.lineTo(10, -120); ctx.fill(); }
    ctx.restore();
  }
  ctx.strokeStyle = `rgba(${R.glow},0.45)`; ctx.lineWidth = 1; ctx.strokeRect(x0 + 14.5, ay + 0.5, CW - 29, ah - 1);
  ctx.save(); ctx.translate(0, ay + ah / 2 + Math.sin(time * 2.4 + i) * 2); ctx.scale(1 + hv * 0.06, 1 + hv * 0.06);
  drawIcon(k.c.id, k.c.ic, 0, 0, 86, '#fff');
  ctx.restore();
  // light sweep when the card becomes selected
  if (k.shine < 0.6) {
    const sx = -CW + (k.shine / 0.6) * CW * 2.2;
    const sg = ctx.createLinearGradient(sx - 60, 0, sx + 60, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,0.22)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save(); ctx.transform(1, 0, -0.35, 1, 0, 0); ctx.fillStyle = sg; ctx.fillRect(sx - 60, y0, 120, CH); ctx.restore();
  }
  ctx.restore();
  // border: rarity outer line, gold hairline inside
  ctx.lineWidth = 2 + hv; ctx.strokeStyle = R.col; rrect(x0 + 1, y0 + 1, CW - 2, CH - 2, 13); ctx.stroke();
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(232,194,122,0.28)'; rrect(x0 + 7, y0 + 7, CW - 14, CH - 14, 9); ctx.stroke();
  // header: rarity (+ what the rarity does to this card), then the type tag under the art
  const w = k.view || cardView(k);
  setFont(12, 800); ctx.textAlign = 'center'; ctx.fillStyle = R.col; ctx.letterSpacing = w.head === R.name ? '3px' : '1px';
  ctx.fillText(w.head, 0, y0 + 27); const hw = ctx.measureText(w.head).width; ctx.letterSpacing = '0px';
  for (const s of [-1, 1]) { ctx.fillStyle = R.col; ctx.beginPath(); const gx = s * (hw / 2 + 14); ctx.moveTo(gx, y0 + 18); ctx.lineTo(gx + 4, y0 + 22); ctx.lineTo(gx, y0 + 26); ctx.lineTo(gx - 4, y0 + 22); ctx.fill(); }
  pill(w.tag, 0, ART_Y + ART_H - CH / 2 + 2, w.tagCol, 12);
  // name + effect
  ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 4;
  setFont(22, 800, FONT_HEAD); let ns = 22; while (ns > 14 && ctx.measureText(k.c.name).width > CW - 30) setFont(--ns, 800, FONT_HEAD);
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.fillText(k.c.name, 0, 22);
  ctx.shadowBlur = 0;
  cardBody(k, w, R);
  divider(0, CH / 2 - 32, CW - 50, '232,194,122', 0.3);
  // key number
  setFont(15, 800); ctx.fillStyle = hv > 0.5 ? '#ffffff' : '#9c8890'; ctx.fillText(String(i + 1), 0, CH / 2 - 12);
}
// card body under the name: the effect (1-2 lines) and at most 3 lines in all.
// skills: effect + evolution ('보스 상자에서 진화 → X' and its condition, or just the condition when the effect takes 2 lines)
// stats: effect + total / before -> after + evolution material
const BODY_W = CW - 28;
function cardRows(k, w) {
  let ds = 16; setFont(ds, 700);
  let dl = descLines(w.desc, BODY_W);
  while (dl.length > 2 && ds > 13) { setFont(--ds, 700); dl = descLines(w.desc, BODY_W); }
  const rows = dl.slice(0, 2).map(t => ({ t, size: ds, weight: 700, main: true }));
  let extra = w.extra.slice();
  // evolution: always the same single line, '진화: Lv5 + [icon] 질주 카드 3장 (1/3)'
  if (w.evo) extra = [{ pre: '진화: Lv5 + ', ic: w.evo.card, t: `${w.evo.card.name} 카드 3장 (${w.evo.cnt}/3)`, col: w.evo.cnt >= 3 ? '#8fe0a8' : '#e0bd7a', keep: 3 }];
  // too many lines: drop the least useful extra line (keep = priority), and keep the rest in their order
  while (rows.length + extra.length > 3) { let lo = 0; extra.forEach((e, j) => { if ((e.keep || 0) < (extra[lo].keep || 0)) lo = j; }); extra.splice(lo, 1); }
  return rows.concat(extra.map(e => ({ ...e, size: 13, weight: 600 })));
}
function cardBody(k, w, R) {
  const rows = cardRows(k, w);
  let y = 50;
  rows.forEach((r, j) => {
    if (j && !r.main && rows[j - 1].main) y += 5;   // small gap between the effect and the small lines
    let fs = r.size; setFont(fs, r.weight);
    const icS = r.ic ? fs + 7 : 0, widthOf = () => ctx.measureText((r.pre || '') + r.t).width + (icS ? icS + 3 : 0);
    while (fs > 10 && widthOf() > BODY_W) setFont(--fs, r.weight);
    ctx.fillStyle = r.main ? (k.r >= 3 ? R.col : '#f2e2e7') : r.col;
    if (!r.ic) { ctx.textAlign = 'center'; ctx.fillText(r.t, 0, y); }
    else {
      // '진화: Lv5 + [icon] 질주 3장  (0/3)' laid out left to right, centred as a whole
      const pw = ctx.measureText(r.pre).width, x0 = -widthOf() / 2;
      ctx.textAlign = 'left'; ctx.fillText(r.pre, x0, y);
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; rrect(x0 + pw, y - fs / 2 - icS / 2, icS, icS, 3); ctx.fill();
      drawIcon(r.ic.id, r.ic.ic, x0 + pw + icS / 2, y - fs / 2, icS - 2, r.col);
      ctx.fillStyle = r.col; ctx.fillText(r.t, x0 + pw + icS + 3, y);
      ctx.textAlign = 'center';
    }
    y += r.main ? Math.round(fs * 1.3) : Math.round(fs * 1.45);
  });
}
