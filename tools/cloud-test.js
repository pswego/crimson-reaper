// the Google sign-in and the cloud save (game/src/10i_cloud.js) against the Firebase emulators, several devices at once. About a minute.
// 1) in firebase/: npx firebase-tools@14 emulators:start --project demo-reaper   (Java 21; newer versions want Java 25)
// 2) the game on port 8765 (PORT), then: node tools/cloud-test.js [folder for screenshots]
// The library comes from gstatic.com, so this needs the internet
const { chromium } = require('playwright'), DIR = process.argv[2];
const URL_ = `http://localhost:${process.env.PORT || 8765}/index.html`, DB = 'http://127.0.0.1:8080/v1/projects/demo-reaper/databases/(default)/documents/saves';
let bad = 0; const ok = (name, v, info = '') => { if (!v) bad++; console.log((v ? 'ok    ' : 'FAIL  ') + name + (v ? '' : '  ' + info)); };
(async () => {
  for (const u of ['http://127.0.0.1:8080/emulator/v1/projects/demo-reaper/databases/(default)/documents', 'http://127.0.0.1:9099/emulator/v1/projects/demo-reaper/accounts']) await fetch(u, { method: 'DELETE' });
  const proxy = process.env.HTTPS_PROXY && { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' }, b = await chromium.launch(proxy ? { proxy } : {});
  const device = async (name, q = '?emu') => {
    const x = await b.newContext({ viewport: { width: 1280, height: 720 }, ignoreHTTPSErrors: true }), p = await x.newPage(); p.x = x; p.name = name;
    p.on('pageerror', e => ok(name + ': page error', false, e.message)); await p.goto(URL_ + q); await p.waitForFunction(() => ready); await p.waitForTimeout(300); return p;
  };
  const settled = p => p.waitForFunction(() => CLOUD.user && !CLOUD.busy && !CLOUD.due && CLOUD.st === 'ok' && cloudSnap() === cMeta.base, null, { timeout: 25000 }).catch(async () => ok(p.name + ' settles', false, await p.evaluate(() => JSON.stringify({ st: CLOUD.st, due: CLOUD.due, busy: CLOUD.busy, user: CLOUD.user, state, note: CLOUD.note }))));
  const login = async (p, mail, sync = true, again = 3) => {   // through the real button and the emulator's own account window
    await p.evaluate(() => { toTitle(); openAcct(); }); await p.waitForFunction(() => CLOUD.lib && !CLOUD.user, null, { timeout: 25000 }); await p.waitForTimeout(400);
    const at = await p.evaluate(() => { const q = uiBtns.find(b => b.id === 'google'), c = cv.getBoundingClientRect(); return [c.left + (q.x + q.w / 2) / W * c.width, c.top + (q.y + q.h / 2) / H * c.height]; });
    const [w] = await Promise.all([p.x.waitForEvent('page', { timeout: 10000 }), p.mouse.click(...at)]); await w.waitForLoadState('networkidle').catch(() => {});
    // the window hands its result to a hidden frame in the game's page; picked faster than a person could, before that frame is up, it is lost
    const up = async () => { for (const f of p.frames()) if (/auth\/iframe/.test(f.url()) && await Promise.race([f.evaluate(() => !!parentContainer).catch(() => false), new Promise(r => setTimeout(r, 400, false))])) return true; return false; };
    let n = 0; while (!await up() && n++ < 60) await p.waitForTimeout(100);
    // with several devices open the test's browser now and then never finishes that frame: load the page again and press again, as a person would
    if (n > 60 && again) { await w.close(); await p.reload(); await p.waitForFunction(() => ready); return login(p, mail, sync, again - 1); }
    if (n > 60) console.log(`      (${p.name}: the hidden frame did not come up in four tries: ${p.frames().map(f => f.url().slice(0, 60)).join(' , ')})`);
    const known = w.locator('.js-reuse-account', { hasText: mail });
    if (await known.count()) await known.first().click();
    else { await w.locator('#add-account-button').click(); await w.locator('#email-input').fill(mail); await w.locator('#display-name-input').fill(mail.split('@')[0]); await w.locator('#sign-in').click(); }
    await p.waitForFunction(() => CLOUD.user, null, { timeout: 15000 }).catch(async () => { throw Error(`${p.name} not signed in: ${await p.evaluate(() => CLOUD.note + ' ' + state)}, window ${w.isClosed() ? 'closed' : w.url().slice(0, 90) + ' ' + (await w.evaluate(() => document.body.innerText)).slice(0, 200)}`); });
    if (sync) await settled(p);
  };
  const get = p => p.evaluate(() => ({ blood: SAVE.blood, runs: SAVE.totals.runs, wave: SAVE.best.wave, owned: { ...(SAVE.gacha || {}).owned }, xp: (SAVE.gacha || {}).xp, hero: { ...SAVE.heroXp }, vol: SAVE.opt.vol, rev: cMeta.rev, note: CLOUD.note, uid: cMeta.uid }));
  const sync = async p => { await p.evaluate(() => { toTitle(); cloudSync(); }); await settled(p); };
  const shot = async (p, n) => { if (DIR) { await p.waitForTimeout(500); await p.screenshot({ path: `${DIR}/${n}.png` }); } };

  const [A, B, C] = await Promise.all(['A', 'B', 'C'].map(n => device(n))); let a, c, d;
  // A has played as a guest, B is new, C has played too
  await A.evaluate(() => { SAVE.blood = 1000; SAVE.totals.runs = 9; SAVE.best.wave = 21; SAVE.heroXp = { reaper: 60 }; SAVE.opt.vol = 3; const s = gachaSave(); s.gems = 500; s.xp = 900; s.owned.cqc = 2; s.got.cqc = 2; persist(); });
  await C.evaluate(() => { SAVE.blood = 300; SAVE.totals.runs = 2; SAVE.best.wave = 7; const s = gachaSave(); s.owned.rasengan = 1; s.got.rasengan = 1; persist(); });
  await login(A, 'one@example.com'); a = await get(A); ok('first sign-in keeps the guest save', a.blood === 1000 && a.owned.cqc === 2 && a.rev === 1, JSON.stringify(a)); await shot(A, 'cloud_in');
  await login(B, 'one@example.com'); d = await get(B); ok('a new device gets it all', d.blood === 1000 && d.runs === 9 && d.wave === 21 && d.owned.cqc === 2 && d.xp === 900 && d.hero.reaper === 60, JSON.stringify(d)); ok('settings stay with the device', d.vol !== 3, 'vol ' + d.vol);
  await login(C, 'one@example.com'); c = await get(C); ok('a device with progress of its own: joined, nothing counted twice', c.blood === 1000 && c.owned.cqc === 2 && c.owned.rasengan === 1 && c.runs === 9 && /합쳤/.test(c.note), JSON.stringify(c)); await shot(C, 'cloud_both');
  // both play apart, from the same save
  await sync(A); await sync(B);
  await A.evaluate(() => { SAVE.blood += 100; SAVE.totals.runs += 1; SAVE.heroXp.reaper += 10; gachaSave().owned.cqc += 1; persist(); }); await sync(A);
  await B.evaluate(() => { SAVE.blood -= 400; SAVE.totals.runs += 2; SAVE.heroXp.reaper += 5; SAVE.heroXp.witch = 4; SAVE.best.wave = 25; gachaSave().owned.cqc += 3; persist(); }); await sync(B); await sync(A);
  a = await get(A); d = await get(B); ok('played on two devices apart: both add up', a.blood === 700 && a.runs === 12 && a.hero.reaper === 75 && a.hero.witch === 4 && a.wave === 25 && a.owned.cqc === 6, JSON.stringify(a)); ok('and both show the same', a.blood === d.blood && a.runs === d.runs && a.owned.cqc === d.owned.cqc, JSON.stringify(d));
  // by itself, after a purchase, and never inside a run
  let r0 = (await get(A)).rev; await A.evaluate(() => { SAVE.blood -= 50; persist(); }); await A.waitForTimeout(3600); await settled(A); ok('saves by itself', (await get(A)).rev === r0 + 1);
  await A.evaluate(() => { startRun(); P.inv = 99; SAVE.blood += 5; persist(); }); await A.waitForTimeout(4500); ok('waits during a run', (await get(A)).rev === r0 + 1); await A.evaluate(() => toTitle()); await A.waitForTimeout(1800); await settled(A); ok('and saves after it', (await get(A)).rev === r0 + 2);
  // the line goes down
  await A.x.route('**127.0.0.1:8080/**', q => q.abort()); await A.evaluate(() => { SAVE.blood = 5000; persist(); }); await A.waitForFunction(() => CLOUD.st === 'wait', null, { timeout: 25000 }).catch(() => ok('notices the line is down', false)); await shot(A, 'cloud_wait');
  ok('offline: kept on the device', await A.evaluate(() => JSON.parse(localStorage.getItem(SAVE_KEY)).blood) === 5000); await A.x.unroute('**127.0.0.1:8080/**'); await A.evaluate(() => dispatchEvent(new Event('online'))); await settled(A);
  await A.reload(); await A.waitForFunction(() => ready); await settled(A); ok('still signed in after a reload', (await get(A)).blood === 5000);
  // the browser drops the save but not the sign-in
  await A.evaluate(() => { persist = () => {}; localStorage.removeItem(SAVE_KEY); }); await A.reload(); await A.waitForFunction(() => ready); await settled(A); ok('a save thrown away by the browser comes back', (await get(A)).blood === 5000, JSON.stringify(await get(A)));
  // another account on the same device, and back
  await A.evaluate(() => cloudLogout()); await A.waitForFunction(() => !CLOUD.user); await shot(A, 'cloud_out'); ok('signing out keeps the save', (await get(A)).blood === 5000);
  await login(A, 'two@example.com'); a = await get(A); ok('another account starts with its own save', a.blood === 0 && a.runs === 0, JSON.stringify(a)); await A.evaluate(() => { SAVE.blood = 77; persist(); }); await sync(A);
  await A.evaluate(() => cloudLogout()); await A.waitForFunction(() => !CLOUD.user); await login(A, 'one@example.com'); ok('and the first one is back as it was', (await get(A)).blood === 5000);
  // the rules: other people's saves, a skipped count
  const tok = await A.evaluate(() => CLOUD.lib.auth.currentUser.getIdToken()), uid = (await get(A)).uid, H = { Authorization: 'Bearer ' + tok };
  const list = await fetch(`${DB}`, { headers: H }), other = await fetch(`${DB}/someone-else`, { headers: H }), anon = await fetch(`${DB}/${uid}`), own = await fetch(`${DB}/${uid}`, { headers: H });
  ok('rules: only the own save can be read', list.status === 403 && other.status === 403 && anon.status === 403 && own.status === 200, [list.status, other.status, anon.status, own.status].join());
  const put = await fetch(`${DB}/${uid}`, { method: 'PATCH', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { v: { integerValue: 1 }, rev: { integerValue: 999 }, era: { integerValue: 0 }, data: { stringValue: '{}' } } }) }); ok('rules: a write that skips the count is refused', put.status === 403, String(put.status));
  // wiping: gone on every device, and stays gone
  await sync(B); await B.evaluate(() => { SAVE.blood += 1; persist(); openOptions('title'); optUI.row = optRows().findIndex(o => o.id === 'reset'); setOpt('reset'); }); await Promise.all([B.waitForNavigation({ timeout: 10000 }), B.evaluate(() => { setTimeout(() => setOpt('reset'), 50); })]); await B.waitForFunction(() => ready); await settled(B);
  ok('reset empties the account too', (await get(B)).blood === 0); await sync(A); a = await get(A); ok('and the other device follows', a.blood === 0 && !a.owned.cqc, JSON.stringify(a));
  // the owner's account: everything open, and it stays so after spending; the next account on the same device has nothing of it
  for (const p of [A, B, C]) await p.x.close();   // with four devices open the hidden frame of the next sign-in often never finishes
  const D = await device('D', '?emu&money'), open = p => p.evaluate(() => { const s = gachaSave(); return { all: OPEN_ALL, shop: UPG.every(u => u.free || rk(u.id) === u.max), chars: CHARS.every(c => SAVE.chars[c.id]), weapons: WEAPONS.every(w => s.owned[w.id] > 0), blood: SAVE.blood, gems: s.gems, medal: s.medal }; });
  d = await open(D); ok('the old cheat address gives nothing', !d.all && !d.shop && d.blood === 0 && d.gems === 0, JSON.stringify(d));
  await login(D, 'owner@example.com'); d = await open(D); ok('the owner\'s account: shop, heroes, weapons, money', d.all && d.shop && d.chars && d.weapons && d.blood === 999999999 && d.gems === 999999999 && d.medal === 999999999, JSON.stringify(d)); await shot(D, 'cloud_owner');
  await D.evaluate(() => { SAVE.blood -= 500; const s = gachaSave(); s.gems -= 12000; s.medal -= 10; persist(); }); d = await open(D); ok('spending takes nothing away', d.blood === 999999999 && d.gems === 999999999 && d.medal === 999999999);
  ok('any start wave, through the setup screen', await D.evaluate(() => { toTitle(); stepStartWave(10); stepStartWave(10); titleGo('start'); const s = state; testGo('sk:venom'); testGo('start'); const r = s === 'test' && wave === 20 && pendingLv === 0 && P.lv > 10 && P.sk.venom.evo; toTitle(); return r; }));
  await settled(D); await D.reload(); await D.waitForFunction(() => ready); await settled(D); ok('and after a reload, with the setup', (await open(D)).all && await D.evaluate(() => SAVE.test.b[0].sk.venom === 6));
  await D.evaluate(() => cloudLogout()); await D.waitForFunction(() => !CLOUD.user); ok('signed out: no longer refilled', !(await open(D)).all); await login(D, 'two@example.com'); d = await open(D); ok('another account has nothing of it', !d.all && !d.shop && d.blood < 1000 && !d.weapons, JSON.stringify(d));
  const E = await device('E');
  // cut off inside the page: Playwright's own route() also holds up the hidden frame, and then nobody can sign in
  await E.evaluate(() => { const no = u => String(u && u.url || u).includes('127.0.0.1:8080'), f = window.fetch, o = XMLHttpRequest.prototype.open; window.cut = 0;
    window.fetch = (u, ...r) => no(u) ? (window.cut++, Promise.reject(new TypeError('Failed to fetch'))) : f(u, ...r); XMLHttpRequest.prototype.open = function (m, u, ...r) { if (no(u)) window.cut++; return o.call(this, m, no(u) ? 'http://127.0.0.1:9/' : u, ...r); }; });
  await login(E, 'owner@example.com', false); await E.waitForTimeout(1500); d = await open(E); const cut = await E.evaluate(() => [window.cut, CLOUD.st]); ok('open even when the account cannot be reached for the save', cut[0] > 0 && cut[1] !== 'ok' && d.all && d.shop && d.chars && d.weapons, JSON.stringify([cut, d]));
  await b.close(); console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message.split('\n').slice(0, 4).join(' ')); process.exit(1); });
