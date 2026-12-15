"use strict";
// ================================================================ setup
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const W = 1280, H = 720;
let SC = 1;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const s = Math.min(innerWidth / W, innerHeight / H);
  cv.style.width = W * s + 'px'; cv.style.height = H * s + 'px';
  cv.width = Math.round(W * s * dpr); cv.height = Math.round(H * s * dpr);
  SC = cv.width / W;
}
addEventListener('resize', resize); resize();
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
function setMouse(e) { const r = cv.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width * W; my = (e.clientY - r.top) / r.height * H; }
cv.addEventListener('mousemove', e => { setMouse(e); mouseMoved = true; });
cv.addEventListener('mousedown', e => { cv.focus(); setMouse(e); pressed['Mouse' + e.button] = true; initAudio(); });
cv.addEventListener('contextmenu', e => e.preventDefault());
const down = (...ks) => ks.some(k => keys[k]);
const hit = (...ks) => ks.some(k => pressed[k]);
const anyPressed = () => Object.keys(pressed).length > 0;

// ================================================================ audio (synth)
let AC = null, master, noiseBuf;
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    const comp = AC.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 8;
    master = AC.createGain(); master.gain.value = 0.55 * optVal('vol');
    master.connect(comp); comp.connect(AC.destination);
    noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    loadSamples();
  } catch (e) { AC = null; }
}
let SIM = false;
function sNoise(dur, f0, f1, q, gain, type = 'bandpass') {
  if (!AC || SIM) return;
  const t = AC.currentTime;
  const src = AC.createBufferSource(); src.buffer = noiseBuf;
  src.playbackRate.value = rand(0.8, 1.2);
  const fl = AC.createBiquadFilter(); fl.type = type; fl.Q.value = q;
  fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(fl); fl.connect(g); g.connect(master);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
}
function sTone(f0, f1, dur, gain, type = 'sine') {
  if (!AC || SIM) return;
  const t = AC.currentTime;
  const o = AC.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
const sfxLast = {};
function throttle(name, ms) {
  const n = performance.now();
  if (sfxLast[name] && n - sfxLast[name] < ms) return false;
  sfxLast[name] = n; return true;
}
// 샘플 재생: assets/sfx.js(오픈소스 CC0 효과음, build_sfx.py 로 생성)를 디코딩해 둔다.
const SB = {};
function loadSamples() {
  if (typeof SFX_DATA === 'undefined') return;
  for (const name in SFX_DATA) {
    SB[name] = [];
    SFX_DATA[name].forEach(b64 => {
      const bin = atob(b64), u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      AC.decodeAudioData(u8.buffer, buf => SB[name].push(buf), () => {});
    });
  }
}
function play(name, gain = 1, rate = 1, jit = 0.08) {
  if (!AC || SIM || !SB[name] || !SB[name].length) return;
  const arr = SB[name], buf = arr[(Math.random() * arr.length) | 0];
  const src = AC.createBufferSource(); src.buffer = buf;
  src.playbackRate.value = rate * (1 + rand(-jit, jit));
  const g = AC.createGain(); g.gain.value = gain;
  src.connect(g); g.connect(master); src.start();
}
const SFX = {
  swing(p = 1) { play('swing', 0.7, 0.8 + p * 0.25); },
  hit(heavy) {
    if (!throttle('hit', 28)) return;
    play('hit', 0.8, 1);
    sTone(170, 45, 0.1, 0.35, 'sine');
    if (heavy) { play('hitH', 1, 0.9); sTone(100, 30, 0.28, 0.55, 'triangle'); }
  },
  kill() { if (!throttle('kill', 70)) return; play('kill', 0.45, 0.9, 0.2); },
  hurt() { play('hurt', 0.9, 1, 0.1); sTone(120, 40, 0.2, 0.35, 'sine'); },
  dash() { play('dash', 0.6, 1.1); },
  charge() { play('charge', 0.6, 0.9); },
  special() { play('special', 1, 1, 0.03); sTone(70, 18, 1.0, 0.8, 'sine'); },
  slam() { play('slam', 1, 0.85); sTone(80, 25, 0.45, 0.7, 'sine'); },
  bossSwing() { play('bossSwing', 0.9, 0.6); },
  shoot() { if (!throttle('shoot', 80)) return; play('shoot', 0.5, 1.3, 0.12); },
  orb() { play('coin', 0.6, 1.3); },
  wave() { play('wave', 0.9, 0.8); sTone(55, 50, 1.0, 0.3, 'sawtooth'); },
  boss() { play('boss', 1, 0.7, 0.02); sTone(40, 36, 1.8, 0.5, 'sawtooth'); },
  clear() { play('clear', 0.9, 1); },
  gem(n) { if (!throttle('gem', 30)) return; play('coin', 0.35, Math.pow(2, Math.min(n, 24) / 24), 0.02); },
  lvl() { play('lvl', 0.8, 1.2); play('clear', 0.6, 1.2); },
  card(r) {
    if (r >= 3) { play('special', 0.7, 1.3); play('clear', 0.8, 1.4); }
    else if (r >= 2) play('clear', 0.6, 1.2);
    else play('card', 0.5, 1.2);
  },
  pick() { play('pick', 0.9, 1); },
  ui() { play('ui', 0.6, 1); },
  hover() { if (!throttle('hover', 50)) return; play('hover', 0.4, 1.2); },
  whoosh() { play('whoosh', 0.5, 1.2); },
  // ultimate pressed before the gauge is full: a short, dull click
  deny() { if (!throttle('deny', 200)) return; play('hover', 0.35, 0.55, 0); sTone(150, 110, 0.07, 0.12, 'square'); },
};
