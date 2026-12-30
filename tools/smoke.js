// opens what a player can open and fails on any page error or a frame loop that stopped: node tools/smoke.js (env PORT, 8765)
// - every grade out of the altar, through its splash (2026-12-28: one missing name froze every pull of conan and up, and no check drew it)
// - every weapon in a fight with every skill, every hero with his ability set off, the boss waves, the endless waves and their bosses, the places and house rules, the menus, the attack key held down, an old page that finds the new version, the owner's setup screen. About 40 s; run it before a push
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), errs = [], url = `http://localhost:${process.env.PORT || 8765}/index.html`;
  const open = async tag => {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.tag = tag;
    p.on('pageerror', e => { const m = `${p.tag}: ${e.message}`; if (!errs.includes(m)) errs.push(m); });
    await p.goto(url); await p.waitForFunction(() => typeof ready !== 'undefined' && ready); await p.evaluate(() => { persist = () => {}; }); return p;
  };
  const alive = async p => { const t = await p.evaluate(() => { window.__n = window.__n || 0; const o = render; if (!render.w) { render = (...a) => { window.__n++; return o(...a); }; render.w = 1; } return window.__n; }); await p.waitForTimeout(250); if (await p.evaluate(() => window.__n) === t) errs.push(p.tag + ': the frame loop stopped'); };
  const splash = async p => {
    const n = await p.evaluate(() => GRADES.length);
    for (let g = 0; g < n; g++) {
      p.tag = 'altar ' + await p.evaluate(g => {
        SAVE.gacha = null; const s = gachaSave(); s.xp = LV_PULLS.at(-1); s.gems = 1e6; s.owned = { reaper: 1, [WEAPONS.find(w => w.g === Math.max(0, g - 1)).id]: 1 };
        openGacha(); const o = rollGrade; rollGrade = () => g; try { startPull(g % 2 ? 10 : 100); } finally { rollGrade = o; } return GRADES[g].id;
      }, g);
      const top = await p.evaluate(g => g >= G_NEW, g);
      if (top) { await p.waitForFunction(() => gUI.splash && gUI.splash.boom && gUI.splash.t > 0.8, null, { timeout: 15000 }).catch(() => errs.push(p.tag + ': no splash')); }
      else { await p.evaluate(() => { pressed.Escape = true; }); await p.waitForTimeout(400); }
      await alive(p);
    }
  };
  const fights = async (p, k, n) => {
    const ids = await p.evaluate(() => WEAPONS.map(w => w.id)), waves = [3, 5, 8, 10, 13, 15, 20, 25, 30, 35];
    for (let i = k; i < ids.length; i += n) {
      p.tag = `${ids[i]}, hero ${i % 10}, wave ${waves[i % waves.length]}`;
      await p.evaluate(([id, w, i]) => { gachaSave().owned = { reaper: 1, [id]: 1 }; SAVE.gacha.eq = id; const c = CHARS[i % CHARS.length].id; SAVE.chars[c] = true; SAVE.char = c; resetGame(); state = 'play'; wave = w - 1; nextWave(); if (w > 20) waveT = END.rage - 1; P.gauge = 100; BOT.on = true; DBG.fast = 4;
        SKILLS.forEach((s, j) => { P.sk[s.id] = { lv: 5, evo: (w + j) % 2 > 0 }; P.skOrder.push(s.id); });   // every skill, every other one evolved
      }, [ids[i], waves[i % waves.length], i]);
      for (let t = 0; t < 8; t++) { await p.waitForTimeout(220); await p.evaluate(() => { P.hp = P.maxHp; P.hm = P.char === 'knight' ? 2 : 999; if (P.dice) P.dice.fill(6); if (state === 'play') hurtPlayer(P.char === 'berserker' && P.endWave !== wave ? 9999 : 1, P.x + 9); P.hp = P.maxHp; if (state !== 'play' && lvUI) pressed.Enter = true; }); }
      await alive(p);
    }
    await p.evaluate(() => { BOT.on = false; });
  };
  const menus = async p => {
    // every screen offers its way back to a mouse or a finger (2026-12-29: the hero screen's buttons were drawn at NaN)
    for (const [tag, f] of [['heroes', () => openChars()], ['shop', () => openShop('title')], ['options', () => openOptions('title')], ['achievements', () => openAch()], ['account', () => openAcct()], ['armory', () => openArmory()], ['summon', () => openGacha()], ['arcade', () => openArcade()]]) {
      p.tag = tag; await p.evaluate(f); await p.waitForTimeout(250);
      const bad = await p.evaluate(() => { const o = uiBtns.filter(b => !(b.x >= 0 && b.y >= 0 && b.x + b.w <= W && b.y + b.h <= H)).map(b => b.id); if (!uiBtns.some(b => b.id === 'back' && b.on)) o.push('no way back'); return o; });
      if (bad.length) errs.push(`${tag}: buttons off the screen: ${bad.slice(0, 5).join(', ')}`);
    }
    for (const [tag, f] of [['armory', () => openArmory()], ['summon', () => openGacha()], ['arcade', () => openArcade()], ['title', () => toTitle()]]) { p.tag = tag; await p.evaluate(f); await p.waitForTimeout(250); for (const k of ['KeyS', 'KeyD', 'KeyA', 'KeyW']) { await p.keyboard.press(k); await p.waitForTimeout(60); } await alive(p); }
    for (let i = 0; i < 9; i++) { p.tag = `title item ${i}`; await p.evaluate(i => { toTitle(); titleUI.sel = i % titleItems().length; }, i); await p.keyboard.press('Enter'); await p.waitForTimeout(350); await alive(p); await p.keyboard.press('Escape'); await p.waitForTimeout(150); }
  };
  // held down, the key, the mouse button and the touch button all keep the swings coming; the letters without their 3rd swing never pause
  // a page that goes away in the middle of a run pays that run on the next visit, once; a run that ended pays nothing more
  const keep = async p => {
    p.tag = 'leaving a run'; const look = () => p.evaluate(() => [SAVE.blood, SAVE.totals.runs, SAVE.best.wave, gachaSave().gems > 0, Array.isArray(gachaSave().quest)].join());
    const back = async () => { await p.reload(); await p.waitForFunction(() => typeof ready !== 'undefined' && ready && state === 'title'); return look(); };
    await p.reload(); await p.waitForFunction(() => typeof ready !== 'undefined' && ready);
    const play = () => p.evaluate(() => { startRun(); run.go = true; wave = 6; score = 5400; kills = 140; run.bossKills = 1; });
    await play(); const a = await back(), b = await back(), n = +a.split(',')[0];
    if (!(n > 200) || !a.endsWith(',1,6,true,true')) errs.push('a reload in wave 6 left ' + a);
    if (a !== b) errs.push(`a second reload changed ${a} to ${b}`);
    await play(); await p.evaluate(() => { P.hp = 0; gameOver(); }); const c = await look(), d = await back(); if (c !== d) errs.push(`a reload after a death changed ${c} to ${d}`);
  };
  const hold = async p => {
    for (const [by, off, id, most] of [['KeyJ', false, 'reaper', 1], ['mouse', false, 'cqc', 0.8], ['touch', false, 'reaper', 1], ['KeyJ', true, 'dawnUmbrella', 0.3]]) {
      p.tag = `holding ${by} with ${id}`;
      await p.evaluate(([id, off]) => { gachaSave().owned = { reaper: 1, [id]: 1 }; SAVE.gacha.eq = id; SAVE.opt.fin3off = off; startRun(); run.go = true; P.inv = 99; updateWaves = () => {}; enemies = []; window.__s = []; if (!startAttack.w) { const o = startAttack; startAttack = (...a) => { window.__s.push(time); return o(...a); }; startAttack.w = 1; } }, [id, off]);
      const at = await p.evaluate(() => { const c = cv.getBoundingClientRect(); return [c.left + TBTN[0].x / W * c.width, c.top + TBTN[0].y / H * c.height]; }), touch = k => p.evaluate(([k, [x, y]]) => { const t = new Touch({ identifier: 7, target: cv, clientX: x, clientY: y }); cv.dispatchEvent(new TouchEvent(k, { changedTouches: [t], touches: k === 'touchend' ? [] : [t], bubbles: true, cancelable: true })); }, [k, at]);
      if (by === 'mouse') { await p.mouse.move(640, 300); await p.mouse.down(); } else if (by === 'touch') await touch('touchstart'); else await p.keyboard.down(by);
      const t0 = await p.evaluate(() => time); await p.waitForFunction(t => time > t + 2.2, t0, { timeout: 20000 });   // the game's own seconds: a busy computer runs it slower
      if (by === 'mouse') await p.mouse.up(); else if (by === 'touch') await touch('touchend'); else await p.keyboard.up(by);
      const s = await p.evaluate(() => { const t = window.__s, o = [t.length, Math.max(...t.slice(1).map((v, i) => v - t[i]))]; window.__s = []; return o; }); await p.waitForTimeout(700); const after = await p.evaluate(() => window.__s.length);
      if (s[0] < 5 || s[1] > most || after > 1) errs.push(`${p.tag}: ${s[0]} swings, longest pause ${s[1].toFixed(2)} s, ${after} after letting go`);
    }
  };
  // the owner's account past wave 1: the setup screen by mouse and by keys, what it says is what the run starts with, and the way back to it
  const setup = async p => {
    const frames = n => p.evaluate(async n => { while (n-- > 0 || GATE.t > 0) await new Promise(requestAnimationFrame); }, n);   // counted in frames: this page shares the machine with five others
    const at = async id => { const r = await p.evaluate(id => { const b = uiBtns.find(b => b.id === id && b.on), c = cv.getBoundingClientRect(), k = /^s[kt]:/.test(id) ? 20 : 0; return b && [c.left + (b.x + (k || b.w / 2)) / W * c.width, c.top + (b.y + (k || b.h / 2)) / H * c.height]; }, id); if (!r) return errs.push('setup: no button ' + id); await p.mouse.click(...r); await frames(3); };
    const key = async (...k) => { for (const c of k) { await p.keyboard.press(c); await frames(3); } }, is = (n, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) errs.push(`setup, ${n}: ${JSON.stringify(a)}, not ${JSON.stringify(b)}`); };
    p.tag = 'setup'; await p.evaluate(() => { OPEN_ALL = true; openAll(); SAVE.startWave = 30; toTitle(); titleUI.sel = 0; }); await frames(5); await key('Enter');
    for (const id of ['sk:venom', 'sk+:wave', 'sk+:wave', 'sk+:bolt', 'sk-:bolt', 'num:5', 'st:dmg', 'rar:0', 'num:1', 'st+:dmg', 'st+:crit', 'st-:crit', 'wave:10', 'wave:-1', 'lv:10', 'lv:1', 'hero:1', 'wpn:-1', 'wpn:-1', 'wpn:-1']) await at(id);
    const run = () => p.evaluate(() => [state, wave, P.lv, pendingLv, P.sk, P.cnt, P.char === SAVE.char, WPN.def.id === gachaSave().eq, run.free]), want = await p.evaluate(() => [estLevel(39) + rk('startLv') + 11, WEAPONS.at(-1).id === gachaSave().eq]); is('last weapon', want[1], true);
    await key('ArrowDown', 'ArrowUp'); await at('start'); const first = await run(); is('the run', first, ['play', 39, want[0], 0, { wave: { lv: 2, evo: false }, venom: { lv: 5, evo: true } }, { dmg: 6 }, true, true, true]);
    await p.evaluate(() => { P.inv = 99; openPause(); }); await frames(5); await key('ArrowDown', 'Enter'); is('from the pause', await p.evaluate(() => [state, TEST.from]), ['test', 'paused']);
    await key('ArrowUp', 'Enter', 'Escape'); is('back to the same run', await p.evaluate(() => [state, P.cnt]), ['paused', { dmg: 6 }]);
    await p.evaluate(() => { state = 'play'; P.revives = 0; P.hp = 0; gameOver(); tally.t = tally.end; overGo('retry'); }); is('again', (await run()).slice(0, 4), first.slice(0, 4)); await p.evaluate(() => { openTest('title'); testGo('evoAll'); testGo('fill'); testGo('none'); testGo('start'); }); is('empty', (await run()).slice(3, 6), [0, {}, {}]);
    is('ledger names', await p.evaluate(() => { openTest('title'); testGo('none'); testGo('nm:100'); testGo('sk:ledger'); testGo('nm:100'); testGo('start'); const a = [run.names, ledgerMul() > 70]; openTest('title'); testGo('none'); testGo('start'); return [...a, run.names || 0]; }), [200, true, 0]);
    // the second page: a place, relics, a fusion, all of it and none of it
    await p.evaluate(() => { openTest('title'); testGo('none'); }); await frames(5); for (const id of ['page:1', 'ar:clock', 'rel:hook', 'rel:h_knight', 'rel:hook', 'rel:pins', 'fus:door']) await at(id); await key('ArrowUp', 'ArrowUp', 'ArrowDown'); await at('start');
    const keep = () => p.evaluate(() => [state, run.area, P.relOrder, Object.keys(P.fus), P.skOrder, Object.keys(P.sk).length]); is('places and relics', await keep(), ['play', 'clock', ['h_knight', 'pins'], ['door'], ['scythe'], 2]);
    await p.evaluate(() => { openTest('title'); testGo('relAll'); testGo('fusAll'); testGo('start'); for (let i = 0; i < 90; i++) { P.inv = 9; pendingLv = 0; tick(1 / 30); render(); } }); is('all of it', (await keep()).map(v => v.length || v), ['play'.length, 5, 20, 6, 6, 12]); await p.evaluate(() => { openTest('title'); testGo('none'); testGo('start'); }); is('none of it', (await keep()).slice(2), [[], [], [], 0]);
    // the last wave that can be picked, a boss wave: with HP past 2^53 the boss has to go through his phases all the same (he could not be killed from wave 115 on)
    is('wave 150', await p.evaluate(() => { openTest('title'); for (let i = 0; i < 4; i++) testGo('wave:50'); testGo('start'); const e = boss, n = (e.bt.ph || KNIGHT.ph).length; for (let i = 0; i <= n; i++) { e.roar = 0; e.open = 0; damageEnemy(e, { dmg: 1e25, kb: 0, radius: 1, skill: true, raw: true }); if (!e.dead) bossTick(e, 0, 1, 0); } return [state, wave, e.dead]; }), ['play', 150, true]);
    is('wave 1 as ever', await p.evaluate(() => { SAVE.startWave = 1; toTitle(); titleGo('start'); return [state, run.test, pendingLv > 0]; }), ['play', false, true]); await alive(p);
  };
  // the endless waves' bosses (05c_elders.js): each of the ten through all phases with every move of his, the look in the wave before, the
  // successor, the three in one fight, the send-off, and the window every 25 waves
  const elders = async (p, k, n) => {
    const list = await p.evaluate(() => [...ELDERS.map((t, i) => [t.hero, 25, i]), ['heir', 50, 0], ['audit', 75, 0], ['party', 100, 0], ['party', 150, 0], ['again', 95, 0]]);
    for (let i = k; i < list.length; i += n) {
      const [id, w, j] = list[i]; p.tag = `boss of wave ${w}, ${id}`;
      const err = await p.evaluate(([id, w, j]) => {
        const out = []; SAVE.gacha = null; SAVE.chars = Object.fromEntries(CHARS.map(c => [c.id, true])); SAVE.char = id === 'dancer' ? 'reaper' : 'dancer'; startRun(); run.go = true; run.win = true; if (ELDER_BY[id]) run.deck = [id, ...elderDeck().filter(h => h !== id)];
        SKILLS.slice(j, j + 6).forEach((s, q) => { P.sk[s.id] = { lv: 5 - q % 5, evo: false }; P.skOrder.push(s.id); }); wave = w - 2; nextWave(); run.nickDue = false; waveT = GUEST.at; const step = (n, d = 1 / 30) => { for (let q = 0; q < n; q++) { P.hp = P.maxHp = 1e12; pendingLv = 0; tick(d); if (q % 15 === 0) render(); } };
        toSpawn = 0; enemies = enemies.filter(e => (e.x += 900, true)).slice(0, 1); step(40); if (w !== 50 && w !== 75 && run.guestW !== w - 1) out.push('nobody looked in'); step(120); if (guest) out.push('the guest stayed');
        enemies = []; chests = []; haz = []; wave = w - 1; boss = null; nextWave(); toSpawn = 0; updateWaves = () => {}; P.sk = {}; P.skOrder = []; const e = boss, T = e.bt, N = (T.ph || KNIGHT.ph).length; if (!e.bt.hero && w !== 75) out.push('no hero'); let seen = new Set(), names = new Set(), sum = 0;
        for (let ph = 0; ph <= N; ph++) {
          if (e.phase !== ph && ph) out.push(`phase ${e.phase}, not ${ph}`); names.add(e.bt.name);
          damageEnemy(e, { dmg: e.maxHp * 9, kb: 0, radius: 1, skill: true, raw: true }); if (e.dead) out.push('fell before the first move of phase ' + ph);
          for (let q = 0; q < 330 && e.open && !e.dead; q++) { P.x = e.x + 150; P.y = e.y + 10; step(1); seen.add(e.move); } if (e.open) out.push('still held');
          e.roar = 0; for (const m in e.bt.kit) if (!seen.has(m)) { haz = []; e.busy = 0; bossMove(e, m); step(100); seen.add(m); }
          e.roar = 0; e.hp = Math.min(e.hp, e.maxHp); if (e.dead) out.push('dead in phase ' + ph); damageEnemy(e, { dmg: e.maxHp * 9, kb: 0, radius: 1, skill: true, raw: true }); if (e.standT != null) for (let q = 0; q < 200 && !e.dead; q++) step(1); else step(12);
          if (T.stand && ph === N) for (let q = 0; q < 300 && !e.dead; q++) step(1);
        }
        if (!e.dead) out.push('he does not fall'); if (T.relay && names.size !== N + 1) out.push(`${names.size} people of ${N + 1}`); if (T.stand && !e.stood) out.push('no last stand');
        chests = []; step(200); const o = state; if (w % 25 === 0 ? o !== 'win' : o === 'win') out.push('window: ' + o); render(); if (o === 'win') { winGo('cont'); step(5); } P.gaveUp = false; P.revives = 0; P.hp = 0; gameOver(); render(); if (!(tally.total > 0)) out.push('tally ' + tally.total); return out;
      }, [id, w, j]);
      for (const m of err) errs.push(`${p.tag}: ${m}`);
      await p.reload(); await p.waitForFunction(() => typeof ready !== 'undefined' && ready); await p.evaluate(() => { persist = () => {}; });
    }
  };
  // the place after a boss chest, every place and house rule in force, the card of the place at every level-up
  const areas = async p => {
    const err = await p.evaluate(() => {
      const out = [], step = (n, d = 1 / 30) => { for (let q = 0; q < n; q++) { P.hp = P.maxHp; pendingLv = 0; tick(d); for (const k in pressed) delete pressed[k]; if (q % 30 === 0) render(); } };
      SAVE.gacha = null; startRun(); run.go = true; wave = 4; nextWave(); toSpawn = 0; damageEnemy(boss, { dmg: 1, kb: 0, radius: 1, skill: true }); for (let q = 0; q < 9 && boss; q++) { const e = boss; e.roar = 0; e.open = 0; e.busy = 9; e.opened = 9; damageEnemy(e, { dmg: e.maxHp * 9, kb: 0, radius: 1, skill: true, raw: true }); step(40); }
      if (boss) out.push('the first boss stands'); enemies = []; step(60); P.x = chests[0] ? chests[0].x : 0; P.y = chests[0] ? chests[0].y : 0; step(30); if (state !== 'chest') out.push('no chest: ' + state);
      for (let q = 0; q < 400 && state === 'chest'; q++) { GATE.t = 0; GATE.held = {}; if (q % 20 === 19) pressed.Enter = true; step(1); } for (let q = 0; q < 150 && state !== 'area'; q++) step(1); if (state !== 'area') return [...out, 'no place to pick: ' + state];
      if (areaUI.opts.length !== 2 || areaUI.opts[0].a === areaUI.opts[1].a) out.push('not two places'); const want = areaUI.opts[1].a.id; step(20); pressed.Digit2 = true; step(1); step(30);
      if (state !== 'play' || run.area !== want) out.push(`picked ${want}, in ${run.area}, ${state}`); if (wave !== 5 || enemies.some(e => !e.dead)) out.push('the wave went on without waiting');
      for (let i = 0; i < 60; i++) { const c = rollCards(3); if (c.filter(k => k.here).length !== 1 || new Set(c.map(k => k.c.id)).size !== 3) { out.push('no card of the place'); break; } }
      for (const r of [...AREAS.map(a => [a.id, '']), ...RULES.map(r => ['files', r.id])]) { areaSet(...r); wave = r[1] ? 21 : 8; enemies = []; nextWave(); waveT = r[1] ? 30 : 0; for (let q = 0; q < 12; q++) spawnCluster(); for (const v of Object.values(AR)) if (!(v >= 0)) out.push('rule ' + r); step(60); enemies.forEach(e => damageEnemy(e, { dmg: 1e12, kb: 0, radius: 1, skill: true })); step(40); }
      wave = 25; waveState = 'clear'; banner = null; run.areaDue = 1; state = 'play'; step(1); if (state !== 'area' || !areaUI.opts.every(o => o.r)) out.push('no house rule'); step(3); resetGame(); if (AR !== AR0 && JSON.stringify(AR) !== JSON.stringify(AR0) || run.area) out.push('the rule outlives the run');
      return out;
    });
    for (const m of err) errs.push('areas: ' + m); await alive(p);
  };
  // the elites with a name (05d_nicks.js): each does his trick, falls and leaves his gift; every relic and habit (07c_relics.js) in use
  const nicks = async p => {
    const err = await p.evaluate(() => {
      const out = [], step = (n, d = 1 / 30) => { for (let q = 0; q < n; q++) { P.hp = Math.min(P.hp, P.maxHp); if (P.hp < 50) P.hp = P.maxHp; pendingLv = 0; tick(d); for (const k in pressed) delete pressed[k]; if (q % 15 === 0) render(); } };
      const start = w => { startRun(); run.go = true; areaSet('meat'); P.sk = { wave: { lv: 4 } }; P.skOrder = ['wave']; wave = w - 1; nextWave(); waveT = NICK.at; }, kill = e => { e.roar = 0; damageEnemy(e, { dmg: e.maxHp * 9, kb: 0, radius: 1, skill: true, raw: true }); };
      SAVE.gacha = null;
      for (const n of NICKS) for (const w of [7, 9]) {
        start(w); const was = nickPick; nickPick = () => n; step(2); nickPick = was; const e = enemies.find(q => q.nick); if (!e || e.nick !== n) { out.push('nobody came: ' + n.id); continue; }
        enemies = [e]; toSpawn = 0; e.x = P.x + 90; e.y = P.y + 20; e.stun = 0; let shapes = 0; for (let q = 0; q < 20; q++) { e.x = P.x + 90; step(6); shapes += haz.length; } if (NICK_ACT[n.id].cast && !shapes) out.push('no trick: ' + n.id);
        if (waveState !== 'fight') out.push('the wave ended with him standing'); kill(e); if (n.id === 'stay') { if (e.dead) out.push('he did not get up'); step(60); kill(e); } if (!e.dead) out.push('he does not fall: ' + n.id);
        const c0 = P.cnt.comboT || 0, r0 = P.relOrder.length; step(90); if (w === 7 ? (P.cnt.comboT || 0) <= c0 && !Object.keys(P.cnt).length : P.relOrder.length !== r0 + 1) out.push(`no gift from ${n.id} in wave ${w}`); if (gifts.length) out.push('the gift lies there');
      }
      start(12); for (const k of [...RELICS, ...HABITS]) relicTake(k); P.maxHp = 1e6; P.hp = 5e5; P.sk = { wound: { lv: 3 }, brand: { lv: 3 }, grudge: { lv: 3 } }; P.skOrder = Object.keys(P.sk);
      for (let q = 0; q < 900; q++) { keys.KeyJ = true; if (q % 40 === 0) pressed.KeyK = true; if (q % 200 === 100) { P.spcCd = 0; pressed.KeyL = true; } if (q % 30 === 0) { healP(9); for (let i = 0; i < 4; i++) { const e = spawnEnemy('ghoul', P.x + rand(-140, 140), P.y + rand(-90, 90)); e.spawnT = 0; } } P.inv = q % 300 < 280 ? 1 : 0; step(1, 1 / 60); }
      keys.KeyJ = false; if (P.relOrder.length !== 20) out.push(P.relOrder.length + ' things of 20'); if (!dmgRows(20).rows.some(r => r.name === '유품과 버릇')) out.push('the relics did nothing');
      state = 'paused'; render(); state = 'play'; resetGame(); if (P.relOrder.length || gifts.length || nickHaste) out.push('relics outlived the run');
      return out;
    });
    for (const m of err) errs.push('named elites: ' + m); await alive(p);
  };
  // the fusions (07d_fusions.js): the chest evolves, then fuses; the slot is free and both skills go on; every pair in a fight
  const fusions = async p => {
    const err = await p.evaluate(() => {
      const out = [], step = (n, d = 1 / 60) => { for (let q = 0; q < n; q++) { P.hp = P.maxHp; pendingLv = 0; tick(d); for (const k in pressed) delete pressed[k]; if (q % 30 === 0) render(); } };
      SAVE.gacha = null;
      for (const f of FUSIONS) {
        startRun(); run.go = true; wave = 11; nextWave(); run.nickDue = false; P.st.heat = 0; for (const id of [f.a, f.b]) { P.sk[id] = { lv: 5, evo: false }; P.skOrder.push(id); P.cnt[SK_BY[id].evoCard] = 3; }
        const r = [1, 2, 3].map(chestReward); if (r[0].kind !== 'evo' || r[1].kind !== 'evo' || !r[2].fus || r[2].fus !== f || P.skOrder.join() !== f.a || !P.sk[f.b].evo) { out.push(f.id + ': ' + r.map(x => x.title).join(', ')); continue; }
        chestUI = { t: 9, n: 5, target: 2, idx: 2, acc: 0, done: true, rows: [...r, chestReward(), chestReward()], shown: 5, wait: 9, miss: null, lastT: 0, gems: 5 }; state = 'chest'; render(); state = 'play'; chestUI = null;
        if (rollCards(3).some(k => k.c.id === f.b)) out.push(f.id + ': dealt the skill again'); P.maxHp = 1e6; combo = 60; comboT = 9;
        for (let q = 0; q < 500; q++) { keys.KeyJ = true; P.inv = 1; if (q % 20 === 0) for (let i = 0; i < 5; i++) { const e = spawnEnemy('ghoul', P.x + rand(-160, 160), P.y + rand(-90, 90)); e.spawnT = 0; } step(1); } keys.KeyJ = false;
      }
      resetGame(); if (Object.keys(P.fus).length) out.push('a fusion outlived the run'); return out;
    });
    for (const m of err) errs.push('fusions: ' + m); await alive(p);
  };
  // waves with a crowd or an errand of their own (05e_shifts.js): each starts, is drawn, ends, and what it owes is paid
  const shifts = async p => {
    const err = await p.evaluate(() => {
      const out = [], step = (n, d = 1 / 30) => { for (let q = 0; q < n; q++) { P.hp = P.maxHp; pendingLv = 0; tick(d); for (const k in pressed) delete pressed[k]; if (q % 15 === 0) render(); } }, all = [...MIXES], jobs = [...JOBS];
      const start = w => { startRun(); run.go = true; run.win = true; run.horde = []; run.pace = [[60, 30]]; wave = w - 1; nextWave(); run.nickDue = false; P.maxHp = 1e6; }, clear = () => { for (let q = 0; q < 1200 && waveState === 'fight'; q++) { toSpawn = Math.min(toSpawn, 6); for (const e of enemies) if (!e.dead && !e.gold) allyKill(e, P); step(1); } if (waveState !== 'clear') out.push('no end: ' + tag); step(3); };
      let tag = ''; SAVE.gacha = null; const st0 = stoneAdd; let paid = {}; stoneAdd = (k, n, ...r) => { paid[k] = (paid[k] || 0) + n; return st0(k, n, ...r); };
      for (const m of all) { tag = m.id; MIXES.splice(0, 9, m); start(22); if (!run.mix || run.mix.id !== m.id) { out.push('no mix ' + tag); continue; } step(330); if (m.type && !enemies.some(e => !e.dead)) out.push('nobody in ' + tag); clear(); if (run.mix && run.door) out.push('it goes on: ' + tag); }
      // home at 35 seconds, blades that hurt both sides, a fallen ghoul back as a bat
      const only = id => { tag = id; MIXES.splice(0, 9, all.find(m => m.id === id)); start(22); };
      only('leave'); step(60); waveT = MIX.leaveT; step(3); if (!enemies.some(e => e.home > 0)) out.push('nobody goes home'); step(90); if (toSpawn || enemies.some(e => !e.dead && !e.gold && !e.nick)) out.push('somebody stayed');
      only('works'); step(40); { const e = spawnEnemy('ghoul', P.x, P.y); e.spawnT = 0; e.hp = e.maxHp = 1e9; enemies = [e]; haz = []; run.mix.t = 0; run.mix.k = 0; let hurt = 0; for (let q = 0; q < 50; q++) { P.inv = 0; e.x = P.x; e.y = P.y; const h0 = P.hp = 1e6; tick(1 / 30); if (P.hp < h0) hurt++; } if (!(e.hp < 6e8)) out.push('the blades spare the enemy'); if (!hurt) out.push('the blades spare the player'); }
      only('swap'); step(20); { const r0 = Math.random; let n = 0; enemies = []; toSpawn = 0; for (let q = 0; q < 12; q++) { const e = spawnEnemy('ghoul', P.x + 300, P.y); e.spawnT = 0; } Math.random = () => 0.2; for (const e of [...enemies]) allyKill(e, P); Math.random = r0; step(15); n = enemies.filter(e => !e.dead && /bat/.test(e.type)).length; if (n < 10) out.push('no bats after the move: ' + n); }
      MIXES.splice(0, 9, ...all);
      for (const j of jobs) for (const w of [13, 23]) {
        if (w < (j.from || 0)) continue; tag = `${j.id} ${w}`; JOBS.splice(0, 9, j); paid = {}; start(w); if (!run.job || run.job.id !== j.id) { out.push('no errand ' + tag); continue; }
        if (j.id === 'altar') { for (let q = 0; q < 420 && !run.job.done; q++) { P.x = run.job.x + 40; P.y = run.job.y + 20; P.inv = 1; step(1); } if (!run.job.done || enemies.some(e => !e.dead && !e.gold && !e.nick)) out.push('the altar does nothing'); }
        else { step(260); if (j.id === 'help' && (!helper || !run.job.n)) out.push('the helper does nothing'); if (j.id === 'chief') { const c = enemies.find(e => e.nick); if (!c) out.push('no chief'); else { for (let q = 0; q < 3; q++) { freeze = slowT = 0; c.atk = 0.01; c.dash = c.rec = c.stun = 0; P.x = c.x + 60; P.y = c.y; step(2); c.rec = 0; } if (!haz.some(h => h.k === 'wave')) out.push('no ring from the chief'); } } }
        if (j.id === 'help') run.job.n = 0; clear(); if ((j.id === 'help' || j.id === 'chief') && !(paid.job > 0)) out.push('not paid: ' + tag); step(140); if (helper) out.push('the helper stays');
      }
      JOBS.splice(0, 9, ...jobs); stoneAdd = st0; resetGame(); if (run.mix || run.job || helper) out.push('it outlived the run'); return out;
    });
    for (const m of err) errs.push('waves of their own: ' + m); await alive(p);
  };
  // the ledger (10l_ledger.js), boss lines and causes of death (05f_words.js): every page at each length, the eight knacks, the ten jobs, every way to die
  const ledger = async p => {
    const err = await p.evaluate(() => {
      const out = [], T = () => SAVE.totals, step = (n, d = 1 / 30) => { for (let q = 0; q < n; q++) { P.hp = P.maxHp; pendingLv = 0; tick(d); for (const k in pressed) delete pressed[k]; } };
      const go = w => { startRun(); run.go = true; run.win = w > 20; wave = w - 1; nextWave(); toSpawn = 0; run.nickDue = false; run.job = run.mix = null; enemies = []; P.maxHp = 1e6; P.hp = 1e6; };
      // pages: nothing met, everything met, everything written
      for (const stage of [0, 1, 2]) {
        SAVE.chars = { reaper: 1 }; SAVE.totals = { ...defSave().totals }; SAVE.best = { ...defSave().best }; SAVE.led = {};
        if (stage) { for (const c of CHARS) SAVE.chars[c.id] = 1; Object.assign(T(), { d_brute: 3, d_b10: 9, audit: stage - 1, kills: 1e6 * stage }); for (const id in KNACK) T()[tKey(id)] = stage > 1 ? 5000 : 1; for (const n of NICKS) T()['n_' + n.id] = stage > 1 ? 9 : 1; for (const b of ['b5', 'b10', 'b15', 'b20']) T()[b] = stage > 1 ? 7 : 1; if (stage > 1) SAVE.best.job = Object.fromEntries(CHARS.map(c => [c.id, DUE[c.id].goal])); }
        openLedger(0); for (let i = 0; i < LED.length; i++) { ledUI.sel = i; tick(1 / 60); render(); }
        for (const c of ['KeyD', 'KeyS', 'KeyS', 'KeyA', 'KeyS', 'KeyS', 'KeyD', 'KeyW', 'KeyW']) { pressed[c] = true; tick(1 / 60); for (const k in pressed) delete pressed[k]; render(); }
        const n = LED.map(linesOf); if (stage === 0 && n.some((v, i) => v && LED[i].id !== 'reaper')) out.push('a page is open in an empty save'); if (stage === 2 && (n.some(v => v < 2) || !ledFull())) out.push('a page stays short: ' + LED.filter(q => linesOf(q) < 2).map(q => q.id)); if (ledNews()) out.push('read pages still count as new');
        toTitle(); render(); openChars(); for (let i = 0; i < CHARS.length; i++) { charUI.sel = i; render(); }
      }
      if (heroNum('reaper').need !== 24) out.push('a finished job changes nothing');
      // knacks: off, then on at the kill that completes the count
      SAVE.totals = { ...defSave().totals }; go(12); if (Object.keys(run.kn).length) out.push('a knack in an empty save');
      T().k_ghoul = KNACK.ghoul.n - 1; const g = spawnEnemy('ghoul', P.x + 300, P.y); g.hp = 1; g.spawnT = 0; damageEnemy(g, { dmg: 99, kb: 0, radius: 1 }); if (!run.kn.ghoul) out.push('no knack at the last kill');
      for (const id in KNACK) run.kn[id] = 1;
      const near = (t, dx) => { const e = spawnEnemy(t, P.x + dx, P.y); e.spawnT = 0; e.hp = e.maxHp = 1000; return e; };
      const v = near('ghoul', 260), b = near('batX', 240); batBurst(b); if (!(v.hp < 800)) out.push('the blast hurts nobody');
      const c = near('ghoulC', 420), o = near('ghoul', 420); ramOthers(c); if (!(o.hp < 900)) out.push('the charge hurts nobody');
      enemies = []; const s = near('skull', 500), pr = { x: P.x + 40, y: P.y, z: 0, vx: -200, vy: 0, life: 4, own: s }; projs = [pr]; if (!shotBack(pr)) out.push('the shot does not turn'); for (let q = 0; q < 90 && projs.length; q++) updateProjs(1 / 60); if (!(s.hp < 700)) out.push('the shot misses its owner');
      // a job done in the middle of a run is noticed at once, in the test setup never
      go(12); SAVE.best.job = {}; run.reaps = 99; dueT = 0; dueTick(1); if (!dueDone('reaper') || hNum().need !== 24) out.push('the job is not noticed'); render(); state = 'paused'; render(); state = 'play';
      SAVE.best.job = {}; go(12); state = 'paused'; render(); state = 'play'; dueT = 0; dueTick(1); if (dueDone('reaper')) out.push('a job done by doing nothing');
      // what the bosses say, and the words over the tally
      for (const w of [5, 10, 15, 20, 75]) for (const n of [0, 1, 6]) { const bt = bossTier(w), id = KN_ID.get(bt.name); if (id) T()[id] = n; for (let q = 0; q < 6; q++) { const l = sayIn(bt); if (n < 5 && !l) out.push('silent boss ' + w); } if (!sayOut(bt)) out.push('no last word ' + w); }
      const by = [...Object.keys(MOB_NAME).filter(k => k !== 'gold' && k !== 'elite').map(type => ({ type })), { type: 'ghoul', elite: true }, { type: 'ghoul', nick: NICKS[0] }, ...[5, 10, 15, 20, 25, 50, 75].map(w => ({ type: 'knight', boss: true, bt: bossTier(w) })), null];
      for (const e of by) { go(18); P.by = e; P.revives = 0; P.char = 'reaper'; P.hp = 0; gameOver(); if (!run.cause || !run.cause.txt || !run.cause.name) out.push('no cause for ' + JSON.stringify(e && e.type)); overT = 4; tally.t = 9; render(); }
      go(3); P.gaveUp = true; P.hp = 0; gameOver(); if (run.cause.name) out.push('giving up has a culprit'); overT = 4; render();
      const k0 = T().k_ghoul | 0; go(12); run.k.ghoul = 5; P.hp = 0; gameOver(); if ((T().k_ghoul | 0) !== k0 + 5) out.push('the kills are not kept'); const all = T().kills; go(12); run.test = true; run.k.ghoul = 5; kills = 50; P.hp = 0; gameOver(); if (T().k_ghoul !== k0 + 5 || T().kills !== all) out.push('the test setup counts');
      resetGame(); return out;
    });
    for (const m of err) errs.push('ledger: ' + m); await alive(p);
  };
  // the graves of earlier runs and the ghost beside them (10m_bones.js), standing in for somebody (10n_duty.js): every hero, weapon and weekday
  const graves = async p => {
    const err = await p.evaluate(() => {
      const out = [], step = (n, d = 1 / 30) => { for (let q = 0; q < n && state === 'play'; q++) { P.hp = P.maxHp; pendingLv = 0; tick(d); for (const k in pressed) delete pressed[k]; } };
      const go = w => { startRun(); run.go = true; run.win = w > 20; wave = w - 1; nextWave(); toSpawn = 0; run.nickDue = false; run.job = run.mix = null; run.goldIn = 0; enemies = []; P.maxHp = 1e6; P.hp = 1e6; };
      SAVE.totals.wins = 1;
      // a death leaves a stone, giving up and the first waves do not, three are kept
      SAVE.bones = undefined; go(2); P.hp = 0; gameOver(); go(8); P.hp = 0; P.gaveUp = true; gameOver(); if (bones().length) out.push('a grave nobody earned');
      for (const w of [8, 10, 12, 33]) { go(w); addSkill('boom', 3); P.x = 200; P.y = 200; P.hp = 0; gameOver(); } if (bones().length !== 3) out.push('graves kept: ' + bones().length);
      go(9); if (!run.bones || run.bones.length !== 1 || bones()[0][0] !== 10) out.push('the stone of the boss wave is not a wave early');
      // the night watchman: bolts leave, land, wake every weapon's ability, feed the bow and run out; the old man keeps his shovel
      for (const w of WEAPONS) {
        const c0 = SAVE.char, g0 = SAVE.gacha; SAVE.char = 'gravekeeper'; SAVE.chars.gravekeeper = true; SAVE.gacha = null; gachaSave().owned = { reaper: 1, [w.id]: 1 }; SAVE.gacha.eq = w.id; go(9); P.maxHp = P.hp = 1e6; P.x = 700; P.y = 500; addSkill('clone', 5); enemies = [];
        const e = spawnEnemy('brute', 1050, 520); e.hp = e.maxHp = 1e9; e.spawnT = 0; let most = 0; for (let k = 0; k < 60; k++) { P.x = 700; P.y = 500; e.x = 1050; e.y = 520; keys.KeyJ = true; pendingLv = 0; tick(1 / 30); most = Math.max(most, bolts.length); if (k % 9 === 0) render(); }
        keys.KeyJ = false; if (!most || !(run.shotHits > 3) || e.hp >= 1e9 || !(P.hm > 0)) out.push(`the watchman misses with ${w.id}: ${most} ${run.shotHits} ${e.hp}`);
        run.arrows = 40; for (let k = 0; k < 12; k++) shootBolts(COMBO[2].hits[3] || COMBO[0].hits[2], P, 1); if (bolts.length > BOLT.live + 12) out.push('too many bolts ' + bolts.length); enemies = []; for (let k = 0; k < 60; k++) { boltTick(1 / 30); } if (bolts.length) out.push('bolts hang in the air'); render(); SAVE.char = c0; SAVE.gacha = g0;
      }
      if (elderPre({ hero: 'gravekeeper' }) !== 'gk_' || elderPre({ hero: 'plague' }) !== CHAR_BY.plague.pre) out.push('the elder has the wrong picture');
      // every hero asleep, struck awake, fighting, killing and beaten; what he leaves
      for (const c of CHARS) {
        SAVE.bones = [[12, 900, 700, '거한', c.id, 'reaper', ['boom', 'wound', 'bolt'], 40000]]; go(12); const g = run.bones[0]; if (!g) { out.push('no grave for ' + c.id); continue; } render();
        const was = P.gauge; P.x = g.x; P.y = g.y; P.hp = 5; tick(1 / 60); if (!g.paid || P.hp < 1e6 || !(run.st.bone > 0)) out.push('the stone pays nothing');
        P.x = g.gx - 60; P.y = g.gy; P.face = 1; for (let k = 0; k < 3; k++) doHit(COMBO[0].hits[2]); const e = enemies.find(e => e.me); if (!e) { out.push('he sleeps on: ' + c.id); continue; }
        for (let k = 0; k < 14 && !e.dead; k++) { P.x = e.x + 120; P.y = e.y; step(12); render(); } if (e.dead) { out.push('he died on his own: ' + c.id); continue; }
        P.by = null; hurtPlayer(9, e); if (c.id === 'reaper') { const q = causeOf(e); if (q[0] !== 'me') out.push('the wrong culprit ' + q); }
        for (const k in P.sk) delete P.sk[k]; P.skOrder = []; addSkill('boom', 2); state = 'play'; damageEnemy(e, { dmg: 1e9, kb: 0, radius: 1 }); for (let k = 0; k < 90 && state === 'play'; k++) { P.hp = P.maxHp; pendingLv = 0; tick(1 / 30); }
        if (state !== 'levelup' || !lvUI.gift || lvUI.cards.length !== 3) { out.push(`no gift after ${c.id}: ${state}`); continue; } render(); const n = pendingLv; for (let k = 0; k < 30; k++) tick(1 / 30); pressed.Digit1 = true; tick(1 / 30); delete pressed.Digit1; for (let k = 0; k < 60 && state !== 'play'; k++) tick(1 / 30);
        if (state !== 'play' || P.sk.boom.lv !== 3 || pendingLv !== n) out.push(`the gift is not taken: ${state} ${P.sk.boom.lv} ${pendingLv} ${n}`); P.hp = 0; gameOver(); if (bones().some(b => b[4] === c.id && b[7] === 40000)) out.push('a used grave stays');
      }
      SAVE.bones = [[30, 900, 700, '', 'reaper', 'reaper', [], 0]]; go(12); if (!boneAhead()) out.push('the grave ahead is not seen'); go(31); const g = run.bones[0]; boneRise(g); const e = enemies.find(e => e.me), s0 = run.st && run.st.bone || 0; damageEnemy(e, { dmg: 1e9, kb: 0, radius: 1 }); step(90); if (state !== 'play' || !(run.st.bone > s0)) out.push('no stones for a run without skills');
      // standing in: 210 days hold every pair once, each day can be drawn and begun, a day pays once
      SAVE.bones = undefined; const seen = new Set(), D = dayNo; for (let n = 0; n < 210; n++) { const d = dutyOf(n); if (!CHAR_BY[d.hero] || !WPN_BY[d.wpn] || !DUTY.off[d.hero]) out.push('a day without a hero ' + n); seen.add(d.hero + d.wpn); } if (seen.size !== 210) out.push('pairs: ' + seen.size);
      for (let n = 20000; n < 20021; n++) {
        dayNo = () => n; SAVE.best.dutyNow = 0; openDuty(); tick(1 / 60); render(); const own = gachaSave().eq, d = dutyOf(n); startRun(d); run.go = true; if (P.char !== d.hero || WPN.def.id !== d.wpn || !run.free || wave !== 1) out.push('the wrong stand-in ' + n); step(20); render(); if (gachaSave().eq !== own) out.push('the borrowed weapon is kept');
        P.maxHp = 1e6; wave = d.end - 1; nextWave(); step(8); const b = enemies.find(e => e.boss), st = SAVE.totals.duty | 0, w0 = SAVE.best.wave, k = dutyPaid(); if (!b) { out.push('no boss on day ' + n); continue; } for (let k = 0; k < 400 && state === 'play'; k++) { if (!b.dead) damageEnemy(b, { dmg: 1e9, kb: 0, radius: 1 }); P.hp = P.maxHp; pendingLv = 0; tick(1 / 30); }
        if (state !== 'over') { out.push(`he does not go home on day ${n}: ${state} ${wave}`); continue; } if (k === !!run.dutyPay || (SAVE.totals.duty | 0) - st !== (k ? 0 : 1) || !dutyPaid() || dutyBest() !== d.end) out.push('the pay of the day is wrong ' + n); if (SAVE.best.wave !== w0) out.push('a stand-in sets a record'); overT = 4; tally.t = 9; render();
      }
      SAVE.best.dutyDay = 0; startRun(dutyOf(20002)); run.go = true; P.hp = 0; gameOver(); if (dutyPaid()) out.push('a lost day pays'); if (bones().length) out.push('a stand-in leaves a grave');
      overUI.sel = 0; toTitle(); if (duty) out.push('still standing in'); startRun(); if (run.duty || P.char !== SAVE.char) out.push('the own run is a stand-in'); dayNo = D; resetGame(); return out;
    });
    for (const m of err) errs.push('graves: ' + m); await alive(p);
  };
  // an old page at the real address (this folder in its place) finds the new one and loads it, once
  const newer = async () => {
    const p = await b.newPage(), fs = require('fs'), dir = require('path').join(__dirname, '..', 'game'), at = 'https://pswego.github.io/crimson-reaper/game/'; let pages = 0;
    p.on('pageerror', e => errs.push('newer: ' + e.message));
    await p.route(/^https:/, async q => {
      const u = new URL(q.request().url()), f = dir + '/' + u.pathname.split('/game/')[1]; if (!u.href.startsWith(at)) return q.abort();
      if (!f.endsWith('index.html')) return fs.existsSync(f) ? q.fulfill({ path: f }) : q.fulfill({ status: 404 });
      const old = q.request().resourceType() === 'document' && ++pages < 2, t = fs.readFileSync(f, 'utf8'); await q.fulfill({ contentType: 'text/html', body: old ? t.replace(/(12_main\.js\?v=)\w+/, '$1old') : t });
    });
    await p.goto(at + 'index.html'); await p.waitForTimeout(5000); await p.waitForFunction(() => typeof ready !== 'undefined' && ready, null, { timeout: 15000 });
    const o = await p.evaluate(() => ({ stale: /12_main\.js\?v=old/.test(document.documentElement.outerHTML), id: NEWER.id, state })); if (pages !== 2 || o.stale || o.id || o.state !== 'title') errs.push(`newer: ${pages} pages, ${JSON.stringify(o)}`); await p.close();
  };
  // a picture lost on the way is asked for again: without it the game stood on its loading line for good
  const lost = async () => {
    const p = await b.newPage(); let n = 0; p.on('pageerror', e => errs.push('lost: ' + e.message)); await p.route(/atlas1|hero_gb|title_bg/, q => ++n < 6 ? q.abort() : q.continue());
    await p.goto(url); await p.waitForFunction(() => typeof ready !== 'undefined' && ready && titleImg.naturalWidth > 0, null, { timeout: 20000 }).catch(() => errs.push('lost: the game does not start')); if (n < 6) errs.push('lost: nothing was lost'); await p.close();
  };
  // a job that throws is a line in the report, beside the page error that made it: a timeout alone hid the missing PAL (2026-12-30)
  // five pages at a time: all fifteen at once starved each other on four cores, and a page took over 30 s to load (2026-12-30)
  // and each closes when it is done, or its game goes on playing
  const on = (tag, f) => async () => { const p = await open(tag); await f(p); await p.close(); };
  const jobs = [
    on('elders', p => elders(p, 0, 2)),
    on('elders', p => elders(p, 1, 2)),
    on('altar', async p => { await splash(p); await menus(p); }),
    on('fight', p => fights(p, 0, 2)),
    on('fight', p => fights(p, 1, 2)),
    newer, lost,
    on('areas', p => areas(p)),
    on('nicks', p => nicks(p)),
    on('fusions', p => fusions(p)),
    on('shifts', p => shifts(p)),
    on('ledger', p => ledger(p)),
    on('graves', p => graves(p)),
    on('setup', p => setup(p)),
    on('hold', p => hold(p)),
    async () => { const x = await b.newContext({ viewport: { width: 1280, height: 720 } }), p = await x.newPage(); p.on('pageerror', e => errs.push('leaving a run: ' + e.message)); await p.goto(url); await keep(p); await x.close(); },
  ];
  await Promise.all(Array.from({ length: 5 }, async () => { while (jobs.length) { const j = jobs.shift(); await j().catch(e => errs.push(`${e.message.split('\n')[0]} (${(e.stack.match(/at (?:async )?(\w+) \(.*smoke/) || [])[1] || j})`)); } }));
  await b.close();
  console.log(errs.length ? 'FAIL\n' + errs.join('\n') : 'ok'); process.exit(errs.length ? 1 : 0);
})();
