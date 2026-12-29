// surrogate for the summon pacing: waves and stones of a run come from two small tables measured with campaign.js, everything
// else is the game's own summon code. A player stops at david. node pace.js [cfg.js]. Env: NP players a page (12), NR runs (75), INC times the stones of a fight (1), WV times the wave reached (1; a player who gets 0.8 of the bot's waves earns about 0.6 of its stones), PORT
// Measure WAVE and PAY again when the enemies, the weapons or STONE change: campaign.js 40 prints both
const { chromium } = require('playwright'), fs = require('fs');
const cfg = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : '';
const M = {
  // wave reached = WAVE[best grade] + 0.3 a run for the shop (30 runs), sd 2.3
  WAVE: [6, 6.9, 10, 15, 18.7, 18.6, 19.5, 20.9, 25.3, 28.8, 32.3, 34.9, 37.2, 38.7, 49.8],
  // stones of a run by wave, everything paid for the fight, new-record waves aside
  PAY: [[1, 500], [5, 2100], [10, 7800], [15, 14800], [20, 25900], [25, 43600], [30, 55800], [35, 72300], [40, 91400], [45, 112700], [50, 142800], [60, 210000]],
  ACH: [800, 1700, 1400, 1100, 1100, 1300, 900, 900, 700, 700, 500, 500, 400, 400, 400, 300, 300, 300, 200, 200],   // achievements, by run
};
function play({ NP, NR, INC, WV, M }) {   // in the page
  const lerp = (T, x) => { let i = 0; while (i < T.length - 2 && x > T[i + 1][0]) i++; const [a, p] = T[i], [b, q] = T[i + 1]; return p + (q - p) * (x - a) / (b - a); };
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
  SIM = true; simWpn = true; persist = () => {}; const out = [];
  for (let k = 0; k < NP; k++) {
    SAVE = defSave(); SAVE.gacha = { gems: GIFT_GEMS, gift: 1 };
    const s = gachaSave(), T = { g: [], lv: [], pulls: [], low: [], w: [], first: Array(15).fill(0), at: Array(15).fill(0), by: [], leap: [0, 0, 0, 0], total: 0 };
    let i = 0, n = 0, low = 0;
    // walk through the results in order: who raised the best grade, and by how much
    const rise = (g, by) => { const b = T.best; if (g <= b) return; T.best = g; for (let q = b + 1; q <= g; q++) { T.first[q] = i; T.at[q] = s.pulls; } if (g > 2) { T.by.push([g, by]); if (by === 'luck') T.leap[g - b]++; } };
    const pull = m => { const up = riseOf(), l0 = myLv(), r = doPulls(m); r.forEach((c, j) => { if (c.g < 2) low++; rise(c.g, up && c.g === up.g && j === up.left - 1 ? 'sure' : 'luck'); }); n += m; for (let l = l0 + 1; l <= myLv(); l++) s.gems += lvGift(l); };
    T.best = bestOwned();
    for (i = 1; i <= NR && T.best < G_TOP; i++) {
      const w = Math.max(3, Math.round((M.WAVE[T.best] + 0.3 * Math.min(i, 30) + gauss() * 2.3) * WV)), base = STONE.base + STONE.wave * w ** STONE.exp + (w > 20 ? STONE.win : 0);
      wave = w; kills = Math.round(w * w * 4.6); bestCombo = 1000; n = low = 0;
      run = { bossKills: Math.floor((w - 1) / 5), skipped: 0, curse: 0, win: w > 20, elites: Math.round(w * w * 0.3), medal: Math.max(0, Math.round(w * 0.35 - 4)), st: { drop: Math.max(0, lerp(M.PAY, w) * INC - base) } };
      gachaPayout(); s.gems += M.ACH[i - 1] || 0; SAVE.best.wave = Math.max(SAVE.best.wave, w);
      s.afk = Date.now() - 2 * 3600000; if (i % 4 === 1) { s.day = 0; dayGift(); }
      rewardClaimAll(); while (s.medal > 0) paperTear(paperBoard().findIndex(v => v >= 0));
      pull(freeN()); s.freeN = (s.freeN || 0) + 1;
      while (s.gems >= PULL10_COST) { s.gems -= PULL10_COST; pull(PACK[10]); }
      for (const c of fuseAll()) rise(c.g, 'fuse');
      T.g.push(T.best); T.lv.push(myLv()); T.pulls.push(n); T.low.push(Math.round(100 * low / n)); T.w.push(w);
    }
    T.total = s.pulls; out.push(T);
  }
  return { out, names: GRADES.map(g => g.id) };
}
(async () => {
  const b = await chromium.launch(), arg = { NP: +process.env.NP || 12, NR: +process.env.NR || 75, INC: +process.env.INC || 1, WV: +process.env.WV || 1, M };
  const rs = await Promise.all([1, 2, 3].map(async () => {
    const p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
    await p.goto(`http://localhost:${process.env.PORT || 8765}/index.html`); await p.waitForFunction(() => ready);
    await p.addScriptTag({ content: cfg + ';for(const k in rateMemo)delete rateMemo[k];LV_PULLS.length=1;for(const n of LV_STEP)LV_PULLS.push(LV_PULLS.at(-1)+n);' });
    return p.evaluate(play, arg);
  }));
  await b.close();
  const A = rs.flatMap(r => r.out), N = rs[0].names, q = (a, k) => { a = [...a].sort((x, y) => x - y); return a[Math.floor((a.length - 1) * k)]; }, p3 = a => [.1, .5, .9].map(k => q(a, k)).join('/');
  const at = [1, 2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 23, 26, 30, 35, 40, 45, 50, 60].filter(r => r <= arg.NR);
  console.log('run    ' + at.map(r => String(r).padStart(5)).join(''));
  for (const [n, f] of [['level', 'lv'], ['pulls', 'pulls'], ['best', 'g'], ['wave', 'w'], ['D+C %', 'low']]) console.log(n.padEnd(7) + at.map(r => { const a = A.map(t => t[f][r - 1]).filter(v => v != null); return (a.length > A.length / 3 ? String(q(a, .5)) : '').padStart(5); }).join(''));
  console.log('grade      first run    pulls at first     runs used  leapt over %  luck/sure/fuse %');
  for (let g = 3; g < 15; g++) {
    const F = A.map(t => t.first[g] || 999), U = A.map(t => t.g.filter(x => x === g).length).filter(x => x), by = A.flatMap(t => t.by.filter(x => x[0] === g).map(x => x[1])), sh = k => Math.round(100 * by.filter(x => x === k).length / by.length);
    console.log(N[g].padEnd(10), p3(F).padEnd(12), p3(A.map(t => t.at[g] || 1e6)).padEnd(18), (g < 14 ? p3(U) : '-').padEnd(10), String(g < 14 ? Math.round(100 - 100 * by.length / A.length) : '-').padEnd(13), ['luck', 'sure', 'fuse'].map(sh).join('/'));
  }
  const by = A.flatMap(t => t.by.map(x => x[1])), L = [1, 2, 3].map(d => A.reduce((a, t) => a + t.leap[d], 0)), sum = L.reduce((a, v) => a + v, 0), pc = (v, t) => (100 * v / t).toFixed(1) + '%';
  console.log('new best grades (A up): luck', pc(by.filter(x => x === 'luck').length, by.length), 'guarantee', pc(by.filter(x => x === 'sure').length, by.length), 'fusion', pc(by.filter(x => x === 'fuse').length, by.length), '| leaps at the altar 1/2/3 grades', L.map(v => pc(v, sum)).join(' '));
  // the longest wait for a better weapon, in runs, once A is in hand
  const D = A.map(t => { let m = 0, c = 0; t.g.forEach((g, i) => { if (g < 3) return; c = i && t.g[i - 1] === g ? c + 1 : 1; m = Math.max(m, c); }); return m; });
  const late = A.map((t, i) => [t.first[14] || 999, D[i]]).sort((a, b) => b[0] - a[0]).slice(0, Math.max(1, Math.round(A.length * .05)));
  console.log('longest wait p50/p90/p95/max', [.5, .9, .95, 1].map(k => q(D, k)).join('/'), '| slowest 5%: david in run', late.map(x => x[0]).join(' '), 'longest wait', late.map(x => x[1]).join(' '), '| pulls to david p10/50/90', p3(A.map(t => t.total)));
})();
