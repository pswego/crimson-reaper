// a finished Windows build, started and played like any program: node tools/desktop-smoke.js <exe> [screenshot.png]
// Runs on Windows (.github/workflows/windows-app.yml). Its save goes to a folder of its own. Nobody signs in: a made-up answer is
// posted back to see that the browser was opened with the right address and that the app listens
let pw; try { pw = require('playwright-core'); } catch (e) { pw = require('playwright'); }
const { spawn, execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const EXE = path.resolve(process.argv[2]), SHOT = process.argv[3], PORT = 9333, data = fs.mkdtempSync(path.join(os.tmpdir(), 'reaper-')), wait = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (name, v, info = '') => { if (!v) bad++; console.log((v ? 'ok    ' : 'FAIL  ') + name + (v ? '' : '  ' + info)); };
const up = () => fetch(`http://127.0.0.1:${PORT}/json/version`).then(() => true, () => false);
async function start() {
  const t = Date.now(); spawn(EXE, [`--remote-debugging-port=${PORT}`, `--user-data-dir=${data}`], { stdio: 'ignore', detached: true }).unref();
  while (!await up()) { if (Date.now() - t > 90000) throw Error('did not start in 90 s'); await wait(200); }
  const b = await pw.chromium.connectOverCDP(`http://127.0.0.1:${PORT}`); let p; while (!(p = b.contexts()[0].pages()[0])) await wait(100);
  p.on('pageerror', e => ok('page error', false, e.message)); await p.waitForFunction(() => typeof ready !== 'undefined' && ready, null, { timeout: 30000 });
  console.log(`      on screen after ${((Date.now() - t) / 1000).toFixed(1)} s`); await wait(800); return p;
}
// the sign-in addresses on the command lines of running programs (the browser's among them)
const asked = () => execFileSync('powershell', ['-NoProfile', '-Command', 'Get-CimInstance Win32_Process | ForEach-Object { $_.CommandLine }'], { maxBuffer: 1e8 }).toString().match(/https:\/\/pswego\.github\.io\/crimson-reaper\/game\/login\.html\?port=\d+&state=[0-9a-f]{48}/g) || [];
const quit = async p => { p.evaluate(() => { toTitle(); titleGo('quit'); }).catch(() => {}); for (let i = 0; i < 40; i++) { await wait(250); if (!await up()) return true; } return false; };
(async () => {
  let p = await start(); console.log('      ' + await p.evaluate(() => navigator.userAgent.replace(/.*\) /, '') + ' ' + innerWidth + 'x' + innerHeight));
  ok('its own address, full screen, menu with account and quit', await p.evaluate(() => location.href === 'app://game/index.html' && FS.on && ['acct', 'quit'].every(i => titleItems().some(t => t.id === i))));
  await p.evaluate(() => { SAVE.blood = 4321; persist(); openAcct(); }); await p.waitForFunction(() => CLOUD.lib, null, { timeout: 30000 }).then(() => ok('reaches Firebase', true), () => ok('reaches Firebase', false));
  const old = asked(); await p.evaluate(() => { cloudLogin(); }); let to = null;     // old: a browser left open by an earlier run
  for (let i = 0; i < 20 && !to; i++) { await wait(700); to = asked().find(a => !old.includes(a)); }
  ok('sign-in opens the browser', !!to);
  if (to) {
    const q = new URL(to).searchParams, r = await fetch(`http://127.0.0.1:${q.get('port')}/done`, { method: 'POST', headers: { Origin: 'https://pswego.github.io', 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ state: q.get('state'), id: 'made-up' }) });
    ok('and takes its answer', r.status === 200, r.status); await p.waitForFunction(() => /auth\//.test(CLOUD.note), null, { timeout: 15000 }).then(() => ok('Google turns the made-up one down', true), async () => ok('Google turns the made-up one down', false, await p.evaluate(() => CLOUD.note)));
  }
  await p.evaluate(() => { resetGame(); state = 'play'; run.go = true; BOT.on = true; P.inv = 99; }); await wait(1500);
  const fps = await p.evaluate(() => new Promise(r => { let n = 0; const t = performance.now(), f = () => { n++; performance.now() - t < 6000 ? requestAnimationFrame(f) : r(Math.round(n / 6)); }; f(); }));
  await p.evaluate(() => { DBG.fast = 3; }); await p.waitForFunction(() => kills > 5, null, { timeout: 40000 }).catch(() => {}); ok('plays', await p.evaluate(() => kills > 5), await p.evaluate(() => state + ' ' + kills)); console.log(`      ${fps} frames a second (no graphics card here)`);
  if (SHOT) { fs.mkdirSync(path.dirname(SHOT), { recursive: true }); await p.evaluate(() => { DBG.fast = 1; }); await p.screenshot({ path: SHOT }).catch(e => console.log('      no picture: ' + e.message.split('\n')[0])); }
  ok('quits from the menu', await quit(p)); await wait(2500);
  p = await start(); ok('the save is there at the next start', await p.evaluate(() => SAVE.blood) >= 4321, await p.evaluate(() => SAVE.blood)); ok('and it closes again', await quit(p));
  console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message.split('\n').slice(0, 4).join(' ')); process.exit(1); });
