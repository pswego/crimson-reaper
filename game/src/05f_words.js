"use strict";
// ================================================================ what bosses say, and what is written down as the cause of death
// (docs/design/team-3-meta.md 4.4, 4.5, 7.5, 7.6). Nothing stops for any of it: a boss speaks for three seconds over his head, the
// cause is one line above the word on the result screen
// ---- the knights: met for the first time, after a win, after five, falling. Those hired before him speak for themselves (05c_elders.js)
const KN_SAY = {
  b5: ['출입증 보여 주시오.', '또 자넨가. 출입증은 만들었나.', '출입증이 없으면 방문 대장이라도 쓰고 가게.', '교대는 누가 오나.'],
  b10: ['오스발트를 봤나.', '오스발트가 자네 얘기를 하더군.', '오늘은 네 번 찌르겠네.', '서명은 못 하겠다.'],
  b15: ['아까 그건 무효다.', '또 왔군.', '오늘 일은 보고서에 안 쓰겠다.', '이것도 무효다.'],
  b20: ['자네 명부에 내 이름이 있나.', '찾아봤나. 없을 걸세.', '지우개는 못 주네.', '펜으로 썼군.'],
  b25: ['오늘부로 복직했네.', '결재가 아직 안 났다는군.', '이 금테는 내 돈으로 했네.', '퇴근해도 되나.'],
  b30: ['세 번 졌으면 됐지.', '이번이 네 번째인가.', '옆구리는 치지 말게.', '조의금은 돌려주게.'],
  b35: ['총장실은 못 내주네.', '아직 짐을 못 쌌네.', '전 총장이라고 부르게.', '이번엔 내 이름을 적게.'],
};
// said once, the first time these two meet
const KN_KNOWS = { knight_b5: '자네 파견 나간 지가 언젠데.', knight_b10: '복귀하게. 기한이 지났네.', witch_b20: '그 별, 자네 짓이지.', headsman_b15: '구경꾼도 줄은 서야지.' };
const KN_ID = new Map([...BOSS_TIERS.map((t, i) => [t.name, 'b' + (i + 1) * 5]), ...END_BOSSES.map((t, i) => [t.name, 'b' + (25 + i * 5)])]);
const wonOver = id => SAVE.totals[id] | 0;
function sayIn(bt) {
  const id = KN_ID.get(bt.name); if (!id) return bt.say && (bt.hero && beaten(bt.hero) && bt.say[2] || bt.say[0]);
  const own = P.char + '_' + id, n = wonOver(id);
  if (KN_KNOWS[own] && !(SAVE.best.said || {})[own] && !SIM) { SAVE.best.said = { ...SAVE.best.said, [own]: 1 }; persist(); return KN_KNOWS[own]; }
  return n < 1 ? KN_SAY[id][0] : n < 5 ? KN_SAY[id][1] : Math.random() < 1 / 3 ? KN_SAY[id][2] : null;
}
const sayOut = bt => { const id = KN_ID.get(bt.name); return id ? KN_SAY[id][3] : bt.last || bt.say && bt.say[1]; };
const auditSay = i => KN_SAY['b' + (25 + i * 5)][Math.min(2, wonOver('audit'))];
// ---- the cause of death. Names of enemies as the ledger writes them (10l_ledger.js)
const MOB_NAME = { ghoul: '구울', bat: '박쥐', skull: '해골', ghoulC: '돌진 구울', batX: '자폭 박쥐', brute: '거한', elite: '엘리트', gold: '황금 구울' };
const DIED = {
  ghoul: ['구울에게 물려서 사망', '구울 떼에 둘러싸여 사망'], bat: ['뒤에서 날아온 박쥐에게 물려서 사망', '박쥐한테 피를 너무 많이 빨려서 사망'],
  skull: ['해골이 뱉은 불덩이에 맞아 사망'], ghoulC: ['돌진 구울에게 치여서 사망'],
  batX: ['자폭 박쥐 옆에 서 있다가 사망'], brute: ['거한의 내려찍기를 못 피해서 사망', '거한에게 깔려서 사망'],
  elite: ['엘리트를 졸개인 줄 알고 덤볐다가 사망'], rage: ['광란한 적에게 쫓기다가 사망'],
  b5: ['출입증 없이 정문을 지나가려다 사망'], b10: ['성기사단장의 네 번째 찌르기에 맞아 사망'], b15: ['두 번째로 만난 성기사단장에게 사망'], b20: ['총장이 명부에서 이름을 지워서 사망'],
  audit: ['합동 감사를 받다가 사망'], elder: ['전임자에게 인수인계를 받다가 사망'], heir: ['후임에게 자리를 뺏기고 사망'], me: ['지난 판의 나에게 맞아서 사망'],
  works: ['공사 중인 바닥의 가시를 밟고 사망'],
};
// who did it: [what it counts under, its name]
function causeOf(e) {
  if (!e) return ['rage', '과로'];
  if (e.works) return ['works', '바닥 공사'];
  const bt = e.bt; if (e.me) return ['me', BONE_ID.name];
  if (bt) return [bt.team === 'audit' ? 'audit' : bt.rim ? 'heir' : bt.hero ? 'elder' : KN_ID.get(bt.name) || 'b5', bossName(e)];
  if (e.nick) return ['elite', e.nick.name];
  if (rageT() > 0) return ['rage', '광란'];
  return e.elite ? ['elite', `${MOB_NAME[e.type]} 엘리트`] : [e.type, MOB_NAME[e.type]];
}
// once, before the tally is built: P.by is whoever landed the last blow (05_enemies.js hurtPlayer). how: 'dead', 'quit', 'home'
function writeCause(how) {
  if (how !== 'dead') { run.cause = how === 'home' ? { txt: '정시 퇴근' } : { txt: run.win ? `웨이브 ${wave}까지 야근` : '중간에 조퇴' }; return; }
  const [id, name] = causeOf(P.by), T = SAVE.totals, b = SAVE.best, first = !T.runs, odd = [];
  if (!run.test) { T['d_' + id] = (T['d_' + id] | 0) + 1; const l = SAVE.last || []; SAVE.last = l[0] === id ? [id, l[1] + 1] : [id, 1]; }
  if (wave <= 3) odd.push('웨이브 3도 못 넘기고 사망');
  if (wave === FINAL_WAVE - 1) odd.push('마지막 보스를 한 웨이브 앞두고 사망');
  if (boss && !boss.dead && boss.hp < boss.maxHp * 0.05) odd.push(`${bossName(boss)}의 체력을 ${Math.max(1, Math.ceil(boss.hp / boss.maxHp * 100))}% 남기고 사망`);
  if ((SAVE.last || [])[1] >= 3) odd.push(`${name}에게 ${SAVE.last[1]}판 연속으로 사망`);
  if (run.revived > 1) odd.push('부활을 두 번 다 쓰고 사망');
  if (!run.free && b.wave > 0 && wave > b.wave) odd.push(`최고 기록 웨이브 ${b.wave}을 넘기고 사망`);
  if (boneAhead()) odd.push('지난번 무덤까지도 못 가고 사망');
  if (run.win) odd.push('이기고도 퇴근하지 않다가 사망');
  run.cause = { name, txt: first ? '첫 출근 날 사망' : odd.length && Math.random() < 0.5 ? pick(odd) : pick(DIED[id] || DIED.elder) };
}
// above the word on the result screen (11_render.js drawOver)
function drawCause(x, y, w) {   // the cause in bold, what is written under it wrapped to w
  const c = run.cause; if (!c) return; let ly = y;
  if (c.name) { setFont(15, 700); ptext(`${run.win ? `웨이브 ${wave}까지 야근. ` : ''}사인: ${c.name}`, x, ly, PAL.bone2, { sh: PAL.ink }); ly += 24; }
  setFont(15, 400); plines(wrapLines(c.txt, w), x, ly, PAL.bone, 22, { sh: PAL.ink });
}
