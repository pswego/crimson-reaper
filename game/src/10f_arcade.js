"use strict";
// ================================================================ what the altar borrows from Korean idle games, besides the draw itself
// Two games were named by the user as the model:
//   용구 탄생의 비밀 (play.google.com com.iug.yonggu): 11 pulls for the price of 10, medals for rock-paper-scissors and for a
//   paper board that is renewed every hour, a visitor that pours out money with every touch
//   슬레이어 키우기 (slayerlegend.wiki/equipment/weapons): every weapon owned adds attack for good, free pulls that grow with use
// Their mechanics, not their names, pictures or numbers.

// ---- free summons: ready every FREE.wait minutes, each use makes the next one bigger (11, 13, 15 … 33 weapons)
const FREE = { wait: 10, from: 11, up: 2, max: 33 };
const freeN = () => Math.min(FREE.max, FREE.from + FREE.up * (gachaSave().freeN || 0));
function freeLeft() {   // seconds until the next one, 0 = ready
  const s = gachaSave(), now = Date.now(); if (s.freeAt > now) s.freeAt = now;   // the clock was set back
  return Math.max(0, Math.ceil(FREE.wait * 60 - (now - (s.freeAt || 0)) / 1000));
}
const mmss = t => `${(t / 60) | 0}:${String(t % 60).padStart(2, '0')}`;

// ---- the golden ghoul: comes now and then, runs, never fights back, and every blow knocks stones out of it.
// Counted in blows, not damage: a weak weapon gets the same shower. Emptied in time it bursts
const GOLDEN = { p: 0.3, dry: 4, from: 2, hits: 25, life: 11, gap: 0.06, base: 4, perW: 0.4, burst: 200, burstW: 20, medal: 1, speed: 165 };
function goldenRoll() {   // nextWave
  if (SIM && !simWpn || wave < GOLDEN.from) return;
  if (dz('gold') || Math.random() < GOLDEN.p || wave - (run.goldW || 0) >= GOLDEN.dry) { run.goldW = wave; run.goldIn = rand(2, 6); if (knack('gold') && Math.random() < KN.pair) run.goldQ = 2; }
}
function goldenTick(dt) {   // updateWaves, while a wave is on
  if (!(run.goldIn > 0) || (run.goldIn -= dt) > 0) return;
  if (run.goldQ > 1) { run.goldQ--; run.goldIn = run.job && run.job.id === 'gold' ? 5 : 0.4; }   // three in a row (05e_shifts.js), or a pair
  const a = rand(0, Math.PI * 2), e = spawnEnemy('ghoul', clamp(P.x + Math.cos(a) * 260, 80, ARENA.w - 80), clamp(P.y + Math.sin(a) * 180, 100, ARENA.h - 60));
  e.gold = { hits: GOLDEN.hits, life: GOLDEN.life, at: 0, sum: 0 }; e.dmg = 0; e.mass = 2; e.r *= 1.3; e.hgt *= 1.5;
  if (SIM) return;
  banner = { text: '황금 구울 등장', sub: '때릴 때마다 혼석 획득', t: 0, dur: 2, thin: true }; play('cardEpic', { rate: 1.1 });
}
function goldenMove(e, dt) {   // updateEnemy
  const g = e.gold; g.life -= dt;
  if (g.life <= 0) { spawnFx('fx_dust', e.x, e.y, 1, 0.35, 0.6, { add: false }); e.dead = e.remove = true; return; }
  // away from the hero; near a wall it slides along it towards the open side
  let a = Math.atan2(e.y - P.y, e.x - P.x) + Math.sin(g.life * 2.6) * 0.8, vx = Math.cos(a), vy = Math.sin(a) * 0.7;
  if (e.x < 140 && vx < 0 || e.x > ARENA.w - 140 && vx > 0) { vx *= -0.5; vy = (e.y > ARENA.h / 2 ? -1 : 1) * 0.8; }
  if (e.y < 150 && vy < 0 || e.y > ARENA.h - 110 && vy > 0) { vy *= -0.5; vx = Math.abs(vx) > 0.3 ? vx : e.x > ARENA.w / 2 ? -0.9 : 0.9; }
  e.face = Math.sign(vx) || e.face; e.x += vx * GOLDEN.speed * dt; e.y += vy * GOLDEN.speed * dt;
}
function goldenHit(e, h, o) {   // damageEnemy, in place of damage
  const g = e.gold; e.flash = 0.12; e.sq = 1;
  if (g.life > GOLDEN.life - 0.4 || time - g.at < GOLDEN.gap) return;
  g.at = time; g.hits--;
  const st = run.st || (run.st = {}), last = g.hits <= 0, n = Math.round(last ? GOLDEN.burst + GOLDEN.burstW * wave : GOLDEN.base + GOLDEN.perW * wave);
  st.gold = (st.gold || 0) + n; g.sum += n;
  combo++; comboT = comboMax(); comboPop = 1; bestCombo = Math.max(bestCombo, combo); stoneCombo();
  if (!SIM) {
    // one number that keeps climbing over its head
    if (!g.num || g.num.life <= 0) nums.push(g.num = { vy: 0, col: '#ffd84a' });
    Object.assign(g.num, { x: e.x, y: hitY(e) - 60, txt: `혼석 +${g.sum.toLocaleString()}`, life: last ? 1.6 : 0.8, max: last ? 1.6 : 0.8, vy: last ? -50 : 0, size: 20 + Math.min(16, GOLDEN.hits - g.hits) });
    play('gem', { rate: 0.8 + (GOLDEN.hits - g.hits) * 0.03 });
    for (let i = 0; i < (last ? 40 : 4); i++) parts.push({ t: 'chunk', x: e.x, y: e.y, z: e.hgt * 0.6, vx: rand(-260, 260), vy: rand(-110, 110), vz: rand(200, last ? 760 : 460), r: rand(3, 5), life: rand(0.5, 1), max: 1, c: pick(['#ffd541', '#dba463', '#20d6c7', '#a6fcdb']) });
    spawnFx('fx_spark', e.x + rand(-12, 12), hitY(e) + rand(-12, 12), 1, 0.13, 0.5, { rt: true });
  }
  if (!last) return;
  run.medal = (run.medal || 0) + GOLDEN.medal; e.hp = 0;
  if (!SIM) { goldT = 0.5; addShake(10); SFX.massKill(); }
  killEnemy(e, Math.sign(e.x - o.x) || 1, h, o);
}
function goldenBar(e, x, y) {   // drawEnemy: the seconds it stays
  const w = 64; box(px2(x - w / 2), px2(y), w, 6, PAL.ink); box(px2(x - w / 2) + 2, px2(y) + 2, px2((w - 4) * clamp01(e.gold.life / GOLDEN.life)), 2, PAL.flame);
}

// ---- medals: a third of the waves cleared, 1 a boss, 1 a golden ghoul, 10 a day at the altar
const medalRun = w => Math.floor(w / 3) + run.bossKills + (run.medal || 0);
const MEDAL_DAY = 10;

// ---- the paper board: 60 slips, the prizes are printed next to it and it never lies about what is left. A new one every hour,
// or as soon as it is torn empty. Prizes grow with the best wave
const PAPER = { n: 60, prize: [[10000, 1], [3000, 3], [1000, 8], [400, 18], [100, 30]] };
const paperGems = g => Math.round(PAPER.prize[g][0] * (1 + SAVE.best.wave / 40) / 10) * 10;
const paperHour = () => Math.floor(Date.now() / 3600000);
function paperBoard() {   // s.paper.b: the prize index of each slip, -1 - index once torn
  const s = gachaSave(), h = paperHour();
  if (!s.paper || !s.paper.b || s.paper.h !== h || s.paper.b.every(v => v < 0)) {
    const b = PAPER.prize.flatMap(([, n], g) => Array(n).fill(g));
    for (let i = b.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [b[i], b[j]] = [b[j], b[i]]; }
    s.paper = { h, b }; if (kUI) kUI.ot = [];
  }
  return s.paper.b;
}
function paperTear(i) {   // the prize index, or -1
  const s = gachaSave(), b = paperBoard();
  if (!(b[i] >= 0) || !(s.medal > 0)) return -1;
  const g = b[i]; s.medal--; b[i] = -1 - g; s.gems += paperGems(g); return g;
}

// ---- rock-paper-scissors against the machine: 1 medal a game, a draw is played again for free, a win runs the lamps.
// The hand is drawn after the button, evenly. A win pays 1.93 medals on average, so a medal comes back as 0.97
const RPS = { name: ['가위', '바위', '보'], pic: ['hScis', 'hRock', 'hPaper'], lamp: [1, 2, 1, 4, 1, 2, 1, 7, 1, 2, 1, 20], odds: [[1, 60], [2, 26], [4, 10], [7, 3], [20, 1]] };
const rpsWin = (a, b) => (a - b + 3) % 3;   // 0 draw, 1 win, 2 loss
function rpsPrize() { let r = Math.random() * 100; for (const [n, p] of RPS.odds) if ((r -= p) < 0) return n; return 1; }

let kUI = null;
function openArcade() { kUI = { t: 0, ph: 'idle', pt: 0, me: -1, cpu: 0, free: false, lamp: -1, msg: '', msgT: 0, ot: [], win: 0 }; paperBoard(); state = 'arcade'; }
const kMsg = m => { kUI.msg = m; kUI.msgT = 2.2; };
const KX = 588, KY = 176, KW = 50, KH = 58, KG = 4;
const slipAt = (x, y) => { const c = Math.floor((x - KX) / (KW + KG)), r = Math.floor((y - KY) / (KH + KG)); return c >= 0 && c < 12 && r >= 0 && r < 5 && x - KX - c * (KW + KG) < KW && y - KY - r * (KH + KG) < KH ? r * 12 + c : -1; };
function rpsPlay(k) {
  const u = kUI, s = gachaSave();
  if (u.ph !== 'idle') return;
  if (!u.free) { if (!(s.medal > 0)) { SFX.deny(); kMsg('메달 부족. 출격하면 지급'); return; } s.medal--; persist(); }
  Object.assign(u, { me: k, cpu: (Math.random() * 3) | 0, ph: 'roll', pt: 0, free: false, lamp: -1, win: 0 }); SFX.pick();
}
function tearSlips(ids) {
  const u = kUI, s = gachaSave(); let sum = 0, best = 9;
  if (!(s.medal > 0)) { SFX.deny(); kMsg('메달 부족. 출격하면 지급'); return; }
  ids.forEach((i, k) => { const g = paperTear(i); if (g < 0) return; sum += paperGems(g); best = Math.min(best, g); u.ot[i] = u.t + k * 0.06; });
  if (best > 4) return;
  persist(); play(best < 2 ? 'cardEpic' : best < 3 ? 'cardRare' : 'card'); kMsg(`${best < 3 ? `${best + 1}등 당첨. ` : ''}혼석 +${sum.toLocaleString()}`);
  if (best < 2) { goldT = best ? 0.4 : 0.9; SFX.massKill(); cam.shake = Math.max(cam.shake, best ? 8 : 16); }
}
function updateArcade(dt) {
  const u = kUI, b = clickedBtn(), board = paperBoard(), s = gachaSave();
  u.t += dt; u.pt += dt; u.msgT -= dt;
  if (u.ph === 'roll' && u.pt > 0.7) {
    const r = rpsWin(u.me, u.cpu); u.pt = 0; SFX.slam();
    if (r === 0) { u.ph = 'idle'; u.free = true; kMsg('무승부. 한 번 더'); }
    else if (r === 2) { u.ph = 'idle'; kMsg('패배'); SFX.deny(); }
    else {   // the lamp stops on one of the lamps that carry the prize, after two rounds and a bit
      u.win = rpsPrize(); const at = RPS.lamp.map((n, i) => i).filter(i => RPS.lamp[i] === u.win);
      u.ph = 'lamp'; u.stop = 24 + pick(at); u.step = 0; u.lamp = 0;
      s.medal += u.win; persist();   // paid at once: leaving during the lamps loses nothing
    }
  }
  if (u.ph === 'lamp') {
    const left = u.stop - u.step;
    if (u.pt > (left > 8 ? 0.045 : 0.07 + (8 - left) * 0.028)) { u.pt = 0; if (left <= 0) { u.ph = 'idle'; kMsg(`승리. 메달 +${u.win}`); if (u.win > 3) { goldT = 0.4; SFX.massKill(); } else SFX.lvl(); } else { u.step++; u.lamp = u.step % 12; play('gem', { rate: 0.8 + u.step * 0.015 }); } }
  }
  if (navBack() || b === 'back') { SFX.ui(); openGacha(); return; }
  for (let k = 0; k < 3; k++) if (b === 'rps' + k || hit('Digit' + (k + 1))) return rpsPlay(k);
  const left = board.map((v, i) => v >= 0 ? i : -1).filter(i => i >= 0).sort(() => Math.random() - 0.5);
  if (b === 'tear1' || hit('KeyF')) return tearSlips(left.slice(0, 1));
  if (b === 'tear10' || hit('KeyR')) return tearSlips(left.slice(0, 10));
  const i = slipAt(mx, my); if (i >= 0 && board[i] >= 0 && okHit('Mouse0')) tearSlips([i]);
}
const PAPER_COL = () => [PAL.flame, PAL.blood3, PAL.teal2, PAL.candle, PAL.bone0];
function drawArcade() {
  const u = kUI, s = gachaSave(), board = paperBoard(), C = PAPER_COL();
  menuBackdrop(0.82); screenHeader('오락실', '출격과 출석으로 메달 획득');
  gemReadout(W - 48, 76);
  setFont(15, 700); const mw = ptext(`메달 ${(s.medal || 0).toLocaleString()}개`, W - 48, 106, PAL.flame, { align: 'right', sh: PAL.ink });
  if (ATLAS.px_medal) drawA(atlasImg, 'px_medal', 0, px2(W - 48 - mw - 22), 100, 1);
  // the machine
  const x = 44, y = 140, w = 500, cx = x + w / 2;
  pframe(x, y - 20, w, 440, { fill: PAL.ink2 });
  setFont(24, 700); ptext('가위바위보', cx, y + 40, PAL.bone2, { align: 'center', sh: PAL.ink });
  RPS.lamp.forEach((n, i) => {   // twelve lamps, six over the screen and six under it, running clockwise
    const lx = x + 54 + (i < 6 ? i : 11 - i) * 78, ly = i < 6 ? y + 82 : y + 262, on = u.lamp === i;
    box(px2(lx - 22), px2(ly - 18), 44, 36, on ? PAL.flame : PAL.stone); box(px2(lx - 20), px2(ly - 16), 40, 32, on ? PAL.candle : PAL.ink);
    setFont(15, 700); ptext(n, lx, ly + 6, on ? PAL.ink : n > 6 ? PAL.flame : PAL.bone, { align: 'center' });
  });
  well(x + 92, y + 112, w - 184, 118, PAL.ink);
  if (ATLAS.px_coinSlot) drawA(atlasImg, 'px_coinSlot', 0, x + 450, y + 172, 1);
  const roll = u.ph === 'roll', cpu = roll ? ((u.t * 14) | 0) % 3 : u.cpu;
  if (u.me >= 0) {
    drawPix(RPS.pic[u.me], cx - 90, y + 164, 0, 2); drawPix(RPS.pic[cpu], cx + 90, y + 164, 0, 2, 1, true);
    setFont(12, 400); ptext('나', cx - 90, y + 222, PAL.bone0, { align: 'center' }); ptext('기계', cx + 90, y + 222, PAL.bone0, { align: 'center' });
    const r = rpsWin(u.me, u.cpu); setFont(24, 700); ptext(roll ? '?' : ['무', '승', '패'][r], cx, y + 178, roll ? PAL.bone0 : r === 1 ? PAL.flame : r ? PAL.blood3 : PAL.bone2, { align: 'center', sh: PAL.ink });
  } else { drawPix(RPS.pic[(u.t * 1.6 | 0) % 3], cx, y + 160, 0, 2, 1, true); setFont(12, 400); ptext('손을 고르면 시작', cx, y + 220, PAL.bone, { align: 'center' }); }
  for (let k = 0; k < 3; k++) {
    const bx = x + 24 + k * 154, by = y + 292, on = u.ph === 'idle', dn = (UIA['btnp:rps' + k] || 0) > 0.5 ? 2 : 0;
    uiButton('rps' + k, bx, by, 144, 76, '', on); drawPix(RPS.pic[k], bx + 40, by + 38 + dn, 0, 1.5, on ? 1 : 0.5);
    setFont(20, 400); ptext(RPS.name[k], bx + 98, by + 45 + dn, on ? PAL.bone2 : PAL.iron2, { align: 'center', sh: PAL.ink });
  }
  setFont(12, 400); ptext(u.free ? '비겼습니다. 이번 판은 공짜입니다.' : '메달 1개로 한 판. 이기면 불이 멈춘 칸의 숫자만큼 메달을 받습니다.', cx, y + 392, u.free ? PAL.flame : PAL.bone0, { align: 'center' });
  // the board
  const left = PAPER.prize.map((_, g) => board.filter(v => v === g).length), over = slipAt(mx, my);
  paper(KX - 18, 118, 680, 484);
  setFont(24, 700); ptext('종이뽑기', KX, 158, INKED.text);
  setFont(12, 400); ptext(`새 판까지 ${mmss(3600 - Math.floor(Date.now() / 1000) % 3600)}`, KX + 620, 158, INKED.dim, { align: 'right' });
  const art = ATLAS.px_ticket, artO = ATLAS.px_ticketOpen;   // the drawn slips (build.py pix_sheet); a missing one keeps its boxes
  board.forEach((v, i) => {
    const sx = KX + (i % 12) * (KW + KG), sy = KY + ((i / 12) | 0) * (KH + KG), age = u.t - (u.ot[i] == null ? -9 : u.ot[i]), open = v < 0 && age >= 0;
    if (!open) {
      const hv = v >= 0 && i === over;
      if (art) {   // the one under the pointer gets a bright edge along its scallops
        const z = (i * 7919 + 13) % 97, x1 = sx + KW / 2 - 1 + (z % 3 - 1) * 2, y1 = sy + KH / 2 - 1 + (z % 5 - 2);   // pasted on by hand
        if (hv) for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) drawA(atlasGold, 'px_ticket', 0, x1 + dx, y1 + dy, 1);
        drawA(atlasImg, 'px_ticket', 0, x1, y1, 1); if (z % 9 === 4) for (let q = 0; q < 7; q++) { const rx = x1 + 26, ty = y1 - 28 + q * 2; box(rx - 14 + q * 2, ty, 14 - q * 2, 2, PAL.bone); box(rx - 14, ty, q * 2, 2, q === 6 ? PAL.ink : '#e86a73'); }   // some have come loose at a corner
        setFont(12, 700); ptext(i + 1, x1 + 1, y1 + 7, hv ? PAL.candle : PAL.bone2, { align: 'center', sh: PAL.ink }); return;
      }
      box(sx, sy, KW, KH, hv ? PAL.candle : PAL.blood0); box(sx + 2, sy + 2, KW - 4, KH - 4, hv ? PAL.blood2 : PAL.blood);
      box(sx + 8, sy + 8, KW - 16, 2, PAL.blood0); box(sx + 8, sy + KH - 10, KW - 16, 2, PAL.blood0);
      setFont(12, 700); ptext(i + 1, sx + KW / 2, sy + 34, PAL.bone2, { align: 'center' }); return;
    }
    const g = -1 - v; if (artO) { if (g < 3) box(sx - 2, sy - 2, KW + 4, KH + 4, C[g]); box(sx, sy, KW, KH, PAL.ink); drawA(atlasImg, 'px_ticketOpen', 0, sx + KW / 2 - 1, sy + KH / 2 - 1, 1); box(sx + 4, sy + 16, KW - 8, 26, PAL.ink); box(sx + 6, sy + 18, KW - 12, 22, PAL.bone2); box(sx + 6, sy + 38, KW - 12, 2, PAL.bone); } else { box(sx, sy, KW, KH, g < 3 ? C[g] : PAL.stone); box(sx + 2, sy + 2, KW - 4, KH - 4, PAL.ink2); }
    setFont(g < 3 && !artO ? 15 : 12, 700); ptext(`${g + 1}등`, sx + KW / 2, sy + 34, artO ? PAL.ink : C[g], { align: 'center' });   // ink on the note pulled out of the slip, the prize's colour goes round it
    if (age < 0.12) { ctx.fillStyle = `rgba(255,255,255,${0.8 * (1 - age / 0.12)})`; ctx.fillRect(sx, sy, KW, KH); }
  });
  PAPER.prize.forEach(([, n], g) => {
    const px = KX + g * 130, ink = left[g] ? INKED.text : PAL.bone0; if (g) box(px - 14, 494, 2, 40, INKED.line); setFont(15, 700); ptext(`${g + 1}등`, px, 510, left[g] && !g ? INKED.red : ink);
    setFont(12, 400); ptext(`${left[g]}/${n}`, px + 34, 509, ink); ptext(paperGems(g).toLocaleString(), px, 532, ink);
  });
  const tn = s.medal > 1 ? Math.min(10, s.medal) : 10; uiButton('tear1', KX, 546, 316, 44, '1장  메달 1개', s.medal > 0); uiButton('tear10', KX + 328, 546, 316, 44, `${tn}장  메달 ${tn}개`, s.medal > 1);
  if (u.msgT > 0) { setFont(24, 700); ptext(u.msg, W / 2, 640, PAL.flame, { align: 'center', sh: PAL.ink }); }
  uiButton('back', 44, H - 58, 160, 40, '뒤로', true);
  hintRow([['1/2/3', '가위 바위 보'], ['F', '1장'], ['R', `${tn}장`], ['Esc', '뒤로']], W / 2, H - 22, 11);
}
