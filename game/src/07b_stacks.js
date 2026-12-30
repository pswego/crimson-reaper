"use strict";
// ================================================================ blows that pile up without end (user, 2026-12-29)
// Four on-hit skills with no ceiling. At Lv1-5 each adds up in a straight line and is worth about what the other skills are.
// Evolved, the pile multiplies instead, a little with every blow: what then decides everything is how many blows land. A
// plain build lands five to twenty a second and gets its money's worth; the right weapon with every part evolved lands a
// hundred and more, and the numbers leave the game behind. That is wanted: luck may break the balance, one card may not
//   venom  layers of poison on whoever is hit, handed on at death     kin     the blow itself passes to those beside, and is a blow there too
//   grudge the same enemy takes more with every blow                  ledger  so many blows, and everything hurts more until the run ends
const PILE_MAX = 1e15;     // reached by a finished set at the top grade past wave 80; there only so that a number stays a number
// how fast the evolved poison multiplies: slowly by itself, faster for each of the other three that has evolved too. Alone it stays
// near what any evolved skill is worth, together they run away (2026-12-30: at a flat 2% this one card carried runs)
const venomUp = () => { let n = 0; for (const k of ['kin', 'grudge', 'ledger']) if (P.sk[k] && P.sk[k].evo) n++; return SKL.venom.up + SKL.venom.mate * n; };
const venomAdd = v => SKL.venom.add[v.lv - 1] + (P.char === 'plague' ? 1 : 0);
function addVenom(e, n, k = 1) {
  const v = P.sk.venom; if (!v || e.dead || e.gold || !(n > 0)) return;
  if (!(e.ven > 0)) { e.ven = 0; e.venTick = 0.4; }
  // k blows at once grow it k times over
  if (v.evo) { const g = 1 + venomUp(), G = g ** k; e.ven = Math.min(PILE_MAX, e.ven * G + n * g * (G - 1) / (g - 1)); } else e.ven = Math.min(PILE_MAX, e.ven + n * k);
  e.venT = SKL.venom.t;
}
// the dead hand their poison to the nearest one standing: a crowd's poison ends up on fewer and fewer backs. Half is lost on the way,
// evolved too (2026-12-30): handed on whole, it grew from back to back through a wave
function passVenom(e) {
  const v = P.sk.venom; if (!v || !(e.ven >= 1)) return;
  const n = e.ven * SKL.venom.carry, o = wpnNear(2, e, SKL.venom.r * areaMul()).find(q => q !== e && !q.gold);
  e.ven = 0; if (!o) return;
  if (!(o.ven > 0)) { o.ven = 0; o.venTick = 0.4; }
  o.ven = Math.min(PILE_MAX, o.ven + n); o.venT = SKL.venom.t;
  if (n >= 4 && wFx.length < 50) fxAdd({ k: 'blood', x0: e.x, y0: hitY(e), e: o, x1: o.x, y1: hitY(o), d: 0.24, c0: '#1f4a1a', c1: '#8fdc3c', sp: 'slime' });
}
const grudgeUp = () => SKL.grudge.up[P.sk.grudge.lv - 1];
// evolved, never less than what Lv5 gave: the straight line is ahead for the first few dozen
const grudgeMul = e => { const s = P.sk.grudge; return !s || !(e.grd > 0) ? 1 : s.evo ? Math.max(1 + grudgeUp() * e.grd, Math.min(PILE_MAX, (1 + SKL.grudge.evo) ** e.grd)) : 1 + grudgeUp() * e.grd; };
const ledgerNeed = () => SKL.ledger.need + SKL.ledger.more * (run.names || 0);
const ledgerMul = (s = P.sk.ledger, n = run.names || 0) => { return !s || !n ? 1 : s.evo ? Math.max(1 + SKL.ledger.up[4] * n, Math.min(PILE_MAX, (1 + SKL.ledger.evo) ** n)) : 1 + SKL.ledger.up[s.lv - 1] * n; };
// every blow that is not damage over time (07_skills.js onHitSkills). dmg = what it did
function pileOn(e, h, dmg) {
  const s = P.sk;
  let k = h.n || 1;   // a blow passed on may stand for several (kinQ)
  if (h.shot) { k *= HERO.gravekeeper.pile; k = Math.floor(k) + (Math.random() < k % 1 ? 1 : 0); if (!k) return; }   // three bolts pile up like one swing
  if (s.venom) addVenom(e, venomAdd(s.venom), k);
  if (s.grudge) { e.grd = (e.grd || 0) + k; e.grdT = SKL.grudge.t; }
  if (s.ledger) { run.led = (run.led || 0) + k; while (run.led >= ledgerNeed()) { run.led -= ledgerNeed(); run.names = (run.names || 0) + 1; run.namesT = time; } }
  if (s.kin && dmg > 0 && (!h.skill || h.src === 'wpn')) kinHit(e, dmg);
}
// ---- 연좌제. A swing or a weapon ability passes on to the nearest others and lands there as a blow of its own: it bleeds, poisons,
// brands and counts. Evolved it goes on from each of them, up to nine in all, nobody twice. Alone with a boss it comes back to him.
// What waits for the same enemy is struck in one blow that counts as all of them, and no more than `rate` land in a second: the
// fastest weapons lose nothing by it, and an iPad draws a hundred cuts a second at most
let kinB = 0, kinN = 0, kinT = -9, kinW = null, kinQ = [];
function kinHit(e, dmg) {
  const L = SKL.kin, s = P.sk.kin, r = L.r * areaMul(), max = s.evo ? L.evoN : L.n[s.lv - 1], v = dmg / grudgeMul(e) * L.f[s.lv - 1];
  const seen = new Set([e]); let from = [e], n = 0;
  const pass = (a, o, hop) => {
    n++;
    if (o.kinK) { o.kinK++; o.kinV += v; return; }
    o.kinK = 1; o.kinV = v; kinQ.push({ a, o, at: time + 0.03 + hop * 0.05 + (n % 4) * 0.012 });
  };
  for (let hop = 0; from.length && n < max && hop < (s.evo ? 3 : 1); hop++) {
    const next = [];
    for (const a of from) for (const o of wpnNear(max + 1, a, r)) {
      if (n >= max || next.length >= (s.evo ? 3 : max) * from.length) break;
      if (seen.has(o) || o.gold) continue;
      seen.add(o); next.push(o); pass(a, o, hop);
    }
    from = next;
  }
  if (!n && e.hp > 0) for (let i = 0; i < (s.evo ? 3 : 1); i++) pass(e, e, 0);
}
function tickKin(dt) {
  kinB = Math.min(SKL.kin.burst, kinB + SKL.kin.rate * dt);
  if (!kinQ.length) return;
  const wait = [];
  for (const q of kinQ) {
    const { a, o } = q;
    if (o.dead) { o.kinK = 0; continue; }
    if (time < q.at || kinB < 1) { wait.push(q); continue; }
    kinB--;
    const v = o.kinV, k = o.kinK; o.kinK = 0;
    if (!SIM && a !== o && wFx.length < 46) fxAdd({ k: 'cut', x0: a.x, y0: hitY(a), x1: o.x, y1: hitY(o), d: 0.13 });
    if (!SIM && fxRoom('fx_slashH', 6)) spawnFx('fx_slashH', o.x, hitY(o), o.x < a.x ? -1 : 1, 0.14, 0.55, { rt: true, rot: rand(-0.7, 0.7) });
    kinSay(o, k);
    kinVenom(a, o);
    damageEnemy(o, { dmg: v, n: k, raw: true, kb: 90, radius: 1, stop: 0, gauge: 0.1, skill: true, src: 'kin' }, { x: a.x, y: a.y - 1, ax: 0, ay: 0 });
  }
  kinQ = wait;
}
// how many have paid in one go: the count climbs beside the hero with a note a step higher each time, and starts over after a breath
function kinSay(o, k) {
  if (SIM) return;
  if (time - kinT > 0.4) kinN = 0;
  kinT = time; kinN += k;
  SFX.chain(kinN);
  if (kinN < 6 || banner && banner.boss) return;   // the boss is speaking
  if (!kinW || kinW.life <= 0 || !nums.includes(kinW)) nums.push(kinW = { x: o.x, y: hitY(o) - 60, life: 0.7, max: 0.7, vy: 0, c: true, col: '#ff8a5a', txt: '', ev: true });
  const w = kinW; w.txt = `연좌제 ${kinN.toLocaleString()}대`; w.size = 24 + Math.min(30, kinN * 0.7); w.life = w.max;
  w.x = lerp(w.x, clamp(o.x, P.x - 260, P.x + 260), 0.12); w.y = lerp(w.y, Math.min(hitY(o) - 70, P.y - 200), 0.12);   // never over the hero
}
function tickPiles(dt) {
  const s = P.sk; if (!s.venom && !s.grudge && !s.kin) return;
  tickKin(dt);
  for (const e of enemies) {
    if (e.dead) continue;
    if (e.grd > 0 && (e.grdT -= dt) <= 0) e.grd = 0;
    if (!(e.ven > 0)) continue;
    if ((e.venT -= dt) <= 0) { e.ven = 0; continue; }
    if ((e.venTick -= dt) > 0) continue;
    e.venTick += 0.4;
    damageEnemy(e, { dmg: SKL.venom.dps[s.venom ? s.venom.lv - 1 : 0] * e.ven * 0.4, kb: 0, radius: 1, stop: 0, gauge: 0.1, skill: true, src: 'venom', dot: true, soft: true, col: '#8fdc3c' }, { x: e.x, y: e.y - 1, ax: 0, ay: 0 });
  }
}
// what has piled up so far, on the skill's slot in the HUD (11_render.js)
const mulTxt = m => m < 10 ? `+${Math.round((m - 1) * 100)}%` : `×${manTxt(m)}`;
function pileTxt(id) {
  if (id === 'ledger') { const m = ledgerMul(); return m > 1.005 ? mulTxt(m) : ''; }
  let top = 0;
  if (id === 'grudge') { for (const e of enemies) if (!e.dead && e.grd > top) top = e.grd; return top > 1 ? `${top}대` : ''; }
  if (id === 'venom') { for (const e of enemies) if (!e.dead && e.ven > top) top = e.ven; return top >= 2 ? manTxt(top) : ''; }
  return '';
}
// over the boss, or the one with the most on him: how many blows, how deep the poison. Screen space, with the damage numbers
function drawPiles() {
  if (!P.sk.venom && !P.sk.grudge) return;
  let e = boss && !boss.dead ? boss : null;
  if (!e) for (const q of enemies) if (!q.dead && (q.ven || 0) + (q.grd || 0) > (e ? (e.ven || 0) + (e.grd || 0) : 24)) e = q;
  if (!e) return;
  const [x, y] = toScreen(e.x, e.y - e.z - e.hgt - 26), rows = [];
  if (e.ven >= 5) rows.push([`독 ${manTxt(e.ven)}중첩`, '#8fdc3c']);
  if (e.grd >= 5) rows.push([`${e.grd.toLocaleString()}대째`, PAL.candle]);
  // a boss: on his bar, under nobody's feet. The numbers and what he says already share the room over his head
  if (e === boss) { let rx = W / 2 + 280; for (const [t, c] of rows) { setFont(15, 400); rx -= ptext(t, rx, H - 72, c, { align: 'right', out: PAL.ink }) + 14; } return; }
  if (inRects(hudRects(), x, y, 14)) return;
  rows.forEach(([t, c], i) => { setFont(15, 400); ptext(t, x, y - i * 18, c, { align: 'center', out: PAL.ink }); });
}
