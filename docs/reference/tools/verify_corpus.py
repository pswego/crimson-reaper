# every corpus line must appear verbatim (whitespace-normalized) in the raw sources
import sys, os, re, html, glob, json
RAW, TSV = sys.argv[1], sys.argv[2]
def norm(s): return re.sub(r'\s+', ' ', re.sub(r'\\+n', ' ', s)).strip()
blob = []
for p in glob.glob(os.path.join(RAW, '**', '*'), recursive=True):
    if os.path.isdir(p) or p.endswith(('.jpg', '.png')): continue
    t = open(p, encoding='utf-8', errors='replace').read()
    if p.endswith('.json'):
        try: t = json.dumps(json.load(open(p, encoding='utf-8')), ensure_ascii=False)
        except Exception: pass
        t = html.unescape(t.replace('\\"', '"'))
        if os.sep + 'maple' + os.sep in p:   # MapleStory: drop \r, colour codes (#c...#), variables (#damR) -> {0}
            t = re.sub(r'\\+r', '', t)
            t = re.sub(r'#c(?=[^A-Za-z0-9_])', '', t)
            t = re.sub(r'#[A-Za-z_][A-Za-z0-9_]*', '{0}', t).replace('#', '')
        if os.sep + 'er' + os.sep in p or os.sep + 'limbus' + os.sep in p:   # Eternal Return, Limbus Company: drop <color=..>/<style=..> markup
            t = re.sub(r'<[^>]+>', '', t)
    if p.endswith('.html'):
        t = html.unescape(t); t = t.replace('\\"', '"'); t = re.sub(r'<br\s*/?>', ' ', t); t = re.sub(r'<[^>]+>', '', t)
    blob.append(norm(t))
blob = '\n'.join(blob)
miss = 0; n = 0
for line in open(TSV, encoding='utf-8').read().splitlines()[1:]:
    g, c, s, src = line.split('\t'); n += 1
    if src == '7' and c != '스토어소개': continue   # transcribed from the store screenshot (checked by eye)
    if norm(s) not in blob: miss += 1; print('MISSING', g, c, s[:80])
print(f'{n} lines, {miss} not found verbatim')
