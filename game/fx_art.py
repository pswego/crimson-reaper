"""이펙트 도형: 베기, 섬광, 폭발, 먼지, 피, 고리, 기술 이펙트를 텍셀 위에 바로 짠다.
예전에는 붓으로 그린 시트(vfx.png, fx_skills.png)를 줄여 썼는데 가장자리가 너덜거리고 시트마다 결이 달랐다(블라인드 그림 심사 2026-12-30).
여기서는 모든 이펙트가 같은 규칙을 따른다: 색은 셋이나 넷, 가장자리는 또렷하게, 다 쓴 칸은 흐려지지 않고 얇아지거나 끊긴다.
칸 수와 크기(월드 단위)는 예전 것과 같아서 게임 코드는 그대로다. build.py 가 make(이름, 배율) 을 부른다"""
import numpy as np

PX = 1.6
RED = ('73172d', 'b4202a', 'df3e23', 'ffffff')          # 어두운 테, 중간, 밝은 면, 속
FIRE = ('73172d', 'df3e23', 'fa6a0a', 'ffd541', 'ffffff')
DUST = ('5a4e44', '796755', 'a08662', 'c7b08b')
BLOOD = ('3b1725', '73172d', 'b4202a', 'df3e23')


class Cv:
    """월드 좌표 (0, 0) 이 기준점인 텍셀 판. b: 크기 배율"""
    def __init__(s, x0, y0, x1, y1, b):
        s.u = PX / b
        s.i0, s.j0 = int(np.floor(x0 / s.u)) - 2, int(np.floor(y0 / s.u)) - 2
        s.w, s.h = int(np.ceil(x1 / s.u)) + 3 - s.i0, int(np.ceil(y1 / s.u)) + 3 - s.j0
        s.x = ((np.arange(s.w) + s.i0 + 0.5) * s.u)[None, :].repeat(s.h, 0)
        s.y = ((np.arange(s.h) + s.j0 + 0.5) * s.u)[:, None].repeat(s.w, 1)
        s.a = np.full((s.h, s.w), -1)

    def put(s, m, c):
        s.a[m] = c

    def disc(s, x, y, r, c, sy=1.0):
        s.put((s.x - x) ** 2 + ((s.y - y) / sy) ** 2 < r * r, c)

    def stick(s, x0, y0, x1, y1, r0, r1, c):
        """굵기가 r0 에서 r1 로 바뀌는 막대"""
        dx, dy = x1 - x0, y1 - y0; L = dx * dx + dy * dy or 1
        t = np.clip(((s.x - x0) * dx + (s.y - y0) * dy) / L, 0, 1)
        s.put(np.hypot(s.x - x0 - dx * t, s.y - y0 - dy * t) < r0 + (r1 - r0) * t, c)

    def done(s, cols):
        m = s.a >= 0
        if not m.any():
            return np.zeros((1, 1, 4), np.uint8), 0, 0
        ys, xs = np.nonzero(m); t, l, b, r = ys.min(), xs.min(), ys.max() + 1, xs.max() + 1
        pal = np.array([[int(c[i:i + 2], 16) for i in (0, 2, 4)] for c in cols], np.uint8)
        out = np.zeros((b - t, r - l, 4), np.uint8); q = s.a[t:b, l:r]
        out[q >= 0, :3] = pal[q[q >= 0]]; out[q >= 0, 3] = 255
        return out, -(s.i0 + l), -(s.j0 + t)


def crescent(c, cx, cy, rx, ry, a0, a1, t0, t1, W, comb=0.0, hot=1.0, seed=1):
    """휘두른 자국. a0 → a1(도)로 도는 타원 띠, t0(꼬리)부터 t1(날)까지. W: 가장 두꺼운 곳(반지름의 몇 배).
    comb: 꼬리와 안쪽이 결을 따라 몇 가닥으로 갈라지는 정도(0 이면 매끈한 초승달)"""
    q = np.hypot((c.x - cx) / rx, (c.y - cy) / ry)
    th = np.degrees(np.arctan2((c.y - cy) / ry, (c.x - cx) / rx))
    lo, hi = min(a0, a1), max(a0, a1)
    th = (th - lo) % 360 + lo
    k = (th - a0) / (a1 - a0)                               # 0 처음, 1 끝
    t = (k - t0) / max(t1 - t0, 1e-6)
    tc = np.clip(t, 0, 1)
    w = W * np.minimum((tc * 1.12) ** 0.8, np.sqrt(np.clip((1 - tc) / 0.13, 0, 1)))
    d = (1 - q) / np.maximum(w, 1e-6)                       # 0 바깥 가장자리, 1 안쪽
    ok = (th <= hi) & (t > 0) & (t < 1) & (d > 0) & (d < 1)
    if comb:                                                # 가닥마다 꼬리가 시작하는 곳이 다르다. 굵은 가닥과 가는 가닥이 섞인다
        g = np.random.default_rng(seed); e = np.cumsum(g.uniform(0.07, 0.24, 9)); st = g.permutation(np.linspace(0, 1, 9)) ** 1.2
        n = np.clip(np.searchsorted(e, d), 0, 8); mid = (e - np.diff(e, prepend=0) / 2)[n]; hw = (np.diff(e, prepend=0) / 2)[n]
        s0 = st[n] * comb * np.where(d < 0.1, 0.5, 1)
        ok &= np.abs(d - mid) < hw * np.clip((tc - s0) / 0.16, 0, 1.01)
    c.put(ok, 0)
    c.put(ok & (d < 0.84), 1)
    c.put(ok & (d < 0.66) & (tc > 0.08), 2)
    c.put(ok & (d < 0.46) & (d > 0.06) & (tc > 1 - 0.78 * hot), 3)


def star(c, x, y, R, rot=0.0, thin=0.17):
    for k, g in ((0, 1.0), (2, 0.78), (3, 0.52)):
        d = np.hypot(c.x - x, c.y - y); a = np.arctan2(c.y - y, c.x - x) / (np.pi / 4) - rot
        n = np.round(a); L = np.where(n % 2 == 0, R, R * 0.58) * (0.6 + 0.4 * g); off = np.abs(a - n) * np.pi / 4 * d
        c.put((d < L) & (off < (1 - d / L) * R * thin * g * 1.5), k)


def shards(c, R0, R1, n, r, rot=0.0, sy=1.0, k=(1, 3)):
    for i in range(n):
        a = (i + rot) / n * 2 * np.pi; g = 1 if i % 2 else 0.8
        p = [(np.cos(a) * R * g, np.sin(a) * R * g * sy) for R in (R0, R1)]
        c.stick(*p[0], *p[1], 0.3, r, k[0]); c.stick(*p[0], *p[1], 0.1, r * 0.45, k[1])


def puff(c, blobs, cols, eat=0.0, sy=1.0, light=(-0.4, -0.45)):
    """겹친 연기 덩이: 테, 면, 왼쪽 위의 밝은 면. eat: 안쪽(가운데 쪽)부터 파먹혀 초승달로 남는 정도"""
    t = Cv.__new__(Cv); t.__dict__.update(c.__dict__); t.a = np.full_like(c.a, -1)
    for k, g in zip(cols, (1.0, 0.78, 0.46)):
        for x, y, r in blobs:
            q = r * g; o = r - q
            if q > 0.8: t.disc(x + light[0] * o, y + light[1] * o, q, k)
    if eat:
        for x, y, r in blobs:
            n = np.hypot(x, y) or 1; f = r * (1.5 - 1.05 * eat)
            t.disc(x - x / n * f, y - y / n * f - r * 0.25 * eat, r * (0.62 + 0.4 * eat), -1)
    m = t.a >= 0; c.a[m] = t.a[m]


def lobes(n, R, r, rot, seed, sy=1.0, up=0.0):
    g = np.random.default_rng(seed); a = (np.arange(n) + rot + g.uniform(-0.28, 0.28, n)) / n * 2 * np.pi
    q = g.uniform(0.62, 1.3, n)                             # 큰 덩이와 작은 덩이. 작은 것이 더 멀리 간다
    return sorted([(np.cos(b) * R * (1.25 - 0.25 * k), np.sin(b) * R * sy * (1.25 - 0.25 * k) - up, r * k) for b, k in zip(a, q)], key=lambda z: z[1])


def tongues(c, n, R, h, w, seed, cols, sy=0.6, up=0.0):
    """위로 말려 오르는 불꽃 혀"""
    g = np.random.default_rng(seed); L = []
    for i in range(n):
        a = (i + g.uniform(0.2, 0.8)) / n * 2 * np.pi; L.append((np.cos(a) * R, np.sin(a) * R * sy - up, h * g.uniform(0.6, 1.25), g.uniform(-0.5, 0.5), w * g.uniform(0.7, 1.2)))
    for k, z in zip(cols, (1.0, 0.7, 0.4)):
        for x, y, hh, b, ww in L:
            for j in range(9):
                v = j / 8; c.disc(x + np.sin(v * 2.6 + b * 4) * hh * 0.16 + x * v * 0.1, y - v * hh * (0.55 + 0.45 * z), max(0.1, ww * z * (1 - v) ** 0.8), k)


def drops(c, f, seed, n=17):
    """맞은 쪽(왼쪽)에서 오른쪽으로 뿜는 피. 방울마다 뒤로 가늘어지는 꼬리, 처음 두 칸은 한 덩이로 붙어 있다"""
    g = np.random.default_rng(seed); q = []
    for i in range(n):
        a = np.radians(g.uniform(-62, 62)); sp = g.uniform(38, 108); s = g.uniform(2.6, 8.2) * (1 if f < 3 else 0.72 if f == 3 else 0.48)
        d = [0.36, 0.66, 0.88, 1.0, 1.06][f] * sp; e = max(0, d - [40, 62, 30, 13, 5][f] * sp / 70)
        q.append((np.cos(a) * e - 24, np.sin(a) * e * 0.72 + [0, 0, 0, 2, 9][f], np.cos(a) * d - 24, np.sin(a) * d * 0.72 + [0, 0, 1, 5, 12][f], s, i))
    b = (2.6, 2.2, 0.5, 0.4, 0.4)[f]
    for x0, y0, x, y, s, i in q: c.stick(x0, y0, x, y, b, s, 0)
    for x0, y0, x, y, s, i in q: c.stick(x0, y0, x, y, b * 0.5, s * 0.72, 1)
    for x0, y0, x, y, s, i in q:
        if i % 3 == 0 and f < 4: c.stick(x0 * 0.3 + x * 0.7, y0 * 0.3 + y * 0.7 - s * 0.2, x, y - s * 0.2, 0.3, s * 0.42, 2)
        if s > 4.6 and f < 4: c.disc(x - s * 0.22, y - s * 0.3, s * 0.26, 3)


# 번개: 길게 내려오고 짧게 되꺾인다. 마디를 가로로 잘라 모서리가 선다(둥근 막대로 이으면 소시지처럼 보였다)
ZIG = [((9, -102), (-7, -66)), ((1, -70), (-9, -38)), ((1, -42), (-5, -17)), ((3, -21), (0, 0))]
def zig(c, w, side, k, col, fork=0):
    for i, ((xa, ya), (xb, yb)) in enumerate(ZIG):
        t = np.clip((c.y - ya) / (yb - ya), 0, 1); h = w * (1.05 - 0.22 * i) * (1 - 0.35 * t * (i % 2 == 0)) * (1 - 0.75 * t * (i == 3))
        c.put((c.y >= ya) & (c.y <= yb) & (np.abs(c.x * side - xa - (xb - xa) * t) < h * k), col)
    if fork:                                                # 가지 하나
        t = np.clip((c.y + 58) / 26, 0, 1); c.put((c.y >= -58) & (c.y <= -32) & (np.abs(c.x * side - 2 - 17 * t) < w * 0.42 * (1 - 0.8 * t) * k), col)


def frames(nm, b):
    H = 5 if nm.startswith('fx') else 6
    for f in range(H):
        c = Cv(-120, -120, 120, 120, b)
        if nm in ('fx_slashH', 'fx_slashU', 'fx_slashX'):
            cx, cy, rx, ry, a0, a1, W = {'fx_slashH': (-6, 2, 92, 34, 178, -42, 0.42), 'fx_slashU': (-14, 4, 88, 74, 150, -84, 0.3), 'fx_slashX': (-6, 0, 96, 84, -96, 138, 0.36)}[nm]
            t0, t1, w, comb = [(0, .44, .8, .3), (.03, .86, 1.05, .4), (.12, 1, 1.05, .5), (.34, 1, .8, .8), (.6, 1, .42, .95)][f]
            crescent(c, cx, cy, rx, ry, a0, a1, t0, t1, W * w, comb, (1, 1, 1, .7, .35)[f], 3 if nm[-1] == 'H' else 8)
            g = np.random.default_rng(f)
            for i in range((0, 3, 5, 5, 3)[f]):             # 날이 지나간 쪽으로 튀는 부스러기
                k = np.radians(a0 + (a1 - a0) * (t1 - g.uniform(0, .5))); r = 1.03 + g.uniform(0, .1) * f; x, y = cx + np.cos(k) * rx * r, cy + np.sin(k) * ry * r
                dx, dy = -np.sin(k) * np.sign(a1 - a0), np.cos(k) * np.sign(a1 - a0); l = g.uniform(4, 10) * (1 - f * 0.12); c.stick(x - dx * l, y - dy * l, x, y, 0.3, 1.7, 2 if i % 2 else 1)
        elif nm == 'fx_spark':
            if f < 3: star(c, 0, 0, (30, 66, 78)[f], (0, 0, 0.5)[f], (.2, .17, .12)[f])
            else: shards(c, (34, 58)[f - 3], (70, 80)[f - 3], 8, (4.5, 2.6)[f - 3], 0.5)
        elif nm in ('fx_burst', 'sk_boom'):
            big = nm == 'fx_burst'; R = 76 if big else 50; sy = 1.0 if big else 0.68; k = f / (H - 1)
            if f == 0: star(c, 0, 0, R * 0.85, 0, 0.3)
            elif not big:
                h = (0, 30, 40, 40, 30, 16)[f]; g = (0, .34, .5, .62, .7, .78)[f]; w = (0, 16, 16, 12, 8, 4)[f]
                tongues(c, (0, 7, 9, 9, 8, 6)[f], R * g, h, w, 5 + f, ((1, 2, 3), (1, 2, 3), (1, 2, 3), (0, 1, 2), (0, 0, 1))[f - 1], 0.45, -8)
                if f < 3: c.disc(0, 4, R * (0, .5, .36)[f], 3, 0.7); c.disc(0, 4, R * (0, .36, .2)[f], 4, 0.7)
                c.put(c.y > 30, -1)
            elif f == 1: puff(c, lobes(9, R * 0.4, R * 0.36, 0.2, 3), (0, 1, 2)); star(c, 0, 0, R * 0.62, 0.5, 0.34)
            elif f == 2: puff(c, lobes(10, R * 0.62, R * 0.32, 0.5, 5), (0, 1, 2), 0.25); shards(c, R * 0.2, R * 0.95, 7, 3.4, 0.3, 1, (2, 3))
            elif f == 3: puff(c, lobes(9, R * 0.78, R * 0.29, 0.3, 6), (0, 1, 2), 0.75)
            else: puff(c, lobes(8, R * 0.86, R * 0.19, 0.1, 9, 1, 6), (0, 0, 1), 1.0)
        elif nm == 'fx_dust':
            g = np.random.default_rng(4); r = (12, 17, 19, 15, 9)[f]; L = []
            for s in (1, 1, 1, 1, -1, -1):
                d = g.uniform(8, 62) * (0.5 + 0.16 * f) * s; q = r * g.uniform(0.5, 1.2); L.append((d, -q * 0.75 - f * 3.4 * g.uniform(0.3, 1.5), q))
            puff(c, L, (0, 1, 2) if f < 3 else (0, 1, 1), (0, 0, .2, .6, .95)[f])
            for i in range(5): d = g.uniform(30, 78) * (0.5 + .15 * f) * (1 if i % 3 else -1); c.disc(d, -g.uniform(2, 26) - f * 3, 1.8 - f * 0.2, 2)
            c.put(c.y > 0, -1)
        elif nm == 'fx_blood':
            drops(c, f, 11)
        elif nm == 'fx_ring':
            R = (42, 60, 70, 75, 78)[f]; w = (18, 16, 12, 8, 5)[f]; q = np.hypot(c.x, c.y / 0.38); d = R - q; W = w
            gap = (np.floor((np.arctan2(c.y / 0.38, c.x) / np.pi + 1) * 9 + 0.3) % 3 == 0) if f > 2 else np.zeros_like(q, bool)
            ok = (d > 0) & (d < W) & ~gap
            c.put(ok, 1); c.put(ok & (d > W * 0.7), 0); c.put(ok & (d < W * 0.55) & (d > W * 0.12), 3 if f < 3 else 2)
        elif nm == 'sk_wave':
            j = f % 2; crescent(c, -26, 0, 82, 30 + 2 * j, 118, -118, 0, 1, 0.42)
            m = (c.x - 14) ** 2 / (60 ** 2) + (c.y / (27 + j)) ** 2; ed = (m < 1) & (c.x > 4); inner = (c.x + 8) ** 2 / (56 ** 2) + (c.y / 25) ** 2 < 1
            c.a[:] = -1; body = ed & ~inner; c.put(body, 1); c.put(body & ((c.x - 11) ** 2 / (60 ** 2) + (c.y / (24 + j)) ** 2 < 1), 3); c.put(body & ((c.x + 3) ** 2 / (56 ** 2) + (c.y / 25) ** 2 < 1), 2)
            for i, (y, l) in enumerate(((-15, 30), (-3, 44), (9, 36), (17, 22))): s = ((f + i * 2) % 6) * 5; c.stick(-l - s * 0.4, y, 12 - s, y, 0.3, 2.0, 1 if i % 2 else 2)
        elif nm == 'sk_bolt':
            w = (2, 4, 6, 7.5, 4.5, 1.8)[f]
            for k, g in ((1, 1.0), (3, 0.5)): zig(c, w, 1 if f in (0, 2, 3) else -1, g, k, 1 < f < 5)
            if 0 < f < 5: r = (0, 18, 30, 38, 26)[f]; [c.stick(0, -2, np.cos(a) * r, -abs(np.sin(a)) * r * 0.6 - 1, w * 0.5, 0.5, 2) for a in np.radians((8, 38, 70, 110, 142, 172))]; c.disc(0, -2, w * 0.8, 3, 0.6)
            c.put(c.y > 0, -1)
        elif nm == 'sk_pool':
            a = np.arctan2(c.y / 0.33, c.x); e = 1 + 0.05 * np.sin(a * 5 + f * 1.05) + 0.03 * np.sin(a * 8 - f * 2.1); q = np.hypot(c.x, c.y / 0.33) / (52 * e)
            c.put(q < 1, 1); c.put(q < 0.9, 0); c.put((q < 0.9) & (np.hypot(c.x + 6, (c.y + 2) / 0.33) < 36 * e), 1)
            for i, (x, y) in enumerate(((-24, 3), (15, -5), (30, 5), (-6, 8), (-34, -4))): r = ((f + i * 2) % 6) * 1.15; r > 1 and (c.disc(x, y, r, 3 if r > 5 else 2, 0.7), r > 3 and c.disc(x, y, r - 1.7, 0, 0.7))
        elif nm == 'sk_scythe':
            r0 = f * 30
            for s in (0, 180): crescent(c, 0, 0, 54, 33, r0 + s - 128, r0 + s, 0, 1, 0.4, 0.5)
        cols = FIRE if nm == 'sk_boom' else DUST if nm == 'fx_dust' else BLOOD if nm in ('fx_blood', 'sk_pool') else RED
        yield c.done(cols)


NAMES = ('fx_slashH', 'fx_slashU', 'fx_slashX', 'fx_spark', 'fx_burst', 'fx_dust', 'fx_blood', 'fx_ring', 'sk_wave', 'sk_bolt', 'sk_boom', 'sk_pool', 'sk_scythe')
