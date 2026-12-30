"use strict";
// ================================================================ the ledger (인수인계): notes left by those who had this job before, about everyone
// met on it (docs/design/team-3-meta.md 4.1, 4.2, 7). One screen for the book of enemies, the story and the long goals.
// A page opens on the first kill (or win), its second line later. With a kind of enemy the second line comes with a knack (KNACK): from
// then on that enemy behaves differently in a fight. With a hero it comes with his unfinished job (DUE): one run, and his ability
// gets better. Nothing here is a plain +% damage, and nothing has to be claimed.
// Counts: SAVE.totals (k_*, ghoulC, batX, brutes, n_*, v_*, b5 .. b20, audit, d_*), the run in progress in run.k. A run in the test setup adds nothing
const KNACK = {
  ghoul: { n: 1000, txt: '구울이 1.5배 오래 휘청인다.' }, bat: { n: 1500, txt: '박쥐를 잡으면 필살기 게이지가 두 배로 찬다.' },
  skull: { n: 1000, txt: '베어 낸 불덩이가 해골에게 되돌아간다.' }, ghoulC: { n: 1500, txt: '돌진 구울에 치인 적은 최대 체력의 20%를 잃는다.' },
  batX: { n: 500, txt: '자폭 박쥐가 터지면 둘레의 적도 최대 체력의 30%를 잃는다.' }, brute: { n: 1000, txt: '거한이 회복 구슬을 떨굴 확률이 50%로 오른다.' },
  elite: { n: 1500, txt: '엘리트가 혼석을 4분의 1 더 떨군다.' }, gold: { n: 50, txt: '황금 구울이 가끔 둘씩 나온다.' },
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
  reaper: { goal: 50, txt: '한 판에 수확 50번', gain: '혼 24개만 모아도 수확', up: { need: 24 }, n: () => run.reaps },
  gravekeeper: { goal: 15000, txt: '한 판에 15,000번 명중', gain: '화살 3발에서 4발로', up: { n: 4 }, n: () => run.shotHits },
  headsman: { goal: 2000, txt: '한 판에 목 2,000개', gain: '참수하는 체력 10%에서 13%로', up: { cull: 0.13 }, n: () => run.heads },
  knight: { goal: 20, txt: '한 판에 방패로 20번 막기', gain: '막은 뒤 피해 증가 3초에서 5초로', up: { t: 5 }, n: () => run.blocks },
  plague: { goal: 80, txt: '한꺼번에 80마리 감염', gain: '시체가 터지며 옮기는 독 두 배', up: { spill: 0.1 }, n: () => { let n = 0; for (const e of enemies) if (!e.dead && e.ven > 0) n++; return n; } },
  berserker: { goal: 15, txt: '한 번 폭주해서 15마리', gain: '폭주 4초에서 6초로', up: { rage: 6 }, n: () => run.rageBest },
  dancer: { goal: 80, txt: '대시 한 번으로 80마리', gain: '신들린 칼 2.2초에서 3초로', up: { t: 3 }, n: () => run.dashBest },
  witch: { goal: 400, txt: '한 판에 별똥별 400개', gain: '별똥별 6개에서 8개로', up: { n: 8 }, n: () => run.stars },
  doll: { goal: 25, txt: '한 판에 태엽 25번', gain: '90번만 때려도 태엽', up: { need: 90 }, n: () => run.springs },
  gambler: { goal: 1, txt: '잭팟 666', gain: '잭팟 5배에서 7배로', up: { jack: 7 }, n: () => run.six },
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
  mobPage('ghoul', 'gravekeeper', '내가 묻은 사람들이다. 깊이 묻었는데 다 나왔다.', '머리가 커서 한번 휘청이면 오래 간다.'),
  mobPage('bat', 'dancer', '박자가 빨라서 연습 상대로 좋다. 세 마리부터는 시끄럽다.', '달려들기 전에 꼭 한 번 멈춘다. 그때 치면 흥이 난다.'),
  mobPage('skull', 'plague', '내 환자였소. 머리만 남았는데 아직도 열이 안 내린다오.', '불덩이는 칼로 치면 임자한테 돌아가오. 진작 알았으면 모자를 세 개나 태우지 않았을 거요.'),
  mobPage('ghoulC', 'berserker', '얘는 마음에 든다. 앞만 본다.', '비키면 자기들끼리 박는다. 안 비켜도 되는데 비키는 쪽이 웃기다.'),
  mobPage('batX', 'witch', '내가 만든 거 아니다. 다들 나부터 쳐다보는데 아니다.', '구울 사이에서 터지게 두면 청소가 빨리 끝난다. 내가 만든 건 여전히 아니다.'),
  mobPage('brute', 'headsman', '목이 없다. 그래서 오래 걸린다.', '허리띠 버클 뒤에 약을 넣고 다닌다.'),
  mobPage('elite', 'knight', '빨간 테는 기사단에서 준 적이 없습니다. 자기들이 칠하고 다닙니다.', '긁어 보니 물감이 아니었습니다. 앞의 말은 취소합니다.'),
  mobPage('gold', 'gambler', '돈이 걸어 다닌다. 더 적을 게 없다.', '네 번에 한 번은 친구를 데려온다. 내가 세어 봤다.'),
  knPage('b5', BOSS_NAME, '성기사단에서 쫓겨난 기사. 그 뒤로도 매일 정문에 나와 근무를 선다. 시킨 사람은 없다.', '왜 쫓겨났는지 물어봤다. 단장 말을 잘랐다고 한다. 내 말도 자른다.'),
  knPage('b10', '성기사단장', '오스발트를 쫓아낸 사람. 도망친 단원을 잡으러 다녀서 발이 빠르다.', '찌르기는 세 번이 한 세트다. 네 번째가 나오면 화가 난 것이다.'),
  knPage('b15', '성기사단장, 두 번째 목숨', '지난번에 분명히 서명을 받았는데 또 왔다. 본인은 그날 연차였다고 한다.', '옆에서 나타난다. 세 번 당하고 적는다.'),
  knPage('b20', '성기사단 총장', '명부에서 자기 이름을 지운 사람. 그날부터 죽은 사람들이 자꾸 돌아온다. 내 야근은 전부 이 양반 탓이다.', '다섯 번 보내고 알았다. 지우개가 아직 그 사람 주머니에 있다.'),
  knPage('b25', '돌아온 오스발트', '복직했다고 한다. 총장이 없어서 결재해 줄 사람도 없는데.', '금테를 둘렀기에 축하한다고 했다. 세 번 베였다.'),
  knPage('b30', '성기사단장, 세 번째 목숨', '이제 본인도 몇 번째인지 헷갈린다. 세 번째가 맞다. 내가 적고 있다.', '부하들이 조의금을 또 냈다.'),
  knPage('b35', '직위를 잃은 총장', '총장 자리는 없어졌는데 총장실에서 안 나간다. 명함도 많이 남아서 계속 돌린다.', '지우개를 뺏었다. 연필로 쓴 것만 지워진다기에 이제 명부는 펜으로 쓴다.'),
  nkPage('butcher', 'gravekeeper', '이 자리에 제일 먼저 묻은 사람이다. 그래서 맏이다.', '앞을 썰고 나면 꼭 뒤도 썬다. 등 뒤가 안전한 줄 알았다.'),
  nkPage('spark', 'berserker', '대장간에서 불을 옮겨 붙이고 다닌다. 스승은 못 봤다.', '쫓아가면 뜨겁다. 지나간 길 말고 옆으로 가라.'),
  nkPage('early', 'doll', '출근 시각보다 두 시간 일찍 옵니다. 주위도 덩달아 빨라집니다.', '먼저 내보내십시오. 나머지가 제 속도로 돌아옵니다.'),
  nkPage('stay', 'witch', '죽었는데 도로 일어난다. 퇴근 처리가 안 됐나 봐.', '두 번 잡으면 된다. 서류에도 두 번 적었다.'),
  nkPage('clerk', 'headsman', '자도 안 대고 긋는데 반듯하다.', '줄을 긋고 나서 친다. 줄 위에만 안 서면 된다.'),
  nkPage('sigh', 'gambler', '들이쉬는 한숨이라 이쪽이 빨려 들어간다. 빚이 얼마길래.', '다 들이쉬고 나면 한참 멍하다. 그때 털면 된다.'),
  elPage('reaper', 'gravekeeper', '처음부터 있던 사람. 뽑은 사람이 없는데 이미 일하고 있었다. 낫도 자기 것이다.', '하루도 안 쉬었다기에 내가 대신 들어갔다. 사흘만 봐 달라고 했다.'),
  elPage('gravekeeper', 'headsman', '사흘만 봐 주기로 하고 들어온 묘지기. 삼 년 했다.', '자리가 모자라 한 구덩이에 둘씩 묻었다. 성묘 날 유족끼리 만나서 들켰다.'),
  elPage('headsman', 'knight', '사형장이 문을 닫아서 오신 분입니다. 손이 빨라 하루치를 오전에 끝냈습니다.', '명부를 안 보고 줄 선 순서대로 베었습니다. 구경 온 사람도 줄을 섰습니다.'),
  elPage('knight', 'plague', '성기사단에서 파견 나온 사람이오. 봉급을 양쪽에서 받았소.', '기한이 지나도 안 돌아가니 단장이 데리러 왔소. 방패로 문을 막고 사흘을 버텼는데 창문은 생각을 못 했다 하오.'),
  elPage('plague', 'berserker', '의사다. 환자가 다 죽어서 직장을 옮겼는데 손님이 똑같았다.', '살리려고 약을 썼단다. 그 달 실적이 역대 1위다. 겁나서 내보냈다.'),
  elPage('berserker', 'dancer', '명부에 자기 이름이 있는 걸 보고 따지러 왔다가 취직했다.', '자기 이름이 적힌 장을 뜯어 먹었다. 그래서 잘 안 죽는다. 잘리기는 그날 바로 잘렸다.'),
  elPage('dancer', 'witch', '장례식마다 춤추러 다니던 애. 어차피 가는 길이라고 사신 일도 맡았다.', '앙코르를 받느라 혼을 두고 왔다. 세 번째 그랬을 때 내가 불려 갔다.'),
  elPage('witch', 'doll', '화형당한 날 채용되었습니다. 출근 0회. 집에서 별을 떨어뜨려 처리했습니다.', '별이 교회 지붕에 네 번 떨어졌습니다. 네 번째가 총장실이었습니다.'),
  elPage('doll', 'gambler', '밤낮없이 돌리려고 들여온 인형. 밥도 안 먹는데 월급은 누가 가져갔을까.', '태엽 감을 사람을 안 뽑았더라. 열흘째에 칼을 든 채로 멈춰 있는 걸 내가 찾았다.'),
  elPage('gambler', 'me', '멈춘 인형한테서 사원증을 떼어 달고 들어온 여우. 석 달 동안 아무도 몰랐다.', '퇴직금을 받으러 들른 나한테 내기를 걸었다. 지는 쪽이 일하기로. 666이 나왔다. 그래서 내가 여기 있다.'),
  page(4, 'me', '11대, 지금 사신', '', '', '다음 사람에게. 사흘만 봐 주면 된다.', {}),
];
const LED_BY = Object.fromEntries(LED.map(p => [p.id, p]));
const deaths = () => Object.keys(SAVE.totals).filter(k => k.startsWith('d_')).map(k => [k.slice(2), SAVE.totals[k]]).sort((a, b) => b[1] - a[1]);
const CAUSE_NAME = { rage: '광란', audit: '합동 감사', elder: '전임자', heir: '후임', me: '지난번의 나' };
const causeName = id => MOB_NAME[id] || CAUSE_NAME[id] || (LED_BY[id] || {}).name || '';
function meTxt() { const l = deaths(), n = l.reduce((a, q) => a + q[1], 0); return n > 1 ? `지금까지 ${n.toLocaleString()}번 죽었다. 제일 많이 당한 상대는 ${causeName(l[0][0])}. ${l[0][1].toLocaleString()}번.` : '한 번 죽었다. 아직 셀 만하다.'; }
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
function openLedger(sel) { for (const n of NICKS) nickArt(n); if (!atlasDark && ready) atlasDark = tintPages('#16130f'); ledUI = { sel: sel || 0, bar: -1 }; state = 'ledger'; }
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
const FACE = { knight_walk: [70, 28], knightC_walk: [90, 32], knightF_walk: [124, 40], brute_walk: [52, 20], ghoulG_walk: [48, 26], batX_walk: [27, 24], ghoulC_walk: [26, 20], ex_idle: [41, 30], kn_idle: [55, 30],
  bz_idle: [52, 28], dn_idle: [60, 26], gk_idle: [44, 24], pd_idle: [46, 22], dl_idle: [47, 25], gb_idle: [55, 27], wt_idle: [44, 30] };
function ledPic(p, cx, cy, w, h, px, shut, live) {
  const [an, fi, rim] = ledArt(p, live && !shut, shut), f0 = ATLAS[an][0], k = texOf(f0), s = px / 2 * PORTRAIT_S, tw = f0[2] / k * px, th = f0[3] / k * px, hd = tw > w * 1.15 || th > h * 1.1 ? FACE[an] ? [FACE[an][0] - f0[4] / k, FACE[an][1] - f0[5] / k] : headAt(an) : null;
  const x = px2(hd ? cx - hd[0] * px : cx + f0[4] / k * px - tw / 2), y = px2(hd ? cy - hd[1] * px : cy + f0[5] / k * px - th / 2);
  if (rim && !shut) for (const [ox, oy] of OUTLINE) drawA(rim, an, fi, x + Math.sign(ox) * px, y + Math.sign(oy) * px, 1, { s, alpha: 0.7 });
  if (shut) { if (atlasDark) drawA(atlasDark, an, fi, x, y, 1, { s }); setFont(px > 2 ? 36 : 24, 700); ptext('?', cx, cy + (px > 2 ? 14 : 9), PAL.iron2, { align: 'center' }); } else drawA(atlasImg, an, fi, x, y, 1, { s });
}
function drawLedger() {
  const u = ledUI; if (!u) return; menuBackdrop(0.8);
  const n = ledOpen(), fresh = ledNews(), cl = achClaimable().length;
  screenHeader('인수인계', `적힌 장 ${n}/${LED.length}${fresh ? `, 새로 적힌 ${fresh}장` : ''}`);
  for (const [t, r, c] of LED_G) { setFont(12, 700); ptext(t, LEDX + c * LEDPX, LEDY + r * LEDPY - 8, PAL.bone, { sh: PAL.ink }); }
  LED.forEach((p, i) => {
    const [x, y] = ledXY(i), l = linesOf(p), on = u.sel === i && u.bar < 0;
    pframe(x, y, LEDW, LEDH, { edge: on ? PAL.candle0 : PAL.iron, hi: on ? PAL.candle : PAL.iron2, fill: u.sel === i ? PAL.stone2 : PAL.stone });
    ctx.save(); ctx.beginPath(); ctx.rect(x + 4, y + 4, LEDW - 8, LEDH - 18); ctx.clip(); if (ready) ledPic(p, x + LEDW / 2, y + (LEDH - 10) / 2, LEDW - 8, LEDH - 18, 2, !l); ctx.restore();
    for (let k = 0; k < 2; k++) box(x + LEDW / 2 - 14 + k * 16, y + LEDH - 10, 12, 4, k < l ? p.g === 0 && l > 1 ? PAL.candle : PAL.bone0 : PAL.ink2);   // the two lines of the page
    if (l > ledSeen(p.id)) { box(x + LEDW - 14, y + 4, 10, 10, PAL.ink); box(x + LEDW - 12, y + 6, 6, 6, PAL.candle); }
  });
  drawPage(LED[u.sel]);
  uiButton('back', 44, H - 58, 160, 40, '뒤로', true, null, u.bar === 0);
  uiButton('ach', W - 268, H - 58, 224, 40, cl ? `도전 과제, 보상 ${cl}개` : '도전 과제', true, null, u.bar === 1);
  hintRow([['WASD', '이동'], ['Esc', '뒤로']], W / 2, H - 38, 11);
}
// a page not met yet: where to look
function whereIs(p) {
  if (p.nick) { const a = AREAS.find(q => q.id === NICK_BY[p.nick].area); return a ? `${a.name}에서 나온다.` : '구역을 가리지 않고 나온다.'; }
  if (p.hero) return `${CHAR_BY[p.hero].condTxt()}. ${FINAL_WAVE + 5}웨이브부터는 보스로도 나온다.`;
  if (p.g === 1) return +p.id.slice(1) > FINAL_WAVE ? '75웨이브에 셋이 같이 나온다.' : `${p.id.slice(1)}웨이브에 나온다.`;
  return p.id === 'me' ? '죽어 봐야 안다.' : '';
}
function drawPage(p) {
  const x = 776, y = 114, w = W - 44 - x, h = 510, L = x + 28, R = x + w - 28, l = linesOf(p), tw = w - 56;
  pframe(x, y, w, h); well(L, y + 24, 148, 168);
  ctx.save(); ctx.beginPath(); ctx.rect(L + 4, y + 28, 140, 160); ctx.clip(); if (ready) ledPic(p, L + 74, y + 108, 140, 160, p.g === 1 ? 2 : 4, !l, true); ctx.restore();
  const nx = L + 168; setFont(24, 700); let ny = y + 54; for (const t of wrapLines(l ? p.name : '아직 못 만남', R - nx)) { ptext(t, nx, ny, l ? PAL.bone2 : PAL.bone0, { sh: PAL.ink }); ny += 30; }
  setFont(15, 400);
  if (l && p.n) ptext(p.g ? `이긴 횟수 ${p.n().toLocaleString()}` : `처치 ${p.n().toLocaleString()}`, nx, ny, PAL.bone, { sh: PAL.ink });
  if (l && p.hero) ptext(beaten(p.hero) ? `보스로 만나 이긴 횟수 ${beaten(p.hero)}` : SAVE.chars[p.hero] ? `숙련 ${heroLv(p.hero)}` : '', nx, ny, PAL.bone, { sh: PAL.ink });
  if (!l) { plines(wrapLines(whereIs(p), R - nx), nx, ny, PAL.bone0, 24, { sh: PAL.ink }); return; }
  // the note, in the hand of whoever left it
  let ty = y + 226; setFont(15, 400);
  for (let i = 0; i < l; i++) { const a = wrapLines(p.id === 'me' && !i ? meTxt() : p.txt[i], tw); plines(a, L, ty, i ? PAL.bone2 : PAL.bone, 24, { sh: PAL.ink }); ty += a.length * 24 + 8; }
  setFont(12, 400); if (p.by) ptext(p.by === 'me' ? '지금 사신' : nameOf(p.by), R, ty + 4, PAL.bone0, { align: 'right' });
  // the foot of the page: the knack or the unfinished job
  const by = y + h - 92, foot = (a, b, c, k, on) => {
    box(L, by - 12, tw, 2, PAL.stone3); setFont(15, 700); ptext(a, L, by + 14, on ? PAL.candle : PAL.bone, { sh: PAL.ink }); setFont(12, 400); if (b) ptext(b, R, by + 13, PAL.bone0, { align: 'right' });
    if (k != null) { box(L, by + 24, tw, 6, PAL.ink); box(L, by + 24, px2(tw * clamp01(k)), 6, PAL.candle0); } setFont(15, 400); plines(wrapLines(c, tw), L, by + (k != null ? 54 : 40), on ? PAL.bone2 : PAL.bone0, 22, { sh: PAL.ink });
  };
  if (p.g === 0) { const K = KNACK[p.id], on = l > 1, c = p.n(); foot('요령', on ? '' : `${Math.max(1, K.n - c).toLocaleString()}마리 더`, on ? K.txt : '더 잡아 보면 알 것 같다.', on ? null : c / K.n, on); }
  else if (p.hero) { const D = DUE[p.hero], on = l > 1, b = dueBest(p.hero); foot(on ? '밀린 일 끝' : `밀린 일: ${D.txt}`, on || D.goal < 2 ? '' : `최고 ${b.toLocaleString()}`, D.gain, on || D.goal < 2 ? null : b / D.goal, on); }
  else if (l < 2 && p.need) { setFont(12, 400); ptext(p.need > 1 ? `${p.need - p.n()}번 더 이기면 다음 줄` : '', L, y + h - 24, PAL.bone0); }
}
// pause screen: the unfinished job under the window, while there is one
function drawDueLine(x, y, w) {
  const c = P.char, D = DUE[c]; if (!D || run.test || dueDone(c)) return; const n = Math.min(D.goal, Math.max(run.due | 0, D.n() | 0));
  panel(x, y, w, 62); setFont(12, 700); ptext('밀린 일', x + 24, y + 28, PAL.candle, { sh: PAL.ink }); setFont(12, 400); ptext(D.txt, x + 84, y + 28, PAL.bone, { sh: PAL.ink });
  if (D.goal > 1) { ptext(n.toLocaleString(), x + w - 24, y + 28, PAL.bone2, { align: 'right', sh: PAL.ink }); box(x + 24, y + 40, w - 48, 6, PAL.ink); box(x + 24, y + 40, px2((w - 48) * n / D.goal), 6, PAL.candle0); }
}
