"use strict";
// ================================================================ what bosses say, and what is written down as the cause of death
// (docs/design/team-3-meta.md 4.4, 4.5, 7.5, 7.6). Nothing stops for any of it: a boss speaks for three seconds over his head, the
// cause is one line above the word on the result screen
// ---- the knights: met for the first time, after a win, after five, falling. Those hired before him speak for themselves (05c_elders.js)
const KN_SAY = {
  b5: ['출입증 보여 주시오.', '또 자넨가. 출입증은 만들었나.', '그냥 지나가면 안 되겠나. 나도 피곤하네.', '교대는 누가 오나.'],
  b10: ['오스발트를 봤나.', '오스발트가 자네 얘기를 하더군.', '오늘은 네 번 찌르겠다.', '서명은 못 하겠다.'],
  b15: ['아까 그건 무효다.', '오늘은 연차가 아니다.', '세는 것은 그만뒀다.', '이것도 무효다.'],
  b20: ['자네 명부에 내 이름이 있나.', '찾아봤나. 없을 걸세.', '지우개는 못 준다.', '펜으로 썼군.'],
  b25: ['복직했다. 아마도.', '결재가 아직 안 났다는군.', '이 금테는 내 돈으로 했네.', '퇴근해도 되나.'],
  b30: ['세 번째는 다르다.', '이번이 네 번째인가.', '몇 번째인지 자네가 적어 두게.', '조의금은 돌려주게.'],
  b35: ['총장실은 못 비워 주네.', '명함 필요한가. 많이 남았네.', '전 총장이라고 부르게.', '이번엔 내 이름을 적게.'],
};
// said once, the first time these two meet
const KN_KNOWS = { knight_b5: '자네 파견 나간 지가 언젠데.', knight_b10: '복귀하게. 기한이 지났네.', witch_b20: '지붕 값을 아직 못 받았네.', headsman_b15: '이번에도 줄 안 섰다.' };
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
  ghoul: ['한 마리면 괜찮다고 했다.', '머리만 보다가 손톱에 당했다.'], bat: ['박쥐한테 졌다고 어디 가서 말하지 않기로 했다.', '모기인 줄 알았다고 한다.'],
  skull: ['불덩이는 천천히 온다. 천천히 맞았다.', '피한 자리에 하나 더 있었다.'], ghoulC: ['바닥에 길이 보였을 텐데 거기 서 있었다.', '길을 비켜 주는 것도 실력이다.'],
  batX: ['동그라미 안에 서 있었다.', '색이 예뻐서 가까이 갔다고 한다.'], brute: ['제일 느린 놈한테 잡혔다.', '손을 든 건 인사가 아니었다.'],
  elite: ['같은 일을 해도 월급이 다른 놈이다.', '빨간 테 구경하다가 갔다.'], rage: ['25초를 넘기니 다들 화가 났다.', '야근시키면 이렇게 된다.'],
  b5: ['출입증이 없었다.'], b10: ['세 번 다 맞았다.'], b15: ['이쪽은 무효로 안 해 준다.'], b20: ['명부에서 지워졌다.'],
  audit: ['셋이 번갈아 물어보는데 대답을 못 했다.'], elder: ['선배한테 졌다. 인수인계가 덜 끝났다.'], heir: ['후임이 일을 너무 잘한다.'], me: ['지난번의 나한테 졌다. 그때는 어떻게 죽었는지 모르겠다.'],
  works: ['공사 중이라고 써 있었다.', '안전모를 안 썼다.'],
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
  if (how !== 'dead') { run.cause = how === 'home' ? { txt: '정시에 퇴근했다.' } : { txt: run.win ? `${wave}웨이브까지 야근했다.` : '조퇴했다.' }; return; }
  const [id, name] = causeOf(P.by), T = SAVE.totals, b = SAVE.best, first = !T.runs, odd = [];
  if (!run.test) { T['d_' + id] = (T['d_' + id] | 0) + 1; const l = SAVE.last || []; SAVE.last = l[0] === id ? [id, l[1] + 1] : [id, 1]; }
  if (wave <= 3) odd.push('수습 기간에 그만뒀다.');
  if (wave === FINAL_WAVE - 1) odd.push('하나 남기고 죽었다.');
  if (boss && !boss.dead && boss.hp < boss.maxHp * 0.05) odd.push('한 대만 더 때렸으면 됐다. 다들 그렇게 말한다.');
  if ((SAVE.last || [])[1] >= 3) odd.push(`또 ${name}. 이 정도면 아는 사이다.`);
  if (run.revived > 1) odd.push('부활은 두 번까지다. 규정집 3쪽에 있다.');
  if (!run.free && b.wave > 0 && wave > b.wave) odd.push('여기까지 온 사람이 없어서 의자도 없다.');
  if (boneAhead()) odd.push('지난번 무덤까지도 못 갔다.');
  if (run.win) odd.push('남들 퇴근할 때 남은 것이 사인이다.');
  run.cause = { name, txt: first ? '첫날은 다들 이렇다.' : odd.length && Math.random() < 0.5 ? pick(odd) : pick(DIED[id] || DIED.elder) };
}
// above the word on the result screen (11_render.js drawOver)
function drawCause(y) {
  const c = run.cause; if (!c) return; setFont(15, 700); const a = c.name ? `${run.win ? `${wave}웨이브까지 야근. ` : ''}사인: ${c.name}` : '', aw = a ? ctx.measureText(a).width + 14 : 0;
  setFont(15, 400); const x = W / 2 - (aw + ctx.measureText(c.txt).width) / 2;
  if (a) { setFont(15, 700); ptext(a, x, y, PAL.bone2, { sh: PAL.ink }); setFont(15, 400); } ptext(c.txt, x + aw, y, PAL.bone0, { sh: PAL.ink });
}
