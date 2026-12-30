"use strict";
// ================================================================ what bosses say, and what is written down as the cause of death
// (docs/design/team-3-meta.md 4.4, 4.5, 7.5, 7.6). Nothing stops for any of it: a boss speaks for three seconds over his head, the
// cause is one line above the word on the result screen
// ---- the knights: met for the first time, after a win, after five, falling. Those hired before him speak for themselves (05c_elders.js)
const KN_SAY = {
  b5: ['출입증 보여 주시오.', '또 자넨가. 출입증은 만들었나.', '출입증이 없으면 방문 대장이라도 쓰고 가게.', '교대는 누가 오나.'],
  b10: ['오스발트를 봤나.', '오스발트가 자네 얘기를 하더군.', '오늘은 네 번 찌르겠네.', '서명은 못 하겠다.'],
  b15: ['아까 그건 무효다.', '서명은 지난번에 했을 텐데.', '오늘 일은 보고서에 안 쓰겠다.', '이것도 무효다.'],
  b20: ['자네 명부에 내 이름이 있나.', '찾아봤나. 없을 걸세.', '지우개는 못 주네.', '펜으로 썼군.'],
  b25: ['오늘부로 복직했네.', '결재가 아직 안 났다는군.', '이 금테는 내 돈으로 했네.', '퇴근해도 되나.'],
  b30: ['세 번째는 다르다.', '이번이 네 번째인가.', '옆구리는 저번에 다친 데니 피해 주게.', '조의금은 돌려주게.'],
  b35: ['총장실은 못 비워 주네.', '총장 명함을 이백 장이나 더 찍어 놨는데.', '전 총장이라고 부르게.', '이번엔 내 이름을 적게.'],
};
// said once, the first time these two meet
const KN_KNOWS = { knight_b5: '자네 파견 나간 지가 언젠데.', knight_b10: '복귀하게. 기한이 지났네.', witch_b20: '지붕 값을 아직 못 받았네.', headsman_b15: '구경꾼도 줄은 서야지.' };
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
  ghoul: ['한 마리면 괜찮을 줄 알았다.', '손톱에 당했다.'], bat: ['박쥐한테 졌다.', '모기인 줄 알았다.'],
  skull: ['천천히 오는 불덩이에 맞았다.', '피한 자리에 하나 더 있었다.'], ghoulC: ['돌진에 치였다.', '길을 안 비켜 줬다.'],
  batX: ['동그라미 안에 서 있었다.', '자폭에 휘말렸다.'], brute: ['제일 느린 놈한테 잡혔다.', '내려찍기에 맞았다.'],
  elite: ['옆에 있는 졸개부터 잡고 있었다.', '빨간 테를 못 봤다.'], rage: ['25초 안에 못 끝냈다.', '야근시키면 이렇게 된다.'],
  b5: ['출입증이 없었다.'], b10: ['세 번 다 맞았다.'], b15: ['이쪽은 무효로 안 해 준다.'], b20: ['명부에서 지워졌다.'],
  audit: ['감사에 걸렸다.'], elder: ['선배한테 졌다.'], heir: ['후임이 일을 너무 잘한다.'], me: ['지난번의 나한테 졌다.'],
  works: ['가시를 밟았다.', '안전모를 안 썼다.'],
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
  if (how !== 'dead') { run.cause = how === 'home' ? { txt: '정시에 퇴근했다.' } : { txt: run.win ? `웨이브 ${wave}까지 야근` : '조퇴했다.' }; return; }
  const [id, name] = causeOf(P.by), T = SAVE.totals, b = SAVE.best, first = !T.runs, odd = [];
  if (!run.test) { T['d_' + id] = (T['d_' + id] | 0) + 1; const l = SAVE.last || []; SAVE.last = l[0] === id ? [id, l[1] + 1] : [id, 1]; }
  if (wave <= 3) odd.push('수습 기간에 그만뒀다.');
  if (wave === FINAL_WAVE - 1) odd.push('하나 남기고 죽었다.');
  if (boss && !boss.dead && boss.hp < boss.maxHp * 0.05) odd.push('한 대만 더 때렸으면 됐다.');
  if ((SAVE.last || [])[1] >= 3) odd.push(`또 ${name}한테 졌다.`);
  if (run.revived > 1) odd.push('부활은 두 번까지다.');
  if (!run.free && b.wave > 0 && wave > b.wave) odd.push('여기까지 온 사람이 없었다.');
  if (boneAhead()) odd.push('지난번 무덤까지도 못 갔다.');
  if (run.win) odd.push('제때 퇴근을 못 했다.');
  run.cause = { name, txt: first ? '첫날은 다들 이렇다.' : odd.length && Math.random() < 0.5 ? pick(odd) : pick(DIED[id] || DIED.elder) };
}
// above the word on the result screen (11_render.js drawOver)
function drawCause(x, y, w) {   // the cause in bold, what is written under it wrapped to w
  const c = run.cause; if (!c) return; let ly = y;
  if (c.name) { setFont(15, 700); ptext(`${run.win ? `웨이브 ${wave}까지 야근. ` : ''}사인: ${c.name}`, x, ly, PAL.bone2, { sh: PAL.ink }); ly += 24; }
  setFont(15, 400); plines(wrapLines(c.txt, w), x, ly, PAL.bone, 22, { sh: PAL.ink });
}
