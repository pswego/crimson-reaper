"use strict";
// ================================================================ main loop
let last = performance.now(), booted = false;
// the next frame is booked first: an error in one screen shows in the console and must not stop the game for good
// (2026-12-28: a missing name in the conan splash froze every pull of conan and up)
function frame(now) {
  requestAnimationFrame(frame);
  try { frameBody(now); } finally { for (const k2 in pressed) delete pressed[k2]; mouseMoved = false; }
}
function frameBody(now) {
  let dt = Math.min(0.033, (now - last) / 1000); last = now;
  if (!booted) { booted = true; buildWorld(); makeGemSprites(); resetGame(); state = 'title'; }
  uiDt = dt; transT = Math.max(0, transT - dt);
  if (hit('Backquote')) DBG.on = !DBG.on;
  if (DBG.on && hit('KeyB')) { BOT.on = !BOT.on; for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) keys[k] = false; }
  if (DBG.on && hit('KeyN')) DBG.fast = DBG.fast === 1 ? 4 : 1;
  touchTick();
  for (let i = 0; i < (BOT.on ? DBG.fast : 1); i++) {
    if (BOT.on) botInput(dt);
    tick(dt);
    if (i < DBG.fast - 1) for (const k2 in pressed) delete pressed[k2];
  }
  noteState(); cloudTick();
  updateEmbers(dt);
  render();
  drawTouch();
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
function startRun(d = null) { duty = d; placeProps(); resetGame(); state = 'play'; time = 0; }
function toTitle() { duty = null; resetGame(); state = 'title'; titleUI.sel = 0; }

// ---------------------------------------------------------------- title & pause menus
const titleUI = { sel: 0, t: 0 }, pauseUI = { sel: 0, t: 0, confirm: false };
function titleItems() {
  const sw = startWaveOf(), af = affordCount();
  const unlock = CHARS.some(c => c.ready && !SAVE.chars[c.id] && c.cond() && SAVE.blood >= c.price);
  const owned = CHARS.filter(c => c.ready && SAVE.chars[c.id]).length, total = CHARS.filter(c => c.ready).length;
  return [
    { id: 'start', label: ledFull() ? '출근' : '출격', sub: sw > 1 ? `시작 웨이브 ${sw}` : `캐릭터: ${curChar().name}` },
    { id: 'chars', label: '캐릭터', sub: `보유 ${owned}/${total}`, badge: unlock ? '해금 가능' : dutyOpen() && !dutyPaid() ? '대타 구함' : null },
    { id: 'shop', label: '혈정 상점', sub: '영구 강화', badge: af ? `구매 가능한 강화 ${af}개` : null },
    { id: 'gacha', label: '무기 소환', sub: `장착: ${WPN_BY[gachaSave().eq].name}`, badge: !gachaSave().gift ? '첫 소환 선물' : dayReady() ? '출석 보상' : rewardReady() ? `받을 보상 ${rewardReady()}개` : !freeLeft() ? `무료 소환 ${freeN()}회` : gachaSave().gems >= PULL10_COST ? '10+1회 소환 가능' : null },
    { id: 'ledger', label: '인수인계', sub: `적힌 장 ${ledOpen()}/${LED.length}, 도전 과제 ${ACH.filter(a => achDone(a)).length}/${ACH.length}`, badge: achClaimable().length ? `받을 보상 ${achClaimable().length}개` : ledNews() ? `새로 적힌 ${ledNews()}장` : null },
    ...(CLOUD.on ? [{ id: 'acct', label: '계정', sub: cloudSub() }] : []),
    { id: 'options', label: '설정' },
    ...(PC ? [{ id: 'quit', label: '게임 종료' }] : []),
  ];
}
// key hints for the title footer (drawn by drawTitle)
function titleHints() {
  const h = [['W/S', '이동'], ['Enter', '선택']];
  if (OPEN_ALL || marchWaves().length > 1) h.push(['A/D', '시작 웨이브']);
  return h;
}
function titleGo(id) {
  SFX.ui();
  if (id === 'start') { if (isTest()) openTest('title'); else startRun(); }
  else if (id === 'chars') openChars();
  else if (id === 'shop') openShop('title');
  else if (id === 'ledger') openLedger();
  else if (id === 'gacha') openGacha();
  else if (id === 'armory') openArmory('title');
  else if (id === 'options') openOptions('title');
  else if (id === 'acct') openAcct();
  else if (id === 'quit') PC.quit();
}
function stepStartWave(d) {
  const s = startWaveOf();
  if (!OPEN_ALL) {
    const mw = marchWaves(); if (mw.length < 2) return;
    SAVE.startWave = mw.at((mw.indexOf(s) + d + mw.length) % mw.length); persist(); SFX.card(0); return;
  }
  // steps of one wrap around the ends, steps of ten stop there
  SAVE.startWave = Math.abs(d) > 1 ? clamp(d > 0 ? s - s % 10 + d : Math.ceil(s / 10) * 10 + d, 1, START_MAX) : (s - 1 + d + START_MAX) % START_MAX + 1; persist(); SFX.card(0);
}
// a page left open for days (a tab, the icon on an iPad's home screen) goes on with the game it was opened with. The title asks the site
// every five minutes, and on coming back to the page, whether there is a newer one and loads it, once for each; the Windows app can only say so
const SITE = 'https://pswego.github.io/crimson-reaper/game/', NEWER = { at: 0, id: null };
const stampsOf = t => (t.match(/src="[^"]+\?v=\w+"/g) || []).join();
async function lookNewer() {
  if (Date.now() < NEWER.at || !(location.href.startsWith(SITE) || PC && !EMU)) return; NEWER.at = Date.now() + 300000;
  const t = await fetch(SITE + 'index.html', { cache: 'no-store' }).then(r => r.ok ? r.text() : '').catch(() => ''), id = stampsOf(t);
  if (id && id !== stampsOf(document.documentElement.outerHTML)) NEWER.id = id;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) NEWER.at = 0; });
function loadNewer() {
  let old; try { old = sessionStorage.getItem('newer'); sessionStorage.setItem('newer', NEWER.id); } catch (e) { old = NEWER.id; }
  if (old !== NEWER.id) location.reload(); else NEWER.id = null;
}
function updateTitle() {
  lookNewer(); if (NEWER.id && !PC) loadNewer();
  const n = titleItems().length;
  // no wrap-around: pressing W at the top must not land on the bottom item
  // the cursor wraps at both ends (final player test, item 13)
  if (navUp()) { titleUI.sel = (titleUI.sel + n - 1) % n; SFX.hover(); }
  if (navDown()) { titleUI.sel = (titleUI.sel + 1) % n; SFX.hover(); }
  if (titleUI.sel === 0) { if (navLeft()) stepStartWave(-1); if (navRight()) stepStartWave(1); }
  if (titleUI.click) { titleGo(titleUI.click); titleUI.click = null; return; }
  if (navOk()) return titleGo(titleItems()[titleUI.sel].id);
  const b = clickedBtn();
  const sw = { swPrev10: -10, swPrev: -1, swNext: 1, swNext10: 10 }[b]; if (sw) stepStartWave(sw);
}
function pauseItems() {
  if (pauseUI.confirm) return [{ id: 'quitYes', label: '포기하고 정산', sub: `획득 혈정의 ${Math.round(GIVE_UP_RATE * 100)}%만 정산` }, { id: 'quitNo', label: '뒤로', sub: '일시정지 메뉴로' }];
  return [{ id: 'resume', label: '계속하기' }, ...(run.test ? [{ id: 'test', label: '구성 바꾸기', sub: '출격하면 이 판은 정산 없이 끝' }] : []), { id: 'options', label: '설정' }, { id: 'quit', label: '포기하고 정산', sub: `지금 끝내면 혈정 ${Math.round(GIVE_UP_RATE * 100)}%만 정산` }];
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
  tl.mults.push(['포기', `-${Math.round((1 - GIVE_UP_RATE) * 100)}%`]);
  tl.total = cut; tl.gaveUp = true; tl.rowsEnd += 0.35; tl.end += 0.35; tl.afford = affordCount();
}
function pauseGo(id) {
  SFX.ui();
  if (id === 'resume') state = 'play';
  else if (id === 'test') openTest('paused');
  else if (id === 'options') openOptions('paused');
  else if (id === 'quit') { pauseUI.confirm = true; pauseUI.sel = 1; gateInput(0.25); }
  else if (id === 'quitNo') { pauseUI.confirm = false; pauseUI.sel = pauseItems().length - 1; }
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
  // the cursor wraps at both ends (final player test, item 13)
  if (navUp()) { pauseUI.sel = (pauseUI.sel + n - 1) % n; SFX.hover(); }
  if (navDown()) { pauseUI.sel = (pauseUI.sel + 1) % n; SFX.hover(); }
  if (pauseUI.click) { const c = pauseUI.click; pauseUI.click = null; return pauseGo(c); }
  if (navOk()) return pauseGo(pauseItems()[pauseUI.sel].id);
}
// ---- after the last boss (05_enemies.js winRun): settle now, or carry on into the endless waves. The same window comes back every
// 25 waves (05c_elders.js endPay): until 2026-12-29 the only ways out of the endless waves were dying and giving up, at a quarter less
const winUI = { t: 0, sel: 0, click: null };
function winItems() {
  if (run.winKind) return [{ id: 'settle', label: '퇴근', sub: quitPay(wave) ? `퇴직금 혈정 +${quitPay(wave).toLocaleString()}` : '전액 정산' },
    { id: 'cont', label: '야근', sub: `${quitPay(wave) ? '퇴직금은 챙기고 ' : ''}웨이브 ${wave + 1}부터 계속` }];
  return [{ id: 'settle', label: '정산', sub: `승리 보너스 혈정 +${WIN.bonus}` },
    { id: 'cont', label: '계속하기', sub: '보너스는 챙기고 웨이브 21부터 계속' }];
}
function openWin() {
  if (run.duty) { run.winAt = 0; return winGo('settle'); }   // 10n_duty.js: he goes home
  run.winAt = 0; state = 'win'; winUI.t = 0; winUI.st = 0; winUI.sel = 0; winUI.click = null;
  nums = nums.filter(n => !n.txt && !n.word);
  SFX.clear(); gateInput(0.6);
}
function winGo(id) {
  SFX.ui();
  if (id === 'cont') { state = 'play'; run.cont = true; run.winKind = ''; P.buf = 0; P.sbuf = 0; return; }
  // the tally of a won run: no death beat, the hero stays standing
  state = 'over'; overT = 1.2; writeCause('home'); buildTally();
}
function updateWin() {
  const n = winItems().length;
  // the cursor wraps at both ends (final player test, item 13)
  if (navUp()) { winUI.sel = (winUI.sel + n - 1) % n; SFX.hover(); }
  if (navDown()) { winUI.sel = (winUI.sel + 1) % n; SFX.hover(); }
  if (winUI.click) { const c = winUI.click; winUI.click = null; return winGo(c); }
  if (winUI.t > 0.6 && navOk()) return winGo(winItems()[winUI.sel].id);
}

// ---------------------------------------------------------------- game over / give-up result
// (replaces updateTally in 09_player.js: the count-up can only be skipped with Enter/Space/Esc/click, never the attack key.)
// One press does one thing: a press that skips the count-up only skips it. The buttons wake up a moment after the count-up ends,
// and after a skip only once every confirm key has been let go. Focus starts on '혈정 상점' (the harmless one, shown from the
// start: with no focus a first-time player could not tell what Enter would do), so a key mashed at death never starts a run.
// For the first half second direction keys are ignored too (taps still coming from the fight), and the row does not wrap.
const overBtns = () => [['retry', '다시 출격'], ...(run.test ? [['test', '구성 바꾸기']] : []), ['shop', '혈정 상점'], ['title', '타이틀']];
const OVER_FOCUS0 = 1, OVER_NAV_LOCK = 0.5;
const overUI = { sel: -1, of: null, wait: false, liveT: 0 };
function overGo(id) {
  SFX.ui();
  if (id === 'retry') startRun(run.duty ? dutyOf(dayNo()) : null);
  else if (id === 'test') openTest('over');
  else if (id === 'shop') openShop('over');
  else if (id === 'title') toTitle();
}
function updateOver(dt) {
  const tl = tally;
  if (!tl) return;
  // a new result screen: no focus, nothing carried over from the last one
  if (overUI.of !== tl) { overUI.of = tl; overUI.sel = OVER_FOCUS0; overUI.wait = false; overUI.liveT = 0; }
  const was = tl.t;
  tl.t += dt;
  if (was < tl.end) {
    if (tl.t < tl.end && tl.t > 0.2 && okHit('Enter', 'NumpadEnter', 'Space', 'Escape', 'Mouse0')) { tl.t = tl.end; SFX.clear(); overUI.wait = true; gateInput(0.5); return; }
    const n = tl.items.length + tl.mults.length;
    for (let i = 0; i < n; i++) if (was < i * 0.35 && tl.t >= i * 0.35) SFX.gem(i * 2);
    if (tl.t > tl.rowsEnd && tl.t < tl.rowsEnd + 0.8 && ((tl.t * 30) | 0) !== tl.ticks) { tl.ticks = (tl.t * 30) | 0; SFX.gem(6 + (tl.ticks % 12)); }
    if (was < tl.rowsEnd + 0.8 && tl.t >= tl.rowsEnd + 0.8) { SFX.clear(); flashT = 0.1; }
    // the count-up ended by itself: a press landing right now is still read as 'skip', so the buttons wait a moment
    if (tl.t >= tl.end) gateInput(0.45);
    return;
  }
  overUI.liveT += dt;
  // after a skip: nothing counts until all confirm keys are up again
  if (overUI.wait) { if (['Enter', 'NumpadEnter', 'Space', 'Escape'].some(k => keys[k])) return; overUI.wait = false; }
  const n = overBtns().length, navOn = overUI.liveT > OVER_NAV_LOCK;
  const back = navOn && (navLeft() || navUp()), fwd = navOn && (navRight() || navDown());
  if (back || fwd) {
    const s0 = overUI.sel;
    overUI.sel = s0 < 0 ? OVER_FOCUS0 : (s0 + (fwd ? 1 : n - 1)) % n;   // wraps, like the other menus
    if (overUI.sel !== s0) SFX.hover();
  }
  const b = clickedBtn();
  if (b) return overGo(b);
  if (okHit('Escape')) return overGo('title');
  if (navOk()) {
    if (overUI.sel < 0) { overUI.sel = OVER_FOCUS0; SFX.hover(); return; }
    return overGo(overBtns()[overUI.sel][0]);
  }
}
// ---------------------------------------------------------------- first run: a few tips during wave 1
// only on the very first run (no run finished yet), one at a time in the free strip above the key hints.
const FIRST_TIPS = [
  [3, 'K  대시, 대시하는 동안 무적'],
  [10, 'J  길게 누르면 연속 공격'],
  [17, 'L  게이지가 가득 차면 필살기'],
  [24, '경험치 구슬은 다가가면 자동 획득'],
];
const FIRST_TIP_DUR = 6;
// drawn by drawScreens (11_render.js) right above the HUD, under the debug panel and every window
function drawTutorial() {
  if (state !== 'play' || wave !== 1 || SAVE.totals.runs > 0 || !P || P.state === 'dead') return;
  const t = runClock;
  for (let [t0, msg] of FIRST_TIPS) {
    const d = t - t0;
    if (d < 0 || d > FIRST_TIP_DUR) continue;
    // a small framed note above the key hints; it just appears and goes (no slide)
    // on a touch screen the buttons carry their own names: drop the key letter
    if (TOUCH.on) msg = msg.replace(/^[A-Z]  /, '');
    setFont(15, 400);
    const w = px2(ctx.measureText(msg).width + 40), x = px2(W / 2 - w / 2), y = H - 96;
    pframe(x, y, w, 38, { fill: PAL.ink2 });
    ptext(msg, W / 2, y + 25, PAL.bone2, { align: 'center' });
    break;
  }
}
function tick(dt) {
  time += dt;
  gateTick(dt);
  if (P !== runClockOf) { runClockOf = P; runClock = 0; }
  if (state === 'play' || state === 'levelup' || state === 'chest' || state === 'area') runClock += dt;
  if (state === 'title') {
    titleT += dt; titleUI.t += dt;
    if (ready) updateTitle();
  } else if (state === 'shop') {
    titleT += dt;
    updateShop(dt);
  } else if (state === 'chars') {
    titleT += dt;
    updateChars(dt);
  } else if (state === 'duty') {
    titleT += dt;
    updateDuty();
  } else if (state === 'ledger') {
    titleT += dt;
    updateLedger();
  } else if (state === 'ach') {
    titleT += dt;
    updateAch(dt);
  } else if (state === 'gacha') {
    titleT += dt;
    updateGacha(dt);
  } else if (state === 'arcade') {
    titleT += dt;
    updateArcade(dt);
  } else if (state === 'armory') {
    titleT += dt;
    updateArmory(dt);
  } else if (state === 'acct') {
    titleT += dt;
    updateAcct();
  } else if (state === 'test') {
    titleT += dt;
    updateTest();
  } else if (state === 'paused') {
    pauseUI.t += dt;
    updatePause();
  } else if (state === 'win') {
    winUI.t += dt;
    updateWin();
  } else if (state === 'options') {
    updateOptions(dt);
  } else if (state === 'levelup') {
    updateLevelUp(dt);
    updateFx(dt, 0);
  } else if (state === 'chest') {
    updateChest(dt);
    updateFx(dt, 0);
  } else if (state === 'area') {
    updateArea(dt);
    updateFx(dt, 0);
  } else {
    if (state === 'play' && run.areaDue && !(waveState === 'fight' && run.bossDown) && !(banner && banner.clear) && !run.winAt && !(P.hp <= 0)) openArea();   // the place comes before the cards: they depend on it
    if (state === 'play' && pendingLv > 0 && !lvUI && !(run.areaDue && waveState === 'clear')) { lvT -= dt; if (lvT <= 0) openLevelUp(); }
    if (state === 'play' && hit('KeyP', 'Escape')) openPause();
    if (state === 'play' && run.winAt && time >= run.winAt) openWin();
    if (state === 'over') { overT += dt; P.deathT += dt; updateOver(dt); }
    let gdt = dt;
    if (slowT > 0) { slowT -= dt; gdt *= slowScale; }
    if (freeze > 0) { freeze -= dt; gdt = 0; }
    if (state !== 'paused') {
      if (gdt > 0) {
        if (P.state !== 'dead' && state !== 'over') updatePlayer(gdt);
        for (const e of enemies) updateEnemy(e, gdt);
        enemies = enemies.filter(e => !e.remove);
        separate();
        updateHaz(gdt);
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
  const menu = state === 'title' || state === 'shop' || state === 'chars' || state === 'duty' || state === 'ledger' || state === 'ach' || state === 'acct' || state === 'test' && TEST.from === 'title' || state === 'gacha' || state === 'armory' || state === 'arcade' || state === 'options' && optUI && optUI.from === 'title';
  // with thumbs on the screen the view goes on past the right and lower wall, or the hero stood under the buttons there
  const pad = TOUCH.on && !menu ? 300 / cam.zoom : 0;
  // everywhere the view goes a little past the side walls and the lower one: a hero with his back to a wall was cut in half by the
  // screen's edge or stood under the boss's bar (first-player test, 2026-12-30)
  const side = menu ? 0 : 170 / cam.zoom, low = menu ? 0 : 90 / cam.zoom;
  const tx = clamp(menu ? ARENA.w / 2 + Math.sin(titleT * 0.05) * 700 : P.x, hw - side, ARENA.w - hw + Math.max(side, pad));
  // and past the upper wall everywhere: the gauges and the wave line lay over a hero who fought there
  const ty = clamp(menu ? ARENA.h / 2 + Math.cos(titleT * 0.037) * 380 : P.y - 50, hh - (menu ? 0 : 140 / cam.zoom), ARENA.h - hh + Math.max(low, pad * 0.4));
  const k = 1 - Math.exp(-(menu ? 0.8 : 7) * dt);
  cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
  cam.shake = Math.max(0, cam.shake - dt * 45);
  // no zoom kicks: the camera scale stays at one texel = two screen pixels (03_state.js cam.zoom, P-02)
  cam.zoomKick = 0;
  flashT = Math.max(0, flashT - dt); hurtFlash = Math.max(0, hurtFlash - dt); goldT = Math.max(0, goldT - dt);
  achTick(dt);
  if (state === 'play') { DBG.t += dt; if (DBG.t >= 1) { DBG.t -= 1; DBG.hist.push(DBG.acc); DBG.acc = 0; if (DBG.hist.length > 5) DBG.hist.shift(); } }
}
requestAnimationFrame(frame);
