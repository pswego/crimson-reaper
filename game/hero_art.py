"""새 캐릭터 다섯의 그림: 이미 있는 캐릭터의 프레임을 48색 안에서 다시 칠하고 머리 장식, 부리, 꼬리, 태엽을 덧그린다.
전용 시트(char_<이름>.png)가 오면 sprites.json 에 같은 prefix 로 적는다. 그러면 build.py 가 여기 그림을 쓰지 않는다."""
import numpy as np
from PIL import Image

OUT = '060608'
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

# prefix: (바탕 캐릭터, 색 바꿈, 장식)
HEROES = {
    # 집행인: 핏빛 두건을 뾰족하게 세운 묘지기 체형
    'ex': ('gk_', {'4a5462': '73172d', '333941': '3b1725', '5d5d5d': 'b4202a', '3d3d3d': '5b3138', '272727': '422433', '858585': 'e86a73',
                   'dae0ea': 'ffd541', 'ffffff': 'fef3c0', '422433': '272727', '3b1725': '1b1b1b'}, ['peak']),
    # 마녀: 적갈색 머리, 청록 리본, 챙 넓은 고깔모자
    'wt': ('dn_', {'322b28': '71413b', '1b1b1b': '3b1725', '221c1a': '422433', '272727': '5b3138', '333941': 'bb7547', '3d3d3d': 'dba463',
                   '422433': '122020', '5b3138': '477d85', '73172d': '477d85', '3b1725': '122020'}, ['witch']),
    # 여우 도박꾼: 여우 가죽, 금 도끼, 청록 망토, 큰 꼬리
    'gb': ('bz_', {'5a4e44': 'fa6a0a', '423934': 'bb7547', '322b28': '71413b', '796755': 'f9a31b', '221c1a': '3b1725', '73172d': '477d85', '3b1725': '122020',
                   'b4202a': '20d6c7', '8b93af': 'dba463', 'b4b4b4': 'ffd541', '5d5d5d': 'bb7547', '858585': 'dba463', 'b3b9d1': 'fef3c0', '6d758d': 'bb7547', '4a5462': '71413b'}, ['tail']),
    # 역병의: 가죽 두건과 뼈색 부리 가면, 검은 챙모자
    'pd': ('', {'dae0ea': '5a4e44', 'b3b9d1': '5a4e44', '8b93af': '423934', '6d758d': '322b28', 'b4b4b4': '796755', '858585': '5a4e44', '5d5d5d': '423934', 'ffffff': 'c7b08b',
                '242234': '322b28', '333941': '423934', '4a5462': '5a4e44', '73172d': '477d85', '422433': '122020', '3b1725': '122020', '5b3138': '477d85', 'b4202a': '20d6c7', 'fad6b8': 'c7b08b'}, ['beak', 'brim']),
    # 태엽 인형: 도자기 갑옷, 금 뿔, 등에 꽂힌 태엽
    'dl': ('kn_', {'6d758d': 'e4d2aa', '4a5462': 'c7b08b', '333941': 'a08662', '8b93af': 'fef3c0', 'b4b4b4': 'ffffff', 'dae0ea': 'ffffff', 'b3b9d1': 'fef3c0', '242234': 'bb7547',
                   '5d5d5d': 'dba463', '3d3d3d': '796755', '73172d': '477d85', '3b1725': '122020', 'b4202a': '20d6c7', 'df3e23': '20d6c7'}, ['key']),
    # 야경꾼: 묘지기의 두건과 등불에 누런 망토, 노란 눈. 삽은 쇠뇌로 바꿔 그린다. 묘지기 그림은 전임자 보스가 계속 쓴다
    'nw': ('gk_', {'73172d': 'bb7547', '3b1725': '71413b', 'b4202a': 'dba463', '5b3138': '71413b', '422433': '322b28', 'ffffff': 'ffd541', 'dae0ea': 'ffd541', 'b3b9d1': 'ffd541',
                   '5d5d5d': '4a5462', '3d3d3d': '333941'}, ['bow']),
}
# 쏘는 자세: 방향마다 한 칸을 골라, 쏘는 순간 뒤로 물러났다 돌아온다(기준점을 민다). 2타와 3타도 같은 그림이다(03_state.js)
SHOOT = {'atk1': ('atk1', 5), 'atk1_s': ('atk1_s', 2), 'atk1_se': ('atk1_se', 3), 'atk1_ne': ('atk1_ne', 2), 'atk1_n': ('atk1_n', 2)}
KICK = [0, 0, 4, 3, 1, 0]
AIM = {'': (1, 0), 's': (0, 1), 'se': (.8, .6), 'ne': (.75, -.66), 'n': (0, -1)}
STEEL = {rgb(h) for h in ('6d758d', '8b93af', 'b3b9d1', 'dae0ea', '477d85', '858585', 'b4b4b4')}


def crossbow(a):
    """삽날을 지우고 그 자리에 쇠뇌를 그린다. a 를 사방 PAD 만큼 넓힌 새 그림과 PAD 를 돌려준다"""
    PAD = 16
    h, w = a.shape[:2]
    c = np.zeros((h + PAD * 2, w + PAD * 2, 4), np.uint8); c[PAD:-PAD, PAD:-PAD] = a
    st = np.zeros(c.shape[:2], bool)
    for y, x in zip(*np.nonzero(c[..., 3])):
        st[y, x] = tuple(int(v) for v in c[y, x, :3]) in STEEL
    seen, best = np.zeros_like(st), []                     # 가장 큰 쇠붙이 덩어리 = 삽날
    for y0, x0 in zip(*np.nonzero(st)):
        if seen[y0, x0]:
            continue
        q, seen[y0, x0] = [(y0, x0)], True
        for y, x in q:
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    if st[y + dy, x + dx] and not seen[y + dy, x + dx]:
                        seen[y + dy, x + dx] = True; q.append((y + dy, x + dx))
        if len(q) > len(best):
            best = q
    if len(best) < 40:
        return c, PAD
    B = np.array(best, float); m = B.mean(0); ev, vec = np.linalg.eigh(np.cov((B - m).T)); u = vec[:, 1]
    body = np.argwhere(c[..., 3] > 0).mean(0)
    if (m - body) @ u < 0:
        u = -u
    base = m + u * ((B - m) @ u).min()
    cut = np.zeros_like(st); cut[tuple(np.array(best).T)] = True
    yy, xx = np.indices(st.shape)
    on, off = (yy - base[0]) * u[0] + (xx - base[1]) * u[1], abs((yy - base[0]) * u[1] - (xx - base[1]) * u[0])
    c[cut | (on > .5) & (off < 10.5) & (on < 40)] = 0       # 날, 그늘진 아랫면, 외곽선까지
    v = np.array([u[1], -u[0]])
    t = np.zeros_like(c)
    def dot(k, s, col, r=0):
        y, x = base + u * k + v * s
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                t[int(round(y)) + dy, int(round(x)) + dx] = rgb(col) + (255,)
    for i in np.arange(-5, 8, .5):
        dot(i, 0, '71413b', 1)
    for i in np.arange(-5, 8, .5):
        dot(i, -.8 if v[0] > 0 else .8, 'bb7547')
    for s in np.arange(-13, 13.1, .4):                     # 활: 끝이 뒤로 휜다
        k = 8 - (abs(s) / 13) ** 2 * 7
        dot(k, s, '8b93af'); dot(k - 1, s, '6d758d')
    e = np.zeros(st.shape, bool); f = t[..., 3] > 0
    e[1:] |= f[:-1]; e[:-1] |= f[1:]; e[:, 1:] |= f[:, :-1]; e[:, :-1] |= f[:, 1:]
    t[e & ~f] = rgb(OUT) + (255,)
    for s in np.arange(-12, 12.1, .4):                     # 시위
        dot(1 - (1 - abs(s) / 12) * 4, s, 'e4d2aa')
    for i in np.arange(-3, 14, .5):                        # 메긴 화살
        dot(i, 0, 'fef3c0' if i > 9 else 'ffd541')
    f = t[..., 3] > 0
    c[f] = t[f]
    return c, PAD


def head_of(a, hair=False):
    """머리 한가운데와 반지름(텍셀): 몸에서 가장 두꺼운 곳. 이 화풍은 머리가 몸보다 크다.
    hair: 망토가 머리보다 두꺼운 사신은 은발만 보고 찾는다"""
    m = a[..., 3] > 0
    if hair:
        k = m & (a[..., :3].astype(int).sum(2) > 480)
        n = k.copy()                                       # 머리카락 사이의 어두운 텍셀을 메운다
        for _ in range(2):
            q = n.copy(); q[1:] |= n[:-1]; q[:-1] |= n[1:]; q[:, 1:] |= n[:, :-1]; q[:, :-1] |= n[:, 1:]; n = q
        m = n & m
    h, w = m.shape
    d = np.where(m, 1e6, 0.0)
    for y in range(h):                                     # 두 번 훑는 거리 변환
        for x in range(w):
            if d[y, x]:
                d[y, x] = min(d[y, x], (d[y - 1, x] if y else 0) + 1, (d[y, x - 1] if x else 0) + 1, (d[y - 1, x - 1] if y and x else 0) + 1.41,
                              (d[y - 1, x + 1] if y and x < w - 1 else 0) + 1.41)
    for y in range(h - 1, -1, -1):
        for x in range(w - 1, -1, -1):
            if d[y, x]:
                d[y, x] = min(d[y, x], (d[y + 1, x] if y < h - 1 else 0) + 1, (d[y, x + 1] if x < w - 1 else 0) + 1,
                              (d[y + 1, x + 1] if y < h - 1 and x < w - 1 else 0) + 1.41, (d[y + 1, x - 1] if y < h - 1 and x else 0) + 1.41)
    s = d - np.arange(h)[:, None] * 0.05                   # 비슷하면 위쪽
    y, x = np.unravel_index(int(np.argmax(s)), s.shape)
    near = d > d[y, x] - 1.5
    ys, xs = np.nonzero(near & (np.abs(np.arange(h)[:, None] - y) < 8))
    return float(xs.mean()), float(ys.mean()), max(float(d[y, x]), 13.0) if hair else float(d[y, x])


class Can:
    """기준점이 (ox, oy) 만큼 밀린, 넉넉한 도화지"""
    def __init__(self, a, pad):
        self.p = pad
        self.a = np.zeros((a.shape[0] + pad * 2, a.shape[1] + pad * 2, 4), np.uint8)
        self.body = np.zeros_like(self.a)
        self.body[pad:-pad, pad:-pad] = a

    def shape(self, fn, box, over=True):
        """fn(x, y) → 색 또는 None. 모양 둘레에 1텍셀 외곽선을 두른다"""
        t = np.zeros_like(self.a)
        x0, y0, x1, y1 = [int(round(v)) + self.p for v in box]
        for y in range(max(1, y0), min(t.shape[0] - 1, y1)):
            for x in range(max(1, x0), min(t.shape[1] - 1, x1)):
                c = fn(x - self.p + 0.5, y - self.p + 0.5)
                if c:
                    t[y, x] = rgb(c) + (255,)
        m = t[..., 3] > 0
        e = np.zeros_like(m)
        e[1:] |= m[:-1]; e[:-1] |= m[1:]; e[:, 1:] |= m[:, :-1]; e[:, :-1] |= m[:, 1:]
        t[e & ~m] = rgb(OUT) + (255,)
        dst = self.body if over else self.a
        k = t[..., 3] > 0
        dst[k] = t[k]

    def done(self):
        k = self.body[..., 3] > 0
        self.a[k] = self.body[k]
        return self.a


def decorate(a, what, d, lean, head):
    """d = 방향('' 옆, s, se, ne, n). lean = 몸이 앞으로 누운 정도(대시, 0~1)"""
    cx, cy, r = head
    c = Can(a, 26)
    side = d in ('', 'se', 'ne')
    fwd = {'': 1, 'se': 0.7, 'ne': 0.6, 's': 0, 'n': 0}[d]
    for w in what:
        if w == 'peak':                                    # 뒤로 살짝 젖혀진 뾰족한 두건 끝
            tip, base = cy - r - 12, cy - r + 9           # 두건 뒤에 그려 이음선이 안 보인다
            def f(x, y):
                k = (y - tip) / (base - tip)
                mid = cx - fwd * (5 - 4 * k) - 1
                hw = r * 0.62 * k ** 0.8
                return None if not 0 <= k < 1 or abs(x - mid) > hw else 'b4202a' if x - mid < -hw * 0.25 else '73172d' if x - mid < hw * 0.6 else '3b1725'
            c.shape(f, (cx - r - 8, tip, cx + r, base), over=False)
        elif w == 'witch':                                 # 고깔모자: 챙, 청록 띠, 끝이 뒤로 꺾인 고깔
            by = cy - r * 0.62
            tip = by - 17
            def f(x, y):
                k = (y - tip) / (by - tip)
                bend = -fwd * 7 * max(0, 0.45 - k) / 0.45 if side else 0
                hw = 1.6 + (r * 0.72 - 1.6) * max(0, k) ** 1.1
                if 0 <= k <= 1 and abs(x - cx - bend) < hw:
                    return '477d85' if k > 0.78 else '333941' if x - cx - bend < -hw * 0.2 else '242234'
                q = (x - cx) / (r + 6.5), (y - by) / 3.1
                return ('333941' if y < by else '242234') if q[0] ** 2 + q[1] ** 2 < 1 else None
            c.shape(f, (cx - r - 12, tip, cx + r + 12, by + 5))
        elif w == 'brim':                                  # 역병의의 납작한 챙모자
            by = cy - r * 0.55
            def f(x, y):
                if by - 8 < y < by and abs(x - cx) < r * 0.62:
                    return '796755' if y > by - 2.6 else '333941' if x < cx - r * 0.2 else '1b1b1b'
                q = (x - cx) / (r + 4), (y - by - 0.6) / 2.3
                return ('333941' if y < by + 0.4 else '1b1b1b') if q[0] ** 2 + q[1] ** 2 < 1 else None
            c.shape(f, (cx - r - 8, by - 9, cx + r + 8, by + 5))
        elif w == 'beak' and d not in ('ne', 'n'):         # 뼈색 부리: 옆은 앞으로, 앞모습은 아래로 내려온다
            if d == 's':
                bx, by, L = cx, cy + r * 0.32, 11
                f = lambda x, y: None if not 0 <= (y - by) / L < 1 or abs(x - bx) > 4.4 * (1 - (y - by) / L) + 0.4 else 'e4d2aa' if x < bx else 'c7b08b' if x < bx + 2 else 'a08662'
                c.shape(f, (bx - 6, by, bx + 6, by + L))
            else:
                bx, by, L = cx + r * (0.62 if d == '' else 0.45), cy + r * 0.38, 15 if d == '' else 11
                def f(x, y):
                    k = (x - bx) / L
                    if not 0 <= k < 1:
                        return None
                    mid, hw = by + k * k * 6, 4.6 * (1 - k) + 0.5
                    return None if abs(y - mid) > hw else 'e4d2aa' if y < mid - hw * 0.1 else 'c7b08b' if y < mid + hw * 0.6 else 'a08662'
                c.shape(f, (bx, by - 6, bx + L, by + 13))
                gx, gy = bx - 2.5, by - 3.5                # 둥근 눈알 유리
                c.shape(lambda x, y: ('a6fcdb' if x + y < gx + gy - 1 else '20d6c7') if np.hypot(x - gx, y - gy) < 2.7 else None, (gx - 4, gy - 4, gx + 4, gy + 4))
        elif w == 'tail':                                  # 여우 꼬리: 엉덩이 뒤에서 위로 말려 오르고 끝은 희다
            hx, hy = cx - (r * 0.75 if side else r * 0.6), cy + r + 7
            pts = [(hx - 4 * fwd - 13 * np.sin(t * 1.9), hy + 2 - 25 * t * (1 - 0.45 * lean) + (t < 0.15) * 1.0, 3.2 + 4.3 * np.sin(min(1, t * 1.12) * 3.05)) for t in np.linspace(0, 1, 22)]
            def f(x, y):
                best = None
                for i, (px, py, pr) in enumerate(pts):
                    q = np.hypot(x - px, y - py)
                    if q < pr:
                        t = i / 21
                        best = ('fef3c0' if x < px else 'e4d2aa') if t > 0.7 else 'f9a31b' if x < px - pr * 0.3 else 'fa6a0a' if x < px + pr * 0.5 else 'bb7547'
                return best
            c.shape(f, (hx - 34, hy - 36, hx + 10, hy + 10), over=d in ('n', 'ne'))
        elif w == 'key':                                   # 등에 꽂힌 태엽: 고리 둘 달린 금 열쇠
            kx, ky = cx - (r + 7 if side else 0), cy + r * (0.72 if side else 1.05)
            def f(x, y):
                if side and kx + 3 < x < cx - r * 0.45 and abs(y - ky) < 1.6:
                    return 'dba463'
                for s in (-1, 1):
                    q = np.hypot((x - kx) * (1.25 if side else 1), y - ky - s * 5.6) if side else np.hypot(x - kx - s * 5.6, (y - ky) * 1.25)
                    if 1.9 < q < 5.4:
                        return 'fef3c0' if q > 3.6 and x + y < kx + ky + s * 5.6 - 1 else 'ffd541' if q > 2.8 else 'bb7547'
                return 'ffd541' if abs(x - kx) < 2.2 and abs(y - ky) < 2.2 else None
            if d != 's':
                c.shape(f, (kx - 12, ky - 13, cx, ky + 13), over=True) if side else c.shape(f, (kx - 13, ky - 8, kx + 13, ky + 8))
    return c.done(), 26


def paint(a, lut):
    o = a.copy()
    for k, v in lut.items():
        q = rgb(k)
        m = (a[..., 3] > 0) & (a[..., 0] == q[0]) & (a[..., 1] == q[1]) & (a[..., 2] == q[2])
        o[m, :3] = rgb(v)
    return o


def make(name, frame, dst):
    """name = 바탕 애니메이션 이름에서 prefix 를 뗀 것('atk1_se'). frame = (그림, 기준점 x, y, k). 새 프레임을 돌려준다"""
    img, ax, ay, k = frame[0], frame[1], frame[2], frame[3] if len(frame) > 3 else 1
    _, lut, what = HEROES[dst]
    d = name.rsplit('_', 1)[1] if '_' in name else ''
    a = np.asarray(img.convert('RGBA')).copy()
    a[a[..., 3] > 0, 3] = 255
    if what == ['bow']:
        a, p = crossbow(a); o = paint(a, lut)
        ys, xs = np.nonzero(o[..., 3]); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        return Image.fromarray(o[y0:y1, x0:x1], 'RGBA'), ax + (p - x0) * k, ay + (p - y0) * k, k
    lean = 1.0 if name == 'dash' else 0.4 if name.startswith('run') else 0.0
    head = head_of(a, HEROES[dst][0] == '')
    o, p = decorate(paint(a, lut), what if name != 'death' else [w for w in what if w not in ('tail', 'key')], d, lean, head)
    ys, xs = np.nonzero(o[..., 3])
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    return Image.fromarray(o[y0:y1, x0:x1], 'RGBA'), ax + (p - x0) * k, ay + (p - y0) * k, k


def shoot(name, frames, dst):
    """쏘는 여섯 칸"""
    src, i = SHOOT[name]; img, ax, ay, k = make(name, frames[i], dst); d = AIM[name.partition('_')[2]]
    return [(img, ax + d[0] * v * k, ay + d[1] * v * k, k) for v in KICK]
