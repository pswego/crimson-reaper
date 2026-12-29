// opens what a player can open and fails on any page error or a frame loop that stopped: node tools/smoke.js (env PORT, 8765)
// - every grade out of the altar, through its splash (2026-12-28: one missing name froze every pull of conan and up, and no check drew it)
// - every weapon in a fight with every skill, every hero with his ability set off, the boss waves, the endless waves, the menus. About 40 s; run it before a push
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
    for (const [tag, f] of [['armory', () => openArmory()], ['summon', () => openGacha()], ['arcade', () => openArcade()], ['title', () => toTitle()]]) { p.tag = tag; await p.evaluate(f); await p.waitForTimeout(250); for (const k of ['KeyS', 'KeyD', 'KeyA', 'KeyW']) { await p.keyboard.press(k); await p.waitForTimeout(60); } await alive(p); }
    for (let i = 0; i < 9; i++) { p.tag = `title item ${i}`; await p.evaluate(i => { toTitle(); titleUI.sel = i % titleItems().length; }, i); await p.keyboard.press('Enter'); await p.waitForTimeout(350); await alive(p); await p.keyboard.press('Escape'); await p.waitForTimeout(150); }
  };
  await Promise.all([(async () => { const p = await open('altar'); await splash(p); await menus(p); })(), ...[0, 1].map(async k => fights(await open('fight'), k, 2))]);
  await b.close();
  console.log(errs.length ? 'FAIL\n' + errs.join('\n') : 'ok'); process.exit(errs.length ? 1 : 0);
})();
