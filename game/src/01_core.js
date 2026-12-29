"use strict";
// ================================================================ setup
const cv = document.getElementById('c'), ctx = cv.getContext('2d', { alpha: false });   // opaque: the page behind never has to be blended in
const W = 1280, H = 720;
let SC = 1;
// The canvas is drawn at a whole multiple of 1280x720 (SC = 1, 2, ...) so pixel fonts and sprite texels land on
// whole device pixels; CSS then fits it to the window (nearest-neighbour when enlarging, smooth when shrinking).
// A phone or tablet held upright still gets the game lying down: the page is turned a quarter instead (ROT). Safari has no way
// to lock the orientation, and where there is one (Android, in full screen) this is never reached
// fingers are what this device is mainly used with (a laptop with a touch screen is not)
const COARSE = matchMedia('(pointer: coarse)').matches;
const HAND = navigator.maxTouchPoints > 0 && matchMedia('(any-pointer: coarse)').matches;
let ROT = false;
function resize() {
  ROT = HAND && innerHeight > innerWidth;
  const vw = ROT ? innerHeight : innerWidth, vh = ROT ? innerWidth : innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  // whole multiple at or just under the window: 1.5x is drawn at 1x and enlarged (blocky, cheap: a 2x canvas costs
  // four times the fill and dropped a crowded fight to ~20 fps in a software-rendered browser); 1.75x and up at 2x
  const s = Math.min(vw / W, vh / H), k = Math.max(1, Math.floor(s * dpr + 0.25));
  const cw = Math.round(W * s), ch = Math.round(H * s);
  // whole-pixel position (a centred canvas at x.5 would be resampled and go soft)
  cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
  // turned about its own top left corner, which then has to be at the top right of the page
  cv.style.transformOrigin = '0 0'; cv.style.transform = ROT ? 'rotate(90deg)' : '';
  cv.style.left = (ROT ? (innerWidth + ch) / 2 | 0 : (innerWidth - cw) / 2 | 0) + 'px'; cv.style.top = ((innerHeight - (ROT ? cw : ch)) / 2 | 0) + 'px';
  cv.width = W * k; cv.height = H * k;
  cv.style.imageRendering = s * dpr >= k ? 'pixelated' : 'auto';
  SC = k;
}
// iPad Safari reports the old size for a moment after full screen or a turn, so it is read again a little later
const resizeSoon = () => { resize(); setTimeout(resize, 120); setTimeout(resize, 500); };
addEventListener('resize', resize); for (const ev of ['orientationchange', 'fullscreenchange', 'webkitfullscreenchange']) addEventListener(ev, resizeSoon);
resize();
// a point of the page in game coordinates
function toGame(cx, cy) {
  const r = cv.getBoundingClientRect();
  return ROT ? [(cy - r.top) / r.height * W, (r.right - cx) / r.width * H] : [(cx - r.left) / r.width * W, (cy - r.top) / r.height * H];
}
// full screen, by either name (Safari before 16.4 only has the webkit one). iPhone Safari has none: there the page opened from
// the home screen is what fills the screen (manifest.webmanifest and the apple- tags in index.html)
const PC = window.desktop || null;   // the Windows app (desktop/): its window goes full screen, so Esc stays the pause key
const FS = {
  get on() { return PC ? PC.isFull() : !!(document.fullscreenElement || document.webkitFullscreenElement) || FS.app; },
  app: !!PC || navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches,
  get can() { const d = document.documentElement; return !PC && !!(d.requestFullscreen || d.webkitRequestFullscreen) && (document.fullscreenEnabled || document.webkitFullscreenEnabled) !== false; },
  fails: 0,
  enter() {
    if (PC) { PC.setFull(true); return; }
    const d = document.documentElement, rq = d.requestFullscreen || d.webkitRequestFullscreen; if (!rq) return;
    const lock = () => { const o = screen.orientation; if (HAND && o && o.lock) o.lock('landscape').catch(() => {}); };
    try { const p = rq.call(d, { navigationUI: 'hide' }); if (p && p.then) p.then(() => { FS.fails = 0; lock(); }, () => { FS.fails++; }); else setTimeout(() => FS.on ? lock() : FS.fails++, 600); } catch (e) { FS.fails++; }
  },
  leave() { if (PC) { PC.setFull(false); return; } const x = document.exitFullscreen || document.webkitExitFullscreen; try { const p = x && x.call(document); if (p && p.catch) p.catch(() => {}); } catch (e) { /* already out */ } },
};
cv.focus();

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const pick = arr => arr[(Math.random() * arr.length) | 0];

// ================================================================ input
const keys = {}, pressed = {};
const BLOCK = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'];
addEventListener('keydown', e => {
  if (!keys[e.code]) pressed[e.code] = true;
  keys[e.code] = true;
  if (BLOCK.includes(e.code)) e.preventDefault();
  initAudio();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
let mx = -1, my = -1, mouseMoved = false;
function setMouse(e) { [mx, my] = toGame(e.clientX, e.clientY); }
cv.addEventListener('mousemove', e => { setMouse(e); mouseMoved = true; });
cv.addEventListener('mousedown', e => { cv.focus(); setMouse(e); pressed['Mouse' + e.button] = true; if (e.button === 0) keys.Mouse0 = state === 'play'; initAudio(); });   // held counts from a press in the fight: the click on a card is no attack
addEventListener('mouseup', e => { if (e.button === 0) keys.Mouse0 = false; });
cv.addEventListener('contextmenu', e => e.preventDefault());
const down = (...ks) => ks.some(k => keys[k]);
const hit = (...ks) => ks.some(k => pressed[k]);
const anyPressed = () => Object.keys(pressed).length > 0;


// ================================================================ audio
// Samples only (no oscillators): assets/sfx.js (SFX_DATA, made by build_sfx.py from CC0 packs, every clip already
// normalised to its group's loudness) and assets/music/*.mp3 (fetched, music.json holds the loop points).
// Routing: voices -> sfx bus -> low-pass (muffled while paused / level-up) ┐
//          menu sounds -> ui bus ──────────────────────────────────────────┼-> limiter -> speakers
//          music -> music bus -> low-pass ────────────────────────────────┘   (wind ambience rides the sfx bus)
// Per sound (SOUND): gain, random pitch (semitones) and gain (dB) per play, voice limit, retrigger time, priority, bus.
let AC = null, SIM = false;
const AUD = { buf: {}, music: {}, info: null, raw: null, bus: null, voices: [], last: {}, recent: {}, cur: null, amb: null,
  stats: { plays: 0, dropped: 0, stolen: 0, maxVoices: 0, ticks: 0, limTicks: 0, limMax: 0 } };
// bus levels, set from recordings of bot play (see README '소리'): fight sfx about -18 LUFS, battle music about 6 dB under it
const SFX_BASE = 0.5, UI_BASE = 0.8, MUS_BASE = 0.5, AMB_BASE = 0.9, MAX_VOICES = 24;
//            g: gain  pj: ±pitch semitones  gj: ±gain dB  max: voices of this sound  cd: retrigger ms  pr: priority (high wins)
const SOUND = {
  swing:    { g: 0.85, pj: 0.6, gj: 1.5, max: 3, cd: 30, pr: 3 },
  swingH:   { g: 0.9, pj: 0.5, gj: 1.5, max: 2, cd: 30, pr: 3 },
  hitF:     { g: 1, pj: 0.7, gj: 1.5, max: 3, cd: 25, pr: 3 },
  hitB:     { g: 1, pj: 0.7, gj: 1.5, max: 3, cd: 25, pr: 3 },
  hitA:     { g: 1, pj: 0.6, gj: 1.5, max: 3, cd: 25, pr: 3 },
  hitH:     { g: 0.9, pj: 0.5, gj: 1, max: 2, cd: 40, pr: 3 },
  killF:    { g: 0.85, pj: 1, gj: 2, max: 4, cd: 35, pr: 2 },
  killBat:  { g: 0.8, pj: 1.2, gj: 2, max: 3, cd: 35, pr: 2 },
  killBone: { g: 0.85, pj: 1, gj: 2, max: 3, cd: 35, pr: 2 },
  killBig:  { g: 1, pj: 0.5, gj: 1, max: 2, cd: 60, pr: 3 },
  groan:    { g: 0.7, pj: 1, gj: 2, max: 2, cd: 180, pr: 1 },
  groanBig: { g: 0.9, pj: 0.6, gj: 1, max: 1, cd: 300, pr: 2 },
  hurt:     { g: 1, pj: 0.5, gj: 1, max: 2, cd: 80, pr: 4 },
  die:      { g: 1, pj: 0, gj: 0, max: 1, cd: 500, pr: 5 },
  dash:     { g: 0.8, pj: 0.6, gj: 1, max: 2, cd: 60, pr: 3 },
  charge:   { g: 0.9, pj: 0.2, gj: 0, max: 1, cd: 200, pr: 4 },
  special:  { g: 1, pj: 0.3, gj: 0, max: 2, cd: 100, pr: 5 },
  slam:     { g: 0.9, pj: 0.6, gj: 1, max: 3, cd: 50, pr: 3 },
  massKill: { g: 0.9, pj: 0, gj: 0, max: 1, cd: 500, pr: 4 },
  bossSwing:{ g: 1, pj: 0.4, gj: 1, max: 2, cd: 60, pr: 4 },
  shoot:    { g: 0.7, pj: 1, gj: 2, max: 3, cd: 70, pr: 1 },
  boss:     { g: 1, pj: 0, gj: 0, max: 1, cd: 400, pr: 5 },
  roar:     { g: 1, pj: 0.3, gj: 0, max: 1, cd: 400, pr: 5 },
  bolt:     { g: 0.75, pj: 0.8, gj: 1.5, max: 2, cd: 80, pr: 2 },
  orb:      { g: 0.8, pj: 0.3, gj: 0, max: 2, cd: 60, pr: 2 },
  gem:      { g: 0.55, pj: 0.15, gj: 1, max: 4, cd: 28, pr: 1 },
  chain:    { of: 'gem', g: 0.6, pj: 0, gj: 0, max: 3, cd: 35, pr: 2 },   // of: plays another sound's file
  wave:     { g: 0.9, pj: 0, gj: 0, max: 1, cd: 500, pr: 4 },
  clear:    { g: 0.85, pj: 0, gj: 0, max: 1, cd: 300, pr: 4 },
  lvl:      { g: 0.8, pj: 0, gj: 0, max: 1, cd: 300, pr: 4, bus: 'ui' },
  card:     { g: 0.8, pj: 0.5, gj: 1, max: 3, cd: 30, pr: 2, bus: 'ui' },
  cardRare: { g: 0.85, pj: 0.3, gj: 0, max: 2, cd: 60, pr: 2, bus: 'ui' },
  cardEpic: { g: 0.85, pj: 0, gj: 0, max: 1, cd: 200, pr: 3, bus: 'ui' },
  pick:     { g: 0.85, pj: 0.4, gj: 1, max: 2, cd: 40, pr: 2, bus: 'ui' },
  ui:       { g: 0.8, pj: 0.3, gj: 1, max: 2, cd: 30, pr: 2, bus: 'ui' },
  hover:    { g: 0.7, pj: 0.4, gj: 1, max: 2, cd: 45, pr: 1, bus: 'ui' },
  banish:   { g: 0.85, pj: 0.4, gj: 0, max: 1, cd: 100, pr: 2, bus: 'ui' },
  whoosh:   { g: 0.8, pj: 0.4, gj: 0, max: 1, cd: 80, pr: 2, bus: 'ui' },
  deny:     { g: 0.8, pj: 0.3, gj: 0, max: 1, cd: 200, pr: 1, bus: 'ui' },
};
// the music files start downloading right away; decoding waits for the audio context (first key press or click)
try {
  AUD.raw = fetch('assets/music/music.json', { cache: 'no-cache' }).then(r => r.json()).then(info => {
    AUD.info = info;
    return Object.fromEntries(Object.keys(info).map(n => [n, fetch('assets/music/' + info[n].file).then(r => r.arrayBuffer())]));
  }).catch(() => null);
} catch (e) { AUD.raw = null; }

function initAudio() {
  if (AC) { if (AC.state === 'suspended' && !document.hidden) AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    // safety limiter: fast and hard, only touches peaks above -3 dBFS. The compressor node adds its own make-up gain
    // ((1 / gain at 0 dBFS) ^ 0.6 in the Web Audio spec, +1.7 dB here, measured the same in Chromium); 'post' takes it back out
    const lim = AC.createDynamicsCompressor(), post = AC.createGain(), T = -3, R = 20;
    lim.threshold.value = T; lim.knee.value = 0; lim.ratio.value = R; lim.attack.value = 0.002; lim.release.value = 0.12;
    post.gain.value = Math.pow(10, -0.6 * -T * (1 - 1 / R) / 20);
    lim.connect(post); post.connect(AC.destination);
    const mk = (lp) => { const g = AC.createGain(), f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 20000; f.Q.value = 0.5; g.connect(f); f.connect(lim); return { g, f, lp }; };
    const sfx = mk(), mus = mk(), ui = AC.createGain(); ui.connect(lim);
    AUD.bus = { lim, sfx: sfx.g, sfxLP: sfx.f, mus: mus.g, musLP: mus.f, ui, musTrim: AC.createGain() };
    AUD.bus.musTrim.connect(mus.g);
    audioOpts();
    for (const name in (typeof SFX_DATA !== 'undefined' ? SFX_DATA : {})) {
      AUD.buf[name] = [];
      SFX_DATA[name].forEach((b64, i) => {
        const bin = atob(b64), u8 = new Uint8Array(bin.length);
        for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
        AC.decodeAudioData(u8.buffer, buf => { AUD.buf[name][i] = buf; }, () => {});
      });
    }
    if (AUD.raw) AUD.raw.then(m => { if (m) for (const n in m) m[n].then(ab => AC.decodeAudioData(ab, b => { AUD.music[n] = b; }, () => {})).catch(() => {}); });
    setInterval(audioTick, 50);
  } catch (e) { AC = null; }
}
// the volume rows of the options (10_menus.js): 효과음 -> sfx + ui buses, 음악 -> music bus
function audioOpts() {
  if (!AC) return;
  const t = AC.currentTime, v = optVal('vol'), m = optVal('music');
  AUD.bus.sfx.gain.setTargetAtTime(SFX_BASE * v, t, 0.03);
  AUD.bus.ui.gain.setTargetAtTime(UI_BASE * v, t, 0.03);
  AUD.bus.mus.gain.setTargetAtTime(MUS_BASE * m, t, 0.05);
}
document.addEventListener('visibilitychange', () => { if (AC) { if (document.hidden) AC.suspend(); else AC.resume(); } });

// pick a variation: never the one just played (with 4+ variations, not the last two either)
function pickBuf(name) {
  const arr = AUD.buf[name], n = arr.length;
  if (!n) return null;
  const rec = AUD.recent[name] || (AUD.recent[name] = []), avoid = n >= 4 ? 2 : n >= 2 ? 1 : 0;
  let i, tries = 0;
  do { i = (Math.random() * n) | 0; } while (++tries < 12 && (!arr[i] || rec.slice(-avoid).includes(i)));
  if (!arr[i]) return null;
  rec.push(i); if (rec.length > 4) rec.shift();
  return arr[i];
}
function stopVoice(v, fade = 0.03) {
  const t = AC.currentTime;
  v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t + fade);
  try { v.src.stop(t + fade + 0.01); } catch (e) {}
  v.dead = true;
}
// world x -> stereo position (camera space): mild, never hard left/right
function panOf(x) {
  if (x === undefined || x === null || typeof cam === 'undefined') return [0, 1];
  const sx = (x - cam.x) * cam.zoom + W / 2, off = Math.max(0, Math.abs(sx - W / 2) - W / 2);
  return [clamp((sx - W / 2) / (W / 2), -1, 1) * 0.55, Math.max(0.35, 1 - off / 700)];
}
function play(name, o = {}) {
  if (!AC || SIM || AC.state !== 'running') return;
  const d = SOUND[name], st = AUD.stats;
  if (!d || !AUD.buf[d.of || name]) return;
  const now = AC.currentTime * 1000;
  if (AUD.last[name] && now - AUD.last[name] < d.cd) { st.dropped++; return; }
  AUD.voices = AUD.voices.filter(v => !v.dead);
  const bus = d.bus || 'sfx', same = AUD.voices.filter(v => v.name === name);
  if (same.length >= d.max) {
    if (d.pr <= 1) { st.dropped++; return; }        // low-priority spam: the new one waits
    stopVoice(same[0]); st.stolen++;                   // otherwise the oldest of the same sound gives way
  }
  if (bus === 'sfx') {
    const onBus = AUD.voices.filter(v => !v.dead && v.bus === 'sfx');
    if (onBus.length >= MAX_VOICES) {
      let w = null;
      for (const v of onBus) if (v.pr <= d.pr && (!w || v.pr < w.pr || v.pr === w.pr && v.t0 < w.t0)) w = v;
      if (!w) { st.dropped++; return; }
      stopVoice(w); st.stolen++;
    }
  }
  const buf = pickBuf(d.of || name);
  if (!buf) return;
  AUD.last[name] = now;
  const src = AC.createBufferSource(); src.buffer = buf;
  src.playbackRate.value = (o.rate || 1) * Math.pow(2, rand(-d.pj, d.pj) / 12);
  const [pan, att] = panOf(o.x);
  const g = AC.createGain();
  // several copies of one sound at once: each new one a bit quieter, so a pile-up does not just add up
  g.gain.value = d.g * (o.g || 1) * att * Math.pow(10, rand(-d.gj, d.gj) / 20) * Math.pow(0.85, Math.min(3, same.length));
  src.connect(g);
  let out = g;
  if (pan && AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
  out.connect(bus === 'ui' ? AUD.bus.ui : AUD.bus.sfx);
  const v = { name, src, g, bus, pr: d.pr, t0: now, dead: false };
  src.onended = () => { v.dead = true; };
  AUD.voices.push(v); st.plays++;
  st.maxVoices = Math.max(st.maxVoices, AUD.voices.filter(q => !q.dead).length);
  src.start();
}
// ---------------------------------------------------------------- music and ambience, driven by the game state
const MUS_TRIM = { title: 1, battle: 0.8, boss: 0.85 }, MUS_XF = 1.4;
const FRONT = new Set(['title', 'shop', 'chars', 'duty', 'ledger', 'ach', 'acct', 'gacha', 'armory', 'arcade']);   // screens outside a run
function musicWant() {
  if (typeof state === 'undefined') return null;
  if (state === 'over') return overT > 3 ? 'title' : null;
  if (FRONT.has(state) || state === 'options' && (!optUI || optUI.from !== 'paused')) return 'title';
  return boss && !boss.dead ? 'boss' : 'battle';
}
function musicSwitch(name) {
  const t = AC.currentTime;
  if (AUD.cur) { const c = AUD.cur; c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(0, t + MUS_XF); try { c.src.stop(t + MUS_XF + 0.05); } catch (e) {} }
  AUD.cur = null;
  const b = name && AUD.music[name], inf = AUD.info && AUD.info[name];
  if (!b || !inf) return;
  const src = AC.createBufferSource(); src.buffer = b; src.loop = true; src.loopStart = inf.loopStart; src.loopEnd = inf.loopEnd;
  const g = AC.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(MUS_TRIM[name] || 1, t + (name === 'boss' ? 0.6 : MUS_XF));
  src.connect(g); g.connect(AUD.bus.musTrim); src.start(t);
  AUD.cur = { name, src, g };
}
function audioTick() {
  if (!AC || AC.state !== 'running' || typeof state === 'undefined') return;
  const want = musicWant(), cur = AUD.cur ? AUD.cur.name : null;
  if (want !== cur && (want === null || AUD.music[want])) musicSwitch(want);
  if (!AUD.amb && AUD.music.wind && AUD.info.wind) {
    const src = AC.createBufferSource(); src.buffer = AUD.music.wind; src.loop = true; src.loopStart = AUD.info.wind.loopStart; src.loopEnd = AUD.info.wind.loopEnd;
    const g = AC.createGain(); g.gain.value = 0; src.connect(g); g.connect(AUD.bus.sfx); src.start();
    AUD.amb = { src, g };
  }
  // menus over the fight muffle the world; the breather between waves drops the music back; the wind fills the quiet parts
  const menu = state === 'paused' || state === 'levelup' || state === 'chest' || state === 'area' || state === 'options' && optUI && optUI.from === 'paused';
  const rest = (state === 'play' || menu) && waveState === 'clear';
  const front = FRONT.has(state) || state === 'options' && !menu || state === 'over';
  const t = AC.currentTime, k = menu ? 0.05 : 0.15, B = AUD.bus;
  B.sfxLP.frequency.setTargetAtTime(menu ? 650 : 20000, t, k);
  B.musLP.frequency.setTargetAtTime(menu ? 1400 : rest ? 2600 : 20000, t, k);
  B.musTrim.gain.setTargetAtTime(menu ? 0.6 : rest ? 0.55 : 1, t, rest ? 0.6 : k);
  if (AUD.amb) AUD.amb.g.gain.setTargetAtTime(AMB_BASE * (front ? 1 : rest ? 0.9 : menu ? 0.6 : 0.35), t, 0.5);
  // how often the safety limiter works (should be rare): AUD.stats in the console
  const st = AUD.stats, red = B.lim.reduction; if (t < 2) return;   // the node reports a few dB at start-up with no input
  st.ticks++; if (red < -1) st.limTicks++; st.limMax = Math.min(st.limMax, red);
}
// ---------------------------------------------------------------- game events (x = world position, for panning)
const enemyX = e => e ? e.x : undefined;
const SFX = {
  // p: the attack's swing value (COMBO); low = heavy blade
  swing(p = 1) { if (p <= 0.85) play('swingH', { rate: 0.95 + (p - 0.6) * 0.25 }); else play('swing', { rate: 0.9 + 0.1 * p }); },
  // e: first enemy hit (sets the material: flesh / bone / armour)
  hit(heavy, e) {
    const x = enemyX(e);
    play(!e ? 'hitF' : e.armor || e.boss ? 'hitA' : e.type === 'skull' ? 'hitB' : 'hitF', { x });
    if (heavy) play('hitH', { x });
  },
  kill(e) {
    const x = enemyX(e), t = e && e.type;
    if (t === 'knight') return;   // the boss's death is SFX.boss + SFX.special
    if (t === 'brute') { play('killBig', { x }); play('groanBig', { x }); return; }
    play(t === 'bat' ? 'killBat' : t === 'skull' ? 'killBone' : 'killF', { x });
    if (t === 'ghoul' && Math.random() < 0.3) play('groan', { x });
  },
  hurt() { play('hurt'); },
  die() { play('die'); },
  dash() { play('dash'); },
  charge() { play('charge'); },
  special() { play('special'); },
  slam(x) { play('slam', { x }); },
  massKill() { play('massKill'); },
  bossSwing(x) { play('bossSwing', { x }); },
  shoot(x) { play('shoot', { x }); },
  boss(x) { play('boss', { x }); },
  roar(x) { play('roar', { x }); },
  bolt() { play('bolt'); },
  orb() { play('orb'); },
  wave() { play('wave'); },
  clear() { play('clear'); },
  // n: crystals picked up in a row; the pitch climbs up to a fifth
  gem(n) { play('gem', { rate: Math.pow(2, Math.min(n, 14) * 0.5 / 12) }); },
  // k-th leap of one poison chain: starts low, a semitone up each time
  chain(k) { play('chain', { rate: 0.55 * Math.pow(2, Math.min(k, 20) / 12) }); },
  lvl() { play('lvl'); },
  card(r) { play(r >= 3 ? 'cardEpic' : r >= 2 ? 'cardRare' : 'card'); if (r >= 4) play('clear'); },
  pick() { play('pick'); },
  ui() { play('ui'); },
  hover() { play('hover'); },
  whoosh() { play('whoosh'); },
  banish() { play('banish'); },
  // ultimate pressed before the gauge is full: a short, dull click
  deny() { play('deny'); },
};
