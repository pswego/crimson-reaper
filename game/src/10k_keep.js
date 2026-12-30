'use strict';
// A run left in the middle: a reload, a closed tab, or the iPad dropping a page in the background. Whenever the page goes out
// of sight (and at every wave's end) the run is settled on a copy of the save, the way a death would settle it, and what it
// adds is set aside. A run that ends on its own throws that away; otherwise the next visit pays it out.
// First-player test 2026-12-29: a reload in wave 6 lost the blood, the stones and the achievements of the whole run
const KEEP_KEY = SAVE_KEY + '.run';
const midRun = () => !SIM && !OPEN_ALL && !run.test && kills > 0
  && (['play', 'levelup', 'paused', 'chest', 'area', 'win'].includes(state) || state === 'options' && optUI && optUI.from === 'paused');
// what b has more than a: numbers as a difference, the best results as they are, anything else as it is now
function keepDiff(a, b, best) {
  const d = {};
  for (const k in b) {
    const x = a ? a[k] : undefined, y = b[k];
    if (Array.isArray(y)) { if (JSON.stringify(x) !== JSON.stringify(y)) d[k] = ['set', y]; }
    else if (y && typeof y === 'object') { const s = keepDiff(x, y, best || k === 'best'); if (Object.keys(s).length) d[k] = s; }
    else if (x !== y) d[k] = typeof y === 'number' ? [best ? 'max' : 'add', best ? y : y - (x || 0)] : ['set', y];
  }
  return d;
}
function keepAdd(s, d) {
  for (const k in d) {
    const v = d[k];
    if (!Array.isArray(v)) keepAdd(s[k] || (s[k] = {}), v);
    else s[k] = v[0] === 'add' ? (s[k] || 0) + v[1] : v[0] === 'max' ? Math.max(s[k] || 0, v[1]) : v[1];
  }
}
let keepDry = false;   // settling the copy: persist (03_state.js) and keepDrop stand still
function keepRun() {
  if (!midRun()) return;
  const save = SAVE, r = run, t = tally;
  keepDry = true;
  try {
    SAVE = JSON.parse(JSON.stringify(save)); run = { ...r, st: { ...r.st } };
    // against the save on disk, not the one in hand: bosses, named elites and relics are counted as they fall and were left out (2026-12-30)
    const from = JSON.parse(localStorage.getItem(SAVE_KEY)) || JSON.parse(JSON.stringify(save));
    buildTally();
    localStorage.setItem(KEEP_KEY, JSON.stringify({ wave, blood: tally.total, gems: run.gems, d: keepDiff(from, SAVE) }));
  } catch (e) {} finally { SAVE = save; run = r; tally = t; keepDry = false; }
}
function keepDrop() { if (!SIM && !keepDry) try { localStorage.removeItem(KEEP_KEY); } catch (e) {} }
function keepPay() {
  let k = null;
  try { k = JSON.parse(localStorage.getItem(KEEP_KEY)); } catch (e) {}
  keepDrop();
  if (!k || !k.d) return;
  keepAdd(SAVE, k.d); persist();
  achNote.push({ a: { title: '지난 판 정산', name: `웨이브 ${k.wave}, 혼석 +${(k.gems || 0).toLocaleString()}`, reward: k.blood }, t: 0 });
}
keepPay();
document.addEventListener('visibilitychange', () => { if (document.hidden) keepRun(); });
addEventListener('pagehide', keepRun);
