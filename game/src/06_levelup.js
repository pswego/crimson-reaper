"use strict";
// ================================================================ level-up system
const pc = (v, d = 0) => (v * 100).toFixed(d) + '%';
const RAR = [
  { name: '일반', col: '#b8bcc4', glow: '200,205,215', mul: 1, p: 66 },
  { name: '고급', col: '#4aa3ff', glow: '70,160,255', mul: 1.3, p: 22 },
  { name: '희귀', col: '#b45cff', glow: '180,90,255', mul: 1.6, p: 9 },
  { name: '영웅', col: '#ffcc33', glow: '255,200,50', mul: 2, p: 2.6 },
  { name: '전설', col: '#ff2a4a', glow: '255,40,70', mul: 3, p: 0.4 },
];
// v = value of a common card (rarity multiplies it), cap = most the stat can reach, ic = icon glyph
const CARDS = [
  { id: 'dmg', name: '날 선 칼날', ic: '⚔', v: 0.08, fmt: v => `공격력 +${pc(v)}` },
  { id: 'aspd', name: '광기', ic: '≫', v: 0.05, cap: 0.6, fmt: v => `공격 속도 +${pc(v)}` },
  { id: 'crit', name: '약점 간파', ic: '◎', v: 0.04, fmt: v => `크리 확률 +${pc(v)}p` },
  { id: 'critDmg', name: '처형인의 눈', ic: '✸', v: 0.2, fmt: v => `크리 데미지 +${pc(v)}p` },
  { id: 'hp', name: '피의 맹약', ic: '♥', v: 15, fmt: v => `최대 체력 +${Math.round(v)}` },
  { id: 'spd', name: '질주', ic: '➤', v: 0.06, cap: 0.6, fmt: v => `이동 속도 +${pc(v)}` },
  { id: 'area', name: '넓은 베기', ic: '◠', v: 0.08, cap: 0.8, fmt: v => `공격 범위 +${pc(v)}` },
  { id: 'comboT', name: '연격의 리듬', ic: '♪', v: 0.4, cap: 3, fmt: v => `콤보 유지 +${v.toFixed(1)}초` },
  { id: 'heat', name: '학살의 열기', ic: '♨', v: 0.01, fmt: v => `콤보 10당 피해 +${pc(v, 1)}` },
  { id: 'steal', name: '흡혈', ic: '✚', v: 0.01, cap: 0.1, fmt: v => `타격 시 ${pc(v, 1)} 확률 HP+1` },
  { id: 'armor', name: '철갑', ic: '⛨', v: 8, fmt: v => `방어 +${Math.round(v)}` },
  { id: 'magnet', name: '탐식', ic: '◉', v: 0.2, cap: 2, fmt: v => `줍기 반경 +${pc(v)}` },
  { id: 'xp', name: '깨달음', ic: '✦', v: 0.08, fmt: v => `경험치 획득 +${pc(v)}` },
  { id: 'rage', name: '분노 축적', ic: '⚡', v: 0.12, cap: 1, fmt: v => `필살 게이지 +${pc(v)}` },
  { id: 'kb', name: '충격파', ic: '✺', v: 0.15, fmt: v => `넉백 +${pc(v)}` },
];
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
  // 1%: blood magnet, pulls every crystal on the floor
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
    : { x: p.x, y: p.y - 150, txt: 'LEVEL UP', life: 1.1, max: 1.1, vy: -70 });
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
const LUCK = [-1.5, 0.7, 0.5, 0.25, 0.05];   // rarity %p shift per point of luck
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
  return out.map((e, i) => ({ c: e.c, kind: e.kind, r: rollRarity(), shown: false, at: 0.12 + i * 0.09 }));
}
// skill cards: higher rarity = more levels at once (rare +1, legendary +2)
const skillGain = k => 1 + (k.r >= 4 ? 2 : k.r >= 2 ? 1 : 0);
const cardVal = k => k.c.v * RAR[k.r].mul;
function applyCard(k) {
  if (k.kind === 'skill') { addSkill(k.c.id, skillGain(k)); return; }
  const p = P, c = k.c, v = cardVal(k);
  p.st[c.id] = c.cap != null ? Math.min(c.cap, p.st[c.id] + v) : p.st[c.id] + v;
  if (c.id === 'hp') { p.maxHp += v; p.hp = Math.min(p.maxHp, p.hp + v); }
  p.cnt[c.id] = (p.cnt[c.id] || 0) + 1;
}
function openLevelUp() {
  state = 'levelup';
  lvUI = { cards: rollCards(), t: 0, sel: 1, picked: -1, pickT: 0, left: pendingLv };
}
const CW = 236, CH = 340, CG = 34, PICK_T = 0.62;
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
      if (pendingLv > 0) { lvUI = { cards: rollCards(), t: 0.15, sel: 1, picked: -1, pickT: 0, left: pendingLv }; }
      else { lvUI = null; state = 'play'; P.inv = Math.max(P.inv, 0.6); P.buf = 0; P.sbuf = 0; }
    }
    return;
  }
  const n = u.cards.length, hv = cardAt(mx, my), prevSel = u.sel;
  if (mouseMoved && hv >= 0) u.sel = hv;
  // short lock so mashing attack through a level-up doesn't pick a card blind
  if (u.t < 0.5) return;
  if (hit('KeyA', 'ArrowLeft')) u.sel = (u.sel + n - 1) % n;
  if (hit('KeyD', 'ArrowRight')) u.sel = (u.sel + 1) % n;
  if (u.sel !== prevSel) { u.cards[u.sel].shine = 0; SFX.hover(); }
  let pick = -1;
  for (let i = 0; i < n; i++) if (hit('Digit' + (i + 1), 'Numpad' + (i + 1))) pick = i;
  if (hit('Enter', 'KeyJ', 'KeyZ', 'Space')) pick = u.sel;
  if (hit('Mouse0') && hv >= 0) pick = hv;
  const b = clickedBtn();
  if ((hit('KeyR') || b === 'reroll') && P.rerolls > 0) {
    P.rerolls--; u.cards = rollCards(); u.t = 0.12; u.cards.forEach(k => k.at += 0.12); SFX.whoosh(); SFX.card(1);
    return;
  }
  if ((hit('KeyQ') || b === 'banish') && P.banishes > 0 && u.cards.length > 1) {
    const k = u.cards[u.sel]; P.banned[k.c.id] = true; P.banishes--;
    const nw = rollCards(1, u.cards)[0];
    if (nw) { nw.at = u.t + 0.05; u.cards[u.sel] = nw; } else { u.cards.splice(u.sel, 1); u.sel = 0; }
    SFX.hurt();
    return;
  }
  if ((hit('KeyE') || b === 'skip') && P.skips > 0) {
    P.skips--; P.hp = Math.min(P.maxHp, P.hp + 20); pendingLv--;
    u.picked = u.cards.length; u.pickT = 0;
    nums.push({ x: P.x, y: P.y - 130, v: '+20', heal: true, life: 0.9, max: 0.9, vy: -120 });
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
  if (ATLAS.w_levelup) {
    drawWord('w_levelup', u.left > 1 ? -40 : 0, 0, 62);
    if (u.left > 1) { const f = ATLAS.w_levelup[0]; text(`×${u.left}`, -40 + f[2] * 62 / f[5] / 2 + 12, -4, 46, '#ffcc33', 'left', 900, 8, FONT_DISP); }
  } else text(u.left > 1 ? `LEVEL UP ×${u.left}` : 'LEVEL UP', 0, 0, 64, '#ffcc33', 'center', 900, 8, FONT_DISP);
  ctx.restore();
  ctx.globalAlpha = a * ease.out((u.t - 0.2) / 0.3);
  setFont(15, 500); ctx.textAlign = 'center'; ctx.fillStyle = '#e2cdd4';
  ctx.fillText(`레벨 ${P.lv - pendingLv + (u.picked >= 0 ? 0 : 1)}  ·  강화 하나를 고르세요`, W / 2, 158);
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
    const on = u.t > 0.5, bw = 158, by = cardRect(0, n)[1] + CH + 26;
    ctx.globalAlpha = ease.out((u.t - 0.45) / 0.3);
    uiButton('reroll', W / 2 - bw * 1.5 - 14, by, bw, 36, `리롤  ${P.rerolls}`, on && P.rerolls > 0, '#4aa3ff');
    uiButton('banish', W / 2 - bw / 2, by, bw, 36, `지우기  ${P.banishes}`, on && P.banishes > 0 && n > 1, '#b45cff');
    uiButton('skip', W / 2 + bw / 2 + 14, by, bw, 36, `건너뛰기 (+20 HP)  ${P.skips}`, on && P.skips > 0, '#7dff9a');
    ctx.globalAlpha = 1;
  }
  if (u.t > 0.5 && u.picked < 0) {
    ctx.globalAlpha = ease.out((u.t - 0.5) / 0.3);
    const hints = [[n === 4 ? '1-4' : '1-3', '바로 선택'], ['A/D', '이동'], ['Enter', '결정']];
    if (rk('reroll')) hints.push(['R', '리롤']); if (rk('banish')) hints.push(['Q', '지우기']); if (rk('skip')) hints.push(['E', '건너뛰기']);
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
  const ay = y0 + 44, ah = 138;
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
  drawIcon(k.c.id, k.c.ic, 0, 0, 96, '#fff');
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
  // header: rarity name + gem, type tag
  setFont(12, 800); ctx.textAlign = 'center'; ctx.fillStyle = R.col; ctx.letterSpacing = '3px';
  ctx.fillText(R.name, 0, y0 + 30); ctx.letterSpacing = '0px';
  for (const s of [-1, 1]) { ctx.fillStyle = R.col; ctx.beginPath(); const gx = s * 46; ctx.moveTo(gx, y0 + 21); ctx.lineTo(gx + 4, y0 + 25); ctx.lineTo(gx, y0 + 29); ctx.lineTo(gx - 4, y0 + 25); ctx.fill(); }
  let tag, tagCol;
  if (k.kind === 'skill') { const own = P.sk[k.c.id]; tag = own ? `기술 Lv${own.lv} → ${Math.min(5, own.lv + skillGain(k))}` : '새 기술'; tagCol = own ? '#a2304a' : '#2f7a46'; }
  else { tag = P.cnt[k.c.id] ? `능력치 · 보유 ${P.cnt[k.c.id]}` : '능력치'; tagCol = '#4a3a48'; }
  pill(tag, 0, y0 + 44 + 138 + 2, tagCol, 11);
  // name + description
  ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 4;
  setFont(22, 800, FONT_HEAD); let ns = 22; while (ns > 14 && ctx.measureText(k.c.name).width > CW - 30) setFont(--ns, 800, FONT_HEAD);
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.fillText(k.c.name, 0, 54);
  ctx.shadowBlur = 0;
  const desc = k.kind === 'skill' ? k.c.desc(Math.min(5, (P.sk[k.c.id] ? P.sk[k.c.id].lv : 0) + skillGain(k))) : k.c.fmt(cardVal(k));
  setFont(14, 600); ctx.fillStyle = k.r >= 3 ? R.col : '#ead5db';
  wrapText(desc, CW - 36).slice(0, 2).forEach((l, j) => ctx.fillText(l, 0, 80 + j * 19));
  // footer: evolution hint or owned value
  setFont(11, 500); ctx.fillStyle = '#9c8890';
  let foot = '';
  if (k.kind === 'skill') foot = `진화 ${SK_BY[k.c.id].evoName} · Lv5 + ${CARDS.find(c => c.id === k.c.evoCard).name} 3장`;
  else {
    const ev = SKILLS.find(s => s.evoCard === k.c.id && P.sk[s.id] && !P.sk[s.id].evo);
    if (ev) { foot = `진화 재료 · ${ev.name} ${Math.min(3, P.cnt[k.c.id] || 0)}/3`; ctx.fillStyle = '#e8c27a'; }
    else if (P.st[k.c.id] > 0) foot = `현재 ${k.c.fmt(P.st[k.c.id])}`;
  }
  if (foot) { let fs = 11; while (fs > 9 && ctx.measureText(foot).width > CW - 30) setFont(--fs, 500); ctx.fillText(foot, 0, CH / 2 - 42); }
  divider(0, CH / 2 - 32, CW - 50, '232,194,122', 0.3);
  // key number
  setFont(12, 800, FONT_DISP); ctx.fillStyle = hv > 0.5 ? '#ffffff' : '#7f6a73'; ctx.fillText(String(i + 1), 0, CH / 2 - 13);
}
