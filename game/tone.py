"""옷·털·갑옷처럼 넓은 면의 명암을 다시 매긴다(build.py 가 묶기 직전에 부른다).

큰 그림을 줄이면 천 안쪽에 뜻 없는 색 조각이 남는다(블라인드 그림 판정 2026-12-30 이 가장 많이 짚은 것). 그래서 면마다
색을 셋으로 정해 두고, 어느 색이 될지는 덩어리의 모양(위와 앞에서 오는 빛)과 원래 그림의 큰 명암으로만 정한다.
"""
import numpy as np
from PIL import Image

OUT = '060608'
N8 = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
N4 = [(-1, 0), (1, 0), (0, -1), (0, 1)]


def _rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def _shift(a, dy, dx, fill):
    h, w = a.shape
    b = np.full((h + 2, w + 2), fill, a.dtype); b[1:-1, 1:-1] = a
    return b[1 + dy:h + 1 + dy, 1 + dx:w + 1 + dx]


def _parts(m, nb=N4):
    """이어진 덩어리 번호(없으면 0)와 크기. 작은 번호가 퍼져 나가는 방식"""
    h, w = m.shape
    lab = np.where(m, np.arange(1, h * w + 1).reshape(h, w), 0)
    while True:
        new = lab
        for dy, dx in nb:
            new = np.maximum(new, np.where(m, _shift(new, dy, dx, 0), 0))
        if (new == lab).all():
            break
        lab = new
    size = np.bincount(lab.ravel(), minlength=h * w + 1); size[0] = 0
    return lab, size[lab]


def _blur(a, s):
    r = int(np.ceil(s * 2.5)); k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s)); k /= k.sum()
    p = np.pad(a, r)
    p = np.apply_along_axis(lambda v: np.convolve(v, k, 'same'), 0, p)
    p = np.apply_along_axis(lambda v: np.convolve(v, k, 'same'), 1, p)
    return p[r:-r, r:-r]


def _code(a, on):
    return np.where(on, (a[..., 0].astype(int) << 16) | (a[..., 1].astype(int) << 8) | a[..., 2], -1)


def reshade(img, groups):
    """groups: 차례대로 칠할 면. {from: 이 면이 쓰던 색들, to: [어두운, 가운데, 밝은], keep: 삼키지 않을 색,
    big: 이보다 작은 덩어리는 다음 면에 넘긴다, eat: 면 안에 박힌 이만한 조각까지 면에 넣는다, cut: 두 경계, src: 원래 명암을 얼마나 볼지,
    rim: 위쪽 가장자리 한 칸을 밝은 색으로}"""
    a = np.array(img.convert('RGBA')); on = a[..., 3] > 0
    if not on.any():
        return img
    H = lambda hs: [int(h, 16) for h in hs]
    code = _code(a, on); lum0 = a[..., :3] @ np.array([0.3, 0.59, 0.11])
    line = code == int(OUT, 16)
    ring = line & np.any([~_shift(on, *d, False) for d in N8], axis=0)
    inner = line & ~ring
    _, ls = _parts(inner, N8)
    speck = inner & (ls < 6)                                                # 안쪽의 짧은 검은 점은 선이 아니라 얼룩이다
    done = np.zeros_like(on)
    dark = on & (lum0 < 45)
    def holes(k):                                                           # 눈과 입: 사방 다섯 칸의 반 가까이가 얼굴 색인 어두운 칸
        p = np.pad(k.astype(int), 2); h, w = k.shape
        return dark & (sum(p[2 + y:2 + y + h, 2 + x:2 + x + w] for y in range(-2, 3) for x in range(-2, 3)) >= 10)
    for g in groups:
        keep = np.isin(code, H(g.get('keep', []))) | done
        eye = holes(np.isin(code, H(g.get('face', [])))) if g.get('face') else np.zeros_like(on)
        m = np.isin(code, H(g['from'])) & ~done & ~eye
        if g.get('big'):
            _, sz = _parts(m, N8); m &= sz >= g['big']
        else:
            nk = sum(_shift(np.isin(code, H(g.get('keep', []))), *d, False).astype(int) for d in N8)
            m |= speck & ~done & ~eye & (nk < 3)                                  # 얼굴 안의 눈은 얼룩이 아니다
        for _ in range(2):                                                  # 면 안에 박힌 다른 색 조각
            other = on & ~m & ~line & ~keep & ~eye
            lab, sz = _parts(other)
            near = sum(_shift(m, *d, False).astype(int) for d in N8)
            for v in np.unique(lab[other & (sz <= g.get('eat', 4))]):
                p = lab == v
                if near[p].mean() >= 2.6:
                    m |= p
        lab, sz = _parts(m)
        if keep.any():                                                      # 얼굴 안의 눈처럼 다른 면에 둘러싸인 작은 조각은 건드리지 않는다
            nk = sum(_shift(keep & ~done, *d, False).astype(int) for d in N8)
            for v in np.unique(lab[m & (sz <= 9)]):
                p = lab == v
                if nk[p].mean() >= 2:
                    m &= ~p
        tone = np.full(m.shape, -1)
        for v in np.unique(lab[m]):
            p = (lab == v) & m; n = int(p.sum())
            if n < 3:
                tone[p] = 0; continue
            f = p.astype(float); s = min(3.2, max(1.2, n ** 0.5 / 3))
            gy, gx = np.gradient(_blur(f, s))
            light = (gy * 0.9 + gx * -0.35) / (np.abs(gy).max() + np.abs(gx).max() + 1e-6) * 2.2   # 위(와 살짝 앞)에서 온다
            lo = _blur(np.where(p, lum0, 0), g.get('soft', 1.4)) / (_blur(f, g.get('soft', 1.4)) + 1e-6)
            d = lo[p]; src = (lo - d.mean()) / (d.std() + 4)
            tone[p] = np.digitize((light + g.get('src', 0.5) * src)[p], g.get('cut', (-0.35, 0.55)))
        for _ in range(3):                                                  # 경계를 고르게: 이웃 여덟 가운데 많은 쪽
            cnt = np.stack([sum((_shift(tone, *d, -1) == t).astype(int) for d in N8) + (tone == t) * 2 for t in range(3)], -1)
            tone = np.where(m, cnt.argmax(-1), -1)
        for t in (0, 2):                                                    # 몇 칸 안 되는 조각은 가운데 색으로
            _, ts = _parts(tone == t); tone = np.where((tone == t) & (ts < g.get('min', 6)), 1, tone)
        if g.get('rim'):                                                    # 위를 보는 가장자리에 빛 한 줄. 두 칸이 넘게 이어진 곳만
            up = (tone == 1) & _shift(ring, -1, 0, False)
            _, us = _parts(up, N8); tone = np.where(up & (us >= 3), 2, tone)
        for t in range(3):
            a[tone == t, :3] = _rgb(g['to'][t])
        done |= m; code = _code(a, on)
    return Image.fromarray(a)


_s = str.split
# 인물과 몬스터마다 칠할 면. 이름은 atlas 의 앞머리(사신은 앞머리가 없다: rp)
SPEC = {
    'rp': [
        dict(to=_s('8b93af b3b9d1 dae0ea'), **{'from': _s('6d758d 8b93af b3b9d1 dae0ea')}, keep=_s('b4202a df3e23 fad6b8'), big=30, src=2.6, soft=1.0, cut=(-1.5, 0.75), eat=2, min=4),   # 머리
        dict(to=_s('422433 73172d 73172d'), **{'from': _s('422433 73172d b4202a')}, keep=['dae0ea'], big=14, eat=3),                                                     # 망토 안감
        dict(to=_s('141013 242234 4a5462'), **{'from': _s('141013 1b1b1b 242234 333941 4a5462 422433 73172d')}, keep=_s('b4202a df3e23 dae0ea b3b9d1 fad6b8 8b93af'), face=_s('dae0ea b3b9d1 fad6b8'), cut=(-0.4, 0.75), rim=1, min=5)],
    'bz': [
        dict(to=_s('322b28 5a4e44 796755'), **{'from': _s('5a4e44 423934 322b28 221c1a 141013 796755')}, keep=_s('b4b4b4 858585 df3e23 b4202a fad6b8 e9b5a3 73172d 422433'), cut=(-0.2, 0.8), rim=1, eat=6)],
    'dn': [
        dict(to=_s('141013 272727 3d3d3d'), **{'from': _s('272727 1b1b1b 3d3d3d 141013 322b28 796755 5a4e44 4a5462')}, keep=_s('73172d b4202a df3e23 dae0ea e9b5a3 b4b4b4 858585 3b1725 5b3138'), cut=(-0.3, 0.7), rim=1)],
    'nw': [
        dict(to=_s('333941 4a5462 6d758d'), **{'from': _s('333941 4a5462 242234 141013 1b1b1b')}, keep=_s('ffd541 f9a31b fa6a0a fef3c0 6d758d 8b93af b3b9d1 71413b 5b3138 dae0ea'), cut=(-0.3, 0.9), rim=1)],
    'ex': [
        dict(to=_s('3b1725 73172d b4202a'), **{'from': _s('73172d 422433 3b1725')}, keep=_s('ffd541 8b93af b3b9d1 dae0ea 5d5d5d a08662'), cut=(-0.5, 9), rim=1)],
    'wt': [
        dict(to=_s('422433 5b3138 71413b'), **{'from': _s('5b3138 422433 71413b')}, keep=_s('b4202a 73172d fad6b8 c7b08b'), big=12, cut=(-0.4, 0.6), src=0.9),                  # 머리
        dict(to=_s('141013 242234 333941'), **{'from': _s('242234 141013 1b1b1b 3d3d3d')}, keep=_s('477d85 5d5d5d fad6b8 c7b08b b4202a 73172d'), cut=(-0.4, 0.6), rim=1)],
    'pd': [
        dict(to=_s('221c1a 423934 5a4e44'), **{'from': _s('272727 322b28 221c1a 141013 423934 5a4e44 1b1b1b 477d85')}, keep=_s('20d6c7 e4d2aa c7b08b b4b4b4 858585'), cut=(-0.3, 0.45), rim=1, eat=6)],
    'bat': [
        dict(to=_s('3b1725 73172d 73172d'), **{'from': _s('422433 3b1725 73172d 8e5252')}, keep=['df3e23'], big=8, cut=(-0.5, 0.9)),                                            # 날개
        dict(to=_s('1b1b1b 3d3d3d 5d5d5d'), **{'from': _s('272727 221c1a 141013 333941 422433 3b1725')}, keep=_s('df3e23 73172d'), cut=(-0.2, 0.7), rim=1, eat=6)],
    'brute': [
        dict(to=_s('5b3138 71413b 8e5252'), **{'from': _s('71413b 5b3138 8e5252')}, keep=_s('c7b08b e4d2aa b4202a df3e23'), big=20, cut=(-0.55, 0.9), rim=1, eat=8, min=12),
        dict(to=_s('3b1725 422433 5b3138'), **{'from': _s('422433 3b1725')}, keep=_s('c7b08b e4d2aa b4202a df3e23 71413b'), big=20, cut=(-0.4, 0.8), rim=1, eat=8, min=10)],
    'knight': [
        dict(to=_s('3b1725 73172d 73172d'), **{'from': _s('73172d 3b1725')}, keep=['b4202a'], big=40, cut=(-0.5, 9), src=0.8, min=12),                                             # 망토
        dict(to=_s('221c1a 423934 5a4e44'), **{'from': _s('423934 322b28 221c1a 141013 3b1725 73172d')}, keep=_s('b4202a df3e23 5d5d5d 858585 b4b4b4'), cut=(-0.9, 1.1), src=2.0, soft=0.9, rim=1, eat=8, min=5)],
}
REAPER = {a + d for a in ('run', 'idle', 'hurt', 'death', 'dash', 'charge', 'atk1', 'atk2', 'atk3', 'spc') for d in ('', '_s', '_se', '_ne', '_n')}


def drop_bits(img, n=12):
    """몸에서 떨어져 나간 몇 칸짜리 조각을 지운다"""
    a = np.array(img); on = a[..., 3] > 0; _, sz = _parts(on, N8)
    a[on & (sz <= n)] = 0
    return Image.fromarray(a)


# 테를 한 텍셀로 맞출 그림의 앞머리
THIN = set('bz dn kn nw ex wt gb pd dl gk ghoulG bat batX brute bruteG skull knight knightC knightF knightP knightG golem'.split())


def thin_ring(img):
    """두 텍셀 두께로 두른 검은 테를 한 텍셀로 깎는다: 모든 그림이 같은 굵기의 선을 쓰게"""
    a = np.array(img.convert('RGBA'))
    for _ in range(2):
        on = a[..., 3] > 0; line = _code(a, on) == int(OUT, 16)
        edge = on & np.any([~_shift(on, *d, False) for d in N4], axis=0)
        inner = on & ~edge
        bad = edge & ~line
        cut = edge & line
        for d in N8:                                                        # 안쪽 이웃이 하나라도 검지 않으면 그 자리의 테는 남긴다
            cut &= ~(_shift(inner, *d, False) & ~_shift(line, *d, False))
        cut &= np.any([_shift(inner & line, *d, False) for d in N8], axis=0)
        if cut.sum() < 6 or bad.sum() > edge.sum() * 0.3:
            break
        a[cut] = 0
    return Image.fromarray(a)


SKIN, SKIN_LO, EYE, EYE_LO, LASH = 'fad6b8', 'e9b5a3', 'b4202a', '73172d', '141013'


# 저절로 못 찾는 칸의 눈 자리(그림 안의 텍셀). None 은 팔에 가려 얼굴이 안 보이는 칸
EYE_AT = {('run', 0): (52, 21), ('run', 1): (47, 20), ('run', 3): (43, 21), ('run', 6): (49, 20), ('run', 7): (52, 19), ('atk2', 0): (43, 23), ('atk2', 1): (38, 22), ('atk3', 0): (48, 21),
          ('atk3', 2): (49, 22), ('atk3', 5): (49, 22), ('dash', 0): (56, 20), ('dash', 1): (61, 20), ('dash', 2): (60, 21), ('charge', 1): (43, 23), ('charge', 2): None, ('charge', 3): (37, 25),
          ('spc', 1): None, ('spc', 4): (55, 24), ('hurt', 2): (30, 24), ('death', 3): (43, 25)}


def reaper_face(img, side, at=0):
    out = _reaper_face(img, side, at)
    return clean_reaper(out) if side else out


def clean_reaper(img):
    """옆얼굴에 남은 얼룩(눈 밑의 회색, 볼을 가르는 검은 줄)과, 망토 안감에서 떨어져 나온 붉은 점을 지운다. 칸마다 자리가 달라 움직이면 깜박였다"""
    a = np.array(img.convert('RGBA')); on = a[..., 3] > 0; h, w = on.shape
    code = _code(a, on); hx = lambda *c: np.isin(code, [int(x, 16) for x in c]) & on
    ring = on & np.any([~_shift(on, *d, False) for d in N8], axis=0)
    skin = hx(SKIN, SKIN_LO); eye = hx(EYE)
    y1 = -1
    if skin.any() and eye.any():
        sy, sx = np.nonzero(skin); y1 = sy.max(); ey = np.nonzero(eye & (np.arange(h)[:, None] <= y1 + 1) & (np.arange(h)[:, None] >= sy.min() - 2))[0]
        ey = ey.min() if len(ey) else sy.min()
        lash = hx(LASH, EYE_LO, EYE) & (np.arange(h)[:, None] <= ey + 1)
        for y in range(ey, y1 + 1):
            xs = np.nonzero(skin[y])[0]
            if len(xs) < 2:
                continue
            gap = np.zeros(w, bool); gap[xs.min():xs.max() + 1] = True
            gap &= on[y] & ~skin[y] & ~lash[y] & ~ring[y]
            a[y, gap, :3] = _rgb(SKIN_LO if y == y1 else SKIN)
    lining = hx('73172d', '422433', 'b4202a', 'df3e23'); lining[: y1 + 1] = False
    lab, sz = _parts(lining, N8)
    if lining.any():
        big = sz[lining].max()
        for v in np.unique(lab[lining & (sz < max(14, big * 0.35))]):
            a[lab == v, :3] = _rgb('242234')
    return Image.fromarray(a)


def _reaper_face(img, side, at=0):
    """사신의 얼굴: 눈과 턱이 얼룩으로 뭉친 칸을 살색 얼굴과 붉은 눈으로 다시 찍는다. side: 옆모습(눈 하나). 정수리에 뜬 고리와 옷에 뜬 밝은 점도 지운다"""
    a = np.array(img.convert('RGBA')); on = a[..., 3] > 0; h, w = on.shape
    code = _code(a, on); hx = lambda *c: np.isin(code, [int(x, 16) for x in c])
    hair = hx('8b93af', 'b3b9d1', 'dae0ea') & on
    lab, sz = _parts(hair, N8)
    if not hair.any():
        return img
    head = lab == lab[hair][np.argmax(sz[hair])]
    ys, xs = np.nonzero(head); y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    # 머리 위로 가늘게 솟은 고리: 두 칸 두께로 깎아 사라지는 줄 가운데 정수리보다 위
    e = head.copy()
    for _ in range(3):
        e &= np.all([_shift(e, *d, False) for d in N4], axis=0)
    if e.any():
        for _ in range(3):
            e |= np.any([_shift(e, *d, False) for d in N4], axis=0)
        top = np.nonzero(e.any(1))[0].min()
        gone = on & (np.arange(h)[:, None] < top - 2) & (np.arange(w)[None] >= x0 - 1) & (np.arange(w)[None] <= x1 + 1) & (hair | hx('060608', '141013', '242234', '333941', '4a5462'))
        if gone.sum() > 12:
            a[gone] = 0; on = a[..., 3] > 0
            cap = gone & np.any([_shift(on & ~gone, *d, False) for d in N4], axis=0); a[cap] = (*_rgb(OUT), 255)
            on = a[..., 3] > 0; code = _code(a, on)
    ring = on & np.any([~_shift(on, *d, False) for d in N8], axis=0)
    light = hx('8b93af', 'b3b9d1', 'dae0ea')
    # 옷에 뜬 밝은 점
    lab, sz = _parts(light & on, N8)
    for v in np.unique(lab[light & on & (sz <= 6)]):
        p = lab == v; yy = np.nonzero(p)[0].mean()
        if yy > y1 and not (p & ring).any():
            a[p, :3] = _rgb('242234')
    red = hx('b4202a', 'df3e23') & on
    red[: (y0 + y1) // 2] = False; red[y1 + 2:] = False
    skin = np.zeros_like(on)
    if side and not red.any():
        dark = hx('060608', '141013', '1b1b1b', '242234', '333941', '422433') & on & ~ring
        lab, sz = _parts(dark, N8); best = None
        for v in np.unique(lab[dark & (sz >= 2) & (sz <= 26)]):
            p = lab == v; yy, xx = np.nonzero(p); cy, cx = yy.mean(), xx.mean()
            if not (y0 + (y1 - y0) * 0.45 < cy < y1 + 2 and x0 + 3 < cx < x1 - 1):
                continue
            nb = np.any([_shift(p, *d, False) for d in N8], axis=0) & ~p
            k = (light & nb).sum() / max(1, nb.sum())
            if k > 0.4 and (best is None or k * len(yy) ** 0.5 > best[0]):
                best = (k * len(yy) ** 0.5, cy, cx, p)
        if at is None or at == 0 and best is None:
            return Image.fromarray(a)
        yy, xx = np.mgrid[0:h, 0:w]
        if at:
            cx, cy = at; p = dark & (np.abs(xx - cx - 0.5) < 4) & (np.abs(yy - cy) < 3)
        else:
            _, cy, cx, p = best; cy, cx = int(round(cy)), int(round(cx))
        box = (yy >= cy) & (yy <= cy + 7) & (xx >= cx - 3) & (xx <= cx + 6)
        skin = box & on & ~ring & (light | p | dark & box & (np.abs(xx - cx) < 5))
        a[p, :3] = _rgb('b3b9d1')
        a[skin, :3] = _rgb(SKIN)
        lo = skin & ~np.roll(skin, -1, 0); a[lo, :3] = _rgb(SKIN_LO)
        for dx in (-1, 0, 1, 2):
            if 0 <= cx + dx < w and on[cy - 1, cx + dx] and not ring[cy - 1, cx + dx]:
                a[cy - 1, cx + dx, :3] = _rgb(LASH)
        for dy in (0, 1):
            for dx, c in ((0, EYE_LO), (1, EYE)):
                if on[cy + dy, cx + dx] and not ring[cy + dy, cx + dx]:
                    a[cy + dy, cx + dx, :3] = _rgb(c)
        return Image.fromarray(a)
    if red.any():                                                           # 앞모습: 붉은 눈 아래 밝은 칸이 얼굴이다
        ey = np.nonzero(red)[0].min(); ex = np.nonzero(red)[1]
        yy, xx = np.mgrid[0:h, 0:w]
        skin = on & ~ring & light & (yy >= ey) & (xx >= ex.min() - 2) & (xx <= ex.max() + (4 if side else 2)) & (yy <= y1 + 1)
        a[skin, :3] = _rgb(SKIN); lo = skin & ~np.roll(skin, -1, 0); a[lo, :3] = _rgb(SKIN_LO)
    return Image.fromarray(a)


def spec_of(name):
    return SPEC.get('rp' if name in REAPER else name.split('_')[0], None)
