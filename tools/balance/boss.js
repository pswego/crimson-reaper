// is there a free spot, and can a player get out of the way? node boss.js (env PORT, 8765)
// 1. hits a minute for someone who stays glued to the boss at one side of it, by side (before 2026-12-28: 29 left and right, 4 elsewhere)
// 2. every move by itself: share of uses that hit someone who stands still, and a bot that dodges (miss 0, reacts in 0.25 s), next to the boss and further off
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), url = `http://localhost:${process.env.PORT || 8765}/index.html`;
  const open = async () => { const p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); await p.goto(url); await p.waitForFunction(() => ready); await p.evaluate(() => {
    persist = () => {}; SIM = true;
    window.arena = w => { SAVE = defSave(); resetGame(); state = 'play'; time = 0; run.go = true; wave = w - 1; nextWave(); enemies = [boss]; boss.x = 1300; boss.y = 750; boss.spawnT = 0; P.maxHp = P.hp = 1e9; };
    window.step = dt => { toSpawn = 0; enemies = enemies.filter(e => e.boss); const h = P.hp; tick(dt); state = 'play'; const hit = P.hp < h - 1; P.hp = 1e9; return hit; };
  }); return p; };
  const [p, q] = await Promise.all([open(), open()]);
  const still = p.evaluate(() => [5, 10, 15, 20, 25, 30, 35].map(w => [w, bossTier(w).name, ...Array.from({ length: 8 }, (_, k) => {
    arena(w); let hits = 0; const a = k * Math.PI / 4;
    for (let t = 0; t < 120; t += 1 / 60) { boss.hp = boss.maxHp * (t < 40 ? 1 : t < 80 ? 0.6 : 0.2); if (!(boss.dash > 0) && boss.z <= boss.baseZ) { P.x = boss.x + Math.cos(a) * 95; P.y = boss.y + Math.sin(a) * 95 / 1.4; } P.state = 'idle'; if (step(1 / 60)) hits++; }
    return Math.round(hits / 2);
  })]));
  const moves = q.evaluate(() => {
    BOT.miss = 0; BOT.react = 0.25; const out = [];
    for (const m in MOVES) {
      const w = [20, 15, 10, 5].find(w => m in bossTier(w).kit), row = [m];
      for (const ph of [0, 2]) for (const [d, bot] of [[95, 0], [95, 1], [330, 1]]) {
        let n = 0; const N = 60;
        for (let i = 0; i < N; i++) {
          arena(w); boss.phase = ph; boss.hp = boss.maxHp * (ph ? w === 20 ? 0.4 : 0.2 : 1); boss.atkCd = 1e9; const a = i * 0.7; P.x = 1300 + Math.cos(a) * d; P.y = 750 + Math.sin(a) * d / 1.4;
          boss.steps = []; boss.cds = {}; bossMove(boss, m); let hit = false;
          for (let t = 0; t < 5.5; t += 1 / 60) {
            boss.atkCd = 1e9; for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) keys[k] = false;
            if (bot) { const g = botDodge(P); if (g) { keys.KeyD = g.x > 0.38; keys.KeyA = g.x < -0.38; keys.KeyS = g.y > 0.38; keys.KeyW = g.y < -0.38; if (g.dash && P.dashCd <= 0) pressed.KeyK = true; } }
            if (step(1 / 60)) hit = true; for (const k in pressed) delete pressed[k];
          }
          n += hit;
        }
        row.push(Math.round(n / N * 100));
      }
      out.push(row);
    }
    return out;
  });
  console.log('hits a minute, glued to one side:   →    ↘    ↓    ↙    ←    ↖    ↑    ↗');
  for (const [w, name, ...h] of await still) console.log(String(w).padStart(3), name.padEnd(20), h.map(v => String(v).padStart(4)).join(' '));
  console.log('\n% of uses that hit     phase 1: still  dodging  dodging far | phase 3: still  dodging  dodging far');
  for (const [m, ...v] of await moves) console.log(m.padEnd(10), v.map((x, i) => String(x).padStart(i === 3 ? 12 : 9)).join(''));
  await b.close();
})();
