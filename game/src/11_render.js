"use strict";
// ================================================================ render
function render() {
  uiBtns = [];
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#050308'; ctx.fillRect(0, 0, cv.width, cv.height);
  const z = cam.zoom;
  const shx = (Math.random() * 2 - 1) * cam.shake, shy = (Math.random() * 2 - 1) * cam.shake;
  ctx.setTransform(SC * z, 0, 0, SC * z, SC * (W / 2 + shx), SC * (H / 2 + shy));
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
  const vx0 = cam.x - W / 2 / z - 160, vx1 = cam.x + W / 2 / z + 160, vy0 = cam.y - H / 2 / z - 150, vy1 = cam.y + H / 2 / z + 260;
  const inView = (x, y) => x > vx0 && x < vx1 && y > vy0 && y < vy1;

  // floor
  ctx.imageSmoothingEnabled = false;
  const T = 96;
  for (let ty = Math.max(0, Math.floor(vy0 / T)); ty <= Math.min(ARENA.h / T, vy1 / T); ty++)
    for (let tx = Math.max(0, Math.floor(vx0 / T)); tx <= Math.min(ARENA.w / T, vx1 / T); tx++)
      ctx.drawImage(floorTiles[tileHash(tx, ty) % floorTiles.length], tx * T, ty * T, T, T);
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = 0.85; ctx.drawImage(decal, 0, 0, ARENA.w, ARENA.h); ctx.globalAlpha = 1;
  const eg = 120;
  const edge = (x0, y0, x1, y1, rx, ry, rw, rh) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(5,3,8,1)'); g.addColorStop(1, 'rgba(5,3,8,0)');
    ctx.fillStyle = g; ctx.fillRect(rx, ry, rw, rh);
  };
  edge(0, 0, 0, eg, 0, 0, ARENA.w, eg); edge(0, ARENA.h, 0, ARENA.h - eg, 0, ARENA.h - eg, ARENA.w, eg);
  edge(0, 0, eg, 0, 0, 0, eg, ARENA.h); edge(ARENA.w, 0, ARENA.w - eg, 0, ARENA.w - eg, 0, eg, ARENA.h);

  // telegraphs, ground half: the area fills up as the attack charges (drawn under everything)
  drawTelegraphs(false);
  drawSkillGround();
  // shadows
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  const shadow = (x, y, r) => { ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.35, 0, 0, Math.PI * 2); ctx.fill(); };
  for (const e of enemies) if (inView(e.x, e.y) && !(e.dead && e.deathT > e.deathDur)) shadow(e.x, e.y, e.r * (e.fly ? 0.8 : 1.1));
  if (P.state !== 'dead') { shadow(P.x, P.y, 26); if (!MENU_STATES.has(state)) drawPlayerRing(); }

  // depth-sorted drawables
  const list = [];
  for (const pr of propList) if (inView(pr.x, pr.y)) list.push({ y: pr.y, k: 0, o: pr });
  for (const e of enemies) if (inView(e.x, e.y)) list.push({ y: e.y + (e.dead ? -40 : 0), k: 1, o: e });
  for (const o of orbs) list.push({ y: o.y, k: 2, o });
  for (const g of gems) if (inView(g.x, g.y)) list.push({ y: g.y - 1, k: 6, o: g });
  for (const c of chests) list.push({ y: c.y, k: 7, o: c });
  for (const pr of projs) list.push({ y: pr.y, k: 3, o: pr });
  list.push({ y: P.y, k: 4, o: P });
  for (const gh of ghosts) list.push({ y: gh.y - 0.1, k: 5, o: gh });
  list.sort((a, b) => a.y - b.y);
  for (const it of list) {
    const o = it.o;
    if (it.k === 0) drawA(atlasImg, 'prop', o.k, o.x, o.y, o.f);
    else if (it.k === 1) drawEnemy(o);
    else if (it.k === 2) drawOrb(o);
    else if (it.k === 3) drawProj(o);
    else if (it.k === 4) drawPlayer();
    else if (it.k === 6) drawXpOrb(o);
    else if (it.k === 7) drawChest(o);
    else drawGhost(o);
  }

  // effects
  for (const f of fxs) drawFx(f, false);
  for (const q of parts) if (q.t === 'chunk' || q.t === 'blood' || q.t === 'dust') drawPartNormal(q);
  ctx.globalCompositeOperation = 'lighter';
  for (const f of fxs) drawFx(f, true);
  for (const q of parts) drawPart(q);
  ctx.globalCompositeOperation = 'source-over';
  drawScythes(); drawShots();
  // candle light: a small warm pool centred on the flames of the candelabra
  ctx.globalCompositeOperation = 'lighter';
  for (const c of propList) if (c.ph != null && inView(c.x, c.y)) {
    const fl = 0.85 + Math.sin(time * 9 + c.ph) * 0.06 + Math.random() * 0.05;
    const gy = c.y - 84;
    const gg = ctx.createRadialGradient(c.x, gy, 0, c.x, gy, 80 * fl);
    gg.addColorStop(0, 'rgba(255,150,70,0.26)'); gg.addColorStop(1, 'rgba(255,60,20,0)');
    ctx.fillStyle = gg; ctx.fillRect(c.x - 90, gy - 90, 180, 180);
  }
  ctx.globalCompositeOperation = 'source-over';
  // telegraph outlines and the player marker sit above every effect so they are never buried
  drawTelegraphs(true);
  if (!MENU_STATES.has(state) && P.state !== 'dead') drawPlayerMarker();
  for (const c of chests) if (c.t > 0.8 && state === 'play') {
    const [lx, ly] = toScreen(c.x, c.y - c.z - 62);
    if (inRects(hudRects(), lx, ly, 8)) continue;   // under a HUD box: the edge arrow points at it instead
    text('보스 상자', c.x, c.y - c.z - 62, 15, GOLD, 'center', 800, 4);
    // the next wave waits for this chest: a bobbing arrow right above it
    const ay = c.y - c.z - 92 + Math.sin(time * 6) * 5;
    ctx.beginPath(); ctx.moveTo(c.x - 11, ay - 12); ctx.lineTo(c.x + 11, ay - 12); ctx.lineTo(c.x, ay + 2); ctx.closePath();
    ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,0,8,0.9)'; ctx.stroke(); ctx.fillStyle = GOLD; ctx.fill();
  }

  // damage numbers: small and short; crits only differ by colour and size (no '!' and no CRITICAL word).
  // Numbers that would land on a HUD box are not drawn, and they fade out under a window (level-up, pause, chest,
  // result): the dark backdrop alone left bright digits and '+20' readable on top of the window title.
  const HR = hudRects(), uncover = 1 - modalCover();
  for (const n of nums) {
    if (uncover <= 0.01) break;
    if (inRects(HR, (n.x - cam.x) * z + W / 2, (n.y - cam.y) * z + H / 2, 12)) continue;
    const t = 1 - n.life / n.max, pt = n.popT != null ? time - n.popT : t * n.max;
    const pop = pt < 0.08 ? 1 + (0.08 - pt) * 4 : 1;
    const a = Math.min(1, n.life / n.max * 3) * uncover;
    // damage-number option: all / crits only / off (heals, hits taken and event words always show)
    const nm = SAVE.opt.nums;
    if (nm && !n.ev && (n.word || n.v != null && !n.heal && !n.hurt && (nm === 2 || !n.crit))) continue;
    if (n.word) { drawWord(n.word, n.x, n.y, (n.wh || 18) * pop, 'center', a); continue; }
    if (n.txt) {
      koWord(n.txt, n.x, n.y, Math.min(48, (n.size || 30) * 0.8) * pop, 'center', a, n.col === '#ffcc33' || !n.col);
      continue;
    }
    // one upright digit shape for every number; the kind is told by colour and size (11_render / 02_sprites makeNumTints)
    const style = n.heal ? 'dg_heal' : n.hurt || n.crit === 3 ? 'dg_red' : n.crit === 2 ? 'dg_orange' : n.crit ? 'dg_gold' : 'dg_norm';
    const hh = (n.crit === 3 ? 44 : n.crit === 2 ? 38 : n.crit ? 30 : n.hurt ? 30 : n.heal ? 24 : 21) * pop;
    if (drawNum(style, String(n.v), n.x, n.y, hh, 'center', a)) continue;
    ctx.globalAlpha = a;
    ctx.font = `900 ${hh | 0}px ${FONT_UI}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5; ctx.strokeStyle = '#120008'; ctx.strokeText(n.v, n.x, n.y);
    ctx.fillStyle = n.heal ? '#7dff9a' : n.hurt || n.crit === 3 ? '#ff3344' : n.crit === 2 ? '#ff8a1a' : n.crit ? '#ffd23a' : '#ffffff';
    ctx.fillText(n.v, n.x, n.y);
    ctx.globalAlpha = 1;
  }
  ctx.globalAlpha = 1;

  // ---------- screen space
  ctx.setTransform(SC, 0, 0, SC, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  for (const e of embers) {
    ctx.fillStyle = `rgba(255,${70 + (Math.sin(time * 3 + e.ph) * 40 | 0)},70,${e.a})`;
    ctx.fillRect(e.x, e.y, e.s, e.s);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(vignette, 0, 0);
  if (hurtFlash > 0) {
    const gr = ctx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.8);
    gr.addColorStop(0, 'rgba(180,0,20,0)'); gr.addColorStop(1, `rgba(200,0,30,${hurtFlash * 1.4})`);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  }
  if (P.hp > 0 && P.hp < P.maxHp * 0.3 && state === 'play') {
    const a = (Math.sin(time * 6) * 0.5 + 0.5) * 0.25;
    const gr = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.85);
    gr.addColorStop(0, 'rgba(150,0,20,0)'); gr.addColorStop(1, `rgba(150,0,20,${a})`);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  }
  // white flash: short and capped, weaker still with the effect-strength option (it used to wash the screen out)
  if (flashT > 0) { ctx.fillStyle = `rgba(255,240,245,${Math.min(0.4, flashT * 3) * (0.3 + 0.7 * optVal('fx'))})`; ctx.fillRect(0, 0, W, H); }
  if (goldT > 0) { ctx.fillStyle = `rgba(255,190,50,${Math.min(0.55, goldT * 0.6)})`; ctx.fillRect(0, 0, W, H); }
  drawScreens();
  drawTransition();
}
function drawScreens() {
  if (state === 'title') drawTitle();
  else if (state === 'shop') drawShop();
  else if (state === 'chars') drawChars();
  else if (state === 'options') { if (optUI.from === 'paused') { drawHUD(); } drawOptions(); }
  else {
    // layers, bottom to top: HUD, first-run tips, debug, then the windows that darken everything under them
    drawHUD();
    if (typeof drawTutorial === 'function') drawTutorial();
    drawDebug();
    if (state === 'over') drawOver(); if (state === 'paused') drawPaused(); if (state === 'levelup') drawLevelUp(); if (state === 'chest') drawChestUI();
  }
}
// 0..1: how far a window (level-up, pause, its settings, boss chest, run result) covers the field.
// Bright world markers (damage numbers, the combo counter) fade with it instead of shining through the backdrop.
function modalCover() {
  const on = state === 'levelup' || state === 'paused' || state === 'chest' || state === 'options' && optUI && optUI.from === 'paused'
    || state === 'over' && overT > 1.1;
  return anim('modalCover', on ? 1 : 0, 18);
}
function drawEnemy(e) {
  const [an, fi] = enemyFrame(e);
  let sx = 1, sy = 1, jx = 0, alpha = 1;
  if (e.sq > 0) { sx = 1 + e.sq * 0.25; sy = 1 - e.sq * 0.18; }
  if (e.spawnT > 0) { const t = 1 - e.spawnT / 0.35; sx *= t; sy *= t; alpha = t; }
  if (e.atk > 0) jx = Math.sin(time * 70) * 2.5;
  if (e.dead && e.deathT > e.deathDur + 0.25) alpha = clamp(1 - (e.deathT - e.deathDur - 0.25) / 0.3, 0, 1);
  if (e.elite) { sx *= 1.3; sy *= 1.3; }
  const x = e.x + jx, y = e.y - e.z, o = { sx, sy, alpha };
  if (e.elite && !e.dead) {
    ctx.globalCompositeOperation = 'lighter';
    const pul = 0.35 + Math.sin(time * 7 + e.wob) * 0.12;
    drawA(atlasRed, an, fi, x, y, e.face, { sx: sx * 1.12, sy: sy * 1.08, alpha: pul });
    const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r * 2.4);
    g.addColorStop(0, `rgba(255,190,60,${pul * 0.3})`); g.addColorStop(1, 'rgba(255,60,40,0)');
    ctx.fillStyle = g; ctx.fillRect(e.x - e.r * 2.4, e.y - e.r * 2.4, e.r * 4.8, e.r * 4.8);
    ctx.globalCompositeOperation = 'source-over';
  }
  // the last enemies of a long wave (hunting): a pulsing red outline so they can be spotted
  if (e.hunt && !e.dead && atlasRed) {
    const oa = 0.55 + Math.sin(time * 8) * 0.25;
    for (const [ox, oy] of OUTLINE) drawA(atlasRed, an, fi, x + ox, y + oy, e.face, { sx, sy, alpha: oa * alpha });
  }
  if (e.bt && e.bt.scale !== 1) { o.sx *= e.bt.scale; o.sy *= e.bt.scale; sx = o.sx; sy = o.sy; }
  if (e.bt && e.bt.tint === 'gold' && atlasGold && !e.dead) for (const [ox, oy] of OUTLINE) drawA(atlasGold, an, fi, x + ox, y + oy, e.face, { sx, sy, alpha: 0.6 * alpha });
  drawA(atlasImg, an, fi, x, y, e.face, o);
  // later bosses (BOSS_TIERS): a crimson sheen; the last one also gets a thin gold rim
  if (e.bt && e.bt.tint && !e.dead) {
    ctx.globalCompositeOperation = 'lighter';
    drawA(atlasRed, an, fi, x, y, e.face, { sx, sy, alpha: (0.12 + Math.sin(time * 3) * 0.04) * alpha });
    ctx.globalCompositeOperation = 'source-over';
  }
  // hit flash: a short, half-strength white tint (a full white silhouette turns crowds and the boss into white blobs)
  if (e.flash > 0 || (e.dead && e.deathT < 0.07)) drawA(atlasWhite, an, fi, x, y, e.face, { sx, sy, alpha: (e.dead ? 0.4 : (e.boss || e.armor ? 0.28 : 0.5) * clamp01(e.flash / 0.12)) * alpha });
  else if (e.atk > 0 && (time * 14 | 0) % 2 === 0) {
    ctx.globalCompositeOperation = 'lighter';
    drawA(atlasRed, an, fi, x, y, e.face, { sx, sy, alpha: e.boss ? 0.22 : 0.4 });
    ctx.globalCompositeOperation = 'source-over';
  }
  if ((e.type === 'brute' || e.elite) && !e.dead && e.hp < e.maxHp) {
    const w = e.elite ? 60 : 80, top = y - e.hgt * (e.elite ? 1.3 : 1) - 14;
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(e.x - w / 2, top, w, 6);
    ctx.fillStyle = e.elite ? '#ffb020' : '#d0203f'; ctx.fillRect(e.x - w / 2 + 1, top + 1, (w - 2) * Math.max(0, e.hp / e.maxHp), 4);
  }
}
const MENU_STATES = new Set(['title', 'shop', 'chars']);
function drawPlayer() {
  const p = P;
  if (MENU_STATES.has(state) || state === 'options' && optUI && optUI.from === 'title') return;
  const [anim, fi] = playerFrame();
  if (p.state === 'dead') {
    charA(atlasImg, 'death', fi, p.x, p.y, p.face, { alpha: 1 - Math.max(0, overT - 2) * 0.5 });
    return;
  }
  let o = null;
  if (p.state === 'idle') { const b = Math.sin(time * 3); o = { sx: 1 + b * 0.008, sy: 1 - b * 0.012 }; }
  charA(atlasImg, anim, fi, p.x, p.y, p.face, o);
  const blink = p.inv > 0 && p.state !== 'dash' && p.state !== 'special' && (time * 20 | 0) % 2 === 0;
  if (blink || p.state === 'hurt' && p.hurtT > 0.18) charA(atlasWhite, anim, fi, p.x, p.y, p.face, { alpha: 0.6 });
  if ((p.state === 'attack' || p.state === 'special') && p.hitDone && p.sinceHit < 0.06) {
    ctx.globalCompositeOperation = 'lighter';
    charA(atlasRed, anim, fi, p.x, p.y, p.face, { alpha: 0.22 });
    ctx.globalCompositeOperation = 'source-over';
  }
  if (p.state === 'special' && p.fi < 4) {
    ctx.globalCompositeOperation = 'lighter';
    charA(atlasRed, anim, fi, p.x, p.y, p.face, { alpha: 0.3 + Math.sin(time * 40) * 0.2 });
    ctx.globalCompositeOperation = 'source-over';
  }
}
function drawGhost(g) {
  ctx.globalCompositeOperation = 'lighter';
  charA(atlasRed, g.anim, g.fi, g.x, g.y, g.face, { alpha: (g.life / g.max) * 0.45 });
  ctx.globalCompositeOperation = 'source-over';
}
function drawOrb(o) {
  const y = o.y - o.z, pul = 1 + Math.sin(time * 8) * 0.15;
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(o.x, o.y, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  const gg = ctx.createRadialGradient(o.x, y, 0, o.x, y, 34 * pul);
  gg.addColorStop(0, 'rgba(255,80,120,0.7)'); gg.addColorStop(1, 'rgba(255,0,60,0)');
  ctx.fillStyle = gg; ctx.fillRect(o.x - 36, y - 36, 72, 72);
  ctx.globalCompositeOperation = 'source-over';
  drawA(atlasImg, 'heart', ((time * 8) | 0) % NF('heart'), o.x, y, 1, { s: pul * 0.9, alpha: o.life < 2 ? (time * 10 | 0) % 2 : 1 });
}
function drawProj(pr) {
  const y = pr.y - pr.z;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(pr.x, pr.y, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  const gg = ctx.createRadialGradient(pr.x, y, 0, pr.x, y, 26);
  gg.addColorStop(0, 'rgba(190,120,255,0.6)'); gg.addColorStop(1, 'rgba(120,40,255,0)');
  ctx.fillStyle = gg; ctx.fillRect(pr.x - 28, y - 28, 56, 56);
  drawA(atlasImg, 'proj', ((time * 12) | 0) % NF('proj'), pr.x, y, 1, { rot: Math.atan2(pr.vy, pr.vx) });
  ctx.globalCompositeOperation = 'source-over';
}
function drawPart(q) {
  const k = q.life / q.max;
  switch (q.t) {
    case 'spark': {
      ctx.strokeStyle = q.c; ctx.globalAlpha = Math.min(1, k * 1.5); ctx.lineWidth = q.w;
      ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * 0.035, q.y - q.vy * 0.035); ctx.stroke();
      ctx.globalAlpha = 1; break;
    }
    case 'bolt': {
      if (ATLAS.sk_bolt) {
        const f = ATLAS.sk_bolt, i = Math.min(f.length - 1, ((1 - k) * f.length) | 0);
        drawA(atlasImg, 'sk_bolt', i, q.x, q.y + 20, 1, { s: 320 / f[0][3], alpha: optVal('fx') });
        break;
      }
      // jagged lightning from above the screen down to the target
      let s = q.seed, x = q.x + 30, y = q.y - 420;
      const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280 - 0.5; };
      ctx.globalAlpha = Math.min(1, k * 2);
      for (const [w, c] of [[9, 'rgba(255,40,70,0.6)'], [3, '#ffe0e8']]) {
        s = q.seed; x = q.x + 30; y = q.y - 420;
        ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(x, y);
        for (let i = 1; i <= 8; i++) { y = q.y - 420 + i * 52.5; x = i === 8 ? q.x : q.x + 30 * (1 - i / 8) + rnd() * 50; ctx.lineTo(x, y); }
        ctx.stroke();
      }
      ctx.globalAlpha = 1; break;
    }
    case 'glow': {
      const gg = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r);
      gg.addColorStop(0, `rgba(${q.c},${k * (q.a == null ? 1 : q.a)})`); gg.addColorStop(1, `rgba(${q.c},0)`);
      ctx.fillStyle = gg; ctx.fillRect(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2); break;
    }
  }
}
function drawPartNormal(q) {
  const k = q.life / q.max;
  if (q.t === 'dust') {
    ctx.fillStyle = `rgba(120,105,130,${k * 0.35})`;
    ctx.beginPath(); ctx.arc(q.x, q.y - q.r * 0.3, q.r, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = q.c; ctx.globalAlpha = Math.min(1, k * 2);
    ctx.fillRect(q.x - q.r / 2, q.y - q.z - q.r / 2, q.r, q.r);
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- HUD
function text(str, x, y, size, col, align = 'left', weight = 800, stroke = 5, font = FONT_UI) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  if (stroke) { ctx.lineWidth = stroke; ctx.strokeStyle = 'rgba(8,0,6,0.9)'; ctx.lineJoin = 'round'; ctx.strokeText(str, x, y); }
  ctx.fillStyle = col; ctx.fillText(str, x, y);
}
function bar(x, y, w, h, v, lag, col, col2) {
  ctx.fillStyle = 'rgba(10,4,12,0.85)'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1; ctx.strokeRect(x - 3.5, y - 3.5, w + 7, h + 7);
  if (lag != null) { ctx.fillStyle = '#f2e6ea'; ctx.fillRect(x, y, w * lag, h); }
  const gr = ctx.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, col); gr.addColorStop(1, col2);
  ctx.fillStyle = gr; ctx.fillRect(x, y, w * Math.max(0, v), h);
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x, y, w * Math.max(0, v), 2);
}
// "LABEL 123": text label followed by a sprite number, laid out as one block
function labelNum(label, ls, lc, style, val, h, x, y, align) {
  setFont(ls, 900);
  const lw = ctx.measureText(label).width, gap = 8, nw = numWidth(style, val, h), tw = lw + gap + nw;
  const x0 = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
  text(label, x0, y - 2, ls, lc, 'left', 900, 4);
  drawNum(style, val, x0 + lw + gap, y, h, 'left');
}
// flat HUD box: the ornate panel frame is kept for menus; the combat HUD stays quiet
function hudBox(x, y, w, h) {
  ctx.fillStyle = 'rgba(12,5,10,0.72)'; rrect(x, y, w, h, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(232,194,122,0.2)'; ctx.lineWidth = 1; rrect(x + 0.5, y + 0.5, w - 1, h - 1, 6); ctx.stroke();
}
// all HUD numbers use one face (FONT_UI); hudA fades the whole HUD out when the run ends
let hudA = 1;
function drawHUD() {
  const p = P, over = state === 'over';
  hudA = over ? 1 - clamp01(overT / 0.6) : 1;
  if (hudA <= 0) return;
  ctx.save(); ctx.globalAlpha = hudA;
  // ---- status (top-left): level, HP, XP, ultimate, dash
  hudBox(14, 14, 344, 98);
  ctx.save(); ctx.translate(50, 58);
  ctx.fillStyle = '#1a0a10'; ctx.beginPath(); for (let i = 0; i < 6; i++) { const ang = Math.PI / 6 + i * Math.PI / 3; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(ang) * 26, Math.sin(ang) * 26); } ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(232,194,122,0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
  setFont(9, 700); ctx.textAlign = 'center'; ctx.fillStyle = '#c8a670'; ctx.fillText('레벨', 0, -9);
  setFont(19, 900); ctx.fillStyle = '#fff1d6'; ctx.fillText(String(p.lv), 0, 13);
  ctx.restore();
  const bx = 88, bw = 256;
  // HP
  const hpk = clamp01(p.hp / p.maxHp), lag = clamp01(p.hpLag / p.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; rrect(bx, 24, bw, 20, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,230,235,0.7)'; rrect(bx, 24, bw * lag, 20, 4); ctx.fill();
  const hg = ctx.createLinearGradient(0, 24, 0, 44);
  const low = hpk < 0.3, pulse = low ? 0.5 + Math.sin(time * 9) * 0.5 : 0;
  hg.addColorStop(0, low ? `rgb(255,${90 + pulse * 60 | 0},${110 + pulse * 40 | 0})` : '#ff5a72'); hg.addColorStop(1, '#8e0c26');
  ctx.fillStyle = hg; rrect(bx, 24, Math.max(0.01, bw * hpk), 20, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(bx + 2, 26, Math.max(0, bw * hpk - 4), 3);
  // healed at a wave's end: the bar glows green for a moment
  const hf = p.healT != null ? 1 - (time - p.healT) / 0.9 : 0;
  if (hf > 0 && hf <= 1) {
    ctx.fillStyle = `rgba(60,225,110,${0.7 * hf})`; rrect(bx, 24, Math.max(0.01, bw * hpk), 20, 4); ctx.fill();
    ctx.strokeStyle = `rgba(140,255,170,${0.9 * hf})`; ctx.lineWidth = 2; rrect(bx - 1, 23, bw + 2, 22, 5); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(232,194,122,0.4)'; ctx.lineWidth = 1; rrect(bx + 0.5, 24.5, bw - 1, 19, 4); ctx.stroke();
  setFont(12, 800); ctx.textAlign = 'right'; ctx.fillStyle = '#fff';
  ctx.shadowColor = '#000'; ctx.shadowBlur = 3; ctx.fillText(`${Math.ceil(p.hp)} / ${Math.round(p.maxHp)}`, bx + bw - 8, 39); ctx.shadowBlur = 0;
  // XP and ultimate share one layout: the bar on the left, a fixed label on the right
  const sw = bw - 76, lx = bx + sw + 10;
  // XP: right under the HP bar, next to the level it fills
  const xk = clamp01(anim('hud:xp', p.xp / needXp(p.lv), 10));
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; rrect(bx, 49, sw, 6, 3); ctx.fill();
  const xg = ctx.createLinearGradient(bx, 0, bx + sw, 0); xg.addColorStop(0, '#1f7f8c'); xg.addColorStop(1, '#7ff0ff');
  ctx.fillStyle = xg; rrect(bx, 49, Math.max(0.01, sw * xk), 6, 3); ctx.fill();
  ctx.strokeStyle = 'rgba(127,240,255,0.18)'; ctx.lineWidth = 1; rrect(bx - 0.5, 48.5, sw + 1, 7, 3); ctx.stroke();
  setFont(10, 700); ctx.textAlign = 'left'; ctx.fillStyle = '#8fd8e0';
  ctx.fillText(`경험치 ${Math.floor(xk * 100)}%`, lx, 56);
  // ultimate: the bar is only the gauge (filled by hits and kills). Readiness sits in the key cap next to it:
  // gold 'L' = ready, grey seconds = locked after use, dim 'L' = still filling. The label never changes.
  const full = p.gauge >= 100 && p.spcCd <= 0, cd = p.spcCd > 0;
  const shk = p.spcDeny > 0 ? Math.sin(time * 90) * 4 * (p.spcDeny / 0.35) : 0;
  const gx = bx + shk, gw = sw;
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; rrect(gx, 62, gw, 10, 3); ctx.fill();
  const gk = clamp01(anim('hud:sp', p.gauge / 100, 10));
  const sg = ctx.createLinearGradient(gx, 0, gx + gw, 0);
  if (full) { const k = 0.5 + Math.sin(time * 7) * 0.5; sg.addColorStop(0, '#b3123a'); sg.addColorStop(1, `rgb(255,${70 + k * 90 | 0},${100 + k * 60 | 0})`); }
  else { sg.addColorStop(0, '#4a2266'); sg.addColorStop(1, '#9a62c8'); }
  ctx.fillStyle = sg; rrect(gx, 62, Math.max(0.01, gw * gk), 10, 3); ctx.fill();
  ctx.strokeStyle = 'rgba(201,168,224,0.22)'; ctx.lineWidth = 1; rrect(gx - 0.5, 61.5, gw + 1, 11, 3); ctx.stroke();
  if (cd) {   // locked: the empty bar is hatched grey until the cooldown ends
    ctx.save(); rrect(gx, 62, gw, 10, 3); ctx.clip(); ctx.strokeStyle = 'rgba(150,140,155,0.35)'; ctx.lineWidth = 2;
    for (let k = -10; k < gw; k += 8) { ctx.beginPath(); ctx.moveTo(gx + k, 72); ctx.lineTo(gx + k + 10, 62); ctx.stroke(); }
    ctx.restore();
  }
  if (full) { ctx.strokeStyle = `rgba(232,194,122,${0.55 + Math.sin(time * 7) * 0.35})`; ctx.lineWidth = 1.5; rrect(gx - 1.5, 60.5, gw + 3, 13, 4); ctx.stroke(); }
  if (p.spcDeny > 0) { ctx.strokeStyle = `rgba(255,90,110,${p.spcDeny / 0.35})`; ctx.lineWidth = 1.5; rrect(gx - 1.5, 60.5, gw + 3, 13, 4); ctx.stroke(); }
  // key cap
  const kx = lx, ky = 59, kw = cd ? 30 : 22, kh = 16;
  ctx.fillStyle = full ? `rgba(232,194,122,${0.85 + Math.sin(time * 7) * 0.15})` : 'rgba(40,30,44,0.9)'; rrect(kx, ky, kw, kh, 3); ctx.fill();
  if (cd) {
    const ck = 1 - p.spcCd / SPC_CD;
    ctx.fillStyle = 'rgba(150,140,155,0.35)'; ctx.beginPath(); ctx.moveTo(kx + kw / 2, ky + kh / 2);
    ctx.arc(kx + kw / 2, ky + kh / 2, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ck); ctx.closePath();
    ctx.save(); rrect(kx, ky, kw, kh, 3); ctx.clip(); ctx.fill(); ctx.restore();
  }
  ctx.strokeStyle = full ? GOLD : 'rgba(200,180,200,0.35)'; ctx.lineWidth = 1; rrect(kx + 0.5, ky + 0.5, kw - 1, kh - 1, 3); ctx.stroke();
  setFont(cd ? 9 : 11, 900); ctx.textAlign = 'center';
  ctx.fillStyle = full ? '#2a0a10' : cd ? '#cfc2d4' : '#8a7690';
  ctx.fillText(cd ? `${Math.ceil(p.spcCd)}초` : 'L', kx + kw / 2, ky + 12);
  setFont(11, 800); ctx.textAlign = 'left'; ctx.fillStyle = full ? GOLD : '#c9a8e0';
  ctx.fillText('필살기', kx + kw + 6, 71);
  // dash: a cooldown bar in the same column as the HP / XP / ultimate bars (two segments with the two-charge dash)
  const charges = twoDash(p) ? [p.dashCd, p.dashCd2] : [p.dashCd], segW = (sw - (charges.length - 1) * 4) / charges.length;
  charges.forEach((c, i) => {
    const x0 = bx + i * (segW + 4), k = c > 0 ? clamp01(1 - c / Math.max(0.01, p.dashMax)) : 1;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; rrect(x0, 89, segW, 8, 3); ctx.fill();
    ctx.fillStyle = k >= 1 ? '#7ad7ff' : 'rgba(122,215,255,0.4)'; rrect(x0, 89, Math.max(0.01, segW * k), 8, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(122,215,255,0.22)'; ctx.lineWidth = 1; rrect(x0 - 0.5, 88.5, segW + 1, 9, 3); ctx.stroke();
  });
  // same layout as the ultimate row: key cap in the right column, then the name
  const dReady = charges.some(c => c <= 0), dk = lx, dky = 86;
  ctx.fillStyle = dReady ? 'rgba(122,215,255,0.22)' : 'rgba(40,30,44,0.9)'; rrect(dk, dky, 22, 16, 3); ctx.fill();
  ctx.strokeStyle = dReady ? 'rgba(122,215,255,0.8)' : 'rgba(200,180,200,0.35)'; ctx.lineWidth = 1; rrect(dk + 0.5, dky + 0.5, 21, 15, 3); ctx.stroke();
  setFont(11, 900); ctx.textAlign = 'center'; ctx.fillStyle = dReady ? '#dff6ff' : '#8a7690'; ctx.fillText('K', dk + 11, dky + 12);
  setFont(11, 800); ctx.textAlign = 'left'; ctx.fillStyle = dReady ? '#9fdcf5' : '#8fa6b0'; ctx.fillText('대시', dk + 28, 98);
  // ---- wave (top centre)
  const alive = enemies.reduce((n, e) => n + (e.dead ? 0 : 1), 0);
  hudBox(W / 2 - 96, 14, 192, 70);
  setFont(11, 700); ctx.textAlign = 'center'; ctx.fillStyle = '#c8a670'; ctx.fillText('웨이브', W / 2, 32);
  setFont(26, 900); ctx.fillStyle = '#fff1e6'; ctx.fillText(String(wave), W / 2, 60);
  setFont(12, 600); ctx.fillStyle = MUTED;
  const chestWait = waveState === 'clear' && chests.length > 0;
  const brk = waveState === 'clear' ? (chestWait ? '보스 상자를 열면 다음 웨이브' : `다음 웨이브까지 ${Math.max(1, Math.ceil(waveTimer))}초`) : `남은 적 ${toSpawn + alive}`;
  ctx.fillText(brk, W / 2, 77);
  // the chest holds the next wave: once the clear banner is gone, a plain prompt under the wave box
  if (chestWait && !banner && state === 'play') {
    const pa = 0.75 + Math.sin(time * 5) * 0.25;
    ctx.globalAlpha = hudA * pa; text('보스 상자를 여세요', W / 2, 112, 17, GOLD, 'center', 800, 5); ctx.globalAlpha = hudA;
  }
  // ---- kills / score (top right): same face and size for both numbers
  hudBox(W - 206, 14, 192, 62);
  setFont(11, 700); ctx.textAlign = 'left'; ctx.fillStyle = '#c8a670';
  ctx.fillText('처치', W - 192, 39); ctx.fillText('점수', W - 192, 63);
  setFont(17, 800); ctx.textAlign = 'right'; ctx.fillStyle = '#fff1e6'; ctx.fillText(kills.toLocaleString(), W - 26, 40);
  ctx.fillStyle = '#ffd98a'; ctx.fillText(score.toLocaleString(), W - 26, 64);
  if (boss && !boss.dead) {
    const bw2 = 560, bx2 = W / 2 - bw2 / 2, by = H - 58;
    text(bossName(boss), W / 2, by - 12, 20, '#ff9aae', 'center', 900, 5);
    boss.lag = boss.lag == null ? boss.hp : boss.lag > boss.hp ? Math.max(boss.hp, boss.lag - boss.maxHp * 0.25 * (1 / 60)) : boss.hp;
    bar(bx2, by, bw2, 14, boss.hp / boss.maxHp, boss.lag / boss.maxHp, '#ff2a4a', '#6a0818');
    // phase marks: the boss roars and changes pace when the bar crosses them
    for (const k of KNIGHT.ph) { ctx.fillStyle = boss.hp / boss.maxHp > k ? 'rgba(255,230,200,0.8)' : 'rgba(255,230,200,0.25)'; ctx.fillRect(bx2 + bw2 * k - 1, by - 3, 2, 20); }
  }
  // ---- combo (right): count, '연타', and a Korean rank word
  const comboA = Math.min(1, comboT / 0.5) * (1 - modalCover());
  if (combo >= 3 && comboT > 0 && !over && comboA > 0.01) {
    const pop = 1 + comboPop * 0.3;
    ctx.save(); ctx.globalAlpha = hudA * comboA;
    ctx.translate(W - 60, 176); ctx.scale(pop, pop); ctx.rotate(-0.05);
    const cs = combo >= 50 && ATLAS.dc_hot ? 'dc_hot' : 'dc_norm';
    if (!drawNum(cs, combo, 0, 4, 64, 'right')) { setFont(56, 900); ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.fillText(combo, 0, 0); }
    koWord('연타', 0, 32, 20, 'right');
    const rk = combo >= 150 ? '학살' : combo >= 100 ? '광란' : combo >= 50 ? '잔혹' : combo >= 20 ? '맹공' : null;
    if (rk) koWord(rk, 0, 64, 24, 'right', 1, combo >= 50);
    ctx.restore();
    ctx.fillStyle = `rgba(255,255,255,${0.22 * comboA})`; ctx.fillRect(W - 190, 254, 130 * (comboT / comboMax()), 3);
  }
  // ---- wave banner: above the player (not across the screen centre), hidden behind level-up / chest screens
  if (banner && state === 'play') {
    const t = banner.t, d = banner.dur;
    const inT = Math.min(1, t / 0.25), outT = Math.max(0, (t - (d - 0.4)) / 0.4);
    const a = inT * (1 - outT), cy = bannerY();
    ctx.save(); ctx.globalAlpha = hudA * a;
    const bg = ctx.createLinearGradient(0, 0, W, 0);
    const bc = banner.boss ? '50,0,10' : '0,0,0';
    bg.addColorStop(0, `rgba(${bc},0)`); bg.addColorStop(0.25, `rgba(${bc},0.6)`); bg.addColorStop(0.75, `rgba(${bc},0.6)`); bg.addColorStop(1, `rgba(${bc},0)`);
    ctx.fillStyle = bg; ctx.fillRect(0, cy - 56, W, 96);
    ctx.fillStyle = 'rgba(179,18,58,0.8)'; ctx.fillRect(W * 0.2, cy - 56, W * 0.6, 1.5); ctx.fillRect(W * 0.2, cy + 39, W * 0.6, 1.5);
    const sc = 1 + (1 - inT) * 0.35;
    ctx.translate(W / 2, cy); ctx.scale(sc, sc);
    koWord(banner.text, 0, 6, 44, 'center', 1, banner.boss);
    ctx.restore();
    ctx.globalAlpha = hudA * a; text(banner.sub, W / 2, cy + 30, 16, '#f0d6dc', 'center', 700, 4); ctx.globalAlpha = hudA;
  }
  // ---- skill slots with their level
  for (let i = 0; i < 6; i++) {
    const x = 20 + i * 54, y = H - 74, id = p.skOrder[i], sk = id && p.sk[id];
    const ev = sk && canEvolve(SK_BY[id]);
    ctx.fillStyle = 'rgba(10,4,10,0.8)'; rrect(x, y, 46, 54, 6); ctx.fill();
    ctx.lineWidth = sk && sk.evo ? 2 : 1;
    ctx.strokeStyle = sk ? (sk.evo ? GOLD : ev ? `rgba(232,194,122,${0.5 + Math.sin(time * 8) * 0.4})` : 'rgba(255,85,119,0.45)') : 'rgba(255,255,255,0.08)';
    rrect(x + 0.5, y + 0.5, 45, 53, 6); ctx.stroke();
    if (!sk) continue;
    drawIcon(id, SK_BY[id].ic, x + 23, y + 20, 32, sk.evo ? GOLD : '#fff');
    setFont(10, 800); ctx.textAlign = 'center'; ctx.fillStyle = sk.evo ? GOLD : '#f0d6dc';
    ctx.fillText(sk.evo ? '진화' : `Lv ${sk.lv}`, x + 23, y + 49);
  }
  if (time < 14 && state === 'play') {
    ctx.globalAlpha = hudA * Math.min(1, (14 - time) / 2, time / 0.8);
    hintRow([['WASD', '이동'], ['J', '공격 (1·2·3타)'], ['K', '대시'], ['L', '필살기'], ['P/Esc', '일시정지']], W / 2, H - 26, 11);
  }
  ctx.restore();
  if (state === 'play') drawEdgeArrows();
}
// screen rectangles covered by the HUD; world markers (damage numbers, arrows) keep out of them
function hudRects() {
  const r = [[14, 14, 344, 98], [W / 2 - 96, 14, 192, 70], [W - 206, 14, 192, 62], [20, H - 74, 316, 54]];
  if (combo >= 3 && comboT > 0) r.push([W - 200, 112, 186, 146]);
  if (boss && !boss.dead) r.push([W / 2 - 290, H - 86, 580, 50]);
  return r;
}
const inRect = (r, x, y, pad = 0) => x > r[0] - pad && x < r[0] + r[2] + pad && y > r[1] - pad && y < r[1] + r[3] + pad;
const inRects = (rs, x, y, pad = 0) => rs.some(r => inRect(r, x, y, pad));
const toScreen = (x, y) => [(x - cam.x) * cam.zoom + W / 2, (y - cam.y) * cam.zoom + H / 2];
// the wave banner sits above the player; if a boss chest (and its name tag) is under that band, it moves below the player
function bannerY() {
  for (const c of chests) {
    const [sx, sy] = toScreen(c.x, c.y);
    const top = sy - (c.z + 110) * cam.zoom;
    if (sx > W * 0.12 && sx < W * 0.88 && sy > 196 - 70 && top < 196 + 50) return H - 176;
  }
  return 196;
}
// arrows: the last few enemies, a boss chest. Off screen they sit on the screen border; an enemy hidden behind
// a HUD box gets an arrow right outside that box. Arrows never sit on a HUD box.
function drawEdgeArrows() {
  const targets = [];
  if (waveState === 'fight' && toSpawn <= 0) {
    const live = enemies.filter(e => !e.dead);
    if (live.length && live.length <= 5) for (const e of live) targets.push([e.x, e.y - e.z - 30, e.boss ? '#ff5a6e' : '#ffb347']);
  }
  // a chest counts as hidden when its body or its name tag is under a HUD box
  for (const c of chests) targets.push([c.x, c.y - 20, GOLD, c.y - c.z - 62]);
  if (!targets.length) return;
  const HR = hudRects(), pad = 24, L = 30, R = W - 30, T = 30, B = H - 30, cx = W / 2, cy = H / 2;
  for (const [x, y, col, y2] of targets) {
    const [sx, sy] = toScreen(x, y), sy2 = y2 == null ? sy : toScreen(x, y2)[1];
    const on = sx > 0 && sx < W && sy > 0 && sy < H;
    let ax, ay, ang;
    if (on) {
      const r = HR.find(r => inRect(r, sx, sy, 4) || inRect(r, sx, sy2, 4));
      if (!r) continue;
      const up = r[1] < H / 2;
      ax = clamp(sx, 30, W - 30); ay = up ? r[1] + r[3] + pad : r[1] - pad; ang = up ? -Math.PI / 2 : Math.PI / 2;
    } else {
      const dx = sx - cx, dy = sy - cy;
      const k = Math.min((R - cx) / Math.max(1e-6, Math.abs(dx)), (B - cy) / Math.max(1e-6, Math.abs(dy)));
      ax = cx + dx * k; ay = cy + dy * k; ang = Math.atan2(dy, dx);
      // on a HUD box: move to the nearest free spot just beside, above or below it
      for (let pass = 0; pass < 2; pass++) for (const r of HR) {
        if (!inRect(r, ax, ay, pad)) continue;
        const c = [[r[0] - pad, ay], [r[0] + r[2] + pad, ay], [ax, r[1] + r[3] + pad], [ax, r[1] - pad]]
          .filter(([x, y]) => x >= L && x <= R && y >= T && y <= B && !inRects(HR, x, y, pad - 1));
        if (c.length) [ax, ay] = c.reduce((a, b) => Math.hypot(a[0] - ax, a[1] - ay) <= Math.hypot(b[0] - ax, b[1] - ay) ? a : b);
      }
    }
    const pul = 1 + Math.sin(time * 6) * 0.12;
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang); ctx.scale(pul, pul);
    ctx.beginPath(); ctx.moveTo(17, 0); ctx.lineTo(-9, -13); ctx.lineTo(-3, 0); ctx.lineTo(-9, 13); ctx.closePath();
    ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,0,8,0.9)'; ctx.stroke();
    ctx.fillStyle = col; ctx.fill();
    ctx.restore();
  }
}
// experience orbs: round and cyan, so they never look like the red blood crystal (the currency icon)
const XP_ORB = [
  { c: '#3fd8c8', g: '60,220,200', s: 5 },
  { c: '#46c2ff', g: '70,190,255', s: 6.5 },
  { c: '#6f8dff', g: '110,140,255', s: 9 },
  { c: '#c8f6ff', g: '150,235,255', s: 13 },
];
let xpOrbSprites = null;
function drawXpOrb(g) {
  if (g.mag) { drawGem(g); return; }   // the magnet keeps its own look
  if (!xpOrbSprites) xpOrbSprites = XP_ORB.map(t => {
    const s = t.s, R = Math.ceil(s * 3), c = document.createElement('canvas');
    c.width = c.height = R * 2;
    const x = c.getContext('2d');
    const gl = x.createRadialGradient(R, R, 0, R, R, R); gl.addColorStop(0, `rgba(${t.g},0.5)`); gl.addColorStop(1, `rgba(${t.g},0)`);
    x.fillStyle = gl; x.fillRect(0, 0, R * 2, R * 2);
    const body = x.createRadialGradient(R - s * 0.35, R - s * 0.35, s * 0.1, R, R, s);
    body.addColorStop(0, '#ffffff'); body.addColorStop(0.35, t.c); body.addColorStop(1, `rgba(${t.g},0.9)`);
    x.beginPath(); x.arc(R, R, s, 0, Math.PI * 2); x.fillStyle = body; x.fill();
    x.lineWidth = 1.5; x.strokeStyle = 'rgba(4,20,30,0.9)'; x.stroke();
    return c;
  });
  const y = g.y - g.z - 10 - Math.sin(time * 5 + g.x) * 3, sp = xpOrbSprites[g.tier] || xpOrbSprites[0];
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(g.x, g.y, 6, 2.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.drawImage(sp, g.x - sp.width / 2, y - sp.height / 2);
}
// ---- world-space readability helpers
// enemy attack warnings are shapes painted on the floor in red-orange, the same shape as the hit area:
// a fan for the boss's sword, a circle for slams, a straight band for the charge. Ground pass: a faint area plus a
// fill that grows as the attack charges. Top pass: the rim and the charge front, above every effect so a busy
// screen never hides them; the last quarter flashes brighter.
const TELE = '255,90,40';
function drawTelegraphs(top) {
  for (const e of enemies) {
    if (e.dead || e.atk <= 0) continue;
    const t = clamp01(1 - e.atk / e.atkDur), last = t > 0.75, blink = last && (time * 16 | 0) % 2 === 0;
    ctx.save();
    const rim = () => { ctx.lineWidth = last ? 3 : 2; ctx.strokeStyle = blink ? 'rgba(255,230,190,0.95)' : `rgba(255,120,60,${0.5 + t * 0.4})`; ctx.stroke(); };
    const base = () => { ctx.fillStyle = `rgba(${TELE},0.12)`; ctx.fill(); };
    const grow = () => { ctx.fillStyle = `rgba(${TELE},${0.14 + t * 0.22})`; ctx.fill(); };
    // ground circle in perspective (the game measures ground distance with depth x1.4)
    const disc = (x, y, r, k) => { ctx.beginPath(); ctx.ellipse(x, y, r * k, r * k / 1.4, 0, 0, Math.PI * 2); };
    if (e.type === 'brute') {
      const cx = e.x + e.face * 40, r = 135;
      // hit test: hypot(dx, dy * 1.5) < 135
      const el = k => { ctx.beginPath(); ctx.ellipse(cx, e.y, r * k, r * k / 1.5, 0, 0, Math.PI * 2); };
      if (!top) { el(1); base(); el(t); grow(); } else { el(1); rim(); }
    } else if (e.type === 'knight' && e.wkind === 'bslam') {
      if (!top) { disc(e.x, e.y, KNIGHT.slamR, 1); base(); disc(e.x, e.y, KNIGHT.slamR, t); grow(); } else { disc(e.x, e.y, KNIGHT.slamR, 1); rim(); }
    } else if (e.type === 'knight' && e.wkind === 'swing') {
      // fan in front of the boss (inBossFan), drawn in ground space
      ctx.translate(e.x, e.y); ctx.scale(e.face, 1 / 1.4);
      const fan = rr => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, rr, -KNIGHT.fanHalf, KNIGHT.fanHalf); ctx.closePath(); };
      if (!top) { fan(KNIGHT.fanR); base(); fan(KNIGHT.fanR * t); grow(); }
      else {
        fan(KNIGHT.fanR); ctx.lineWidth = last ? 3 : 2; ctx.strokeStyle = blink ? 'rgba(255,230,190,0.95)' : `rgba(255,120,60,${0.5 + t * 0.4})`; ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, KNIGHT.fanR * t, -KNIGHT.fanHalf, KNIGHT.fanHalf); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,200,150,0.7)'; ctx.stroke();
      }
    } else if (e.type === 'knight' && e.wkind === 'dash') {
      // the charge goes toward where the player is when the wind-up ends: a straight band of that length
      const nx = P.x - e.x, ny = P.y - e.y, d = Math.hypot(nx, ny) || 1;
      const vx = nx / d * 760, vy = ny / d * 560, len = Math.hypot(vx, vy) * 0.5 + e.r;
      ctx.translate(e.x, e.y); ctx.rotate(Math.atan2(vy, vx));
      const band = l => { ctx.beginPath(); ctx.rect(0, -38, l, 76); };
      if (!top) { band(len); base(); band(len * t); grow(); }
      else {
        band(len); rim();
        ctx.fillStyle = `rgba(255,170,110,${0.3 + t * 0.5})`;
        for (let k = 50; k < len - 20; k += 60) { ctx.beginPath(); ctx.moveTo(k + 14, 0); ctx.lineTo(k - 4, -14); ctx.lineTo(k - 4, 14); ctx.closePath(); ctx.fill(); }
      }
    }
    ctx.restore();
  }
}
// a ring at the player's feet (ground layer) and, above all effects, a faint copy of the player plus a small marker,
// so the hero can always be found in a crowd
function drawPlayerRing() {
  const p = P, a = 0.5 + Math.sin(time * 4) * 0.12;
  ctx.save(); ctx.lineWidth = 2; ctx.strokeStyle = `rgba(232,194,122,${a})`;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, 34, 12, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = `rgba(232,194,122,${a + 0.2})`;
  ctx.beginPath(); ctx.moveTo(p.x + p.face * 44, p.y); ctx.lineTo(p.x + p.face * 36, p.y - 5); ctx.lineTo(p.x + p.face * 36, p.y + 5); ctx.closePath(); ctx.fill();
  ctx.restore();
}
const OUTLINE = [[2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]];
function drawPlayerMarker() {
  const p = P, [anim2, fi] = playerFrame();
  // enemies standing in front of the hero (drawn over it): bring the hero forward with a gold outline
  let cover = 0;
  for (const e of enemies) if (!e.dead && e.y > p.y - 4 && e.y < p.y + 130 && Math.abs(e.x - p.x) < 60 + e.r) cover++;
  const k = anim('pl:cover', cover ? 1 : 0, 10);
  if (p.state !== 'dash') {
    if (k > 0.02 && atlasGold) for (const [ox, oy] of OUTLINE) charA(atlasGold, anim2, fi, p.x + ox, p.y + oy, p.face, { alpha: 0.8 * k });
    charA(atlasImg, anim2, fi, p.x, p.y, p.face, { alpha: 0.4 + 0.6 * k });
    const blink = p.inv > 0 && p.state !== 'special' && (time * 20 | 0) % 2 === 0;
    if (k > 0.02 && (blink || p.state === 'hurt' && p.hurtT > 0.18)) charA(atlasWhite, anim2, fi, p.x, p.y, p.face, { alpha: 0.6 * k });
  }
  const y = p.y - 132 + Math.sin(time * 5) * 3;
  ctx.save();
  ctx.beginPath(); ctx.moveTo(p.x - 10, y - 10); ctx.lineTo(p.x + 10, y - 10); ctx.lineTo(p.x, y + 2); ctx.closePath();
  ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,0,8,0.85)'; ctx.stroke();
  ctx.fillStyle = GOLD; ctx.fill();
  ctx.restore();
}
function drawTitle() {
  const t = titleUI.t, ap = ease.out(t / 0.9), c = curChar();
  // left-weighted darkness so the menu reads, the graveyard stays visible on the right
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, 'rgba(4,1,4,0.94)'); g.addColorStop(0.42, 'rgba(4,1,4,0.72)'); g.addColorStop(1, 'rgba(4,1,4,0.25)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const v = ctx.createRadialGradient(W * 0.7, H * 0.5, H * 0.2, W * 0.6, H * 0.5, H);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.7)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  // hero showcase
  if (ready) {
    // whole-number scale with nearest-neighbour sampling, so every sprite pixel becomes the same 3x3 block
    const hx = Math.round(W * 0.74), hy = Math.round(H * 0.86 + (1 - ap) * 30), s = 3;
    const hg = ctx.createRadialGradient(hx, hy - 150, 20, hx, hy - 120, 260);
    hg.addColorStop(0, 'rgba(220,30,70,0.14)'); hg.addColorStop(1, 'rgba(220,30,70,0)');
    ctx.fillStyle = hg; ctx.fillRect(hx - 280, hy - 400, 560, 480);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.ellipse(hx, hy, 120, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.globalAlpha = ap; ctx.imageSmoothingEnabled = false;
    charA(atlasImg, 'idle', ((titleT * 8) | 0) % NF('idle'), hx, hy, -1, { s }, c);
    ctx.imageSmoothingEnabled = true; ctx.restore();
  }
  // logo
  ctx.save(); ctx.globalAlpha = ap; ctx.translate(86, 150 - (1 - ap) * 24);
  ctx.textAlign = 'left';
  const lg = ctx.createLinearGradient(0, -80, 0, 100);
  lg.addColorStop(0, '#fff6f7'); lg.addColorStop(0.42, '#ffb4c2'); lg.addColorStop(0.5, '#e0405e'); lg.addColorStop(1, '#7a0a24');
  setFont(88, 900, FONT_DISP);
  ctx.shadowColor = 'rgba(200,10,40,0.35)'; ctx.shadowBlur = 12;
  ctx.fillStyle = lg; ctx.fillText('CRIMSON', 0, 0); ctx.fillText('REAPER', 26, 82);
  ctx.shadowBlur = 0;
  ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,220,226,0.35)'; ctx.strokeText('CRIMSON', 0, 0); ctx.strokeText('REAPER', 26, 82);
  const ul = ctx.createLinearGradient(0, 0, 470, 0); ul.addColorStop(0, 'rgba(232,194,122,0.9)'); ul.addColorStop(1, 'rgba(232,194,122,0)');
  ctx.fillStyle = ul; ctx.fillRect(2, 108, 470, 1.2);
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.moveTo(2, 104); ctx.lineTo(6, 108.6); ctx.lineTo(2, 113); ctx.lineTo(-2, 108.6); ctx.fill();
  ctx.restore();
  if (!ready) { setFont(18, 600); ctx.fillStyle = MUTED; ctx.textAlign = 'left'; ctx.fillText('불러오는 중…', 96, 380); return; }
  // menu
  const items = titleItems();
  const act = vMenu('title', items, 104, 318, 330, 62, titleUI.sel, { appear: clamp01((t - 0.35) / 0.7), size: 28,
    onHover: i => { if (titleUI.sel !== i) { titleUI.sel = i; SFX.hover(); } } });
  if (act) titleUI.click = act;
  // footer: currency, records, start-wave picker
  const fa = clamp01((t - 0.8) / 0.5);
  ctx.save(); ctx.globalAlpha = fa;
  divider(260, H - 104, 400, '232,194,122', 0.35);
  drawBloodIcon(96, H - 74, 1.1);
  setFont(22, 800); ctx.textAlign = 'left'; ctx.fillStyle = '#ffe2a8'; ctx.fillText(SAVE.blood.toLocaleString(), 116, H - 66);
  setFont(13, 500); ctx.fillStyle = MUTED;
  const rec = SAVE.best.wave ? `최고 기록  웨이브 ${SAVE.best.wave}  ·  ${SAVE.best.score.toLocaleString()}점` : '아직 기록 없음';
  ctx.fillText(rec, 96, H - 40);
  if (SAVE.curse) pill(`저주 ${SAVE.curse}단계`, 300, H - 72, '#7a1028', 11, 'left');
  const mw = marchWaves();
  if (mw.length > 1) {
    const sw = Math.min(SAVE.startWave, mw.at(-1));
    setFont(13, 600); ctx.fillStyle = '#d8c0c8'; ctx.fillText('시작 웨이브', 330, H - 40);
    uiButton('swPrev', 410, H - 56, 26, 26, '‹', true, '#e8c27a');
    setFont(16, 800); ctx.textAlign = 'center'; ctx.fillStyle = '#ffe2a8'; ctx.fillText(String(sw), 458, H - 37);
    uiButton('swNext', 474, H - 56, 26, 26, '›', true, '#e8c27a');
  }
  ctx.restore();
  ctx.globalAlpha = fa;
  hintRow(titleHints(), W - 250, H - 30, 11);
  setFont(11, 500); ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(200,180,190,0.45)'; ctx.fillText('v0.7  ·  2026.12', W - 24, 30);
  ctx.globalAlpha = 1;
}
function drawOver() {
  const a = ease.out(Math.max(0, overT - 1.2) / 0.8);
  if (a <= 0 || !tally) return;
  const tl = tally, quit = !!P.gaveUp;
  if (tl.t < 0) animSet('overPanelH', 90);
  ctx.fillStyle = `rgba(8,0,4,${0.86 * a})`; ctx.fillRect(0, 0, W, H);
  const v = ctx.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, H);
  v.addColorStop(0, 'rgba(90,0,20,0)'); v.addColorStop(1, `rgba(90,0,20,${0.5 * a})`);
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalAlpha = a;
  // heading: death and giving up read differently
  const hs = 0.9 + 0.1 * ease.back(Math.max(0, overT - 1.2) / 0.6), head = quit ? '포기' : '사망';
  ctx.save(); ctx.translate(W / 2, 92); ctx.scale(hs, hs);
  setFont(64, 900, FONT_HEAD); ctx.textAlign = 'center';
  ctx.shadowColor = quit ? 'rgba(120,90,60,0.6)' : 'rgba(200,0,30,0.7)'; ctx.shadowBlur = 30;
  const hg = ctx.createLinearGradient(0, -56, 0, 6);
  if (quit) { hg.addColorStop(0, '#f3dcc0'); hg.addColorStop(1, '#9a7450'); } else { hg.addColorStop(0, '#ff8a9e'); hg.addColorStop(1, '#a00c2c'); }
  ctx.fillStyle = hg; ctx.fillText(head, 0, 0); ctx.shadowBlur = 0;
  const headW = ctx.measureText(head).width;
  ctx.restore();
  setFont(14, 500); ctx.textAlign = 'center'; ctx.fillStyle = '#c9a7b4';
  ctx.fillText(`웨이브 ${wave}   ·   ${CHAR_BY[P.char].name}   ·   레벨 ${P.lv}   ·   처치 ${kills.toLocaleString()}   ·   ${fmtClock(runClock)}`, W / 2, 124);
  // record stamp: only when the best wave or the best score of earlier runs was beaten (never on the very first run),
  // with what was beaten under it ('최고 웨이브 3 → 4')
  const b0 = run.best0, recW = b0 && b0.wave > 0 && wave > b0.wave, recS = b0 && b0.score > 0 && score > b0.score;
  if ((recW || recS) && tl.t > tl.rowsEnd + 0.8) {
    const k = ease.back((tl.t - tl.rowsEnd - 0.8) / 0.4), sx = W / 2 + headW / 2 + 70;
    ctx.save(); ctx.translate(sx, 60); ctx.rotate(0.12); ctx.scale(k, k);
    setFont(26, 900, FONT_HEAD); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const sw = ctx.measureText('신기록').width + 26;
    ctx.fillStyle = 'rgba(40,10,4,0.85)'; rrect(-sw / 2, -20, sw, 40, 6); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = GOLD; rrect(-sw / 2, -20, sw, 40, 6); ctx.stroke();
    ctx.fillStyle = GOLD; ctx.fillText('신기록', 0, 1); ctx.textBaseline = 'alphabetic';
    ctx.restore();
    ctx.globalAlpha = a * clamp01(k);
    setFont(12, 700); ctx.textAlign = 'left'; ctx.fillStyle = '#f0d49a';
    const recTxt = recW ? `최고 웨이브 ${b0.wave} → ${wave}` : `최고 점수 ${b0.score.toLocaleString()} → ${score.toLocaleString()}`;
    ctx.fillText(recTxt, sx + 66, 66);
    ctx.globalAlpha = a;
  }
  // the run's skills
  const sks = P.skOrder.filter(id => P.sk[id] && SK_BY[id]);
  let py = 156;
  if (sks.length) {
    const iw = 44, x0 = W / 2 - (sks.length * iw) / 2;
    sks.forEach((id, i) => {
      const sk = P.sk[id], x = x0 + i * iw + iw / 2;
      ctx.fillStyle = 'rgba(10,4,10,0.8)'; rrect(x - 19, 142, 38, 38, 6); ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = sk.evo ? GOLD : 'rgba(255,85,119,0.5)'; rrect(x - 18.5, 142.5, 37, 37, 6); ctx.stroke();
      drawIcon(id, SK_BY[id].ic, x, 158, 26, sk.evo ? GOLD : '#fff');
      for (let k = 0; k < 5; k++) { ctx.fillStyle = k < sk.lv ? (sk.evo ? GOLD : '#ff5577') : 'rgba(255,255,255,0.14)'; rrect(x - 17 + k * 7, 174, 5, 3, 1); ctx.fill(); }
    });
    py = 196;
  }
  // tally panel
  const rows = [...tl.items.map(r => [r[0], r[1], '+' + r[2]]), ...tl.mults.map(mm => [mm[0], '', mm[1]])];
  const RH = 36, pw = 560, ph = 70 + rows.length * RH + 116, px = W / 2 - pw / 2;
  // the panel grows with the rows instead of sitting half empty while they count in
  const shown = clamp(Math.ceil((tl.t + 0.05) / 0.35), 0, rows.length);
  const phNow = anim('overPanelH', tl.t >= tl.rowsEnd ? ph : 70 + shown * RH + 20, 12);
  panel(px, py, pw, phNow, { title: '정산', titleSize: 18 });
  const L = px + 44, R = px + pw - 44;
  rows.forEach((r, i) => {
    const t = tl.t - i * 0.35;
    if (t < 0) return;
    const k = ease.out(t / 0.25), y = py + 76 + i * RH;
    ctx.globalAlpha = a * k;
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.025)'; ctx.fillRect(px + 24, y - 24, pw - 48, RH - 2); }
    setFont(16, 700); ctx.textAlign = 'left'; ctx.fillStyle = '#f1e1e6'; ctx.fillText(r[0], L + (1 - k) * -16, y);
    setFont(15, 600); ctx.fillStyle = MUTED; ctx.fillText(r[1], L + 140, y);
    // one number face for the whole panel (no formula column: just what each line earned)
    const val = i < tl.items.length ? '+' + Math.round(tl.items[i][2] * k).toLocaleString() : r[2];
    setFont(18, 800); ctx.textAlign = 'right'; ctx.fillStyle = i < tl.items.length ? '#ffffff' : r[0] === '포기' ? '#c98a96' : GOLD; ctx.fillText(val, R, y);
  });
  ctx.globalAlpha = a;
  const yT = py + 76 + rows.length * RH;
  divider(W / 2, yT - 14, pw - 80, '255,85,119', 0.5);
  if (tl.t > tl.rowsEnd) {
    // counts up in whole steps and lands exactly on the total
    const k = clamp01((tl.t - tl.rowsEnd) / 0.8), val = k >= 1 ? tl.total : Math.floor(tl.total * k * (2 - k));
    const pop = k >= 1 ? 1 + Math.max(0, 0.15 - (tl.t - tl.rowsEnd - 0.8)) * 3 : 1;
    ctx.save(); ctx.translate(W / 2, yT + 28); ctx.scale(pop, pop);
    setFont(15, 700, FONT_HEAD); ctx.textAlign = 'center'; ctx.fillStyle = '#e8c27a'; ctx.fillText('획득한 혈정', 0, -2);
    setFont(40, 900); ctx.fillStyle = '#ff6f88'; ctx.shadowColor = 'rgba(255,40,80,0.6)'; ctx.shadowBlur = 20;
    const vs = '+' + val.toLocaleString(), vw = ctx.measureText(vs).width;
    ctx.fillText(vs, 12, 42); ctx.shadowBlur = 0;
    drawBloodIcon(-vw / 2 - 12, 28, 1.4);
    ctx.restore();
    setFont(13, 500); ctx.textAlign = 'center'; ctx.fillStyle = '#cdb3bb';
    ctx.fillText(`보유 혈정 ${(SAVE.blood - tl.total + val).toLocaleString()}`, W / 2, yT + 92);
  }
  ctx.restore();
  if (tl.t >= tl.end) {
    const bw = 200, gap = 14, n = OVER_BTNS.length, bx0 = W / 2 - (n * bw + (n - 1) * gap) / 2;
    const by = Math.min(H - 96, py + ph + 18), ba = ease.out((tl.t - tl.end) / 0.3);
    ctx.globalAlpha = ba;
    OVER_BTNS.forEach(([id, label], i) => {
      const x = bx0 + i * (bw + gap);
      if (mouseMoved && mx >= x && mx <= x + bw && my >= by && my <= by + 44) overUI.sel = i;
      uiButton(id, x, by, bw, 44, label, true, undefined, overUI.sel === i);
      if (id === 'shop' && tl.afford > 0) { const pul = 1 + Math.sin(time * 8) * 0.05; ctx.save(); ctx.translate(x + bw / 2, by + 60); ctx.scale(pul, pul); pill(`살 수 있는 강화 ${tl.afford}개`, 0, 0, '#c8213d', 12); ctx.restore(); }
    });
    hintRow(overUI.sel < 0 ? [['A/D', '버튼 고르기'], ['Esc', '타이틀로']] : [['A/D', '선택'], ['Enter', '결정'], ['Esc', '타이틀로']], W / 2, H - 22, 11);
    ctx.globalAlpha = 1;
  } else if (tl.t > 0) { ctx.globalAlpha = a * 0.7; hintRow([['Enter', '건너뛰기']], W / 2, H - 22, 11); ctx.globalAlpha = 1; }
}
function drawPaused() {
  const a = ease.out(pauseUI.t / 0.25), cf = pauseUI.confirm;
  ctx.fillStyle = `rgba(4,1,4,${0.62 * a})`; ctx.fillRect(0, 0, W, H);
  const pw = 420, ph = cf ? 280 : 330, px = W / 2 - pw / 2, py = H / 2 - ph / 2 + (1 - a) * 30;
  ctx.globalAlpha = a;
  panel(px, py, pw, ph, { title: cf ? '포기할까요?' : '일시정지', alpha: 1, accent: cf ? '255,110,130' : undefined });
  const items = pauseItems();
  const act = vMenu(cf ? 'pauseq' : 'pause', items, px + 70, py + 70, pw - 110, 58, pauseUI.sel, { size: 22,
    onHover: i => { if (pauseUI.sel !== i) { pauseUI.sel = i; SFX.hover(); } } });
  if (act) pauseUI.click = act;
  // run summary
  divider(W / 2, py + ph - 62, pw - 60);
  setFont(13, 600); ctx.textAlign = 'center'; ctx.fillStyle = MUTED;
  ctx.fillText(`웨이브 ${wave}   ·   레벨 ${P.lv}   ·   처치 ${kills}   ·   ${fmtClock(runClock)}`, W / 2, py + ph - 34);
  ctx.globalAlpha = 1;
  hintRow(cf ? [['W/S', '선택'], ['Enter', '결정'], ['Esc', '뒤로']] : [['P/Esc', '계속'], ['W/S', '선택'], ['Enter', '결정']], W / 2, H - 30, 11);
}
