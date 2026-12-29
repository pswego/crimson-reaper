// the whole game played by bots: runs, shop, every pull, errands, fusion (08_debug.js simGacha). The truth check for pace.js.
// node campaign.js [runs 22] [cfg.js, as in pace.js]. Env: NP bots (4), PORT
const { chromium } = require('playwright'), cfg = process.argv[3] ? require('fs').readFileSync(process.argv[3], 'utf8') : '';
(async () => {
  const N = +process.argv[2] || 22, NP = +process.env.NP || 4, b = await chromium.launch(), t = Date.now(), row = (k, a) => console.log(k.padEnd(6), a.map(v => String(v).padStart(4)).join(' '));
  const R = await Promise.all(Array.from({ length: NP }, async () => {
    const p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
    await p.goto(`http://localhost:${process.env.PORT || 8765}/index.html`); await p.waitForFunction(() => ready); if (cfg) await p.addScriptTag({ content: cfg });
    return p.evaluate(n => {
      const pay = [], o = gachaPayout; gachaPayout = () => { const best = SAVE.best.wave; o(); if (simWpn) pay.push([wave, run.gems - (run.free ? 0 : STONE.rec * Math.max(0, wave - best))]); };
      // the run in which each knack of the ledger comes (10l_ledger.js)
      const kn = {}; let nr = 0; if (typeof ledgerPay === 'function') { const lp = ledgerPay; ledgerPay = () => { lp(); nr++; const keep = tally; tally = {}; for (const id in KNACK) if (!kn[id] && killsOf(id) >= KNACK[id].n) kn[id] = nr; tally = keep; }; }
      const r = simGacha(n); return { out: r.out, leap: r.leap, total: r.meta.gacha.pulls, pay, kn, tot: r.meta.totals };
    }, N);
  }));
  await b.close(); console.log('sec', ((Date.now() - t) / 1000) | 0);
  for (const { out, leap, total, kn, tot } of R) {
    row('hand', out.map(o => o.g)); row('best', out.map(o => o.best)); row('wave', out.map(o => o.wave)); row('lv', out.map(o => o.lv)); row('pulls', out.map(o => o.pulls)); row('min', out.map(o => (o.t / 60).toFixed(0)));
    console.log('first run with A, S … david:', Array.from({ length: 12 }, (_, g) => out.findIndex(o => o.best >= g + 3) + 1 || '-').join(' '), '| first win', out.findIndex(o => o.win) + 1, '| pulls', total, '| leaps', JSON.stringify(leap));
    console.log('knacks from run', JSON.stringify(kn), 'kills', tot.kills);
  }
  // the two tables of pace.js
  const all = R.flatMap(r => r.out), avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
  console.log('WAVE', Array.from({ length: 15 }, (_, g) => avg(all.filter(o => o.g === g).map(o => o.wave - 0.3 * Math.min(o.i, 30))).toFixed(1)).join(', '));
  const P = R.flatMap(r => r.pay); console.log('PAY', [5, 10, 15, 20, 25, 30, 35, 40, 45, 50].map(w => { const a = P.filter(x => Math.abs(x[0] - w) < 2); return a.length ? `[${w}, ${Math.round(avg(a.map(x => x[1] * (w / x[0]) ** 2.3)) / 100) * 100}]` : ''; }).filter(Boolean).join(', '));
})();
