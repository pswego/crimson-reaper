"use strict";
// ================================================================ Google sign-in and the save in the cloud (user, 2026-12-29)
// The save in localStorage stays the one the game runs on; signed in, it is kept level with one Firestore document
// (saves/<uid>, rules in firebase/firestore.rules). Nothing is ever simply overwritten: the document counts its writes (rev),
// and when it moved on while this device played too, both sides' changes since the last common save are added up (cloudMerge).
// The project is named in firebase-config.js; without one none of this shows.
const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';
const CLOUD_KEY = 'crimsonReaper.cloud.v1', CLOUD_V = 1, SLOT = uid => 'crimsonReaper.slot.' + uid;
// localhost/?emu talks to the Firebase emulators (tools/cloud-test.js)
const EMU = (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || !!PC) && /[?&]emu\b/.test(location.search);
const FB = EMU ? { apiKey: 'demo', projectId: 'demo-reaper', authDomain: 'demo-reaper.firebaseapp.com' } : typeof FIREBASE === 'object' && FIREBASE && FIREBASE.apiKey ? FIREBASE : null;
const CLOUD = { on: !!FB && !/claude/.test(location.hostname), lib: null, load: null, user: null, busy: false, st: 'out', note: '', due: 0, since: 0, fails: 0, at: 0 };
const newMeta = uid => ({ uid, rev: 0, era: 0, base: null });   // base = the save as it was when this device and the cloud last agreed
const store = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) {} };
const stored = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };

// ---- what goes up: everything but the settings, which belong to the device
const cloudOut = s => JSON.stringify({ ...s, opt: undefined });
const cloudSnap = () => cloudOut(SAVE);
const saveWeight = s => ((s.gacha && s.gacha.xp) || 0) + s.totals.runs * 100 + s.best.wave * 50;
// a save from the cloud goes through the same repairs as one from localStorage (03_state.js), the summoning part too
function cloudIn(txt) {
  const o = fixSave(JSON.parse(txt)), keep = SAVE;
  if (o.gacha) { SAVE = o; try { gachaSave(); } finally { SAVE = keep; } }
  return o;
}
// ---- two saves into one. b = the last common one (null: they never met), a = this device, c = the cloud.
// What only one side changed is taken from that side. Changed on both: money and counts add up their two differences, records and
// levels take the higher one. Saves that never met take the higher one throughout, or a copied save would count twice
const M_SUM = /^(blood|totals\.\w+|heroXp\.\w+|gacha\.(gems|pulls|xp|medal|owned\.\w+|got\.\w+))$/, M_UP = /^(totals|heroXp|gacha\.(pulls|xp|got))/, M_WHOLE = /^gacha\.(paper|quest)$/;
function cloudMerge(b, a, c) {
  const mine = !!b || saveWeight(a) >= saveWeight(c), J = JSON.stringify, num = v => typeof v === 'number', obj = v => v && typeof v === 'object' && !Array.isArray(v);
  const go = (path, b0, x, y) => {
    if (J(x) === J(y)) return x;
    if (b && J(x) === J(b0)) return y;
    if (b && J(y) === J(b0)) return x;
    if (x === undefined) return y;
    if (y === undefined) return x;
    if (num(x) && num(y)) {
      if (!b || !M_SUM.test(path)) return Math.max(x, y);
      const n = x + y - (num(b0) ? b0 : 0); return M_UP.test(path) ? Math.max(n, x, y) : Math.max(0, n);
    }
    if (typeof x === 'boolean' && typeof y === 'boolean') return x || y;
    if (obj(x) && obj(y) && !M_WHOLE.test(path)) {
      const o = {};
      for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) { const v = go(path ? path + '.' + k : k, obj(b0) ? b0[k] : undefined, x[k], y[k]); if (v !== undefined) o[k] = v; }
      return o;
    }
    return mine ? x : y;
  };
  return go('', b, a, c);
}
let cMeta = stored(CLOUD_KEY) || newMeta(null);
// the save is gone but the note of the last sync is not (the browser threw data away): start as a stranger, or the empty save
// would look like everything spent
if (cMeta.base && saveWeight(SAVE) === 0 && saveWeight(fixSave(JSON.parse(cMeta.base))) > 0) cMeta = newMeta(cMeta.uid);
function cloudTake(o) { o.opt = SAVE.opt; SAVE = o; store(SAVE_KEY, SAVE); }

// ---- keeping level
// not in the middle of a run: the save under a running fight must not change
const cloudFree = () => !['play', 'levelup', 'chest', 'area', 'paused', 'win'].includes(state) && !(state === 'options' && optUI && optUI.from === 'paused') && !(state === 'test' && TEST.from === 'paused');
async function cloudSync() {
  const C = CLOUD, L = C.lib; C.due = C.since = 0;
  if (!L || !C.user || C.busy) { if (C.busy) C.due = performance.now() + 500; return; }
  if (!cloudFree()) { C.due = performance.now() + 1000; return; }
  C.busy = true; C.st = 'busy';
  const { uid } = C.user, m = cMeta, sent = cloudSnap(), first = !m.rev;
  try {
    const r = await L.runTransaction(L.db, async t => {
      const ref = L.doc(L.db, 'saves', uid), q = await t.get(ref), c = q.exists() ? q.data() : null;
      if (c && c.v > CLOUD_V) throw { code: 'newer' };
      // era goes up when the player wipes the save (cloudWipe): the higher one wins outright, unless this device never met the cloud
      const how = !c ? 'up' : !first && c.era > m.era ? 'down' : m.era > c.era ? 'up' : sent === m.base ? 'down' : !first && c.rev === m.rev ? 'up' : 'both';
      const era = c ? Math.max(c.era, m.era) : m.era; let out = null;
      if (how === 'down') out = cloudIn(c.data);
      if (how === 'both') out = cloudMerge(m.base ? fixSave(JSON.parse(m.base)) : null, cloudIn(sent), cloudIn(c.data));
      const data = how === 'down' ? c.data : out ? cloudOut(out) : sent;
      if (c && data === c.data) return { rev: c.rev, era, out, how: 'down', data };
      const rev = (c ? c.rev : 0) + 1;
      t.set(ref, { v: CLOUD_V, rev, era, data, at: L.serverTimestamp() });
      return { rev, era, out, how, data };
    });
    if (!C.user || C.user.uid !== uid) return;
    const now = cloudSnap();
    if (r.out && cloudOut(r.out) !== now) {
      if (first) store('crimsonReaper.before', SAVE);     // the save this device had before it met the account's, just in case
      cloudTake(now === sent ? r.out : cloudMerge(fixSave(JSON.parse(sent)), SAVE, r.out));   // played on while it was on its way
    }
    cMeta = { uid, rev: r.rev, era: r.era, base: now === sent ? cloudSnap() : r.data }; store(CLOUD_KEY, cMeta);
    C.st = 'ok'; C.at = Date.now(); C.fails = 0;
    if (first) C.note = { up: '이 기기의 기록을 계정에 저장했습니다.', down: '계정의 기록을 불러왔습니다.', both: '이 기기와 계정의 기록을 합쳤습니다.' }[r.how];
    if (OPEN_ALL) { openAll(); store(SAVE_KEY, SAVE); }
    if (cloudSnap() !== cMeta.base) cloudDirty();
  } catch (e) {
    C.fails++; C.st = e.code === 'newer' ? 'newer' : /permission|unauth/.test(e.code || '') ? 'denied' : 'wait';
    console.warn('cloud save', e.code || e);
    if (C.st === 'wait') C.due = performance.now() + Math.min(60, 4 * 2 ** C.fails) * 1000;
  } finally { C.busy = false; }
}
// called by persist() (03_state.js): 3 s after the last change, 15 s after the first one at the latest
function cloudDirty() {
  const C = CLOUD, t = performance.now(); if (!C.user) return;
  C.since = C.since || t; C.due = Math.min(t + 3000, C.since + 15000);
}
function cloudTick() { const C = CLOUD; if (C.due && performance.now() > C.due && !C.busy) cloudSync(); }
// the settings' reset wipes the account's save too when signed in, by starting a new era; other devices then drop theirs.
// Signed out, this device only forgets the account: signing in again brings the old save back
async function cloudWipe() {
  if (!CLOUD.user) { store(CLOUD_KEY, null); return; }
  SAVE = defSave(); cMeta = { ...cMeta, era: cMeta.era + 1, base: null }; store(SAVE_KEY, SAVE); store(CLOUD_KEY, cMeta);
  await Promise.race([cloudSync(), new Promise(f => setTimeout(f, 4000))]);
}

// ---- the account
function cloudLoad() {
  const C = CLOUD; if (!C.on || C.load) return C.load;
  return C.load = (async () => {
    const [app, auth, fs] = await Promise.all(['app', 'auth', 'firestore-lite'].map(n => import(SDK + n + '.js')));
    const a = app.initializeApp(FB), L = { ...auth, ...fs, auth: auth.getAuth(a), db: fs.getFirestore(a) };
    if (EMU) { auth.connectAuthEmulator(L.auth, 'http://127.0.0.1:9099', { disableWarnings: true }); fs.connectFirestoreEmulator(L.db, '127.0.0.1', 8080); }
    L.auth.languageCode = 'ko'; C.lib = L;
    auth.onAuthStateChanged(L.auth, cloudUser);
  })().catch(e => { C.load = null; C.st = 'wait'; console.warn('firebase', e); });
}
async function cloudUser(u) {
  const C = CLOUD; OPEN_ALL = false; C.user = u ? { uid: u.uid, name: u.displayName || u.email || '구글 계정' } : null;
  if (!u) { C.st = 'out'; return; }
  if (cMeta.uid && cMeta.uid !== u.uid) {     // another account on this device: each keeps a save of its own
    store(SLOT(cMeta.uid), { save: SAVE, meta: cMeta });
    const s = stored(SLOT(u.uid)); cloudTake(s ? fixSave(s.save) : defSave()); cMeta = s ? s.meta : newMeta(u.uid);
  } else cMeta = { ...cMeta, uid: u.uid };
  C.note = '';
  store(CLOUD_KEY, cMeta);
  const own = await isOwner(u).catch(() => false); if (!C.user || C.user.uid !== u.uid) return;
  // opened at once: a slow or refused sync must not keep it shut (user's report, 2026-12-29). In a run it waits for the sync after it
  OPEN_ALL = own; if (own && cloudFree()) persist();
  cloudSync();
}
// ---- the owner's account (user, 2026-12-29, in place of the ?money address): the shop bought out, every hero and weapon there, money
// that does not run out, any start wave. The repository is public, so only a slow hash of the address stands here
const OWNER = EMU ? 'e4ab0b5c7e5646052930811c2fec60398b42ddf1d2aba5d7e9c15181f74c0a05'   // owner@example.com
  : 'c76d8f5ebf7d0d197df606620db30503991e5df7744b6fced5a78bb82db84c8b';
async function isOwner(u) {
  // the address may stand only in Google's part of the account, depending on a setting of the project
  const g = (u.providerData || []).find(p => p.providerId === 'google.com' && p.email), mail = u.emailVerified && u.email || g && g.email; if (!mail) return false;
  const b = t => new TextEncoder().encode(t), k = await crypto.subtle.importKey('raw', b(mail.toLowerCase()), 'PBKDF2', false, ['deriveBits']);
  const h = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: b('crimson-reaper'), iterations: 600000 }, k, 256);
  return [...new Uint8Array(h)].map(n => n.toString(16).padStart(2, '0')).join('') === OWNER;
}
// at every save (03_state.js persist) and after every sync
function openAll() {
  const s = gachaSave(); SAVE.blood = s.gems = s.medal = 999999999; SAVE.curseKeep = 5;
  for (const u of UPG) if (!u.free) SAVE.up[u.id] = u.max;
  for (const c of CHARS) SAVE.chars[c.id] = true;
  for (const w of WEAPONS) { s.owned[w.id] = s.owned[w.id] || 1; s.got[w.id] = s.got[w.id] || 1; }
}
const LOGIN_ERR = {
  'auth/popup-blocked': '팝업이 차단되었습니다. 팝업을 허용한 뒤 다시 시도해 주세요.', 'auth/popup-closed-by-user': '로그인을 취소했습니다.', 'auth/cancelled-popup-request': '로그인을 취소했습니다.',
  'auth/user-cancelled': '로그인을 취소했습니다.', 'auth/network-request-failed': '인터넷 연결을 확인해 주세요.', 'auth/unauthorized-domain': '이 주소에서는 로그인할 수 없습니다.',
  'auth/operation-not-allowed': '지금은 구글 로그인을 사용할 수 없습니다.', 'auth/configuration-not-found': '지금은 구글 로그인을 사용할 수 없습니다.',
};
// iPhone and iPad: the popup's page on firebaseapp.com loses its sessionStorage on the way through Google ("missing initial state", user's
// report, 2026-12-30). There this tab itself goes to Google and comes back by login.html with the id token. login.html's address must
// stand among the redirect URIs of the project's OAuth client (game/README.md)
const OA_KEY = 'crimsonReaper.oauth', OA_CLIENT = '675005682472-upraueprtu41g9qcse13cugd7f0hhcnc.apps.googleusercontent.com';
const OA_TAB = !PC && (/iPhone|iPad|iPod/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
function oauthGo() {
  const rnd = () => [...crypto.getRandomValues(new Uint8Array(24))].map(n => n.toString(16).padStart(2, '0')).join('');
  const o = { state: rnd(), nonce: rnd(), t: Date.now(), back: location.pathname + location.search }; store(OA_KEY, o);
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: OA_CLIENT, redirect_uri: new URL('login.html', location.origin + location.pathname).href,
    response_type: 'id_token', scope: 'openid email profile', state: o.state, nonce: o.nonce, prompt: 'select_account', hl: 'ko' }));
}
// back from Google: the answer is in the address, good once and only for the question this browser asked
async function oauthBack() {
  const q = new URLSearchParams(location.hash.slice(1)); if (!q.has('state') || !q.has('id_token') && !q.has('error')) return;
  history.replaceState(null, '', location.pathname + location.search);
  const o = stored(OA_KEY), id = q.get('id_token'), C = CLOUD; store(OA_KEY, null);
  if (document.readyState !== 'complete') await new Promise(f => addEventListener('load', f, { once: true }));
  openAcct(); C.note = '로그인하는 중입니다.';
  try {
    if (q.get('error')) throw { code: q.get('error') === 'access_denied' ? 'auth/user-cancelled' : q.get('error') };
    if (!o || o.state !== q.get('state') || Date.now() - o.t > 6e5) throw { code: 'state' };
    if (JSON.parse(atob(id.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).nonce !== o.nonce) throw { code: 'nonce' };
    await cloudLoad(); if (!C.lib) throw { code: 'auth/network-request-failed' };
    await C.lib.signInWithCredential(C.lib.auth, C.lib.GoogleAuthProvider.credential(id));
  } catch (e) { C.note = LOGIN_ERR[e.code] || `로그인하지 못했습니다. 오류: ${e.code || e.name}`; }
}
async function cloudLogin() {
  const C = CLOUD, L = C.lib; if (!L || C.user) return;
  if (OA_TAB) { C.note = '구글로 이동합니다.'; oauthGo(); return; }
  const n = C.ask = (C.ask || 0) + 1;      // pressed again while a window is still open somewhere: the new one counts
  C.note = PC ? '브라우저에서 구글 계정을 선택해 주세요.' : '열린 창에서 구글 계정을 선택해 주세요.';
  try {
    if (PC) {      // Google does not sign in inside an app: the player's browser does it and the app brings back the answer (desktop/main.js)
      const r = await PC.login(); if (r.error) throw { code: r.error };
      await L.signInWithCredential(L.auth, L.GoogleAuthProvider.credential(r.id, r.access)); return;
    }
    const g = new L.GoogleAuthProvider(); g.setCustomParameters({ prompt: 'select_account' }); await L.signInWithPopup(L.auth, g); }
  catch (e) { if (n !== C.ask) return; C.note = LOGIN_ERR[e.code] || `로그인하지 못했습니다. 오류: ${e.code || e.name}`; SFX.deny(); }
}
// the Windows app is closing: what the account does not have yet goes up now
const cloudBye = () => CLOUD.user && cloudSnap() !== cMeta.base ? cloudSync() : 0;
async function cloudLogout() {
  const C = CLOUD; if (cloudSnap() !== cMeta.base) await Promise.race([cloudSync(), new Promise(f => setTimeout(f, 4000))]);
  await C.lib.signOut(C.lib.auth); C.note = '로그아웃했습니다. 기록은 이 기기에 남아 있습니다.';
}
if (CLOUD.on) {
  // the Google window must open inside the browser's own event: Safari blocks one opened a frame later
  const press = e => {
    if (state !== 'acct' || CLOUD.user) return;
    if (e.type === 'keydown') { if (e.repeat || !['Enter', 'NumpadEnter', 'Space'].includes(e.code) || acUI.sel) return; } else {
      const t = e.changedTouches ? e.changedTouches[0] : e, [x, y] = toGame(t.clientX, t.clientY), b = uiBtns.find(b => b.id === 'google');
      if (!b || !b.on || x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) return;
    }
    SFX.ui(); cloudLogin();
  };
  for (const k of ['click', 'touchend', 'keydown']) addEventListener(k, press);
  addEventListener('online', () => { if (CLOUD.lib) cloudSync(); else if (cMeta.uid) cloudLoad(); });
  document.addEventListener('visibilitychange', () => {
    if (!CLOUD.user) return;
    if (document.hidden ? cloudSnap() !== cMeta.base : Date.now() - CLOUD.at > 30000) cloudSync();   // leaving: save now. Back: fetch
  });
  oauthBack();
  if (cMeta.uid) setTimeout(cloudLoad, 300);    // signed in before: the library is only fetched for those who use it
}

// ---- the screen
const acUI = { t: 0, sel: 0 };
const IN_APP = /KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent);
function openAcct() { acUI.t = 0; acUI.sel = 0; CLOUD.note = ''; state = 'acct'; cloudLoad(); }
const cloudSub = () => { const C = CLOUD; return !C.user ? cMeta.uid && !C.lib && C.st !== 'wait' ? '연결 중' : '구글로 로그인' : { busy: '저장 중', ok: '클라우드 저장 완료', wait: '연결 대기', denied: '저장 실패', newer: '업데이트 대기' }[C.st] || C.user.name; };
const acctBtns = () => CLOUD.user ? ['save', 'logout', 'back'] : ['google', 'back'];
function updateAcct() {
  const b = clickedBtn(), ids = acctBtns(), n = ids.length;
  acUI.sel = Math.min(acUI.sel, n - 1);
  if (navLeft() || navUp()) { acUI.sel = (acUI.sel + n - 1) % n; SFX.hover(); }
  if (navRight() || navDown()) { acUI.sel = (acUI.sel + 1) % n; SFX.hover(); }
  const id = b || (navOk() ? ids[acUI.sel] : null);
  if (navBack() || id === 'back') { SFX.ui(); state = 'title'; return; }
  if (id === 'save') { CLOUD.note = ''; cloudSync(); }
  if (id === 'logout') cloudLogout();
}
function drawAcct() {
  // the staff card: his picture on the left, whose it is and how the records are kept on the right
  const C = CLOUD, u = C.user, pw = 760, ph = 360, px = W / 2 - pw / 2, py = 160, tx = px + 252, hero = curChar();
  menuBackdrop(0.8); screenHeader('계정', '구글 로그인과 클라우드 저장'); paper(px, py, pw, ph);
  box(px + 2, py + 24, pw - 4, 44, PAL.blood); setFont(24, 700); ptext('사원증', px + 40, py + 55, PAL.bone2, { sh: PAL.ink });
  box(px + 40, py + 92, 180, 208, PAL.ink); box(px + 44, py + 96, 172, 200, PAL.stone2);
  ctx.save(); ctx.beginPath(); ctx.rect(px + 44, py + 96, 172, 200); ctx.clip(); ctx.imageSmoothingEnabled = false; if (ready) charA(atlasImg, 'idle', ((acUI.t = (acUI.t || 0) + uiDt) * 6 | 0) % NF('idle'), px + 114, py + 330, -1, { s: 2.5 }, hero); ctx.restore();
  setFont(24, 700); ptext(u ? u.name : '로그인 전', tx, py + 120, INKED.text);
  setFont(12, 400); ptext(`${hero.name}, 최고 웨이브 ${SAVE.best.wave}`, tx, py + 142, INKED.dim); box(tx, py + 154, pw - 292, 2, INKED.text);
  const ago = C.at ? Math.floor((Date.now() - C.at) / 60000) : 0, lines = u ? [
    { busy: '저장 중입니다.', ok: ago ? `${ago}분 전에 저장했습니다.` : '방금 저장했습니다.', wait: '인터넷에 연결되면 저장됩니다.', denied: '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.', newer: '게임 버전이 낮아 저장할 수 없습니다. 게임을 다시 실행해 주세요.' }[C.st] || '',
    '판이 끝나거나 구매, 소환을 하면 자동으로 저장됩니다.', OPEN_ALL ? '모든 항목이 열린 계정입니다.' : '다른 기기에서도 같은 계정으로 이어서 할 수 있습니다.'] : [
    '기록이 이 기기에만 저장되어 있습니다.', '로그인하면 다른 기기에서도 이어서 할 수 있습니다.', IN_APP ? '앱 내 브라우저에서는 로그인할 수 없습니다. 사파리나 크롬에서 열어 주세요.' : '계정에 있던 기록은 이 기기의 기록과 합쳐집니다.'];
  setFont(15, 400); lines.forEach((t, i) => ptext(t, tx, py + 184 + i * 26, INKED.text));
  const note = C.note || (!u && !C.lib ? C.st === 'wait' ? '서버에 연결하지 못했습니다.' : '연결 중입니다.' : '');
  if (note) { setFont(15, 400); ptext(note, tx, py + 268, PAL.blood); }
  for (let i = 0, bx = tx; bx < px + pw - 44; i++) { const w = [2, 4, 2, 6, 2, 2, 4][i * 5 % 7]; box(bx, py + ph - 52, w, 28, PAL.ink); bx += w + [2, 4, 2][i % 3]; }
  const L = { google: ['구글로 로그인', 240], save: ['지금 저장', 180], logout: ['로그아웃', 180], back: ['뒤로', 140] }; let x = px;
  acctBtns().forEach((id, i) => { const [t, w] = L[id]; uiButton(id, x, py + ph + 24, w, 44, t, id === 'google' ? !!C.lib : id === 'save' ? !C.busy : true, null, acUI.sel === i); x += w + 16; });
  hintRow([['A/D', '이동'], ['Enter', '선택'], ['Esc', '뒤로']], W / 2, H - 30, 11);
}
