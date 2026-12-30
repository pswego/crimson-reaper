"use strict";
// ================================================================ debug panel, auto-play bot, balance simulator
// ` toggles the panel; with it open, B = bot plays, N = x4 speed while the bot plays
const DBG = { on: false, fast: 1, acc: 0, t: 0, hist: [], waves: [] };
const dpsNow = () => DBG.hist.length ? Math.round(DBG.hist.reduce((a, b) => a + b, 0) / DBG.hist.length) : 0;
// react: seconds a boss's shape must have been on the floor before the bot acts on it, miss: share of the shapes it overlooks
const BOT = { on: false, atkT: 0, human: false, thinkT: 0, last: null, react: 0.28, miss: 0.3 };
const botSees = h => h.luck >= BOT.miss && (h.t <= 0 || h.dur - h.t > BOT.react);
// out of the boss's shapes: null when nothing painted is about to reach the bot, else the way to the best spot near by
function botDodge(p) {
  const t0 = haz.length ? hazTime(p.x, p.y, botSees) : Infinity;
  if (t0 > 0.6) return null;
  let best = null, bs = -1e9;
  for (let i = 0; i < 16; i++) for (const r of [50, 100, 170]) {
    const a = i * Math.PI / 8, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r * 0.75;
    if (x < 50 || y < 70 || x > ARENA.w - 50 || y > ARENA.h - 30) continue;
    const s = Math.min(2, hazTime(x, y, botSees)) + 0.3 * Math.min(1, hazTime(p.x + (x - p.x) / 2, p.y + (y - p.y) / 2, botSees)) - r * 0.0022;
    if (s > bs) { bs = s; best = [Math.cos(a), Math.sin(a), r]; }
  }
  return best && { x: best[0], y: best[1], dash: t0 < 0.14 };
}
function botInput(dt) {
  for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) keys[k] = false;
  if (state === 'levelup' && lvUI && lvUI.picked < 0 && lvUI.t > 0.55) {
    // take the highest rarity, prefer skills while slots are open
    let bi = 0, bs = -1;
    lvUI.cards.forEach((k, i) => { const sc = k.r * 2 + (k.kind === 'skill' ? 1.5 : 0) + Math.random(); if (sc > bs) { bs = sc; bi = i; } });
    pressed['Digit' + (bi + 1)] = true; return;
  }
  if (state === 'chest') { if (chestUI && chestUI.t > CHEST.lock) pressed.Enter = true; return; }
  if (state === 'area') return areaBot();
  if (state !== 'play') return;
  if (BOT.human) {
    // re-decide every 0.22s and hold that input in between, like a person's reaction time
    BOT.thinkT -= dt;
    if (BOT.thinkT > 0 && BOT.last) { for (const k in BOT.last) keys[k] = BOT.last[k]; if (BOT.last.atk && Math.random() < 0.5) pressed.KeyJ = true; return; }
    BOT.thinkT = 0.22;
  }
  const p = P;
  let nearest = null, nd = 1e9, crowd = 0, mid = 0, tx = 0, ty = 0;
  for (const e of enemies) {
    if (e.dead || e.spawnT > 0.2) continue;
    const dx = e.x - p.x, dy = (e.y - p.y) * 1.4, d = Math.hypot(dx, dy) - e.r;
    if (d < nd) { nd = d; nearest = e; }
    if (d < 110) crowd += e.armor ? 3 : e.elite ? 2 : 1;
    if (d < 260) mid++;
    if (d < 320) { const w = (e.armor ? 3 : 1) / Math.max(40, d) ** 2; tx -= dx * w; ty -= dy * w; }
  }
  if (!BOT.human) for (const pr of projs) { const dx = pr.x - p.x, dy = (pr.y - p.y) * 1.4, d = Math.hypot(dx, dy); if (d < 160) { const w = 2 / Math.max(30, d) ** 2; tx -= dx * w; ty -= dy * w; } }
  let mx2 = 0, my2 = 0;
  // hurt: keep away from a crowd, but not for ever. Without the limit a hurt bot circled the last brute until the time ran out
  const hurt = p.hp < p.maxHp * 0.35;
  if (!hurt || BOT.fleeW !== wave) { BOT.fleeT = 0; BOT.fleeW = wave; } else BOT.fleeT += dt;
  const low = hurt && BOT.fleeT < 25;
  if (p.gauge >= 100 && mid >= 6) pressed.KeyL = true;
  const tl = Math.hypot(tx, ty) || 1;
  let atk = false;
  if ((crowd >= (BOT.human ? 9 : 6) || low && crowd >= (BOT.human ? 5 : 3)) && p.dashCd <= 0 && (!BOT.human || Math.random() < 0.6)) { mx2 = tx / tl; my2 = ty / tl; pressed.KeyK = true; }
  else if (nearest && nd < (p.shoots ? boltReach() * 0.75 : 120) && !(low && crowd >= 3)) {
    if (p.shoots && nd < 230) { mx2 = tx / tl; my2 = ty / tl; }
    BOT.atkT -= dt;
    if (BOT.atkT <= 0) { pressed.KeyJ = true; BOT.atkT = 0.1; } atk = true;
  } else {
    const orb = p.hp < p.maxHp * 0.6 && orbs.find(o => Math.hypot(o.x - p.x, o.y - p.y) < 500);
    const ch = chests[0];
    let gx, gy;
    if (ch) { gx = ch.x; gy = ch.y; } else if (orb) { gx = orb.x; gy = orb.y; } else if (nearest) { gx = nearest.x; gy = nearest.y; } else { gx = ARENA.w / 2; gy = ARENA.h / 2; }
    const dx = gx - p.x, dy = gy - p.y, l = Math.hypot(dx, dy) || 1;
    mx2 = dx / l + tx / tl * (low ? 1.2 : 0.5); my2 = dy / l + ty / tl * (low ? 1.2 : 0.5);
  }
  const dg = botDodge(p);
  if (dg) {
    delete pressed.KeyJ; atk = false; mx2 = dg.x; my2 = dg.y; if (dg.dash && p.dashCd <= 0) pressed.KeyK = true;
    keys.KeyD = mx2 > 0.38; keys.KeyA = mx2 < -0.38; keys.KeyS = my2 > 0.38; keys.KeyW = my2 < -0.38; BOT.last = null; return;
  }
  // stay off the walls
  const m = mid >= 4 ? 180 : 0;   // with few enemies left, chase them into corners
  if (p.x < m) mx2 += 1; if (p.x > ARENA.w - m) mx2 -= 1;
  if (p.y < m) my2 += 1; if (p.y > ARENA.h - m) my2 -= 1;
  const l = Math.hypot(mx2, my2);
  if (l > 0.2) { mx2 /= l; my2 /= l; keys.KeyD = mx2 > 0.38; keys.KeyA = mx2 < -0.38; keys.KeyS = my2 > 0.38; keys.KeyW = my2 < -0.38; }
  BOT.last = { KeyW: keys.KeyW, KeyA: keys.KeyA, KeyS: keys.KeyS, KeyD: keys.KeyD, atk };
}
// one headless run with the bot; meta = save object to play with (its blood / bests are updated like a real run).
// After the last boss the bot settles (simRun.cont = true: it carries on into the endless waves).
// win: the run was won, winT: play time at the win, fbT: seconds the last boss took
function simRun(meta, maxT = 1500, dt = 1 / 30) {
  const keep = SAVE, keepState = state;
  SIM = true; SAVE = meta;
  resetGame(); state = 'play'; time = 0; DBG.waves = []; DBG.hist = []; DBG.acc = 0;
  run.go = true;   // the first-run wait for a key press (05_enemies.js FIRST_KEYS) is for people
  let t = 0;
  try {
    while (t < maxT && state !== 'over') {
      if (state === 'win') winGo(simRun.cont ? 'cont' : 'settle');
      botInput(dt); tick(dt);
      for (const k in pressed) delete pressed[k];
      t += dt;
    }
    if (simRun.cont && state !== 'over') buildTally();   // out of time in the endless waves: a player settles, he does not walk off unpaid
  } finally { SIM = false; SAVE = keep; }
  for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) keys[k] = false;
  const r = { wave, t: Math.round(t), lv: P.lv, kills, blood: tally ? tally.total : 0, win: !!run.win, winT: Math.round(run.winT || 0), fbT: run.fbT || 0, fbIn: run.fbT0 ? Math.round(runClock - run.fbT0) : 0, waves: DBG.waves.map(w => [w.w, Math.round(w.t), w.lv]),
    // a run that ran out of time: what was left on the field (a wave that never ends shows up here)
    stall: t >= maxT ? { state, waveState, toSpawn, chests: chests.length, P: [P.x | 0, P.y | 0, P.state], en: enemies.filter(e => !e.dead).slice(0, 8).map(e => [e.type, e.x | 0, e.y | 0, e.hp | 0, e.state, e.wkind || '']) } : null };
  resetGame(); state = keepState === 'play' ? 'title' : keepState;
  return r;
}
// spend blood like a player would: cheapest useful upgrade first
function simShop(meta) {
  const keep = SAVE; SAVE = meta;
  try {
    // achievement blood first (10b_achieve.js), as a player would collect it on the list screen
    if (typeof ACH !== 'undefined') { achSaveInit(); for (const a of achClaimable()) { meta.blood += a.reward; if (simWpn) gachaSave().gems += achStone(a); meta.ach[a.id] = 1; } }
    for (;;) {
      const c = UPG.filter(u => !u.free && rk(u.id) < u.max && !upLocked(u) && upPrice(u, rk(u.id)) <= meta.blood)
        .sort((a, b) => upPrice(a, rk(a.id)) - upPrice(b, rk(b.id)))[0];
      if (!c) break;
      meta.blood -= upPrice(c, rk(c.id)); meta.up[c.id] = rk(c.id) + 1;
    }
  } finally { SAVE = keep; }
}
// N runs in a row from a fresh save, shopping between runs; returns the death wave of each run
function simCampaign(n, maxT) {
  const meta = defSave(), out = [];
  for (let i = 0; i < n; i++) {
    const r = simRun(meta, maxT);
    simShop(meta);
    out.push({ run: i + 1, wave: r.wave, lv: r.lv, t: r.t, blood: r.blood, win: r.win, winT: r.winT, fbT: r.fbT, spent: Object.values(meta.up).reduce((a, b) => a + b, 0) });
  }
  return { out, meta };
}
// the whole game as a player lives it: a run with the best weapon owned, then the shop, every ten-pull the purse allows,
// the errands and the fusion. first = the run each grade was first drawn in, leap = how far above the old best it was
function simGacha(n, maxT = 1500, meta = null) {   // meta: go on from the save an earlier call returned
  const out = [], first = {}, leap = {}; if (!meta) { meta = defSave(); meta.gacha = { gems: GIFT_GEMS, gift: 1 }; }
  simWpn = true; simRun.cont = true;
  try {
    for (let i = 1; i <= n; i++) {
      const keep = SAVE; SAVE = meta; SIM = true;
      const s = gachaSave(); s.eq = WEAPONS.filter(w => s.owned[w.id]).sort((a, b) => b.g - a.g || refineOf(b.id) - refineOf(a.id))[0].id;
      const g0 = WPN_BY[s.eq].g, gem0 = s.gems; SAVE = keep; SIM = false;
      const r = simRun(meta, maxT); simShop(meta);
      SAVE = meta; SIM = true; let pulls = 0; const inc = s.gems - gem0;
      try {
        s.afk = Date.now() - 2 * 3600000; if (meta.totals.runs % 4 === 1) { s.day = 0; dayGift(); }   // four runs a day, two hours apart
        rewardClaimAll(); while (s.medal > 0) paperTear(paperBoard().findIndex(v => v >= 0));
        const note = o => { const b = bestOwned(); for (const c of o) if (first[c.g] == null && c.g > 1) first[c.g] = i; return b; };
        note(doPulls(freeN())); s.freeN = (s.freeN || 0) + 1;
        while (s.gems >= PULL10_COST && pulls < 6000) {
          const b0 = bestOwned(), l0 = myLv(); s.gems -= PULL10_COST; note(doPulls(PACK[10])); pulls += PACK[10];
          for (let l = l0 + 1; l <= myLv(); l++) s.gems += lvGift(l);
          const d = bestOwned() - b0; if (d > 0) leap[d] = (leap[d] || 0) + 1;
        }
        const b1 = bestOwned(); note(fuseAll()); if (bestOwned() > b1) leap.fuse = (leap.fuse || 0) + 1;
      } finally { SAVE = keep; SIM = false; }
      out.push({ i, g: g0, wave: r.wave, t: r.t, win: r.win, inc, pulls, best: WPN_BY[s.eq] ? Math.max(...WEAPONS.map(w => s.owned[w.id] ? w.g : 0)) : 0, lv: LV_PULLS.filter(v => s.xp >= v).length });
    }
  } finally { simWpn = false; simRun.cont = false; }
  return { out, first, leap, meta };
}
function drawDebug() {
  if (!DBG.on) return;
  const x = W - 300, y = 150, rows = DBG.waves.slice(-12);
  ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(x, y, 280, 200 + rows.length * 18);
  ctx.strokeStyle = 'rgba(255,80,110,0.5)'; ctx.strokeRect(x + 0.5, y + 0.5, 279, 199 + rows.length * 18);
  const mm = t => `${(t / 60) | 0}:${String((t % 60) | 0).padStart(2, '0')}`;
  const alive = enemies.reduce((n, e) => n + (e.dead ? 0 : 1), 0);
  const L = [
    ['디버그', '` 닫기'],
    ['초당 피해', dpsNow().toLocaleString()],
    ['판 길이', mm(time)],
    ['레벨 / 경험치', `${P.lv} / ${Math.floor(P.xp)}/${needXp(P.lv)}`],
    ['적 체력 배율', '×' + hpCurve(wave).toFixed(2)],
    ['살아있는 적 / 남은 적', `${alive} / ${toSpawn}`],
    ['분당 처치', time > 5 ? Math.round(kills / time * 60) : 0],
    ['봇 [B] / 속도 [N]', `${BOT.on ? '켜짐' : '꺼짐'} / ×${BOT.on ? DBG.fast : 1}`],
  ];
  L.forEach(([a, b], i) => { text(a, x + 12, y + 22 + i * 20, 13, i ? '#c9a7b4' : '#ff5577', 'left', 800, 0); text(String(b), x + 268, y + 22 + i * 20, 13, '#ffffff', 'right', 800, 0); });
  text('웨이브   도달 시각   레벨   체력   초당 피해', x + 12, y + 190, 12, '#ff8fa6', 'left', 800, 0);
  rows.forEach((r, i) => text(`W${String(r.w).padEnd(4)}  ${mm(r.t).padStart(6)}   Lv${String(r.lv).padEnd(3)}  ${String(r.hp).padStart(3)}  ${r.dps}`, x + 12, y + 210 + i * 18, 12, '#e0d0d6', 'left', 700, 0));
}
