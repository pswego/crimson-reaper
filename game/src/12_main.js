"use strict";
// ================================================================ main loop
let last = performance.now(), booted = false;
function frame(now) {
  let dt = Math.min(0.033, (now - last) / 1000); last = now;
  if (!booted) { booted = true; buildWorld(); makeGemSprites(); resetGame(); state = 'title'; }
  uiDt = dt; transT = Math.max(0, transT - dt);
  if (hit('Backquote')) DBG.on = !DBG.on;
  if (DBG.on && hit('KeyB')) { BOT.on = !BOT.on; for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) keys[k] = false; }
  if (DBG.on && hit('KeyN')) DBG.fast = DBG.fast === 1 ? 4 : 1;
  for (let i = 0; i < (BOT.on ? DBG.fast : 1); i++) {
    if (BOT.on) botInput(dt);
    tick(dt);
    if (i < DBG.fast - 1) for (const k2 in pressed) delete pressed[k2];
  }
  noteState();
  updateEmbers(dt);
  render();
  for (const k2 in pressed) delete pressed[k2];
  mouseMoved = false;
  requestAnimationFrame(frame);
}
// ---------------------------------------------------------------- title & pause menus
const titleUI = { sel: 0, t: 0 }, pauseUI = { sel: 0, t: 0 };
function titleItems() {
  const mw = marchWaves(), sw = Math.min(SAVE.startWave, mw.at(-1)), af = affordCount();
  const unlock = CHARS.some(c => c.ready && !SAVE.chars[c.id] && c.cond() && SAVE.blood >= c.price);
  return [
    { id: 'start', label: '출격', sub: `${curChar().name}${sw > 1 ? '  ·  웨이브 ' + sw + '부터' : ''}` },
    { id: 'chars', label: '캐릭터', sub: '혈정으로 새 사신을 해금한다', badge: unlock ? '해금 가능' : null },
    { id: 'shop', label: '혈정 상점', sub: '영구 강화', badge: af ? `구매 가능 ${af}` : null },
    { id: 'options', label: '설정', sub: '숫자 · 이펙트 · 소리 · 흔들림' },
  ];
}
function titleGo(id) {
  SFX.ui();
  if (id === 'start') { resetGame(); state = 'play'; time = 0; }
  else if (id === 'chars') openChars();
  else if (id === 'shop') openShop('title');
  else if (id === 'options') openOptions('title');
}
function updateTitle() {
  const n = 4, mw = marchWaves();
  if (hit('KeyW', 'ArrowUp')) { titleUI.sel = (titleUI.sel + n - 1) % n; SFX.hover(); }
  if (hit('KeyS', 'ArrowDown')) { titleUI.sel = (titleUI.sel + 1) % n; SFX.hover(); }
  if (titleUI.click) { titleGo(titleUI.click); titleUI.click = null; return; }
  if (hit('Enter', 'KeyJ', 'Space', 'KeyZ')) return titleGo(titleItems()[titleUI.sel].id);
  if (hit('KeyC')) return titleGo('chars');
  if (hit('KeyO')) return titleGo('options');
  if (hit('KeyQ', 'KeyE') && mw.length > 1) {
    const i = Math.max(0, mw.indexOf(SAVE.startWave));
    SAVE.startWave = mw.at((i + (hit('KeyE') ? 1 : mw.length - 1)) % mw.length); persist(); SFX.card(0);
  }
  const b = clickedBtn();
  if (b === 'swPrev' || b === 'swNext') {
    const i = Math.max(0, mw.indexOf(SAVE.startWave));
    SAVE.startWave = mw.at((i + (b === 'swNext' ? 1 : mw.length - 1)) % mw.length); persist();
  }
}
function pauseItems() { return [{ id: 'resume', label: '계속하기' }, { id: 'options', label: '설정' }, { id: 'quit', label: '포기하고 정산', sub: '지금까지의 기록으로 혈정을 받는다' }]; }
function pauseGo(id) {
  SFX.ui();
  if (id === 'resume') state = 'play';
  else if (id === 'options') openOptions('paused');
  else if (id === 'quit') { state = 'play'; P.hp = 0; gameOver(); }
}
function updatePause() {
  const n = 3;
  if (hit('KeyP', 'Escape')) { state = 'play'; SFX.ui(); return; }
  if (hit('KeyW', 'ArrowUp')) { pauseUI.sel = (pauseUI.sel + n - 1) % n; SFX.hover(); }
  if (hit('KeyS', 'ArrowDown')) { pauseUI.sel = (pauseUI.sel + 1) % n; SFX.hover(); }
  if (pauseUI.click) { const c = pauseUI.click; pauseUI.click = null; return pauseGo(c); }
  if (hit('Enter', 'KeyJ', 'Space')) return pauseGo(pauseItems()[pauseUI.sel].id);
  if (hit('KeyO')) return pauseGo('options');
}
function tick(dt) {
  time += dt;
  if (state === 'title') {
    titleT += dt; titleUI.t += dt;
    if (ready) updateTitle();
  } else if (state === 'shop') {
    titleT += dt;
    updateShop(dt);
  } else if (state === 'chars') {
    titleT += dt;
    updateChars(dt);
  } else if (state === 'paused') {
    pauseUI.t += dt;
    updatePause();
  } else if (state === 'options') {
    updateOptions(dt);
  } else if (state === 'levelup') {
    updateLevelUp(dt);
    updateFx(dt, 0);
  } else if (state === 'chest') {
    updateChest(dt);
    updateFx(dt, 0);
  } else {
    if (state === 'play' && pendingLv > 0 && !lvUI) { lvT -= dt; if (lvT <= 0) openLevelUp(); }
    if (state === 'play' && hit('KeyP', 'Escape')) { state = 'paused'; pauseUI.t = 0; pauseUI.sel = 0; SFX.ui(); }
    if (state === 'over') { overT += dt; P.deathT += dt; updateTally(dt); }
    let gdt = dt;
    if (slowT > 0) { slowT -= dt; gdt *= slowScale; }
    if (freeze > 0) { freeze -= dt; gdt = 0; }
    if (state !== 'paused') {
      if (gdt > 0) {
        if (P.state !== 'dead') updatePlayer(gdt);
        for (const e of enemies) updateEnemy(e, gdt);
        enemies = enemies.filter(e => !e.remove);
        separate();
        updateProjs(gdt);
        updateOrbs(gdt);
        updateGems(gdt);
        updateSkills(gdt);
        if (state === 'play') updateWaves(gdt);
      } else if (state === 'play') {
        if (hit('KeyJ', 'KeyZ', 'Mouse0')) P.buf = 0.28;
        if (hit('KeyL', 'KeyC', 'Space', 'Mouse2')) P.sbuf = 0.3;
      }
      updateFx(dt, gdt);
      updateParts(slowT > 0 ? dt * Math.max(slowScale, 0.5) : dt);
      if (banner) { banner.t += dt; if (banner.t > banner.dur) banner = null; }
      comboT -= gdt; if (comboT <= 0) combo = 0;
      comboPop = Math.max(0, comboPop - dt * 6);
    }
  }
  P.hpLag = P.hpLag > P.hp ? Math.max(P.hp, P.hpLag - 40 * dt) : P.hp;
  const hw = W / 2 / cam.zoom, hh = H / 2 / cam.zoom;
  // menu screens: the camera drifts slowly over the graveyard behind the UI
  const menu = state === 'title' || state === 'shop' || state === 'chars' || state === 'options' && optUI && optUI.from === 'title';
  const tx = clamp(menu ? ARENA.w / 2 + Math.sin(titleT * 0.05) * 700 : P.x, hw, ARENA.w - hw);
  const ty = clamp(menu ? ARENA.h / 2 + Math.cos(titleT * 0.037) * 380 : P.y - 50, hh, ARENA.h - hh);
  const k = 1 - Math.exp(-(menu ? 0.8 : 7) * dt);
  cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
  cam.shake = Math.max(0, cam.shake - dt * 45);
  cam.zoomKick = Math.max(0, cam.zoomKick - dt * 0.5);
  cam.zoom = lerp(cam.zoom, 1.25 + cam.zoomKick + (state === 'over' ? 0.15 : 0), 1 - Math.exp(-14 * dt));
  flashT = Math.max(0, flashT - dt); hurtFlash = Math.max(0, hurtFlash - dt); goldT = Math.max(0, goldT - dt);
  if (state === 'play') { DBG.t += dt; if (DBG.t >= 1) { DBG.t -= 1; DBG.hist.push(DBG.acc); DBG.acc = 0; if (DBG.hist.length > 5) DBG.hist.shift(); } }
}
requestAnimationFrame(frame);
