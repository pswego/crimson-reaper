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
// ---------------------------------------------------------------- shared menu keys
// every menu: W/S or arrows move, Enter/Space (or a click) confirm, Esc goes back. J/Z attack only and never confirm.
// No per-screen letter shortcuts.
const navUp = () => hit('KeyW', 'ArrowUp'), navDown = () => hit('KeyS', 'ArrowDown');
const navLeft = () => hit('KeyA', 'ArrowLeft'), navRight = () => hit('KeyD', 'ArrowRight');
const navOk = () => okHit('Enter', 'NumpadEnter', 'Space');
const navBack = () => hit('Escape');
// play time of the current run: counts only while the run is live (not paused, not after death)
let runClock = 0, runClockOf = null;
const fmtClock = t => `${(t / 60) | 0}:${String((t % 60) | 0).padStart(2, '0')}`;
function startRun() { resetGame(); state = 'play'; time = 0; }
function toTitle() { resetGame(); state = 'title'; titleUI.sel = 0; }

// ---------------------------------------------------------------- title & pause menus
const titleUI = { sel: 0, t: 0 }, pauseUI = { sel: 0, t: 0, confirm: false };
function titleItems() {
  const mw = marchWaves(), sw = Math.min(SAVE.startWave, mw.at(-1)), af = affordCount();
  const unlock = CHARS.some(c => c.ready && !SAVE.chars[c.id] && c.cond() && SAVE.blood >= c.price);
  const owned = CHARS.filter(c => c.ready && SAVE.chars[c.id]).length, total = CHARS.filter(c => c.ready).length;
  return [
    { id: 'start', label: '출격', sub: mw.length > 1 ? `웨이브 ${sw}부터  ·  A/D 로 바꾸기` : `캐릭터: ${curChar().name}` },
    { id: 'chars', label: '캐릭터', sub: `보유 ${owned}/${total}`, badge: unlock ? '해금 가능' : null },
    { id: 'shop', label: '혈정 상점', sub: '영구 강화', badge: af ? `구매 가능 ${af}` : null },
    { id: 'options', label: '설정' },
  ];
}
// key hints for the title footer (drawn by drawTitle)
function titleHints() {
  const h = [['W/S', '선택'], ['Enter', '결정']];
  if (marchWaves().length > 1) h.push(['A/D', '시작 웨이브']);
  return h;
}
function titleGo(id) {
  SFX.ui();
  if (id === 'start') startRun();
  else if (id === 'chars') openChars();
  else if (id === 'shop') openShop('title');
  else if (id === 'options') openOptions('title');
}
function stepStartWave(d) {
  const mw = marchWaves();
  if (mw.length < 2) return;
  const i = Math.max(0, mw.indexOf(SAVE.startWave));
  SAVE.startWave = mw.at((i + d + mw.length) % mw.length); persist(); SFX.card(0);
}
function updateTitle() {
  const n = titleItems().length;
  // no wrap-around: pressing W at the top must not land on the bottom item
  if (navUp() && titleUI.sel > 0) { titleUI.sel--; SFX.hover(); }
  if (navDown() && titleUI.sel < n - 1) { titleUI.sel++; SFX.hover(); }
  if (titleUI.sel === 0) { if (navLeft()) stepStartWave(-1); if (navRight()) stepStartWave(1); }
  if (titleUI.click) { titleGo(titleUI.click); titleUI.click = null; return; }
  if (navOk()) return titleGo(titleItems()[titleUI.sel].id);
  const b = clickedBtn();
  if (b === 'swPrev' || b === 'swNext') stepStartWave(b === 'swNext' ? 1 : -1);
}
function pauseItems() {
  if (pauseUI.confirm) return [{ id: 'quitYes', label: '포기하고 정산', sub: `혈정 ${Math.round(GIVE_UP_RATE * 100)}%만 받고 이번 판 종료` }, { id: 'quitNo', label: '뒤로', sub: '계속 싸우기' }];
  return [{ id: 'resume', label: '계속하기' }, { id: 'options', label: '설정' }, { id: 'quit', label: '포기하고 정산', sub: `지금까지 기록으로 혈정 ${Math.round(GIVE_UP_RATE * 100)}% 받기` }];
}
function openPause() {
  state = 'paused'; pauseUI.t = 0; pauseUI.sel = 0; pauseUI.confirm = false; SFX.ui();
  // floating event words ('레벨 업' etc.) would hang half-hidden behind the pause panel; they are short-lived, so drop them
  nums = nums.filter(n => !n.txt && !n.word);
}
// giving up pays less than dying, so quitting when things get rough is not free
const GIVE_UP_RATE = 0.75;
function cutTallyForGiveUp() {
  const tl = tally;
  if (!tl || tl.gaveUp) return;
  const cut = Math.round(tl.total * GIVE_UP_RATE);
  SAVE.blood -= tl.total - cut; persist();
  tl.mults.push(['포기', `×${GIVE_UP_RATE}`]);
  tl.total = cut; tl.gaveUp = true; tl.rowsEnd += 0.35; tl.end += 0.35; tl.afford = affordCount();
}
function pauseGo(id) {
  SFX.ui();
  if (id === 'resume') state = 'play';
  else if (id === 'options') openOptions('paused');
  else if (id === 'quit') { pauseUI.confirm = true; pauseUI.sel = 1; gateInput(0.25); }
  else if (id === 'quitNo') { pauseUI.confirm = false; pauseUI.sel = 2; }
  else if (id === 'quitYes') {
    pauseUI.confirm = false;
    P.gaveUp = true; state = 'play'; P.hp = 0; gameOver(); cutTallyForGiveUp();
    // giving up skips most of the slow-motion death beat
    slowT = 0; flashT = 0; overT = 0.7; if (tally) tally.t = -0.7;
  }
}
function updatePause() {
  const n = pauseItems().length;
  if (hit('KeyP')) { state = 'play'; SFX.ui(); return; }
  if (navBack()) {
    if (pauseUI.confirm) pauseGo('quitNo'); else { state = 'play'; SFX.ui(); }
    return;
  }
  if (navUp() && pauseUI.sel > 0) { pauseUI.sel--; SFX.hover(); }
  if (navDown() && pauseUI.sel < n - 1) { pauseUI.sel++; SFX.hover(); }
  if (pauseUI.click) { const c = pauseUI.click; pauseUI.click = null; return pauseGo(c); }
  if (navOk()) return pauseGo(pauseItems()[pauseUI.sel].id);
}

// ---------------------------------------------------------------- game over / give-up result
// (replaces updateTally in 09_player.js: the count-up can only be skipped with Enter/Space/Esc/click, never the attack key.
//  Skipping never also presses a button: the buttons wait until every key is let go and pressed again, after a short lock)
const OVER_BTNS = [['retry', '다시 출격'], ['shop', '혈정 상점'], ['title', '타이틀로']];
const overUI = { sel: 0 };
function overGo(id) {
  SFX.ui();
  if (id === 'retry') startRun();
  else if (id === 'shop') openShop('over');
  else if (id === 'title') toTitle();
}
function updateOver(dt) {
  const tl = tally;
  if (!tl) return;
  const was = tl.t;
  tl.t += dt;
  if (tl.t < tl.end) {
    if (tl.t > 0.2 && okHit('Enter', 'NumpadEnter', 'Space', 'Escape', 'Mouse0')) { tl.t = tl.end; SFX.clear(); overUI.sel = 0; overUI.wait = true; gateInput(0.6); return; }
    const n = tl.items.length + tl.mults.length;
    for (let i = 0; i < n; i++) if (was < i * 0.35 && tl.t >= i * 0.35) SFX.gem(i * 2);
    if (tl.t > tl.rowsEnd && tl.t < tl.rowsEnd + 0.8 && ((tl.t * 30) | 0) !== tl.ticks) { tl.ticks = (tl.t * 30) | 0; SFX.gem(6 + (tl.ticks % 12)); }
    if (was < tl.rowsEnd + 0.8 && tl.t >= tl.rowsEnd + 0.8) { SFX.clear(); flashT = 0.1; }
    if (tl.t >= tl.end) { overUI.sel = 0; gateInput(0.45); }
    return;
  }
  // after a skip: nothing counts until all confirm keys are up again
  if (overUI.wait) { if (['Enter', 'NumpadEnter', 'Space', 'Escape'].some(k => keys[k])) return; overUI.wait = false; }
  const n = OVER_BTNS.length;
  if (navLeft() || navUp()) { overUI.sel = (overUI.sel + n - 1) % n; SFX.hover(); }
  if (navRight() || navDown()) { overUI.sel = (overUI.sel + 1) % n; SFX.hover(); }
  const b = clickedBtn();
  if (b) return overGo(b);
  if (okHit('Escape')) return overGo('title');
  if (navOk()) return overGo(OVER_BTNS[overUI.sel][0]);
}
function tick(dt) {
  time += dt;
  gateTick(dt);
  if (P !== runClockOf) { runClockOf = P; runClock = 0; }
  if (state === 'play' || state === 'levelup' || state === 'chest') runClock += dt;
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
    if (state === 'play' && hit('KeyP', 'Escape')) openPause();
    if (state === 'over') { overT += dt; P.deathT += dt; updateOver(dt); }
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
