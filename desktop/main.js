'use strict';
// The Windows app (user, 2026-12-29): one window around game/, which is copied in unchanged (package.json, extraResources).
// The page gets a fixed address of its own, app://game, so its localStorage save stays put from one version to the next.
const { app, BrowserWindow, ipcMain, net, protocol, session, shell } = require('electron');
const { pathToFileURL } = require('url');
const crypto = require('crypto'), fs = require('fs'), http = require('http'), path = require('path');

// CR_EMU=<address of game/>: run against the Firebase emulators, CR_LOGIN=<address of login.html?>: with this sign-in page.
// Only from the source folder (tools/desktop-test.js)
const EMU = !app.isPackaged && process.env.CR_EMU;
const ROOT = app.isPackaged ? path.join(process.resourcesPath, 'game') : path.join(__dirname, '..', 'game');
const LOGIN = EMU ? process.env.CR_LOGIN || EMU + 'login.html?emu&' : 'https://pswego.github.io/crimson-reaper/game/login.html?';
let win = null;

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
function serve(rq) {
  const u = new URL(rq.url), f = path.normalize(path.join(ROOT, decodeURIComponent(u.pathname)));
  if (u.host !== 'game' || !f.startsWith(ROOT + path.sep)) return new Response('', { status: 404 });
  return net.fetch(pathToFileURL(f).href).catch(() => new Response('', { status: 404 }));
}

// ---- window size and full screen, kept between starts
const winFile = () => path.join(app.getPath('userData'), 'window.json');
let look = { full: true, w: 1280, h: 720 };
function keepLook() {
  if (!win) return; look.full = win.isFullScreen();
  if (!look.full && !win.isMaximized() && !win.isMinimized()) [look.w, look.h] = win.getContentSize();
  try { fs.writeFileSync(winFile(), JSON.stringify(look)); } catch (e) { /* the next start uses the defaults */ }
}
const setFull = on => { if (win) win.setFullScreen(!!on); };

function open() {
  try { const o = JSON.parse(fs.readFileSync(winFile(), 'utf8')); look = { full: o.full !== false, w: Math.max(640, o.w | 0), h: Math.max(360, o.h | 0) }; } catch (e) { /* first start */ }
  win = new BrowserWindow({
    width: look.w, height: look.h, useContentSize: true, minWidth: 640, minHeight: 360, fullscreen: look.full, show: false, backgroundColor: '#060608', title: 'Crimson Reaper',
    icon: path.join(ROOT, 'assets', 'icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  win.removeMenu();
  win.once('ready-to-show', () => win.show());
  for (const e of ['enter-full-screen', 'leave-full-screen']) win.on(e, () => { keepLook(); win.webContents.send('full', win.isFullScreen()); });
  win.webContents.on('before-input-event', (e, k) => {
    if (k.type === 'keyDown' && !k.isAutoRepeat && (k.key === 'F11' || (k.alt && k.key === 'Enter'))) { e.preventDefault(); setFull(!win.isFullScreen()); }
  });
  // the game never leaves its own page; anything else that asks for a window does not get one
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, to) => { if (!to.startsWith('app://game/')) e.preventDefault(); });
  // closing: send what the account does not have yet, 2.5 s at most
  let bye = false;
  win.on('close', async e => {
    if (bye) return; e.preventDefault(); bye = true; keepLook(); stopLogin();
    const sent = win.webContents.executeJavaScript('typeof cloudBye === "function" ? cloudBye() : 0').catch(() => {});
    await Promise.race([sent, new Promise(r => setTimeout(r, 2500))]);
    session.defaultSession.flushStorageData(); win.destroy();
  });
  win.on('closed', () => { win = null; });
  win.loadURL('app://game/index.html' + (EMU ? '?emu' : ''));
}

// ---- Google sign-in. Google refuses windows inside an app, so the player's own browser opens login.html on the game's site.
// That page posts Google's answer to a port opened here for this one sign-in; state proves it answers our question.
// Origin only keeps other sites out early: some browsers send "null" from an https page to this http address
let login = null;
function stopLogin() { if (!login) return; const l = login; login = null; clearTimeout(l.timer); l.srv.close(); l.srv.closeAllConnections(); l.done({ error: 'auth/cancelled-popup-request' }); }
const page = (t, s) => `<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><title>Crimson Reaper</title><body style="margin:0;height:100vh;display:grid;place-content:center;text-align:center;background:#0b0a0e;color:#d8cfc0;font:16px sans-serif"><h1 style="font-size:24px">${t}</h1><p>${s}</p>`;
function startLogin() {
  stopLogin();
  return new Promise(done => {
    const state = crypto.randomBytes(24).toString('hex'), from = new URL(LOGIN).origin;
    const srv = http.createServer((q, r) => {
      const say = (code, t, s) => { r.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'close' }); r.end(page(t, s)); };
      const no = () => say(400, '로그인하지 못했습니다', '게임에서 로그인 버튼을 다시 누르면 됩니다.');
      if (q.method !== 'POST' || q.url !== '/done' || ![from, 'null'].includes(q.headers.origin) || q.headers.host !== `127.0.0.1:${srv.address().port}`) return no();
      let body = ''; q.setEncoding('utf8');
      q.on('data', d => { body += d; if (body.length > 20000) q.destroy(); });
      q.on('end', () => {
        const f = new URLSearchParams(body); if (!login || login.srv !== srv || f.get('state') !== state || !(f.get('id') || f.get('access'))) return no();
        say(200, '로그인했습니다', '이 창을 닫고 게임으로 돌아가면 됩니다.');
        clearTimeout(login.timer); login = null; srv.close(); done({ id: f.get('id') || null, access: f.get('access') || null });
        if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
      });
    });
    srv.on('error', () => done({ error: 'auth/network-request-failed' }));
    srv.listen(0, '127.0.0.1', () => {
      login = { srv, done, timer: setTimeout(stopLogin, 5 * 60000) };
      const to = `${LOGIN}port=${srv.address().port}&state=${state}`;
      if (EMU) console.log('LOGIN ' + to); else shell.openExternal(to).catch(() => { stopLogin(); });
    });
  });
}

ipcMain.on('isFull', e => { e.returnValue = !!win && win.isFullScreen(); });
ipcMain.on('setFull', (e, on) => setFull(on));
ipcMain.on('quit', () => { if (win) win.close(); });
ipcMain.handle('login', startLogin);

// two copies would write over each other's save
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => { protocol.handle('app', serve); open(); });
}
