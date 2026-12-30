"use strict";
// ================================================================ the ledger (인수인계): notes left by those who had this job before, about everyone
// met on it (docs/design/team-3-meta.md 4.1, 4.2, 7). One screen for the book of enemies, the story and the long goals.
// A page opens on the first kill (or win), its second line later. With a kind of enemy the second line comes with a knack (KNACK): from
// then on that enemy behaves differently in a fight. With a hero it comes with his unfinished job (DUE): one run, and his ability
// gets better. Nothing here is a plain +% damage, and nothing has to be claimed.
// Counts: SAVE.totals (k_*, ghoulC, batX, brutes, n_*, v_*, b5 .. b20, audit, d_*), the run in progress in run.k. A run in the test setup adds nothing
const KNACK = {
  ghoul: { n: 1000, txt: '구울이 공격을 받았을 때 경직 시간이 50% 증가합니다.' }, bat: { n: 1500, txt: '박쥐를 처치하면 필살기 게이지를 2배로 얻습니다.' },
  skull: { n: 1000, txt: '불덩이를 베면 쏜 해골에게 되돌아갑니다.' }, ghoulC: { n: 1500, txt: '돌진 구울에게 치인 적이 최대 체력의 20%만큼 피해를 받습니다.' },
  batX: { n: 500, txt: '자폭 박쥐의 폭발이 주변 적에게도 최대 체력의 30%만큼 피해를 줍니다.' }, brute: { n: 1000, txt: '거한이 50% 확률로 회복 구슬을 떨어뜨립니다.' },
  elite: { n: 1500, txt: '엘리트가 혼석을 25% 더 떨어뜨립니다.' }, gold: { n: 50, txt: '황금 구울이 25% 확률로 2마리 등장합니다.' },
};
const KN = { stun: 1.5, gauge: 2, ram: 0.2, blast: 0.3, shot: 0.5, elite: 0.5, orb: 0.5, stone: 1.25, pair: 0.25 };   // elite: the share of ram, blast and shot an elite takes. A boss takes none
const T_KEY = { ghoulC: 'ghoulC', batX: 'batX', brute: 'brutes' }, tKey = id => T_KEY[id] || 'k_' + id;
// saves from before the ledger only knew one number of kills: what no kind accounts for is split the way the waves are
const OLD_SHARE = { ghoul: 0.6, bat: 0.25, skull: 0.15, elite: 0.06 };
const oldKills = T => Math.max(0, T.kills - (T.k_ghoul | 0) - (T.k_bat | 0) - (T.k_skull | 0) - (T.k_gold | 0) - (T.ghoulC | 0) - (T.batX | 0) - T.brutes - T.bosses);
const runLive = () => !!run.k && !tally && !run.test;
const killsOf = id => { const T = SAVE.totals; return Math.round((T[tKey(id)] | 0) + oldKills(T) * (OLD_SHARE[id] || 0)) + (runLive() ? run.k[id] || 0 : 0); };
const knack = id => !!run.kn && !!run.kn[id];
function ledgerStart() { run.k = {}; run.kn = {}; tally = null; for (const id in KNACK) if (killsOf(id) >= KNACK[id].n) run.kn[id] = 1; }   // resetGame
const ledgerNote = (title, name) => { if (!SIM) achNote.push({ a: { title, name }, t: 0 }); };
function ledgerKill(e) {   // killEnemy
  if (e.boss || e.me) return;
  for (const id of e.gold ? ['gold'] : e.elite ? [e.type, 'elite'] : [e.type]) {
    run.k[id] = (run.k[id] || 0) + 1;
    if (!run.kn[id] && !run.test && killsOf(id) >= KNACK[id].n) { run.kn[id] = 1; ledgerNote('새 요령', `${MOB_NAME[id]} ${KNACK[id].n.toLocaleString()}마리`); }
  }
}
// what one enemy does to another: a share of the most HP it can have, so no crit, no card and no weapon has a say in it
const mobHurt = (e, share, x, y) => { if (!e.dead && !e.boss && !e.gold && !(e.spawnT > 0)) damageEnemy(e, { dmg: e.maxHp * share * (e.elite ? KN.elite : 1), raw: true, soft: true, dot: true, skill: true, kb: 200, gauge: 0, src: 'mob' }, { x, y, ax: Math.sign(e.x - x) || 1, ay: 0 }); };
function ramOthers(e) {   // the charging ghoul, every tick of his run
  if (!knack('ghoulC')) return; const seen = e.rammed || (e.rammed = new Set());
  for (const o of enemies) if (o !== e && !o.dead && !seen.has(o) && Math.hypot(o.x - e.x, (o.y - e.y) * 1.4) < e.r + o.r + 6) { seen.add(o); mobHurt(o, KN.ram, e.x, e.y); }
}
function blastOthers(e) { if (knack('batX')) for (const o of [...enemies]) if (o !== e && !o.dead && Math.hypot(o.x - e.x, (o.y - e.y) * 1.4) < BOMBER.r + o.r) mobHurt(o, KN.blast, e.x, e.y); }
// a fireball cut down flies home (04_combat.js doHit, 09_player.js updateProjs)
function shotBack(pr) { if (!knack('skull') || !pr.own || pr.back) return false; pr.back = true; pr.life = 2; pr.vx *= -2.4; pr.vy *= -2.4; return true; }
function shotHome(pr, dt) {
  const o = pr.own; if (!o.dead) { const a = Math.atan2(o.y - pr.y, o.x - pr.x), v = Math.hypot(pr.vx, pr.vy); pr.vx = Math.cos(a) * v; pr.vy = Math.sin(a) * v; }
  const t = enemies.find(e => !e.dead && !e.gold && Math.hypot(e.x - pr.x, (e.y - pr.y) * 1.4) < e.r + 14); if (t) { pr.dead = true; mobHurt(t, KN.shot, pr.x, pr.y); }
}
// ---- the unfinished jobs, one for each hero, each within a single run. up: what gets better, in HERO (10h_heroes.js); n: how far this run is.
// Goals: about half of the bot's runs that got past wave 20 with a jjangu weapon reach them (tools/balance/dues.js)
const DUE = {
  reaper: { goal: 50, txt: '한 판에 수확 50번', gain: '수확에 필요한 혼 24개로 감소', up: { need: 24 }, n: () => run.reaps },
  gravekeeper: { goal: 15000, txt: '한 판에 화살 15,000발 적중', gain: '화살 4발씩 발사', up: { n: 4 }, n: () => run.shotHits },
  headsman: { goal: 2000, txt: '한 판에 참수 2,000번', gain: '참수 기준 체력 13%로 증가', up: { cull: 0.13 }, n: () => run.heads },
  knight: { goal: 20, txt: '한 판에 방패로 20번 방어', gain: '방패 피해 증가 지속 시간 5초', up: { t: 5 }, n: () => run.blocks },
  plague: { goal: 80, txt: '동시에 80마리 중독', gain: '퍼지는 독 2배', up: { spill: 0.1 }, n: () => { let n = 0; for (const e of enemies) if (!e.dead && e.ven > 0) n++; return n; } },
  berserker: { goal: 15, txt: '광전사 상태에서 한 번에 15마리 처치', gain: '광전사 상태 6초로 증가', up: { rage: 6 }, n: () => run.rageBest },
  dancer: { goal: 80, txt: '대시 한 번으로 80마리 베기', gain: '대시 후 치명타 지속 시간 3초', up: { t: 3 }, n: () => run.dashBest },
  witch: { goal: 400, txt: '한 판에 별똥별 400개 떨구기', gain: '별똥별 8개로 증가', up: { n: 8 }, n: () => run.stars },
  doll: { goal: 25, txt: '한 판에 태엽 25번 발동', gain: '태엽 쿨타임 9초로 감소', up: { need: 9 }, n: () => run.springs },
  gambler: { goal: 1, txt: '6 세 개로 잭팟', gain: '잭팟 3타 피해 7배', up: { jack: 7 }, n: () => run.six },
};
const dueBest = id => (SAVE.best.job || {})[id] | 0, dueDone = id => dueBest(id) >= DUE[id].goal;
const heroNum = id => dueDone(id) ? { ...HERO[id], ...DUE[id].up } : HERO[id];
let dueT = 0;
function dueTick(dt) {   // heroTick
  if ((dueT -= dt) > 0) return; dueT = 0.5;
  const c = P.char, D = DUE[c], n = D.n() | 0; if (n > (run.due | 0)) run.due = n;
  if (run.test || dueDone(c) || (run.due | 0) < D.goal) return;
  duePut(); P.H = heroNum(c); persist(); ledgerNote('밀린 일 끝', CHAR_BY[c].name);
}
function duePut() { const c = P.char, n = run.due | 0; if (!run.test && n > dueBest(c)) SAVE.best.job = { ...SAVE.best.job, [c]: Math.min(n, DUE[c].goal) }; }
function ledgerPay() { const T = SAVE.totals; duePut(); if (!run.test) for (const id in run.k) if (id !== 'brute') T[tKey(id)] = (T[tKey(id)] | 0) + run.k[id]; }   // buildTally
const ledgerBoss = e => { const id = e.bt && (e.bt.team === 'audit' ? 'audit' : KN_ID.get(e.bt.name)); if (id && !run.test) SAVE.totals[id] = wonOver(id) + 1; };   // bossFell
// ---- the pages. by: whoever wrote it. n: the count beside the name, need: the count that opens the second line
const nameOf = id => id === 'gravekeeper' ? '묘지기' : CHAR_BY[id].name;   // the pages are about the old one
const page = (g, id, name, by, a, b, o) => ({ g, id, name, by, txt: [a, b], ...o });
const mobPage = (id, by, a, b) => page(0, id, MOB_NAME[id], by, a, b, { n: () => killsOf(id), need: KNACK[id].n });
const knPage = (id, name, a, b) => page(1, id, name, 'me', a, b, +id.slice(1) > FINAL_WAVE ? { n: () => wonOver('audit'), need: 1 } : { n: () => wonOver(id) || (SAVE.best.wave > +id.slice(1) ? 1 : 0), need: 5 });
const nkPage = (id, by, a, b) => page(2, 'n_' + id, NICK_BY[id].name, by, a, b, { n: () => SAVE.totals['n_' + id] | 0, need: 5, nick: id });
const elPage = (id, by, a, b) => page(3, id, `${ELDERS.findIndex(t => t.hero === id) + 1}대 ${nameOf(id)}`, by, a, b, { hero: id });
const LED = [
  mobPage('ghoul', 'gravekeeper', '서쪽 언덕 묘지에서 올라온다. 작년 장마 이후로 부쩍 늘었다.', '머리가 커서 맞으면 오래 비틀거린다.'),
  mobPage('bat', 'dancer', '종탑에 산다. 한두 마리면 상대할 만한데 떼로 오면 성가시다.', '달려들기 직전에 잠깐 멈춘다.'),
  mobPage('skull', 'plague', '열병으로 죽은 자들이오. 불을 뱉으니 가까이 가지 마시오.', '불덩이는 칼로 쳐서 돌려보낼 수 있소.'),
  mobPage('ghoulC', 'berserker', '구울 중에 다리가 성한 놈들. 앞으로만 달린다.', '벽 앞에서 피하면 벽에 머리를 박는다.'),
  mobPage('batX', 'witch', '누가 박쥐한테 화약을 매달아 놨어. 내가 한 거 아니야.', '구울이 몰린 데서 터지게 해.'),
  mobPage('brute', 'headsman', '목이 어깨에 파묻혀서 칠 데가 없다.', '팔을 들면 내려찍는다는 뜻이다. 뒤로 물러설 것.'),
  mobPage('elite', 'knight', '빨간 테를 두른 놈들입니다. 같은 적이라도 이쪽이 훨씬 질깁니다.', '처치하면 혼석을 떨어뜨립니다.'),
  mobPage('gold', 'gambler', '때릴 때마다 혼석을 흘린다. 스물다섯 대를 때리면 메달도 준다. 오래 안 있으니까 보이면 먼저 쫓아갈 것.', '가끔 두 마리가 같이 다닌다.'),
  knPage('b5', BOSS_NAME, '성기사단에서 쫓겨난 뒤로도 매일 정문을 지킨다. 출입증이 없으면 아무도 못 지나간다.', '칼을 높이 들면 부채꼴로 벤다.'),
  knPage('b10', '성기사단장', '오스발트를 쫓아낸 사람. 발이 빠르다.', '화가 나면 네 번 찌른다.'),
  knPage('b15', '성기사단장, 두 번째 목숨', '명부에서 분명히 지웠는데 다시 나왔다.', '갑자기 옆에서 나타난다.'),
  knPage('b20', '성기사단 총장', '명부에서 자기 이름을 지웠다. 그날부터 죽은 사람들이 돌아온다.', '바닥 전체에 칼을 깐다. 줄 사이로 피한다.'),
  knPage('b25', '돌아온 오스발트', '금테 갑옷을 입고 다시 정문에 섰다.', '전보다 칼이 멀리까지 닿는다.'),
  knPage('b30', '성기사단장, 세 번째 목숨', '이번에는 옆구리를 감싸고 싸운다.', '찌르고 나면 잠깐 선다.'),
  knPage('b35', '직위를 잃은 총장', '총장 자리는 없어졌는데 아직 총장실에 있다.', '지우개는 내가 가져왔다.'),
  nkPage('butcher', 'gravekeeper', '이 묘지에 제일 먼저 묻은 사람이다.', '앞을 썰고 나면 꼭 뒤도 썬다.'),
  nkPage('spark', 'berserker', '대장간에서 일하던 놈. 몸에 붙은 불이 안 꺼진다.', '지나간 길에 불이 남는다. 밟으면 데니까 돌아서 갈 것.'),
  nkPage('early', 'doll', '다른 적보다 먼저 도착합니다.', '먼저 처리하면 주변 적이 느려집니다.'),
  nkPage('stay', 'witch', '한 번 잡아도 다시 일어나.', '두 번 잡으면 안 일어나.'),
  nkPage('clerk', 'headsman', '명부를 적던 서기였다. 지금은 바닥에 선을 긋는다.', '선을 다 그으면 그 위를 내려친다. 선 밖으로 나가면 된다.'),
  nkPage('sigh', 'gambler', '숨을 들이쉬면 다 끌려간다.', '다 들이쉬고 나면 한동안 안 움직인다.'),
  elPage('reaper', 'gravekeeper', '첫 번째 사신. 언제부터 있었는지 아는 사람이 없다.', '쉬는 날 없이 일하다 그만두었다.'),
  elPage('gravekeeper', 'headsman', '40년째 묘지를 지키는 묘지기. 삽 하나로 구울을 때려잡는다.', '묫자리가 모자라 한 구덩이에 둘씩 묻다가 쫓겨났다.'),
  elPage('headsman', 'knight', '사형장이 문을 닫아서 오신 분입니다.', '줄 선 사람을 확인하지 않고 베어 감봉을 받았습니다.'),
  elPage('knight', 'plague', '성기사단에서 온 사람이오. 돌아갈 날이 지났는데 안 갔소.', '단장이 직접 데리러 왔소.'),
  elPage('plague', 'berserker', '역병을 고치러 왔다가 못 고친 의사.', '약이 독하다. 환자가 더 빨리 죽었다.'),
  elPage('berserker', 'dancer', '명부에 자기 이름이 있는 걸 보고 찾아왔다.', '그 장을 뜯어서 삼켰다. 그래서 잘 안 죽는다.'),
  elPage('dancer', 'witch', '장례식에서 춤추던 애야.', '박수를 받으면 할 일을 잊어버려.'),
  elPage('witch', 'doll', '화형당한 날 채용되었습니다. 집에서 별을 떨어뜨립니다.', '별이 총장실에 떨어져 그만두었습니다.'),
  elPage('doll', 'gambler', '태엽으로 움직인다. 밤에도 일한다.', '태엽 감을 사람이 없어서 멈췄다.'),
  elPage('gambler', 'me', '사원증이 가짜다. 인형 것을 달고 다녔다.', '주사위로 졌다. 그래서 내가 이 일을 하고 있다.'),
  page(4, 'me', '11대, 지금 사신', '', '', '사흘만 봐주면 된다.', {}),
];
const LED_BY = Object.fromEntries(LED.map(p => [p.id, p]));
const deaths = () => Object.keys(SAVE.totals).filter(k => k.startsWith('d_')).map(k => [k.slice(2), SAVE.totals[k]]).sort((a, b) => b[1] - a[1]);
const CAUSE_NAME = { rage: '광란', audit: '합동 감사', elder: '전임자', heir: '후임', me: '지난번의 나' };
const causeName = id => MOB_NAME[id] || CAUSE_NAME[id] || (LED_BY[id] || {}).name || '';
function meTxt() { const l = deaths(), n = l.reduce((a, q) => a + q[1], 0); return n > 1 ? `지금까지 ${n.toLocaleString()}번 죽었다. 그중 ${l[0][1].toLocaleString()}번은 ${causeName(l[0][0])}.` : '한 번 죽었다.'; }
// how much of a page is written: 0, 1, 2 lines
const linesOf = p => p.hero ? dueDone(p.hero) ? 2 : SAVE.chars[p.hero] || beaten(p.hero) ? 1 : 0
  : p.id === 'me' ? !deaths().length ? 0 : LED.every(q => q === p || linesOf(q) > 1) ? 2 : 1 : p.n() >= p.need ? 2 : p.n() > 0 ? 1 : 0;
const ledFull = () => linesOf(LED_BY.me) > 1;
const ledSeen = id => (SAVE.led || {})[id] | 0, ledNew = p => linesOf(p) > ledSeen(p.id), ledNews = () => LED.filter(ledNew).length, ledOpen = () => LED.filter(p => linesOf(p) > 0).length;
// ---------------------------------------------------------------- the screen: four rows of small windows, the page beside them
const LEDX = 48, LEDY = 138, LEDW = 64, LEDH = 92, LEDPX = 70, LEDPY = 124;
const LED_G = [['몬스터', 0, 0], ['성기사단', 1, 0], ['별명 붙은 것들', 2, 0], ['전임자', 3, 0], ['본인', 2, 7]];   // name, row, first column
const LED_AT = (() => { const n = {}; return LED.map(p => { const g = LED_G[p.g], i = n[p.g] = (n[p.g] ?? -1) + 1; return [g[1], g[2] + i]; }); })();
const ledXY = i => [LEDX + LED_AT[i][1] * LEDPX, LEDY + LED_AT[i][0] * LEDPY];
let ledUI = null;
function openLedger(sel) { for (const n of NICKS) nickArt(n); if (!atlasDark && ready) atlasDark = tintPages(PAL.stone3); ledUI = { sel: sel || 0, bar: -1 }; state = 'ledger'; }
const ledRead = p => { const n = linesOf(p); if (n > ledSeen(p.id)) { SAVE.led = { ...SAVE.led, [p.id]: n }; persist(); } };
function ledMove(dx, dy) {
  const u = ledUI, [r, c] = LED_AT[u.sel];
  if (dx) { const l = LED.map((p, i) => i).filter(i => LED_AT[i][0] === r).sort((a, b) => LED_AT[a][1] - LED_AT[b][1]), k = l.indexOf(u.sel); u.sel = l[(k + dx + l.length) % l.length]; return; }
  const r2 = r + dy; if (r2 > 3 || r2 < 0) { u.bar = c < 5 ? 0 : 1; return; }
  u.sel = LED.map((p, i) => i).filter(i => LED_AT[i][0] === r2).reduce((a, b) => Math.abs(LED_AT[b][1] - c) < Math.abs(LED_AT[a][1] - c) ? b : a);
}
function updateLedger() {
  const u = ledUI, was = [u.sel, u.bar], b = clickedBtn(), go = id => { if (id === 'back') { SFX.ui(); state = 'title'; } else openAch(); };
  if (navBack()) return go('back');
  if (b) return go(b);
  if (u.bar >= 0) {
    if (navLeft() || navRight()) u.bar = 1 - u.bar;
    if (navUp()) u.bar = -1; else if (navDown()) { u.bar = -1; u.sel = 0; } else if (navOk()) return go(['back', 'ach'][u.bar]);
  } else { if (navLeft()) ledMove(-1, 0); if (navRight()) ledMove(1, 0); if (navUp()) ledMove(0, -1); else if (navDown()) ledMove(0, 1); }
  const hv = LED.findIndex((p, i) => { const [x, y] = ledXY(i); return mx >= x && mx < x + LEDW && my >= y && my < y + LEDH; });
  if (hv >= 0 && (mouseMoved || okHit('Mouse0'))) { u.sel = hv; u.bar = -1; }
  if (was[0] !== u.sel || was[1] !== u.bar) SFX.hover();
  ledRead(LED[u.sel]);
}
// sheet, frame, outline of a page's picture
function ledArt(p, live, shut) {
  const walk = a => [a, live ? (titleT * 7 | 0) % NF(a) : 0];
  if (p.hero) return walk(elderPre({ hero: p.hero }) + 'idle');
  if (p.id === 'me') return walk((curChar().pre || '') + 'idle');
  if (p.nick) { const a = `nk_${p.nick}_walk`; return walk(ATLAS[a] && !shut ? a : NICK_BY[p.nick].type + '_walk'); }
  const K = { b5: ['knight_walk'], b10: ['knightC_walk'], b15: ['knightC_walk', atlasGold], b20: ['knightF_walk'], b25: ['knight_walk', atlasGold], b30: ['knightC_walk', atlasGold], b35: ['knightF_walk'], elite: ['ghoul_walk', atlasRed], gold: ['ghoulG_walk'] }[p.id] || [p.id + '_walk'];
  const a = ATLAS[K[0]] ? K[0] : K[0].startsWith('knight') ? 'knight_walk' : 'ghoul_walk'; return [...walk(a), K[1]];
}
// the picture in a window of w x h around (cx, cy): whole when it fits, else the face in the middle. px: screen pixels per texel
// FACE: where the face is on the first frame, texels from the frame's corner
const FACE = { knight_walk: [70, 28], knightC_walk: [90, 32], knightF_walk: [124, 40], brute_walk: [52, 20], ghoulG_walk: [48, 26], batX_walk: [24, 14], bat_walk: [24, 14], ghoulC_walk: [29, 19], ex_idle: [41, 30], kn_idle: [55, 30],
  bz_idle: [52, 28], dn_idle: [60, 26], gk_idle: [44, 24], pd_idle: [46, 22], dl_idle: [47, 25], gb_idle: [55, 27], wt_idle: [44, 30] };
function ledPic(p, cx, cy, w, h, px, shut, live) {
  if (p.g === 1) px /= 2;   // the knights are drawn twice as large as the rest: at the same size only a cheek of the helmet fits
  const [an, fi, rim] = ledArt(p, live && !shut, shut), f0 = ATLAS[an][0], k = texOf(f0), s = px / 2 * PORTRAIT_S, tw = f0[2] / k * px, th = f0[3] / k * px, hd = tw > w * 1.15 || th > h * 1.1 ? FACE[an] ? [FACE[an][0] - f0[4] / k, FACE[an][1] - f0[5] / k] : headAt(an) : null;
  const x = px2(hd ? cx - hd[0] * px : cx + f0[4] / k * px - tw / 2), y = px2(hd ? cy - hd[1] * px : cy + f0[5] / k * px - th / 2);
  if (rim && !shut) for (const [ox, oy] of OUTLINE) drawA(rim, an, fi, x + Math.sign(ox) * px, y + Math.sign(oy) * px, 1, { s, alpha: 0.7 });
  if (shut) { if (atlasDark) drawA(atlasDark, an, fi, x, y, 1, { s }); setFont(w > 100 ? 36 : 24, 700); ptext('?', cx, cy + (w > 100 ? 14 : 9), PAL.iron2, { align: 'center' }); } else drawA(atlasImg, an, fi, x, y, 1, { s });
}
function drawLedger() {
  const u = ledUI; if (!u) return; menuBackdrop(0.8);
  const n = ledOpen(), fresh = ledNews(), cl = achClaimable().length;
  screenHeader('도감', `${n}/${LED.length}${fresh ? `, 새 항목 ${fresh}개` : ''}`);
  for (const [t, r, c] of LED_G) { setFont(12, 700); ptext(t, LEDX + c * LEDPX, LEDY + r * LEDPY - 8, PAL.bone, { sh: PAL.ink }); }
  LED.forEach((p, i) => {
    const [x, y] = ledXY(i), l = linesOf(p), on = u.sel === i && u.bar < 0;
    box(x + 3, y + 3, LEDW, LEDH, PAL.ink); plate('sheet', x, y, LEDW, LEDH, { dark: !l, seed: i % 4 }); box(x + 4, y + 4, LEDW - 8, LEDH - 18, l ? PAL.stone2 : PAL.stone); if (on) focusRim(x, y, LEDW, LEDH); else if (u.sel === i) focusRim(x, y, LEDW, LEDH, PAL.bone0);
    ctx.save(); ctx.beginPath(); ctx.rect(x + 4, y + 4, LEDW - 8, LEDH - 18); ctx.clip(); if (ready) ledPic(p, x + LEDW / 2, y + (LEDH - 10) / 2, LEDW - 8, LEDH - 18, 2, !l); ctx.restore();
    for (let k = 0; k < 2; k++) box(x + LEDW / 2 - 14 + k * 16, y + LEDH - 10, 12, 4, k < l ? p.g === 0 && l > 1 ? PAL.blood : PAL.iron : l ? PAL.bone0 : PAL.iron2);   // the two lines of the page
    if (l > ledSeen(p.id)) { box(x + LEDW - 16, y - 2, 12, 14, PAL.ink); box(x + LEDW - 14, y, 8, 10, PAL.blood); box(x + LEDW - 14, y, 8, 2, PAL.blood2); }
  });
  drawPage(LED[u.sel]);
  uiButton('back', 44, H - 58, 160, 40, '뒤로', true, null, u.bar === 0);
  uiButton('ach', W - 268, H - 58, 224, 40, cl ? `도전 과제, 보상 ${cl}개` : '도전 과제', true, null, u.bar === 1);
  hintRow([['WASD', '이동'], ['Esc', '뒤로']], W / 2, H - 38, 11);
}
// a page not met yet: where to look
function whereIs(p) {
  if (p.nick) { const a = AREAS.find(q => q.id === NICK_BY[p.nick].area); return a ? `${a.name}에서 나온다.` : '구역을 가리지 않고 나온다.'; }
  if (p.hero) return `${CHAR_BY[p.hero].condTxt()}. 웨이브 ${FINAL_WAVE + 5}부터는 보스로도 나온다.`;
  if (p.g === 1) return +p.id.slice(1) > FINAL_WAVE ? '웨이브 75에 셋이 같이 나온다.' : `웨이브 ${p.id.slice(1)}에 나온다.`;
  return p.id === 'me' ? '죽으면 공개' : '';
}
function drawPage(p) {   // a page of the folder: ruled paper, the picture taped on, the note in ink
  const x = 776, y = 112, w = W - 44 - x, h = 514, L = x + 44, R = x + w - 28, l = linesOf(p), tw = R - L;
  paper(x, y, w, h, { holes: 4, rule: l ? [236, 24, 118] : null });
  const px = L, py = y + 24; box(px - 4, py - 4, 156, 176, PAL.bone2); box(px + 152, py, 2, 172, PAL.bone0); well(px, py, 148, 168);
  ctx.save(); ctx.beginPath(); ctx.rect(px + 4, py + 4, 140, 160); ctx.clip(); if (ready) ledPic(p, px + 74, py + 84, 140, 160, 4, !l, true); ctx.restore();
  for (const [tx, ty] of [[px - 14, py - 10], [px + 124, py + 156]]) { box(tx, ty, 40, 18, '#a08662'); box(tx + 2, ty, 36, 18, '#e4d2aa'); box(tx + 2, ty + 14, 36, 2, '#c7b08b'); }
  const nx = L + 172; setFont(24, 700); let ny = y + 58; for (const t of wrapLines(l ? p.name : p.g ? '못 이긴 상대' : '미발견', R - nx)) { ptext(t, nx, ny, INKED.text); ny += 30; }
  setFont(15, 400);
  if (l && p.n) ptext(p.g ? `이긴 횟수 ${p.n().toLocaleString()}` : `처치 ${p.n().toLocaleString()}`, nx, ny, INKED.dim);
  if (l && p.hero) plines(wrapLines(beaten(p.hero) ? `보스로 만나 이긴 횟수 ${beaten(p.hero)}` : SAVE.chars[p.hero] ? `숙련 ${heroLv(p.hero)}` : '', R - nx), nx, ny, INKED.dim, 22);
  if (!l) { plines(wrapLines(whereIs(p), R - nx), nx, ny, INKED.dim, 24); return; }
  // the note, in the hand of whoever left it, on the ruled lines
  let ty = y + 232; setFont(15, 400);
  for (let i = 0; i < l; i++) { const a = wrapLines(p.id === 'me' && !i ? meTxt() : p.txt[i], tw); plines(a, L, ty, INKED.text, 24); ty += a.length * 24; }
  setFont(12, 700); if (p.by) ptext(p.by === 'me' ? '지금 사신' : nameOf(p.by), R, ty, PAL.blood0, { align: 'right' });
  // the foot of the page: the knack or the unfinished job
  const by = y + h - 92, foot = (a, b, c, k, on) => {
    box(L, by - 12, tw, 2, INKED.text); setFont(15, 700); ptext(a, L, by + 14, on ? INKED.red : INKED.text); setFont(12, 400); if (b) ptext(b, R, by + 13, INKED.dim, { align: 'right' });
    if (k != null) { box(L, by + 24, tw, 6, PAL.bone0); box(L, by + 24, px2(tw * clamp01(k)), 6, PAL.blood); } setFont(15, 400); plines(wrapLines(c, tw), L, by + (k != null ? 54 : 40), on ? INKED.text : INKED.dim, 22);
  };
  if (p.g === 0) { const K = KNACK[p.id], on = l > 1, c = p.n(); foot('요령', on ? '' : `${Math.max(1, K.n - c).toLocaleString()}마리 더`, on ? K.txt : '???', on ? null : c / K.n, on); }
  else if (p.hero) { const D = DUE[p.hero], on = l > 1, b = dueBest(p.hero); foot(on ? '밀린 일 끝' : `밀린 일: ${D.txt}`, on || D.goal < 2 ? '' : `최고 ${b.toLocaleString()}`, D.gain, on || D.goal < 2 ? null : b / D.goal, on); }
  else if (l < 2 && p.need) { setFont(12, 400); ptext(p.need > 1 ? `${p.need - p.n()}번 더 이기면 공개` : '', L, y + h - 24, INKED.dim); }
}
// pause screen: the unfinished job under the window, while there is one
function drawDueLine(x, y, w) {
  const c = P.char, D = DUE[c]; if (!D || run.test || dueDone(c)) return; const n = Math.min(D.goal, Math.max(run.due | 0, D.n() | 0));
  panel(x, y, w, 62); setFont(12, 700); ptext('밀린 일', x + 24, y + 28, PAL.candle, { sh: PAL.ink }); setFont(12, 400); ptext(D.txt, x + 84, y + 28, PAL.bone, { sh: PAL.ink });
  if (D.goal > 1) { ptext(n.toLocaleString(), x + w - 24, y + 28, PAL.bone2, { align: 'right', sh: PAL.ink }); box(x + 24, y + 40, w - 48, 6, PAL.ink); box(x + 24, y + 40, px2((w - 48) * n / D.goal), 6, PAL.candle0); }
}
