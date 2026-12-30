"use strict";
// ================================================================ render
const renderShake = [0, 0];   // this frame's shake offset, for the few world markers drawn in screen pixels
const bgCv = document.createElement('canvas'); bgCv.width = W / TEX_SCREEN; bgCv.height = H / TEX_SCREEN;
const bgG = bgCv.getContext('2d', { alpha: false }); bgG.imageSmoothingEnabled = false;
function render() {
  uiBtns = [];
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // everything is pixel art: no smoothing anywhere (a canvas resize turns it back on, so set it every frame)
  ctx.imageSmoothingEnabled = false;
  const z = cam.zoom, tp = z * ATLAS_PX;      // screen pixels per texel (2)
  // the camera and the shake move in whole texels, so the floor, the sprites and the decals stay on one pixel grid
  const shx = Math.round((Math.random() * 2 - 1) * cam.shake / tp) * tp, shy = Math.round((Math.random() * 2 - 1) * cam.shake / tp) * tp;
  renderShake[0] = shx; renderShake[1] = shy;
  ctx.setTransform(SC * z, 0, 0, SC * z, SC * (W / 2 + shx), SC * (H / 2 + shy));
  ctx.translate(-Math.round(cam.x / ATLAS_PX) * ATLAS_PX, -Math.round(cam.y / ATLAS_PX) * ATLAS_PX);
  const vx0 = cam.x - W / 2 / z - 160, vx1 = cam.x + W / 2 / z + 160, vy0 = cam.y - H / 2 / z - 150, vy1 = cam.y + H / 2 / z + 260;
  const inView = (x, y) => x > vx0 && x < vx1 && y > vy0 && y < vy1;

  // floor: 60-texel tiles (02_sprites.js makeFloorTile), one colour set per boss stretch (floorTilesFor). Tiles and blood
  // are put together at one pixel per texel (640x360) and laid down in one go, instead of three full-screen layers
  const T = 60, floorTiles = floorTilesFor(wave), L0 = Math.round(cam.x / ATLAS_PX) - (W / 2 + shx) / tp, T0 = Math.round(cam.y / ATLAS_PX) - (H / 2 + shy) / tp;
  bgG.fillStyle = PAL.ink; bgG.fillRect(0, 0, bgCv.width, bgCv.height);
  const tbg = titleBg();   // the title's picture has the same 640x360 texels and lies in place of the floor
  if (tbg) bgG.drawImage(tbg, 0, 0);
  else for (let ty = Math.max(0, Math.floor(T0 / T)); ty <= Math.min(ARENA.h / ATLAS_PX / T, (T0 + bgCv.height) / T); ty++)
    for (let tx = Math.max(0, Math.floor(L0 / T)); tx <= Math.min(ARENA.w / ATLAS_PX / T, (L0 + bgCv.width) / T); tx++)
      bgG.drawImage(floorTiles[tileHash(tx, ty) % floorTiles.length], tx * T - L0, ty * T - T0, T, T);
  if (!tbg) { bgG.globalAlpha = 0.85; bgG.drawImage(decal, -L0, -T0); bgG.globalAlpha = 1; }
  ctx.drawImage(bgCv, L0 * ATLAS_PX, T0 * ATLAS_PX, bgCv.width * ATLAS_PX, bgCv.height * ATLAS_PX);
  // arena edge: three flat steps of darkness (40 units each) instead of a smooth fade
  if (!tbg && (vx0 + 160 < 120 || vy0 + 150 < 120 || vx1 - 160 > ARENA.w - 120 || vy1 - 260 > ARENA.h - 120 || cam.shake > 0)) for (let i = 0; i < 3; i++) {
    const d = i * 40, k = 40;
    ctx.fillStyle = `rgba(6,6,8,${[0.9, 0.6, 0.3][i]})`;
    ctx.fillRect(0, d, ARENA.w, k); ctx.fillRect(0, ARENA.h - d - k, ARENA.w, k);
    ctx.fillRect(d, 0, k, ARENA.h); ctx.fillRect(ARENA.w - d - k, 0, k, ARENA.h);
  }
  // the last tiles reach past the walls; seen since the view goes on there on touch screens (12_main.js pad)
  if (!tbg && TOUCH.on) { ctx.fillStyle = PAL.ink; ctx.fillRect(ARENA.w, -200, 700, ARENA.h + 700); ctx.fillRect(-200, ARENA.h, ARENA.w + 200, 500); }

  fxLow = anim('fxlow', state === 'play' && boss && !boss.dead && (banner && banner.boss || haz.some(h => h.on && h.k !== 'cover')) ? FX_LOW : 1, 12);
  // telegraphs, ground half: the area fills up as the attack charges (drawn under everything)
  wpnUnder(vx0, vy0, vx1, vy1);
  drawAltarFloor(); drawTelegraphs(false);
  drawSkillGround();
  // shadows
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  const shadow = (x, y, r) => pxEllipse(x, y, r, r * 0.35, 'rgba(0,0,0,0.45)', ATLAS_PX);
  if (PROP_ART) for (const pr of propList) if (inView(pr.x, pr.y) && propA(pr) === 1) shadow(pr.x, pr.y, PROP2.base[propIx(pr.k)] + 8);
  for (const e of enemies) if (inView(e.x, e.y) && !(e.dead && e.deathT > e.deathDur)) shadow(e.x, e.y, e.r * (e.fly ? 0.8 : 1.1));
  if (P.state !== 'dead' && !onMenu()) { shadow(P.x, P.y, 26); drawPlayerRing(); }

  // depth-sorted drawables
  const list = [];
  for (const pr of propList) if (inView(pr.x, pr.y) && propA(pr)) list.push({ y: pr.y, k: 0, o: pr });
  for (const e of enemies) if (inView(e.x, e.y)) list.push({ y: e.y + (e.dead ? -40 : 0), k: 1, o: e });
  for (const o of orbs) list.push({ y: o.y, k: 2, o });
  for (const g of gems) if (inView(g.x, g.y)) list.push({ y: g.y - 1, k: 6, o: g });
  for (const c of chests) list.push({ y: c.y, k: 7, o: c });
  for (const pr of projs) list.push({ y: pr.y, k: 3, o: pr });
  list.push({ y: P.state === 'dead' ? 1e6 : P.y, k: 4, o: P });   // the fall is seen: over whoever stands there
  for (const gh of ghosts) list.push({ y: gh.y - 0.1, k: 5, o: gh });
  for (const h of haz) if (h.k === 'run' && h.on && !h.body) list.push({ y: shadePos(h)[1], k: 8, o: h }); else if (h.k === 'cover') list.push({ y: h.y, k: 9, o: h });
  if (guest) list.push({ y: guest.y, k: 1, o: guest });
  if (helper) list.push({ y: helper.y, k: 11, o: helper }); if (run.job && run.job.id === 'altar') list.push({ y: run.job.y, k: 12, o: run.job });
  for (const g of gifts) list.push({ y: g.y + 1, k: 10, o: g });
  if (!onMenu()) for (const g of run.bones || []) { if (inView(g.x, g.y)) list.push({ y: g.y, k: 13, o: g }); if (!g.up && inView(g.gx, g.gy)) list.push({ y: g.gy, k: 14, o: g }); }
  list.sort((a, b) => a.y - b.y);
  for (const it of list) {
    const o = it.o;
    if (it.k === 0) { const al = propA(o); drawA(atlasImg, ...propPic(o.k), o.x, o.y, o.f, al < 1 ? { alpha: al } : undefined); }
    else if (it.k === 1) drawEnemy(o);
    else if (it.k === 2) drawOrb(o);
    else if (it.k === 3) drawProj(o);
    else if (it.k === 4) { drawHeroUnder(); drawPlayer(); drawHeroOver(); }
    else if (it.k === 6) drawXpOrb(o);
    else if (it.k === 7) drawChest(o);
    else if (it.k === 8) drawShade(o);
    else if (it.k === 9) drawCover(o);
    else if (it.k === 10) drawGift(o);
    else if (it.k === 11) drawHelper(o);
    else if (it.k === 12) drawJobAltar(o);
    else if (it.k === 13) drawGrave(o);
    else if (it.k === 14) drawBone(o);
    else drawGhost(o);
  }

  drawOnHit(vx0, vx1, vy0, vy1);

  // effects
  for (const f of fxs) drawFx(f, false);
  for (const q of parts) if (!inView(q.x, q.y)) continue; else if (q.t === 'chunk' || q.t === 'blood' || q.t === 'dust') drawPartNormal(q);
  // light effects are laid on plainly, not added up: added, a crowd's worth of them burned to white and hid the boss
  // (build.py leaves out their texels darker than the floor)
  for (const f of fxs) drawFx(f, true);
  ctx.globalCompositeOperation = 'lighter';
  for (const q of parts) if (q.t !== 'spark' || inView(q.x, q.y)) drawPart(q);
  ctx.globalCompositeOperation = 'source-over';
  if (!onMenu()) drawScythes(); drawShots();
  // candle light: a small warm pool centred on the flames of the candelabra
  ctx.globalCompositeOperation = 'lighter';
  const fire = PROP_ART ? PROP2.fire[floorSeg(wave)] : [0, -84, 0];   // where the flame is from the feet, and 1 for a teal one
  for (const c of propList) if (c.ph != null && inView(c.x, c.y) && propA(c) === 1) {
    // dithered bands on the texel grid (no translucent disc). Each candelabrum has its own size, squash, warmth, flicker
    // speed and an off-centre core that leans with the flicker, so they are not one stamped pattern (final audit, item 37)
    const u = ATLAS_PX, ph = c.ph, gx = c.x + fire[0], gy = c.y + fire[1];
    const rate = 4 + (ph * 1.7) % 4, step = ((time * rate + ph * 3) | 0), fl = step % 3, lean = ((step * 7 + (ph * 5 | 0)) % 3 - 1) * u;
    const r = 54 + (ph * 13) % 18 + fl * 3, sy = 0.72 + (ph % 1) * 0.14;
    const rgb = (fire[2] ? [2, 13 + (ph * 3 | 0) % 4, 13 + (ph * 2 | 0) % 3] : [24 + (ph * 3 | 0) % 6, 10 + (ph * 2 | 0) % 3, 1]).join(',');
    pxEllipse(gx, gy + u, r, r * sy, lightFill('q', rgb), u);
    pxEllipse(gx + lean, gy, r * (0.6 + fl * 0.04), r * (0.6 + fl * 0.04) * sy, lightFill('h', rgb), u);
    pxEllipse(gx + lean, gy - 2 * u, r * 0.3, r * 0.34 * sy, `rgb(${rgb})`, u);
  }
  ctx.globalCompositeOperation = 'source-over';
  // telegraph outlines and the player marker sit above every effect so they are never buried
  drawTelegraphs(true);
  if (!onMenu() && P.state !== 'dead' && state !== 'over' && state !== 'win') { drawPlayerMarker(); drawCharge(); }
  // ---------- screen space
  ctx.setTransform(SC, 0, 0, SC, 0, 0);
  // world labels and damage numbers are drawn in screen space at whole pixels (pixel font, no scaling)
  for (const c of chests) if (c.t > 0.8 && state === 'play') {
    const [lx, ly] = toScreen(c.x, c.y - c.z - 86);
    if (inRects(hudRects(), lx, ly, 8)) continue;   // under the HUD: the edge arrow points at it instead
    setFont(15, 400); ptext('보스 상자', lx, ly, PAL.candle, { align: 'center', out: PAL.ink });
    // the next wave waits for this chest: an arrow right above it, bobbing 4px in steps
    pixArrow(lx, ly - 30 + (blink(3) ? 0 : 4), 2, PAL.candle);
  }
  if (state === 'play') { drawPiles(); drawSay(); drawNickNames(); drawJobText(); drawBoneText(); }
  // damage numbers: small (digits 1.5% of the screen height) and short (0.5s); crits differ by colour, and the big ones
  // by one size step. Each starts 0-2 frames late so a burst of hits doesn't pop up on the same frame.
  // Numbers that would land on the HUD are not drawn, and they fade out under a window (level-up, pause, chest, result).
  const HR = hudRects(), uncover = 1 - modalCover();
  // heals picked up together read as one number ('+30', not '+10 +10+10 +10' stacked on each other)
  for (let i = nums.length - 1; i > 0; i--) {
    const n = nums[i];
    if (!n.heal || n.steal) continue;
    const m = nums.find((q, j) => j < i && q.heal && !q.steal && q.life > q.max * 0.35);
    if (m) { m.v = '+' + ((parseInt(m.v) || 0) + (parseInt(n.v) || 0)); m.life = m.max; m.popT = time; nums.splice(i, 1); }
  }
  // numbers never overlap: each one takes a box; one that would land on a box already taken this frame moves up a line,
  // up to three lines, and is left out if all are taken (final AI-tell audit, item 15)
  const taken = [];
  const place = (sx, sy, w, h) => {
    for (let k = 0; k < 4; k++) {
      const y = sy - k * (h + 2), r = [sx - w / 2 - 1, y - h, w + 2, h + 2];
      if (!taken.some(t => r[0] < t[0] + t[2] && t[0] < r[0] + r[2] && r[1] < t[1] + t[3] && t[1] < r[1] + r[3])) { taken.push(r); return y; }
    }
    return null;
  };
  for (const n of nums) {
    if (uncover <= 0.01) break;
    const sx = Math.round((n.x - cam.x) * z + W / 2), sy = Math.round((n.y - cam.y) * z + H / 2);
    if (inRects(HR, sx, sy, 12)) continue;
    if (n.dl == null) n.dl = n.hurt ? 0 : (Math.random() * 3 | 0) / 60;
    const age = n.max - n.life;
    if (age < n.dl) continue;
    const a = (n.life / n.max < 0.25 ? 0.5 : 1) * uncover;
    // damage-number option: all / crits only / off (heals, hits taken and event words always show)
    const nm = SAVE.opt.nums;
    if (nm && !n.ev && (n.word || n.v != null && !n.heal && !n.hurt && (nm === 2 || !n.crit))) continue;
    ctx.globalAlpha = a;
    if (n.word) { drawWord(n.word, sx, sy, n.wh || 18, 'center'); ctx.globalAlpha = 1; continue; }
    if (n.txt) { const fs = Math.min(48, (n.size || 30) * 0.8); setFont(fs, 700); const ty = place(sx, sy, ctx.measureText(n.txt).width, fs); if (ty != null) koWord(n.txt, sx, ty, fs, 'center', 1, n.col === '#ffcc33' || !n.col, n.c && n.col); ctx.globalAlpha = 1; continue; }
    const col = n.heal ? PAL.moss : n.hurt || n.crit === 3 ? PAL.blood2 : n.crit === 2 ? PAL.ember : n.crit ? PAL.flame : PAL.bone2;
    // a merged hit (popT) steps up 2px for two frames instead of scaling
    const bump = n.popT != null && time - n.popT < 0.05 ? 2 : 0;
    // 12px bold: digits 11px = 1.5% of the height; the big crits (×2, ×3) one step up, 20px (digits 18px, 2.5%).
    // Hits taken are the one number about the player: 24px bold with a minus, so they are not lost among the enemies' numbers
    if (n.hurt) {
      setFont(24, 700); const s = '-' + n.v, y = place(sx, sy - 24, ctx.measureText(s).width + 4, 22);
      if (y != null) ptext(s, sx, y, PAL.blood2, { align: 'center', out: PAL.ink });
      ctx.globalAlpha = 1; continue;
    }
    // past a hundred thousand it is written in 만; past a million it grows a step at each ten times (a run that got its piles going)
    const fs = n.v >= 1e8 ? 36 : n.v >= 1e7 ? 24 : n.crit >= 2 || n.v >= 1e6 ? 20 : 12;
    setFont(fs, fs === 20 ? 400 : 700);
    const s = n.v >= 1e5 ? manTxt(n.v) : String(n.v), y = place(sx, sy - bump, ctx.measureText(s).width + 4, fs);
    if (y != null) ptext(s, sx, y, n.dcol || (n.v >= 1e8 ? PAL.blood3 : n.v >= 1e6 ? PAL.flame : col), { align: 'center', out: PAL.ink });
    ctx.globalAlpha = 1;
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter';
  for (const e of embers) {
    ctx.fillStyle = ((time * 3 + e.ph) | 0) % 2 ? `rgba(250,106,10,${e.a})` : `rgba(223,62,35,${e.a})`;
    ctx.fillRect(px2(e.x), px2(e.y), 2, 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  // the middle of the vignette is empty (02_sprites.js buildWorld: nothing under d 0.62), so only the frame around it is laid down
  const vx = W * 0.28, vy = H * 0.25;
  if (!tbg) for (const [x, y, w, h] of [[0, 0, W, vy], [0, H - vy, W, vy], [0, vy, vx, H - 2 * vy], [W - vx, vy, vx, H - 2 * vy]]) ctx.drawImage(vignette, x, y, w, h, x, y, w, h);
  // hit taken / low HP: the screen border turns red in two flat bands (not a soft radial glow)
  // '화면 번쩍임' option scales every full-screen flash; off keeps the low-HP border but stops it blinking
  const fm = optVal('flash');
  if (hurtFlash > 0 && fm > 0) edgeTint('180,32,42', Math.min(0.6, hurtFlash * 1.4) * fm);
  if (P.hp > 0 && P.hp < P.maxHp * 0.3 && state === 'play') edgeTint('115,23,45', fm === 1 && blink(2) ? 0.3 : fm === 1 ? 0.15 : 0.2);
  // white flash: short and capped, weaker still with the effect-strength option (it used to wash the screen out)
  if (flashT > 0 && fm > 0) { ctx.fillStyle = `rgba(255,240,245,${Math.min(0.4, flashT * 3) * (0.3 + 0.7 * optVal('fx')) * fm})`; ctx.fillRect(0, 0, W, H); }
  if (goldT > 0 && fm > 0) { ctx.fillStyle = `rgba(255,190,50,${Math.min(0.55, goldT * 0.6) * fm})`; ctx.fillRect(0, 0, W, H); }
  drawScreens();
  drawAchNote();
  drawTransition();
}
function drawScreens() {
  if (state === 'title') drawTitle();
  else if (state === 'shop') drawShop();
  else if (state === 'chars') drawChars();
  else if (state === 'ledger') drawLedger();
  else if (state === 'duty') drawDuty();
  else if (state === 'ach') drawAch();
  else if (state === 'acct') drawAcct();
  else if (state === 'test') drawTest();
  else if (state === 'gacha') drawGacha();
  else if (state === 'armory') drawArmory();
  else if (state === 'arcade') drawArcade();
  else if (state === 'options') { if (optUI.from === 'paused') { drawHUD(); } drawOptions(); }
  else {
    // layers, bottom to top: HUD, first-run tips, debug, then the windows that darken everything under them
    if (state !== 'chest' && state !== 'area') drawHUD();   // the chest window's title sat on the HUD's wave line
    if (typeof drawTutorial === 'function') drawTutorial();
    drawDebug();
    if (state === 'over') drawOver(); if (state === 'paused') drawPaused(); if (state === 'win') drawWin(); if (state === 'over' || state === 'win') drawGemGain(); if (state === 'levelup') drawLevelUp(); if (state === 'chest') drawChestUI(); if (state === 'area') drawArea();
  }
}
// 0..1: how far a window (level-up, pause, its settings, boss chest, run result) covers the field.
// Bright world markers (damage numbers, the combo counter) fade with it instead of shining through the backdrop.
function modalCover() {
  const on = state === 'levelup' || state === 'paused' || state === 'win' || state === 'chest' || state === 'area' || state === 'options' && optUI && optUI.from === 'paused'
    || state === 'over' && overT > 1.1;
  return anim('modalCover', on ? 1 : 0, 18);
}
// colour variants (build.py ramp_swap): 'ghoulC_walk' is ghoul_walk repainted in rust, 'batX_*' in poison teal, 'knightP_*'
// the pale final boss. enemyFrame can name the base sheet ('bat_atk', 'knight_dash'); draw the variant's copy when it exists.
// A variant type ('ghoulC', 'batX') picks its own sheet; a boss tier picks one with skin ('P' -> knightP_*), the golden ghoul ghoulG_*.
function skinAnim(an, e) {
  if (e.bt && e.bt.hero) return an === 'knight_dash' ? elderPre(e.bt) + 'dash' : an;   // already the hero's own
  const i = an.indexOf('_'), base = an.slice(0, i);
  const v = (e.gold ? base + 'G' : e.type !== base && e.type.startsWith(base) ? e.type : base + ((e.bt && e.bt.skin) || '')) + an.slice(i);
  return v !== an && ATLAS[v] ? v : an;
}
let flashT0 = -1, flashBudget = 4, flashBig = 2;
const bossFlash = e => { if (time - (e.flAt || 0) > 0.25 || time < (e.flAt || 0)) e.flAt = time; return time - e.flAt < 0.035; };
function drawEnemy(e) {
  const [an0, fi] = enemyFrame(e), an = skinAnim(an0, e), gilt = e.gold && an === an0;   // gilt: no golden sheet, so a plain ghoul painted gold
  // sprites keep whole pixels per texel (02_sprites.js drawA): no squash on hits, no scale-in on spawn (fade only),
  // elites at 1.5x (three screen pixels per texel instead of two)
  let sx = 1, sy = 1, jx = 0, alpha = 1;
  if (e.me) alpha = 0.72; if (e.spawnT > 0) alpha = 1 - e.spawnT / 0.35;
  if (e.atk > 0) jx = ((time * 30) | 0) % 2 ? ATLAS_PX : -ATLAS_PX;   // wind-up shiver: one texel left / right
  if (e.dead && e.deathT > e.deathDur + 0.25) alpha = clamp(1 - (e.deathT - e.deathDur - 0.25) / 0.3, 0, 1);
  if (e.elite || gilt) { sx = 1.5; sy = 1.5; }
  const x = e.x + jx, y = e.y - e.z, o = { sx, sy, alpha };
  if (e.elite && !e.dead) {
    ctx.globalCompositeOperation = 'lighter';
    const pul = ((time * 3 + e.wob) | 0) % 2 ? 0.45 : 0.3;   // two-step pulse
    for (const [ox, oy] of OUTLINE) drawA(atlasRed, an, fi, x + ox * sx, y + oy * sy, e.face, { sx, sy, alpha: pul });
    pxEllipse(e.x, e.y, e.r * 2, e.r * 0.8, `rgba(219,164,99,${pul * 0.25})`, ATLAS_PX);
    ctx.globalCompositeOperation = 'source-over';
  }
  // the last enemies of a long wave (hunting): a pulsing red outline so they can be spotted
  if (e.hunt && !e.dead && atlasRed) {
    const oa = blink(3) ? 0.8 : 0.35;
    for (const [ox, oy] of OUTLINE) drawA(atlasRed, an, fi, x + ox, y + oy, e.face, { sx, sy, alpha: oa * alpha });
  }
  if (e.bt && e.bt.scale !== 1 && !e.bt.own) { o.sx *= e.bt.scale; o.sy *= e.bt.scale; sx = o.sx; sy = o.sy; }
  if (e.bt && e.bt.tint === 'gold' && atlasGold && !e.dead) for (const [ox, oy] of OUTLINE) drawA(atlasGold, an, fi, x + ox, y + oy, e.face, { sx, sy, alpha: 0.6 * alpha });
  if ((e.bt && e.bt.rim || e.me) && !e.dead) for (const [ox, oy] of OUTLINE) drawA(atlasWhite, an, fi, x + ox, y + oy, e.face, { sx, sy, alpha: 0.85 * alpha });   // the successor: my own face, so a white edge
  if (gilt && !e.dead) for (const [ox, oy] of OUTLINE) drawA(atlasGold, an, fi, x + ox * 1.5, y + oy * 1.5, e.face, { sx, sy, alpha });
  drawA(atlasImg, e.nick ? nickSkin(an, e) : an, fi, x, y, e.face, o);
  if (gilt) drawA(atlasGold, an, fi, x, y, e.face, { sx, sy, alpha: (blink(4) ? 0.6 : 0.45) * alpha });
  if (e.gold && !e.dead) goldenBar(e, e.x, y - e.hgt - 14);
  // hit flash: a solid white silhouette for the first two frames only (a long half-strength white tint made the boss look
  // see-through: final AI-tell audit, item 13)
  // Small enemies share a budget of 4 white silhouettes per frame, elites and brutes one of 2, so a crowd that is hit many times
  // a second does not turn into a white cloud (from wave 100 a third of the screen was: tester, 2026-12-29). The boss flashes at most four
  // times a second: hit without a break he was a white shape, and what he was about to do could not be seen
  if (flashT0 !== time) { flashT0 = time; flashBudget = 4; flashBig = 2; }
  if ((e.flash > 0.12 - 0.035 || (e.dead && e.deathT < 0.035)) && (e.boss ? bossFlash(e) : (e.elite || e.type === 'brute' ? flashBig-- : flashBudget--) > 0)) drawA(atlasWhite, an, fi, x, y, e.face, { sx, sy, alpha });
  else if (e.atk > 0 && (time * 14 | 0) % 2 === 0) {
    ctx.globalCompositeOperation = 'lighter';
    drawA(atlasRed, an, fi, x, y, e.face, { sx, sy, alpha: e.boss ? 0.22 : 0.4 });
    ctx.globalCompositeOperation = 'source-over';
  }
  if ((e.type === 'brute' || e.elite || e.me) && !e.dead && e.hp < e.maxHp) {
    const w = e.elite ? 60 : 80, top = y - e.hgt * (e.elite ? 1.3 : 1) - 14;
    // an enemy below or beside the screen edge left its bar on screen next to the skill slots, where it read as a
    // cooldown bar: the bar shows only while the feet are on screen and the bar is clear of the HUD (the edge arrow points at it)
    const [fx, fy] = toScreen(e.x, y), [tx, ty] = toScreen(e.x, top);
    if (fx < 0 || fx > W || fy < 0 || fy > H || inRects(hudRects(), tx, ty, 24)) return;
    // small HP bar on the texel grid: dark rim, fill in fire gold (elite) or blood red
    const T = ATLAS_PX, bx = Math.round((e.x - w / 2) / T) * T, by = Math.round(top / T) * T, bw = Math.round(w / T) * T;
    ctx.fillStyle = PAL.ink; ctx.fillRect(bx, by, bw, 4 * T);
    ctx.fillStyle = e.elite ? PAL.flame : PAL.blood2; ctx.fillRect(bx + T, by + T, Math.round((bw - 2 * T) * Math.max(0, e.hp / e.maxHp) / T) * T, 2 * T);
  }
}
// full-screen menus: the graveyard drifts behind them without the hero, his shadow and his marker
const MENU_STATES = new Set(['title', 'shop', 'chars', 'duty', 'ledger', 'ach', 'gacha', 'armory', 'arcade', 'acct', 'test']);
const onMenu = () => MENU_STATES.has(state) || state === 'options' && optUI && optUI.from === 'title';
function drawPlayer() {
  const p = P;
  if (onMenu()) return;
  const [anim, fi] = playerFrame();
  if (p.state === 'dead') {
    charA(atlasImg, 'death', fi, p.x, p.y, p.face, { alpha: 1 - Math.max(0, overT - 2) * 0.5 });
    return;
  }
  let o = null;
  // (no breathing scale: a 1% stretch only flickers single pixels on pixel art; the idle frames already move)
  charA(atlasImg, anim, fi, p.x, p.y, p.face, o);
  // hurt: a solid white flash for two frames, nothing after (a 0.6 white tint over the whole hurt and invulnerable time
  // turned the hero a muddy brown: final AI-tell audit, item 13)
  if (p.state === 'hurt' && p.hurtT > 0.26 - 0.035) charA(atlasWhite, anim, fi, p.x, p.y, p.face);
  if ((p.state === 'attack' || p.state === 'special') && p.hitDone && p.sinceHit < 0.06) {
    ctx.globalCompositeOperation = 'lighter';
    charA(atlasRed, anim, fi, p.x, p.y, p.face, { alpha: 0.22 });
    ctx.globalCompositeOperation = 'source-over';
  }
  if (p.state === 'special' && p.fi < 4) {
    ctx.globalCompositeOperation = 'lighter';
    charA(atlasRed, anim, fi, p.x, p.y, p.face, { alpha: ((time * 20) | 0) % 2 ? 0.5 : 0.15 });
    ctx.globalCompositeOperation = 'source-over';
  }
}
function drawGhost(g) {
  if (WPN.def.trait && WPN.def.trait.k === 'sande') return drawNeonGhost(g);
  ctx.globalCompositeOperation = 'lighter';
  charA(atlasRed, g.anim, g.fi, g.x, g.y, g.face, { alpha: (g.life / g.max) * 0.45 });
  ctx.globalCompositeOperation = 'source-over';
}
function drawOrb(o) {
  const y = o.y - o.z, big = blink(4);
  pxEllipse(o.x, o.y, 12, 4, 'rgba(0,0,0,0.4)', ATLAS_PX);
  // a dithered halo that switches between two sizes (no soft glow, no scaling of the sprite)
  ctx.globalCompositeOperation = 'lighter';
  pxLight(o.x, y, big ? 26 : 22, '40,11,6', ATLAS_PX);
  ctx.globalCompositeOperation = 'source-over';
  drawA(atlasImg, 'heart', ((time * 8) | 0) % NF('heart'), o.x, y, 1, { s: 0.9, alpha: o.life < 2 ? (time * 10 | 0) % 2 : 1 });
}
// enemy magic in the fire ramp: the 'proj' frames repainted by brightness into blood -> ember -> flame. It was ghost-teal,
// the same as the experience gems on the floor, so what to dodge and what to pick up looked alike (final player test, item 8)
let projPages = null;
function projSrc() {
  if (projPages || !ready || !ATLAS.proj) return projPages || atlasImg;
  const ramp = [PAL.blood0, PAL.blood, PAL.blood2, PAL.ember, PAL.flame].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
  const used = new Set(ATLAS.proj.map(f => f[6] || 0));   // only the page they are on is copied
  projPages = atlasImg.map((img, k) => { if (!used.has(k)) return img; const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0); return c; });
  for (const f of ATLAS.proj) {
    const g = projPages[f[6] || 0].getContext('2d', { willReadFrequently: true }), k = f[7] || 1;
    const w = Math.round(f[2] / k), h = Math.round(f[3] / k), d = g.getImageData(f[0], f[1], w, h);
    for (let n = 0; n < d.data.length; n += 4) {
      if (!d.data[n + 3]) continue;
      const l = (d.data[n] * 0.3 + d.data[n + 1] * 0.59 + d.data[n + 2] * 0.11) / 255, c = ramp[Math.min(4, (l * 5) | 0)];
      d.data[n] = c[0]; d.data[n + 1] = c[1]; d.data[n + 2] = c[2];
    }
    g.putImageData(d, f[0], f[1]);
  }
  return projPages;
}
function drawProj(pr) {
  const y = pr.y - pr.z;
  pxEllipse(pr.x, pr.y, 8, 3, 'rgba(0,0,0,0.35)', ATLAS_PX);
  // dithered ember light behind the bolt
  ctx.globalCompositeOperation = 'lighter';
  pxLight(pr.x, y, 20, '60,22,2', ATLAS_PX);
  drawA(projSrc(), 'proj', ((time * 12) | 0) % NF('proj'), pr.x, y, 1, { rot: Math.atan2(pr.vy, pr.vx) });
  ctx.globalCompositeOperation = 'source-over';
}
function drawPart(q) {
  const k = q.life / q.max;
  switch (q.t) {
    case 'spark': {
      // a short streak of whole texels (no anti-aliased stroke); it shortens instead of fading
      const u = ATLAS_PX, n = Math.max(1, Math.round(Math.hypot(q.vx, q.vy) * 0.035 * Math.min(1, k * 1.5) / u)), sz = q.w > 2.5 ? 2 * u : u;
      ctx.fillStyle = q.c;
      for (let i = 0; i < n; i++) ctx.fillRect(Math.round((q.x - q.vx * 0.035 * i / n) / u) * u, Math.round((q.y - q.vy * 0.035 * i / n) / u) * u, sz, sz);
      break;
    }
    case 'bolt': {
      if (ATLAS.sk_bolt) {
        const f = ATLAS.sk_bolt, i = Math.min(f.length - 1, ((1 - k) * f.length) | 0);
        drawA(atlasImg, 'sk_bolt', i, q.x, q.y + 20, 1, { s: 320 / f[0][3], alpha: fxVal() });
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
      // a burst of light as dithered bands on the texel grid, dimming in quarter steps
      const al = Math.ceil(k * 4) / 4 * (q.a == null ? 1 : q.a) * fxLow;
      const ga = ctx.globalAlpha; ctx.globalAlpha = ga * al;   // dimmed by alpha: one kept picture per light, whatever its age
      pxLight(q.x, q.y, q.r, q.c.split(',').map(v => v * 0.25), ATLAS_PX); ctx.globalAlpha = ga;
      break;
    }
  }
}
function drawPartNormal(q) {
  const k = q.life / q.max;
  if (q.t === 'dust') {
    pxEllipse(q.x, q.y - q.r * 0.3, q.r, q.r * 0.8, `rgba(90,78,68,${(Math.ceil(k * 3) / 3) * 0.4})`, ATLAS_PX);
  } else {
    // square drops on the texel grid; they shrink to one texel at the end instead of fading
    const u = ATLAS_PX, s = Math.max(1, Math.round(q.r * Math.min(1, k * 2) / u)) * u;
    ctx.fillStyle = q.c; ctx.fillRect(Math.round((q.x - s / 2) / u) * u, Math.round((q.y - q.z - s / 2) / u) * u, s, s);
  }
}

// ---------------------------------------------------------------- HUD
function text(str, x, y, size, col, align = 'left', weight = 800, stroke = 5, font = FONT_UI) {
  setFont(size, weight, font);
  ptext(str, x, y, col, stroke ? { align, out: PAL.ink } : { align });
}
// pixel bar: 2px dark rim, dark trough, the part just lost in bone, the value in col with a darker bottom row (col2)
function bar(x, y, w, h, v, lag, col, col2) {
  x = px2(x); y = px2(y); w = px2(w); h = px2(h);
  box(x - 2, y - 2, w + 4, h + 4, PAL.ink); box(x, y, w, h, PAL.ink2);
  if (lag != null && lag > v) box(x, y, px2(w * clamp01(lag)), h, PAL.bone);
  const fw = px2(w * clamp01(v));
  if (fw > 0) { box(x, y, fw, h, col); if (col2 && h > 4) box(x, y + h - 2, fw, 2, col2); }
}
// "LABEL 123": a small label and a bigger number, as one block
function labelNum(label, ls, lc, style, val, h, x, y, align) {
  setFont(12, 400); const lw = ctx.measureText(label).width;
  setFont(15, 400); const nw = ctx.measureText(String(val)).width, tw = lw + 8 + nw;
  const x0 = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
  setFont(12, 400); ptext(label, x0, y, lc, { out: PAL.ink });
  setFont(15, 400); ptext(String(val), x0 + lw + 8, y, PAL.bone2, { out: PAL.ink });
}
// the combat HUD has no boxes: small text and bars with a dark 1px outline, kept to the screen edges (P-U1)
function hudBox() {}
let hudA = 1;
// stepped blink (on/off), instead of a sine pulse
const blink = (hz = 4) => ((time * hz) | 0) % 2 === 0;
function drawHUD() {
  const p = P, over = state === 'over';
  hudA = over ? 1 - clamp01(overT / 0.6) : 1;
  if (hudA <= 0) return;
  ctx.save(); ctx.globalAlpha = hudA;
  // ---- status (top-left): level and HP on the first line, XP right under, then ultimate and dash
  const bx = 70, bw = 240;
  setFont(12, 700); ptext('Lv', 16, 30, PAL.bone0, { out: PAL.ink });
  setFont(15, 400); ptext(String(p.lv), 36, 31, PAL.bone2, { out: PAL.ink });
  const hpk = clamp01(p.hp / p.maxHp), lag = clamp01(p.hpLag / p.maxHp), low = hpk < 0.3;
  const hf = p.healT != null ? 1 - (time - p.healT) / 0.9 : 0, healing = hf > 0 && hf <= 1;
  bar(bx, 18, bw, 14, hpk, lag, healing && blink(8) ? PAL.moss : low && blink(4) ? PAL.blood3 : PAL.blood2, PAL.blood);
  // the shown HP never passes the shown max (it read '126 / 125' when the max had a fraction)
  const mhs = Math.round(p.maxHp), hps = Math.min(mhs, Math.ceil(p.hp - 1e-6));
  setFont(12, 700); ptext(`${hps} / ${mhs}`, bx + bw - 6, 30, PAL.bone2, { align: 'right', out: PAL.ink });
  // XP: a thin bar under the HP bar
  const xk = clamp01(anim('hud:xp', p.xp / needXp(p.lv), 10));
  bar(bx, 38, bw, 4, xk, null, PAL.teal2);
  // ultimate: key cap, gauge, name. Gold key = ready, seconds in the key = locked after use, dim key = still filling
  const full = p.gauge >= 100 && p.spcCd <= 0, cd = p.spcCd > 0;
  const shk = p.spcDeny > 0 ? (blink(30) ? 2 : -2) : 0;
  const row1 = 58, kx = 16 + shk;
  const kw = cd ? 30 : 18;
  box(kx, row1 - 9, kw, 18, PAL.ink); box(kx + 2, row1 - 7, kw - 4, 12, full ? (blink(3) ? PAL.flame : PAL.candle) : PAL.stone3); box(kx + 2, row1 + 5, kw - 4, 2, full ? PAL.candle0 : PAL.iron);
  setFont(10, 400); ptext(cd ? `${Math.ceil(p.spcCd)}초` : TOUCH.on ? '' : 'L', kx + kw / 2, row1 + 3, full ? PAL.ink : cd ? PAL.bone : PAL.bone0, { align: 'center' });
  const gk = clamp01(anim('hud:sp', p.gauge / 100, 10));
  bar(bx + shk, row1 - 4, 120, 8, cd ? 0 : gk, null, full ? PAL.flame : PAL.ember, full ? PAL.candle0 : null);
  if (cd) for (let k = 0; k < 120; k += 8) box(bx + k, row1 - 4, 4, 8, PAL.stone3);   // locked: hatched until the cooldown ends
  if (p.spcDeny > 0) { box(bx - 4, row1 - 6, 128, 2, PAL.blood2); box(bx - 4, row1 + 4, 128, 2, PAL.blood2); }
  setFont(12, 700); ptext('필살기', bx + 128, row1 + 5, full ? PAL.flame : PAL.bone0, { out: PAL.ink });
  // dash: same layout, one or two charge segments
  const row2 = 78, charges = twoDash(p) ? [p.dashCd, p.dashCd2] : [p.dashCd], segW = px2((120 - (charges.length - 1) * 4) / charges.length);
  const dReady = charges.some(c => c <= 0);
  box(16, row2 - 9, 18, 18, PAL.ink); box(18, row2 - 7, 14, 12, dReady ? PAL.steel : PAL.stone3); box(18, row2 + 5, 14, 2, dReady ? PAL.teal : PAL.iron);
  setFont(10, 400); ptext(TOUCH.on ? '' : 'K', 25, row2 + 3, dReady ? PAL.bone2 : PAL.bone0, { align: 'center' });
  charges.forEach((c, i) => {
    const k = c > 0 ? clamp01(1 - c / Math.max(0.01, p.dashMax)) : 1;
    bar(bx + i * (segW + 4), row2 - 3, segW, 6, k, null, k >= 1 ? PAL.steel2 : PAL.steel);
  });
  setFont(12, 700); ptext('대시', bx + 128, row2 + 5, dReady ? PAL.steel2 : PAL.bone0, { out: PAL.ink });
  // the letter weapon's 3rd swing, on or off (T; touch has its own button, 01b_touch.js)
  if (isMail() && !TOUCH.on) {
    const on = fin3On(), r3 = 98;
    box(16, r3 - 9, 18, 18, PAL.ink); box(18, r3 - 7, 14, 12, on ? PAL.steel : PAL.stone3); box(18, r3 + 5, 14, 2, on ? PAL.teal : PAL.iron);
    setFont(10, 400); ptext('T', 25, r3 + 3, on ? PAL.bone2 : PAL.bone0, { align: 'center' });
    setFont(12, 700); ptext(on ? '3타 켬' : '3타 끔', bx, r3 + 5, on ? PAL.steel2 : PAL.bone0, { out: PAL.ink });
  }
  heroHud(isMail() && !TOUCH.on ? 118 : 98);
  // ---- wave (top centre): the number, and what is left of it under
  const alive = enemies.reduce((n, e) => n + (e.dead ? 0 : 1), 0);
  setFont(12, 700); const ww = ctx.measureText('웨이브 ').width; setFont(15, 400); const nw = ctx.measureText(String(wave)).width;
  const wx = Math.round(W / 2 - (ww + nw) / 2);
  setFont(12, 700); ptext('웨이브 ', wx, 30, PAL.bone0, { out: PAL.ink });
  setFont(15, 400); ptext(String(wave), wx + ww, 31, PAL.bone2, { out: PAL.ink });
  const chestWait = waveState === 'clear' && chests.length > 0;
  const brk = waveState === 'clear' ? (chestWait ? '보스 상자를 열면 다음 웨이브' : `다음 웨이브까지 ${Math.max(1, Math.ceil(waveTimer))}초`) : `남은 적 ${toSpawn + alive}`;
  setFont(12, 400); ptext(brk, W / 2, 50, PAL.bone, { align: 'center', out: PAL.ink });
  // ---- kills / score (top right)
  setFont(12, 700); ptext('처치', W - 150, 30, PAL.bone0, { out: PAL.ink }); ptext('점수', W - 150, 50, PAL.bone0, { out: PAL.ink });
  setFont(15, 400); ptext(kills.toLocaleString(), W - 16, 31, PAL.bone2, { align: 'right', out: PAL.ink });
  ptext(score.toLocaleString(), W - 16, 51, PAL.candle, { align: 'right', out: PAL.ink });
  if (boss && !boss.dead) {
    const bw2 = 560, bx2 = W / 2 - bw2 / 2, by = H - 62;   // clear of the key hints at the bottom
    const held = bossHeld(boss);
    // the name on the left, how much has piled up on him on the right (07b_stacks.js drawPiles)
    setFont(15, 400); ptext(held ? `${bossName(boss)}, ${Math.ceil(holdLeft(boss))}초간 무적` : bossName(boss), bx2, by - 10, held && blink(3) ? PAL.candle : PAL.bone2, { out: PAL.ink });
    boss.lag = boss.lag == null ? boss.hp : boss.lag > boss.hp ? Math.max(boss.hp, boss.lag - boss.maxHp * 0.25 * (1 / 60)) : boss.hp;
    // the last stand (05c_elders.js): the bar shows how long he still keeps on his feet
    if (boss.standT != null) bar(bx2, by, bw2, 12, Math.max(boss.standT, boss.standMin, 0.05) / STAND.t, 0, blink(6) ? PAL.flame : PAL.candle, PAL.candle0);
    else bar(bx2, by, bw2, 12, boss.hp / boss.maxHp, boss.lag / boss.maxHp, PAL.blood2, PAL.blood0);
    // phase marks: the boss roars and changes pace when the bar crosses them
    for (const k of (boss.bt && boss.bt.ph) || KNIGHT.ph) box(px2(bx2 + bw2 * k) - 2, by - 4, 2, 20, boss.hp / boss.maxHp > k ? PAL.bone2 : PAL.iron);
  }
  // ---- combo (right): count, '콤보', and a Korean rank word
  const comboA = Math.min(1, comboT / 0.5) * (1 - modalCover());
  if (combo >= 3 && comboT > 0 && !over && comboA > 0.01) {
    ctx.save(); ctx.globalAlpha = hudA * (comboA > 0.5 ? 1 : 0.5);
    const cx = W - 20, cy = (TOUCH.on ? 176 : 150) - (comboPop > 0.5 ? 2 : 0), hot = combo >= 50;
    setFont(36, 700); ptext(String(combo), cx, cy, hot ? PAL.flame : PAL.bone2, { align: 'right', out: PAL.ink, k: 3 });
    koWord('콤보', cx, cy + 22, 12, 'right');
        const rk = combo >= 150 ? '학살' : combo >= 100 ? '난도질' : combo >= 50 ? '잔혹' : combo >= 20 ? '맹공' : null;
    if (rk) koWord(rk, cx, cy + 50, 24, 'right', 1, hot);
    ctx.restore();
    // time left on the combo: a 2px line under the last word, shrinking toward the right edge
    const lw = px2(100 * clamp01(comboT / comboMax()));
    box(W - 20 - lw, cy + (rk ? 60 : 32), lw, 2, PAL.bone0);
  }
  // ---- wave banner: above the player (not across the screen centre), hidden behind level-up / chest screens
  if (banner && banner.thin && state === 'play') {
    // something that walks in during the fight: one line at the top, so the fight under it stays in view
    const k = Math.min(banner.t, banner.dur - banner.t), hh = k < 0.04 ? 6 : k < 0.08 ? 10 : 16, [bx, by, bw] = thinBox();
    ctx.save(); ctx.globalAlpha = hudA;
    box(bx, by - hh, bw, hh * 2, PAL.candle0); box(bx + 2, by - hh + 2, bw - 4, hh * 2 - 4, PAL.ink);
    if (hh === 16) { setFont(15, 700); ptext(banner.text, bx + 20, by + 6, PAL.candle, { sh: PAL.ink }); setFont(12, 400); ptext(banner.sub, bx + bw - 20, by + 5, PAL.bone, { align: 'right', sh: PAL.ink }); }
    ctx.restore();
  } else if (banner && state === 'play') {
    const t = banner.t, d = banner.dur, cy = bannerY();
    // it opens and closes by growing from its middle line in three steps instead of fading
    const k = Math.min(t, d - t), hk = k < 0.04 ? 0.33 : k < 0.08 ? 0.66 : 1;
    ctx.save(); ctx.globalAlpha = hudA;
    const big = banner.boss || banner.clear && run.bossDown && run.bossDown.w === wave;
    const bx = px2(W * 0.27), bw = px2(W * 0.46), hh = px2(33 * hk), mid = cy - 7;
    // a plain wave is only words over the fight; a boss gets a ribbon with cut ends (every wave had the same framed box)
    if (big) {
      for (const s of [-1, 1]) for (let j = 0; j < hh * 2; j += 2) { const v = px2(Math.abs(j - hh) * 0.5), a = s < 0 ? bx - 30 : bx + bw - 16; box(s < 0 ? a + 22 - v : a, mid - hh + 8 + j, 24 + v, 2, '#3b1725'); }
      box(bx, mid - hh, bw, hh * 2, PAL.blood0); box(bx, mid - hh + 4, bw, 2, PAL.blood); box(bx, mid + hh - 6, bw, 2, PAL.blood); box(bx, mid + hh, bw, 2, PAL.ink);
    }
    // the clear after a boss kill names the boss instead of the plain 'wave N cleared'
    const bk = banner.clear && run.bossDown && run.bossDown.w === wave;
    if (hk === 1) {
      const nm = bk ? run.bossDown.name : '', long = nm.includes(',');   // '성기사단장, 두 번째 목숨' does not go on into '처치'
      const who = banner.boss && / 등장$/.test(banner.sub) ? banner.sub.slice(0, -3) : '';   // a boss wave: his name is the big word
      koWord(bk ? long ? '보스 처치' : `${nm} 처치` : who || banner.text, W / 2, cy + 2, 32, 'center', 1, banner.boss || bk);
      setFont(15, 400); ptext(bk ? `${long ? nm : `웨이브 ${wave} 완료`}. ${banner.sub}` : who ? banner.text : banner.sub, W / 2, cy + 21, PAL.bone, { align: 'center', out: PAL.ink });
    }
    ctx.restore();
  }
  // ---- skill slots (bottom left): only the skills you have, level in the corner
  let si = 0; skSlots = [];
  for (let i = 0; i < p.skOrder.length; i++) {      // six a row; more than six only from the test setup
    const id = p.skOrder[i], sk = id && p.sk[id];
    if (!sk) continue;
    // with the touch stick in the bottom-left corner the slots move up under the gauges
    const x = 16 + si % 6 * 48, sy = (si++ / 6 | 0) * 48, y = TOUCH.on ? 112 + sy : H - 58 - sy, ev = canEvolve(SK_BY[id]);
    skSlots.push([id, x, y]); box(x, y, 44, 44, sk.evo ? PAL.candle : ev && blink(3) ? PAL.candle : PAL.ink);
    box(x + 2, y + 2, 40, 40, PAL.ink2);
    const fu = FUSIONS.some(f => f.a === id && p.fus[f.id]); skIcon(id, x + 22, y + 21, 32, sk.evo ? GOLD : '#fff');
    setFont(10, 400); ptext(fu ? '합체' : sk.evo ? '진화' : `Lv${sk.lv}`, x + 41, y + 41, sk.evo ? PAL.flame : PAL.bone2, { align: 'right', out: PAL.ink });
    const pt = pileTxt(id); if (pt) { setFont(12, 700); ptext(pt, x + 22, y + 4, time - (run.namesT || -9) < 0.25 && id === 'ledger' ? PAL.bone2 : PAL.flame, { align: 'center', out: PAL.ink }); }
  }
  drawKeeps();
  const first = wave === 1 && !SAVE.totals.runs && !run.go;   // nothing comes before the first key: say which keys until then
  if ((time < 14 || first) && state === 'play' && time > 0.3) {
    hintRow([['WASD', '이동'], ['J', '공격'], ['K', '대시'], ['L', '필살기'], ['P/Esc', '일시정지']], W / 2, H - 26, 11);
  } else if (time < 28 && state === 'play' && !heroXp(P.char) && !run.test) {
    setFont(12, 700); ptext(heroTraits(P.char)[0], W / 2, H - 22, PAL.candle, { align: 'center', out: PAL.ink });   // the first run with a hero: what is special about the hand
  }
  ctx.restore();
  if (state === 'play') drawEdgeArrows();
}
// paused: the skill under the pointer says what it does, in a small window over its slot
let skSlots = [];
function drawSlotTip() {
  const s = skSlots.find(([, x, y]) => inRect([x, y, 44, 44], mx, my)); if (!s) return;
  const id = s[0], k = SK_BY[id], sk = P.sk[id], fu = fusName(id) && fusOf(id), w = 380;
  setFont(12, 400); const lines = wrapLines((fu ? fu.desc : sk.evo ? k.evoDesc : k.desc(sk.lv)).replace(/\n/g, ' '), w - 32), h = 44 + lines.length * 17, x = 16, y = s[2] > H / 2 ? s[2] - h - 10 : s[2] + 54;
  panel(x, y, w, h); setFont(15, 700); ptext(fu ? fu.name : sk.evo ? k.evoName : `${k.name} Lv${sk.lv}`, x + 16, y + 24, fu || sk.evo ? PAL.candle : PAL.bone2, { sh: PAL.ink });
  setFont(12, 400); plines(lines, x + 16, y + 44, PAL.bone, 17, { sh: PAL.ink });
}
// screen rectangles covered by the HUD; world markers (damage numbers, arrows) keep out of them
function hudRects() {
  const r = [[10, 10, 340, isMail() ? 102 : 82], [W / 2 - 110, 12, 220, 46], [W - 160, 12, 150, 46]];
  const nSk = P.skOrder.filter(id => id && P.sk[id]).length;
  if (nSk) { const k = Math.ceil(nSk / 6) * 48; r.push([12, TOUCH.on ? 108 : H - 14 - k, Math.min(6, nSk) * 48 + 4, k + 2]); }
  if (combo >= 3 && comboT > 0) r.push([W - 150, TOUCH.on ? 130 : 104, 140, 118]);
  if (boss && !boss.dead) r.push([W / 2 - 290, H - 86, 580, 44]);
  if (time < 28 && wave <= 2) r.push([W / 2 - 300, H - 44, 600, 44]);   // the key hints and the hero's line of the first seconds
  // the wave banner while it shows: numbers and floating words used to sit on its lines
  if (banner && state === 'play' && banner.t < banner.dur) r.push(banner.thin ? (([x, y, w]) => [x, y - 16, w, 32])(thinBox()) : [W * 0.2, bannerY() - 42, W * 0.6, 72]);
  return r;
}
const inRect = (r, x, y, pad = 0) => x > r[0] - pad && x < r[0] + r[2] + pad && y > r[1] - pad && y < r[1] + r[3] + pad;
const inRects = (rs, x, y, pad = 0) => rs.some(r => inRect(r, x, y, pad));
const toScreen = (x, y) => [(x - cam.x) * cam.zoom + W / 2, (y - cam.y) * cam.zoom + H / 2];
// the wave banner sits above the player; if a boss chest (and its name tag) is under that band, it moves below the player
// the one-line band: x, middle y, width. As wide as its two texts need (a relic's name used to run into what it does)
function thinBox() { setFont(15, 700); let w = ctx.measureText(banner.text).width + 60; setFont(12, 400); w = px2(Math.max(340, w + ctx.measureText(banner.sub || '').width)); return [px2(W / 2 - w / 2), 78, w]; }
const BANNER_Y = 104;   // was 196: a boss walking in from above, his line and the hero stood behind it (blind test 2026-12-29)
function bannerY() {
  if (banner && banner.boss) {   // the farthest of three heights from the hero and from him, kept while it shows
    if (banner.y == null) { const at = [P, boss].filter(Boolean).map(o => toScreen(o.x, o.y - 60)[1]), far = y => Math.min(...at.map(v => Math.abs(v - y))); banner.y = [H - 176, 170, H * 0.5].sort((a, b) => far(b) - far(a))[0]; }
    return banner.y;
  }   // he comes in from the side or from above and starts at once: the band stood over him (blind test 2026-12-29)
  for (const c of chests) {
    const [sx, sy] = toScreen(c.x, c.y);
    const top = sy - (c.z + 110) * cam.zoom;
    if (sx > W * 0.12 && sx < W * 0.88 && sy > 40 && top < BANNER_Y + 34) return H - 176;
  }
  return BANNER_Y;
}
// arrows: the last few enemies, a boss chest. Off screen they sit on the screen border; an enemy hidden behind
// a HUD box gets an arrow right outside that box. Arrows never sit on a HUD box.
function drawEdgeArrows() {
  const targets = [];
  if (waveState === 'fight') for (const e of enemies) if (e.nick && !e.dead) targets.push([e.x, e.y - e.z - 30, '#ffd541']);   // the one with a name can always be found
  if (boss && !boss.dead) targets.push([boss.x, boss.y - boss.z - 30, '#ff5a6e']);   // some of them strike from out of sight
  if (waveState === 'fight' && toSpawn <= 0) {
    const live = enemies.filter(e => !e.dead);
    if (live.length && live.length <= 5) for (const e of live) if (!e.nick && e !== boss) targets.push([e.x, e.y - e.z - 30, '#ffb347']);
  }
  // a chest counts as hidden when its body or its name tag is under a HUD box
  for (const c of chests) targets.push([c.x, c.y - 20, GOLD, c.y - c.z - 86]);
  shiftArrows(targets); boneArrows(targets);
  if (!targets.length) return;
  const HR = hudRects(), pad = 24, L = 30, R = W - 30, T = 30, B = H - 30, cx = W / 2, cy = H / 2;
  for (const [x, y, col, y2, off] of targets) {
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
    if (off) { ax += off[0]; ay += off[1]; }
    // pixel arrow in 8 directions, nudged 2px along its direction in steps
    const oct = Math.round(ang / (Math.PI / 4)), q = oct * Math.PI / 4, nud = blink(3) ? 2 : 0;
    pixArrow(Math.round(ax + Math.cos(q) * nud), Math.round(ay + Math.sin(q) * nud), oct, col);
  }
}
// experience orbs: small round pixel gems in the ghost / steel / fire ramps (never red, so they don't look like the blood
// crystal currency). Each is drawn once at one pixel per texel and shown at the world texel size.
const XP_ORB = [
  { r: 2, c: ['#a6fcdb', '#20d6c7', '#477d85'] },
  { r: 3, c: ['#a6fcdb', '#20d6c7', '#477d85'] },
  { r: 4, c: ['#dae0ea', '#b3b9d1', '#6d758d'] },
  { r: 5, c: ['#fef3c0', '#ffd541', '#f9a31b'] },
];
let xpOrbSprites = null;
function drawXpOrb(g) {
  if (g.mag) { drawGem(g); return; }   // the magnet keeps its own look
  if (!xpOrbSprites) xpOrbSprites = XP_ORB.map(({ r, c: [hi, mid, lo] }) => {
    const n = r * 2 + 3, cv2 = document.createElement('canvas'); cv2.width = cv2.height = n;
    const x = cv2.getContext('2d'), m = n / 2;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const dx = i + 0.5 - m, dy = j + 0.5 - m, d = Math.hypot(dx, dy);
      if (d > r + 1.2) continue;
      x.fillStyle = d > r + 0.2 ? PAL.ink : dx + dy < -r * 0.6 ? hi : dx + dy > r * 0.5 ? lo : mid;
      x.fillRect(i, j, 1, 1);
    }
    return cv2;
  });
  const T = ATLAS_PX, sp = xpOrbSprites[g.tier] || xpOrbSprites[0];
  const y = g.y - g.z - 10 - (((time * 4 + g.x * 0.01) | 0) % 2) * T;
  pxEllipse(g.x, g.y, 6, 2.2, 'rgba(0,0,0,0.35)', T);
  const w = sp.width * T;
  ctx.drawImage(sp, Math.round((g.x - w / 2) / T) * T, Math.round((y - w / 2) / T) * T, w, w);
}
// ---- world-space readability helpers
// enemy attack warnings are shapes painted on the floor in red-orange, the same shape as the hit area: fans, discs, rings
// and beams of the boss (05b_bosses.js shapeAt does both), a straight band for the charging ghoul. Ground pass: a faint
// area plus a fill that grows as the attack charges. Top pass: the rim and the charge front, above every effect so a busy
// screen never hides them; the last quarter flashes brighter.
// Every shape is filled texel by texel on the sprites' grid (no anti-aliased arcs, no translucent fill): sparse dots
// over the area, a checkerboard over the charged part, a solid 1-texel rim (first AI-tell audit, item 3).
const hexN = h => (255 << 24 | parseInt(h.slice(5, 7), 16) << 16 | parseInt(h.slice(3, 5), 16) << 8 | parseInt(h.slice(1, 3), 16)) >>> 0;
// pal: another colour where the shape does not ask to be left: cold = stand still, or the place to stand; acid = a puddle that stays
const TELE_PAL = { cold: { dot: hexN(PAL.teal), fill: hexN(PAL.teal2), rim: hexN(PAL.teal2), hot: hexN(PAL.bone2), front: hexN(PAL.moss) }, acid: { dot: hexN('#4d7a2a'), fill: hexN('#5f8a34'), rim: hexN('#a8ca58'), hot: hexN('#d0da91'), front: hexN('#a8ca58') } };
const TELE_C = { dot: hexN(PAL.blood), fill: hexN(PAL.blood2), rim: hexN(PAL.ember), hot: hexN(PAL.bone2), front: hexN(PAL.candle) };
// world space: the boss's shapes, and a band {k:'band', x, y, c, sn, len, hw} from (x, y) along the unit direction (c, sn)
function teleAt(s, x, y) {   // the reach (0..1) at which the front gets to this point; 9 = outside the shape
  if (s.k !== 'band') return shapeAt(s, x, y);
  const dx = x - s.x, dy = y - s.y, lx = dx * s.c + dy * s.sn, ly = -dx * s.sn + dy * s.c;
  return lx >= 0 && Math.abs(ly) <= s.hw ? lx / s.len : 9;
}
function teleBox(s) {   // relative to (s.x, s.y)
  if (s.k === 'el') return [-s.rx, -s.ry, s.rx, s.ry];
  if (s.k === 'fan' || s.k === 'ring') { const r = s.r || s.r1; return [-r, -r / 1.4, r, r / 1.4]; }
  if (s.k === 'beam') {
    const c = s.c, n = s.n, px = [s.len * c, -s.back * c], py = [s.len * n, -s.back * n], ex = Math.abs(n) * s.hw, ey = Math.abs(c) * s.hw;
    return [Math.min(...px) - ex, (Math.min(...py) - ey) / 1.4, Math.max(...px) + ex, (Math.max(...py) + ey) / 1.4];
  }
  const ex = s.c * s.len, ey = s.sn * s.len, h = s.hw;
  return [Math.min(0, ex) - h, Math.min(0, ey) - h, Math.max(0, ex) + h, Math.max(0, ey) + h];
}
// Each shape is painted once per step of its charge (8 steps, 4 for the very big ones) into its own small picture and then
// only laid down: the same disc under the player five times over is one picture. Painting every texel again each frame was
// fine for one shape, not for a boss that puts up to fifteen on the floor (iPad). TELE_MAX: texels kept, the oldest go first
const TELE_MAX = 8e6, telePics = new Map(), teleMaps = new Map();
let teleSum = 0, teleWarm = [];
const teleSteps = b => (b[2] - b[0]) * (b[3] - b[1]) > 2.5e5 ? 4 : 8;
function telePic(s, st, top, hot) {
  const u = ATLAS_PX, gx = Math.floor(s.x / (2 * u) + 1e-6) * 2, gy = Math.floor(s.y / (2 * u) + 1e-6) * 2;   // even texels: the dots stay on the world's grid
  const at = [s.k, s.rx, s.ry, s.r, s.r0, s.r1, s.a, s.half, s.c, s.sn, s.len, s.hw, s.back, s.pal, (s.x / u - gx).toFixed(2), (s.y / u - gy).toFixed(2)].join();
  const key = at + '|' + st + (top ? hot ? 'h' : 't' : 'f');
  let p = telePics.get(key);
  if (p) return p;
  const b = teleBox(s), i0 = Math.floor(b[0] / u) - 2, j0 = Math.floor(b[1] / u) - 2, w = Math.ceil(b[2] / u) + 4 - i0, h = Math.ceil(b[3] / u) + 4 - j0;
  if (w < 3 || h < 3 || w * h > 400000) return null;
  let F = teleMaps.get(at);
  if (!F) {
    F = new Float32Array(w * h);
    for (let j = 0; j < h; j++) {
      let a = 0, e = w;
      if (s.k === 'beam') {   // a slanted beam is a thin stripe of its box: only the texels of each row that can be in it
        F.fill(9, j * w, (j + 1) * w);
        if (Math.abs(s.n) > 0.05) { const m = ((gy + j0 + j + 0.5) * u - s.y) * 1.4 * s.c / s.n, r = s.hw / Math.abs(s.n), x0 = s.x / u - gx - i0; a = Math.max(0, Math.floor((m - r) / u + x0) - 1); e = Math.min(w, Math.ceil((m + r) / u + x0) + 1); }
      }
      for (let i = a; i < e; i++) F[j * w + i] = teleAt(s, (gx + i0 + i + 0.5) * u, (gy + j0 + j + 0.5) * u);
    }
    if (teleMaps.size >= 24) teleMaps.delete(teleMaps.keys().next().value);
    teleMaps.set(at, F);
  }
  const f = st / teleSteps(b), c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), img = g.createImageData(w, h), px = new Uint32Array(img.data.buffer), C = TELE_PAL[s.pal] || TELE_C, V = new Uint8Array(w * h);
  for (let n = 0; n < V.length; n++) if (F[n] <= 1) V[n] = st && F[n] <= f ? 2 : 1;
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    const n = j * w + i, q = V[n];
    if (!q) continue;
    const gi = i0 + i, gj = j0 + j;
    if (!top && !(V[n - 1] && V[n + 1] && V[n - w] && V[n + w] && V[n - w - 1] && V[n - w + 1] && V[n + w - 1] && V[n + w + 1] && F[n - 2] < 9 && F[n + 2] < 9 && F[Math.max(0, n - 2 * w)] < 9 && F[Math.min(V.length - 1, n + 2 * w)] < 9)) { px[n] = C.fill; continue; }
    if (!top) { if (q === 2 ? ((gi + gj) & 1) === 0 : (gi & 1) === 0 && (gj & 1) === 0) px[n] = q === 2 ? C.fill : C.dot; continue; }
    // the outline over everything is dashed (whole, a crowd's worth of them looked like debug lines); the whole line lies on the floor, two texels thick
    if (!V[n - 1] || !V[n + 1] || !V[n - w] || !V[n + w]) { if (hot || (gi + gj & 15) < 10) px[n] = hot ? C.hot : C.rim; }
    else if (q === 2 && f < 1 && (V[n - 1] === 1 || V[n + 1] === 1 || V[n - w] === 1 || V[n + w] === 1)) px[n] = C.front;
  }
  g.putImageData(img, 0, 0);
  p = { c, i0, j0 }; telePics.set(key, p); teleSum += w * h;
  for (const [kk, o] of telePics) { if (teleSum <= TELE_MAX || kk === key) break; teleSum -= o.c.width * o.c.height; o.c.width = 0; telePics.delete(kk); }
  return p;
}
function pxTele(s, k, top, hot) {
  const u = ATLAS_PX, N = teleSteps(teleBox(s)), p = telePic(s, k >= 1 ? N : Math.max(0, (k * N) | 0), top, hot);
  if (p) ctx.drawImage(p.c, (Math.floor(s.x / (2 * u) + 1e-6) * 2 + p.i0) * u, (Math.floor(s.y / (2 * u) + 1e-6) * 2 + p.j0) * u, p.c.width * u, p.c.height * u);
}
// a new boss: queue the shapes of its moves that never change (05b_bosses.js FIXED), one picture a frame from drawHaz
function teleAhead(list) {
  teleWarm = [];
  for (const s of list) for (let N = teleSteps(teleBox(s)), i = 0; i <= N; i++) { teleWarm.push([s, i, false, false], [s, i, true, false]); if (i >= N * 0.75) teleWarm.push([s, i, true, true]); }
}
const teleEl = (x, y, r, sy = 1.4) => ({ k: 'el', x, y, rx: r, ry: r / sy });
const teleBand = (x, y, vx, vy, len, hw) => { const d = Math.hypot(vx, vy) || 1; return { k: 'band', x, y, c: vx / d, sn: vy / d, len, hw }; };
function drawTelegraphs(top) {
  // the bright top pass is kept off the HUD (a boss band crossing the combo counter hid both)
  const clip = top && state === 'play';
  if (clip) {
    const m = ctx.getTransform();
    ctx.save(); ctx.setTransform(SC, 0, 0, SC, 0, 0); ctx.beginPath(); ctx.rect(0, 0, W, H);
    for (const r of hudRects()) ctx.rect(r[0], r[1], r[2], r[3]);
    ctx.clip('evenodd'); ctx.setTransform(m);
  }
  const fl = (time * 16 | 0) % 2 === 0;
  for (const e of enemies) {
    if (e.dead || e.boss || e.atk <= 0 || e.nick && e.busy > 0) continue;   // a named elite's shape lies in haz
    const t = clamp01(1 - e.atk / e.atkDur), hot = t > 0.75 && fl;
    let s = null;
    if (e.type === 'brute') s = teleEl(e.x + e.face * 40, e.y, 135, 1.5);   // hit test: hypot(dx, dy * 1.5) < 135
    else if (e.wkind === 'charge') {
      // charging ghoul: a band along its locked direction, as long as the run (CHARGER.spd x dur)
      const vx = e.cdx * CHARGER.spd, vy = e.cdy * CHARGER.spd * 0.75;
      s = teleBand(e.x, e.y, vx, vy, Math.hypot(vx, vy) * CHARGER.dur + e.r, 30);
    } else if (e.wkind === 'blow') s = teleEl(e.x, e.y, BOMBER.r);   // bursting bat: the blast circle under it
    if (s) pxTele(s, t, top, hot);
  }
  drawHaz(top, fl);
  if (clip) ctx.restore();
}
// ---- the boss's shapes (05b_bosses.js haz) and the blades that come out of the floor
// three blades by size, in the colour of the boss that calls them: w edge, m face, d shade
const BLADE = [
  ['..o..', '.owo.', '.owo.', 'owmdo', 'owmdo', 'owmdo', 'owmdo', 'owmdo', 'owmdo', 'owmdo', 'owmdo', 'owmdo', 'owmdo'],
  ['...o...', '..owo..', '..owo..', '..owdo.', '.owmdo.', '.owmdo.', '.owmdo.', '.owmdo.', 'owwmddo', 'owwmddo', 'owwmddo', 'owwmddo', 'owwmddo', 'owwmddo', 'owwmddo', 'owwmddo', 'owwmddo', 'owwmddo', 'owwmddo', 'owwmddo', 'owwmddo'],
  ['....o....', '...owo...', '...owo...', '...owdo..', '..owwdo..', '..owmdo..', '..owmddo.', '.owwmddo.', '.owwmddo.', '.owwmddo.', '.owwmddo.', ...Array(21).fill('owwwmdddo')],
];
const BLADE_C = { iron: [PAL.bone2, PAL.steel2, PAL.steel], red: [PAL.blood3, PAL.blood2, PAL.blood0], gold: ['#ffffff', PAL.flame, PAL.candle0], P: ['#ffffff', PAL.moss, PAL.teal] };
const bladePics = {};
function bladePic(kind, big) {
  const key = kind + big; if (bladePics[key]) return bladePics[key];
  const [w, m, d] = BLADE_C[kind], col = { o: PAL.ink, w, m, d }, r = BLADE[big], c = bladePics[key] = document.createElement('canvas'); c.width = r[0].length; c.height = r.length;
  const g = c.getContext('2d'); r.forEach((l, j) => [...l].forEach((q, i) => { if (col[q]) { g.fillStyle = col[q]; g.fillRect(i, j, 1, 1); } })); return c;
}
// one blade standing on the floor, h (0..1) of it out. The ones right behind the player or the boss are drawn under everything, the
// rest on top of the player's own effects
const bladeUnder = (o, x, y, w, t) => y <= o.y && y > o.y - t && Math.abs(x - o.x) < w;
function blade(kind, big, x, y, h, top) {
  if ((bladeUnder(P, x, y, 44, 130) || boss && bladeUnder(boss, x, y, 100, 230)) === top) return;
  const c = bladePic(kind, big), u = ATLAS_PX, n = Math.max(2, Math.round(c.height * h));
  ctx.drawImage(c, 0, 0, c.width, n, (Math.round(x / u) - (c.width >> 1)) * u, (Math.round(y / u) - n) * u, c.width * u, n * u);
}
function drawHaz(top, fl) {
  if (top && teleWarm.length) telePic(...teleWarm.shift());
  for (const h of haz) {
    if (!h.on || h.k === 'cover') continue;
    if (h.k === 'pool') { if (h.life > 1 || fl) pxTele(h.s, 1, top, false); continue; }
    if (h.k === 'mark') { pxTele(h.s, 1, top, fl); continue; }
    const ob = h.own.bt || {}, kind = ob.blade || ob.skin || ob.tint || 'iron';
    if (h.k === 'zone') {
      if (!h.done) { const k = clamp01(1 - h.t / h.dur); pxTele(h.s, k, top, k > 0.75 && fl); }
      else if (h.pins) { const q = 0.34 - h.after, out = q < 0.04 ? 0.5 : q < 0.2 ? 1 : q < 0.27 ? 0.6 : 0.25; for (const [x, y, big] of h.pins) blade(kind, big, x, y, out, top); }
    } else if (h.k === 'run') { const k = clamp01(1 - h.t / h.dur); if (h.t > 0) pxTele(h.s, k, top, k > 0.75 && fl); else if (!top && !h.bare) pxTele(h.s, 1, false); }
    else if (h.k === 'wave') {
      const n = Math.round(TAU * h.R / Math.max(17, h.R / 17)), wait = h.t > 0, out = wait ? (fl ? 0.45 : 0.3) : 1;
      for (let i = 0; i < n; i++) { const a = i * TAU / n; if (!inGap(h, a, h.R)) blade(kind, wait ? 0 : i % 3 === 0 ? 2 : 1, h.x + Math.cos(a) * h.R, h.y + Math.sin(a) * h.R / 1.4, out, top); }
    } else {
      const wait = h.t > 0, low = h.life < 0.2 || h.flip && h.rest < 0.4;
      for (let i = 0; i < h.n; i++) for (let r = h.r0 + 8, j = 0; r < h.r1; r += 19, j++) { const a = h.a + i * TAU / h.n; blade(kind, wait ? 0 : j % 3 === 1 ? 2 : 1, h.x + Math.cos(a) * r, h.y + Math.sin(a) * r / 1.4, wait ? (fl ? 0.45 : 0.3) : low ? 0.5 : 1, top); }
    }
  }
}
// a shade of the boss waiting at the start of its band, then running down it (sorted in with the enemies)
const shadePos = h => h.t > 0 ? [h.s.x, h.s.y] : [h.s.x + Math.cos(h.s.a) * h.front, h.s.y + Math.sin(h.s.a) * h.front / 1.4];
// a coffin that came down to hide behind (05c_elders.js coffins)
function drawCover(h) {
  const q = time - h.t0, up = q < 0.1 ? 2 : 0;
  pxEllipse(h.x, h.y, 40, 14, 'rgba(0,0,0,0.45)', ATLAS_PX);
  drawA(atlasImg, 'px_coffin', 0, h.x, h.y - 26 - up * ATLAS_PX, 1, { s: 2, alpha: h.t < 0.25 && ((time * 20 | 0) % 2) ? 0.5 : 1 });
}
function drawShade(h) {
  if (h.thing) {   // the thrown scythe: bigger than the player's own, waiting at its end, then turning on its way
    const [x, y] = shadePos(h), f = ATLAS[h.thing]; pxEllipse(x, y, 34, 12, 'rgba(0,0,0,0.35)', ATLAS_PX);
    if (h.t <= 0 || h.dur - h.t > 0.02) drawA(h.t > 0 && (time * 14 | 0) % 2 ? atlasWhite : atlasImg, h.thing, h.t > 0 ? 0 : (time * 20 | 0) % f.length, x, y - 34, 1, { s: 2, alpha: h.t > 0 ? 0.7 : 1 });
    return;
  }
  const bt = h.own.bt, [x, y] = shadePos(h), an = skinAnim('knight_dash', h.own), i = h.t > 0 ? 0 : 1 + ((time * 14) | 0) % (NF(an) - 1), face = Math.cos(h.s.a) < 0 ? -1 : 1, k = bt.own ? 1 : bt.scale;
  pxEllipse(x, y, 44, 15, 'rgba(0,0,0,0.35)', ATLAS_PX);
  drawA(atlasImg, an, i, x, y, face, { sx: k, sy: k, alpha: 0.55 });
  ctx.globalCompositeOperation = 'lighter'; drawA((bt.blade || bt.skin) === 'P' ? atlasWhite : atlasGold, an, i, x, y, face, { sx: k, sy: k, alpha: h.t > 0 && h.t < 0.2 ? 0.5 : 0.25 }); ctx.globalCompositeOperation = 'source-over';
}
// a ring at the player's feet (ground layer) and, above all effects, a faint copy of the player plus a small marker,
// so the hero can always be found in a crowd
// what a boss says, on a small plate over the head; when he falls it stays where he fell
function drawSay() {
  const s = run.say; if (!s) return;
  const q = time - s.t0; if (q > s.d || q < 0) { if (q > s.d) run.say = null; return; }
  if (s.of) { if (s.of.dead) { run.say = null; return; } s.x = s.of.x; s.y = s.of.y - s.of.hgt - 34; }
  setFont(15, 400); const w = px2(ctx.measureText(s.txt).width + 24), p = toScreen(s.x, s.y), x = px2(clamp(p[0] - w / 2, 12, W - w - 12)), y = px2(clamp(p[1] - 30, 136, H - 150));
  pframe(x, y, w, 30, { fill: PAL.ink2 }); ptext(s.txt, x + w / 2, y + 21, PAL.bone2, { align: 'center' });
}
function drawPlayerRing() {
  const p = P, wt = ATLAS_PX, a = blink(2) ? 0.7 : 0.5;
  ctx.fillStyle = `rgba(219,164,99,${a})`;
  // a dotted ring of square texels and a 3-texel wedge on the side the hero looks to
  for (let i = 0; i < 32; i++) {
    const t = i / 32 * Math.PI * 2;
    ctx.fillRect(Math.round((p.x + Math.cos(t) * 34) / wt) * wt, Math.round((p.y + Math.sin(t) * 12) / wt) * wt, wt, wt);
  }
  const da = DIR_A[p.dir] * Math.PI / 180;
  if (!p.dir) for (let k = 0; k < 3; k++) ctx.fillRect(Math.round((p.x + p.face * (38 + k * wt)) / wt) * wt, Math.round(p.y / wt) * wt - (2 - k) * wt, wt, (5 - 2 * k) * wt);
  else if (Math.abs(da) > 1) for (let k = 0; k < 3; k++) ctx.fillRect(Math.round(p.x / wt) * wt - (2 - k) * wt, Math.round((p.y + Math.sign(da) * (15 + k * wt)) / wt) * wt, (5 - 2 * k) * wt, wt);
  else {   // diagonal: a right-angled corner pointing out
    const cx = Math.round((p.x + p.face * 31) / wt) * wt, cy = Math.round((p.y + Math.sign(da) * 12) / wt) * wt;
    for (let k = 0; k < 4; k++) { ctx.fillRect(cx - p.face * k * wt, cy, wt, wt); if (k) ctx.fillRect(cx, cy - Math.sign(da) * k * wt, wt, wt); }
  }
}
// one texel to each side: a crisp 1-pixel rim around a sprite (drawn in a tint under or over it)
const OUTLINE = [[ATLAS_PX, 0], [-ATLAS_PX, 0], [0, ATLAS_PX], [0, -ATLAS_PX]];
function drawPlayerMarker() {
  const p = P, [anim2, fi] = playerFrame();
  // enemies standing in front of the hero (drawn over it): bring the hero forward with a gold outline
  let cover = 0;
  for (const e of enemies) if (!e.dead && e.y > p.y - 4 && e.y < p.y + 130 && Math.abs(e.x - p.x) < 60 + e.r) cover++;
  // effects piled on the hero (bolts, blasts, pools) hide it as much as enemies do
  let busy = 0;
  for (const f of fxs) if (!f.att && Math.abs(f.x - p.x) < 110 && f.y > p.y - 170 && f.y < p.y + 60) busy++;
  const k = anim('pl:cover', p.state !== 'special' && (cover || busy >= 3 || fxLow < 0.9 || p.state === 'dash' || p.state === 'sande') ? 1 : 0, 10);   // not during the ultimate (audit item 14)
  {
    if (k > 0.02 && atlasGold) for (const [ox, oy] of OUTLINE) charA(atlasGold, anim2, fi, p.x + ox, p.y + oy, p.face, { alpha: 0.8 * k });
    charA(atlasImg, anim2, fi, p.x, p.y, p.face, { alpha: 0.4 + 0.6 * k });
    // the hurt flash again on top of this copy (the 0.4 copy otherwise greyed it)
    if (p.state === 'hurt' && p.hurtT > 0.26 - 0.035) charA(atlasWhite, anim2, fi, p.x, p.y, p.face);
  }
  if (state !== 'play' && state !== 'paused') return;   // it shone through the veil of the card, chest and area windows
  // the marker above the head is a pixel arrow drawn in screen pixels (it bobs 2px, in steps)
  const [mx2, my2] = toScreen(p.x, p.y - 132);
  ctx.save(); ctx.setTransform(SC, 0, 0, SC, 0, 0);
  pixArrow(mx2 + renderShake[0], my2 + renderShake[1] + (blink(3) ? 0 : 2), 2, PAL.candle);
  ctx.restore();
}
function drawTitle() {
  const t = titleUI.t, c = curChar(), bg = titleBg();
  // the menu side is darkened flat, with a dithered edge, the graveyard stays visible on the right
  // (the title's own picture is painted lighter than the graveyard: only the menu side, darker, and a strip under the key hints)
  if (!bg) { ctx.fillStyle = 'rgba(6,6,8,0.4)'; ctx.fillRect(0, 0, W, H); }
  const dk = `rgba(6,6,8,${bg ? 0.84 : 0.62})`;
  // (three bands that thin out: one straight edge cut a pillar and a candle down the middle)
  ctx.fillStyle = dk; ctx.fillRect(0, 0, 488, H);
  [0.84, 0.56, 0.28].forEach((a, i) => dither(488 + i * 52, 0, 52, H, `rgba(6,6,8,${a})`));
  if (bg && !PTR.on && !TOUCH.on) { ctx.fillStyle = dk; ctx.fillRect(488, H - 48, W - 488, 48); dither(488, H - 56, W - 488, 8, dk); }
  // hero showcase
  if (ready) {
    // 2.5x of a world sprite = 4 screen pixels per texel: twice the world and UI grid (2px), so it still matches
    const hx = bg ? Math.round(W * 0.7) : TITLE_HX, hy = Math.round(H * 0.86), s = 2.5;   // the picture keeps its floor clear at 70%
    pxEllipse(hx, hy, 110, 20, 'rgba(0,0,0,0.5)');
    ctx.save(); ctx.imageSmoothingEnabled = false;
    charA(atlasImg, 'idle', ((titleT * 8) | 0) % NF('idle'), hx, hy, -1, { s }, c);
    ctx.restore();
  }
  // logo: blackletter pixel face at twice its grid (each pixel of the face = 2px), one colour, dark outline and a hard shadow
  setFont(86, 400, FONT_DISP);
  ptext('Crimson', 84, 150, PAL.blood2, { out: PAL.ink, sh: PAL.blood0, k: 2 });
  ptext('Reaper', 132, 230, PAL.blood2, { out: PAL.ink, sh: PAL.blood0, k: 2 });
  box(96, 256, 360, 2, PAL.iron); box(96, 258, 360, 2, PAL.ink);
  if (!ready) { setFont(15, 400); ptext('불러오는 중…', 104, 380, PAL.bone0); return; }
  // menu
  const items = titleItems();
  const act = vMenu('title', items, 98, 300 - Math.min(items.length - 5, 1.5) * 20, 330, items.length > 7 ? 46 : items.length > 6 ? 48 : items.length > 5 ? 52 : 56, titleUI.sel, { size: 28, inline: 358, bare: items.length > 7 ? 32 : 0,
    onHover: i => { if (titleUI.sel !== i) { titleUI.sel = i; SFX.hover(); } } });
  if (act) titleUI.click = act;
  // footer: currency, records, start-wave picker
  divider(276, H - 104, 360);
  drawBloodIcon(104, H - 74, 1);
  setFont(24, 700); ptext(SAVE.blood.toLocaleString(), 122, H - 64, PAL.bone2, { sh: PAL.ink });
  const rec = SAVE.best.wave ? `최고 기록: 웨이브 ${SAVE.best.wave}, ${SAVE.best.score.toLocaleString()}점` : '기록 없음';
  setFont(12, 400); ptext(rec, 98, H - 38, PAL.bone);
  if (SAVE.curse) tag(`저주 ${SAVE.curse}단계`, 300, H - 74, PAL.blood2);
  if (OPEN_ALL || marchWaves().length > 1) {
    const x = OPEN_ALL ? 446 : 404;
    setFont(12, 400); ptext('시작 웨이브', 330, H - 38, PAL.bone);
    if (OPEN_ALL) { uiButton('swPrev10', 404, H - 60, 38, 34, '-10', true); uiButton('swNext10', 562, H - 60, 38, 34, '+10', true); }
    uiButton('swPrev', x, H - 60, 34, 34, '<', true); uiButton('swNext', x + 78, H - 60, 34, 34, '>', true);
    setFont(15, 400); ptext(String(startWaveOf()), x + 56, H - 37, PAL.bone2, { align: 'center', sh: PAL.ink });
  }
  hintRow(titleHints(), W - 250, H - 30, 11);
  if (NEWER.id && PC) { setFont(12, 700); ptext('새 버전이 있습니다. 설치 파일을 다시 받아 주세요.', W - 24, 34, PAL.candle, { align: 'right', sh: PAL.ink }); }
}
// damage by source (Vampire Survivors / Halls of Torment results): the top rows with icon, name, total and share
const DMG_SRC = { atk: ['dmg', '기본 공격'], relic: ['meatHook', '유품과 버릇'], mob: ['skullp', '적의 오폭'], ult: ['rage', '필살기'], quake: ['kb', '내려찍기'], wpn: ['scythe', '무기 능력'], hero: ['rage', '캐릭터 능력'], dash: ['dash', '대시'], etc: ['more', '그 밖에'] };
function dmgRows(n) {
  // a fused pair (07d_fusions.js) is one row under its new name
  const d = {}; for (const [k, v] of Object.entries(run.dmg || {})) { const f = k.endsWith('_evo') && fusName(k.slice(0, -4)) && fusOf(k.slice(0, -4)), q = f ? f.a + '_evo' : k; d[q] = (d[q] || 0) + v; }
  const list = Object.entries(d).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]);
  const tot = list.reduce((s, e) => s + e[1], 0);
  if (list.length > n && n > 1) { const rest = list.splice(n - 1); list.push(['etc', rest.reduce((s, e) => s + e[1], 0), '그 밖에']); }   // the rows add up to the total
  return { tot, rows: list.slice(0, n).map(([k, v, nm]) => {
    const evo = k.endsWith('_evo'), id = evo ? k.slice(0, -4) : k, sk = SK_BY[id], src = DMG_SRC[k] || DMG_SRC.etc;
    return { id: sk ? id : src[0], glyph: sk ? sk.ic : '', name: nm || (sk ? (evo ? fusName(id) || sk.evoName : sk.name) : src[1]), v, pct: v / tot, evo };
  }) };
}
const pctTxt = p => p >= 0.01 ? Math.round(p * 100) + '%' : '1% 미만';
// small = the pause-screen copy: 4 rows, 12px, 16px icons
const dmgTableH = n => { const k = dmgRows(n).rows.length; return k ? 62 + k * 42 + 40 : 0; };
// more = [name, share] lines under the rows, inside the same window
function drawDmgTable(x, y, w, n, small, more = []) {
  const { rows, tot } = dmgRows(n);
  if (!rows.length && !more.length) return 0;
  const RH = small ? 34 : 42, top = !rows.length ? 12 : small ? 48 : 62, mh = more.length ? more.length * 22 + 8 : 0, h = top + rows.length * RH + (small ? 8 : 40) + mh;
  panel(x, y, w, h, rows.length ? { title: '피해', titleSize: small ? 12 : 15 } : {});
  if (more.length && rows.length) divider(x + w / 2, y + h - mh - 4, w - 40);
  setFont(12, 400);
  more.forEach(([t, v], i) => { const ly = y + h - mh + 16 + i * 22; ptext(t, x + 20, ly, PAL.bone, { sh: PAL.ink }); ptext(`+${Math.round(v * 100)}%`, x + w - 20, ly, PAL.bone2, { align: 'right', sh: PAL.ink }); });
  if (!rows.length) return h;
  const max = rows[0].v, nx = x + (small ? 52 : 70), R = x + w - 20;
  rows.forEach((r, i) => {
    const ry = y + top + i * RH, ws = small ? 28 : 36;
    well(x + 18, ry - 4, ws, ws);
    drawIcon(r.id, r.glyph, x + 18 + ws / 2 + 1, ry - 4 + ws / 2 + 1, small ? 24 : 28, r.evo ? GOLD : '#fff');
    setFont(small ? 12 : 15, 400); ptext(r.name, nx, ry + (small ? 10 : 14), r.evo ? PAL.candle : PAL.bone2, { sh: PAL.ink });
    ptext(r.v >= 1e8 ? manTxt(r.v) : Math.round(r.v).toLocaleString(), R, ry + (small ? 10 : 14), PAL.bone2, { align: 'right', sh: PAL.ink });
    // share bar, scaled to the top row so the order reads at a glance; the exact share is written beside it
    const bw = R - nx - (small ? 44 : 64), by = ry + (small ? 16 : 22);
    box(nx, by, px2(bw), 4, PAL.ink2);
    box(nx, by, Math.max(2, px2(bw * Math.min(1, r.v / max))), 4, r.evo ? PAL.candle : PAL.blood2);
    setFont(small ? 10 : 12, 400); ptext(pctTxt(r.pct), R, by + (small ? 6 : 8), PAL.bone0, { align: 'right' });
  });
  if (!small) {
    divider(x + w / 2, y + h - 36, w - 40);
    setFont(12, 400); ptext('합계', x + 20, y + h - 14, PAL.bone0); ptext(tot >= 1e8 ? manTxt(tot) : Math.round(tot).toLocaleString(), R, y + h - 14, PAL.bone, { align: 'right' });
  }
  return h;
}
// the run's end. On the left how it went: the word, the cause, the one who fell. On the right what it paid, on a pay slip, and
// the damage by source (until 2026-12-30 it was the same centred window as every other menu, with half the screen empty)
const OVX = 60, SLIP = { x: 452, y: 58, w: 420, h: 560 };
function drawOver() {
  const a = Math.ceil(clamp01(Math.max(0, overT - 1.2) / 0.5) * 4) / 4;
  if (a <= 0 || !tally) return;
  const tl = tally, quit = !!P.gaveUp, win = !!tl.win;
  ctx.fillStyle = `rgba(6,6,8,${0.86 * a})`; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalAlpha = a;
  // a win in candle gold (also when the player went on after it and died later), death in blood red, giving up in bone
  const head = win ? run.duty ? '퇴근' : '승리' : quit ? '포기' : ledFull() ? '과로사' : '사망';
  setFont(60, 700);
  const headW = ptext(head, OVX, 124, win ? PAL.flame : quit ? PAL.bone : PAL.blood2, { out: PAL.ink, sh: win ? PAL.candle0 : quit ? PAL.iron : PAL.blood0, k: 5 });
  // record stamp: only when the best wave or the best score of earlier runs was beaten (never on the very first run),
  // with the record that was beaten under it
  const b0 = run.best0, recW = b0 && b0.wave > 0 && wave > b0.wave, recS = b0 && b0.score > 0 && score > b0.score;
  if ((recW || recS) && !run.duty && !run.free && tl.t > tl.rowsEnd + 0.8) {
    stamp('신기록', OVX + headW + 84, 96, 24, PAL.candle, PAL.ink);
    const recL = [recW && `이전 최고 웨이브 ${b0.wave}`, recS && `이전 최고 점수 ${b0.score.toLocaleString()}`].filter(Boolean);
    setFont(12, 400); recL.forEach((t, i) => ptext(t, OVX + headW + 84, 134 + i * 16, PAL.candle, { align: 'center', sh: PAL.ink }));
  }
  drawCause(OVX, 172, SLIP.x - OVX - 28);   // 05f_words.js
  // the one it was about, on a patch of the floor
  const an = (P.pre || curChar().pre || '') + (win || quit ? 'idle' : 'death'), fi = win || quit ? (titleT * 6 | 0) % NF(an) : NF(an) - 1, fy = 430;
  if (ready) { pxEllipse(OVX + 170, fy, 150, 34, 'rgba(66,57,52,0.55)'); pxEllipse(OVX + 170, fy, 92, 18, 'rgba(0,0,0,0.5)'); ctx.imageSmoothingEnabled = false; drawA(atlasImg, an, fi, OVX + 170, fy, 1, { s: win || quit ? 1.875 : 2.5 }); }
  // the run in numbers, one under another
  const cells = [['웨이브', wave], ['레벨', P.lv], ['처치', kills.toLocaleString()], ['시간', fmtClock(run.win && !run.cont && !run.winKind && run.winT || runClock)], ...(tl.hlv ? [['숙련', tl.hlv]] : [])];   // the hero's level only when it went up
  cells.forEach(([k, v], i) => { const cx = OVX + (i % 3) * 122, cy = 486 + (i / 3 | 0) * 30; setFont(12, 400); const kw = ptext(k, cx, cy, PAL.bone0, { sh: PAL.ink }); setFont(15, 400); ptext(v, cx + kw + 8, cy + 1, k === '숙련' ? PAL.candle : PAL.bone2, { sh: PAL.ink }); });
  // the run's skills
  P.skOrder.filter(id => P.sk[id] && SK_BY[id]).forEach((id, i) => {
    const sk = P.sk[id], x = OVX + i % 7 * 50, y = 548 + (i / 7 | 0) * 50;
    box(x, y, 44, 44, sk.evo ? PAL.candle : PAL.ink); box(x + 2, y + 2, 40, 40, PAL.ink2);
    skIcon(id, x + 22, y + 20, 28, sk.evo ? GOLD : '#fff');
    for (let k = 0; k < 5; k++) box(x + 4 + k * 8, y + 36, 6, 4, k < sk.lv ? (sk.evo ? PAL.candle : PAL.blood2) : PAL.stone3);
  });
  // the pay slip: the lines come in one after another, then the total, then the stamp
  const { x: px, y: py, w: pw, h: ph } = SLIP, L = px + 36, R = px + pw - 32, side = !!dmgRows(1).rows.length;
  paper(px, py, pw, ph);
  setFont(24, 700); ptext('급여 명세서', px + pw / 2, py + 50, INKED.text, { align: 'center' });
  setFont(12, 400); ptext(curChar().name, L, py + 82, INKED.dim); ptext(run.duty ? '대타' : `웨이브 ${wave}까지`, R, py + 82, INKED.dim, { align: 'right' });
  box(L - 8, py + 92, R - L + 16, 4, INKED.text);
  const rows = [...tl.items.map(r => [r[0], r[1], '+' + r[2]]), ...tl.mults.map(mm => [mm[0], '', mm[1]])], RH = Math.min(38, 296 / rows.length | 0);
  for (let ly = py + 122 + RH - 28; ly < py + ph - 134; ly += RH) box(L - 8, ly, R - L + 16, 2, INKED.line);   // the form is printed, filled or not
  rows.forEach((r, i) => {
    const t = tl.t - i * 0.35, y = py + 122 + i * RH;
    if (t < 0) return;
    const k = clamp01(t / 0.25), it = i < tl.items.length, val = it ? '+' + Math.round(tl.items[i][2] * k).toLocaleString() : r[2];
    setFont(15, 400); const nw = ptext(r[0], L, y, INKED.text); ptext(val, R, y, it ? INKED.text : r[0] === '포기' ? INKED.red : PAL.blood0, { align: 'right' });
    setFont(12, 400); ptext(r[1], L + Math.max(110, nw + 14), y, INKED.dim);
  });
  const yT = py + ph - 122;
  box(L - 8, yT, R - L + 16, 2, INKED.text); box(L - 8, yT + 4, R - L + 16, 2, INKED.text);
  if (tl.t > tl.rowsEnd) {
    // counts up in whole steps and lands exactly on the total
    const k = clamp01((tl.t - tl.rowsEnd) / 0.8), val = k >= 1 ? tl.total : Math.floor(tl.total * k * (2 - k));
    setFont(15, 400); ptext('받을 혈정', L, yT + 44, INKED.text);
    setFont(36, 700); const vw = ptext(val.toLocaleString(), R, yT + 52, PAL.blood, { align: 'right' }); drawBloodIcon(R - vw - 18, yT + 38, 1);
    setFont(12, 400); ptext(`보유 혈정 ${(SAVE.blood - tl.total + val).toLocaleString()}`, R, yT + 84, INKED.dim, { align: 'right' });
    if (tl.t > tl.rowsEnd + 0.9) { if (!tl.st) { tl.st = 1; SFX.hit(true); } stamp(quit ? '조퇴' : '지급', L + 52, yT + 84, 24, PAL.blood); }
  }
  if (side) drawDmgTable(px + pw + 24, py, W - 40 - (px + pw + 24), 9);
  ctx.restore();
  if (tl.t >= tl.end) {
    const btns = overBtns(), n = btns.length, bw = n > 3 ? 188 : 212, by = 636;
    btns.forEach(([id, label], i) => {
      const x = W - 40 - (n - i) * bw - (n - 1 - i) * 14;
      if (mouseMoved && mx >= x && mx <= x + bw && my >= by && my <= by + 44) overUI.sel = i;
      uiButton(id, x, by, bw, 44, label, true, undefined, overUI.sel === i);
      if (id === 'shop' && tl.afford > 0) { setFont(12, 700); ptext(`구매 가능한 강화 ${tl.afford}개`, x + bw / 2, by + 62, PAL.candle, { align: 'center', sh: PAL.ink }); }
    });
    hintRow(overUI.sel < 0 ? [['A/D', '이동'], ['Esc', '타이틀']] : [['A/D', '이동'], ['Enter', '선택'], ['Esc', '타이틀']], OVX + 150, H - 22, 11);
  } else if (tl.t > 0) hintRow([['Enter', '건너뛰기']], OVX + 150, H - 22, 11);
}
// the title's big hero stands on the drifting graveyard: scenery fades out before it comes behind him (a pillar grew out of
// his head). 1 = drawn as usual, 0 = not at all
const TITLE_HX = Math.round(W * 0.74);
function propA(pr) {
  if (state !== 'title') return 1;
  if (titleBg()) return 0;
  const [sx, sy] = toScreen(pr.x, pr.y);
  return sy < H * 0.3 ? 1 : clamp01((Math.abs(sx - TITLE_HX) - 190) / 80);
}
// after the last boss: the same window as the pause menu, two choices (12_main.js winItems)
// victory (wave 20's last boss): the word in gold, the run in four cells, the two choices in a window and, beside it,
// the damage table, so the build can be looked over before deciding (Brotato's end screen offers the same two ways on)
// the run as a time card: who, from where to where, how long, how much was done. The stamp comes down half a second later
function drawTimeCard(x, y, w, word) {
  const h = 158, t = winUI.t, c = curChar(), an = (c.pre || '') + 'idle', L = x + 150;
  pframe(x, y, w, h, { edge: PAL.bone0, hi: PAL.bone2, fill: PAL.bone });
  box(x + 16, y + 10, 112, h - 20, PAL.stone2);
  ctx.save(); ctx.beginPath(); ctx.rect(x + 16, y + 10, 112, h - 20); ctx.clip(); ctx.imageSmoothingEnabled = false; pxEllipse(x + 72, y + h - 18, 40, 7, 'rgba(0,0,0,0.5)'); drawA(atlasImg, an, (titleT * 6 | 0) % NF(an), x + 72 + slotDx(an), y + h - 18, 1, { s: PORTRAIT_S }); ctx.restore();
  setFont(15, 700); ptext('근무표', L, y + 32, PAL.ink);
  [['이름', c.name], ['출근', `웨이브 ${(run.skipped || 0) + 1}`], ['퇴근', `웨이브 ${wave}, 레벨 ${P.lv}`], ['근무', fmtClock(run.winKind ? runClock : run.winT || runClock)], ['처리', `${kills.toLocaleString()}건`]].forEach(([k, v], i) => {
    const ry = y + 54 + i * 21; setFont(12, 400); ptext(k, L, ry, PAL.iron2); setFont(12, 700); ptext(v, L + 48, ry, PAL.ink); box(L, ry + 5, 190, 2, PAL.bone0);
  });
  if (t < 0.55) return;
  if (!winUI.st) { winUI.st = 1; SFX.hit(true); addShake(5); }
  const d = t < 0.61 ? 10 : 0, sw = 104 + d * 2, sh = 60 + d * 2, sx = px2(x + w - 128 - d), sy = px2(y + 48 - d);   // two steps: held over the paper, then down
  box(sx, sy, sw, sh, PAL.blood); box(sx + 4, sy + 4, sw - 8, sh - 8, PAL.bone); box(sx + 6, sy + 6, sw - 12, sh - 12, PAL.blood); box(sx + 8, sy + 8, sw - 16, sh - 16, PAL.bone);
  setFont(36, 700); ptext(word, sx + sw / 2, sy + sh / 2 + 13, PAL.blood, { align: 'center' });
}
function drawWin() {
  ctx.fillStyle = 'rgba(6,6,8,0.7)'; ctx.fillRect(0, 0, W, H);
  const end = run.winKind === 'out', q = run.winKind === 'quarter';
  setFont(36, 700); ptext(end ? '인수인계 끝' : q ? `${wave / 25}분기 마감` : '승리', W / 2, 118, PAL.flame, { align: 'center', out: PAL.ink, sh: PAL.candle0, k: 3 });
  const note = end ? `자리는 후임이 맡았습니다. 퇴직금 혈정 +${quitPay(wave).toLocaleString()}` : q ? `상여 혼석 +${quarterPay(wave).toLocaleString()}` : '';
  if (note) { setFont(15, 400); ptext(note, W / 2, 152, PAL.candle, { align: 'center', sh: PAL.ink }); }
  const side = !!dmgRows(1).rows.length, pw = 500, TW = 360, GAP = 20, ph = 182;
  const px = px2(W / 2 - (side ? pw + GAP + TW : pw) / 2), py = 180;
  panel(px, py, pw, ph);
  const act = vMenu('win', winItems(), px + 60, py + 34, pw - 90, 70, winUI.sel, { size: 22,
    onHover: i => { if (winUI.sel !== i) { winUI.sel = i; SFX.hover(); } } });
  if (act) winUI.click = act;
  if (side) drawDmgTable(px + pw + GAP, py, TW, 6);
  drawTimeCard(px, py + ph + 14, pw, end ? '퇴직' : q ? '마감' : '퇴근');
  hintRow([['W/S', '이동'], ['Enter', '선택']], W / 2, H - 30, 11);
}
function drawPaused() {
  const cf = pauseUI.confirm;
  // the window sits on the left and the damage table on the right, with a lighter dim, so the hero and the enemies around
  // it in the middle of the screen stay visible while paused (final player test, item 6)
  ctx.fillStyle = 'rgba(6,6,8,0.42)'; ctx.fillRect(0, 0, W, H);
  const pw = 420, ph = cf ? 280 : 330 + (pauseItems().length - 3) * 58, px = 40, py = 176;
  panel(px, py, pw, ph); setFont(24, 700); ptext(cf ? '포기하고 정산' : '일시정지', px + 48, py + 50, PAL.bone2, { sh: PAL.ink });
  const items = pauseItems();
  const act = vMenu(cf ? 'pauseq' : 'pause', items, px + 70, py + 78, pw - 110, 58, pauseUI.sel, { size: 22,
    onHover: i => { if (pauseUI.sel !== i) { pauseUI.sel = i; SFX.hover(); } } });
  if (act) pauseUI.click = act;
  // what has been doing the damage so far, small, beside the window
  // under the combo counter; its last lines are the two numbers that grow without being seen anywhere else
  const dy = combo >= 3 && comboT > 0 ? 236 : py, dh = drawDmgTable(W - 40 - 300, dy, 300, 4, true, [traitHurts(WPN.def) && ['무기 능력 피해', traitUp() - 1], ['공격 범위', P.st.area]].filter(Boolean));
  drawKeepList(W - 40 - 300, dy + dh + (dh ? 14 : 0), 300);
  if (!cf) drawDueLine(px, py + ph + 14, pw);   // 10l_ledger.js
  // run summary
  divider(px + pw / 2, py + ph - 62, pw - 60);
  const sumCells = [`웨이브 ${wave}`, `레벨 ${P.lv}`, `처치 ${kills}`, `시간 ${fmtClock(runClock)}`];
  setFont(12, 400); sumCells.forEach((t, i) => ptext(t, px + pw / 2 + (i - (sumCells.length - 1) / 2) * 92, py + ph - 32, PAL.bone, { align: 'center' }));
  hintRow(cf ? [['W/S', '이동'], ['Enter', '선택'], ['Esc', '뒤로']] : [['P/Esc', '계속'], ['W/S', '이동'], ['Enter', '선택']], W / 2, H - 30, 11);
  if (!cf) drawSlotTip();
}
