"""구울: 가장 많이 나오는 적이라 텍셀로 새로 찍는다(bat_art.py 와 같은 까닭: 시트를 줄이면 눈과 턱, 팔이 뭉갠 얼룩이 된다).
머리와 손발은 글자 그림, 팔다리와 수의는 관절 자리로 그린다. 부분마다 자기 테두리를 두르고 뒤에서 앞으로 겹친다.
frames() -> {동작: [(그림, 기준점 x, 기준점 y)]} (텍셀 단위). 얼굴은 오른쪽, 기준점 y 는 발바닥"""
import numpy as np
from PIL import Image, ImageDraw

W, H = 72, 60
GX, GY = 30, 54                                             # 두 발 사이의 바닥
C = {'k': '060608', 'n': '1b1b1b', 'L': 'dae0ea', 'l': 'b4b4b4', 'd': '858585', 'D': '5d5d5d', 't': 'e4d2aa', 'r': 'df3e23', 'R': '73172d', 's': '796755'}
# 두개골: 비스듬히 본 오른쪽 얼굴. 뒤통수가 크고 가까운 눈이 먼 눈보다 넓다
SKULL = ['.......kkkkkkkk........', '.....kkLLLLLLLLkk......', '...kkLLLLLLLLLLLlk.....', '..klLLLLLLLLLLLLLlk....', '..klLLLLLLLLLLLLLLlk...', '.kdlLLLLLnLLLLLLLLlk...', '.kdllLLLLLnLLLLLLLLlk..',
         '.kdllLLLnnLLLLLLLLLlk..', '.kdlllLLLnLLLLLLLLLLk..', '.kddlllLLLllLLLLLLLLk..', '.kddlllllnnnnlLLLnnnk..', '..kddlllnnnnnnlLnnnnk..', '..kddlllnnrrnnlLnrrnk..', '...kddllnnrrnnllnrrnk..',
         '...kDddllnnnnllnlnnlk..', '....kDddlllllllnnllk...', '.....kkDddlllllnllk....', '.......kDtntntntnk.....', '........kknknknkk......']
JAW = ['.kDddddllllk.', '.kDtntntntnk.', '..kDdddddlk..', '...kkkkkkk...']                                                  # 입을 벌렸을 때 따로 내려오는 턱
SHUT_EYE = {10: '.kddllllllllllLLLlllk..', 11: '..kddllllllllllLllllk..', 12: '..kddlllnnnnnnlLnnnnk..', 13: '...kddlllnnnnllllnnlk..'}
HAND = ['kkk....', 'kllkkk.', 'klllllk', 'kdlkkkk', 'kddllk.', '.kkkk..']
FOOT = ['kllk...', 'klllkk.', 'kdllllk', 'kkkkkkk']
CLOTH0, BONE = ('a08662', '796755', '5a4e44', '423934'), ('dae0ea', 'b4b4b4', '858585', '5d5d5d')
FARC0, FARB = ('796755', '5a4e44', '423934', '322b28'), ('b4b4b4', '858585', '5d5d5d', '3d3d3d')


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


def _mv(m, dy, dx):
    o = np.zeros_like(m); h, w = m.shape
    o[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = m[max(0, -dy):h + min(0, -dy), max(0, -dx):w + min(0, -dx)]; return o


class Fig:
    def __init__(s):
        s.a = np.zeros((H, W, 4), np.uint8)

    def mask(s, draw):
        im = Image.new('L', (W, H)); draw(ImageDraw.Draw(im)); return np.array(im) > 0

    def part(s, m, col, line='060608', band=1):              # 덩어리 하나: 위는 밝게, 아래와 뒤는 어둡게, 둘레는 한 텍셀
        near = _mv(m, 1, 0) | _mv(m, -1, 0) | _mv(m, 0, 1) | _mv(m, 0, -1); s.a[near & ~m] = rgb(line)
        s.a[m] = rgb(col[1])
        lit = m & ~(_mv(m, 1, 0) & _mv(m, band, 0)); s.a[lit] = rgb(col[0])
        dark = m & ~(_mv(m, -1, 0) & _mv(m, -band - 1, 0) & _mv(m, 0, 1)); s.a[dark & ~lit] = rgb(col[2])

    def limb(s, pts, w, col):
        def d(g):
            g.line(pts, fill=255, width=w)
            for x, y in pts:
                g.rectangle([x - (w - 1) // 2, y - (w - 1) // 2, x + w // 2, y + w // 2], fill=255)
        s.part(s.mask(d), col)

    def stamp(s, rows, x, y, swap=None, pal=None, flip=False):
        for j, row in enumerate(rows):
            row = (swap or {}).get(j, row)
            for i, ch in enumerate(row[::-1] if flip else row):
                if ch in C and 0 <= y + j < H and 0 <= x + i < W:
                    s.a[y + j, x + i] = rgb((pal or {}).get(ch, C[ch]))


HIDE, RAG = ('dba463', 'bb7547', '8e5252', '71413b'), ('8e5252', '71413b', '5b3138', '422433')   # 소가죽, 녹 빛 수의
HORN = ('e4d2aa', 'c7b08b', '796755', '5a4e44')


def bull(f, qx, qy, shut=False, jaw=0, tilt=0):
    """돌진 구울의 머리: 뒤집어쓴 소머리. 정수리, 주둥이, 뿔 둘이 저마다 한 덩어리. tilt: 고개를 숙인 각도(뿔이 앞을 겨눈다)"""
    c, n = np.cos(np.radians(tilt)), np.sin(np.radians(tilt))
    at = lambda x, y: (int(round(qx + 9 + (x - 9) * c - (y - 11) * n)), int(round(qy + 11 + (x - 9) * n + (y - 11) * c)))
    g_ = lambda pts, col, band=1: f.part(f.mask(lambda g: g.polygon([at(x, y) for x, y in pts], fill=255)), col, band=band)
    line = lambda pts, col: f.a.__setitem__(f.mask(lambda g: g.line([at(x, y) for x, y in pts], fill=255)), rgb(col))
    def dots(x, y, *cells):                                  # 자리는 고개를 따라가고, 점 무늬는 돌리지 않는다
        ox, oy = at(x, y)
        for dx, dy, col in cells:
            f.a[oy + dy, ox + dx] = rgb(col)
    g_([(14, 5), (17, 5), (21, 1), (23, -5), (21, -4), (18, 0), (14, 2)], ('a08662', '796755', '5a4e44', '423934'))            # 먼 뿔
    if jaw:
        g_([(8, 15), (19, 15), (19, 17 + jaw), (11, 17 + jaw)], ('8e5252', '71413b', '5b3138', '422433')); line([(12, 16), (18, 16)], '73172d')
    g_([(1, 9), (2, 5), (6, 2), (12, 1), (16, 4), (18, 8), (23, 10), (24, 13), (22, 16), (14, 16), (10, 17), (4, 16), (1, 13)], HIDE, 2)
    g_([(19, 10), (24, 11), (24, 15), (21, 16), (18, 15)], ('e4d2aa', 'dba463', 'bb7547', '8e5252'))                             # 콧등
    dots(22, 12, (0, 0, '060608'), (1, 0, '060608')); line([(14, 15), (20, 15)], '060608')
    for x in (15, 17, 19):
        dots(x, 16, (0, 0, 'e4d2aa'))
    if shut:
        dots(14, 9, (-1, -1, '060608'), (0, 0, '060608'), (1, 0, '060608'), (2, -1, '060608'))
    else:
        dots(14, 8, *[(x, y, '060608') for x in range(-2, 3) for y in (-1, 0, 1)], (-2, -2, '060608'), (-1, -2, '060608'), (0, 0, 'ffd541'), (1, 0, 'ffd541'), (0, 1, 'fa6a0a'), (1, 1, 'fa6a0a'))
    g_([(4, 7), (1, 6), (-4, 8), (-3, 11), (1, 11), (4, 10)], ('bb7547', '8e5252', '71413b', '5b3138'))                         # 귀
    g_([(6, 5), (11, 4), (15, 0), (17, -6), (18, -9), (15, -7), (12, -3), (8, 0), (5, 2)], HORN)                                 # 가까운 뿔: 앞으로 휘었다


DIM = {'L': 'b4b4b4', 'l': '858585', 'd': '5d5d5d', 'D': '3d3d3d'}


def pose(hip=0, lean=6, bob=0, legs=((-4, 0), (5, 0)), arms=((13, -2), (15, 1)), head=(0, 0), jaw=0, shut=False, hem=0, cloth=None, mask=None, tilt=0):
    """hip: 엉덩이가 밀린 만큼, lean: 어깨가 앞으로 나온 만큼, bob: 몸이 내려간 만큼, legs/arms: (먼 쪽, 가까운 쪽) 발·손의 자리"""
    CLOTH, FARC = cloth or (CLOTH0, FARC0)
    f = Fig(); hx, hy = GX + hip, GY - 12 + bob; sx, sy = hx + lean, hy - 13                     # 엉덩이, 어깨
    for (dx, up), far in ((legs[0], True), (legs[1], False)):                                    # 다리: 정강이뼈와 발
        if not far:
            continue
        kx, ky = hx + (dx + 5) // 2 + 1, hy + 5; f.limb([(hx + 2, hy), (kx, ky), (GX + dx, GY - 4 - up)], 3, FARB)
        f.stamp(FOOT, GX + dx - 2, GY - 4 - up, pal=DIM)
    ax, ay = arms[0]; f.limb([(sx + 3, sy + 1), (sx + 3 + ax // 2, sy + 4 + max(0, ay) // 2)], 4, FARC); f.limb([(sx + 4 + ax // 2, sy + 4 + max(0, ay) // 2), (sx + ax, sy + ay)], 2, FARB); f.stamp(HAND, sx + ax - 1, sy + ay - 3, pal=DIM)
    dx, up = legs[1]; kx, ky = hx + (dx + 3) // 2, hy + 5; f.limb([(hx - 1, hy), (kx, ky), (GX + dx, GY - 4 - up)], 3, BONE); f.stamp(FOOT, GX + dx - 2, GY - 4 - up)
    # 수의: 어깨에서 엉덩이까지, 아랫단은 찢겨 있다
    top, low = sy - 2, hy + 4; rag = [0, 3, 1, 4, 0, 2, 5, 1]
    L = [(sx - 6, top + 2), (hx - 8, hy - 4), (hx - 9 - hem, low)]; R = [(hx + 8 - hem // 2, low - 1), (hx + 7, hy - 4), (sx + 6, top + 1)]
    n = 6; edge = [(round(L[2][0] + (R[0][0] - L[2][0]) * i / n), low + rag[(i + hem) % 8] - 1) for i in range(n + 1)]
    body = f.mask(lambda g: g.polygon([(sx - 2, top), *L, *edge, *R, (sx + 3, top)], fill=255)); f.part(body, CLOTH, band=2)
    for i, x in enumerate((-4, 0, 4)):                                                           # 주름 셋: 어깨에서 아랫단으로
        ln = f.mask(lambda g: g.line([(sx + x, top + 5 + i % 2 * 3), (hx + x * 5 // 4 - 1 - hem // 2, low - 1)], fill=255)); f.a[ln & body] = rgb(CLOTH[2])
    belt = f.mask(lambda g: g.line([(hx - 8, hy - 3), (hx + 7, hy - 2)], fill=255, width=2)) & body; f.a[belt] = rgb(CLOTH[3]); f.stamp(['kk', 'ss', 's.', 's.'], hx + 3, hy - 2)
    # 머리와 턱
    qx, qy = sx - 5 + head[0], sy - 20 + head[1]
    if mask:
        mask(f, qx, qy + 1, shut, jaw, tilt)
    else:
        if jaw:
            f.stamp(JAW, qx + 6, qy + 16 + jaw)
            f.a[qy + 17:qy + 17 + jaw, qx + 8:qx + 16] = rgb('73172d')
        f.stamp(SKULL, qx, qy, SHUT_EYE if shut else None)
    ax, ay = arms[1]; ex, ey = sx - 1 + ax // 2, sy + 6 + max(0, ay) // 2                          # 가까운 팔: 소매, 팔뼈, 손
    f.limb([(sx - 2, sy + 2), (ex, ey)], 5, CLOTH); f.limb([(ex + 1, ey), (sx - 1 + ax, sy + 3 + ay)], 3, BONE); f.stamp(HAND, sx - 1 + ax, sy + ay)
    return Image.fromarray(f.a)


def _pile(k, CLOTH=CLOTH0, mask=None):                                                # 쓰러진 뒤: 수의 더미 위에 머리가 굴러 있다
    f = Fig(); y = GY; w = (13, 16, 18)[k]; h = (13, 9, 7)[k]
    f.stamp(FOOT, GX - w - 6, y - 4, pal=DIM); f.stamp(FOOT, GX - w - 3, y - 4)
    m = f.mask(lambda g: g.polygon([(GX - w, y - 1), (GX - w + 3, y - h // 2 - 1), (GX - 5, y - h), (GX + 5, y - h + 1), (GX + 10, y - 3), (GX + 12, y - 1)], fill=255)); f.part(m, CLOTH, band=2)
    for x0, x1 in ((-9, -12), (-3, -5), (3, 4)):
        ln = f.mask(lambda g: g.line([(GX + x0, y - h + 3), (GX + x1, y - 2)], fill=255)); f.a[ln & m] = rgb(CLOTH[2])
    if mask:
        mask(f, GX + (0, 3, 4)[k], y - (24, 18, 17)[k], True)
    else:
        f.stamp(SKULL, GX + (2, 5, 6)[k], y - (27, 20, 19)[k], SHUT_EYE)
    f.stamp(HAND, GX + (-6, -4, -4)[k], y - 6)
    return Image.fromarray(f.a)


def _fit(im):
    x0, y0, x1, y1 = im.getbbox(); return im.crop((x0, y0, x1, y1)), GX + 2 - x0, GY - y0


def frames():
    walk = [dict(legs=((8, 0), (-6, 1)), bob=1, arms=((14, -1), (15, 2)), hem=1), dict(legs=((5, 0), (-7, 3)), bob=0, arms=((13, -2), (15, 1)), hem=2, head=(0, 1)),
            dict(legs=((0, 0), (-2, 4)), bob=-1, arms=((13, -3), (14, 0)), hem=1), dict(legs=((-5, 0), (4, 2)), bob=0, arms=((14, -2), (14, 0)), hem=0, head=(0, -1)),
            dict(legs=((-7, 1), (8, 0)), bob=1, arms=((15, 0), (14, 1)), hem=1), dict(legs=((-8, 3), (4, 0)), bob=0, arms=((15, -1), (13, 2)), hem=2, head=(0, 1)),
            dict(legs=((-3, 4), (0, 0)), bob=-1, arms=((14, -2), (13, 1)), hem=1), dict(legs=((4, 2), (-4, 0)), bob=0, arms=((14, -2), (14, 2)), hem=0, head=(0, -1))]
    two = ((-5, 0), (5, 0))
    atk = [dict(hip=-2, lean=1, legs=two, arms=((13, -5), (-7, -1)), head=(-1, 0), jaw=2), dict(hip=-3, lean=-1, legs=two, arms=((13, -8), (-11, -5)), head=(-2, 0), jaw=4),
           dict(hip=2, lean=9, bob=2, legs=((-7, 0), (8, 0)), arms=((18, 0), (19, 3)), head=(2, 1), jaw=5, hem=2), dict(hip=2, lean=10, bob=2, legs=((-7, 0), (8, 0)), arms=((16, 6), (17, 8)), head=(2, 2), jaw=3, hem=2),
           dict(hip=1, lean=8, bob=2, legs=((-6, 0), (7, 0)), arms=((14, 7), (14, 9)), head=(1, 2), jaw=1, hem=1), dict(lean=6, bob=1, legs=two, arms=((13, 3), (14, 5)))]
    hurt = [dict(hip=-1, lean=-3, legs=((-6, 0), (6, 1)), arms=((14, -6), (-9, -4)), head=(-3, 1), jaw=4, shut=True, hem=-1), dict(hip=-1, lean=0, legs=two, arms=((12, -1), (-4, 4)), head=(-2, 1), jaw=2, shut=True)]
    fall = [dict(hip=-1, lean=-2, legs=((-6, 0), (5, 0)), arms=((13, -5), (-10, -3)), head=(-3, 1), jaw=4, shut=True), dict(hip=0, lean=7, bob=5, legs=((-8, 0), (6, 0)), arms=((9, 10), (9, 11)), head=(3, 4), jaw=2, shut=True, hem=2)]
    # 돌진 구울: 소머리를 쓰고 붉은 수의를 둘렀다. 움츠렸다가 뿔을 앞으로 내밀고 달린다
    rust = dict(cloth=(RAG, ('71413b', '5b3138', '422433', '3b1725')), mask=bull); low = lambda q, **k: {**q, **rust, 'lean': q.get('lean', 6) + 2, 'head': (q.get('head', (0, 0))[0], q.get('head', (0, 0))[1] + 1), **k}
    coil = [dict(hip=-2, lean=2, bob=1, legs=two, arms=((9, 5), (8, 7)), head=(-1, 1)), dict(hip=-4, lean=5, bob=3, legs=((-7, 0), (4, 0)), arms=((8, 7), (6, 9)), head=(-1, 4), tilt=15),
            dict(hip=-4, lean=7, bob=4, legs=((-8, 0), (4, 0)), arms=((6, 8), (3, 10)), head=(0, 6), hem=1, tilt=30), dict(hip=-3, lean=9, bob=4, legs=((-8, 0), (5, 0)), arms=((4, 8), (-2, 9)), head=(1, 6), hem=2, tilt=36)]
    rush = [dict(hip=-2, lean=13, bob=3, legs=((-11, 3), (9, 1)), arms=((-2, 7), (-13, 5)), head=(3, 7), hem=4, tilt=40), dict(hip=-2, lean=13, bob=2, legs=((-3, 5), (-2, 0)), arms=((-3, 6), (-13, 3)), head=(3, 7), hem=5, tilt=36),
            dict(hip=-2, lean=13, bob=3, legs=((9, 2), (-11, 3)), arms=((-2, 7), (-14, 4)), head=(3, 8), hem=4, tilt=42)]
    mk = lambda l: [_fit(pose(**q)) for q in l]
    C_ = {'ghoulC_walk': mk([low(q) for q in walk]), 'ghoulC_atk': mk([{**q, **rust} for q in coil + coil[1:2] + coil[:1]]), 'ghoulC_rush': mk([{**q, **rust} for q in rush]), 'ghoulC_hurt': mk([{**q, **rust} for q in hurt]),
          'ghoulC_death': mk([{**q, **rust} for q in fall]) + [_fit(_pile(k, RAG, bull)) for k in (0, 1, 2, 2)]}
    return {**C_, 'ghoul_walk': mk(walk), 'ghoul_atk': mk(atk), 'ghoul_hurt': mk(hurt), 'ghoul_death': mk(fall) + [_fit(_pile(k)) for k in (0, 1, 2, 2)]}


if __name__ == '__main__':
    import sys
    F = [f for v in frames().values() for f in v]
    o = Image.new('RGB', (8 * 300, (len(F) + 7) // 8 * 320), '#5a4e44')
    for i, (im, ax, ay) in enumerate(F):
        o.paste(b := im.resize((im.width * 6, im.height * 6), 0), (i % 8 * 300 + 150 - round(ax * 6), i // 8 * 320 + 310 - ay * 6), b)
    o.save(sys.argv[1])
