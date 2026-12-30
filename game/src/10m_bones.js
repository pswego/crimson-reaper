"use strict";
// ================================================================ the grave of the last run and whoever lies in it (docs/design/team-2-endless.md 6, team-3-meta.md 4.4)
// Where a run ended the next one finds a stone. Stepping on it fills the hero up and pays a tenth of what that run had earned: one push at
// the spot where he got stuck. Beside the stone stands the hero of that run. He does nothing until he has been struck three times, then he
// fights with his own two moves, and whoever beats him may take one of the skills that run had. Stone and ghost stay until the run is over
// SAVE.bones: the last three, each [wave, x, y, who did it, hero, weapon, [skills], stones]. Arrays all the way down: the cloud merges
// objects field by field (10i_cloud.js) and would mix the graves of two devices. Used ones are struck off when the run is settled
const BONE = { from: 3, ghost: 6, keep: 3, cut: 0.1, hits: 3, near: 170, gap: 2.5, side: 145, r: 46, dmg: 0.6, cap: 0.3, hp: 1.6, orb: 25, stone: w => 300 + 20 * w };
const BONE_ID = { id: 'me', name: '지난번의 나', col: '#a6fcdb' };
const bones = () => Array.isArray(SAVE.bones) ? SAVE.bones.filter(b => Array.isArray(b) && b[0] > 0 && CHAR_BY[b[4]]) : [];
// a stone never stands in a boss wave: the wave before has it
const boneWave = b => Math.max(1, b[0] % 5 ? b[0] : b[0] - 1);
const bonesOff = () => SIM || run.free;   // runs that set no records find none and leave none
function boneRoll() {   // end of nextWave
  if (bonesOff() || wave % 5 === 0) return;
  const G = run.bones || (run.bones = []);
  for (const b of bones()) {
    const key = JSON.stringify(b); if (boneWave(b) > wave || G.some(g => g.key === key)) continue;
    let x = clamp(b[1], 160, ARENA.w - 160), y = clamp(b[2], 170, ARENA.h - 120);   // clear of the scenery and of each other
    for (let k = 0; k < 12 && [...propList, ...G].some(q => Math.abs(q.x - x) < 110 && Math.abs(q.y - y) < 90); k++) { x = clamp(b[1] + rand(-60, 60) * (k + 1), 160, ARENA.w - 160); y = clamp(b[2] + rand(-40, 40) * (k + 1), 170, ARENA.h - 120); }
    const s = x < ARENA.w / 2 ? 1 : -1; G.push({ key, b, x, y, gx: x + s * BONE.side, gy: y + 14, face: -s, hgt: ATLAS[(CHAR_BY[b[4]].pre || '') + 'idle'][0][5], n: 0, up: b[0] < BONE.ghost, t: time });
    run.boneSay = b;
  }
}
const boneName = b => `${CHAR_BY[b[4]].name}, 웨이브 ${b[0]}`;
function boneTick() {   // updateWaves
  if (run.boneSay && !banner && !run.nickSay) { banner = { text: '지난 판 무덤', sub: boneName(run.boneSay), t: 0, dur: 2.6, thin: true }; run.boneSay = null; }
  for (const g of run.bones || []) if (!g.paid && gDist(P.x, P.y, g.x, g.y) < BONE.r) {
    g.paid = g.used = true; const n = Math.round((g.b[7] || 0) * BONE.cut / 10) * 10;
    healP(P.maxHp - P.hp); P.gauge = 100; if (n) stoneAdd('bone', n, P.x, P.y - 165);
    fxRing(g.x, g.y, 130, '#4ff0d0', { w: 5 }); SFX.orb(); addShake(4);
  }
  // the skill he leaves: never in the face of a boss
  if (run.boneGift && time > run.boneGift.at && state === 'play' && !lvUI && !(pendingLv > 0) && !chests.length && P.hp > 0 && !(boss && !boss.dead)) { const c = run.boneGift.cards; run.boneGift = null; openBoneGift(c); }
}
// the hero's own swings only (04_combat.js doHit): skills and weapon abilities go off by themselves. From close by and one after the other,
// or a fight that happens to pass the grave would wake him
function boneStruck(h) {
  if (!run.bones || h.skill || h.src) return;
  for (const g of run.bones) {
    if (g.up || gDist(P.x, P.y, g.gx, g.gy) > BONE.near || !inHitbox(h, g.gx, g.gy, 26)) continue;
    g.n = time - (g.hitT || -9) > BONE.gap ? 1 : g.n + 1; g.hitT = time; spawnFx('fx_spark', g.gx, g.gy - 44, P.face, 0.18, 0.45, { rt: true }); SFX.hit(false);
    if (g.n >= BONE.hits) boneRise(g);
  }
}
function boneRise(g) {
  g.up = g.used = true; const own = ELDER_BY[g.b[4]] || ELDERS[0], base = own.kit.cut ? 'cut' : own.kit.thrust ? 'thrust' : 'swing';
  const e = spawnEnemy('knight', g.gx, g.gy), bt = { hero: g.b[4], name: BONE_ID.name, scale: 1, ph: [], fast: 0.1, gap: [0.8, 1.2], sig: own.sig, kit: { [base]: HEIR.std[base], [own.sig]: [0, ...own.kit[own.sig].slice(1)] } };
  e.boss = false; e.hp = e.maxHp = NICK.hp(wave) * BONE.hp * hpCurve(wave) * (1 + 0.1 * run.curse) * AR.hp; e.dmg = Math.round(Math.min(e.dmg * BONE.dmg, P.maxHp * BONE.cap));
  Object.assign(e, { me: g, nick: BONE_ID, bt, spN: 0, face: g.face, mass: 3, r: 26, hgt: ATLAS[elderPre(bt) + 'idle'][0][5], score: 300, spawnT: 0.2 });
  bossPuff(e); fxRing(g.gx, g.gy, 90, '#a6fcdb', { w: 4 }); SFX.roar(g.gx);
}
// he is down (05d_nicks.js nickFell)
function boneFell(e) {
  haz = haz.filter(h => h.own !== e);
  orbs.push({ x: e.x, y: e.y, z: 20, vz: 300, life: 15, heal: BONE.orb });
  const cards = boneCards(e.me.b[6]);
  if (cards.length) run.boneGift = { cards, at: time + 1.1 }; else stoneAdd('bone', BONE.stone(wave), P.x, P.y - 165);
}
// up to three of the skills that run had: one in hand goes up a level, one that is not comes in at level 2 while there is room for it
function boneCards(ids) {
  const l = (ids || []).map(id => SK_BY[id]).filter(s => s && !P.banned[s.id] && (P.sk[s.id] ? P.sk[s.id].lv < 5 && !P.sk[s.id].evo : P.skOrder.length < 6));
  return l.slice(0, 3).map((c, i) => withView({ c, kind: 'skill', r: P.sk[c.id] ? 0 : 2, plain: !P.sk[c.id], shown: false, at: 0.12 + i * 0.09 }));
}
function openBoneGift(cards) {
  const c = boneCards(cards.map(k => k.c.id)); if (!c.length) return;   // what a level-up in between has changed
  state = 'levelup'; SFX.lvl(); lvUI = { cards: c, gift: true, t: 0, sel: Math.min(1, c.length - 1), picked: -1, pickT: 0, left: 0, arm: -1, armSkip: false, lock: TOUCH.stick || Object.keys(TOUCH.btn).length ? 0.9 : 0.5 };
}
// a grave further on than this run got (05f_words.js writeCause)
const boneAhead = () => !bonesOff() && bones().some(b => boneWave(b) > wave);
// the run is settled (09_player.js buildTally, after the stones are counted): used graves go, a death leaves one
function boneSettle() {
  if (bonesOff()) return;
  const used = new Set((run.bones || []).filter(g => g.used).map(g => g.key)), l = bones().filter(b => !used.has(JSON.stringify(b)));
  if (P.hp <= 0 && !P.gaveUp && wave >= BONE.from) {
    const sk = P.skOrder.filter(id => P.sk[id]).sort((a, b) => P.sk[b].evo - P.sk[a].evo || P.sk[b].lv - P.sk[a].lv);
    l.push([wave, Math.round(P.x), Math.round(P.y), run.cause && run.cause.name || '', P.char, WPN.def.id, sk, run.gems | 0]);
  }
  if (l.length || SAVE.bones) SAVE.bones = l.slice(-BONE.keep);
}
// ---- pictures
function drawGrave(g) {
  pxEllipse(g.x, g.y, 40, 13, 'rgba(0,0,0,0.45)', ATLAS_PX); const [an, i] = PROP_ART ? ['prop2', 0] : ['prop', 0];
  if (!g.paid && atlasWhite) for (const [ox, oy] of OUTLINE) drawA(atlasWhite, an, i, g.x + ox, g.y + oy, 1, { alpha: blink(2) ? 0.55 : 0.3 });
  drawA(atlasImg, an, i, g.x, g.y, 1, g.paid ? { alpha: 0.6 } : undefined);
}
// asleep: he stands and breathes, half there. A blow shows him white for two frames
function drawBone(g) {
  const pre = CHAR_BY[g.b[4]].pre || '', an = pre + 'idle', fi = (time * 5 | 0) % NF(an), k = time - (g.hitT || -9) < 0.05;
  pxEllipse(g.gx, g.gy, 24, 8, 'rgba(0,0,0,0.3)', ATLAS_PX);
  if (atlasWhite) for (const [ox, oy] of OUTLINE) drawA(atlasWhite, an, fi, g.gx + ox, g.gy + oy, g.face, { alpha: 0.16 });
  drawA(k ? atlasWhite : atlasImg, an, fi, g.gx, g.gy, g.face, { alpha: k ? 0.9 : 0.42 });
}
function drawBoneText() {   // screen space, over the world
  const put = (x, y, t, c, s = 12) => { const [sx, sy] = toScreen(x, y); if (sx < 0 || sx > W || sy < 10 || sy > H || inRects(hudRects(), sx, sy, 12)) return; setFont(s, 700); ptext(t, sx, sy, c, { align: 'center', out: PAL.ink }); };
  for (const g of run.bones || []) {
    if (!g.paid) put(g.x, g.y - 122, boneName(g.b), PAL.teal2);
    if (g.up) continue; put(g.gx, g.gy - g.hgt - 26, BONE_ID.name, PAL.bone); if (gDist(P.x, P.y, g.gx, g.gy) < 260) put(g.gx, g.gy - g.hgt - 12, g.n && time - g.hitT < BONE.gap ? `${BONE.hits - g.n}번 더` : `${BONE.hits}번 치면 일어남`, PAL.bone0);
  }
}
const boneArrows = t => { for (const g of run.bones || []) if (!g.paid) t.push([g.x, g.y - 40, '#4ff0d0']); };
