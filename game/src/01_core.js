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
const SFX = {
  swing(p = 1) { sNoise(0.13, 2600 * p, 500, 1.4, 0.22); },
  hit(heavy) {
    if (!throttle('hit', 28)) return;
    sNoise(0.07, 4000, 1500, 0.7, 0.45, 'highpass');
    sTone(190, 40, 0.13, 0.75, 'sine');
    sTone(900, 200, 0.04, 0.12, 'square');
    if (heavy) { sTone(110, 28, 0.32, 0.9, 'triangle'); sNoise(0.25, 900, 120, 0.8, 0.55, 'lowpass'); }
  },
  kill() { if (!throttle('kill', 35)) return; sTone(260, 35, 0.2, 0.35, 'square'); sNoise(0.18, 1200, 200, 1, 0.3, 'lowpass'); },
  hurt() { sTone(320, 70, 0.25, 0.45, 'sawtooth'); sNoise(0.15, 800, 300, 1, 0.3); },
  dash() { sNoise(0.18, 500, 3500, 1.2, 0.22); },
  charge() { sTone(120, 480, 0.3, 0.25, 'sawtooth'); sNoise(0.3, 400, 4000, 2, 0.2); },
  special() { sTone(70, 18, 1.0, 1.0, 'sine'); sNoise(0.9, 5000, 150, 0.5, 0.6); sTone(440, 55, 0.6, 0.25, 'sawtooth'); },
  slam() { sTone(80, 25, 0.45, 0.9, 'sine'); sNoise(0.35, 500, 60, 1, 0.6, 'lowpass'); },
  bossSwing() { sNoise(0.3, 1500, 200, 1, 0.5); sTone(140, 40, 0.35, 0.6, 'sawtooth'); },
  shoot() { if (!throttle('shoot', 60)) return; sTone(620, 180, 0.12, 0.12, 'square'); },
  orb() { sTone(660, 1320, 0.15, 0.2, 'triangle'); },
  wave() { sTone(55, 55, 1.2, 0.5, 'sawtooth'); sTone(82, 82, 1.2, 0.35, 'sawtooth'); sNoise(1.0, 300, 3000, 2, 0.15); },
  boss() { sTone(40, 40, 2.0, 0.7, 'sawtooth'); sTone(60, 58, 2.0, 0.5, 'sawtooth'); sTone(30, 28, 2.0, 0.8, 'sine'); },
  clear() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => sTone(f, f, 0.35, 0.18, 'triangle'), i * 90)); },
  gem(n) { if (!throttle('gem', 30)) return; const f = 520 * Math.pow(2, Math.min(n, 24) / 12); sTone(f, f * 1.5, 0.08, 0.1, 'triangle'); },
  lvl() { [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => sTone(f, f * 1.01, 0.25, 0.16, 'square'), i * 55)); sNoise(0.5, 300, 5000, 2, 0.2); },
  card(r) {
    if (r >= 3) { sTone(220, 880, 0.5, 0.3, 'sawtooth'); [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => sTone(f, f, 0.4, 0.15, 'triangle'), 120 + i * 70)); }
    else if (r >= 2) sTone(500, 1300, 0.22, 0.2, 'triangle');
    else sTone(1200, 1800, 0.05, 0.07, 'triangle');
  },
  pick() { sTone(660, 1320, 0.18, 0.25, 'triangle'); sTone(330, 660, 0.25, 0.2, 'square'); },
  ui() { sTone(900, 700, 0.05, 0.08, 'triangle'); },
  hover() { sTone(1400, 1300, 0.03, 0.035, 'sine'); },
  whoosh() { sNoise(0.22, 400, 2400, 0.8, 0.12, 'bandpass'); },
};
