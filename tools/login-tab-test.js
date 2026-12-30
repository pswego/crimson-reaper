// the iPad's sign-in (same tab, no popup) against a made-up Google: emulators and game server running, node tools/login-tab-test.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let bad = 0;
  const run = async (name, twist, want) => {
    const x = await b.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true, userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 CriOS/130.0 Mobile/15E148 Safari/604.1' }), p = await x.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.route('https://accounts.google.com/**', r => {
      const q = new URL(r.request().url()).searchParams, e = o => Buffer.from(JSON.stringify(o)).toString('base64url');
      const a = { state: q.get('state'), id_token: `${e({ alg: 'none' })}.${e({ iss: 'https://accounts.google.com', aud: q.get('client_id'), sub: 'tab1', email: 'tab@example.com', email_verified: true, name: '탭', nonce: q.get('nonce'), exp: 4e9, iat: 1 })}.` };
      twist(a); return r.fulfill({ status: 302, headers: { location: q.get('redirect_uri') + '#' + new URLSearchParams(a) } });
    });
    await p.goto('http://localhost:8765/index.html?emu'); await p.waitForFunction(() => ready); await p.evaluate(() => openAcct());
    await p.waitForFunction(() => CLOUD.lib && uiBtns.some(b => b.id === 'google' && b.on)); await p.waitForTimeout(400);
    const at = await p.evaluate(() => { const b = uiBtns.find(b => b.id === 'google'), r = cv.getBoundingClientRect(); return [r.left + (b.x + b.w / 2) * r.width / W, r.top + (b.y + b.h / 2) * r.height / H]; });
    await p.touchscreen.tap(...at); await p.waitForURL(/index\.html\?emu/, { waitUntil: 'load' }); await p.waitForTimeout(5000);
    const o = await p.evaluate(() => ({ in: !!CLOUD.user, st: CLOUD.st, note: CLOUD.note, state, hash: location.hash, left: localStorage.getItem('crimsonReaper.oauth') }));
    const ok = want(o) && !errs.length && !o.hash && !o.left && o.state === 'acct' && x.pages().length === 1; if (!ok) bad++; console.log(ok ? 'ok   ' : 'FAIL ', name, ok ? '' : JSON.stringify([o, errs])); await x.close();
  };
  await run('signed in without a popup', () => {}, o => o.in && o.st === 'ok');
  await run('cancelled at Google', a => { delete a.id_token; a.error = 'access_denied'; }, o => !o.in && /취소/.test(o.note));
  await run('an answer to somebody else is refused', a => { a.state = 'x'; }, o => !o.in && /오류/.test(o.note));
  await b.close(); process.exit(bad ? 1 : 0);
})();
