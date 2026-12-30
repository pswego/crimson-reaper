"""A blind set of pictures: our game, its first version (made before any of this, so the control) and real pixel games.

  python3 -I tools/ai-check/visual_set.py fetch REFDIR            store screenshots of the games in REAL (they stay out of the repository)
  python3 -I tools/ai-check/visual_set.py make --kind screens|closeup --seed N --ours SHOTS --ref REFDIR --out OUT

SHOTS is a folder of our own 1280x720 screens (shots.mjs and its like). OUT gets set.md and A1.png ... F4.png; the key goes to OUT + '.key.tsv',
beside the folder, so that a judge who is given the folder does not meet it. Give each judge one folder and nothing else.

Rounds 1 and 2 (2026-12-30, --pool famous --who both): six sources a set, ours, the control and four well-known games. Two faults showed: the
judges knew the four at a glance, and ours and the control, alike as they are, stood side by side. From round 3 on the four are little known
games out by 2021 (--pool little) and a set holds either ours or the control (--who). Four pictures a source, never a seed twice.
The score is the mean of our source over the round. It counts only while the control stays high and the real games stay low.
"""
import argparse, glob, json, os, random, urllib.request
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
CONTROL = os.path.join(HERE, '..', '..', 'docs', 'reference', '_raw', 'ours')
# id, shots with a menu or a window over the game, shots left out (the game's name, loading art, no play in them)
REAL = {
    'hammerwatch': (677120, [5, 6, 7, 8], []), 'herosiege': (269210, [0, 1, 4, 6], []), 'morta': (330020, [1, 3, 6, 8], []),
    'spellbook': (2007530, [1, 3, 5, 7], []), 'undermine': (656350, [1, 4, 8], []), 'unsouled': (1042920, [3, 7], [8, 9]),
    'tasos': (787810, [4], []), 'dungreed': (753420, [2], []), 'wizard': (445980, [5], []), 'boneraiser': (1944570, [6], [3, 7]),
    'blade': (1367300, [0], []), 'skul': (1147560, [], []), 'necro': (1243890, [], [0, 6]), 'slain': (369070, [], [0]), 'devotion': (718590, [], []),
}
# little known ones (30 to 700 reviews on Steam), all of them out by 2021, before anyone could have had their pictures made: judges knew the famous games
# at a glance, so 'the one I have never seen' was a clue (round 2). Kept under REFDIR too
LITTLE = {
    'skelly': (685400, [4, 5], [8]), 'labyrinth': (1321010, [3, 4, 5], []), 'slimeking': (458660, [5], [0, 6]), 'goodnight': (1133050, [4, 7], [0, 9]),
    'bit3': (856210, [2], []), 'reckless': (516430, [5], [0, 7, 8]), 'violence': (509570, [3, 6], []), 'witch': (539400, [5], []), 'bloodmoon': (894000, [4], []),
    'demonstier': (698590, [], []), 'diabolic': (801290, [], []), 'mana': (630720, [], []), 'deathstate': (402120, [], []),
}
OURS_PLAY = ['06', '07', '08', '13', '15', '31', '32', '34', '35', '36']
OURS_MENU = ['03', '04', '05', '09', '10', '14', '17', '20', '21', '22', '23', '24', '25', '26', '27', '28', '30', '37', '38']
CTRL_PLAY, CTRL_MENU = ['05', '07', '08', '10'], ['02', '03', '06', '09', '11']

ASK = {
    'screens': ('화면', '화면 구성, 배경과 소품, 색, 그림, 글자, 창과 버튼, 정보를 보여 주는 방식'),
    'closeup': ('그림', '캐릭터와 몬스터, 배경 타일과 소품, 이펙트의 픽셀, 색, 음영, 외곽선, 자세'),
}
TEXT = """# 판정 요청 ({what})

이 폴더에는 게임 {n}개의 {what} 그림이 4장씩 있다. 파일 이름의 글자가 출처다(A1~A4 는 모두 출처 A).
어떤 출처는 사람이 만들어 출시한 게임이고, 어떤 출처는 그림이나 화면 디자인을 AI 가 만든 게임이다. 몇 개가 어느 쪽인지는 알려 주지 않는다.

그림 {pics}장을 모두 연다. 판단할 때 지킬 것:

- 본 적 있는 게임 같다는 느낌은 근거로 쓰지 않는다. 그림에 보이는 것만 근거로 쓴다.
- 화면의 언어, 장르, 해상도, 찍은 순간이 심심한 것은 근거가 아니다.
- 픽셀아트라는 것, 어둡다는 것 자체도 근거가 아니다. 어떻게 만들었는지를 본다.
- 볼 것: {look}.

출처마다 'AI 가 만들었을 확률'(0~100)과 근거를 적는다. 한 줄에 하나씩, 탭으로 나눠서:

```
A	80	이유
B	10	이유
```

그 뒤에, 확률이 15 이상인 출처마다 의심을 산 것을 큰 것부터 다섯 가지 적는다. 그림 이름과 자리를 밝히고(예: A3 왼쪽 위), 사람이 만든 다른 출처는 그 자리를 어떻게 했는지 견준다.
"""


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()


def fetch(dst):
    for name, (app, _, _) in {**REAL, **LITTLE}.items():
        os.makedirs(f'{dst}/{name}', exist_ok=True)
        d = json.loads(get(f'https://store.steampowered.com/api/appdetails?appids={app}&l=koreana&cc=US'))[str(app)]['data']
        for i, s in enumerate(d['screenshots'][:14]):
            with open(f'{dst}/{name}/{i:02d}.jpg', 'wb') as f:
                f.write(get(s['path_full']))
        print(name, d['release_date']['date'], len(d['screenshots']))


def busiest(im, rnd):
    """the corner of the 5/16-wide window with the most drawing in it, away from the edges where the numbers are"""
    w, h = im.size
    cw, ch = w * 5 // 16, h * 5 // 16
    g = im.convert('L').filter(ImageFilter.FIND_EDGES).resize((w // 8, h // 8), Image.BOX)
    best = []
    for x in range(int(w * .12), int(w * .88) - cw, w // 40):
        for y in range(int(h * .14), int(h * .86) - ch, h // 30):
            c = g.crop((x // 8, y // 8, (x + cw) // 8, (y + ch) // 8))
            best.append((sum(i * n for i, n in enumerate(c.histogram())) / (c.size[0] * c.size[1]), x, y))
    best.sort(reverse=True)
    return rnd.choice(best[:12])[1:], (cw, ch)


def make(a):
    games = LITTLE if a.pool == 'little' else REAL
    rnd = random.Random(f'{a.kind}-{a.seed}')
    def ours(pre):
        return [f for f in sorted(glob.glob(a.ours + '/*.png')) if os.path.basename(f)[:2] in pre]
    def ctrl(pre):
        return [f for f in sorted(glob.glob(CONTROL + '/*.png')) if os.path.basename(f)[:2] in pre]
    def real(n):
        _, menu, out = games[n]
        fs = {int(os.path.basename(f)[:2]): f for f in glob.glob(f'{a.ref}/{n}/*.jpg')}
        return [f for i, f in sorted(fs.items()) if i not in menu + out], [fs[i] for i in menu if i in fs]
    src = {'ours': (ours(OURS_PLAY), ours(OURS_MENU)), 'control': (ctrl(CTRL_PLAY), ctrl(CTRL_MENU))}
    src = {k: v for k, v in src.items() if a.who in (k, 'both')}   # the two look alike: one judge must not see them side by side
    pool = [n for n in games if a.kind == 'closeup' or games[n][1]]
    for n in rnd.sample(pool, 4):
        src[n] = real(n)
    names = list(src)
    rnd.shuffle(names)
    os.makedirs(a.out, exist_ok=True)
    key = []
    for s, n in zip('ABCDEF', names):
        play, menu = src[n]
        m = 0 if a.kind == 'closeup' else min(2, len(menu))
        pick = rnd.sample(play, min(len(play), 4 - m)) + rnd.sample(menu, m)
        while len(pick) < 4:
            pick.append(rnd.choice(play))
        rnd.shuffle(pick)
        for i, f in enumerate(pick, 1):
            im = Image.open(f).convert('RGB')
            if a.kind == 'closeup':
                (x, y), (cw, ch) = busiest(im, rnd)
                im = im.crop((x, y, x + cw, y + ch))
                im = im.resize((1200, 675), Image.NEAREST)
            else:
                im = im.resize((1280, 720), Image.LANCZOS)
            im.save(f'{a.out}/{s}{i}.png')
            key.append(f'{s}{i}\t{n}\t{os.path.basename(f)}')
    what, look = ASK[a.kind]
    with open(a.out + '/set.md', 'w', encoding='utf8') as f:
        f.write(TEXT.format(what=what, look=look, n=len(names), pics=4 * len(names)))
    with open(a.out.rstrip('/') + '.key.tsv', 'w', encoding='utf8') as f:
        f.write('\n'.join(key) + '\n')
    print(a.out, 'ok')


p = argparse.ArgumentParser()
sub = p.add_subparsers(dest='cmd', required=True)
q = sub.add_parser('fetch'); q.add_argument('dst')
q = sub.add_parser('make')
q.add_argument('--kind', choices=list(ASK), required=True); q.add_argument('--seed', required=True)
q.add_argument('--ours', required=True); q.add_argument('--ref', required=True); q.add_argument('--out', required=True)
q.add_argument('--pool', choices=['famous', 'little'], default='little'); q.add_argument('--who', choices=['ours', 'control', 'both'], default='ours')
a = p.parse_args()
fetch(a.dst) if a.cmd == 'fetch' else make(a)
