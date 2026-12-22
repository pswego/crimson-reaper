"""스프라이트 시트들에서 프레임을 잘라 하나의 아틀라스로 묶는다.
출력: assets/atlas.png (그림), assets/atlas.js (프레임 좌표: const ATLAS_SRC / ATLAS)
실행: py -I build.py          (프레임 확인용 미리보기: py -I build.py --preview <경로접두어>)
새로 생성한 시트(캐릭터·아이콘·아이템·이펙트·단어)는 sprites.json 에 한 줄 추가하면 된다. README.md 참고.
"""
import json, io, os, sys
from PIL import Image, ImageDraw
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))


def stamp_index():
    """index.html 의 스크립트 주소 뒤에 ?v=<내용 해시> 를 붙여, 배포 후 브라우저가 옛 파일을 캐시에서 쓰지 않게 한다"""
    import hashlib, re
    ip = os.path.join(HERE, 'index.html')
    html = open(ip, encoding='utf-8').read()
    def rep(m):
        path = m.group(1)
        full = os.path.join(HERE, path)
        if not os.path.exists(full):
            return m.group(0)
        v = hashlib.sha1(open(full, 'rb').read()).hexdigest()[:10]
        return f'<script src="{path}?v={v}"></script>'
    html = re.sub(r'<script src="([^"?]+)(?:\?v=[0-9a-f]+)?"></script>', rep, html)
    open(ip, 'w', encoding='utf-8', newline='\n').write(html)
    print('stamped index.html')


if '--stamp' in sys.argv:          # 코드만 바꿨을 때: py -I build.py --stamp
    stamp_index()
    sys.exit()
SRC = os.path.dirname(HERE)
SHEETS = {
    'old': '1.png',
    'hx': '고딕 검사의 픽셀 애니메이션 시트.png',
    'ha': '고딕 검사의 픽셀 스프라이트 시트.png',
    'mon': '고딕 몬스터 픽셀 아트 스프라이트 시트.png',
    'boss': '픽셀 아트 보스 몬스터 스프라이트 시트.png',
    'vfx': '픽셀 아트 전투 이펙트 아틀라스.png',
    'world': '고딕 판타지 픽셀 타일셋.png',
}
IMG = {k: np.array(Image.open(os.path.join(SRC, v)).convert('RGBA')) for k, v in SHEETS.items()}


# ---------------- 픽셀화 (docs/ai-check/rules/P-pixel-art.md)
# 생성 시트는 '픽셀아트처럼 보이는' 그림이라 격자가 없고(P-01) 색이 수만 가지다(P-03). 여기서 모든 그림을
# 한 격자(텍셀 = 월드 PX 단위)와 한 팔레트(assets/palette.json)로 다시 찍는다. 부드러운 보간은 쓰지 않는다(P-02b).
#  1. 기준점이 텍셀 모서리에 오도록 격자를 놓는다 → 같은 동작의 프레임끼리 기준점이 흔들리지 않는다(P-12)
#  2. 칸마다 원본 픽셀을 팔레트 색으로 바꿔 세고, 가장 많은 색 하나를 고른다(채도 높은 색·밝은 색에 가중: 눈·칼날 빛 보존)
#  3. 알파는 0/255 만(P-07). 칸의 반 넘게 불투명해야 칠한다
#  4. 주변과 다른 외톨이 텍셀을 이웃 색으로(얼룩 줄이기), 원래의 검은 테두리를 한 겹 걷고 같은 색 1텍셀 외곽선을 새로 두른다(P-11)
PX = 1.6        # 텍셀 하나 = 월드 1.6 단위. 게임 카메라가 1.25배라 화면 논리 2px (03_state.js cam.zoom, 02_sprites.js drawA)
PAL_DOC = json.load(open(os.path.join(HERE, 'assets', 'palette.json'), encoding='utf-8'))
PAL_HEX = [h for r in PAL_DOC['ramps'].values() for h in r]
PAL = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in PAL_HEX], np.uint8)


def oklab(rgb):
    c = np.asarray(rgb, float) / 255.0
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    m1 = np.array([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]])
    m2 = np.array([[0.2104542553, 0.7936177850, -0.0040720468], [1.9779984951, -2.4285922050, 0.4505937099], [0.0259040371, 0.7827717662, -0.8086757660]])
    return np.cbrt(lin @ m1.T) @ m2.T


PAL_LAB = oklab(PAL)
OUT_I = PAL_HEX.index(PAL_DOC['outline'])
_near_cache = {}


def nearest(rgb):
    """RGB (N,3) → 팔레트 번호 (OKLab 거리). 같은 색이 많아 고유색만 계산한다"""
    key = rgb[:, 0].astype(np.int32) << 16 | rgb[:, 1].astype(np.int32) << 8 | rgb[:, 2]
    u, inv = np.unique(key, return_inverse=True)
    todo = [k for k in u if k not in _near_cache]
    if todo:
        t = np.array(todo, np.int64)
        lab = oklab(np.stack([t >> 16 & 255, t >> 8 & 255, t & 255], -1))
        for i in range(0, len(t), 50000):
            d = ((lab[i:i + 50000, None, :] - PAL_LAB[None]) ** 2).sum(-1).argmin(1)
            _near_cache.update(zip(todo[i:i + 50000], d.tolist()))
    return np.array([_near_cache[k] for k in u], np.int32)[inv]


def hue_shift(a, lo, hi, to, min_c):
    """색상각(HSV) lo~hi, 채도폭 min_c 이상인 픽셀의 색상을 to 근처로 돌린다(명도·채도 유지). 보라 빼기(U-01)"""
    rgb = a[..., :3].astype(float) / 255
    mx, mn = rgb.max(-1), rgb.min(-1)
    c = mx - mn
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    h = np.zeros_like(mx)
    ok = c > 1e-6
    hr = ok & (mx == r); hg = ok & ~hr & (mx == g); hb = ok & ~hr & ~hg
    h[hr] = ((g - b)[hr] / c[hr]) % 6; h[hg] = (b - r)[hg] / c[hg] + 2; h[hb] = (r - g)[hb] / c[hb] + 4
    h *= 60
    sel = ok & (h >= lo) & (h <= hi) & (c >= min_c)
    if not sel.any():
        return a
    hh = ((to + (h[sel] - (lo + hi) / 2) * 0.3) % 360) / 60
    cc = c[sel]; x = cc * (1 - np.abs(hh % 2 - 1)); z = np.zeros_like(cc)
    comp = np.stack([cc, x, z], -1)
    order = [(0, 1, 2), (1, 0, 2), (2, 0, 1), (2, 1, 0), (1, 2, 0), (0, 2, 1)]
    k = np.floor(hh).astype(int) % 6
    res = np.zeros((len(cc), 3))
    for kk, o in enumerate(order):
        s = k == kk
        res[s] = comp[s][:, o]
    res += (mx[sel] - cc)[:, None]
    out = a.copy()
    out[..., :3][sel] = np.clip(np.round(res * 255), 0, 255).astype(np.uint8)
    return out


def _n4(m):
    p = np.pad(m, 1)
    return p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]


def _dilate4(m):
    a, b, c, d = _n4(m)
    return m | a | b | c | d


def _erode4(m):
    a, b, c, d = _n4(m)
    return m & a & b & c & d


def _denoise(idx):
    """둘레 8칸에 같은 색이 하나도 없는 텍셀 → 이웃 다수 색이 가까운 색이면 그 색으로"""
    H, W = idx.shape
    p = np.pad(idx, 1, constant_values=-1)
    nb = np.stack([p[1 + dy:H + 1 + dy, 1 + dx:W + 1 + dx] for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx], -1)
    lone = (idx >= 0) & ~(nb == idx[..., None]).any(-1)
    out = idx.copy()
    for y, x in zip(*np.nonzero(lone)):
        v = nb[y, x]; v = v[v >= 0]
        if len(v) < 5:
            continue
        u, c = np.unique(v, return_counts=True)
        j = u[c.argmax()]
        if c.max() >= 3 and np.sqrt(((PAL_LAB[j] - PAL_LAB[idx[y, x]]) ** 2).sum()) < 0.09:
            out[y, x] = j
    return out


def pixelate(sub, ax, ay, f, outline=True, add=False, shift=None, cov=0.5, lift=1.0):
    """sub: RGBA 원본 조각, (ax, ay): 기준점(원본 px), f: 텍셀 하나에 드는 원본 px 수.
    add: 가산 합성 이펙트(밝기 = 빛). 알파를 색에 곱해 불투명한 어두운~밝은 색으로 만든다(검정 = 안 보임).
    돌려줌: (텍셀 그림, 기준점 텍셀 x, y) — 기준점은 정수 텍셀"""
    sub = np.asarray(sub)
    if shift:
        sub = hue_shift(sub, *shift)
    if lift != 1.0:                                    # 어두운 그림(아이콘)의 중간톤 끌어올리기: 감마
        sub = sub.copy()
        sub[..., :3] = np.round(255 * (sub[..., :3] / 255.0) ** lift).astype(np.uint8)
    if add:
        a = sub[..., 3:4].astype(float) / 255
        rgb = sub[..., :3] * a
        sub = np.concatenate([rgb, np.where(rgb.max(-1, keepdims=True) > 26, 255, 0)], -1).astype(np.uint8)
    if f < 1.5:                                        # 원본보다 크게 찍는 판(큰 이펙트): 먼저 최근접으로 키워 빈 텍셀이 없게
        u = int(np.ceil(1.5 / f))
        sub = np.repeat(np.repeat(sub, u, 0), u, 1); ax, ay, f = ax * u, ay * u, f * u
    H, W = sub.shape[:2]
    gx0 = ax - np.ceil(ax / f) * f
    gy0 = ay - np.ceil(ay / f) * f
    nx, ny = int(np.ceil((W - gx0) / f)), int(np.ceil((H - gy0) / f))
    tx = np.floor((np.arange(W) + 0.5 - gx0) / f).astype(int)
    ty = np.floor((np.arange(H) + 0.5 - gy0) / f).astype(int)
    TX, TY = np.meshgrid(tx, ty)
    op = sub[..., 3] >= 128
    P = len(PAL)
    q = np.full(op.shape, P, np.int32)
    wt = np.ones(op.shape)
    if op.any():
        px = sub[..., :3][op]
        q[op] = nearest(px)
        lab = PAL_LAB[q[op]]
        wt[op] = 1 + 6 * np.hypot(lab[:, 1], lab[:, 2]) + 2 * np.maximum(0, lab[:, 0] - 0.6)
    cnt = np.zeros((ny, nx, P + 1))
    np.add.at(cnt, (TY.ravel(), TX.ravel(), q.ravel()), 1)
    wc = np.zeros((ny, nx, P + 1))
    np.add.at(wc, (TY.ravel(), TX.ravel(), q.ravel()), wt.ravel())
    tot = cnt.sum(-1)
    idx = np.where(tot - cnt[..., P] >= np.maximum(1, tot * cov), wc[..., :P].argmax(-1), -1)
    idx = _denoise(idx)
    m = idx >= 0
    p = np.pad(m, 1)
    m &= (p[:-2, :-2] | p[:-2, 1:-1] | p[:-2, 2:] | p[1:-1, :-2] | p[1:-1, 2:] | p[2:, :-2] | p[2:, 1:-1] | p[2:, 2:])  # 외톨이 텍셀
    if outline:
        m = np.pad(m, 1); idx = np.pad(idx, 1, constant_values=-1)
        L = np.where(m, PAL_LAB[np.maximum(idx, 0), 0], 1)
        edge = m & ~_erode4(m)
        m &= ~(edge & (L < 0.2))                       # 원래의 검은 테두리 한 겹
        ring = _dilate4(m) & ~m
        idx = np.where(m, idx, -1)
        idx[ring] = OUT_I
        m = idx >= 0
        ox, oy = 1, 1
    else:
        idx = np.where(m, idx, -1)
        ox, oy = 0, 0
    # 기준점(텍셀): 격자 원점 gx0 에서 ax 까지 정수 칸
    axT, ayT = int(round((ax - gx0) / f)) + ox, int(round((ay - gy0) / f)) + oy
    ys, xs = np.nonzero(m)
    if not len(ys):
        return Image.new('RGBA', (1, 1)), 0, 0
    t, l, b, r = ys.min(), xs.min(), ys.max() + 1, xs.max() + 1
    out = np.zeros((b - t, r - l, 4), np.uint8)
    sel = idx[t:b, l:r] >= 0
    out[sel, :3] = PAL[idx[t:b, l:r][sel]]
    out[sel, 3] = 255
    return Image.fromarray(out), axT - l, ayT - t


def body_mask(sub, hero):
    a = sub[..., 3]
    if not hero:
        return a > 150
    r, g, b = (sub[..., k].astype(int) for k in range(3))
    red = (r > 110) & (r > g * 1.7) & (r > b * 1.3)
    return (a > 150) & ~red


def splits(A, x0, y0, x1, y1, n):
    """n개 칸으로 나누되 경계는 알파가 가장 적은 세로줄로"""
    col = (A[y0:y1, x0:x1, 3] > 100).sum(axis=0).astype(float)
    w = x1 - x0
    cuts = [0]
    for i in range(1, n):
        c = int(w * i / n)
        lo, hi = max(0, c - int(w / n * 0.35)), min(w, c + int(w / n * 0.35))
        seg = col[lo:hi]
        idx = np.where(seg <= seg.min() + 0.5)[0]
        cuts.append(lo + int(idx[len(idx) // 2]))
    cuts.append(w)
    return [(x0 + cuts[i], x0 + cuts[i + 1]) for i in range(n)]


def register_x(subs, axs, ays):
    """반복 동작(대기·달리기·걷기) 프레임의 기준 x 를 몸통이 제자리에 오게 다시 잡는다(P-12 기준점 떨림).
    원본 시트는 칸마다 그림 위치가 제멋대로라 칸 가운데·발 평균을 기준으로 삼으면 몸이 좌우로 수 텍셀씩 튄다.
    가는 부분을 깎은 마스크로 첫 프레임과 가장 많이 겹치는 가로 이동(원본 2px 단위)을 찾고, 이동량 평균은 0 으로 되돌린다.
    세로 기준(발바닥 줄)은 그대로 둔다."""
    ms = [s[::2, ::2, 3] > 100 for s in subs]
    for _ in range(3):                           # 굵은 몸통만 남기기: 망토 끝·무기·머리카락처럼 가는 부분은 깎여 나간다
        ms = [_erode4(m) for m in ms]
    H = max(m.shape[0] for m in ms) * 2 + 8; W = max(m.shape[1] for m in ms) * 3 + 8
    def place(m, ax, ay, dx):
        c = np.zeros((H, W), bool)
        ox = int(round(W / 2 - ax / 2)) + dx; oy = int(round(H / 2 - ay / 2))
        h, w = m.shape
        c[max(0, oy):oy + h, max(0, ox):ox + w] = m[max(0, -oy):H - oy, max(0, -ox):W - ox]
        return c
    ref = place(ms[0], axs[0], ays[0], 0)
    R = max(4, int(max(m.shape[1] for m in ms) * 0.2))
    shifts = [0]
    for m, ax, ay in zip(ms[1:], axs[1:], ays[1:]):
        best = max(range(-R, R + 1), key=lambda d: (place(m, ax, ay, d) & ref).sum())
        shifts.append(best)
    mean = sum(shifts) / len(shifts)
    return [ax - (d - mean) * 2 for ax, d in zip(axs, shifts)]


def anim(sheet, y0, y1, x0, x1, n, mode, scale, take=None, hero=False, reg=False, **pix):
    """mode: head | cell | feet | center | bottom | mid. scale: 원본 px → 월드 단위. reg: 반복 동작이면 몸통 위치 맞추기.
    pix: pixelate 옵션"""
    A = IMG[sheet]
    slots = splits(A, x0, y0, x1, y1, n)
    raw = []
    for i, (sx0, sx1) in enumerate(slots):
        if take is not None and i not in take:
            continue
        sub = A[y0:y1, sx0:sx1]
        m = sub[..., 3] > 30
        if not m.any():
            continue
        ys, xs = np.where(m)
        bb = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
        body = body_mask(sub, hero)
        if not body.any():
            body = m
        bys, bxs = np.where(body)
        raw.append(dict(sub=sub, bb=bb, body=(bxs, bys), slotc=(x0 + (i + 0.5) * (x1 - x0) / n) - sx0,
                        cellc=((sx0 + sx1) / 2) - sx0, m=(xs, ys)))
    # row-level references
    row_bottom = max(r['body'][1].max() + 1 for r in raw)
    row_mid = (min(r['bb'][1] for r in raw) + max(r['bb'][3] for r in raw)) / 2
    row_cy = float(np.median([r['m'][1].mean() for r in raw]))
    out = []
    for r in raw:
        bxs, bys = r['body']
        x0b, y0b, x1b, y1b = r['bb']
        if mode == 'head':
            top = bys.min()
            sel = bys < top + 40
            ax, ay = bxs[sel].mean(), bys.max() + 1
        elif mode == 'cell':
            ax, ay = r['slotc'], row_bottom
        elif mode == 'feet':
            bot = bys.max() + 1
            sel = bys > bot - (bot - bys.min()) * 0.25
            ax, ay = bxs[sel].mean(), bot
        elif mode == 'center':
            ax, ay = r['slotc'], row_cy
        elif mode == 'bottom':
            ax, ay = r['slotc'], row_bottom
        elif mode == 'mid':
            ax, ay = r['slotc'], row_mid
        elif mode == 'propfeet':
            ax, ay = r['m'][0].mean(), r['m'][1].max() + 1
        elif mode == 'blob':
            ax, ay = r['m'][0].mean(), r['m'][1].mean()
        r['ax'], r['ay'] = ax, ay
    if reg and len(raw) > 1:
        for r, ax in zip(raw, register_x([r['sub'] for r in raw], [r['ax'] for r in raw], [r['ay'] for r in raw])):
            r['ax'] = ax
    for r in raw:
        img, tx, ty = pixelate(r['sub'], r['ax'], r['ay'], PX / scale, **pix)
        out.append((img, tx * PX, ty * PX, PX))
    return out


# 기준 크기: 예전 달리기 프레임과 같은 크기로 주인공을 맞춘다
HS = 0.6
def ref_h(sheet, y0, y1, x0, x1, n, i):
    A = IMG[sheet]
    sx0, sx1 = splits(A, x0, y0, x1, y1, n)[i]
    ys, _ = np.where(body_mask(A[y0:y1, sx0:sx1], True))
    return ys.max() - ys.min()
OLD_H = ref_h('old', 55, 245, 770, 1530, 4, 0) * HS * 1.12   # 서 있는 키 ≈ 달리기보다 조금 큼
S_HX = OLD_H / ref_h('hx', 5, 215, 130, 1250, 6, 0)
S_HA = OLD_H / ref_h('ha', 15, 245, 0, 1536, 6, 0)

A = {}
def add(name, frames):
    A[name] = frames

# ---------------- 주인공
add('run', anim('old', 55, 245, 770, 1530, 4, 'head', HS, hero=True) + anim('old', 250, 445, 770, 1530, 4, 'head', HS, hero=True))
add('idle', anim('hx', 5, 215, 130, 1250, 6, 'head', S_HX, hero=True))
add('hurt', anim('hx', 220, 415, 145, 690, 3, 'head', S_HX, hero=True))
d1 = anim('hx', 418, 612, 125, 1505, 7, 'head', S_HX, hero=True, take=[0, 1, 2])
d2 = anim('hx', 418, 612, 125, 1505, 7, 'feet', S_HX, hero=True, take=[3, 4, 5, 6])
add('death', d1 + d2)
add('dash', anim('hx', 620, 776, 125, 1175, 4, 'head', S_HX, hero=True))
add('charge', anim('hx', 780, 1012, 118, 980, 4, 'head', S_HX, hero=True))
for nm, (y0, y1) in zip(['atk1', 'atk2', 'atk3', 'spc'], [(15, 245), (245, 520), (520, 760), (760, 1024)]):
    add(nm, anim('ha', y0, y1, 0, 1536, 6, 'cell', S_HA, hero=True))

# ---------------- 몬스터
# 보라 빼기(U-01): 해골의 넋불·적 투사체는 청록 넋불(ghost 램프)로, 구울·보스 살갗의 보랏빛은 검붉은 색으로
GHOST, WINE = (245, 320, 180, 0.12), (245, 320, 345, 0.10)
GS, BS, SS = 0.68, 0.52, 0.52
add('ghoul_walk', anim('mon', 15, 145, 0, 1024, 6, 'bottom', GS, shift=WINE, reg=True))
add('ghoul_atk', anim('mon', 148, 282, 0, 1024, 6, 'bottom', GS, shift=WINE))
add('ghoul_hurt', anim('mon', 284, 432, 0, 1024, 6, 'bottom', GS, take=[0, 1], shift=WINE))
add('ghoul_death', anim('mon', 434, 560, 0, 1024, 6, 'bottom', GS, shift=WINE))
add('bat_walk', anim('mon', 562, 690, 0, 1024, 6, 'center', BS, shift=WINE))
add('bat_atk', anim('mon', 690, 798, 0, 1024, 6, 'center', BS, shift=WINE))
add('bat_hurt', anim('mon', 800, 912, 0, 1024, 6, 'center', BS, take=[0, 1], shift=WINE))
add('bat_death', anim('mon', 912, 1023, 0, 1024, 6, 'bottom', BS, shift=WINE))
add('skull_walk', anim('mon', 1023, 1136, 0, 1024, 6, 'center', SS, shift=GHOST))
add('skull_atk', anim('mon', 1136, 1252, 0, 1024, 6, 'center', SS, shift=GHOST))
add('skull_hurt', anim('mon', 1252, 1376, 0, 1024, 6, 'center', SS, take=[0, 1], shift=GHOST))
add('skull_death', anim('mon', 1376, 1536, 0, 1024, 6, 'bottom', SS, shift=GHOST))
RS, KS = 0.92, 1.08
add('brute_walk', anim('boss', 5, 178, 0, 1212, 6, 'feet', RS, shift=WINE, reg=True))
add('brute_atk', anim('boss', 178, 356, 0, 1212, 6, 'feet', RS, shift=WINE))
add('brute_hurt', anim('boss', 356, 511, 0, 1212, 6, 'feet', RS, take=[0, 1], shift=WINE))
add('brute_death', anim('boss', 511, 640, 0, 1212, 6, 'feet', RS, shift=WINE))
add('knight_walk', anim('boss', 640, 823, 0, 1212, 6, 'feet', KS, shift=WINE, reg=True))
add('knight_atk', anim('boss', 823, 995, 0, 1212, 6, 'feet', KS, shift=WINE))
add('knight_dash', anim('boss', 995, 1134, 0, 1212, 6, 'feet', KS, shift=WINE))
add('knight_death', anim('boss', 1134, 1297, 0, 1212, 6, 'feet', KS, shift=WINE))

# ---------------- 이펙트: 빛(가산 합성)은 외곽선 없이 불투명 팔레트 색으로, 피·먼지는 알파 0/1 로
VS = 0.85
FXA, FXN = dict(add=True, outline=False), dict(outline=False)
# 크기 판(variant): 게임이 이펙트를 0.4배·3배처럼 키우고 줄여 그리면 텍셀이 화면 1px·6px 가 되어 캐릭터(2px)와 픽셀 크기가 섞인다(P-04).
# 쓰이는 배율마다 그 크기로 다시 찍은 판을 '이름@배율' 로 넣고, 02_sprites.js drawA 가 가장 가까운 판을 골라 나머지 배율만 반올림한다.
# 배율 목록은 게임 코드의 spawnFx·drawA 호출에서 쓰는 값(04_combat, 05_enemies, 07_skills)에 맞춘 것.
FX_VARS = {'fx_slashH': [1.4, 2], 'fx_slashU': [1.4, 2], 'fx_slashX': [1.4, 2], 'fx_spark': [0.35, 0.5],
           'fx_blood': [0.5], 'fx_dust': [0.35, 0.5, 0.7], 'fx_burst': [0.35, 0.5, 0.7, 1.4], 'fx_ring': [1.4, 2, 2.8, 4],
           'sk_scythe': [0.63], 'sk_bolt': [3.2], 'sk_boom': [2.8, 4], 'sk_pool': [1.4, 2, 2.8, 4]}
def add_fx(name, make):
    add(name, make(1))
    for b in FX_VARS.get(name, []):
        add(f'{name}@{b:g}', make(b))
for nm, y0, y1, mode, opt in [('fx_slashH', 10, 140, 'mid', FXA), ('fx_slashU', 140, 327, 'mid', FXA), ('fx_slashX', 327, 530, 'mid', FXA),
                              ('fx_spark', 530, 718, 'mid', FXA), ('fx_blood', 718, 868, 'mid', FXN), ('fx_burst', 868, 1075, 'mid', FXA),
                              ('fx_dust', 1080, 1215, 'bottom', FXN), ('fx_ring', 1230, 1360, 'mid', FXA)]:
    add_fx(nm, lambda b: anim('vfx', y0, y1, 0, 1024, 5, mode, VS * b, **opt))

# ---------------- 월드
add('decal', anim('world', 60, 225, 0, 1536, 8, 'blob', 0.45, take=[4, 5, 6, 7], outline=False))
add('prop', anim('world', 290, 560, 0, 1536, 8, 'propfeet', 0.5))
add('heart', anim('world', 585, 770, 0, 1536, 8, 'blob', 0.32, take=[0, 1, 2, 3]))
add('proj', anim('world', 585, 770, 0, 1536, 8, 'blob', 0.34, take=[4, 5, 6, 7], add=True, outline=False, shift=GHOST))

# ---------------- 숫자 폰트 (있으면)
def runs(v, gap, minw):
    on = np.where(v > 0)[0]
    out = []
    if len(on) == 0: return out
    s = p = on[0]
    for x in on[1:]:
        if x - p > gap:
            out.append((s, p + 1)); s = x
        p = x
    out.append((s, p + 1))
    return [r for r in out if r[1] - r[0] >= minw]


def dilate(m, r):
    out = m.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if dx * dx + dy * dy <= r * r:
                out |= np.roll(np.roll(m, dy, 0), dx, 1)
    return out


def key_dark_bg(G, outline_r):
    """불투명한 어두운 배경을 가장자리부터 지워 투명하게 만들고, 글자에 검정 외곽선을 새로 두른다"""
    if (G[..., 3] < 10).mean() > 0.3:
        return G, G[..., 3] > 110
    # 글자 속은 밝고 채도가 있다 → 밝은 부분만 남기고, 배경·빛번짐·원래 외곽선은 버린다
    rgb = G[..., :3].astype(int)
    v = rgb.max(axis=2)
    sat = v - rgb.min(axis=2)
    glyph = (v >= 150) | ((v >= 95) & (sat >= 60))
    glyph = ~dilate(~dilate(glyph, 2), 2)          # 닫기: 금 간 무늬의 작은 틈 메우기
    ring = dilate(glyph, outline_r) & ~glyph
    out = G.copy()
    out[..., 3] = np.where(glyph, 255, 0)
    out[ring] = (10, 4, 8, 255)
    return out, glyph


def glyph_rows(path, n_per_row, target_h, outline_r=4, tex_h=12):
    """줄마다 글자를 왼쪽부터 n개 찾아, 기준선(줄 바닥)에 맞춘 프레임 목록을 돌려준다.
    글자 높이 tex_h 텍셀의 픽셀 글자로 다시 찍는다. 프레임 크기는 월드 단위로 target_h (텍셀 하나 = target_h / tex_h)"""
    G, m = key_dark_bg(np.array(Image.open(path).convert("RGBA")), outline_r)
    bands = runs(m.sum(1), 6, 20)
    rows = []
    for (y0, y1) in bands:
        # 이탤릭 보정: 위쪽 행을 왼쪽으로 밀어(기울기 k) 세운 뒤 세로 투영으로 나눈다
        yy, xx = np.nonzero(m[y0:y1])
        best = None
        for k in np.linspace(0, 0.45, 10):
            xs = np.round(xx - (y1 - y0 - yy) * k).astype(int) + int((y1 - y0) * 0.5)
            s = runs(np.bincount(xs, minlength=xs.max() + 1), 3, 3)
            gaps = min([s[i + 1][0] - s[i][1] for i in range(len(s) - 1)] or [0])
            score = (min(len(s), n_per_row), gaps)
            if best is None or score > best[0]:
                best = (score, k, s, np.bincount(xs, minlength=xs.max() + 1))
        _, K, segs, proj = best
        # 붙어버린 두 글자: 중간값보다 훨씬 넓으면 가운데에서 가장 얇은 열로 쪼갠다
        if n_per_row > 1:
            med = np.median([b - a for a, b in segs])
            out = []
            for a, b in segs:
                if b - a > med * 1.6:
                    lo, hi = a + int((b - a) * 0.3), a + int((b - a) * 0.7)
                    c = lo + int(np.argmin(proj[lo:hi]))
                    out += [(a, c), (c, b)]
                else:
                    out.append((a, b))
            segs = out
        sh = lambda y, x: np.round(x - (y1 - y0 - y) * K).astype(int) + int((y1 - y0) * 0.5)
        # 아주 좁은 조각(장식 부스러기)은 가까운 이웃에 합치고, 남는 글자는 버린다
        med = np.median([s[1] - s[0] for s in segs])
        i = 0
        while i < len(segs) and len(segs) > 1:
            if segs[i][1] - segs[i][0] < med * 0.2:
                j = i - 1 if i > 0 and (i == len(segs) - 1 or segs[i][0] - segs[i - 1][1] < segs[i + 1][0] - segs[i][1]) else i + 1
                a, b = sorted([i, j])
                segs[a:b + 1] = [(segs[a][0], segs[b][1])]
                i = 0
                continue
            i += 1
        if n_per_row == 1:                              # 단어: 줄 전체가 한 덩어리
            segs = [(segs[0][0], segs[-1][1])]
        segs = segs[:n_per_row]
        if len(segs) < n_per_row:
            print('  ! row', y0, y1, 'has only', len(segs), 'glyphs, skipped')
            continue
        P = outline_r + 2
        Y0, Y1 = max(0, y0 - P), min(G.shape[0], y1 + P)
        sxx = sh(yy, xx)
        masks = []
        for s0, s1 in segs:
            sel = (sxx >= s0) & (sxx < s1)
            gmk = np.zeros((y1 - y0, G.shape[1]), bool); gmk[yy[sel], xx[sel]] = True
            masks.append(gmk)
        bots = [np.where(g.any(1))[0].max() + 1 for g in masks]
        tops = [np.where(g.any(1))[0].min() for g in masks]
        base = int(np.median(bots)) + (y0 - Y0)        # 피 흘림은 기준선 아래로 늘어지게 둔다
        digit_h = np.median([b - t for b, t in zip(bots, tops)][:10])
        sc = target_h / digit_h
        fr = []
        for gmk in masks:
            cols = np.where(gmk.any(0))[0]
            X0, X1 = max(0, cols[0] - P), min(G.shape[1], cols[-1] + 1 + P)
            sub = G[Y0:Y1, X0:X1].copy()
            gm = np.zeros(sub.shape[:2], bool)
            gm[y0 - Y0:y1 - Y0] = gmk[:, X0:X1]
            sub[..., 3] = np.where(dilate(gm, outline_r + 1), sub[..., 3], 0)   # 옆 글자 외곽선 제거
            ys = np.where(sub[..., 3].max(1) > 30)[0]
            t, b = ys.min(), ys.max() + 1
            kg = target_h / tex_h
            img, tx, ty = pixelate(sub[t:b], 0, base - t, digit_h / tex_h)
            fr.append((img, tx * kg, ty * kg, kg))
        rows.append(fr)
    return rows

DS = os.path.join(SRC, 'digits_small.png')
if os.path.exists(DS):
    rows = glyph_rows(DS, 12, 48, tex_h=12)
    for nm, fr in zip(['dg_norm', 'dg_crit', 'dg_heal', 'dg_hurt', 'dg_ui'], rows):
        add(nm, fr)
DC = os.path.join(SRC, 'digits_combo.png')
if os.path.exists(DC):
    rows = glyph_rows(DC, 10, 96, tex_h=16)
    for nm, fr in zip(['dc_norm', 'dc_hot'], rows):
        add(nm, fr)
WD = os.path.join(SRC, 'words.png')
if os.path.exists(WD):
    rows = glyph_rows(WD, 1, 44, outline_r=9)
    for nm, fr in zip(['w_hits', 'w_crit', 'w_wave', 'w_clear', 'w_nice', 'w_brutal', 'w_frenzy', 'w_massacre'], rows):
        add(nm, fr)

# ---------------- 추가 캐릭터 시트 (ChatGPT 생성, 7줄: 대기·달리기·1타·2타·3타·대시+피격·사망)
def strip_bg(G):
    """투명 배경이면 그대로, 크로마키 녹색이나 단색 배경이면 가장자리부터 지운다"""
    G = G.copy()
    if (G[..., 3] < 10).mean() > 0.3:
        return G
    rgb = G[..., :3].astype(int)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    green = (g > 120) & (g > r * 1.35) & (g > b * 1.35)
    if green.mean() > 0.3:
        G[..., 3] = np.where(green, 0, 255)
        edge = dilate(green, 1) & ~green              # 녹색 번짐 제거
        G[..., 1] = np.where(edge, np.minimum(g, (r + b) // 2 + 10), g)
        return G
    # 단색 배경: 테두리 색과 가까운 픽셀을 가장자리에서부터 4방향으로 채워 지운다
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    bg = np.median(border, axis=0)
    if bg.min() > 190:                                 # 그려 넣은 밝은 체커보드: 밝고 무채색인 칸 전부
        near = (rgb.min(axis=2) > 175) & (rgb.max(axis=2) - rgb.min(axis=2) < 25)
    else:
        near = np.abs(rgb - bg).max(axis=2) < 22
    seen = np.zeros(near.shape, bool)
    from collections import deque
    q = deque()
    H, W = near.shape
    for x in range(W):
        for y in (0, H - 1):
            if near[y, x] and not seen[y, x]: seen[y, x] = True; q.append((y, x))
    for y in range(H):
        for x in (0, W - 1):
            if near[y, x] and not seen[y, x]: seen[y, x] = True; q.append((y, x))
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < H and 0 <= nx < W and near[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True; q.append((ny, nx))
    G[..., 3] = np.where(seen, 0, 255)
    return G


def sheet_rows(G, n_rows):
    """알파 투영으로 줄과 프레임 상자를 찾는다. 줄 수가 많으면 가장 얇은 줄부터 합친다"""
    m = G[..., 3] > 100
    bands = runs(m.sum(1), 4, 25)
    while len(bands) > n_rows:                      # 떨어진 조각(무기 끝 등)은 가까운 줄에 붙인다
        hs = [b - a for a, b in bands]
        i = int(np.argmin(hs))
        j = i - 1 if i > 0 and (i == len(bands) - 1 or bands[i][0] - bands[i - 1][1] < bands[i + 1][0] - bands[i][1]) else i + 1
        a, b = sorted([i, j])
        bands[a:b + 1] = [(bands[a][0], bands[b][1])]
    rows = []
    for y0, y1 in bands:
        segs = runs(m[y0:y1].sum(0), 3, 4)
        med = np.median([b - a for a, b in segs])
        i = 0
        while i < len(segs) and len(segs) > 1:      # 작은 조각은 가까운 프레임에 합친다
            if segs[i][1] - segs[i][0] < med * 0.35:
                j = i - 1 if i > 0 and (i == len(segs) - 1 or segs[i][0] - segs[i - 1][1] < segs[i + 1][0] - segs[i][1]) else i + 1
                a, b = sorted([i, j])
                segs[a:b + 1] = [(segs[a][0], segs[b][1])]
                i = 0
                continue
            i += 1
        rows.append([(x0, y0, x1, y1) for x0, x1 in segs])
    return rows


def grid_cuts(prof, lo, hi, n):
    """[lo,hi) 를 n 칸으로 나누되 경계는 그 근처에서 알파가 가장 적은 줄로"""
    w = hi - lo
    cuts = [lo]
    for i in range(1, n):
        c = lo + int(w * i / n)
        a, b = max(lo, c - int(w / n * 0.3)), min(hi, c + int(w / n * 0.3))
        seg = prof[a:b]
        idx = np.where(seg <= seg.min() + 0.5)[0]
        cuts.append(a + int(idx[len(idx) // 2]))
    cuts.append(hi)
    return cuts


def components(m):
    """4방향 연결 성분: 라벨 배열과 성분별 픽셀 수"""
    from collections import deque
    lab = np.zeros(m.shape, np.int32)
    sizes = [0]
    H, W = m.shape
    ys, xs = np.nonzero(m)
    for y, x in zip(ys, xs):
        if lab[y, x]:
            continue
        k = len(sizes); sizes.append(0)
        lab[y, x] = k; q = deque([(y, x)])
        while q:
            cy, cx = q.popleft(); sizes[k] += 1
            for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                if 0 <= ny < H and 0 <= nx < W and m[ny, nx] and not lab[ny, nx]:
                    lab[ny, nx] = k; q.append((ny, nx))
    return lab, sizes


def clean_slot(sub):
    """칸 가장자리에 걸친 이웃 프레임 조각(작은 성분)을 지운다"""
    m = sub[..., 3] > 40
    if not m.any():
        return sub
    lab, sizes = components(m)
    big = max(sizes)
    keep = np.zeros(len(sizes), bool)
    W = m.shape[1]
    for k in range(1, len(sizes)):
        ys, xs = np.nonzero(lab == k)
        edge = xs.min() <= 1 or xs.max() >= W - 2 or ys.min() <= 1 or ys.max() >= m.shape[0] - 2
        keep[k] = sizes[k] >= big * (0.35 if edge else 0.02)
    out = sub.copy()
    out[..., 3] = np.where(keep[lab] & m | (sub[..., 3] > 0) & ~m & dilate(keep[lab] & m, 2), sub[..., 3], 0)
    return out


def char_sheet(prefix, fname, layout):
    """layout: 줄마다 애니메이션 이름. 'dash+hurt' 는 앞 4칸 대시, 뒤 2칸 피격. 모든 줄은 6칸"""
    path = os.path.join(SRC, fname)
    if not os.path.exists(path):
        return False
    G = strip_bg(np.array(Image.open(path).convert('RGBA')))
    m = G[..., 3] > 100
    prof = m.sum(1).astype(float)
    # 확실히 떨어진 띠부터 찾고, 붙어버린 띠는 줄 높이로 몇 줄인지 어림해서 나눈다
    bands = runs(prof, 4, 25)
    hs_b = sorted(b - a for a, b in bands)
    unit = float(np.median(hs_b[:max(1, len(hs_b) // 2 + 1)]))
    cnt = [max(1, round((b - a) / unit)) for a, b in bands]
    while sum(cnt) > len(layout):
        i = max(range(len(bands)), key=lambda k: cnt[k] - (bands[k][1] - bands[k][0]) / unit); cnt[i] -= 1
    while sum(cnt) < len(layout):
        i = max(range(len(bands)), key=lambda k: (bands[k][1] - bands[k][0]) / unit - cnt[k]); cnt[i] += 1
    rowsY = []
    for (a, b), k in zip(bands, cnt):
        c = grid_cuts(prof, a, b, k)
        rowsY += [(c[i], c[i + 1]) for i in range(k)]
    slots = []
    for r in range(len(layout)):
        y0, y1 = rowsY[r]
        xs = np.where(m[y0:y1].any(0))[0]
        cc = grid_cuts(m[y0:y1].sum(0).astype(float), xs.min(), xs.max() + 1, 6)
        slots.append([clean_slot(G[y0:y1, cc[i]:cc[i + 1]]) for i in range(6)])
    def bbox(sub):
        yy, xx = np.where(sub[..., 3] > 100)
        return yy, xx
    hs = [np.ptp(bbox(s)[0]) for s in slots[0]]
    sc = OLD_H * 1.05 / float(np.median(hs))
    def frames(subs, reg=False):
        base = max(bbox(s)[0].max() + 1 for s in subs)
        axs = []
        for sub in subs:
            yy, xx = bbox(sub)
            bt = yy.max() + 1
            feet = yy > bt - (bt - yy.min()) * 0.22
            axs.append(xx[feet].mean())
        if reg:
            axs = register_x(subs, axs, [base] * len(subs))
        out = []
        for sub, ax in zip(subs, axs):
            img, tx, ty = pixelate(sub, ax, base, PX / sc)
            out.append((img, tx * PX, ty * PX, PX))
        return out
    for nm, row in zip(layout, slots):
        if nm == 'dash+hurt':
            add(f'{prefix}_dash', frames(row[:4])); add(f'{prefix}_hurt', frames(row[4:], True))
        else:
            add(f'{prefix}_{nm}', frames(row, nm in ('idle', 'run')))
    print(' ', fname, '->', prefix, len(layout), 'rows', f'scale {sc:.3f}')
    return True


MANIFEST = json.load(open(os.path.join(HERE, 'sprites.json'), encoding='utf-8'))
for c in MANIFEST['characters']:
    char_sheet(c['prefix'], c['file'], c['layout'])

# ---------------- 아이콘 시트 (스탯 카드 + 기술, 가운데 기준점)
ICON_LIFT = 0.55   # 아이콘 원본이 검붉은 색 위주라 작게 줄이면 형체가 묻힌다. 감마로 중간톤을 올린다(0.7 보다 방패·장화·단두대가 읽힘)
def icon_sheet(fname, ids, n_rows, n_cols, size=96):
    path = os.path.join(SRC, fname)
    if not os.path.exists(path):
        return
    G = strip_bg(np.array(Image.open(path).convert('RGBA')))
    rows = sheet_rows(G, n_rows)
    got = [b for r in rows for b in r]
    if len(rows) != n_rows or any(len(r) != n_cols for r in rows):
        print('  !', fname, 'icon grid', [len(r) for r in rows], '- skipped'); return
    # 픽셀 아이콘 두 벌: ic_ = 24텍셀(상점·레벨업 카드), ics_ = 16텍셀(HUD 기술 칸처럼 작은 자리). 프레임 크기는 둘 다 월드 size
    for nm, (x0, y0, x1, y1) in zip(ids, got):
        sub = G[y0:y1, x0:x1]
        ys, xs = np.where(sub[..., 3] > 60)
        sub = sub[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        h, w = sub.shape[:2]
        for pre, T in (('ic_', 24), ('ics_', 16)):
            f = max(w, h) / (T - 2)
            img, tx, ty = pixelate(sub, w / 2, h / 2, f, lift=ICON_LIFT)
            k = size / T
            add(pre + nm, [(img, tx * k, ty * k, k)])
    print(' ', fname, '-> icons', len(got))
for c in MANIFEST['icons']:
    icon_sheet(c['file'], c['ids'], c['rows'], c['cols'])

# ---------------- 아이템 시트 (2x2: 닫힌 상자, 열린 상자, 회복 구슬, 피의 자석) — 상자는 바닥 기준, 나머지는 가운데
def item_sheet(fname):
    path = os.path.join(SRC, fname)
    if not os.path.exists(path):
        return
    G = strip_bg(np.array(Image.open(path).convert('RGBA')))
    rows = sheet_rows(G, 2)
    if len(rows) != 2 or any(len(r) != 2 for r in rows):
        print('  !', fname, 'item grid', [len(r) for r in rows], '- skipped'); return
    spec = [('it_chest', 92, 'bottom'), ('it_chest_open', 92, 'bottom'), ('it_orb', 40, 'center'), ('it_magnet', 38, 'center')]
    for (nm, size, anc), (x0, y0, x1, y1) in zip(spec, [b for r in rows for b in r]):
        sub = G[y0:y1, x0:x1]
        ys, xs = np.where(sub[..., 3] > 60)
        sub = sub[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        h, w = sub.shape[:2]
        k = size / w if anc == 'bottom' else size / max(w, h)       # 원본 px → 월드
        img, tx, ty = pixelate(sub, w / 2, h if anc == 'bottom' else h / 2, PX / k)
        add(nm, [(img, tx * PX, ty * PX, PX)])
    print(' ', fname, '-> items')
for c in MANIFEST['items']:
    item_sheet(c['file'])

# ---------------- 기술 이펙트 시트 (검은 배경 → 밝기를 알파로, 가산 합성용). 줄마다 6프레임
def fx_sheet(fname, names):
    path = os.path.join(SRC, fname)
    if not os.path.exists(path):
        return
    G = np.array(Image.open(path).convert('RGBA'))
    if (G[..., 3] < 10).mean() < 0.3:                     # 불투명 검정 배경: 밝기를 알파로
        rgb = G[..., :3].astype(float)
        lum = rgb.max(axis=2)
        a = np.clip((lum - 18) / (200 - 18), 0, 1)
        G = G.copy()
        G[..., 3] = (a * 255).astype(np.uint8)
        G[..., :3] = np.clip(rgb / np.maximum(a[..., None], 1e-3), 0, 255).astype(np.uint8)   # 알파로 나눠 색 보존
    m = G[..., 3] > 60
    prof = m.sum(1).astype(float)
    bands = runs(prof, 4, 20)
    if len(bands) != len(names):
        ys = np.where(m.any(1))[0]
        c = grid_cuts(prof, ys.min(), ys.max() + 1, len(names))
        bands = [(c[i], c[i + 1]) for i in range(len(names))]
    for (nm, anc), (y0, y1) in zip(names, bands):
        xs = np.where(m[y0:y1].any(0))[0]
        cc = grid_cuts(m[y0:y1].sum(0).astype(float), xs.min(), xs.max() + 1, 6)
        def make(b):
            fr = []
            for i in range(6):
                sub = G[y0:y1, cc[i]:cc[i + 1]]
                yy, xx = np.where(sub[..., 3] > 30)
                if not len(yy):
                    continue
                t, b_ = yy.min(), yy.max() + 1
                k = 0.5 * b                                       # 원본 px → 월드
                img, tx, ty = pixelate(sub, (cc[i + 1] - cc[i]) / 2, b_ if anc == 'bottom' else (y1 - y0) / 2, PX / k,
                                       outline=False, add=nm != 'sk_pool')     # 웅덩이만 보통 합성, 나머지는 가산 합성
                fr.append((img, tx * PX, ty * PX, PX))
            return fr
        add_fx(nm, make)
    print(' ', fname, '-> fx', [n for n, _ in names])
for c in MANIFEST['fx']:
    fx_sheet(c['file'], [tuple(r) for r in c['rows']])

for c in MANIFEST['words']:
    p = os.path.join(SRC, c['file'])
    if os.path.exists(p):
        for nm, fr in zip(c['names'], glyph_rows(p, 1, 44, outline_r=9, tex_h=12)):
            add(nm, fr)

# ---------------- 패킹 (높이순 선반 배치). 한 장이 PAGE_H 를 넘으면 다음 장(atlas1.png …)으로 넘긴다
# 프레임: (그림, 기준점 x, y [월드], 텍셀 하나의 월드 크기 k). 아틀라스에는 텍셀 그대로(1텍셀 = 1px) 넣고,
# atlas.js 에는 [x, y, 월드 폭, 월드 높이, 기준점 x, y, 장, k] 로 적는다. 원본 칸 크기 = 월드 크기 / k (02_sprites.js drawA)
items = [(nm, i, t[0], t[1], t[2], t[3] if len(t) > 3 else 1) for nm, fl in A.items() for i, t in enumerate(fl)]
order = sorted(range(len(items)), key=lambda k: -items[k][2].size[1])
AW, PAGE_H = 2048, 2048
page = x = y = rowh = 0
pos, heights = {}, []
for k in order:
    img = items[k][2]
    w, h = img.size
    if x + w > AW:
        x = 0; y += rowh + 2; rowh = 0
    if y + h > PAGE_H:
        heights.append(y); page += 1; x = y = rowh = 0
    pos[k] = (page, x, y)
    x += w + 2
    rowh = max(rowh, h)
heights.append(y + rowh)
pages = [Image.new('RGBA', (AW, hh), (0, 0, 0, 0)) for hh in heights]
meta = {}
for k, (nm, i, img, ax, ay, kt) in enumerate(items):
    pg, x0, y0 = pos[k]
    pages[pg].paste(img, (x0, y0))
    r = lambda v: int(v) if float(v).is_integer() else round(v, 3)
    fr = [x0, y0, r(img.size[0] * kt), r(img.size[1] * kt), r(ax), r(ay)]
    if kt != 1:
        fr += [pg, r(kt)]
    elif pg:
        fr.append(pg)
    meta.setdefault(nm, []).append(fr)

import hashlib, glob
os.makedirs(os.path.join(HERE, 'assets'), exist_ok=True)
for old in glob.glob(os.path.join(HERE, 'assets', 'atlas*.png')):
    os.remove(old)
srcs, total = [], 0
for pg, im in enumerate(pages):
    png = os.path.join(HERE, 'assets', f'atlas{pg}.png')
    im.save(png, 'PNG', optimize=True)
    total += os.path.getsize(png)
    ver = hashlib.sha1(open(png, 'rb').read()).hexdigest()[:10]     # 캐시 무효화: 그림이 바뀌면 주소가 바뀐다
    srcs.append(f'assets/atlas{pg}.png?v={ver}')
js = ('// build.py 가 생성한다. 직접 고치지 말 것\n"use strict";\n'
      f'const ATLAS_PX = {PX};   // 월드 스프라이트 텍셀 하나의 월드 크기\n'
      'const ATLAS_SRC = ' + json.dumps(srcs) + ';\n'
      'const ATLAS = ' + json.dumps(meta, separators=(',', ':')) + ';\n')
open(os.path.join(HERE, 'assets', 'atlas.js'), 'w', encoding='utf-8', newline='\n').write(js)
print('ok', len(pages), 'page(s)', [p.size for p in pages], f'{total // 1024} KB', {k: len(v) for k, v in meta.items()})
stamp_index()

if '--preview' in sys.argv:
    # 각 애니메이션을 한 줄로: 모든 프레임을 같은 기준점에 맞춰 텍셀 그대로 Z배(최근접) 키워 그린다. 노란 십자 = 기준점
    Z = 3
    allrows = list(A.items())
    p = sys.argv[sys.argv.index('--preview') + 1]
    for c in range(0, len(allrows), 12):
        rows = allrows[c:c + 12]
        CW = max(max(t[0].size[0] for t in fl) for _, fl in rows) * Z + 16
        CH = max(max(t[0].size[1] for t in fl) for _, fl in rows) * Z + 24
        prev = Image.new('RGBA', (CW * 8, CH * len(rows)), (70, 66, 80, 255))
        dr = ImageDraw.Draw(prev)
        for r, (nm, fl) in enumerate(rows):
            for i, t in enumerate(fl[:8]):
                img, ax, ay = t[:3]; kt = t[3] if len(t) > 3 else 1
                big = img.resize((img.size[0] * Z, img.size[1] * Z), Image.NEAREST)
                ox, oy = i * CW + CW // 2, r * CH + CH - 8
                prev.alpha_composite(big, (int(ox - ax / kt * Z), int(oy - ay / kt * Z)))
                dr.line([ox - 6, oy, ox + 6, oy], fill=(255, 255, 0)); dr.line([ox, oy - 6, ox, oy + 6], fill=(255, 255, 0))
            dr.text((4, r * CH + 4), nm, fill=(255, 255, 255))
        fn = f'{p}_{c // 12}.png'
        prev.convert('RGB').save(fn)
        print('preview', fn)
