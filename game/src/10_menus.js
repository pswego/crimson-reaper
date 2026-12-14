"use strict";
// ---------------------------------------------------------------- shop
const SX = [44, 352, 660, 968], SW = 268, SY = 186, SH = 50, SG = 6;
const SHOP_HEAD = ['공격', '생존', '성장', '편의 · 위험'];
const shopCols = () => [0, 1, 2, 3].map(c => UPG.filter(u => u.col === c));
function openShop(from) { shop = { from, c: 0, r: 0, t: 0, pop: {}, refundT: 0, msg: '', msgT: 0 }; state = 'shop'; }
function shopMsg(m) { shop.msg = m; shop.msgT = 1.8; }
function shopRowAt(x, y) {
  const cols = shopCols();
  for (let c = 0; c < 4; c++) for (let r = 0; r < cols[c].length; r++) {
    const rx = SX[c], ry = SY + r * (SH + SG);
    if (x >= rx && x <= rx + SW && y >= ry && y <= ry + SH) return [c, r];
  }
  return null;
}
function buyUp(u) {
  if (u.free) { SAVE.curse = (SAVE.curse + 1) % (u.max + 1); persist(); SFX.card(SAVE.curse ? 2 : 0); shop.pop[u.id] = 1; return; }
  const r = rk(u.id);
  if (r >= u.max) { shopMsg('이미 최대 랭크'); return; }
  if (upLocked(u)) { shopMsg(`웨이브 ${u.req[Math.min(r, u.req.length - 1)]} 도달 시 해금`); SFX.hurt(); return; }
  const p = upPrice(u, r);
  if (p > SAVE.blood) { shopMsg(`혈정이 ${p - SAVE.blood} 부족하다`); SFX.hurt(); return; }
  SAVE.blood -= p; SAVE.up[u.id] = r + 1; persist();
  shop.pop[u.id] = 1; SFX.pick(); if (u.max === 1 || r + 1 === u.max) { SFX.clear(); flashT = 0.08; }
}
function refundOne(u) {
  if (u.free) { SAVE.curse = Math.max(0, SAVE.curse - 1); persist(); SFX.card(0); return; }
  const r = rk(u.id);
  if (!r) return;
  SAVE.blood += upPrice(u, r - 1); SAVE.up[u.id] = r - 1; persist(); SFX.card(0);
  shopMsg(`${u.name} 1랭크 환불: 혈정 +${upPrice(u, r - 1)}`);
}
function refundAll() {
  let s = 0;
  for (const u of UPG) if (!u.free) { for (let k = 0; k < rk(u.id); k++) s += upPrice(u, k); SAVE.up[u.id] = 0; }
  SAVE.blood += s; SAVE.startWave = 1; persist();
  shopMsg(`전액 환불: 혈정 +${s.toLocaleString()}`); SFX.clear();
}
function closeShop() {
  state = shop.from; shop = null;
  if (tally) tally.afford = affordCount();
}
function updateShop(dt) {
  const s = shop;
  s.t += dt; s.msgT -= dt; s.refundT -= dt;
  for (const k in s.pop) s.pop[k] = Math.max(0, s.pop[k] - dt * 4);
  const cols = shopCols(), hv = shopRowAt(mx, my), b = clickedBtn();
  if (mouseMoved && hv) { s.c = hv[0]; s.r = hv[1]; }
  if (hit('KeyA', 'ArrowLeft')) s.c = (s.c + 3) % 4;
  if (hit('KeyD', 'ArrowRight')) s.c = (s.c + 1) % 4;
  if (hit('KeyW', 'ArrowUp')) s.r--;
  if (hit('KeyS', 'ArrowDown')) s.r++;
  s.r = clamp(s.r, 0, cols[s.c].length - 1);
  const u = cols[s.c][s.r];
  if (b === 'back' || hit('Escape')) { closeShop(); return; }
  if (b === 'start' || hit('Space')) { shop = null; resetGame(); state = 'play'; time = 0; return; }
  if (b === 'refundAll' || hit('KeyR')) {
    if (s.refundT > 0) { refundAll(); s.refundT = 0; } else { s.refundT = 2; shopMsg('한 번 더 누르면 전액 환불'); }
  }
  if (hit('Enter', 'KeyJ')) buyUp(u);
  else if (hit('Mouse0') && hv && !b) buyUp(cols[hv[0]][hv[1]]);
  if (hit('Backspace', 'KeyX')) refundOne(u);
  else if (hit('Mouse2') && hv) refundOne(cols[hv[0]][hv[1]]);
}
// ---------------------------------------------------------------- options (saved with the meta progress)
const OPTS = [
  { id: 'nums', name: '데미지 숫자', labels: ['전부', '크리만', '끄기'], vals: [0, 1, 2], note: '후반 화면이 숫자로 덮일 때' },
  { id: 'fx', name: '이펙트 진하기', labels: ['100%', '70%', '40%'], vals: [1, 0.7, 0.4], note: '베기·폭발 이펙트 투명도' },
  { id: 'vol', name: '소리', labels: ['100%', '60%', '30%', '끄기'], vals: [1, 0.6, 0.3, 0] },
  { id: 'shake', name: '화면 흔들림', labels: ['켜기', '약하게', '끄기'], vals: [1, 0.5, 0] },
];
const OPT_BY = Object.fromEntries(OPTS.map(o => [o.id, o]));
// stored as the choice index; nums is used as the index itself (0 all, 1 crit, 2 off)
function optVal(id) { const o = OPT_BY[id]; return o.vals[Math.min(o.vals.length - 1, SAVE.opt[id] || 0)]; }
let optUI = null;
function openOptions(from) { optUI = { from, row: 0, t: 0 }; state = 'options'; }
function setOpt(id, i) {
  const o = OPT_BY[id];
  SAVE.opt[id] = (i + o.labels.length) % o.labels.length; persist();
  if (id === 'vol' && master) master.gain.value = 0.55 * optVal('vol');
  if (id === 'shake') addShake(8);
  SFX.card(0);
}
function updateOptions(dt) {
  const u = optUI, b = clickedBtn();
  if (hit('Escape', 'KeyO') || b === 'back') { state = u.from; return; }
  if (hit('KeyW', 'ArrowUp')) u.row = (u.row + OPTS.length - 1) % OPTS.length;
  if (hit('KeyS', 'ArrowDown')) u.row = (u.row + 1) % OPTS.length;
  const o = OPTS[u.row];
  if (hit('KeyA', 'ArrowLeft')) setOpt(o.id, (SAVE.opt[o.id] || 0) - 1);
  if (hit('KeyD', 'ArrowRight', 'Enter', 'KeyJ')) setOpt(o.id, (SAVE.opt[o.id] || 0) + 1);
  if (b && b.startsWith('opt:')) { const [, id, i] = b.split(':'); u.row = OPTS.findIndex(q => q.id === id); setOpt(id, +i); }
}
function drawOptions() {
  const u = optUI;
  u.t = (u.t || 0) + uiDt;
  const a = ease.out(u.t / 0.25);
  if (u.from === 'paused') { ctx.fillStyle = `rgba(4,1,4,${0.7 * a})`; ctx.fillRect(0, 0, W, H); } else menuBackdrop(0.8);
  const pw = 760, ph = 470, px = W / 2 - pw / 2, py = H / 2 - ph / 2 - 10 + (1 - a) * 24;
  ctx.globalAlpha = a;
  panel(px, py, pw, ph, { title: '설정', titleSize: 24 });
  OPTS.forEach((o, r) => {
    const y = py + 78 + r * 88, on = u.row === r, hk = anim('optrow:' + r, on ? 1 : 0, 14);
    if (hk > 0.01) { const hg = ctx.createLinearGradient(px + 20, 0, px + pw - 20, 0); hg.addColorStop(0, `rgba(200,40,70,${0.22 * hk})`); hg.addColorStop(1, 'rgba(200,40,70,0)'); ctx.fillStyle = hg; rrect(px + 20, y - 6, pw - 40, 74, 8); ctx.fill(); }
    setFont(19, 700, FONT_HEAD); ctx.textAlign = 'left'; ctx.fillStyle = on ? '#fff' : '#cdb9c0'; ctx.fillText(o.name, px + 44, y + 28);
    if (o.note) { setFont(12, 500); ctx.fillStyle = '#85727a'; ctx.fillText(o.note, px + 44, y + 50); }
    // segmented control with a sliding pill
    const n = o.labels.length, sw = 96, sx0 = px + pw - 44 - n * sw, sy = y + 10, cur = SAVE.opt[o.id] || 0;
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; rrect(sx0, sy, n * sw, 40, 20); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1; rrect(sx0 + 0.5, sy + 0.5, n * sw - 1, 39, 20); ctx.stroke();
    const px2 = anim('optpill:' + o.id, sx0 + cur * sw, 16);
    const pg = ctx.createLinearGradient(0, sy, 0, sy + 40); pg.addColorStop(0, '#d8344f'); pg.addColorStop(1, '#8e1430');
    ctx.fillStyle = pg; rrect(px2 + 3, sy + 3, sw - 6, 34, 17); ctx.fill();
    o.labels.forEach((l, i) => {
      setFont(13, i === cur ? 800 : 600); ctx.textAlign = 'center'; ctx.fillStyle = i === cur ? '#fff' : '#a8949c';
      ctx.fillText(l, sx0 + i * sw + sw / 2, sy + 25);
      uiBtns.push({ id: `opt:${o.id}:${i}`, x: sx0 + i * sw, y: sy, w: sw, h: 40, on: true });
    });
  });
  ctx.globalAlpha = 1;
  uiButton('back', W / 2 - 90, py + ph + 18, 180, 40, '돌아가기', true, '#c9a7b4');
  hintRow([['W/S', '항목'], ['A/D', '바꾸기'], ['Esc', '돌아가기']], W / 2, H - 26, 11);
}

// ---------------------------------------------------------------- character select
let charUI = null;
function openChars() { const i = CHARS.findIndex(c => c.id === SAVE.char); charUI = { sel: Math.max(0, i), msg: '', msgT: 0, pop: 0, t: 0 }; state = 'chars'; }
function charMsg(m) { charUI.msg = m; charUI.msgT = 1.8; }
function charStatus(c) {
  if (SAVE.chars[c.id]) return SAVE.char === c.id ? 'picked' : 'owned';
  if (!c.ready) return 'soon';
  return c.cond() ? 'buyable' : 'locked';
}
function chooseChar(i) {
  const c = CHARS[i], st = charStatus(c);
  if (st === 'owned') { SAVE.char = c.id; persist(); SFX.pick(); charUI.pop = 0.3; }
  else if (st === 'soon') charMsg('스프라이트가 준비되면 추가된다');
  else if (st === 'locked') charMsg(`해금 조건: ${c.condTxt()}`);
  else if (st === 'buyable') {
    if (SAVE.blood < c.price) { charMsg(`혈정이 ${(c.price - SAVE.blood).toLocaleString()} 부족하다`); SFX.hurt(); return; }
    SAVE.blood -= c.price; SAVE.chars[c.id] = true; SAVE.char = c.id; persist();
    SFX.card(4); flashT = 0.15; charUI.pop = 0.5; charMsg(`${c.name} 해금!`);
  }
}
const CHW = 220, CHG = 18, CHX = (W - (CHW * 5 + CHG * 4)) / 2, CHY = 138, CHH = 450;
function updateChars(dt) {
  const u = charUI;
  u.msgT -= dt; u.pop = Math.max(0, u.pop - dt);
  if (hit('KeyA', 'ArrowLeft')) { u.sel = (u.sel + CHARS.length - 1) % CHARS.length; SFX.hover(); }
  if (hit('KeyD', 'ArrowRight')) { u.sel = (u.sel + 1) % CHARS.length; SFX.hover(); }
  if (mouseMoved) for (let i = 0; i < CHARS.length; i++) {
    const x = CHX + i * (CHW + CHG);
    if (mx >= x && mx <= x + CHW && my >= CHY && my <= CHY + CHH && u.sel !== i) { u.sel = i; SFX.hover(); }
  }
  const b = clickedBtn();
  if (b === 'back' || hit('Escape', 'KeyC')) { state = 'title'; return; }
  if (b === 'start' || hit('Space')) { resetGame(); state = 'play'; time = 0; return; }
  if (hit('Enter', 'KeyJ') || hit('Mouse0') && mx >= CHX && mx <= CHX + 5 * CHW + 4 * CHG && my >= CHY && my <= CHY + CHH) chooseChar(u.sel);
}
function drawChars() {
  const u = charUI;
  u.t = (u.t || 0) + uiDt;
  menuBackdrop(0.8);
  screenHeader('캐릭터', '혈정으로 해금한다  ·  해금 조건을 먼저 채워야 살 수 있다');
  bloodReadout(W - 48, 76, 30);
  CHARS.forEach((c, i) => {
    const x = CHX + i * (CHW + CHG), y = CHY, on = u.sel === i, st = charStatus(c), cx = x + CHW / 2;
    const hk = anim('chr:' + i, on ? 1 : 0, 14), ap = ease.back((u.t - i * 0.06) / 0.45);
    const lift = -hk * 12 - (st === 'picked' ? u.pop * 24 : 0) + (1 - clamp01(ap)) * 60;
    ctx.save(); ctx.globalAlpha = clamp01(ap * 1.4); ctx.translate(cx, y + CHH / 2 + lift); ctx.scale(1 + hk * 0.03, 1 + hk * 0.03); ctx.translate(-cx, -(y + CHH / 2));
    const accent = st === 'picked' ? '255,85,119' : st === 'buyable' ? '232,194,122' : st === 'owned' ? '201,167,180' : '110,90,100';
    ctx.shadowColor = `rgba(${accent},${0.25 + hk * 0.45})`; ctx.shadowBlur = 10 + hk * 24;
    const g = ctx.createLinearGradient(0, y, 0, y + CHH); g.addColorStop(0, st === 'picked' ? '#3a1220' : '#22101a'); g.addColorStop(1, '#0c0509');
    ctx.fillStyle = g; rrect(x, y, CHW, CHH, 12); ctx.fill(); ctx.shadowBlur = 0;
    ctx.lineWidth = 1.5; ctx.strokeStyle = `rgba(${accent},${0.55 + hk * 0.45})`; rrect(x + 0.5, y + 0.5, CHW - 1, CHH - 1, 12); ctx.stroke();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(232,194,122,0.18)'; rrect(x + 6.5, y + 6.5, CHW - 13, CHH - 13, 8); ctx.stroke();
    // spotlight + pedestal
    const sg = ctx.createRadialGradient(cx, y + 210, 10, cx, y + 190, 150);
    sg.addColorStop(0, st === 'soon' || st === 'locked' ? 'rgba(90,70,80,0.22)' : `rgba(210,30,70,${0.28 + hk * 0.2})`); sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg; ctx.fillRect(x + 4, y + 40, CHW - 8, 240);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.ellipse(cx, y + 252, 62, 12, 0, 0, Math.PI * 2); ctx.fill();
    const [pa, pf, ps] = c.portrait || ['idle', ((titleT * 8) | 0) % NF('idle'), 1.6];
    ctx.imageSmoothingEnabled = false;
    if (st === 'soon') { drawA(atlasWhite, 'idle', 0, cx, y + 250, 1, { s: 1.6, alpha: 0.08 }); text('?', cx, y + 200, 80, 'rgba(255,255,255,0.25)', 'center', 900, 0, FONT_DISP); }
    else drawA(st === 'locked' ? atlasWhite : atlasImg, pa, c.portrait ? ((titleT * 6) | 0) % NF(pa) : pf, cx, y + 250, 1, { s: ps * (1 + hk * 0.04), alpha: st === 'locked' ? 0.16 : 1 });
    ctx.imageSmoothingEnabled = true;
    setFont(21, 800, FONT_HEAD); let ns = 21; while (ns > 14 && ctx.measureText(c.name).width > CHW - 24) setFont(--ns, 800, FONT_HEAD);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(c.name, cx, y + 296);
    divider(cx, y + 308, CHW - 60, '232,194,122', 0.35);
    setFont(13, 500); ctx.fillStyle = '#dcc6cd';
    c.traits.forEach((t, k) => { let fs = 13; setFont(fs, 500); while (fs > 10 && ctx.measureText(t).width > CHW - 24) setFont(--fs, 500); ctx.fillText(t, cx, y + 332 + k * 21); });
    const sy = y + CHH - 26;
    if (st === 'picked') pill('선택됨', cx, sy, '#c8213d', 12);
    else if (st === 'owned') pill('보유  ·  클릭해서 선택', cx, sy, 'rgba(90,60,72,0.95)', 11);
    else if (st === 'soon') pill('스프라이트 준비 중', cx, sy, 'rgba(50,40,46,0.95)', 11);
    else {
      setFont(11, 600); ctx.fillStyle = st === 'buyable' ? '#8fe0a8' : MUTED; ctx.fillText(c.condTxt(), cx, sy - 26);
      setFont(17, 800, FONT_DISP); const ps2 = c.price.toLocaleString(), pw = ctx.measureText(ps2).width;
      ctx.fillStyle = st === 'buyable' && SAVE.blood >= c.price ? '#ffe2a8' : '#7a6870'; ctx.fillText(ps2, cx + 10, sy + 6);
      drawBloodIcon(cx - pw / 2 - 4, sy, 0.7);
    }
    ctx.restore();
  });
  if (u.msgT > 0) { ctx.globalAlpha = Math.min(1, u.msgT * 2); pill(u.msg, W / 2, CHY + CHH + 40, 'rgba(120,20,40,0.95)', 14); ctx.globalAlpha = 1; }
  uiButton('back', 44, H - 58, 160, 40, '뒤로', true, '#c9a7b4');
  uiButton('start', W - 244, H - 58, 200, 40, '출격', true, '#ff5577');
  hintRow([['A/D', '고르기'], ['Enter', '선택 · 해금'], ['Space', '출격'], ['Esc', '뒤로']], W / 2, H - 38, 11);
}
// shop upgrade -> icon from the generated icon sheet (falls back to a glyph)
const UPG_ICON = { dmg: 'dmg', crit: 'crit', critDmg: 'critDmg', aspd: 'aspd', heat: 'heat', spc: 'rage', boss: 'hunter', overcrit: 'exec',
  hp: 'hp', regen: 'steal', armor: 'armor', dashCd: 'dash', revive: 'pool', xp: 'xp', magnet: 'magnet', greed: 'boom', luck: 'crit',
  startLv: 'wave', gauge: 'bolt', choices: 'clone', reroll: 'ring', banish: 'exec', skip: 'spd', march: 'dash', curse: 'scythe' };
function drawShop() {
  const s = shop;
  if (!s) return;
  menuBackdrop(0.8);
  screenHeader('혈정 상점', '영구 강화  ·  언제든 전액 환불할 수 있다');
  bloodReadout(W - 48, 76, 32);
  setFont(12, 500); ctx.textAlign = 'right'; ctx.fillStyle = MUTED;
  ctx.fillText(`최고 기록  웨이브 ${SAVE.best.wave}  ·  ${SAVE.best.score.toLocaleString()}점`, W - 48, 104);
  if (s.msgT > 0) { ctx.globalAlpha = Math.min(1, s.msgT * 2); pill(s.msg, W / 2, 112, 'rgba(120,20,40,0.95)', 13); ctx.globalAlpha = 1; }
  const cols = shopCols();
  for (let c = 0; c < 4; c++) {
    const ap = ease.out((s.t - c * 0.06) / 0.35);
    ctx.save(); ctx.globalAlpha = ap; ctx.translate(0, (1 - ap) * 24);
    panel(SX[c] - 10, 128, SW + 20, 520, { title: SHOP_HEAD[c], titleSize: 17, r: 10 });
    cols[c].forEach((u, r) => {
      const x = SX[c], y = SY + r * (SH + SG), sel = s.c === c && s.r === r;
      const lv = rk(u.id), maxed = lv >= u.max, lock = upLocked(u), price = u.free ? 0 : upPrice(u, lv);
      const can = !maxed && !lock && (u.free || price <= SAVE.blood), pop = s.pop[u.id] || 0;
      const hk = anim(`shop:${u.id}`, sel ? 1 : 0, 16);
      ctx.save(); ctx.translate(x + SW / 2, y + SH / 2); ctx.scale(1 + pop * 0.05, 1 + pop * 0.05); ctx.translate(-SW / 2, -SH / 2);
      ctx.fillStyle = u.free && lv ? 'rgba(60,8,18,0.9)' : 'rgba(255,255,255,0.03)'; rrect(0, 0, SW, SH, 6); ctx.fill();
      if (hk > 0.01) {
        const hg = ctx.createLinearGradient(0, 0, SW, 0); hg.addColorStop(0, `rgba(200,40,70,${0.35 * hk})`); hg.addColorStop(1, `rgba(200,40,70,${0.04 * hk})`);
        ctx.fillStyle = hg; rrect(0, 0, SW, SH, 6); ctx.fill();
      }
      if (pop > 0) { ctx.fillStyle = `rgba(255,210,120,${pop * 0.4})`; rrect(0, 0, SW, SH, 6); ctx.fill(); }
      ctx.lineWidth = 1;
      ctx.strokeStyle = sel ? hexA(GOLD, 0.6 + 0.4 * hk) : maxed ? 'rgba(232,194,122,0.4)' : can ? 'rgba(255,85,119,0.35)' : 'rgba(255,255,255,0.07)';
      rrect(0.5, 0.5, SW - 1, SH - 1, 6); ctx.stroke();
      // icon
      ctx.globalAlpha = lock ? 0.35 : 1;
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; rrect(6, 7, 36, 36, 6); ctx.fill();
      drawIcon(UPG_ICON[u.id] || u.id, '◆', 24, 25, 30, '#fff');
      ctx.globalAlpha = 1;
      setFont(14, 800); ctx.textAlign = 'left'; ctx.fillStyle = lock ? '#6a5a62' : '#ffffff'; ctx.fillText(u.name, 50, 21);
      // rank pips
      const pips = Math.max(1, u.max), pw = Math.min(9, 84 / pips);
      for (let i = 0; i < pips; i++) { ctx.fillStyle = i < lv ? (u.free ? '#ff3355' : GOLD) : 'rgba(255,255,255,0.12)'; rrect(SW - 10 - (pips - i) * pw, 12, pw - 2, 5, 1); ctx.fill(); }
      const eff = sel && !maxed && !lock ? `${lv ? u.fmt(lv * u.per) + '  →  ' : ''}${u.fmt((lv + 1) * u.per)}` : lv || u.free ? u.fmt(lv * u.per) : '미보유';
      setFont(11, 500); let es = 11; while (es > 9 && ctx.measureText(eff).width > SW - 130) setFont(--es, 500);
      ctx.fillStyle = sel ? '#ffd9e0' : '#9c8890'; ctx.fillText(eff, 50, 39);
      ctx.textAlign = 'right';
      if (u.free) { setFont(12, 800); ctx.fillStyle = '#ff8fa6'; ctx.fillText(lv ? `${lv}단계 · 무료` : '무료', SW - 10, 40); }
      else if (maxed) { setFont(13, 900, FONT_DISP); ctx.fillStyle = GOLD; ctx.fillText('MAX', SW - 10, 40); }
      else if (lock) { setFont(11, 700); ctx.fillStyle = '#8a7680'; ctx.fillText(`잠김 · 웨이브 ${u.req[Math.min(lv, u.req.length - 1)]}`, SW - 10, 40); }
      else {
        setFont(14, 800, FONT_DISP); ctx.fillStyle = can ? '#ffe2a8' : '#ff4f6c';
        const ps = price.toLocaleString(); ctx.fillText(ps, SW - 10, 41);
        drawBloodIcon(SW - 18 - ctx.measureText(ps).width, 36, 0.6);
      }
      ctx.restore();
    });
    ctx.restore();
  }
  uiButton('back', 44, H - 58, 150, 40, '뒤로', true, '#c9a7b4');
  uiButton('refundAll', 204, H - 58, 190, 40, s.refundT > 0 ? '한 번 더 누르면 환불' : '전액 환불', true, '#b45cff');
  uiButton('start', W - 244, H - 58, 200, 40, '출격', true, '#ff5577');
  hintRow([['WASD', '이동'], ['Enter', '구매'], ['X', '1랭크 환불'], ['R', '전액 환불'], ['Space', '출격']], W / 2 + 60, H - 38, 11);
}
function drawBloodIcon(x, y, s = 1) {
  const sp = gemSprites && gemSprites[1];
  if (sp) ctx.drawImage(sp, x - sp.width * s / 2, y - sp.height * s / 2, sp.width * s, sp.height * s);
}
