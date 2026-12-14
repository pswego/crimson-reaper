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
  ctx.drawImage(decal, 0, 0, ARENA.w, ARENA.h);
  const eg = 120;
  const edge = (x0, y0, x1, y1, rx, ry, rw, rh) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(5,3,8,1)'); g.addColorStop(1, 'rgba(5,3,8,0)');
    ctx.fillStyle = g; ctx.fillRect(rx, ry, rw, rh);
  };
  edge(0, 0, 0, eg, 0, 0, ARENA.w, eg); edge(0, ARENA.h, 0, ARENA.h - eg, 0, ARENA.h - eg, ARENA.w, eg);
  edge(0, 0, eg, 0, 0, 0, eg, ARENA.h); edge(ARENA.w, 0, ARENA.w - eg, 0, ARENA.w - eg, 0, eg, ARENA.h);

  // telegraphs
  for (const e of enemies) {
    if (e.dead || e.atk <= 0) continue;
    const t = 1 - e.atk / e.atkDur;
    if (e.type === 'brute') {
      const cx = e.x + e.face * 40;
      ctx.strokeStyle = `rgba(255,90,40,${0.3 + t * 0.6})`; ctx.lineWidth = 3;
      ctx.fillStyle = `rgba(255,40,30,${0.08 + t * 0.18})`;
      ctx.beginPath(); ctx.ellipse(cx, e.y, 135, 90, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, e.y, 135 * t, 90 * t, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (e.type === 'knight' && e.wkind === 'swing') {
      ctx.fillStyle = `rgba(255,30,50,${0.1 + t * 0.25})`; ctx.strokeStyle = `rgba(255,60,80,${0.4 + t * 0.5})`; ctx.lineWidth = 3;
      const x0 = e.face > 0 ? e.x - 30 : e.x - 215;
      ctx.fillRect(x0, e.y - 80, 245, 160); ctx.strokeRect(x0, e.y - 80, 245, 160);
      ctx.fillStyle = `rgba(255,60,80,${0.25})`;
      ctx.fillRect(e.face > 0 ? x0 : x0 + 245 * (1 - t), e.y - 80, 245 * t, 160);
    } else if (e.type === 'knight' && e.wkind === 'dash') {
      const a = Math.atan2(P.y - e.y, P.x - e.x);
      ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(a);
      ctx.fillStyle = `rgba(255,30,50,${0.12 + t * 0.25})`; ctx.fillRect(0, -40, 380, 80);
      ctx.restore();
    }
  }
  drawSkillGround();
  // shadows
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  const shadow = (x, y, r) => { ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.35, 0, 0, Math.PI * 2); ctx.fill(); };
  for (const e of enemies) if (inView(e.x, e.y) && !(e.dead && e.deathT > e.deathDur)) shadow(e.x, e.y, e.r * (e.fly ? 0.8 : 1.1));
  if (P.state !== 'dead') shadow(P.x, P.y, 26);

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
    else if (it.k === 6) drawGem(o);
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
  ctx.globalCompositeOperation = 'lighter';
  for (const c of propList) if (c.ph != null && inView(c.x, c.y)) {
    const fl = 0.75 + Math.sin(time * 9 + c.ph) * 0.1 + Math.random() * 0.08;
    const gy = c.y - 95;
    const gg = ctx.createRadialGradient(c.x, gy, 0, c.x, gy, 120 * fl);
    gg.addColorStop(0, 'rgba(255,150,70,0.38)'); gg.addColorStop(1, 'rgba(255,60,20,0)');
    ctx.fillStyle = gg; ctx.fillRect(c.x - 130, gy - 130, 260, 260);
  }
  ctx.globalCompositeOperation = 'source-over';

  // damage numbers
  for (const n of nums) {
    const t = 1 - n.life / n.max;
    const pop = t < 0.12 ? 1 + (0.12 - t) * 7 : 1;
    const a = Math.min(1, n.life / n.max * 3);
    // damage-number option: all / crits only / off (heals, hits taken and event words always show)
    const nm = SAVE.opt.nums;
    if (nm && !n.ev && (n.word || n.v != null && !n.heal && !n.hurt && (nm === 2 || !n.crit))) continue;
    if (n.word) { if (n.ev && state === 'levelup') continue; drawWord(n.word, n.x, n.y, (n.wh || 18) * pop, 'center', a); continue; }
    if (n.txt) {
      if (state === 'levelup') continue;
      ctx.globalAlpha = a;
      ctx.font = `900 ${(n.size || 34) * pop | 0}px Impact, "Arial Black", sans-serif`; ctx.textAlign = 'center';
      ctx.lineWidth = 6; ctx.strokeStyle = '#120006'; ctx.lineJoin = 'round'; ctx.strokeText(n.txt, n.x, n.y);
      ctx.fillStyle = n.col || '#ffcc33'; ctx.fillText(n.txt, n.x, n.y);
      ctx.globalAlpha = 1; continue;
    }
    const style = n.heal ? 'dg_heal' : n.hurt || n.crit === 3 ? 'dg_hurt' : n.crit === 2 ? 'dc_hot' : n.crit ? 'dg_crit' : 'dg_norm';
    const hh = (n.crit === 3 ? 68 : n.crit === 2 ? 56 : n.crit ? 40 : n.hurt ? 32 : 28) * pop;
    const rot = n.crit ? Math.sin(t * 40) * 0.12 * (1 - t) - 0.06 : 0;
    const str = n.crit ? n.v + '!' : String(n.v);
    if (drawNum(style, str, n.x, n.y, hh, 'center', a, rot)) continue;
    const size = (n.crit ? 34 : 24) * pop;
    ctx.globalAlpha = a;
    ctx.font = `900 ${size | 0}px Impact, "Arial Black", sans-serif`;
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
  if (P.hp > 0 && P.hp < 30 && state === 'play') {
    const a = (Math.sin(time * 6) * 0.5 + 0.5) * 0.25;
    const gr = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.85);
    gr.addColorStop(0, 'rgba(150,0,20,0)'); gr.addColorStop(1, `rgba(150,0,20,${a})`);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  }
  if (flashT > 0) { ctx.fillStyle = `rgba(255,240,245,${Math.min(0.7, flashT * 4)})`; ctx.fillRect(0, 0, W, H); }
  if (goldT > 0) { ctx.fillStyle = `rgba(255,190,50,${Math.min(0.55, goldT * 0.6)})`; ctx.fillRect(0, 0, W, H); }
  drawScreens();
  drawTransition();
}
function drawScreens() {
  if (state === 'title') drawTitle();
  else if (state === 'shop') drawShop();
  else if (state === 'chars') drawChars();
  else if (state === 'options') { if (optUI.from === 'paused') { drawHUD(); } drawOptions(); }
  else { drawHUD(); drawDebug(); if (state === 'over') drawOver(); if (state === 'paused') drawPaused(); if (state === 'levelup') drawLevelUp(); if (state === 'chest') drawChestUI(); }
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
    g.addColorStop(0, `rgba(255,190,60,${pul * 0.6})`); g.addColorStop(1, 'rgba(255,60,40,0)');
    ctx.fillStyle = g; ctx.fillRect(e.x - e.r * 2.4, e.y - e.r * 2.4, e.r * 4.8, e.r * 4.8);
    ctx.globalCompositeOperation = 'source-over';
  }
  drawA(atlasImg, an, fi, x, y, e.face, o);
  if (e.flash > 0 || (e.dead && e.deathT < 0.07)) drawA(atlasWhite, an, fi, x, y, e.face, { sx, sy, alpha: 0.85 * alpha });
  else if (e.atk > 0 && (time * 14 | 0) % 2 === 0) {
    ctx.globalCompositeOperation = 'lighter';
    drawA(atlasRed, an, fi, x, y, e.face, { sx, sy, alpha: 0.45 });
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
      gg.addColorStop(0, `rgba(${q.c},${k})`); gg.addColorStop(1, `rgba(${q.c},0)`);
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
function drawHUD() {
  const p = P;
  // XP: thin full-width bar along the top edge with a level badge
  const need = needXp(p.lv), xk = anim('hud:xp', p.xp / need, 10);
  ctx.fillStyle = 'rgba(8,3,8,0.85)'; ctx.fillRect(0, 0, W, 8);
  const xg = ctx.createLinearGradient(0, 0, W, 0); xg.addColorStop(0, '#b8742a'); xg.addColorStop(1, '#ffe08a');
  ctx.fillStyle = xg; ctx.fillRect(0, 0, W * clamp01(xk), 6);
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(0, 0, W * clamp01(xk), 1);
  // status frame (top-left)
  panel(14, 18, 352, 92, { r: 8, top: 'rgba(24,9,16,0.82)', bottom: 'rgba(10,4,8,0.82)' });
  // level badge
  ctx.save(); ctx.translate(52, 63);
  ctx.fillStyle = '#1a0a10'; ctx.beginPath(); for (let i = 0; i < 6; i++) { const ang = Math.PI / 6 + i * Math.PI / 3; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(ang) * 28, Math.sin(ang) * 28); } ctx.closePath(); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5; ctx.stroke();
  setFont(9, 800); ctx.textAlign = 'center'; ctx.fillStyle = '#c8a670'; ctx.fillText('LV', 0, -8);
  setFont(20, 900, FONT_DISP); ctx.fillStyle = '#fff1d6'; ctx.fillText(String(p.lv), 0, 13);
  ctx.restore();
  // HP
  const hpk = clamp01(p.hp / p.maxHp), lag = clamp01(p.hpLag / p.maxHp);
  const bx = 92, bw = 258;
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; rrect(bx, 32, bw, 20, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,230,235,0.75)'; rrect(bx, 32, bw * lag, 20, 4); ctx.fill();
  const hg = ctx.createLinearGradient(0, 32, 0, 52);
  const low = hpk < 0.3, pulse = low ? 0.5 + Math.sin(time * 9) * 0.5 : 0;
  hg.addColorStop(0, low ? `rgb(255,${90 + pulse * 60 | 0},${110 + pulse * 40 | 0})` : '#ff5a72'); hg.addColorStop(1, '#8e0c26');
  ctx.fillStyle = hg; rrect(bx, 32, Math.max(0.01, bw * hpk), 20, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(bx + 2, 34, Math.max(0, bw * hpk - 4), 3);
  ctx.strokeStyle = 'rgba(232,194,122,0.45)'; ctx.lineWidth = 1; rrect(bx + 0.5, 32.5, bw - 1, 19, 4); ctx.stroke();
  setFont(12, 800); ctx.textAlign = 'right'; ctx.fillStyle = '#fff';
  ctx.shadowColor = '#000'; ctx.shadowBlur = 3; ctx.fillText(`${Math.ceil(p.hp)} / ${p.maxHp}`, bx + bw - 8, 47); ctx.shadowBlur = 0;
  // ultimate gauge (locked with a countdown after each use)
  const full = p.gauge >= 100, cd = p.spcCd > 0;
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; rrect(bx, 60, bw - 54, 10, 3); ctx.fill();
  const gk = anim('hud:sp', p.gauge / 100, 10);
  const sg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  if (full) { sg.addColorStop(0, '#ff3a6a'); sg.addColorStop(0.5, `hsl(${(time * 220) % 360},90%,72%)`); sg.addColorStop(1, '#ff3a6a'); }
  else { sg.addColorStop(0, '#6a1aa8'); sg.addColorStop(1, '#c86bff'); }
  ctx.fillStyle = sg; rrect(bx, 60, Math.max(0.01, (bw - 54) * clamp01(gk)), 10, 3); ctx.fill();
  setFont(10, 800); ctx.textAlign = 'left';
  ctx.fillStyle = full ? '#fff' : cd ? '#8a7690' : '#d6a8ff';
  ctx.fillText(cd ? `필살 ${Math.ceil(p.spcCd)}s` : full ? '필살 준비' : '필살', bx + bw - 48, 69);
  if (full) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,80,140,${0.25 + Math.sin(time * 8) * 0.15})`; rrect(bx - 2, 58, bw - 50, 14, 4); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
  // dash charges (cooldown sweep)
  const charges = twoDash(p) ? [p.dashCd, p.dashCd2] : [p.dashCd];
  charges.forEach((c, i) => {
    const cx = bx + 12 + i * 30, cy = 92, k = c > 0 ? 1 - c / Math.max(0.01, p.dashMax) : 1;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.beginPath(); ctx.arc(cx, cy, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = k >= 1 ? '#7ad7ff' : 'rgba(122,215,255,0.5)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke();
    setFont(9, 900); ctx.textAlign = 'center'; ctx.fillStyle = k >= 1 ? '#dff6ff' : '#5d7d8a'; ctx.fillText('➶', cx, cy + 3.5);
  });
  setFont(10, 700); ctx.textAlign = 'left'; ctx.fillStyle = '#8fa6b0'; ctx.fillText('대시', bx + 12 + charges.length * 30 - 4, 96);
  // wave plate (top centre)
  const alive = enemies.reduce((n, e) => n + (e.dead ? 0 : 1), 0);
  panel(W / 2 - 110, 16, 220, 82, { r: 8, top: 'rgba(24,9,16,0.78)', bottom: 'rgba(10,4,8,0.78)' });
  setFont(11, 700, FONT_DISP); ctx.textAlign = 'center'; ctx.fillStyle = '#c8a670'; ctx.fillText('W A V E', W / 2, 36);
  if (!drawNum('dg_ui', wave, W / 2, 62, 24, 'center')) { setFont(24, 900, FONT_DISP); ctx.fillStyle = '#fff'; ctx.fillText(String(wave), W / 2, 62); }
  setFont(11, 600); ctx.fillStyle = MUTED;
  ctx.fillText(waveState === 'clear' ? '다음 웨이브 준비…' : `남은 적 ${toSpawn + alive}`, W / 2, 86);
  // kills / score (top right)
  panel(W - 214, 16, 200, 62, { r: 8, top: 'rgba(24,9,16,0.78)', bottom: 'rgba(10,4,8,0.78)' });
  setFont(10, 700, FONT_DISP); ctx.textAlign = 'left'; ctx.fillStyle = '#c8a670';
  ctx.fillText('KILLS', W - 198, 40); ctx.fillText('SCORE', W - 198, 64);
  if (!drawNum('dg_ui', kills, W - 30, 44, 20, 'right')) { setFont(18, 900, FONT_DISP); ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.fillText(String(kills), W - 30, 44); }
  setFont(15, 800, FONT_DISP); ctx.textAlign = 'right'; ctx.fillStyle = '#ffd98a'; ctx.fillText(score.toLocaleString(), W - 30, 66);
  if (boss && !boss.dead) {
    const bw = 560, bx = W / 2 - bw / 2, by = H - 58;
    text('망령 기사', W / 2, by - 12, 20, '#ff9aae', 'center', 900, 5);
    boss.lag = boss.lag == null ? boss.hp : boss.lag > boss.hp ? Math.max(boss.hp, boss.lag - boss.maxHp * 0.25 * (1 / 60)) : boss.hp;
    bar(bx, by, bw, 14, boss.hp / boss.maxHp, boss.lag / boss.maxHp, '#ff2a4a', '#6a0818');
  }
  if (combo >= 3 && comboT > 0) {
    const pop = 1 + comboPop * 0.35;
    const a = Math.min(1, comboT / 0.5);
    ctx.save(); ctx.globalAlpha = a;
    ctx.translate(W - 60, 190); ctx.scale(pop, pop); ctx.rotate(-0.06);
    const col = combo >= 100 ? '#ff2a55' : combo >= 50 ? '#ff7a3a' : combo >= 20 ? '#ffd23a' : '#ffffff';
    const cs = ATLAS.dc_norm ? (combo >= 50 && ATLAS.dc_hot ? 'dc_hot' : 'dc_norm') : null;
    if (cs) drawNum(cs, combo, 0, 4, 76, 'right');
    else {
      ctx.font = '900 64px Impact, "Arial Black", sans-serif'; ctx.textAlign = 'right';
      ctx.lineWidth = 8; ctx.strokeStyle = '#140008'; ctx.strokeText(combo, 0, 0);
      ctx.fillStyle = col; ctx.fillText(combo, 0, 0);
    }
    if (!drawWord('w_hits', 0, 34, 24, 'right')) {
      ctx.font = '900 22px Impact, "Arial Black", sans-serif'; ctx.textAlign = 'right';
      ctx.lineWidth = 5; ctx.strokeStyle = '#140008'; ctx.strokeText('HITS', 0, 28); ctx.fillStyle = '#ffffff'; ctx.fillText('HITS', 0, 28);
    }
    const rk = combo >= 150 ? ['w_massacre', '학살자'] : combo >= 100 ? ['w_frenzy', '광란!!'] : combo >= 50 ? ['w_brutal', '잔혹!'] : combo >= 20 ? ['w_nice', '좋아!'] : null;
    if (rk && !drawWord(rk[0], 0, 70, 28, 'right')) { ctx.font = '900 26px "Malgun Gothic", sans-serif'; ctx.textAlign = 'right'; ctx.lineWidth = 6; ctx.strokeStyle = '#140008'; ctx.strokeText(rk[1], 0, 62); ctx.fillStyle = col; ctx.fillText(rk[1], 0, 62); }
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(W - 200, 270, 140 * (comboT / comboMax()), 3);
  }
  if (banner) {
    const t = banner.t, d = banner.dur;
    const inT = Math.min(1, t / 0.25), outT = Math.max(0, (t - (d - 0.4)) / 0.4);
    const a = inT * (1 - outT);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = banner.boss ? 'rgba(40,0,8,0.7)' : 'rgba(0,0,0,0.55)'; ctx.fillRect(0, H / 2 - 70, W, 120);
    ctx.fillStyle = '#b3123a'; ctx.fillRect(0, H / 2 - 70, W, 2); ctx.fillRect(0, H / 2 + 48, W, 2);
    const sc = 1 + (1 - inT) * 0.6;
    ctx.translate(W / 2 + (1 - inT) * -60, H / 2); ctx.scale(sc, sc);
    if (!drawParts(banner.parts, 0, 22, 78)) {
      ctx.font = '900 64px Impact, "Arial Black", sans-serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 8; ctx.strokeStyle = '#120006'; ctx.strokeText(banner.text, 0, 0);
      ctx.fillStyle = banner.boss ? '#ff4d6d' : '#ffffff'; ctx.fillText(banner.text, 0, 0);
    }
    ctx.restore();
    ctx.globalAlpha = a; text(banner.sub, W / 2, H / 2 + 34, 20, '#ff8fa6', 'center', 700, 4); ctx.globalAlpha = 1;
  }
  // skill slots
  for (let i = 0; i < 6; i++) {
    const x = 20 + i * 54, y = H - 74, id = p.skOrder[i], sk = id && p.sk[id];
    const ev = sk && canEvolve(SK_BY[id]);
    ctx.fillStyle = 'rgba(10,4,10,0.82)'; rrect(x, y, 46, 50, 6); ctx.fill();
    ctx.lineWidth = sk && sk.evo ? 2 : 1;
    ctx.strokeStyle = sk ? (sk.evo ? GOLD : ev ? `rgba(232,194,122,${0.5 + Math.sin(time * 8) * 0.4})` : 'rgba(255,85,119,0.6)') : 'rgba(255,255,255,0.1)';
    rrect(x + 0.5, y + 0.5, 45, 49, 6); ctx.stroke();
    if (!sk) continue;
    drawIcon(id, SK_BY[id].ic, x + 23, y + 21, 34, sk.evo ? GOLD : '#fff');
    for (let k = 0; k < 5; k++) { ctx.fillStyle = k < sk.lv ? (sk.evo ? GOLD : '#ff5577') : 'rgba(255,255,255,0.14)'; rrect(x + 6 + k * 7, y + 41, 5, 4, 1); ctx.fill(); }
  }
  if (time < 14 && state === 'play') {
    ctx.globalAlpha = Math.min(1, (14 - time) / 2, time / 0.8);
    hintRow([['WASD', '이동'], ['J', '공격 (3연타)'], ['K', '대시'], ['L', '필살기'], ['P', '일시정지']], W / 2, H - 26, 11);
    ctx.globalAlpha = 1;
  }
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
  // blood moon
  ctx.globalCompositeOperation = 'lighter';
  const mxp = W * 0.78, myp = 150 + Math.sin(titleT * 0.3) * 4;
  const mg = ctx.createRadialGradient(mxp, myp, 10, mxp, myp, 260);
  mg.addColorStop(0, 'rgba(255,90,110,0.32)'); mg.addColorStop(0.25, 'rgba(200,30,60,0.14)'); mg.addColorStop(1, 'rgba(120,0,30,0)');
  ctx.fillStyle = mg; ctx.fillRect(mxp - 260, myp - 260, 520, 520);
  ctx.globalCompositeOperation = 'source-over';
  const mf = ctx.createRadialGradient(mxp - 14, myp - 16, 4, mxp, myp, 58);
  mf.addColorStop(0, 'rgba(255,200,205,0.16)'); mf.addColorStop(0.8, 'rgba(200,60,80,0.10)'); mf.addColorStop(1, 'rgba(160,20,50,0.02)');
  ctx.fillStyle = mf; ctx.beginPath(); ctx.arc(mxp, myp, 58, 0, Math.PI * 2); ctx.fill();
  // hero showcase
  if (ready) {
    const hx = W * 0.74, hy = H * 0.86 + (1 - ap) * 30, s = 2.7;
    const hg = ctx.createRadialGradient(hx, hy - 150, 20, hx, hy - 120, 300);
    hg.addColorStop(0, 'rgba(220,30,70,0.28)'); hg.addColorStop(1, 'rgba(220,30,70,0)');
    ctx.fillStyle = hg; ctx.fillRect(hx - 320, hy - 440, 640, 520);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.ellipse(hx, hy, 120, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.globalAlpha = ap; ctx.imageSmoothingEnabled = false;
    charA(atlasImg, 'idle', ((titleT * 8) | 0) % NF('idle'), hx, hy, -1, { s: s * (c.id === 'reaper' ? 1 : 0.95) }, c);
    ctx.imageSmoothingEnabled = true; ctx.restore();
  }
  // logo
  ctx.save(); ctx.globalAlpha = ap; ctx.translate(86, 150 - (1 - ap) * 24);
  ctx.textAlign = 'left';
  const lg = ctx.createLinearGradient(0, -80, 0, 100);
  lg.addColorStop(0, '#fff6f7'); lg.addColorStop(0.42, '#ffb4c2'); lg.addColorStop(0.5, '#e0405e'); lg.addColorStop(1, '#7a0a24');
  setFont(88, 900, FONT_DISP);
  ctx.shadowColor = 'rgba(200,10,40,0.55)'; ctx.shadowBlur = 30;
  ctx.fillStyle = lg; ctx.fillText('CRIMSON', 0, 0); ctx.fillText('REAPER', 26, 82);
  ctx.shadowBlur = 0;
  ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,220,226,0.35)'; ctx.strokeText('CRIMSON', 0, 0); ctx.strokeText('REAPER', 26, 82);
  const ul = ctx.createLinearGradient(0, 0, 470, 0); ul.addColorStop(0, 'rgba(232,194,122,0.9)'); ul.addColorStop(1, 'rgba(232,194,122,0)');
  ctx.fillStyle = ul; ctx.fillRect(2, 108, 470, 1.2);
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.moveTo(2, 104); ctx.lineTo(6, 108.6); ctx.lineTo(2, 113); ctx.lineTo(-2, 108.6); ctx.fill();
  setFont(17, 700, FONT_HEAD); ctx.fillStyle = '#d9b9a0'; ctx.letterSpacing = '8px';
  ctx.fillText('진홍의 사신', 18, 138); ctx.letterSpacing = '0px';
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
  setFont(22, 800, FONT_DISP); ctx.textAlign = 'left'; ctx.fillStyle = '#ffe2a8'; ctx.fillText(SAVE.blood.toLocaleString(), 116, H - 66);
  setFont(13, 500); ctx.fillStyle = MUTED;
  const rec = SAVE.best.wave ? `최고 기록  웨이브 ${SAVE.best.wave}  ·  ${SAVE.best.score.toLocaleString()}점` : '아직 기록 없음';
  ctx.fillText(rec, 96, H - 40);
  if (SAVE.curse) pill(`저주 ${SAVE.curse}단계`, 300, H - 72, '#7a1028', 11, 'left');
  const mw = marchWaves();
  if (mw.length > 1) {
    const sw = Math.min(SAVE.startWave, mw.at(-1));
    setFont(13, 600); ctx.fillStyle = '#d8c0c8'; ctx.fillText('시작 웨이브', 330, H - 40);
    uiButton('swPrev', 410, H - 56, 26, 26, '‹', true, '#e8c27a');
    setFont(16, 800, FONT_DISP); ctx.textAlign = 'center'; ctx.fillStyle = '#ffe2a8'; ctx.fillText(String(sw), 458, H - 37);
    uiButton('swNext', 474, H - 56, 26, 26, '›', true, '#e8c27a');
  }
  ctx.restore();
  ctx.globalAlpha = fa;
  hintRow([['W/S', '선택'], ['Enter', '결정'], ['C', '캐릭터'], ['O', '설정']], W - 250, H - 30, 11);
  setFont(11, 500); ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(200,180,190,0.45)'; ctx.fillText('v0.7  ·  2026.12', W - 24, 30);
  ctx.globalAlpha = 1;
}
function drawOver() {
  const a = ease.out(Math.max(0, overT - 1.2) / 0.8);
  if (a <= 0 || !tally) return;
  const tl = tally;
  ctx.fillStyle = `rgba(8,0,4,${0.82 * a})`; ctx.fillRect(0, 0, W, H);
  const v = ctx.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, H);
  v.addColorStop(0, 'rgba(90,0,20,0)'); v.addColorStop(1, `rgba(90,0,20,${0.5 * a})`);
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalAlpha = a;
  // heading
  const hs = 0.9 + 0.1 * ease.back(Math.max(0, overT - 1.2) / 0.6);
  ctx.save(); ctx.translate(W / 2, 96); ctx.scale(hs, hs);
  setFont(64, 900, FONT_HEAD); ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(200,0,30,0.7)'; ctx.shadowBlur = 30;
  const hg = ctx.createLinearGradient(0, -56, 0, 6); hg.addColorStop(0, '#ff8a9e'); hg.addColorStop(1, '#a00c2c');
  ctx.fillStyle = hg; ctx.fillText('쓰러졌다', 0, 0); ctx.shadowBlur = 0;
  ctx.restore();
  const m = (time / 60) | 0, s = String((time % 60) | 0).padStart(2, '0');
  setFont(14, 500); ctx.textAlign = 'center'; ctx.fillStyle = '#c9a7b4';
  ctx.fillText(`${CHAR_BY[P.char].name}   ·   레벨 ${P.lv}   ·   처치 ${kills}   ·   ${m}:${s}`, W / 2, 128);
  if (tl.rec && tl.t > tl.rowsEnd + 0.8) {
    const k = ease.back((tl.t - tl.rowsEnd - 0.8) / 0.4);
    ctx.save(); ctx.translate(W / 2 + 230, 70); ctx.rotate(0.14); ctx.scale(k, k);
    if (!drawWord('w_record', 0, 0, 34)) text('NEW RECORD!', 0, 0, 30, GOLD, 'center', 900, 6, FONT_DISP);
    ctx.restore();
  }
  // tally panel
  const rows = [...tl.items.map(r => [r[0], r[1], '+' + r[2]]), ...tl.mults.map(mm => [mm[0], '', mm[1]])];
  const pw = 560, ph = 110 + rows.length * 40 + 96, px = W / 2 - pw / 2, py = 150;
  panel(px, py, pw, ph, { title: '정산', titleSize: 18 });
  const L = px + 44, R = px + pw - 44;
  rows.forEach((r, i) => {
    const t = tl.t - i * 0.35;
    if (t < 0) return;
    const k = ease.out(t / 0.25), y = py + 78 + i * 40;
    ctx.globalAlpha = a * k;
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.025)'; ctx.fillRect(px + 24, y - 26, pw - 48, 36); }
    setFont(16, 700); ctx.textAlign = 'left'; ctx.fillStyle = '#f1e1e6'; ctx.fillText(r[0], L + (1 - k) * -16, y);
    setFont(13, 500); ctx.fillStyle = MUTED; ctx.fillText(r[1], L + 140, y);
    const val = i < tl.items.length ? '+' + Math.round(tl.items[i][2] * k) : r[2];
    setFont(18, 800, FONT_DISP); ctx.textAlign = 'right'; ctx.fillStyle = i < tl.items.length ? '#ffffff' : GOLD; ctx.fillText(val, R, y);
  });
  ctx.globalAlpha = a;
  const yT = py + 78 + rows.length * 40 + 8;
  divider(W / 2, yT - 18, pw - 80, '255,85,119', 0.5);
  if (tl.t > tl.rowsEnd) {
    const k = clamp01((tl.t - tl.rowsEnd) / 0.8), val = Math.round(tl.total * k * (2 - k));
    const pop = k >= 1 ? 1 + Math.max(0, 0.15 - (tl.t - tl.rowsEnd - 0.8)) * 3 : 1;
    ctx.save(); ctx.translate(W / 2, yT + 28); ctx.scale(pop, pop);
    setFont(15, 700, FONT_HEAD); ctx.textAlign = 'center'; ctx.fillStyle = '#e8c27a'; ctx.fillText('획득한 혈정', 0, -2);
    setFont(40, 900, FONT_DISP); ctx.fillStyle = '#ff6f88'; ctx.shadowColor = 'rgba(255,40,80,0.6)'; ctx.shadowBlur = 20;
    const vs = '+' + val.toLocaleString(), vw = ctx.measureText(vs).width;
    ctx.fillText(vs, 12, 42); ctx.shadowBlur = 0;
    drawBloodIcon(-vw / 2 - 12, 28, 1.4);
    ctx.restore();
    setFont(13, 500); ctx.textAlign = 'center'; ctx.fillStyle = '#cdb3bb';
    ctx.fillText(`보유 혈정 ${(SAVE.blood - tl.total + val).toLocaleString()}`, W / 2, yT + 92);
  }
  ctx.restore();
  if (tl.t >= tl.end) {
    const by = Math.min(H - 64, py + ph + 18), ba = ease.out((tl.t - tl.end) / 0.3);
    ctx.globalAlpha = ba;
    uiButton('retry', W / 2 - 236, by, 226, 44, '다시 출격', true, '#ff5577');
    uiButton('shop', W / 2 + 10, by, 226, 44, '혈정 상점', true, '#e8c27a');
    if (tl.afford > 0) { const pul = 1 + Math.sin(time * 8) * 0.05; ctx.save(); ctx.translate(W / 2 + 220, by - 2); ctx.scale(pul, pul); pill(`구매 가능 ${tl.afford}`, 0, 0, '#c8213d', 12); ctx.restore(); }
    hintRow([['R', '다시 출격'], ['S', '상점']], W / 2, H - 22, 11);
    ctx.globalAlpha = 1;
  } else if (tl.t > 0) { ctx.globalAlpha = a * 0.7; hintRow([['아무 키', '건너뛰기']], W / 2, H - 22, 11); ctx.globalAlpha = 1; }
}
function drawPaused() {
  const a = ease.out(pauseUI.t / 0.25);
  ctx.fillStyle = `rgba(4,1,4,${0.62 * a})`; ctx.fillRect(0, 0, W, H);
  const pw = 420, ph = 330, px = W / 2 - pw / 2, py = H / 2 - ph / 2 + (1 - a) * 30;
  ctx.globalAlpha = a;
  panel(px, py, pw, ph, { title: '일시정지', alpha: 1 });
  const items = pauseItems();
  const act = vMenu('pause', items, px + 70, py + 70, pw - 110, 58, pauseUI.sel, { size: 22,
    onHover: i => { if (pauseUI.sel !== i) { pauseUI.sel = i; SFX.hover(); } } });
  if (act) pauseUI.click = act;
  // run summary
  const m = (time / 60) | 0, s = String((time % 60) | 0).padStart(2, '0');
  divider(W / 2, py + ph - 62, pw - 60);
  setFont(13, 600); ctx.textAlign = 'center'; ctx.fillStyle = MUTED;
  ctx.fillText(`웨이브 ${wave}   ·   레벨 ${P.lv}   ·   처치 ${kills}   ·   ${m}:${s}`, W / 2, py + ph - 34);
  ctx.globalAlpha = 1;
  hintRow([['Esc', '계속'], ['W/S', '선택'], ['Enter', '결정']], W / 2, H - 30, 11);
}
