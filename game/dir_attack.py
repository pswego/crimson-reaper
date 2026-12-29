"""방향별 공격 그림(앞 s · 앞대각 se · 뒤대각 ne · 뒤 n)을 방향 시트의 몸으로 만든다. build.py 가 부른다.
몸(선 자세·달리기)에서 쥐고 있던 무기를 지우고, 준비 → 타격 → 회수에 맞춰 몸을 기울인 다음 팔과 무기를 그 각도로 텍셀 단위로 찍는다.
좌표는 텍셀, 각도는 화면 기준 도(0 = 오른쪽, 90 = 아래)."""
import math
import numpy as np
from PIL import Image

INK = (10, 8, 14)
AXIS = {'s': 90, 'se': 38, 'ne': -38, 'n': -90}
# 칸마다 (축에서 벗어난 각도, 몸 기울기, 몸 그림: 0 선 자세 / 1 내딛기, 팔 뻗기). 타격은 셋째 칸(3타는 셋째·넷째), 04_combat.js COMBO 와 같다
SWING = {
    'atk1': [(-95, -2, 0, .6), (-115, -3, 0, .5), (-10, 3, 1, 1.0), (55, 3, 1, 1.0), (80, 1, 1, .8), (80, 0, 0, .6)],
    'atk2': [(85, -1, 0, .6), (110, -2, 0, .5), (15, 3, 1, 1.0), (-60, 3, 1, 1.0), (-90, 1, 1, .8), (-95, 0, 0, .6)],
    'atk3': [(-150, -3, 0, .6), (-165, -4, 0, .7), (-40, 2, 1, 1.0), (5, 5, 1, 1.15), (12, 4, 1, 1.1), (30, 1, 0, .7)],
}

def _box(m):
    ys, xs = np.where(m)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1

def _near(m):
    p = np.pad(m, 1)
    return p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]

def _blobs(on):
    """8방향으로 이어진 덩어리마다 [(y, x), …]"""
    todo = set(zip(*(v.tolist() for v in np.where(on))))
    while todo:
        st = [todo.pop()]; got = []
        while st:
            y, x = st.pop(); got.append((y, x))
            for q in [(y + dy, x + dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1)]:
                if q in todo: todo.remove(q); st.append(q)
        yield got

def strip_weapon(a, core, spec):
    """머리 아래, 몸통 바깥쪽의 밝은 쇠붙이를 지우고 남은 외곽선 부스러기를 걷는다"""
    a = a.copy(); H, W = a.shape[:2]
    rgb = a[..., :3].astype(int); on = a[..., 3] > 0
    lum, sat = rgb.max(-1), rgb.max(-1) - rgb.min(-1)
    yy, xx = np.mgrid[:H, :W]
    out = (xx - core) if spec['side'] == 1 else abs(xx - core)
    # 허리 아래는 몸통 바로 옆부터, 그 위(머리 옆)는 머리 폭 바깥만
    zone = on & ((out > spec['in']) & (yy > H * spec['top']) | (out > spec.get('head', 99)) & (yy > H * .3)) & (yy < H * spec.get('bot', 9))
    metal = zone & (lum > spec['lum']) & (sat < spec.get('sat', 60))
    for col in spec.get('haft', ()):                    # 옷과 색이 비슷한 굵은 자루: 그 색 그대로
        metal |= zone & (abs(rgb - col).max(-1) < 3)
    if 'wood' in spec:                                  # 금색 날밑·나무 자루
        metal |= zone & (rgb[..., 0] > 110) & (rgb[..., 0] - rgb[..., 2] > 35) & (rgb[..., 1] > 70)
    grow = metal.copy()
    for _ in range(spec.get('grow', 3)):                                  # 날의 어두운 톤과 외곽선까지. 붉은 천·살은 남긴다
        grow |= _near(grow) & zone & ((lum < 70) | (sat < 40)) & ~((rgb[..., 0] > 80) & (sat > 45))
    a[grow] = 0
    on = a[..., 3] > 0
    if 'thin' in spec:                                  # 옷과 색이 비슷한 자루와 날: 쇠붙이를 지운 뒤 몸 옆의 가늘고 긴 조각을 찾는다
        n = spec['thin']; o = np.pad(on, n)
        for _ in range(n): o = o & ~_near(~o)
        for _ in range(n): o = o | _near(o)
        o = o[n:-n, n:-n]
        for b in _blobs(on & ~o & (out > spec['in']) & (yy < H * spec.get('bot', 9))):
            ys, xs = zip(*b)
            if math.hypot(max(ys) - min(ys), max(xs) - min(xs)) >= 8: a[list(ys), list(xs)] = 0
        on = a[..., 3] > 0
    ink = on & (a[..., :3].max(-1) < 40)
    for _ in range(0 if spec.get('grow') else 4):       # (검은 머리카락은 외곽선과 색이 같아 건드리지 않는다) 색 면에 닿지 않는 검은 줄
        p = np.pad((on & ~ink).astype(int), 1)
        n = sum(p[1 + dy:H + 1 + dy, 1 + dx:W + 1 + dx] for dy in (-1, 0, 1) for dx in (-1, 0, 1))
        drop = ink & zone & (n == 0)
        if not drop.any(): break
        a[drop] = 0; on = a[..., 3] > 0; ink &= on
    # 가장 큰 덩어리만
    lab = np.zeros((H, W), int); best = (0, 0); k = 0
    for sy, sx in zip(*np.where(on)):
        if lab[sy, sx]: continue
        k += 1; st = [(sy, sx)]; lab[sy, sx] = k; c = 0
        while st:
            y, x = st.pop(); c += 1
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    v, u = y + dy, x + dx
                    if 0 <= v < H and 0 <= u < W and on[v, u] and not lab[v, u]: lab[v, u] = k; st.append((v, u))
        best = max(best, (c, k))
    a[lab != best[1]] = 0
    return a

def drop_left(img, core, spec):
    """한 손 무기인데 시트가 화면 왼쪽 손에도 하나 더 들려 준 캐릭터(SPECS 의 left): 왼쪽 것을 지운다. 없으면 그대로다"""
    a = np.asarray(img.convert('RGBA'))[:, ::-1]
    s = {k: spec[k] for k in ('lum', 'sat', 'top')}
    b = strip_weapon(a, a.shape[1] - 1 - core, {**s, 'side': 1, 'in': spec['left']})[:, ::-1].copy()
    if (b == a[:, ::-1]).all():
        return img
    outline(b); xs = np.where(b[..., 3].any(0))[0]
    return Image.fromarray(b[:, xs.min():xs.max() + 1])

def lean(a, d, k):
    """발은 두고 위로 갈수록 k 텍셀까지 공격 방향으로 민다. 앞뒤 방향은 세로로 눌리거나 늘어난다"""
    H, W = a.shape[:2]; ax = math.radians(AXIS[d]); dx, dy = math.cos(ax) * k, math.sin(ax) * k * .8
    pad = 8; out = np.zeros((H + pad * 2, W + pad * 2, 4), np.uint8)
    dy = round(dy); h2 = H + -dy                         # 새 키
    for y in range(h2):
        sy = min(H - 1, int((y + .5) * H / h2)); t = 1 - y / h2
        sh = round(dx * min(1, t * 1.3)); oy = pad + H - h2 + y
        out[oy, pad + sh:pad + sh + W] = a[sy]
    return out, pad

def put(c, x, y, col):
    x, y = int(round(x)), int(round(y))
    if 0 <= y < c.shape[0] and 0 <= x < c.shape[1]: c[y, x] = (*col, 255)

def poly(c, pts, cols):
    """볼록 다각형을 채운다. cols(u): 축 방향으로 가른 톤"""
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]; n = len(pts)
    for y in range(int(min(ys)) - 1, int(max(ys)) + 2):
        for x in range(int(min(xs)) - 1, int(max(xs)) + 2):
            s = [(pts[(i + 1) % n][0] - pts[i][0]) * (y - pts[i][1]) - (pts[(i + 1) % n][1] - pts[i][1]) * (x - pts[i][0]) for i in range(n)]
            if all(v >= -.35 * 3 for v in s) or all(v <= .35 * 3 for v in s): put(c, x, y, cols(x, y))

def weapon(c, kind, hx, hy, deg, pal):
    """손 (hx, hy) 에서 deg 쪽으로 뻗은 무기"""
    r = math.radians(deg); fx, fy = math.cos(r), math.sin(r); px, py = -fy, fx
    if py > 0 or (py == 0 and px < 0): lit = -1
    else: lit = 1
    P = lambda f, s: (hx + fx * f + px * s, hy + fy * f + py * s)
    side = lambda x, y: ((x - hx) * px + (y - hy) * py) * lit
    steel = lambda x, y: pal['hi'] if side(x, y) > .4 else pal['mid'] if side(x, y) > -1.2 else pal['lo']
    grip = lambda x, y: pal['grip']
    if kind == 'sword':
        poly(c, [P(-3, -1), P(2, -1), P(2, 1), P(-3, 1)], grip)
        poly(c, [P(4, -2.4), P(22, -2.4), P(27, 0), P(22, 2.4), P(4, 2.4)], steel)
        poly(c, [P(2, -4.5), P(4, -4.5), P(4, 4.5), P(2, 4.5)], lambda x, y: pal['gold'])
    elif kind == 'katana':
        poly(c, [P(-4, -.7), P(3, -.7), P(3, .7), P(-4, .7)], grip)
        poly(c, [P(4, -1.1), P(27, -1.1), P(31, .8), P(4, 1.1)], lambda x, y: pal['hi'] if side(x, y) > .2 else pal['lo'])
        poly(c, [P(3, -2), P(4, -2), P(4, 2), P(3, 2)], lambda x, y: pal['mid'])
    elif kind == 'blade':
        poly(c, [P(-2, -.8), P(2, -.8), P(2, .8), P(-2, .8)], grip)
        poly(c, [P(3, -1.2), P(13, -1.4), P(18, 1.2), P(10, 1.4), P(3, 1.2)], steel)
    elif kind == 'axe':
        poly(c, [P(-3, -.8), P(13, -.8), P(13, .8), P(-3, .8)], grip)
        for s in (1,):
            poly(c, [P(7, 1 * s), P(14, 1 * s), P(18, 8 * s), P(12, 11 * s), P(4, 9 * s)], lambda x, y: pal['hi'] if ((x - hx) * px + (y - hy) * py) > 7.5 else pal['mid'] if ((x - hx) * px + (y - hy) * py) > 3 else pal['lo'])
    elif kind == 'shovel':
        poly(c, [P(-7, -.9), P(15, -.9), P(15, .9), P(-7, .9)], grip)
        poly(c, [P(13, -4.6), P(22, -5), P(27, -2.5), P(28, 0), P(27, 2.5), P(22, 5), P(13, 4.6)], steel)
    elif kind == 'greataxe':                            # 짧고 굵은 자루 끝에 부채꼴로 벌어진 날. 날 끝이 가장 밝다
        poly(c, [P(-5, -1.6), P(12, -1.6), P(12, 1.6), P(-5, 1.6)], grip)
        for y in range(int(hy) - 30, int(hy) + 31):
            for x in range(int(hx) - 30, int(hx) + 31):
                f, s = (x - hx) * fx + (y - hy) * fy, abs((x - hx) * px + (y - hy) * py)
                far = 25 - s * s * .07                      # 날 끝에서 안쪽까지
                if 10 <= f <= far and s <= 3 + 7 * (max(0, f - 12) / 7) ** 1.7: put(c, x, y, pal['hi'] if far - f < 3 else pal['mid'] if f > 14 else pal['lo'])
    elif kind == 'saw':                                 # 휘어진 톱: 안쪽 날에 이
        poly(c, [P(-4, -.8), P(3, -.8), P(3, .8), P(-4, .8)], grip)
        poly(c, [P(4, -1.6), P(16, -2), P(23, .8), P(15, 1.8), P(4, 1.8)], steel)
        for f in range(5, 18, 2): put(c, *P(f, 2.8), pal['lo'])
    elif kind == 'sabre':                               # 금빛 날의 짧은 칼, 자루 끝에서 붉은 끈으로 늘어진 주사위 둘
        poly(c, [P(-3, -.8), P(3, -.8), P(3, .8), P(-3, .8)], grip)
        poly(c, [P(4, -1.4), P(14, -1.8), P(22, 1.6), P(13, 1.8), P(4, 1.4)], steel)
        poly(c, [P(3, -2.5), P(4, -2.5), P(4, 2.5), P(3, 2.5)], lambda x, y: pal['gold'])
        ex, ey = P(-4, 0)
        for u, n in ((-2, 4), (2, 6)):
            for v in range(1, n): put(c, ex + u * v / n, ey + v, pal['cord'])
            for a in range(9): put(c, ex + u + a % 3 - 1, ey + n + a // 3, pal['dice'])
    elif kind == 'hand':                                # 시곗바늘: 가는 대와 끝의 마름모
        poly(c, [P(-4, -.8), P(2, -.8), P(2, .8), P(-4, .8)], grip)
        poly(c, [P(3, -1.2), P(18, -1.2), P(18, 1.2), P(3, 1.2)], steel)
        poly(c, [P(15, 0), P(20, -3.8), P(30, 0), P(20, 3.8)], steel)
        poly(c, [P(2, -3), P(3, -3), P(3, 3), P(2, 3)], lambda x, y: pal['gold'])
    elif kind == 'staff':                               # 구부정한 지팡이 끝의 둥근 수정
        poly(c, [P(-12, -1.6), P(6, -.8), P(6, .8), P(-12, 0)], grip)
        poly(c, [P(5, -.8), P(23, .4), P(23, 2), P(5, .8)], grip)
        qx, qy = P(26, .6)
        for y in range(int(qy) - 5, int(qy) + 6):
            for x in range(int(qx) - 5, int(qx) + 6):
                q = math.hypot(x - qx, y - qy)
                if q < 3.6: put(c, x, y, pal['hi'] if math.hypot(x - qx - 1, y - qy + 1) < 1.3 else pal['mid'] if x - y > qx - qy - 2 else pal['lo'])

def outline(a):
    on = a[..., 3] > 0; e = _near(on & (a[..., :3].max(-1) >= 40)) & ~on      # 이미 외곽선이 있는 곳은 그대로
    a[e] = (*INK, 255)
    return a

def make(idle, run, d, name, spec):
    """idle, run: (텍셀 그림, 기준점 x, y) 텍셀 단위. 돌려줌: 6칸 [(그림, x, y)]"""
    out = []; ax = AXIS[d]; back = d in ('n', 'ne')
    for i, (off, k, step, reach) in enumerate(SWING[name]):
        im, cx, cy = run if step else idle
        b = strip_weapon(np.asarray(im.convert('RGBA')), cx, spec)
        b, pad = lean(b, d, k)
        M = 44; H, W = b.shape[:2]
        can = np.zeros((H + 2 * M, W + 2 * M, 4), np.uint8)
        ox, oy = cx + pad + M, cy + pad + M               # 발밑 기준점
        lay = np.zeros_like(can); far = np.zeros_like(can)
        lx, ly = math.cos(math.radians(ax)) * k, math.sin(math.radians(ax)) * k * .5
        twin = spec.get('twin')
        for h in ((1, -1) if twin else (0,)):
            o = off
            if twin:
                if name == 'atk1' and h == -1: o = 60 if i in (2, 3) else -off * .5 + 40
                elif name == 'atk2' and h == 1: o = -60 if i in (2, 3) else off * .5 - 40
                elif h == -1 and name == 'atk3': o = -off
            a = ax + o; r = math.radians(a)
            # 어깨: 앞뒤 방향은 좌우로 벌어지고 대각은 겹친다
            wide = spec['sh'] * (1 if d in ('s', 'n') else .55)
            sx = ox + lx + (h * wide * (-1 if d == 's' else 1) if twin else (0 if d in ('s', 'n') else 2)); sy = oy - spec['shy'] + ly
            L = spec['arm'] * reach
            up = max(0, -math.sin(r))                       # 위로 들면 어깨 높이에서 머리 옆·위로 나가야 머리에 묻히지 않는다
            sy -= (24 if twin else 25) * up
            if not twin: sx += (13 if d in ('s', 'n') else 7) * up * (1 if math.cos(r) > -.3 else -1)
            else: sx += (1 if sx >= ox else -1) * spec.get('lat', 9) * up
            front = math.sin(r) > (.35 if back else -.45)   # 화면 아래쪽(카메라 쪽)을 향하면 몸 앞, 위쪽이면 몸 뒤
            hx, hy = sx + math.cos(r) * L * 1.15, sy + math.sin(r) * L * .85
            one = np.zeros_like(can)
            weapon(one, spec['kind'], hx, hy, a, spec['pal'])
            n = int(max(abs(hx - sx), abs(hy - sy))) + 1
            for t in range(n + 1):                          # 소매 3텍셀, 끝은 손
                x, y = sx + (hx - sx) * t / n, sy + (hy - sy) * t / n
                col = spec['hand'] if t >= n - 1 else spec['sleeve']
                for u in (-1, 0, 1):
                    for v in (-1, 0, 1):
                        if abs(u) + abs(v) < 2: put(one, x + u, y + v, col)
            outline(one); on = one[..., 3] > 0; tgt = lay if front else far; tgt[on] = one[on]
        body = np.zeros_like(can); body[M:M + H, M:M + W] = b; outline(body)
        for layer in (far, body, lay):
            on = layer[..., 3] > 0; can[on] = layer[on]
        x0, y0, x1, y1 = _box(can[..., 3] > 0)
        out.append((Image.fromarray(can[y0:y1, x0:x1]), int(round(ox - x0)), int(round(oy - y0))))
    return out

STEEL = dict(hi=(226, 230, 240), mid=(158, 166, 190), lo=(96, 102, 128), gold=(219, 164, 99), grip=(92, 56, 40))
SPECS = {
    '':    dict(kind='katana', side=0, top=2, lum=999, sh=0, shy=26, arm=9, sleeve=(40, 34, 54), hand=(232, 214, 214), pal=dict(hi=(158, 166, 190), mid=(96, 102, 128), lo=(40, 34, 54), grip=(122, 20, 40)), **{'in': 99}),
    'bz_': dict(kind='axe', twin=True, side=0, top=.55, lum=105, wood=1, sh=11, shy=25, arm=8, head=20, sleeve=(72, 54, 44), hand=(240, 190, 160), pal=STEEL, **{'in': 11}),
    'gk_': dict(kind='shovel', side=1, top=.55, lum=108, wood=1, sh=0, shy=25, arm=9, head=19, sleeve=(68, 80, 100), hand=(40, 34, 54), pal=STEEL, **{'in': 12}),
    'dn_': dict(kind='blade', twin=True, side=0, top=.6, lum=100, wood=1, sh=9, shy=22, arm=8, grow=1, head=22, lat=14, sleeve=(48, 40, 44), hand=(240, 200, 180), pal=STEEL, **{'in': 9}),
    'kn_': dict(kind='sword', side=1, top=.6, lum=110, wood=1, sh=0, shy=24, arm=9, head=19, sleeve=(96, 102, 128), hand=(68, 74, 96), pal=STEEL, **{'in': 10}),
    # 새 다섯(hero-prompts.md 의 무기). 전용 시트가 와야 쓰인다. 원래 무기가 덜 지워지거나 몸이 파이면 in·lum·sat·thin 을 그 그림에 맞춘다
    'ex_': dict(kind='greataxe', side=1, top=.55, bot=.85, lum=105, haft=[(66, 57, 52), (90, 78, 68), (50, 43, 40)], sh=0, shy=25, arm=8, head=19, sleeve=(115, 23, 45), hand=(90, 78, 68),
                pal=dict(hi=(218, 224, 234), mid=(139, 147, 175), lo=(109, 117, 141), grip=(66, 57, 52)), **{'in': 12}),
    'pd_': dict(kind='saw', side=1, left=14, top=.5, bot=.88, lum=105, sat=45, grow=3, sh=0, shy=24, arm=9, head=24, sleeve=(66, 57, 52), hand=(90, 78, 68), pal={**STEEL, 'grip': (50, 43, 40)}, **{'in': 11}),
    'dl_': dict(kind='hand', side=1, top=.6, lum=999, thin=3, grow=1, sh=0, shy=24, arm=9, head=22, sleeve=(199, 176, 139), hand=(254, 243, 192),
                pal=dict(hi=(254, 243, 192), mid=(255, 213, 65), lo=(187, 117, 71), gold=(219, 164, 99), grip=(121, 103, 85)), **{'in': 12}),
    'gb_': dict(kind='sabre', side=1, top=.6, lum=105, sat=45, thin=3, sh=0, shy=24, arm=9, head=22, sleeve=(71, 125, 133), hand=(240, 190, 160),
                pal=dict(hi=(255, 213, 65), mid=(158, 166, 190), lo=(96, 102, 128), gold=(219, 164, 99), grip=(92, 56, 40), cord=(180, 32, 42), dice=(254, 243, 192)), **{'in': 11}),
    'wt_': dict(kind='staff', side=1, top=.5, lum=999, thin=3, grow=1, sh=0, shy=24, arm=9, head=24, sleeve=(51, 57, 65), hand=(250, 214, 184),
                pal=dict(hi=(250, 214, 184), mid=(223, 62, 35), lo=(180, 32, 42), grip=(90, 78, 68)), **{'in': 11}),
}
