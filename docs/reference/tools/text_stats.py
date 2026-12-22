# compares simple surface stats of real-game Korean UI text (ko-corpus.tsv) with the Korean literals in game/src
import re, sys, glob, collections
TSV, SRC = sys.argv[1], sys.argv[2]
real = [l.split('\t') for l in open(TSV, encoding='utf-8').read().splitlines()[1:]]
real = [(g, c, s) for g, c, s, _ in real if c != '스토어소개']
ours = []; allhits = 0; dots = 0; arrows = 0
for p in sorted(glob.glob(SRC + '/*.js')):
    t = open(p, encoding='utf-8').read()
    for m in re.finditer(r"'([^'\n]*[가-힣][^'\n]*)'|`([^`\n]*[가-힣][^`\n]*)`", t):
        s = m.group(1) or m.group(2)
        allhits += 1; dots += '·' in s; arrows += '→' in s
        s = re.sub(r'\$\{[^}]*\}', '#', s)
        if len(s) >= 2: ours.append(s)
ours = sorted(set(ours))
def stats(L):
    n = len(L)
    f = lambda pred: round(100 * sum(1 for s in L if pred(s)) / n, 1)
    return dict(n=n,
        dot=f(lambda s: '·' in s),
        arrow=f(lambda s: '→' in s),
        hamnida=f(lambda s: re.search(r'(니다|세요|까요|시오)[.!?]?$', s.strip()) is not None),
        nounend=f(lambda s: re.search(r'(함|짐|됨|음|증가|감소|회복|발사|생성|피해|가능|없음|있음)$', s.strip()) is not None),
        excl=f(lambda s: s.strip().endswith('!')),
        avglen=round(sum(len(s) for s in L) / n, 1))
print('real-all', stats([s for _, _, s in real]))
for c in ['강화설명', '툴팁', '메뉴', '시스템', '결과']:
    print('real', c, stats([s for _, cc, s in real if cc == c]))
print('ours-all', stats(ours))
long = [s for s in ours if len(s) >= 12]
print('ours-12+', stats(long))
rl = [s for _, c, s in real if len(s) >= 12]
print('real-12+', stats(rl))
print('ours literal occurrences (with duplicates):', allhits, 'with ·:', dots, 'with →:', arrows)
