# Builds docs/reference/ko-corpus.tsv from official Korean game text in docs/reference/_raw/.
# Only verbatim strings; whitespace normalized (\n -> space), HTML tags removed. No invented text.
import json, csv, re, random, html, sys, os, glob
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


# ======================================================================
# KOREAN-ORIGIN games (written in Korean first) [54..64], added 2026-12-22.
# Same rules: verbatim display text only. Allowed normalization (also done by verify_corpus.py):
#   - a tooltip shown on several lines is split into one row per line (\n, <br>)
#   - colour markup is dropped (MapleStory #c...#, Eternal Return <color=..>, Inven <span>)
#   - a MapleStory variable such as #damR (a number in game) becomes {0}
#   - lines with Eternal Return's '?' number gaps (e.g. '?초') are skipped, not filled
def maple_clean(s):
    s = (s or '').replace('\\r', '').replace('\r', '')
    s = re.sub(r'#c(?=[^A-Za-z0-9_])', '', s)
    s = re.sub(r'#[A-Za-z_][A-Za-z0-9_]*', '{0}', s)
    return s.replace('#', '')
def maple_lines(s): return [x.strip() for x in re.split(r'\\n|\n', maple_clean(s)) if x.strip()]
def er_lines(s): return [re.sub(r'<[^>]+>', '', x).strip() for x in (s or '').split('\n') if x.strip()]
MS, LA, ER = '메이플스토리', '로스트아크', '이터널 리턴'
MP = lambda *a: os.path.join(RAW, *a)
# ---- MapleStory (KMS 389 via maplestory.io) [54]
sk = []
for j in ('112', '412'):
    sk += json.load(open(MP('maple', f'skillbook_{j}.json'), encoding='utf-8'))['skills']
desc_l = [l for s in sk for l in maple_lines(s['description'].get('desc'))]
take(MS, '강화설명', [l for l in desc_l if not l.startswith('필요 스킬')], 30, 54)
take(MS, '툴팁', [l for l in desc_l if l.startswith('필요 스킬')], 4, 54)
take(MS, '툴팁', [l for s in sk for l in maple_lines(s['description'].get('shortDesc'))], 14, 54, allow_ph=True)
use = json.load(open(MP('maple', 'items_use.json'), encoding='utf-8'))
etc = json.load(open(MP('maple', 'items_etc.json'), encoding='utf-8'))
sub = lambda x: x['typeInfo']['subCategory']
take(MS, '아이템명', [x.get('name') for x in use if sub(x) in ('Potion', 'Consumable', 'Food and Drink')], 15, 54)
take(MS, '툴팁', [l for x in use if sub(x) in ('Armor', 'One-Handed Weapon', 'Two-Handed Weapon', 'Accessory') for l in maple_lines(x.get('desc'))], 10, 54)
take(MS, '툴팁', [l for x in use if sub(x) in ('Potion', 'Consumable') for l in maple_lines(x.get('desc')) if not l.endswith('이다.')], 8, 54)
take(MS, '플레이버', [l for x in use if sub(x) in ('Potion', 'Food and Drink') for l in maple_lines(x.get('desc')) if l.endswith(('이다.', '다.')) and not re.search(r'\d', l)], 6, 54)
take(MS, '플레이버', [l for x in etc if sub(x) == 'Monster Drop' for l in maple_lines(x.get('desc'))], 10, 54)
take(MS, '시스템', [x['name'] for x in json.load(open(MP('maple', 'quests.json'), encoding='utf-8'))], 15, 54)
# ---- Lost Ark (Inven DB: skill list per class, item list) [55][56]
la_sk = []
for fn in sorted(glob.glob(MP('lostark', 'inven_skill*.html'))):
    t = open(fn, encoding='utf-8').read()
    la_sk += re.findall(r'<span class="clrskillbook\d+">[^<]*</span>\s*<p>([^<]*)</p>.*?<td class="txt_left">(.*?)</td>', t, flags=re.S)
la_lines = [html.unescape(re.sub(r'<[^>]+>', '', x)).strip() for _, d in la_sk for x in re.split(r'<br\s*/?>', d)]
take(LA, '강화설명', la_lines, 45, 55)
take(LA, '아이템명', [n.strip() for n, _ in la_sk], 15, 55)
t = open(MP('lostark', 'inven_item.html'), encoding='utf-8').read()
seg = t[t.find('>아이템명<'):]; seg = seg[:seg.find('</table>')]
la_item = [re.sub(r'\s+', ' ', html.unescape(x)).strip() for x in re.sub(r'<[^>]+>', '\n', seg).split('\n')]
take(LA, '메뉴', [x for x in la_item if x in ('기본 효과', '추가 효과')], 2, 56)
take(LA, '툴팁', [x for x in la_item if re.search(r'\+|티어', x)], 6, 56)
# ---- Eternal Return (game data mirrored by dak.gg, hl=ko) [57]
EJ = lambda f, k: json.load(open(MP('er', f), encoding='utf-8'))[k]
er_items = EJ('items.json', 'items'); er_sk = EJ('skills.json', 'skills'); er_tr = EJ('trait-skills.json', 'traitSkills')
er_tc = EJ('tactical-skills.json', 'tacticalSkills'); er_tg = EJ('trait-skills.json', 'traitSkillGroups')
noq = lambda L: [x for x in L if '?' not in x]
take(ER, '강화설명', noq([l for x in er_tr for l in er_lines(x.get('tooltip'))]), 26, 57)
take(ER, '강화설명', noq([l for x in er_tc for l in er_lines(x.get('tooltip'))]), 6, 57)
take(ER, '강화설명', noq([l for x in er_sk for l in er_lines(x.get('tooltip')) if not l.startswith('소모값')]), 8, 57)
take(ER, '툴팁', [l for x in er_sk for l in er_lines(x.get('tooltip')) if l.startswith('소모값')], 4, 57)
take(ER, '툴팁', [x.get('tooltip') for x in er_tg], 4, 57)
itl = [(i, l) for x in er_items for i, l in enumerate(er_lines(x.get('tooltip')))]
take(ER, '툴팁', [l for i, l in itl if i == 0 and '/' in l], 4, 57)
take(ER, '툴팁', noq([l for i, l in itl if i > 0 and re.search(r':', l) and not l.startswith(('발견 장소', '클릭하여'))]), 8, 57)
take(ER, '툴팁', noq([l for i, l in itl if i > 0 and re.search(r'[+-]\d', l) and len(l) < 30]), 6, 57)
take(ER, '툴팁', noq([l for i, l in itl if i > 0 and l.endswith('니다.') and ':' not in l]), 6, 57)
take(ER, '시스템', noq([l for i, l in itl if l.startswith('클릭하여')]), 6, 57)
take(ER, '플레이버', [l for i, l in itl if i > 0 and ':' not in l and not l.endswith('니다.') and re.search(r'(다|요)[.!]?$|\.\.\.$', l) and len(l) > 12], 20, 57)
take(ER, '아이템명', [x['name'] for x in er_items], 12, 57)
take(ER, '아이템명', [x['name'] for x in er_tr if x.get('name')], 6, 57)
# ---- Steam achievements in Korean (koreana) [58][59][60]
def achievements(app):
    t = open(MP('kr_steam', f'ach_{app}.html'), encoding='utf-8').read()
    m = re.search(r'id="valve-ssr-data"[^>]*>(.*?)</script>', t, flags=re.S)
    q = json.loads(json.loads(m.group(1))['renderContext']['queryData'])
    for qq in q['queries']:
        d = qq['state']['data']
        if qq['queryKey'][:1] == ['achievements'] and isinstance(d, dict) and d.get('language') == 'koreana':
            return [a for g in d['groups'] for a in g['achievements']]
    return []
for app, g, src, nn, nd in (('1147560', '스컬: 더 히어로 슬레이어', 58, 15, 40), ('753420', '던그리드', 59, 12, 24), ('1562700', '산나비', 60, 10, 21)):
    A = achievements(app)
    take(g, '아이템명', [a['name'] for a in A], nn, src)
    take(g, '시스템', [a['description'] for a in A], nd, src)
# ---- Limbus Company (Project Moon, Seoul): official KR language files of the game [65]
#      (KR/ folder of the LocalizeLimbusCompany pack, which ships the game's own KR/EN/JP text next to its zh-CN translation)
LC = '림버스 컴퍼니'
def LJ(f): return json.load(open(MP('limbus', f), encoding='utf-8-sig'))['dataList']
def lc_ok(s):   # keep what the screen shows: drop <color>/<style> markup; skip keyword tags like [Combustion] (drawn as icons) and '<' text
    return s and not re.search(r'\[[A-Za-z]|<[가-힣※]', s)
def lc(rows, key='content', pred=lambda i, c: True):
    return [re.sub(r'<[^>]+>', '', x[key]) for x in rows if isinstance(x.get(key), str) and lc_ok(x[key]) and pred(str(x.get('id', '')), x[key])]
ui = {f: LJ(f) for f in ('MainUIText.json', 'BattleUIText.json', 'ShopUI.json', 'MirrorDungeonUI.json', 'kr_settings-ui-donttranslate.json',
                         'StageContinueText.json', 'StageStatisticUIText.json', 'MissionUIText.json', 'TooltipUIText.json', 'ChoiceEventUI.json', 'UpgradeCharacterUI.json')}
allui = [x for f in ui for x in ui[f]]
RES = re.compile(r'battleresult|reward|victory|defeat|statistic|^Continue(Main|Result)|^stage_statistic|_result$|^result$', re.I)   # ids of result / defeat-continue screens
short = lambda i, c: '\n' not in c and len(c) <= 14 and not c.rstrip().endswith(('.', '?', '!'))
sentence = lambda i, c: re.search(r'(니다|세요|까|요)[.?!]?\s*$', c.strip()) is not None
take(LC, '메뉴', lc(ui['kr_settings-ui-donttranslate.json'], pred=short), 14, 65)
take(LC, '메뉴', lc(ui['MainUIText.json'] + ui['ShopUI.json'] + ui['MirrorDungeonUI.json'], pred=lambda i, c: short(i, c) and not RES.search(i)), 40, 65)
take(LC, '메뉴', lc(ui['BattleUIText.json'], pred=lambda i, c: short(i, c) and i.startswith(('option_', 'info_button_', 'battle_operation', 'ab_event'))), 8, 65)
take(LC, '결과', lc(allui, pred=lambda i, c: RES.search(i) is not None and 'settings' not in i and '{' not in c), 20, 65)
take(LC, '시스템', lc(allui, pred=lambda i, c: sentence(i, c) and not RES.search(i)), 22, 65)
take(LC, '시스템', lc(LJ('BattleHint.json')), 6, 65)
take(LC, '툴팁', lc(ui['TooltipUIText.json']), 4, 65)
one_par = lambda i, c: not re.search(r'^\s*-|\n\s*-|\{0\}0|\{\d:', c)   # skip bullet lists and odd format codes ({0}0%, {0:F1})
take(LC, '툴팁', lc(LJ('Bufs.json'), key='summary', pred=one_par), 6, 65, allow_ph=True)
gifts = [x for x in LJ('EGOgift_MirrorDungeon.json') if isinstance(x.get('id'), int) and x['id'] < 10000]
take(LC, '강화설명', lc(gifts, key='desc', pred=one_par), 18, 65)
take(LC, '강화설명', lc(LJ('Bufs.json'), key='desc', pred=one_par), 8, 65, allow_ph=True)
take(LC, '강화설명', lc(LJ('BattleKeywords.json'), key='desc', pred=one_par), 6, 65)
take(LC, '아이템명', lc(gifts, key='name'), 12, 65)
# ---- Korean store short descriptions [61..64]
for app, g, src in (('1147560', '스컬: 더 히어로 슬레이어', 61), ('753420', '던그리드', 62), ('1562700', '산나비', 63), ('1049590', '이터널 리턴', 64)):
    d = json.load(open(MP('kr_steam', f'app_{app}.json'), encoding='utf-8'))[app]['data']
    add(g, '스토어소개', html.unescape(d.get('short_description') or ''), src, maxlen=400)

with open(OUT, 'w', encoding='utf-8', newline='') as f:
    f.write('게임\t분류\t문구\t출처번호\n')
    for r in rows: f.write('\t'.join(str(x) for x in r) + '\n')
import collections
print(len(rows)); print(collections.Counter(r[1] for r in rows)); print(collections.Counter(r[0] for r in rows))
