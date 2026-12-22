"use strict";
// ---------------------------------------------------------------- shop
const SX = [44, 352, 660, 968], SW = 268, SY = 186, SH = 50, SG = 6, SHOP_TOP = 128, SHOP_BOT = 648;
const SHOP_HEAD = ['공격', '생존', '성장', '카드 · 출격 설정'];
const SHOP_BAR = [['back', '뒤로'], ['refundAll', '전액 환불'], ['start', '출격']];
const shopCols = () => [0, 1, 2, 3].map(c => UPG.filter(u => u.col === c));
// column panel heights follow their content; the shorter columns leave room for the detail panel below them
const shopColH = n => SY - SHOP_TOP + n * (SH + SG) - SG + 16;
function shopDetailRect() {
  const cols = shopCols(), longest = Math.max(...cols.map(c => c.length));
  const short = [0, 1, 2, 3].filter(c => cols[c].length < longest);
  const span = short.length ? short : [1, 2, 3];
  const c0 = Math.min(...span), c1 = Math.max(...span);
  const y = SHOP_TOP + Math.max(...span.map(c => shopColH(cols[c].length))) + 12;
  return { x: SX[c0] - 10, y, w: SX[c1] + SW + 10 - (SX[c0] - 10), h: Math.max(96, SHOP_BOT - y), cols: span };
}
// effect text without the item name repeated in front ('공격력 +4%' -> '+4%')
function upEff(u, v) {
  const s = u.fmt(v);
  return s.startsWith(u.name + ' ') ? s.slice(u.name.length + 1) : s;
}
function upReq(u) { return u.req ? u.req[Math.min(rk(u.id), u.req.length - 1)] : 0; }
function openShop(from) { shop = { from, c: 0, r: 0, bar: -1, t: 0, pop: {}, refundT: 0, msg: '', msgT: 0, good: false, lockId: null, lockT: 0, fly: [] }; state = 'shop'; }
function shopMsg(m, good = false) { shop.msg = m; shop.msgT = 1.8; shop.good = good; }
function shopRowAt(x, y) {
  const cols = shopCols();
  for (let c = 0; c < 4; c++) for (let r = 0; r < cols[c].length; r++) {
    const rx = SX[c], ry = SY + r * (SH + SG);
    if (x >= rx && x <= rx + SW && y >= ry && y <= ry + SH) return [c, r];
  }
  return null;
}
// a second confirm on the item just bought is ignored for a moment, so a double press doesn't buy two ranks
const SHOP_REBUY_LOCK = 0.5;
function buyUp(u) {
  if (shop.lockT > 0 && shop.lockId === u.id) return;
  if (u.free) { SAVE.curse = (SAVE.curse + 1) % (u.max + 1); persist(); SFX.card(SAVE.curse ? 2 : 0); shop.pop[u.id] = 1; shop.lockId = u.id; shop.lockT = SHOP_REBUY_LOCK; return; }
  const r = rk(u.id);
  if (r >= u.max) { shopMsg('최대 단계'); return; }
  if (upLocked(u)) { shopMsg(`웨이브 ${upReq(u)} 도달 시 해금`); SFX.deny(); return; }
  const p = upPrice(u, r);
  if (p > SAVE.blood) { shopMsg(`혈정 ${(p - SAVE.blood).toLocaleString()} 부족`); SFX.deny(); return; }
  SAVE.blood -= p; SAVE.up[u.id] = r + 1; persist();
  shop.pop[u.id] = 1; SFX.pick(); shop.lockId = u.id; shop.lockT = SHOP_REBUY_LOCK;
  shopMsg(u.max === 1 ? `${u.name} 구매` : `${u.name} ${r + 1}단계 구매`, true);
  shop.fly.push({ id: u.id, txt: '-' + p.toLocaleString(), t: 0 }); if (u.max === 1 || r + 1 === u.max) { SFX.clear(); flashT = 0.08; }
}
function refundOne(u) {
  if (u.free) { SAVE.curse = Math.max(0, SAVE.curse - 1); persist(); SFX.card(0); return; }
  const r = rk(u.id);
  if (!r) return;
  SAVE.blood += upPrice(u, r - 1); SAVE.up[u.id] = r - 1; persist(); SFX.card(0);
  shopMsg(`${u.name} 1단계 환불: 혈정 +${upPrice(u, r - 1).toLocaleString()}`, true);
}
function refundAll() {
  let s = 0;
  for (const u of UPG) if (!u.free) { for (let k = 0; k < rk(u.id); k++) s += upPrice(u, k); SAVE.up[u.id] = 0; }
  SAVE.blood += s; SAVE.startWave = 1; persist();
  shopMsg(`전액 환불: 혈정 +${s.toLocaleString()}`, true); SFX.clear();
}
function closeShop() {
  state = shop.from; shop = null;
  if (tally) tally.afford = affordCount();
}
function shopBar(id) {
  const s = shop;
  if (id === 'back') { SFX.ui(); closeShop(); return true; }
  if (id === 'start') { SFX.ui(); shop = null; startRun(); return true; }
  if (id === 'refundAll') { if (s.refundT > 0) { refundAll(); s.refundT = 0; } else { s.refundT = 2; shopMsg('한 번 더 누르면 전액 환불'); } }
  return false;
}
function updateShop(dt) {
  const s = shop;
  s.t += dt; s.msgT -= dt; s.refundT -= dt; s.lockT -= dt;
  for (const f of s.fly) f.t += dt;
  s.fly = s.fly.filter(f => f.t < 0.9);
  for (const k in s.pop) s.pop[k] = Math.max(0, s.pop[k] - dt * 4);
  const cols = shopCols(), hv = shopRowAt(mx, my), b = clickedBtn();
  // Esc while the refund-all confirm is up only cancels that confirm
  if (navBack()) { if (s.refundT > 0) { s.refundT = 0; shopMsg('전액 환불 취소'); SFX.hover(); return; } SFX.ui(); closeShop(); return; }
  if (b && SHOP_BAR.some(q => q[0] === b)) { if (shopBar(b)) return; }
  // keyboard: grid of upgrades, S past the last row drops to the button bar
  const prev = [s.c, s.r, s.bar];
  if (s.bar >= 0) {
    if (navLeft()) s.bar = (s.bar + SHOP_BAR.length - 1) % SHOP_BAR.length;
    if (navRight()) s.bar = (s.bar + 1) % SHOP_BAR.length;
    if (navUp()) { s.bar = -1; s.r = cols[s.c].length - 1; }
    else if (navOk()) { if (shopBar(SHOP_BAR[s.bar][0])) return; }
  } else {
    if (navLeft()) s.c = (s.c + 3) % 4;
    if (navRight()) s.c = (s.c + 1) % 4;
    if (navUp()) s.r = Math.max(0, s.r - 1);
    if (navDown()) { if (s.r >= cols[s.c].length - 1) s.bar = s.c === 0 ? 0 : s.c === 1 ? 1 : 2; else s.r++; }
    s.r = clamp(s.r, 0, cols[s.c].length - 1);
    if (s.bar < 0) {
      if (navOk()) buyUp(cols[s.c][s.r]);
      if (hit('Backspace', 'KeyX', 'Delete')) refundOne(cols[s.c][s.r]);
    }
  }
  // mouse: the first click selects (and shows the details), a click on the selected item buys; right click refunds one rank
  if (hv && okHit('Mouse0') && !b) {
    if (s.bar < 0 && s.c === hv[0] && s.r === hv[1]) buyUp(cols[hv[0]][hv[1]]);
    else { s.c = hv[0]; s.r = hv[1]; s.bar = -1; }
  }
  if (hit('Mouse2') && hv) { s.c = hv[0]; s.r = hv[1]; s.bar = -1; refundOne(cols[hv[0]][hv[1]]); }
  if (prev[0] !== s.c || prev[1] !== s.r || prev[2] !== s.bar) SFX.hover();
}
// ---------------------------------------------------------------- options (saved with the meta progress)
// every row: three choices, strongest first (보통 / 약하게 / 끄기 or the closest fit)
const OPTS = [
  { id: 'nums', name: '피해 숫자', labels: ['전부', '치명타만', '끄기'], vals: [0, 1, 2], note: '숫자가 화면을 가리면 줄이기' },
  { id: 'fx', name: '이펙트 세기', labels: ['보통', '약하게', '아주 약하게'], vals: [1, 0.65, 0.35], note: '베기·폭발이 적을 가리면 줄이기' },
  { id: 'vol', name: '효과음', labels: ['보통', '작게', '끄기'], vals: [1, 0.45, 0], note: '타격·처치·메뉴 소리' },
  { id: 'music', name: '음악', labels: ['보통', '작게', '끄기'], vals: [1, 0.45, 0], note: '효과음이 잘 안 들리면 줄이기' },
  { id: 'shake', name: '화면 흔들림', labels: ['보통', '약하게', '끄기'], vals: [1, 0.5, 0], note: '멀미가 나면 줄이기' },
];
// saves from before the 3-step sound row (100/60/30/off): 60%, 30% -> 작게, off -> 끄기
if (!SAVE.opt.v3) { const v = SAVE.opt.vol || 0; SAVE.opt.vol = v >= 3 ? 2 : v >= 1 ? 1 : 0; SAVE.opt.v3 = true; persist(); }
const OPT_BY = Object.fromEntries(OPTS.map(o => [o.id, o]));
// stored as the choice index; nums is used as the index itself (0 all, 1 crit, 2 off)
function optVal(id) { const o = OPT_BY[id]; return o.vals[Math.min(o.vals.length - 1, SAVE.opt[id] || 0)]; }
let optUI = null;
function openOptions(from) { optUI = { from, row: 0, t: 0 }; state = 'options'; }
function setOpt(id, i) {
  const o = OPT_BY[id];
  SAVE.opt[id] = (i + o.labels.length) % o.labels.length; persist();
  if (id === 'vol' || id === 'music') audioOpts();
  if (id === 'shake') addShake(8);
  SFX.card(0);
}
function updateOptions(dt) {
  const u = optUI, b = clickedBtn();
  if (navBack() || b === 'back') { SFX.ui(); state = u.from; return; }
  // the last row is the back button
  const n = OPTS.length + 1;
  if (navUp()) { u.row = (u.row + n - 1) % n; SFX.hover(); }
  if (navDown()) { u.row = (u.row + 1) % n; SFX.hover(); }
  if (u.row === OPTS.length) { if (navOk()) { SFX.ui(); state = u.from; } return; }
  const o = OPTS[u.row];
  if (navLeft()) setOpt(o.id, (SAVE.opt[o.id] || 0) - 1);
  if (navRight() || navOk()) setOpt(o.id, (SAVE.opt[o.id] || 0) + 1);
  if (b && b.startsWith('opt:')) { const [, id, i] = b.split(':'); u.row = OPTS.findIndex(q => q.id === id); setOpt(id, +i); }
}
function drawOptions() {
  const u = optUI;
  u.t = (u.t || 0) + uiDt;
  const a = ease.out(u.t / 0.25);
  if (u.from === 'paused') { ctx.fillStyle = `rgba(4,1,4,${0.7 * a})`; ctx.fillRect(0, 0, W, H); } else menuBackdrop(0.8);
  const RH = 82, pw = 760, ph = 76 + OPTS.length * RH + 14, px = W / 2 - pw / 2, py = H / 2 - (ph + 58) / 2 + (1 - a) * 24;
  ctx.globalAlpha = a;
  panel(px, py, pw, ph, { title: '설정', titleSize: 24 });
  // every segmented control has the same width and right edge, whatever its number of choices
  const segW = 360, segX = px + pw - 44 - segW;
  OPTS.forEach((o, r) => {
    const y = py + 70 + r * RH, on = u.row === r, hk = anim('optrow:' + r, on ? 1 : 0, 14);
    if (hk > 0.01) { const hg = ctx.createLinearGradient(px + 20, 0, px + pw - 20, 0); hg.addColorStop(0, `rgba(200,40,70,${0.22 * hk})`); hg.addColorStop(1, 'rgba(200,40,70,0)'); ctx.fillStyle = hg; rrect(px + 20, y, pw - 40, RH - 8, 8); ctx.fill(); }
    const cy = y + (RH - 8) / 2;
    setFont(19, 700, FONT_HEAD); ctx.textAlign = 'left'; ctx.fillStyle = on ? '#fff' : '#cdb9c0'; ctx.fillText(o.name, px + 44, cy - 4);
    setFont(12, 500); ctx.fillStyle = on ? '#b39ca5' : '#85727a'; ctx.fillText(o.note, px + 44, cy + 17);
    // segmented control with a sliding pill
    const n = o.labels.length, sw = segW / n, sy = cy - 20, cur = SAVE.opt[o.id] || 0;
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; rrect(segX, sy, segW, 40, 20); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1; rrect(segX + 0.5, sy + 0.5, segW - 1, 39, 20); ctx.stroke();
    const px2 = anim('optpill:' + o.id, segX + cur * sw, 16);
    const pg = ctx.createLinearGradient(0, sy, 0, sy + 40); pg.addColorStop(0, '#d8344f'); pg.addColorStop(1, '#8e1430');
    ctx.fillStyle = pg; rrect(px2 + 3, sy + 3, sw - 6, 34, 17); ctx.fill();
    o.labels.forEach((l, i) => {
      setFont(13, i === cur ? 800 : 600); ctx.textAlign = 'center'; ctx.fillStyle = i === cur ? '#fff' : '#a8949c';
      ctx.fillText(l, segX + i * sw + sw / 2, sy + 25);
      uiBtns.push({ id: `opt:${o.id}:${i}`, x: segX + i * sw, y: sy, w: sw, h: 40, on: true });
    });
  });
  ctx.globalAlpha = 1;
  uiButton('back', W / 2 - 90, py + ph + 18, 180, 40, '뒤로', true, '#c9a7b4', u.row === OPTS.length);
  hintRow([['W/S', '항목'], ['A/D', '바꾸기'], ['Esc', '뒤로']], W / 2, H - 26, 11);
}

// ---------------------------------------------------------------- character select
let charUI = null;
const CHAR_BAR = [['back', '뒤로'], ['start', '출격']];
function openChars() { const i = CHARS.findIndex(c => c.id === SAVE.char); charUI = { sel: Math.max(0, i), bar: -1, buy: -1, msg: '', msgT: 0, pop: 0, t: 0 }; state = 'chars'; }
function charMsg(m) { charUI.msg = m; charUI.msgT = 1.8; }
function charStatus(c) {
  if (SAVE.chars[c.id]) return SAVE.char === c.id ? 'picked' : 'owned';
  if (!c.ready) return 'soon';
  return c.cond() ? 'buyable' : 'locked';
}
// unlocking costs a lot, so it takes a second press on the same card
function chooseChar(i) {
  const c = CHARS[i], st = charStatus(c), u = charUI;
  if (st === 'owned') { SAVE.char = c.id; persist(); SFX.pick(); u.pop = 0.3; }
  else if (st === 'soon') charMsg('준비 중인 캐릭터');
  else if (st === 'locked') { charMsg(`해금 조건: ${c.condTxt()}`); SFX.deny(); }
  else if (st === 'buyable') {
    if (SAVE.blood < c.price) { charMsg(`조건 달성 · 혈정 ${(c.price - SAVE.blood).toLocaleString()} 부족`); SFX.deny(); return; }
    if (u.buy !== i) { u.buy = i; charMsg(`한 번 더 누르면 해금 (혈정 ${c.price.toLocaleString()})`); SFX.card(1); return; }
    SAVE.blood -= c.price; SAVE.chars[c.id] = true; SAVE.char = c.id; persist(); u.buy = -1;
    SFX.card(4); flashT = 0.15; u.pop = 0.5; charMsg(`${c.name} 해금`);
  }
}
const CHW = 220, CHG = 18, CHX = (W - (CHW * 5 + CHG * 4)) / 2, CHY = 138, CHH = 450;
function updateChars(dt) {
  const u = charUI, prev = [u.sel, u.bar];
  u.msgT -= dt; u.pop = Math.max(0, u.pop - dt);
  const b = clickedBtn();
  if (navBack() || b === 'back') { SFX.ui(); state = 'title'; return; }
  if (b === 'start') { SFX.ui(); startRun(); return; }
  if (u.bar >= 0) {
    if (navLeft() || navRight()) u.bar = 1 - u.bar;
    if (navUp()) u.bar = -1;
    else if (navOk()) { SFX.ui(); if (u.bar === 0) state = 'title'; else startRun(); return; }
  } else {
    if (navLeft()) u.sel = (u.sel + CHARS.length - 1) % CHARS.length;
    if (navRight()) u.sel = (u.sel + 1) % CHARS.length;
    if (navDown()) u.bar = 1;
    else if (navOk()) chooseChar(u.sel);
  }
  let hov = -1;
  for (let i = 0; i < CHARS.length; i++) { const x = CHX + i * (CHW + CHG); if (mx >= x && mx <= x + CHW && my >= CHY && my <= CHY + CHH) hov = i; }
  if (mouseMoved && hov >= 0) { u.sel = hov; u.bar = -1; }
  if (hov >= 0 && okHit('Mouse0')) { u.sel = hov; u.bar = -1; chooseChar(hov); }
  if (u.sel !== prev[0]) u.buy = -1;
  if (u.sel !== prev[0] || u.bar !== prev[1]) SFX.hover();
}
let atlasDark = null;
// closed padlock, centred at (x, y)
function drawPadlock(x, y, s = 1, col = 'rgba(200,170,180,0.85)') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = col; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, -6, 8, Math.PI, 0); ctx.lineTo(8, 2); ctx.moveTo(-8, -6); ctx.lineTo(-8, 2); ctx.stroke();
  ctx.fillStyle = col; rrect(-13, 0, 26, 20, 4); ctx.fill();
  ctx.fillStyle = 'rgba(20,8,12,0.9)'; ctx.beginPath(); ctx.arc(0, 8, 3, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-1.5, 9, 3, 6);
  ctx.restore();
}
function drawChars() {
  const u = charUI;
  u.t = (u.t || 0) + uiDt;
  if (!atlasDark && ready) atlasDark = atlasImg.map(p => tint(p, '#12080c'));
  menuBackdrop(0.8);
  screenHeader('캐릭터', '조건을 채운 뒤 혈정으로 해금');
  bloodReadout(W - 48, 76, 30);
  CHARS.forEach((c, i) => {
    const x = CHX + i * (CHW + CHG), y = CHY, on = u.sel === i && u.bar < 0, st = charStatus(c), cx = x + CHW / 2;
    const closed = st === 'locked' || st === 'buyable' || st === 'soon';
    const hk = anim('chr:' + i, on ? 1 : 0, 14), ap = ease.back((u.t - i * 0.06) / 0.45);
    const lift = -hk * 8 - (st === 'picked' ? u.pop * 24 : 0) + (1 - clamp01(ap)) * 60;
    ctx.save(); ctx.globalAlpha = clamp01(ap * 1.4); ctx.translate(0, lift);
    const accent = st === 'picked' ? '255,85,119' : st === 'buyable' ? '232,194,122' : st === 'owned' ? '201,167,180' : '110,90,100';
    ctx.shadowColor = `rgba(${accent},${0.25 + hk * 0.45})`; ctx.shadowBlur = 10 + hk * 24;
    const g = ctx.createLinearGradient(0, y, 0, y + CHH); g.addColorStop(0, st === 'picked' ? '#3a1220' : closed ? '#170b11' : '#22101a'); g.addColorStop(1, '#0a0408');
    ctx.fillStyle = g; rrect(x, y, CHW, CHH, 12); ctx.fill(); ctx.shadowBlur = 0;
    ctx.lineWidth = 1.5; ctx.strokeStyle = `rgba(${accent},${0.55 + hk * 0.45})`; rrect(x + 0.5, y + 0.5, CHW - 1, CHH - 1, 12); ctx.stroke();
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(232,194,122,0.18)'; rrect(x + 6.5, y + 6.5, CHW - 13, CHH - 13, 8); ctx.stroke();
    // spotlight + pedestal
    const sg = ctx.createRadialGradient(cx, y + 210, 10, cx, y + 190, 150);
    sg.addColorStop(0, closed ? `rgba(120,20,40,${0.12 + hk * 0.1})` : `rgba(210,30,70,${0.28 + hk * 0.2})`); sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg; ctx.fillRect(x + 4, y + 40, CHW - 8, 240);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.ellipse(cx, y + 252, 62, 12, 0, 0, Math.PI * 2); ctx.fill();
    const [pa, pf, ps] = c.portrait || ['idle', ((titleT * 8) | 0) % NF('idle'), 1.6];
    const fi = c.portrait ? ((titleT * 6) | 0) % NF(pa) : pf;
    ctx.imageSmoothingEnabled = false;
    if (closed) {
      // a dark silhouette with a faint rim of light, and a padlock over it
      if (st === 'soon' || !atlasDark) drawA(atlasWhite, 'idle', 0, cx, y + 250, 1, { s: 1.6, alpha: 0.06 });
      else {
        ctx.save(); ctx.shadowColor = st === 'buyable' ? 'rgba(232,194,122,0.75)' : 'rgba(190,40,70,0.6)'; ctx.shadowBlur = 10 + hk * 8;
        drawA(atlasDark, pa, fi, cx, y + 250, 1, { s: ps * (1 + hk * 0.04) });
        ctx.restore();
      }
      ctx.imageSmoothingEnabled = true;
      // conditions met: '해금 가능' only once the blood is there too
      if (st === 'buyable') pill(SAVE.blood >= c.price ? '해금 가능' : `조건 달성 · 혈정 ${(c.price - SAVE.blood).toLocaleString()} 부족`, cx, y + 160, SAVE.blood >= c.price ? '#8a6a32' : 'rgba(90,60,40,0.95)', 12);
      else drawPadlock(cx, y + 152, 1.3);
    } else drawA(atlasImg, pa, fi, cx, y + 250, 1, { s: ps * (1 + hk * 0.04) });
    ctx.imageSmoothingEnabled = true;
    setFont(21, 800, FONT_HEAD); let ns = 21; while (ns > 14 && ctx.measureText(c.name).width > CHW - 24) setFont(--ns, 800, FONT_HEAD);
    ctx.textAlign = 'center'; ctx.fillStyle = closed ? '#cdb9c0' : '#fff'; ctx.fillText(c.name, cx, y + 296);
    divider(cx, y + 308, CHW - 60, '232,194,122', 0.35);
    c.traits.forEach((t, k) => { let fs = 13; setFont(fs, 500); while (fs > 10 && ctx.measureText(t).width > CHW - 24) setFont(--fs, 500); ctx.fillStyle = '#dcc6cd'; ctx.fillText(t, cx, y + 332 + k * 21); });
    const sy = y + CHH - 26;
    if (st === 'picked') pill('선택됨', cx, sy, '#c8213d', 12);
    else if (st === 'owned') pill('보유', cx, sy, 'rgba(90,60,72,0.95)', 11);
    else if (st === 'soon') pill('준비 중', cx, sy, 'rgba(50,40,46,0.95)', 11);
    else {
      setFont(11, 600); ctx.fillStyle = st === 'buyable' ? '#8fe0a8' : MUTED; ctx.fillText(c.condTxt(), cx, sy - 26);
      setFont(17, 800, FONT_DISP); const ps2 = c.price.toLocaleString(), pw = ctx.measureText(ps2).width;
      ctx.fillStyle = st === 'buyable' && SAVE.blood >= c.price ? '#ffe2a8' : '#7a6870'; ctx.fillText(ps2, cx + 10, sy + 6);
      drawBloodIcon(cx - pw / 2 - 4, sy, 0.7);
    }
    ctx.restore();
  });
  if (u.msgT > 0) { ctx.globalAlpha = Math.min(1, u.msgT * 2); pill(u.msg, W / 2, CHY + CHH + 40, 'rgba(120,20,40,0.95)', 14); ctx.globalAlpha = 1; }
  uiButton('back', 44, H - 58, 160, 40, '뒤로', true, '#c9a7b4', u.bar === 0);
  uiButton('start', W - 244, H - 58, 200, 40, '출격', true, '#ff5577', u.bar === 1);
  hintRow(u.bar >= 0 ? [['A/D', '버튼 고르기'], ['W', '캐릭터 목록으로'], ['Enter', '결정'], ['Esc', '뒤로']]
    : [['A/D', '고르기'], ['Enter', '선택 · 해금'], ['S', '출격으로 이동'], ['Esc', '뒤로']], W / 2, H - 38, 11);
}
// shop upgrade -> icon from the generated icon sheet (falls back to a glyph); one icon per item
const UPG_ICON = { dmg: 'dmg', crit: 'crit', critDmg: 'critDmg', aspd: 'aspd', heat: 'heat', spc: 'rage', boss: 'hunter', overcrit: 'kb',
  hp: 'hp', regen: 'steal', armor: 'armor', dashCd: 'dash', revive: 'pool', xp: 'xp', magnet: 'magnet', greed: 'boom', luck: 'ring',
  startLv: 'wave', gauge: 'bolt', choices: 'clone', reroll: 'comboT', banish: 'exec', skip: 'spd', march: 'area', curse: 'scythe' };
// one-line summary under an item's name: current effect -> next rank, or what blocks it.
// returns candidates from most to least detailed; the row uses the first that fits
// nothing bought yet reads '없음' (not '+0%' / '-0%' / '0회')
function upLine(u) {
  const lv = rk(u.id);
  if (u.free) return lv ? [`${lv}단계: ${upEff(u, lv * u.per)}`, upEff(u, lv * u.per)] : [upEff(u, 0)];
  if (lv >= u.max) return u.max === 1 ? ['보유'] : [`${upEff(u, lv * u.per)}  ·  최대`, upEff(u, lv * u.per)];
  if (upLocked(u)) return [`웨이브 ${upReq(u)} 도달 시 해금`];
  const z = upEff(u, 0), c = lv ? upEff(u, lv * u.per) : (/(^|[^0-9.])0(?![0-9])/.test(z) || /없음/.test(z) ? '없음' : z), n = upEff(u, (lv + 1) * u.per);
  if (u.max === 1) return n === '있음' || n === '보유' ? ['구매 시 적용'] : [`${c}  →  ${n}`, n];
  return lv ? [`${c}  →  ${n}`, `현재 ${c}`, c] : [`${c}  →  ${n}`, n];
}
// first candidate that fits maxW (shrinking the font a step), else the last one cut with an ellipsis
function fitLine(cands, maxW, size = 11) {
  for (const fs of [size, size - 1]) for (const t of cands) { setFont(fs, 500); if (ctx.measureText(t).width <= maxW) return t; }
  let t = cands[cands.length - 1];
  while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t + '…';
}
function drawShopDetail(u, d, a) {
  const lv = rk(u.id), maxed = lv >= u.max, lock = upLocked(u), price = u.free ? 0 : upPrice(u, lv);
  ctx.save(); ctx.globalAlpha = a;
  panel(d.x, d.y, d.w, d.h, { r: 10 });
  const cy = d.y + d.h / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; rrect(d.x + 22, cy - 32, 64, 64, 8); ctx.fill();
  ctx.globalAlpha = a * (lock ? 0.45 : 1); drawIcon(UPG_ICON[u.id] || u.id, '◆', d.x + 54, cy, 54, '#fff'); ctx.globalAlpha = a;
  const tx = d.x + 104;
  setFont(19, 800, FONT_HEAD); ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.fillText(u.name, tx, d.y + 34);
  const nw = ctx.measureText(u.name).width;
  setFont(12, 600); ctx.fillStyle = MUTED;
  ctx.fillText(u.free ? `${lv}/${u.max}단계  ·  무료` : `${lv}/${u.max}단계`, tx + nw + 12, d.y + 34);
  // effect: now -> next
  setFont(14, 600);
  let ly = d.y + 60;
  const z0 = upEff(u, 0), now = u.free || lv ? upEff(u, lv * u.per) : (/(^|[^0-9.])0(?![0-9])/.test(z0) || /없음/.test(z0) ? '없음' : z0);
  const next = u.free ? (lv < u.max ? upEff(u, (lv + 1) * u.per) : upEff(u, 0)) : maxed ? '' : upEff(u, (lv + 1) * u.per);
  ctx.fillStyle = '#e9d6dc'; ctx.fillText(`현재  ${now}`, tx, ly);
  if (next) { const w0 = ctx.measureText(`현재  ${now}`).width; ctx.fillStyle = lock ? '#8a7680' : '#ffd38a'; ctx.fillText(`→   다음 단계  ${next}`, tx + w0 + 18, ly); }
  if (u.desc) { setFont(12, 500); ctx.fillStyle = '#a8949c'; wrapText(u.desc, d.w - 360).slice(0, 2).forEach((l, i) => ctx.fillText(l, tx, ly + 22 + i * 17)); }
  else if (lock) { setFont(12, 600); ctx.fillStyle = '#c98a96'; ctx.fillText(`웨이브 ${upReq(u)} 도달 시 해금`, tx, ly + 22); }
  // right side: price and what Enter / X do here
  const rx = d.x + d.w - 28;
  ctx.textAlign = 'right';
  if (u.free) { setFont(18, 800); ctx.fillStyle = '#ff8fa6'; ctx.fillText('무료', rx, d.y + 40); }
  else if (maxed) { setFont(18, 800); ctx.fillStyle = GOLD; ctx.fillText(u.max === 1 ? '보유' : '최대 단계', rx, d.y + 40); }
  else if (lock) { setFont(16, 800); ctx.fillStyle = '#8a7680'; ctx.fillText('잠김', rx, d.y + 40); }
  else {
    setFont(24, 800, FONT_DISP); const ps = price.toLocaleString(), pw = ctx.measureText(ps).width;
    ctx.fillStyle = price <= SAVE.blood ? '#ffe2a8' : '#ff4f6c'; ctx.fillText(ps, rx, d.y + 44);
    drawBloodIcon(rx - pw - 14, d.y + 36, 0.85);
  }
  setFont(12, 500); ctx.fillStyle = '#9c8890';
  const act = u.free ? '단계 올리기' : maxed || lock ? '' : price <= SAVE.blood ? '구매' : `혈정 ${(price - SAVE.blood).toLocaleString()} 부족`;
  const parts = [];
  if (act) parts.push(act === '구매' || act === '단계 올리기' ? `Enter · 다시 클릭: ${act}` : act);
  if (lv > 0) parts.push(`X · 우클릭: ${u.free ? '1단계 내리기' : `1단계 환불 (+${upPrice(u, lv - 1).toLocaleString()})`}`);
  parts.forEach((p, i) => ctx.fillText(p, rx, d.y + 68 + i * 18));
  ctx.restore();
}
function drawShop() {
  const s = shop;
  if (!s) return;
  menuBackdrop(0.8);
  screenHeader('혈정 상점', '영구 강화  ·  언제든 전액 환불 가능');
  bloodReadout(W - 48, 76, 32);
  setFont(12, 500); ctx.textAlign = 'right'; ctx.fillStyle = MUTED;
  ctx.fillText(SAVE.best.wave ? `최고 기록  웨이브 ${SAVE.best.wave}  ·  ${SAVE.best.score.toLocaleString()}점` : '아직 기록 없음', W - 48, 104);
  const cols = shopCols(), hv = shopRowAt(mx, my), d = shopDetailRect();
  for (let c = 0; c < 4; c++) {
    const ap = ease.out((s.t - c * 0.06) / 0.35);
    ctx.save(); ctx.globalAlpha = ap; ctx.translate(0, (1 - ap) * 24);
    panel(SX[c] - 10, SHOP_TOP, SW + 20, d.cols.includes(c) ? shopColH(cols[c].length) : SHOP_BOT - SHOP_TOP, { title: SHOP_HEAD[c], titleSize: 17, r: 10 });
    cols[c].forEach((u, r) => {
      const x = SX[c], y = SY + r * (SH + SG), sel = s.bar < 0 && s.c === c && s.r === r, hov = PTR.on && hv && hv[0] === c && hv[1] === r;
      const lv = rk(u.id), maxed = lv >= u.max, lock = upLocked(u), price = u.free ? 0 : upPrice(u, lv);
      const can = !maxed && !lock && (u.free || price <= SAVE.blood), pop = s.pop[u.id] || 0;
      const hk = anim(`shop:${u.id}`, sel ? 1 : 0, 16);
      ctx.save(); ctx.translate(x + SW / 2, y + SH / 2); ctx.scale(1 + pop * 0.05, 1 + pop * 0.05); ctx.translate(-SW / 2, -SH / 2);
      ctx.fillStyle = u.free && lv ? 'rgba(60,8,18,0.9)' : hov && !sel ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.03)'; rrect(0, 0, SW, SH, 6); ctx.fill();
      if (hk > 0.01) {
        const hg = ctx.createLinearGradient(0, 0, SW, 0); hg.addColorStop(0, `rgba(200,40,70,${0.35 * hk})`); hg.addColorStop(1, `rgba(200,40,70,${0.04 * hk})`);
        ctx.fillStyle = hg; rrect(0, 0, SW, SH, 6); ctx.fill();
      }
      if (pop > 0) { ctx.fillStyle = `rgba(255,210,120,${pop * 0.4})`; rrect(0, 0, SW, SH, 6); ctx.fill(); }
      // only the selected row gets a strong outline (affordable rows are told apart by the price colour)
      ctx.lineWidth = sel ? 1.5 : 1;
      ctx.strokeStyle = sel ? hexA(GOLD, 0.6 + 0.4 * hk) : hov ? 'rgba(255,255,255,0.22)' : maxed ? 'rgba(232,194,122,0.3)' : 'rgba(255,255,255,0.07)';
      rrect(0.5, 0.5, SW - 1, SH - 1, 6); ctx.stroke();
      // icon
      ctx.globalAlpha = lock ? 0.35 : 1;
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; rrect(6, 7, 36, 36, 6); ctx.fill();
      drawIcon(UPG_ICON[u.id] || u.id, '◆', 24, 25, 30, '#fff');
      ctx.globalAlpha = 1;
      setFont(14, 800); ctx.textAlign = 'left'; ctx.fillStyle = lock ? '#7a6870' : '#ffffff'; ctx.fillText(u.name, 50, 21);
      // rank pips
      const pips = Math.max(1, u.max), pw = Math.min(9, 84 / pips);
      for (let i = 0; i < pips; i++) { ctx.fillStyle = i < lv ? (u.free ? '#ff3355' : GOLD) : 'rgba(255,255,255,0.12)'; rrect(SW - 10 - (pips - i) * pw, 12, pw - 2, 5, 1); ctx.fill(); }
      const right = u.free ? 40 : maxed ? 40 : lock ? 30 : 16 + (setFont(14, 800, FONT_DISP), ctx.measureText(price.toLocaleString()).width) + 14;
      const eff = fitLine(upLine(u), SW - 50 - right);
      ctx.fillStyle = lock ? '#8a7680' : sel ? '#ffd9e0' : lv ? '#c9b3bb' : '#8f7c84'; ctx.fillText(eff, 50, 39);
      ctx.textAlign = 'right';
      if (u.free) { setFont(12, 800); ctx.fillStyle = '#ff8fa6'; ctx.fillText('무료', SW - 10, 40); }
      else if (maxed) { setFont(12, 800); ctx.fillStyle = GOLD; ctx.fillText('최대', SW - 10, 40); }
      else if (lock) drawPadlock(SW - 20, 34, 0.5, 'rgba(160,130,140,0.8)');
      else {
        setFont(14, 800, FONT_DISP); ctx.fillStyle = can ? '#ffe2a8' : '#a8505f';
        const ps = price.toLocaleString(); ctx.fillText(ps, SW - 10, 41);
        drawBloodIcon(SW - 18 - ctx.measureText(ps).width, 36, 0.6);
      }
      ctx.restore();
    });
    ctx.restore();
  }
  // purchase feedback: the price floats up off the row that was just bought
  for (const f of s.fly) {
    const c = cols.findIndex(col => col.some(u => u.id === f.id)), r = c >= 0 ? cols[c].findIndex(u => u.id === f.id) : -1;
    if (r < 0) continue;
    const k = f.t / 0.9;
    ctx.save(); ctx.globalAlpha = 1 - k * k;
    setFont(16, 800); ctx.textAlign = 'right'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,3,6,0.9)';
    // rises only inside its own row, so it never sits on the price of the row above
    const fx = SX[c] + SW - 10, fy = SY + r * (SH + SG) + 32 - ease.out(k) * 14;
    ctx.strokeText(f.txt, fx, fy); ctx.fillStyle = '#ffd38a'; ctx.fillText(f.txt, fx, fy);
    ctx.restore();
  }
  const cur = s.bar < 0 && cols[s.c] && cols[s.c][s.r];
  if (cur) drawShopDetail(cur, d, ease.out((s.t - 0.2) / 0.3));
  else {
    const label = SHOP_BAR[s.bar] ? { back: s.from === 'over' ? '정산 화면으로' : '타이틀로', refundAll: '모든 강화를 되돌리고 쓴 혈정을 전부 돌려받기', start: '새 판 시작' }[SHOP_BAR[s.bar][0]] : '';
    ctx.save(); ctx.globalAlpha = ease.out((s.t - 0.2) / 0.3); panel(d.x, d.y, d.w, d.h, { r: 10 });
    setFont(15, 600); ctx.textAlign = 'center'; ctx.fillStyle = '#d8c0c8'; ctx.fillText(label, d.x + d.w / 2, d.y + d.h / 2 + 5); ctx.restore();
  }
  const bx = [[44, 150], [204, 190], [W - 244, 200]];
  SHOP_BAR.forEach(([id, label], i) => uiButton(id, bx[i][0], H - 58, bx[i][1], 40,
    id === 'refundAll' && s.refundT > 0 ? '한 번 더 누르면 환불' : label, true, id === 'start' ? '#ff5577' : '#c9a7b4', s.bar === i));
  // messages sit in the free middle of the bottom bar (in place of the key hints) instead of on top of the columns
  if (s.msgT > 0) {
    ctx.globalAlpha = Math.min(1, s.msgT * 2);
    pill(s.msg, W / 2 + 60, H - 38, s.good ? 'rgba(110,80,30,0.95)' : 'rgba(120,20,40,0.95)', 13); ctx.globalAlpha = 1;
  } else hintRow([['WASD', '이동'], ['Enter', '구매'], ['X', '1단계 환불'], ['Esc', '뒤로']], W / 2 + 60, H - 38, 11);
}
function drawBloodIcon(x, y, s = 1) {
  const sp = gemSprites && gemSprites[1];
  if (sp) ctx.drawImage(sp, x - sp.width * s / 2, y - sp.height * s / 2, sp.width * s, sp.height * s);
}
