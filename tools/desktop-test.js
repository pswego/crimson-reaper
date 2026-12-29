// the Windows app (desktop/) run from its source folder, with the sign-in through a separate browser. About 40 seconds.
// Needs `npm install` in desktop/, the emulators and the game on port 8765 as for tools/cloud-test.js, and a screen
// (on a server: xvfb-run -a node tools/desktop-test.js [folder for screenshots])
const { chromium, _electron } = require('playwright'), path = require('path'), fs = require('fs'), os = require('os');
const APP = path.join(__dirname, '..', 'desktop'), DIR = process.argv[2], PROXY = process.env.HTTPS_PROXY, SITE = `http://localhost:${process.env.PORT || 8765}/`;
const DB = 'http://127.0.0.1:8080/v1/projects/demo-reaper/databases/(default)/documents/saves', data = fs.mkdtempSync(path.join(os.tmpdir(), 'reaper-'));
let bad = 0; const ok = (name, v, info = '') => { if (!v) bad++; console.log((v ? 'ok    ' : 'FAIL  ') + name + (v ? '' : '  ' + info)); };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function start(net = true, env = {}) {
  const proxy = !net ? ['--proxy-server=127.0.0.1:9', '--proxy-bypass-list=<-loopback>'] : PROXY ? ['--proxy-server=' + PROXY, '--proxy-bypass-list=localhost;127.0.0.1', '--ignore-certificate-errors'] : [];
  const a = await _electron.launch({ executablePath: require(path.join(APP, 'node_modules', 'electron')), args: [APP, '--user-data-dir=' + data, ...(process.platform === 'linux' ? ['--no-sandbox'] : []), ...proxy], env: { ...process.env, CR_EMU: SITE, ...env } });
  a.out = ''; a.process().stdout.on('data', d => { a.out += d; });
  const p = await a.firstWindow(); p.on('pageerror', e => ok('page error', false, e.message)); await p.waitForFunction(() => typeof ready !== 'undefined' && ready, null, { timeout: 30000 }); await wait(700);
  return [a, p];
}
const quit = async (a, p) => { const gone = new Promise(r => a.process().once('exit', () => r(true))), t = Date.now(); await p.evaluate(() => { toTitle(); titleGo('quit'); }).catch(() => {}); return await Promise.race([gone, wait(8000)]) ? Date.now() - t : 0; };
const full = a => a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen());
const settled = p => p.waitForFunction(() => CLOUD.user && !CLOUD.busy && !CLOUD.due && CLOUD.st === 'ok' && cloudSnap() === cMeta.base, null, { timeout: 25000 });
const click = async (p, id) => { const at = await p.evaluate(id => { const q = uiBtns.find(b => b.id === id), c = cv.getBoundingClientRect(); return [c.left + (q.x + q.w / 2) / W * c.width, c.top + (q.y + q.h / 2) / H * c.height]; }, id); await p.mouse.click(...at); };
(async () => {
  for (const u of ['http://127.0.0.1:8080/emulator/v1/projects/demo-reaper/databases/(default)/documents', 'http://127.0.0.1:9099/emulator/v1/projects/demo-reaper/accounts']) await fetch(u, { method: 'DELETE' });
  let [a, p] = await start();
  ok('the page has its own address', await p.evaluate(() => location.href) === 'app://game/index.html?emu');
  ok('menu: account and quit', await p.evaluate(() => titleItems().map(i => i.id).join()) === 'start,chars,shop,gacha,ach,acct,options,quit');
  ok('nothing of Node in the page', await p.evaluate(() => typeof require + typeof process) === 'undefinedundefined');
  if (DIR) await p.screenshot({ path: DIR + '/app_title.png' });
  // full screen: on at the first start, Esc is only the pause key, F11 and the settings row switch it
  ok('starts in full screen', await full(a) && await p.evaluate(() => FS.on));
  await p.evaluate(() => { startRun(); P.inv = 99; }); await wait(900); await p.keyboard.press('Escape'); await wait(400);
  ok('Esc pauses and stays in full screen', await p.evaluate(() => state) === 'paused' && await full(a), await p.evaluate(() => state));
  await p.evaluate(() => { toTitle(); openOptions('title'); setOpt('full', 1); }); await wait(900); ok('settings: window', !await full(a) && !await p.evaluate(() => FS.on));
  await p.evaluate(() => setOpt('full', 0)); await wait(900); ok('settings: full screen', await full(a) && await p.evaluate(() => FS.on));
  await a.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0].webContents; w.sendInputEvent({ type: 'keyDown', keyCode: 'F11' }); w.sendInputEvent({ type: 'keyUp', keyCode: 'F11' }); }); await wait(900); ok('F11: window', !await full(a));
  await p.mouse.click(300, 300); await p.waitForFunction(() => Object.keys(AUD.music || {}).length > 1, null, { timeout: 15000 }).then(() => ok('sound: music loaded', true), () => ok('sound: music loaded', false));
  // sign-in: the app asks for a browser, the page there hands the answer back
  await p.evaluate(() => { SAVE.blood = 1234; persist(); toTitle(); openAcct(); }); await p.waitForFunction(() => CLOUD.lib, null, { timeout: 25000 }); await wait(400);
  await click(p, 'google'); await wait(500); const to = (a.out.match(/LOGIN (\S+)/) || [])[1], port = new URL(to).searchParams.get('port'), at = `http://127.0.0.1:${port}/done`;
  const post = (o, f) => fetch(at, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: o }, body: new URLSearchParams(f) }).then(r => r.status);
  const st = new URL(to).searchParams.get('state'), from = new URL(SITE).origin;
  ok('refuses an answer from another site, or without the state', await post('https://example.com', { state: st, id: 'x' }) === 400 && await post(from, { state: 'x', id: 'x' }) === 400 && (await fetch(at)).status === 400);
  const b = await chromium.launch(PROXY ? { proxy: { server: PROXY, bypass: 'localhost,127.0.0.1' } } : {}), x = await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1100, height: 700 } }), w = await x.newPage();
  w.on('pageerror', e => ok('login page error', false, e.message)); await w.goto(to); await w.waitForSelector('#go:enabled', { timeout: 20000 }); if (DIR) await w.screenshot({ path: DIR + '/app_login.png' });
  const [g] = await Promise.all([x.waitForEvent('page'), w.click('#go')]); await g.waitForLoadState('networkidle').catch(() => {});
  const up = async () => { for (const f of w.frames()) if (/auth\/iframe/.test(f.url()) && await Promise.race([f.evaluate(() => !!parentContainer).catch(() => false), wait(400)])) return true; return false; };
  for (let n = 0; n < 60 && !await up(); n++) await wait(200);
  await g.locator('#add-account-button').click(); await g.locator('#email-input').fill('one@example.com'); await g.locator('#display-name-input').fill('one'); await g.locator('#sign-in').click();
  await w.waitForURL(at, { timeout: 15000 }); ok('the browser says it is done', /로그인했습니다/.test(await w.innerText('body')), await w.innerText('body')); if (DIR) await w.screenshot({ path: DIR + '/app_login_done.png' });
  await settled(p); ok('the app is signed in and its save is in the account', await p.evaluate(() => CLOUD.user.name + SAVE.blood) === 'one1234', await p.evaluate(() => CLOUD.user.name + SAVE.blood + CLOUD.note)); if (DIR) await p.screenshot({ path: DIR + '/app_acct.png' });
  ok('nothing left of the sign-in: the port is closed', await fetch(at).then(() => false, () => true)); await b.close();
  // closing right after a change: it still reaches the account
  await p.evaluate(() => { SAVE.blood = 4321; persist(); }); const uid = await p.evaluate(() => CLOUD.user.uid), tok = await p.evaluate(() => CLOUD.lib.auth.currentUser.getIdToken());
  let ms = await quit(a, p); ok('quits from the menu', ms > 0); const doc = await fetch(`${DB}/${uid}`, { headers: { Authorization: 'Bearer ' + tok } }).then(r => r.json());
  ok('what changed just before is in the account', JSON.parse(doc.fields.data.stringValue).blood === 4321); console.log(`      closing took ${ms} ms`);
  [a, p] = await start(); await settled(p); ok('next start: save, sign-in and window are as they were', await p.evaluate(() => SAVE.blood) === 4321 && !await full(a)); await quit(a, p);
  [a, p] = await start(false); await p.evaluate(() => { startRun(); run.go = true; P.inv = 99; BOT.on = true; DBG.fast = 4; }); await p.waitForFunction(() => kills > 5, null, { timeout: 25000 }).catch(() => {});
  const off = await p.evaluate(() => ({ state, kills, blood: SAVE.blood, st: CLOUD.st })); ok('plays without the internet', off.st !== 'ok' && off.kills > 5 && off.blood >= 4321, JSON.stringify(off)); ms = await quit(a, p); ok('and closes', ms > 0);
  // the real address: an https page answers an http one, where a browser may hide the sender (the user's report of 2026-12-29).
  // The page comes from this folder, Google is a stand-in, the emulator takes its answer
  const REAL = 'https://pswego.github.io/crimson-reaper/game/', G = { app: 'export const initializeApp = () => ({});', auth: `export const initializeAuth = () => ({}), inMemoryPersistence = 0, browserPopupRedirectResolver = 0, signInWithPopup = async () => 0;
    export class GoogleAuthProvider { setCustomParameters() {} static credentialFromResult() { return { idToken: '{"sub":"r1","email":"real@example.com","email_verified":true,"name":"real"}' }; } }` };
  [a, p] = await start(true, { CR_LOGIN: REAL + 'login.html?' }); await settled(p); await p.evaluate(async () => { await cloudLogout(); toTitle(); openAcct(); }); await p.waitForFunction(() => CLOUD.lib && !CLOUD.user); await wait(400);
  await click(p, 'google'); await wait(500); const b2 = await chromium.launch({ args: ['--no-proxy-server'] }), w2 = await b2.newPage();
  await w2.route(/^https:/, q => { const u = q.request().url(), k = (u.match(/firebase-(app|auth)\.js/) || [])[1]; return k ? q.fulfill({ contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: G[k] }) : u.startsWith(REAL) ? q.fulfill({ path: path.join(__dirname, '..', 'game', new URL(u).pathname.split('/game/')[1]) }) : q.abort(); });
  let sent = null; w2.on('request', q => { if (/\/done$/.test(q.url())) sent = q.allHeaders(); }); await w2.goto(a.out.match(/LOGIN (\S+)/)[1]); await w2.click('#go:enabled'); await w2.waitForURL(/\/done$/, { timeout: 15000 });
  ok('from the real https address: the app takes the answer', /로그인했습니다/.test(await w2.innerText('body')), await w2.innerText('body')); ok('and the page says where it comes from', (await sent).origin === 'https://pswego.github.io', (await sent).origin);
  await settled(p); ok('and the app is signed in', await p.evaluate(() => CLOUD.user.name) === 'real', await p.evaluate(() => CLOUD.user.name)); await b2.close(); await quit(a, p);
  fs.rmSync(data, { recursive: true, force: true }); console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message.split('\n').slice(0, 6).join(' ')); process.exit(1); });
