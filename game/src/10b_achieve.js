"use strict";
// ================================================================ achievements (도전 과제)
// One hand-made table (goals and blood: the balance owner's numbers, not a progression). prog(L) reads the saved
// records plus L, the run in progress (achLive), so a goal reached mid-run is noticed at once: a small note slides
// into the bottom-right corner, and the blood is claimed on the list screen.
// Counters kept live by the game (totals.evos, ghoulC, batX, cleanBoss, wins, best.winCurse/winChars) are read as they are.
// unlock: one of the four character conditions (03_state.js CHARS cond, same numbers); it pays no blood, the
// character is then bought on the character screen.
// SAVE.ach[id] = 1 once claimed, SAVE.achSeen[id] = 1 once its note was shown. Names and texts are placeholders for the writer.
const winCurse = () => Math.max(0, SAVE.best.winCurse == null ? -1 : SAVE.best.winCurse);
const winChars = () => Object.values(SAVE.best.winChars || {}).filter(n => n > 0).length;
const ACH = [
  // left column: fighting
  { id: 'kill1', name: '첫 삽', desc: '적을 모두 합쳐 500마리 잡으세요.', goal: 500, reward: 60, prog: L => SAVE.totals.kills + L.kills },
  { id: 'kill2', name: '사신 과로사', desc: '적을 모두 합쳐 5,000마리 잡으세요.', goal: 5000, reward: 250, prog: L => SAVE.totals.kills + L.kills },
  { id: 'combo1', name: '손이 먼저 나간다', desc: '한 판에서 콤보 50을 이으세요.', goal: 50, reward: 40, prog: L => Math.max(SAVE.best.combo, L.combo) },
  { id: 'unlockBz', name: '반쯤 죽은 채로', desc: '체력이 30% 이하일 때 보스를 잡으세요.', goal: 1, reward: 0, unlock: 'berserker', prog: () => SAVE.totals.lowBoss | 0 },
  { id: 'combo2', name: '낫이 식을 틈이 없다', desc: '한 판에서 콤보 200을 이으세요.', goal: 200, reward: 300, prog: L => Math.max(SAVE.best.combo, L.combo) },
  { id: 'unlockGk', name: '두개골 사격장', desc: '해골을 모두 합쳐 300마리 잡으세요.', goal: 300, reward: 0, unlock: 'gravekeeper', prog: L => (SAVE.totals.k_skull | 0) + (L.k.skull || 0) },
  { id: 'bull', name: '투우사', desc: '달려오는 돌진 구울을 30마리 베세요.', goal: 30, reward: 150, prog: () => SAVE.totals.bull | 0 },
  { id: 'pop', name: '터지기 전에', desc: '부푼 자폭 박쥐를 터지기 전에 50마리 잡으세요.', goal: 50, reward: 200, prog: () => SAVE.totals.pop | 0 },
  { id: 'evo1', name: '쓸 만해졌다', desc: '기술을 하나 진화시키세요.', goal: 1, reward: 120, prog: L => Math.max(SAVE.totals.evos || 0, L.evo) },
  { id: 'clean', name: '털끝 하나 못 건드림', desc: '한 대도 안 맞고 보스를 잡으세요.', goal: 1, reward: 350, prog: () => SAVE.totals.cleanBoss || 0 },
  // right column: progress
  { id: 'boss1', name: '기사님 퇴근하세요', desc: '보스를 처음으로 잡으세요.', goal: 1, reward: 50, prog: L => SAVE.totals.bosses + L.bosses },
  { id: 'unlockKn', name: '투구 수집가', desc: '보스를 모두 합쳐 10마리 잡으세요.', goal: 10, reward: 0, unlock: 'knight', prog: L => SAVE.totals.bosses + L.bosses },
  { id: 'fastBoss', name: '칼퇴', desc: '보스가 나온 지 15초 안에 잡으세요.', goal: 1, reward: 400, prog: () => SAVE.totals.fastBoss | 0 },
  { id: 'unlockDn', name: '스치지도 않았다', desc: '한 대도 안 맞고 웨이브를 10번 넘기세요.', goal: 10, reward: 0, unlock: 'dancer', prog: () => SAVE.totals.cleanWave | 0 },
  { id: 'noDash', name: '발이 안 떨어진다', desc: '대시를 한 번도 안 쓰고 보스를 잡으세요.', goal: 1, reward: 200, prog: () => SAVE.totals.noDash | 0 },
  { id: 'wave30', name: '눌러앉은 사신', desc: '이긴 뒤에도 남아서 웨이브 30까지 가세요.', goal: 30, reward: 700, prog: L => Math.max(SAVE.best.wave, L.wave) },
  { id: 'win', name: '파문은 내가 한다', desc: '웨이브 20에서 성기사단 총장을 이기세요.', goal: 1, reward: 500, prog: () => SAVE.totals.wins || 0 },
  { id: 'curse3', name: '저주는 거들 뿐', desc: '저주를 3단계 이상 걸고 이기세요.', goal: 3, reward: 900, prog: winCurse },
  { id: 'curse5', name: '저주 풀코스', desc: '저주를 5단계까지 걸고 이기세요.', goal: 5, reward: 1500, prog: winCurse },
  { id: 'chars3', name: '누가 쥐어도 낫', desc: '서로 다른 캐릭터 3명으로 이기세요.', goal: 3, reward: 800, prog: winChars },
];
const ACH_BY = Object.fromEntries(ACH.map(a => [a.id, a]));
// the run in progress, while its numbers are not yet in SAVE (they are added when the tally is built)
function achLive() {
  const live = P && !tally && (state === 'play' || state === 'levelup' || state === 'chest' || state === 'area' || state === 'paused' || state === 'win'
    || state === 'options' && optUI && optUI.from === 'paused');
  if (!live) return { kills: 0, combo: 0, wave: 0, bosses: 0, brutes: 0, evo: 0, k: {} };
  if (run.test) return { kills: 0, combo: bestCombo, wave: 0, bosses: 0, brutes: 0, evo: 0, k: {} };
  return { kills, combo: bestCombo, wave: run.free ? 0 : wave, bosses: run.bossKills, brutes: run.brutes, evo: Object.values(P.sk).filter(s => s.evo).length, k: run.k || {} };
}
function achSaveInit() { SAVE.ach = SAVE.ach || {}; SAVE.achSeen = SAVE.achSeen || {}; }
achSaveInit();
const achNum = (a, L = achLive()) => Math.min(a.goal, Math.max(0, a.prog(L) || 0));
const achDone = (a, L) => achNum(a, L) >= a.goal;
const achStone = a => a.reward > 0 ? Math.max(500, a.reward * 5) : 0;   // soul stones on top of the blood
const achClaimable = () => { const L = achLive(); return ACH.filter(a => a.reward > 0 && !SAVE.ach[a.id] && achDone(a, L)); };
// a save from before this file: goals already met are marked as seen, so they don't all pop up at once
if (!SAVE.achV) { const L = achLive(); for (const a of ACH) if (achDone(a, L)) SAVE.achSeen[a.id] = 1; SAVE.achV = 1; persist(); }

// checked twice a second (every frame on the result screen)
let achT = 0, achNote = [];
function achTick(dt) {
  if (SIM) return;
  achSaveInit();
  achT += dt;
  if (achT < 0.5 && state !== 'over') return;
  achT = 0;
  let dirty = false;
  const L = achLive();
  for (const a of ACH) if (!SAVE.achSeen[a.id] && achDone(a, L)) { SAVE.achSeen[a.id] = 1; achNote.push({ a, t: 0 }); dirty = true; }
  if (dirty) persist();
}
// the note: slides in four steps, stays 3 s, slides out; one at a time. In a run (and on the result screens) it sits
// bottom right, which the HUD leaves empty (skills bottom left, the boss bar ends at x 930); on the menus, whose button
// bars and hints use the bottom edge, it drops in at the top centre between the screen title and the blood count.
const ACH_NOTE_T = 3.4;
function drawAchNote() {
  const n = state === 'test' ? null : achNote[0];   // the setup screen (10j_test.js) is full to its edges: the note waits
  if (!n || n.t <= 0 && banner && state === 'play' && banner.t < banner.dur) return;   // one thing at a time
  n.t += uiDt;
  if (n.a.unlock) return drawUnlockNote(n);
  const T = n.a.title && n.a.reward != null ? 7 : ACH_NOTE_T;
  if (n.t > T) { achNote.shift(); return; }
  if (n.t - uiDt <= 0) SFX.card(1);
  const k = clamp01(Math.min(n.t, T - n.t) / 0.16), off = Math.ceil((1 - k) * 4) / 4;
  const w = 312, h = 58, menu = onMenu();
  const fing = TOUCH.on && state === 'play';   // the right corner is under the thumb's buttons: the bottom centre instead
  const x = menu || fing ? px2(W / 2 - w / 2) : px2(W - (state === 'over' ? 42 : 16) - w + off * (w + 50)), y = menu ? px2(14 - off * (h + 20)) : fing ? px2(H - (boss && !boss.dead ? 100 : 16) - h + off * (h + 110)) : state === 'over' ? 564 : H - 16 - h;   // over the buttons of the pay slip
  box(x + 4, y + 4, w, h, PAL.ink); plate('sheet', x, y, w, h); box(x + 14, y + 12, 34, 34, PAL.blood0); box(x + 16, y + 14, 30, 30, PAL.blood); box(x + 12, y + 18, 38, 20, PAL.blood); box(x + 18, y + 16, 10, 2, PAL.blood2);   // a slip with a wax seal
  pixmap('check', x + 31, y + 30, 2, { o: PAL.blood0, C: PAL.bone2 }); inkOn = true;
  setFont(12, 700); ptext(n.a.title || '도전 과제 달성', x + 60, y + 24, PAL.candle, { sh: PAL.ink });
  setFont(15, 400); ptext(n.a.name, x + 60, y + 45, PAL.bone2, { sh: PAL.ink });
  if (n.a.reward == null) { inkOn = false; return; }   // a knack, a job done (10l_ledger.js)
  setFont(12, 400); ptext('+' + n.a.reward.toLocaleString(), x + w - 14, y + 45, PAL.bone, { align: 'right' });
  drawBloodIcon(x + w - 22 - ctx.measureText('+' + n.a.reward.toLocaleString()).width, y + 40, 0.6); inkOn = false;
}

// a character's condition met: a bigger moment than the corner note. A window at the top centre with the character's
// portrait, held longer, and the rare-card sound.
function drawUnlockNote(n) {
  const T = 4.6, c = CHAR_BY[n.a.unlock];
  if (n.t > T || !c || SAVE.chars[c.id]) { achNote.shift(); return; }
  if (n.t - uiDt <= 0) SFX.card(4);
  const k = clamp01(Math.min(n.t, T - n.t) / 0.2), off = Math.ceil((1 - k) * 4) / 4;
  // over a window (level-up, chest, pause) it sits at the bottom so the window's title stays readable; on the menus it
  // and after a run it slides in at the bottom right, above the button bar, off the shop rows, the hero slots and the cause of death
  const w = 460, h = 96, menu = onMenu() || state === 'over' || state === 'win';
  const low = state === 'levelup' || state === 'chest' || state === 'area' || state === 'paused';
  const x = menu ? px2(W - 16 - w + off * (w + 24)) : px2(W / 2 - w / 2), y = menu ? H - 68 - h : low ? px2(H - 108 + off * (h + 40)) : px2(70 - off * (h + 90));
  paper(x, y, w, h, { flat: 1 }); inkOn = true;
  well(x + 14, y + 12, 72, 72);
  ctx.save(); ctx.beginPath(); ctx.rect(x + 16, y + 14, 68, 68); ctx.clip();
  if (c.portrait) drawFace(c.portrait[0], x + 50, y + 48);
  ctx.restore();
  setFont(12, 700); ptext('새로 데려올 수 있는 캐릭터', x + 102, y + 30, PAL.candle, { sh: PAL.ink });
  setFont(24, 700); ptext(c.name, x + 102, y + 60, PAL.bone2, { sh: PAL.ink });
  setFont(12, 400); ptext(`캐릭터 화면에서 혈정 ${josa(c.price.toLocaleString(), '을', '를')} 내면 됩니다.`, x + 102, y + 82, PAL.bone, { sh: PAL.ink }); inkOn = false;
}

// ---------------------------------------------------------------- list screen
// two framed columns of ten rows; bottom bar: back, claim all
const ACH_ROWS = 10, ACH_X = [44, 652], ACH_W = 584, ACH_TOP = 120, ACH_RH = 50, ACH_BAR = [['back', '뒤로'], ['claimAll', '모두 받기']];
let achUI = null;
// what can be claimed first, then what is still open, the done ones at the end (set when the screen opens: rows do not jump on a claim)
const achAt = i => ACH[achUI.ord[i]];
function openAch() { const L = achLive(), k = a => SAVE.ach[a.id] || a.unlock && achDone(a, L) ? 2 : achDone(a, L) ? 0 : 1; achUI = { ord: ACH.map((a, i) => i).sort((p, q) => k(ACH[p]) - k(ACH[q]) || p - q), sel: 0, bar: -1, fly: [], msg: '', msgT: 0, t: 0 }; state = 'ach'; }
function achClaim(a) {
  if (!(a.reward > 0) || SAVE.ach[a.id] || !achDone(a)) return false;
  SAVE.ach[a.id] = 1; SAVE.blood += a.reward; gachaSave().gems += achStone(a); persist();
  achUI.fly.push({ id: a.id, txt: '+' + a.reward.toLocaleString(), t: 0 });
  return true;
}
function achRowAt(x, y) {
  for (let c = 0; c < 2; c++) for (let r = 0; r < ACH_ROWS; r++) {
    const i = c * ACH_ROWS + r, rx = ACH_X[c] + 10, ry = ACH_TOP + 12 + r * ACH_RH;
    if (i < ACH.length && x >= rx && x <= rx + ACH_W - 20 && y >= ry && y <= ry + ACH_RH - 4) return i;
  }
  return -1;
}
function achMsg(s, good) { achUI.msg = s; achUI.msgT = 2.2; achUI.good = good; }
function updateAch(dt) {
  const u = achUI, prev = [u.sel, u.bar], b = clickedBtn();
  u.msgT -= dt;
  for (const f of u.fly) f.t += dt;
  u.fly = u.fly.filter(f => f.t < 0.9);
  const claimAll = () => {
    const list = achClaimable();
    if (!list.length) { SFX.deny(); achMsg('지금은 받을 보상이 없습니다.'); return; }
    let sum = 0, st = 0; for (const a of list) { achClaim(a); sum += a.reward; st += achStone(a); }
    SFX.pick(); achMsg(`혈정 +${sum.toLocaleString()}, 혼석 +${st.toLocaleString()} 획득`, true);
  };
  if (navBack() || b === 'back') { SFX.ui(); openLedger(); return; }
  if (b === 'claimAll') return claimAll();
  const one = i => {
    const a = achAt(i);
    if (achClaim(a)) { SFX.pick(); achMsg(`혈정 +${a.reward.toLocaleString()}, 혼석 +${achStone(a).toLocaleString()} 획득`, true); }
    else if (a.unlock && achDone(a)) achMsg(`${josa(CHAR_BY[a.unlock].name, '은', '는')} 캐릭터 화면에서 데려올 수 있습니다.`, true);
    else if (SAVE.ach[a.id]) achMsg('이미 받았습니다.');
    else { SFX.deny(); achMsg('아직 못 채웠습니다.'); }
  };
  const c = u.sel < ACH_ROWS ? 0 : 1, r = u.sel % ACH_ROWS, colN = cc => Math.min(ACH_ROWS, ACH.length - cc * ACH_ROWS);
  if (u.bar >= 0) {
    if (navLeft() || navRight()) u.bar = 1 - u.bar;
    if (navUp()) u.bar = -1;
    else if (navDown()) { u.sel = u.bar * ACH_ROWS; u.bar = -1; }   // wraps to the top row of that side
    else if (navOk()) { if (u.bar === 0) { SFX.ui(); openLedger(); return; } claimAll(); }
  } else {
    if (navUp()) { if (r > 0) u.sel--; else u.bar = c; }   // the top row wraps to the buttons
    if (navDown()) { if (r < colN(c) - 1) u.sel++; else u.bar = c; }
    if (navLeft() || navRight()) { const c2 = 1 - c; u.sel = c2 * ACH_ROWS + Math.min(r, colN(c2) - 1); }
    if (navOk()) one(u.sel);
  }
  const hv = achRowAt(mx, my);
  if (mouseMoved && hv >= 0) { u.sel = hv; u.bar = -1; }
  if (hv >= 0 && okHit('Mouse0') && !b) { u.sel = hv; u.bar = -1; one(hv); }
  if (prev[0] !== u.sel || prev[1] !== u.bar) SFX.hover();
}
// row icons from the existing icon sheet (an empty well per row read as a placeholder: final AI-tell audit, item 27);
// character conditions show the character instead
const ACH_IC = { kill1: 'dmg', kill2: 'exec', combo1: 'comboT', combo2: 'u_comboKeep', bull: 'hunter', pop: 'boom', evo1: 'heat',
  clean: 'armor', boss1: 'u_boss', fastBoss: 'kb', noDash: 'u_march', wave30: 'u_startLv', win: 'rage', curse3: 'u_curse', curse5: 'u_overcrit', chars3: 'u_choices' };
function achIcon(a) {
  ctx.save(); ctx.beginPath(); ctx.rect(8, 7, 32, 32); ctx.clip();
  const c = a.unlock && CHAR_BY[a.unlock];
  if (c) drawIcon('face_' + c.pre.slice(0, -1), '', 24, 23, 32, '#fff');
  else if (ACH_IC[a.id]) drawIcon(ACH_IC[a.id], '', 24, 23, 32, '#fff');
  ctx.restore();
}
function drawAch() {
  const u = achUI;
  if (!u) return;
  u.t += uiDt;
  menuBackdrop(0.8);
  const L = achLive(), done = ACH.filter(a => achDone(a, L)).length, open = achClaimable().length;
  screenHeader('도전 과제', `달성 ${done}/${ACH.length}` + (open ? `, 받을 보상 ${open}개` : ''));
  bloodReadout(W - 48, 76, 32);
  for (let c = 0; c < 2; c++) {
    const n = Math.min(ACH_ROWS, ACH.length - c * ACH_ROWS), x0 = ACH_X[c];
    paper(x0, ACH_TOP, ACH_W, 16 + n * ACH_RH, { flat: !c }); inkOn = true;
    for (let r = 0; r < n; r++) {
      const i = c * ACH_ROWS + r, a = achAt(i), x = x0 + 10, y = ACH_TOP + 12 + r * ACH_RH, w = ACH_W - 20, h = ACH_RH - 4;
      const sel = u.bar < 0 && u.sel === i, got = !!SAVE.ach[a.id], num = achNum(a, L), ok = num >= a.goal;
      // a ledger page: ruled lines between rows (final audit, items 17-18)
      if (r) box(x, y - 4, w, 2, INKED.line);
      if (ok && !got && !a.unlock) box(x, y, w, h - 2, PAL.bone2);
      if (sel) focusRim(x - 2, y - 2, w + 4, h, PAL.blood);
      ctx.save(); ctx.translate(x, y);
      // the row's icon in the well, the same open or done (a mesh over the open ones hid what they were); done, a small
      // check sits on its corner and the name is brighter
      well(6, 5, 36, 36);
      achIcon(a);
      const dim = got || a.unlock && ok;
      if (ok) pixmap('check', 36, 35, 2, dim ? { o: PAL.ink, C: PAL.iron2 } : undefined);
      setFont(12, 700); ptext(a.name, 52, 19, dim ? PAL.bone0 : ok ? PAL.bone2 : PAL.bone, { sh: PAL.ink });
      setFont(12, 400); ptext(a.desc, 52, 37, sel || !dim ? PAL.bone : PAL.bone0);
      // right side: the reward on top; under it the progress bar, a claim tag or '받음'
      setFont(12, 700);
      // character conditions pay no blood: the character's name stands where the reward would
      if (dim) ptext(a.unlock ? `${CHAR_BY[a.unlock].name} 해금` : '받음', w - 10, 28, PAL.bone0, { align: 'right' });
      else if (a.unlock) ptext(`${CHAR_BY[a.unlock].name} 해금`, w - 10, 19, PAL.teal2, { align: 'right' });
      else { const rw = ptext('+' + a.reward.toLocaleString(), w - 10, 19, PAL.bone2, { align: 'right' }); drawBloodIcon(w - 20 - rw, 14, 0.6); ptext(`혼석 +${achStone(a).toLocaleString()}`, w - 38 - rw, 19, PAL.teal2, { align: 'right' }); }
      if (dim) { /* said above */ }
      else if (ok) pill('받기', w - 30, 32, sel ? PAL.blood2 : PAL.blood, 12);
      else if (a.goal > 1) {   // a one-step goal (0/1) gets no bar, only the check once it is done
        const ps = `${num.toLocaleString()}/${a.goal.toLocaleString()}`;
        setFont(12, 400); const pw = ptext(ps, w - 10, 37, PAL.bone0, { align: 'right' });
        const bw = 96, bx = px2(w - 10 - pw - 10 - bw);
        box(bx - 2, 28, bw + 4, 8, PAL.ink2); box(bx, 30, bw, 4, PAL.bone);
        const fw = px2(bw * num / a.goal); if (fw > 0) box(bx, 30, fw, 4, PAL.blood);
      }
      ctx.restore();
    }
    inkOn = false;
  }
  // the claimed amount rises into the blood counter at the top right, one line per claim (rising off the row put it on
  // the row above: final player test, item 12)
  // several claims at once ('모두 받기') show as one sum
  const live = u.fly.filter(f => f.t < 0.9 * 0.85);
  if (live.length) {
    const k = Math.min(...live.map(f => f.t)) / 0.9, sum = live.reduce((a, f) => a + (parseInt(String(f.txt).replace(/[^0-9]/g, '')) || 0), 0);
    setFont(15, 700); ptext('+' + sum.toLocaleString(), W - 48, 112 - px2(ease.out(k) * 8), PAL.candle, { align: 'right', out: PAL.ink });
  }
  uiButton('back', 44, H - 58, 160, 40, '인수인계로', true, null, u.bar === 0);
  uiButton('claimAll', W - 244, H - 58, 200, 40, open ? `모두 받기 (${open})` : '모두 받기', open > 0, null, u.bar === 1);
  if (u.msgT > 0) { setFont(12, 700); ptext(u.msg, W / 2, H - 32, u.good ? PAL.candle : PAL.blood2, { align: 'center', sh: PAL.ink }); }
  else hintRow([['WASD', '이동'], ['Enter', '받기'], ['Esc', '뒤로']], W / 2, H - 38, 11);
}
