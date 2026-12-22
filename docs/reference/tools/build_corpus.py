# Builds docs/reference/ko-corpus.tsv from official Korean game text in docs/reference/_raw/.
# Only verbatim strings; whitespace normalized (\n -> space), HTML tags removed. No invented text.
import json, csv, re, random, html, sys, os
RAW = sys.argv[1]; OUT = sys.argv[2]
random.seed(20261222)
rows = []
seen = set()
PH = re.compile(r'\{\d\}|%[dsi0-9]|%%|\[\d')
def clean(s, strip_html=False):
    if s is None: return None
    s = str(s)
    if strip_html:
        s = html.unescape(s)
        s = re.sub(r'<br\s*/?>', ' ', s)
        s = re.sub(r'<[^>]+>', '', s)
    s = s.replace('\\n', ' ').replace('\n', ' ').replace('\t', ' ')
    s = re.sub(r'\s+', ' ', s).strip()
    return s
def add(game, cat, s, src, allow_ph=False, minlen=2, maxlen=170, strip_html=False, full=False):
    s = clean(s, strip_html)
    if full and s and not re.search(r'[.?!]$', s): return False
    if not s or not re.search('[가-힣]', s): return False
    if len(s) < minlen or len(s) > maxlen: return False
    if not allow_ph and PH.search(s): return False
    key = (game, s)
    if key in seen: return False
    seen.add(key); rows.append((game, cat, s, src)); return True
def take(game, cat, items, n, src, **kw):
    items = list(items); random.shuffle(items); k = 0
    for s in items:
        if k >= n: break
        if add(game, cat, s, src, **kw): k += 1
    return k
ko = lambda v: (v or {}).get('_value', {}).get('ko') if isinstance(v, dict) else None

# ---------------- Vampire Survivors [1]
VS = 'Vampire Survivors'
L = lambda f: json.load(open(os.path.join(RAW, 'vs', f), encoding='utf-8'))
lang = L('lang.json')
def lk(prefixes): return [ko(v) for k, v in lang.items() if k.startswith(prefixes)]
take(VS, '메뉴', lk(('menu_', 'options_', 'pause_', 'powerup_', 'powerupConfirm_', 'stageSelection', 'character_header', 'charSelection', 'stageConfirm_')), 30, 1)
take(VS, '결과', lk(('postGame_', 'gameOver_')), 16, 1)
take(VS, '시스템', lk(('intro_', 'newItem_', 'treasure_', 'levelup_', 'genericPopup_', 'weaponCollectionPanel_')), 14, 1)
w = L('weaponLang.json'); it = L('itemLang.json'); pu = L('powerUpLang.json'); ch = L('characterLang.json'); ar = L('arcanaLang.json')
take(VS, '아이템명', [ko(v.get('name')) for v in w.values()], 22, 1)
take(VS, '아이템명', [ko(v.get('name')) for v in it.values()], 12, 1)
take(VS, '아이템명', [ko(v.get('name')) for v in ar.values() if 'name' in v], 8, 1)
take(VS, '강화설명', [ko(v.get('description')) for v in pu.values()], 24, 1)
take(VS, '강화설명', [ko(v.get('description')) for v in w.values()], 16, 1)
take(VS, '강화설명', [ko(v.get('description')) for v in it.values()], 10, 1)
take(VS, '강화설명', [ko(v.get('description')) for v in ch.values()], 10, 1)
take(VS, '강화설명', [ko(v.get('description')) for v in ar.values() if 'description' in v], 8, 1)
take(VS, '툴팁', [ko(v.get('tips')) for v in w.values()], 14, 1)
take(VS, '툴팁', [ko(v.get('tips')) for v in it.values() if 'tips' in v], 8, 1)
ach = L('achievementLang.json'); pr = L('progressLang.json')
take(VS, '시스템', [ko(v.get('description')) for v in ach.values() if isinstance(v, dict)], 16, 1)
take(VS, '시스템', [ko(v.get('description')) for v in pr.values() if isinstance(v, dict)], 6, 1)
st = L('stageLang.json'); en = L('enemiesLang.json')
take(VS, '플레이버', [ko(v.get('description')) for v in st.values() if isinstance(v, dict)], 10, 1)
take(VS, '플레이버', [ko(v.get('bDesc')) for v in en.values() if isinstance(v, dict)], 14, 1, maxlen=200)

# ---------------- Brotato [3]
BR = 'Brotato'
rs = list(csv.reader(open(os.path.join(RAW, 'brotato', 'translations-v1.1.14.1.csv'), encoding='utf-8')))
col = rs[0].index('ko'); B = {r[0]: r[col] for r in rs[2:] if len(r) > col}
def bk(pred): return [v for k, v in B.items() if pred(k)]
take(BR, '메뉴', bk(lambda k: k.startswith('MENU_')), 30, 3)
take(BR, '결과', bk(lambda k: k.startswith(('RUN_', 'WAVE_', 'DAMAGE_DEALT', 'STATS_', 'MATERIALS_', 'ENDLESS_SCORE'))), 12, 3, allow_ph=True)
take(BR, '툴팁', bk(lambda k: k.startswith('INFO_')), 18, 3, allow_ph=True)
take(BR, '툴팁', bk(lambda k: k.endswith('_BEHAVIOUR_DESCRIPTION')), 6, 3)
take(BR, '강화설명', bk(lambda k: k.startswith('EFFECT_')), 22, 3)
take(BR, '강화설명', bk(lambda k: k.startswith('EFFECT_')), 8, 3, allow_ph=True)
take(BR, '아이템명', bk(lambda k: k.startswith('ITEM_') and not k.endswith('_DESC')), 18, 3)
take(BR, '아이템명', bk(lambda k: k.startswith('WEAPON_') and not k.startswith('WEAPON_CLASS')), 10, 3)
take(BR, '아이템명', bk(lambda k: k.startswith('UPGRADE_')), 8, 3)
take(BR, '시스템', bk(lambda k: k.startswith(('CHAL_', 'DIFFICULTY', 'CORRUPTED', 'ENDLESS_DESC', 'TIER_'))), 14, 3)
take(BR, '시스템', bk(lambda k: k.startswith('STAT_')), 8, 3)

# ---------------- Diablo II: Resurrected [4]
D2 = 'Diablo II: Resurrected'
d2 = json.load(open(os.path.join(RAW, 'd2r', 'localestrings-kor.json'), encoding='utf-8'))
uniq = ['Harlequin Crest', 'The Stone of Jordan', 'Windforce', "Tal Rasha's Wrappings", "Bul-Kathos' Children", 'Andariel', 'Mephisto', 'Baal', 'Diablo', 'Corpsefire', 'Griswold', 'Rakanishu', 'Bishibosh']
take(D2, '아이템명', [d2.get(k) for k in uniq], 10, 4)
take(D2, '아이템명', [v for k, v in d2.items() if k.startswith('of ') or k in ('Cruel', 'Jagged', 'Vicious', 'Godly')], 8, 4)
take(D2, '강화설명', [v for k, v in d2.items() if k.startswith('ModStr')], 16, 4)
take(D2, '강화설명', [v for k, v in d2.items() if k.startswith('strMod')], 4, 4, allow_ph=True)
take(D2, '메뉴', [v for k, v in d2.items() if k.lower().startswith(('strchr', 'strbs', 'strgold', 'strclose', 'strpanel'))], 12, 4)
take(D2, '시스템', [v for k, v in d2.items() if k.lower().startswith(('strhelp', 'strcannot', 'strbank', 'strdrop'))], 8, 4, allow_ph=True, full=True)

# ---------------- Diablo IV via Inven DB [5][6]
D4 = '디아블로 IV'
def inven(fn):
    t = open(os.path.join(RAW, 'd4', fn), encoding='utf-8', errors='replace').read()
    m = re.findall(r'(\{&quot;.{2000,}?\})["\']', t)
    return json.loads(html.unescape(max(m, key=len)))['_listData_']
items = inven('inven_item.html'); asp = inven('inven_aspect.html')
take(D4, '아이템명', [x['name'] for x in items], 22, 6, strip_html=True)
take(D4, '아이템명', [x['name'] for x in asp], 8, 5, strip_html=True)
take(D4, '플레이버', [x.get('desc') for x in items], 24, 6, maxlen=200, strip_html=True)
take(D4, '강화설명', [e for x in asp for e in x.get('effect_list', [])], 16, 5, allow_ph=True, maxlen=200, strip_html=True)
take(D4, '강화설명', [x.get('unique_option') for x in items], 6, 6, allow_ph=True, maxlen=200, strip_html=True)
take(D4, '시스템', [x.get('gain_info') for x in asp], 4, 5, strip_html=True)

# ---------------- Hades: Korean store screenshot (dialogue) [7]
add('Hades', '플레이버', '안녕하세요, 아버지. 꽤 즐거운 경험이었습니다. 물어봐 주시니 감사하네요. 그럼 저는 이만 제 갈 길을 가 볼게요.', 7)
add('Hades', '아이템명', '지하세계의 왕자', 7)

# ---------------- Steam Korean store short descriptions [8..]
STORE = {'1794680': ('Vampire Survivors', 8), '1942280': ('Brotato', 9), '2218750': ('Halls of Torment', 10), '2066020': ('Soulstone Survivors', 12),
         '1966900': ('20 Minutes Till Dawn', 13), '2321470': ('Deep Rock Galactic: Survivor', 15), '1145360': ('Hades', 7), '1145350': ('Hades II', 16),
         '588650': ('Dead Cells', 17), '1123770': ('Curse of the Dead Gods', 18), '2344520': ('디아블로 IV', 19), '774361': ('Blasphemous', 20),
         '2114740': ('Blasphemous 2', 21), '262060': ('Darkest Dungeon', 22), '692850': ('Bloodstained: Ritual of the Night', 23), '283640': ('Salt and Sanctuary', 24)}
for app, (g, src) in STORE.items():
    d = json.load(open(os.path.join(RAW, 'steam', f'app_{app}.json'), encoding='utf-8'))[app]['data']
    add(g, '스토어소개', html.unescape(d.get('short_description') or ''), src, maxlen=400)

with open(OUT, 'w', encoding='utf-8', newline='') as f:
    f.write('게임\t분류\t문구\t출처번호\n')
    for r in rows: f.write('\t'.join(str(x) for x in r) + '\n')
import collections
print(len(rows)); print(collections.Counter(r[1] for r in rows)); print(collections.Counter(r[0] for r in rows))
