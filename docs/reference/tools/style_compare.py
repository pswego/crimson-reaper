# Surface style numbers: translated game text vs text written in Korean first (ko-origin.tsv), plus our game.
#   python3 -I style_compare.py ko-corpus.tsv ko-origin.tsv [game/src]
# Every measure is a plain regex count, so it is rough. Same rules for every group.
import re, sys, glob, collections
TSV, ORIG = sys.argv[1], sys.argv[2]
SRC = sys.argv[3] if len(sys.argv) > 3 else None
orig = dict(l.split('\t') for l in open(ORIG, encoding='utf-8').read().splitlines()[1:])
rows = [l.split('\t') for l in open(TSV, encoding='utf-8').read().splitlines()[1:]]
GROUP = {'강화설명': '설명', '툴팁': '설명', '시스템': '시스템', '결과': '시스템', '메뉴': '메뉴', '아이템명': '이름', '플레이버': '플레이버'}
H = '[가-힣]'
def end(s):
    s = s.strip()
    if re.search(r'(니다|니까|십시오|시오)[.!?]?$', s): return 'hamnida'      # 합쇼체
    if re.search(r'요[.!?]?$', s): return 'haeyo'                              # 해요체 (~세요 포함)
    if re.search(r'다[.!?]?$|다\.\.\.$', s): return 'haera'                    # 해라체 (~한다. ~이다.)
    if re.search(H + r'$|[0-9%)\]]$', s): return 'noun'                         # 명사·구로 끝남 (마침표 없음)
    return 'other'
LOAN = re.compile('[스트즈츠브프플블클퀘쿼티섀셔쉐웨샷팩킥텍렉믹딕픽]')   # 외래어 음차에 주로 나오는 음절(근사)
PART = re.compile(r'(를|을|에게|에서|으로|에|의|와|은|는)$')                  # 어절 끝 조사(근사: '받을' 같은 어미도 걸린다)
def stats(L):
    n = len(L)
    if not n: return None
    e = collections.Counter(end(s) for s in L)
    words = [w for s in L for w in re.findall(H + '+', s)]
    pct = lambda k: round(100 * k / n, 1)
    return dict(
        n=n,
        avglen=round(sum(len(s) for s in L) / n, 1),
        hamnida=pct(e['hamnida']), haeyo=pct(e['haeyo']), haera=pct(e['haera']), noun=pct(e['noun']),
        period=pct(sum(s.strip().endswith('.') for s in L)),
        excl=pct(sum(s.strip().endswith('!') for s in L)),
        paren=pct(sum('(' in s for s in L)),
        bracket=pct(sum('[' in s for s in L)),
        dot=pct(sum('·' in s for s in L)), arrow=pct(sum('→' in s for s in L)),
        mit=pct(sum(re.search(r'(^|\s)및\s', s) is not None for s in L)),
        uiui=pct(sum(len(re.findall(H + r'의\s', s)) >= 2 for s in L)),
        latin=pct(sum(re.search(r'[A-Za-z]{2,}', s) is not None for s in L)),
        part=round(10 * sum(bool(PART.search(w)) for w in words) / max(1, len(words)), 2),
        loan=round(100 * sum(bool(LOAN.search(w)) for w in words) / max(1, len(words)), 1),
    )
groups = collections.defaultdict(list)
for g, c, s, _ in rows:
    if c not in GROUP: continue
    o = orig.get(g, '?')
    groups[(o, GROUP[c])].append(s); groups[(o, '전체')].append(s)
    if o == 'ko': groups[('ko:' + g, '설명+시스템' if GROUP[c] in ('설명', '시스템') else '기타')].append(s)
if SRC:
    ours = set()
    for p in sorted(glob.glob(SRC + '/*.js')):
        for m in re.finditer(r"'([^'\n]*[가-힣][^'\n]*)'|`([^`\n]*[가-힣][^`\n]*)`", open(p, encoding='utf-8').read()):
            s = re.sub(r'\$\{[^}]*\}', '#', m.group(1) or m.group(2))
            if len(s) >= 2: ours.add(s)
    groups[('우리 게임', '전체')] = sorted(ours)
    groups[('우리 게임', '12자 이상')] = [s for s in ours if len(s) >= 12]
COLS = [('n', '줄'), ('avglen', '평균 길이'), ('hamnida', '합쇼체%'), ('haeyo', '해요체%'), ('haera', '해라체%'), ('noun', '명사·구 끝%'),
        ('period', '마침표%'), ('excl', '느낌표%'), ('paren', '괄호%'), ('bracket', '대괄호%'), ('dot', '·%'), ('arrow', '→%'), ('mit', '"및"%'),
        ('uiui', '"~의 ~의"%'), ('latin', '영문%'), ('part', '조사/10어절'), ('loan', '음차 의심 어절%')]
print('| 묶음 | 분류 | ' + ' | '.join(h for _, h in COLS) + ' |')
print('|' + '---|' * (len(COLS) + 2))
order = lambda k: (0 if k[0] == '번역' else 1 if k[0] == 'ko' else 2 if k[0].startswith('ko:') else 3, k[0], ['전체', '설명', '시스템', '메뉴', '이름', '플레이버', '설명+시스템', '기타', '12자 이상'].index(k[1]))
for k in sorted(groups, key=order):
    st = stats(groups[k])
    if st: print(f'| {k[0]} | {k[1]} | ' + ' | '.join(str(st[c]) for c, _ in COLS) + ' |')
