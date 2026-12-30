"use strict";
// ================================================================ fusions (docs/design/team-1-run.md 2-4, 2026-12-29)
// Two evolved skills that belong together become one in a boss chest: both go on working, the way they work together changes, and one of
// the six slots is free again. The chest gives an evolution first, then a fusion, then levels, so a chest of three or five can evolve a
// skill and fuse it at once. a keeps the slot. Both stay in P.sk, so CASTS (10g_sande.js) and every on-hit skill need no change
const FUSIONS = [
  { id: 'donor', a: 'wound', b: 'spat', name: '헌혈 행사', desc: '튄 피에 맞은 적에게 상처가 통째로 옮아갑니다.' },
  { id: 'purge', a: 'exec', b: 'brand', name: '일괄 처리', desc: '낙인이 터질 때 체력이 25% 이하로 남은 적은 모두 처형합니다.' },
  { id: 'spill', a: 'pool', b: 'boom', name: '기름 유출 사고', desc: '웅덩이가 마르기 직전에 크게 폭발합니다.' },
  { id: 'door', a: 'scythe', b: 'ring', name: '회전문', desc: '낫이 한 바퀴 돌 때마다 충격파가 퍼집니다.' },
  { id: 'shift', a: 'clone', b: 'wave', name: '전 직원 야근', desc: '분신들도 공격할 때마다 검기를 날립니다.' },
  { id: 'spread', a: 'venom', b: 'kin', name: '집단 감염', desc: '연좌제로 같이 맞은 적에게도 독이 3분의 1만큼 쌓입니다.' },
];
const FUS = { donor: 20, purge: 0.25, spillDmg: 90, door: 2 * Math.PI / 3.6, doorDmg: 72, wave: 0.29, shots: 60, venom: 1 / 3 };   // measured with tools/balance/fusions.js
const fusOf = id => FUSIONS.find(f => f.a === id || f.b === id), evolved = id => !!(P.sk[id] && P.sk[id].evo);
const canFuse = f => !P.fus[f.id] && evolved(f.a) && evolved(f.b);
function fuse(f) { P.fus[f.id] = 1; P.skOrder = P.skOrder.filter(id => id !== f.b); SAVE.totals.fus = (SAVE.totals.fus || 0) + 1; return { kind: 'evo', fus: f, id: f.a, ic: SK_BY[f.a].ic, title: f.name, sub: f.desc }; }
// the partner of a skill, when it is in hand and the two are still apart
const fusMate = id => { const f = fusOf(id); if (!f || P.fus[f.id]) return null; const o = f.a === id ? f.b : f.a; return P.sk[o] ? SK_BY[o] : null; };
// the name a skill goes by once it is fused
const fusName = id => { const f = P.fus && fusOf(id); return f && P.fus[f.id] ? f.name : ''; };
// how many wounds blood takes along: all of them, but never more than would make the next one worse off than this one
const woundCarry = (n, o) => P.fus.donor ? clamp(n - (o.wnd || 0), 1, FUS.donor) : 1;
// the clone's own wave, in the way he strikes
function cloneWave(o) { if (P.fus.shift && P.sk.wave && shots.length < FUS.shots) { const n = shots.length; fireWave(P.sk.wave, o); for (let i = n; i < shots.length; i++) shots[i].dmg *= FUS.wave; } }
// a pool that has dried up
function poolEnd(pl) { if (P.fus.spill && booms.length < 30) booms.push({ x: pl.x, y: pl.y, t: 0, gen: 9, r: pl.r / areaMul(), dmg: FUS.spillDmg, src: 'pool' }); }
// a passed-on blow takes a third of the poison of the one it came from; the deeper of the two stays
function kinVenom(a, o) { if (!P.fus.spread || a === o || !(a.ven > 0) || o.gold || o.dead) return; const n = a.ven * FUS.venom; if (n <= (o.ven || 0)) return; if (!(o.ven > 0)) o.venTick = 0.4; o.ven = n; o.venT = SKL.venom.t;
  if (!SIM && wFx.length < 40) fxAdd({ k: 'blood', x0: a.x, y0: hitY(a), e: o, x1: o.x, y1: hitY(o), d: 0.24, c0: '#1f4a1a', c1: '#8fdc3c', sp: 'slime' }); }
// the icon of an owned skill: a fused one shows its partner small in the corner
function skIcon(id, x, y, size, col) {
  drawIcon(id, SK_BY[id].ic, x, y, size, col); const f = P.fus && FUSIONS.find(q => q.a === id && P.fus[q.id]); if (!f) return;
  const s = size * 0.56, bx = px2(x + size * 0.28 - s / 2), by = px2(y - size * 0.28 - s / 2); box(bx - 1, by - 1, s + 2, s + 2, PAL.candle); box(bx, by, s, s, PAL.ink2); drawIcon(f.b, SK_BY[f.b].ic, bx + s / 2, by + s / 2, s, col);
}
