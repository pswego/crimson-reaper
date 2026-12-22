#!/usr/bin/env node
// 화면 캡처기. 게임의 모든 화면을 정해진 순서로 찍어 tools/ai-check/out/shots/ 에 남긴다.
//
//   python3 -m http.server 8781 --directory game &      # 서버는 직접 띄운다
//   node tools/ai-check/shots.mjs 8781                  # 포트 (기본 8765)
//   node tools/ai-check/shots.mjs 8781 --only title,shop --out 다른/폴더
//
// 난수는 시드 고정(Math.random 을 바꿔 끼움)이라 같은 코드면 거의 같은 장면이 나온다. 프레임 시간은 실제 시간이라 완전히 같지는 않다.
// 게임 전역 함수와 디버그 기능(BOT, 무적)을 쓴다. 게임 코드는 건드리지 않는다.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
for (const p of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { ({ chromium } = require(p)); break; } catch { } }
if (!chromium) { console.error('playwright 를 찾을 수 없다. NODE_PATH 를 맞추거나 설치된 경로를 확인한다.'); process.exit(2); }

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const port = Number(args.find(a => /^\d+$/.test(a)) || 8765);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const OUT = path.resolve(opt('--out', path.join(HERE, 'out', 'shots')));
const ONLY = opt('--only', '') ? new Set(opt('--only', '').split(',')) : null;
const SEED = Number(opt('--seed', 7));
fs.mkdirSync(OUT, { recursive: true });

// 장면 목록: [이름, 설명, 준비 함수(브라우저 안에서 실행), 기다릴 ms]
// 준비 함수는 문자열로 넘긴다(브라우저 쪽 전역을 쓰므로).
const GOD = `P.maxHp = P.hp = 1e6; P.inv = 0;`;   // 캡처 중 죽지 않게
const SCENES = [
  ['title', '타이틀', `toTitle(); SAVE.best = SAVE.best || {}; `, 2200],
  ['title_start', '타이틀: 출격에 커서, 시작 웨이브 고르기', `toTitle(); SAVE.best.wave = Math.max(SAVE.best.wave || 0, 12); titleUI.sel = 0; stepStartWave && stepStartWave(1);`, 900],
  ['chars', '캐릭터 선택', `SAVE.blood = 900; openChars();`, 1200],
  ['shop', '혈정 상점', `SAVE.blood = 2400; SAVE.best.wave = Math.max(SAVE.best.wave || 0, 9); SAVE.up = { dmg: 2, hp: 1, armor: 1 }; openShop('title'); shop.c = 1; shop.r = 2;`, 1200],
  ['options', '설정', `openOptions('title');`, 900],
  ['play_wave1', '1웨이브 시작(배너)', `startRun(); ${GOD}`, 1300],
  ['play_early', '초반 전투(봇 8초)', `startRun(); ${GOD} BOT.on = true;`, 8000],
  ['play_crowd', '몰린 전투(11웨이브, 기술 여럿, 봇)', `resetGame(); state = 'play'; time = 0; ${GOD} for (const id of ['wave','scythe','bolt','boom']) addSkill(id, 3); P.lv = 14; wave = 10; nextWave(); BOT.on = true;`, 9000],
  ['levelup', '레벨업 카드 3장', `BOT.on = false; pendingLv = 1; P.lv += 1; openLevelUp();`, 1500],
  ['pause', '일시정지', `lvUI = null; state = 'play'; openPause();`, 700],
  ['pause_quit', '일시정지: 포기 확인', `openPause(); pauseUI.confirm = true; pauseUI.sel = 0;`, 600],
  ['boss', '보스 등장(5웨이브)', `resetGame(); state = 'play'; time = 0; ${GOD} addSkill('wave', 2); P.lv = 7; wave = 4; nextWave(); BOT.on = true;`, 4500],
  ['boss_fight', '보스 전투 중', `BOT.on = true;`, 5000],
  ['chest', '보스 상자', `BOT.on = false; state = 'play'; openChest();`, 4500],
  ['wave_clear', '웨이브 정리 직후', `chestUI = null; resetGame(); state = 'play'; time = 0; ${GOD} wave = 2; nextWave(); toSpawn = 0; for (const e of enemies) e.hp = 0, e.dead = true; enemies.length = 0;`, 1500],
  ['over', '사망 정산(카운트 중)', `resetGame(); state = 'play'; time = 0; wave = 6; kills = 412; P.lv = 11; runClock = 431; P.hp = 0; gameOver();`, 2600],
  ['over_done', '사망 정산(끝)', ``, 4000],
];

const SEED_SCRIPT = `(() => { let a = ${SEED} >>> 0; Math.random = function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const errors = [], failed = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('requestfailed', r => failed.push(r.url().slice(0, 120) + ' ' + (r.failure() || {}).errorText));
  await page.addInitScript(SEED_SCRIPT + `localStorage.clear();`);
  await page.goto(`http://localhost:${port}/index.html`, { waitUntil: 'load' });
  await page.waitForFunction(() => typeof ready !== 'undefined' && ready && typeof state !== 'undefined', null, { timeout: 15000 }).catch(() => errors.push('atlas ready 기다리기 시간 초과'));
  await page.mouse.move(2, 2);
  // 메뉴 위에 커서 강조가 생기지 않게 캔버스에 포커스만 준다
  await page.evaluate(() => document.getElementById('c').focus());
  const rows = [];
  for (const [name, desc, setup, wait] of SCENES) {
    if (ONLY && !ONLY.has(name)) continue;
    const r = await page.evaluate(code => { try { (0, eval)(code); return 'ok'; } catch (e) { return 'ERR ' + e.message; } }, setup);
    await page.waitForTimeout(wait);
    const file = path.join(OUT, `${String(rows.length + 1).padStart(2, '0')}_${name}.png`);
    await page.screenshot({ path: file });
    const st = await page.evaluate(() => ({ state, wave, alive: enemies.filter(e => !e.dead).length, lv: P.lv }));
    rows.push({ name, desc, file: path.basename(file), setup: r, ...st });
    console.log(`${path.basename(file)}  ${desc}  state=${st.state} wave=${st.wave} 적=${st.alive} ${r !== 'ok' ? r : ''}`);
  }
  // 글꼴은 쓰인 뒤에야 받으므로 다 찍고 나서 확인한다(assets/fonts 를 못 받으면 대체 글꼴로 찍힌다)
  const fonts = await page.evaluate(() => { const ok = new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, ''))); return ['Galmuri11', 'Galmuri14', 'Galmuri9', 'Jacquard24'].map(f => `${f}: ${ok.has(f) ? '받음' : '못 받음(대체 글꼴)'}`); });
  let md = `# 화면 캡처 목록\n\n도구: \`node tools/ai-check/shots.mjs ${port}\`, 시드 ${SEED}, 1280×720\n\n`;
  md += `글꼴: ${fonts.join(', ')}\n\n| 파일 | 장면 | state | 웨이브 | 살아 있는 적 | 준비 |\n|---|---|---|---|---|---|\n`;
  for (const r of rows) md += `| ${r.file} | ${r.desc} | ${r.state} | ${r.wave} | ${r.alive} | ${r.setup} |\n`;
  md += `\n## 오류\n\n${errors.length ? errors.map(e => '- ' + e).join('\n') : '없음'}\n`;
  if (failed.length) md += `\n## 받지 못한 리소스\n\n${[...new Set(failed)].map(e => '- ' + e).join('\n')}\n`;
  fs.writeFileSync(path.join(OUT, 'index.md'), md);
  console.log(fonts.join(', '));
  if (errors.length) console.log('오류:', errors.join(' | '));
  await browser.close();
})();
