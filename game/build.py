"""스프라이트 시트들에서 프레임을 잘라 하나의 아틀라스로 묶는다.
출력: assets/atlas.png (그림), assets/atlas.js (프레임 좌표: const ATLAS_SRC / ATLAS)
실행: py -I build.py          (프레임 확인용 미리보기: py -I build.py --preview <경로접두어>)
새로 생성한 시트(캐릭터·아이콘·아이템·이펙트·단어)는 sprites.json 에 한 줄 추가하면 된다. README.md 참고.
"""
import importlib.util, json, io, os, sys
from PIL import Image, ImageDraw
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tone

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
    'mon': 'monsters_v2.png',
    'boss': 'bosses_v2.png',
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
#  4. 주변과 다른 외톨이 텍셀·1~2 텍셀 얼룩을 이웃 색으로(_despeckle, P-05·P-13), 원래의 검은 테두리를 한 겹 걷고 같은 색 1텍셀 외곽선을 새로 두른다(P-11)
PX = 1.6        # 텍셀 하나 = 월드 1.6 단위. 게임 카메라가 1.25배라 화면 논리 2px (03_state.js cam.zoom, 02_sprites.js drawA)
PAL_DOC = json.load(open(os.path.join(HERE, 'assets', 'palette.json'), encoding='utf-8'))
PAL_HEX = [h for r in PAL_DOC['ramps'].values() for h in r]
PAL = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in PAL_HEX], np.uint8)
ICON_HEX = PAL_HEX + PAL_DOC['icon_only']      # 손으로 찍는 아이콘만 쓰는 색(독의 녹색). PAL 에 넣으면 모든 시트의 색 맞춤이 바뀐다
ICON_PAL = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in ICON_HEX], np.uint8)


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


_D8 = [(dy, dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx]
_WK = np.array([0.7 if dy and dx else 1.0 for dy, dx in _D8])             # 가로세로 이웃 1, 대각 0.7
_DE = np.sqrt(((PAL_LAB[:, None] - PAL_LAB[None]) ** 2).sum(-1))
ACCENT = np.hypot(PAL_LAB[:, 1], PAL_LAB[:, 2]) >= 0.13                    # 눈의 빨강, 불꽃 주황·노랑, 유령 청록
SIM = _DE < 0.1                                                            # 거의 같은 색(램프 한 칸보다 가까움)
_FAM = np.array([{'ash': 'grey', 'steel': 'grey', 'dark': 'grey', 'flesh': 'red', 'blood': 'red', 'bone': 'tan', 'gold': 'tan'}.get(k, k)
                 for k, r in PAL_DOC['ramps'].items() for _ in r])
KIN = (_FAM[:, None] == _FAM[None]) & (_DE < 0.16)                         # 같은 계열 이웃 칸(회색·붉은·누런 램프는 둘씩 한 계열)
CONN = SIM | KIN                                                           # 한 덩어리로 치는 색


def _nb8(a, fill):
    H, W = a.shape
    p = np.pad(a, 1, constant_values=fill)
    return np.stack([p[1 + dy:H + 1 + dy, 1 + dx:W + 1 + dx] for dy, dx in _D8], -1)


def _vote(v, rel, own):
    """v: 대상마다 8 이웃 색, rel[own, 이웃]: 표를 줄 이웃. 돌려줌: (고른 색, 그 표 수)"""
    votes = np.zeros((len(own), len(PAL)))
    for k in range(8):
        ok = (v[:, k] >= 0) & rel[own, np.maximum(v[:, k], 0)]
        votes[np.nonzero(ok)[0], v[ok, k]] += _WK[k]
    votes = votes + (votes @ SIM - votes) * 0.5         # 거의 같은 색의 표는 반만 보탠다(섞인 둘레에서 다수 색 찾기)
    best = (votes - 0.01 * _DE[own]).argmax(-1)         # 비기면 원래 색에 가까운 쪽
    return best, votes[np.arange(len(own)), best]


def _despeckle(idx, rounds=3):
    """얼룩 정리(P-05·P-13, 블라인드 감사 4번). 손 픽셀아트는 색을 덩어리로 모으고, 낱개 점은 눈·빛 같은 강조에만 쓴다.
     1. 대비 얼룩: 거의 같은 색·같은 계열 이웃 칸(CONN)끼리 8방향으로 이어진 덩어리가 1~2 텍셀뿐 → 둘레에서 가장 많이 닿은 색으로
     2. 램프 얼룩: 같은 색 이웃이 하나도 없는 텍셀 → 같은 계열 이웃 칸(KIN) 중 가장 많이 닿은 색으로(회색 머리의 잿빛 점 등)
    칙칙한 둘레 속의 강조색 점(얼굴의 빨간 눈 등)은 남기고, 강조색에 둘러싸인 강조색 점(불덩이 얼룩)만 정리한다.
    색만 바꾸고 알파(실루엣)는 건드리지 않는다"""
    for _ in range(rounds):
        nb = _nb8(idx, -1)
        own0 = np.maximum(idx, 0)
        nbc = np.maximum(nb, 0)
        keep = ACCENT[own0] & ((ACCENT[nbc] & (nb >= 0)).sum(-1) <= 2)
        near = (nb >= 0) & CONN[own0[..., None], nbc]
        cnt = near.sum(-1)
        pair = (cnt == 1) & (near & (_nb8(cnt, 0) == 1)).any(-1)
        hard = (idx >= 0) & ((cnt == 0) | pair) & ~keep
        soft = (idx >= 0) & ~(nb == idx[..., None]).any(-1) & ~hard & ~keep
        new = idx.copy()
        for tgt, rel, need in ((hard, ~CONN, 2.0), (soft, KIN & ~np.eye(len(PAL), dtype=bool), 1.7)):
            if tgt.any():
                ty, tx = np.nonzero(tgt)
                best, n = _vote(nb[ty, tx], rel, idx[ty, tx])
                ok = n >= need
                new[ty[ok], tx[ok]] = best[ok]
        if (new == idx).all():
            break
        idx = new
    return idx


HALO = [False]                                                              # 지금 자르는 시트에서 바깥 테두리를 지울지(sprites.json 의 halo)
def _unhalo(idx):
    """굵은 검은 외곽선 바깥에 한 텍셀 두께로 남은 밝은 줄(원본의 번진 가장자리)을 지운다. 모든 텍셀이 바깥에 닿은 덩어리만 지우므로 몸과 무기는 남는다"""
    m = idx >= 0
    lit = m & (PAL_LAB[np.maximum(idx, 0), 0] >= 0.2)
    ext = (_nb8(idx, -1) < 0).any(-1)
    seen = np.zeros_like(m); out = idx.copy(); H, W = m.shape
    for y, x in zip(*np.nonzero(lit & ext)):
        if seen[y, x]:
            continue
        seen[y, x] = True; st, got = [(y, x)], []
        while st:
            a, b = st.pop(); got.append((a, b))
            for dy, dx in _D8:
                i, j = a + dy, b + dx
                if 0 <= i < H and 0 <= j < W and lit[i, j] and not seen[i, j]:
                    seen[i, j] = True; st.append((i, j))
        if all(ext[p] for p in got):
            for p in got:
                out[p] = -1
    return out


# ---------------- 면으로 찍기(블라인드 그림 심사 2026-12-30: '몸 안쪽이 뜻 없는 얼룩'). 칸마다 따로 가장 많은 색을 고르면 비슷하게 어두운
# 남색·갈색·자주가 한 옷 안에 섞인다. 사람은 인물마다 쓸 색을 먼저 몇 개로 정해 놓고 면을 채운다. 여기서도 그렇게 한다:
#  1. 인물(또는 물건)마다 색을 정해 둔다(choose_set). 눈·불꽃처럼 좁고 선명한 색은 넓이와 상관없이 자리를 준다
#  2. 칸의 색은 원본과의 차이에 이웃과 색이 갈리는 값을 더해 고른다(area_label). 원본에 또렷한 경계가 있는 자리는 갈려도 값이 싸다
PAINT = [None]                                                              # 지금 찍는 그림의 색 번호들. None 이면 예전처럼 48색에서 칸마다 고른다
SETS = {}


def tone_dist(lab):
    """OKLab (N,3) → 48색까지의 거리. 어두운 색끼리는 색상 차이를 덜 친다: 어두운 옷의 푸른 점과 갈색 점은 같은 옷이다"""
    L = np.minimum(lab[:, None, 0], PAL_LAB[None, :, 0])
    k = 0.35 + 0.65 * np.clip((L - 0.15) / 0.45, 0, 1)
    d = lab[:, None, :] - PAL_LAB[None]
    return 1.4 * d[..., 0] ** 2 + 1.6 * k * (d[..., 1] ** 2 + d[..., 2] ** 2)


# 자동으로 고른 색이 마음에 안 드는 인물은 손으로 적는다
HAND_SETS = {
    # 사신: 흰 머리 넷, 남색 옷 넷, 망토 안감 셋, 살빛 하나, 눈
    'rp': '060608 141013 242234 333941 4a5462 6d758d 8b93af b3b9d1 dae0ea 422433 73172d b4202a df3e23 fad6b8',
    # 해골 기사: 갈색 갑옷이 진흙처럼 뭉쳐 보였다. 쇠는 잿빛 다섯, 망토는 핏빛 셋
    'knight 새 시트': '060608 141013 1b1b1b 272727 3d3d3d 5d5d5d 858585 b4b4b4 3b1725 73172d b4202a df3e23',
    'brute': '060608 141013 3b1725 422433 5b3138 71413b 8e5252 272727 3d3d3d 796755 c7b08b e4d2aa b4202a df3e23',
}


def choose_set(rgb, k):
    """rgb: 불투명한 원본 픽셀 (N,3). 이 그림을 칠할 팔레트 번호 k 개"""
    r = np.random.default_rng(7)
    px = rgb if len(rgb) <= 9000 else rgb[r.choice(len(rgb), 9000, replace=False)]
    lab = oklab(px)
    D = np.minimum(tone_dist(lab), 0.05)
    vivid = np.hypot(lab[:, 1], lab[:, 2]) >= 0.115
    hue = np.degrees(np.arctan2(lab[:, 2], lab[:, 1])) % 360
    got = [OUT_I]
    for lo, hi in ((340, 45), (45, 110), (110, 230), (230, 340)):           # 붉은 눈과 망토, 불꽃과 금, 넋불, 보라
        m = vivid & ((hue >= lo) & (hue < hi) if lo < hi else (hue >= lo) | (hue < hi))
        share = m.mean()
        cand = np.nonzero(np.hypot(PAL_LAB[:, 1], PAL_LAB[:, 2]) >= 0.09)[0]
        for _ in range(0 if share < 0.0008 else 1 if share < 0.012 else 2 if share < 0.09 else 3):
            cur = D[m][:, got].min(1)
            gain = [np.minimum(cur, D[m][:, c]).sum() if c not in got else 1e9 for c in cand]
            got.append(int(cand[int(np.argmin(gain))]))
    must = len(got)
    while len(got) < k:
        cur = D[:, got].min(1)
        gain = [np.minimum(cur, D[:, c]).sum() if c not in got else 1e9 for c in range(len(PAL))]
        got.append(int(np.argmin(gain)))
    for _ in range(2):                                                      # 먼저 고른 색이 나중 색 때문에 쓸모없어졌으면 바꾼다
        for i in range(must, len(got)):
            rest = got[:i] + got[i + 1:]
            cur = D[:, rest].min(1)
            got[i] = int(np.argmin([np.minimum(cur, D[:, c]).sum() if c not in rest else 1e9 for c in range(len(PAL))]))
    return np.array(sorted(got))


def opaque(G, n=6000):
    a = np.asarray(G); p = a[a[..., 3] >= 200][:, :3]
    return p if len(p) <= n else p[np.random.default_rng(3).choice(len(p), n, replace=False)]


def use_paint(who=None, src=None, k=12):
    """who 의 색을 쓴다. 처음이면 src(RGBA 그림 하나 또는 여러 장)에서 고른다. use_paint() 는 끄기"""
    if who is None:
        PAINT[0] = None; return
    if who not in SETS:
        srcs = src if isinstance(src, (list, tuple)) else [src]
        SETS[who] = (np.array(sorted(PAL_HEX.index(h) for h in HAND_SETS[who].split())) if who in HAND_SETS
                     else choose_set(np.concatenate([opaque(s) for s in srcs]), k))
        print('  색', who, ' '.join(PAL_HEX[i] for i in SETS[who]))
    PAINT[0] = SETS[who]


def area_label(lab, cell, n, shape, lam=0.0055):
    """lab: 불투명 원본 픽셀 색, cell: 그 픽셀이 든 칸 번호, n: 칸마다 불투명 픽셀 수. 돌려줌: 칸마다 팔레트 번호"""
    sel, (h, w) = PAINT[0], shape
    D = np.minimum(tone_dist(lab)[:, sel], 0.03)
    wt = 1 + 7 * np.clip((np.hypot(lab[:, 1], lab[:, 2]) - 0.1) / 0.1, 0, 1.5)         # 선명한 색은 몇 픽셀이라도 칸을 차지한다(눈)
    sw = np.maximum(np.bincount(cell, wt, h * w), 1e-6)
    U = np.stack([np.bincount(cell, D[:, j] * wt, h * w) / sw for j in range(len(sel))], -1).reshape(h, w, -1)
    mean = np.stack([np.bincount(cell, lab[:, j], h * w) / np.maximum(n, 1) for j in range(3)], -1).reshape(h, w, 3)
    on = (n > 0).reshape(h, w)
    vivid = (sw / np.maximum(n, 1)).reshape(h, w) > 3.2
    pm, pv = np.pad(mean, ((1, 1), (1, 1), (0, 0))), np.pad(vivid, 1)
    ties = []
    for (dy, dx), wk in zip(_D8, _WK):
        o = np.s_[1 + dy:h + 1 + dy, 1 + dx:w + 1 + dx]
        e = np.exp(-((pm[o] - mean) ** 2).sum(-1) / 0.085 ** 2) * wk
        ties.append(np.where(vivid != pv[o], e * 0.25, e)[..., None])
    Q = None
    for i in range(16):                                                     # 식혀 가며 되풀이(평균장): 처음에는 여러 색을 열어 두고 끝에는 하나로 굳는다
        T = 0.004 * 0.15 ** (i / 15)
        E = U
        if Q is not None:
            P = np.pad(Q, ((1, 1), (1, 1), (0, 0)))
            E = U - lam * sum(P[1 + dy:h + 1 + dy, 1 + dx:w + 1 + dx] * t for (dy, dx), t in zip(_D8, ties))
        E = E - E.min(-1, keepdims=True)
        Q = np.exp(-E / T); Q = Q / Q.sum(-1, keepdims=True) * on[..., None]
    return sel[Q.argmax(-1)]


def pixelate(sub, ax, ay, f, outline=True, add=False, shift=None, cov=0.5, lift=1.0, dull=False):
    """sub: RGBA 원본 조각, (ax, ay): 기준점(원본 px), f: 텍셀 하나에 드는 원본 px 수.
    add: 가산 합성 이펙트(밝기 = 빛). 알파를 색에 곱해 불투명한 어두운~밝은 색으로 만든다(검정 = 안 보임).
    돌려줌: (텍셀 그림, 기준점 텍셀 x, y) — 기준점은 정수 텍셀"""
    sub = np.asarray(sub)
    if shift:
        sub = hue_shift(sub, *shift)
    if lift != 1.0:                                    # 어두운 그림(아이콘)의 중간톤 끌어올리기: 감마
        up = np.round(255 * (sub[..., :3] / 255.0) ** lift).astype(np.uint8)
        mx, mn = sub[..., :3].max(-1).astype(int), sub[..., :3].min(-1).astype(int)
        sub = sub.copy()                               # dull: 칙칙한 색만 올린다. 붉은 망토와 눈은 바래지 않게 그대로
        sub[..., :3] = np.where(((mx - mn) * 2 > mx + 8)[..., None], sub[..., :3], up) if dull else up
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
    if PAINT[0] is not None and not add:
        cell = (TY * nx + TX)[op]
        n, tot = np.bincount(cell, minlength=nx * ny), np.bincount((TY * nx + TX).ravel(), minlength=nx * ny)
        idx = area_label(oklab(sub[..., :3][op]), cell, n, (ny, nx)) if op.any() else np.zeros((ny, nx), np.int64)
        return _finish(np.where((n >= np.maximum(1, tot * cov)).reshape(ny, nx), idx, -1), ax, ay, gx0, gy0, f, outline, 1)
    cnt = np.zeros((ny, nx, P + 1))
    np.add.at(cnt, (TY.ravel(), TX.ravel(), q.ravel()), 1)
    wc = np.zeros((ny, nx, P + 1))
    np.add.at(wc, (TY.ravel(), TX.ravel(), q.ravel()), wt.ravel())
    tot = cnt.sum(-1)
    idx = np.where(tot - cnt[..., P] >= np.maximum(1, tot * cov), wc[..., :P].argmax(-1), -1)
    idx = _denoise(idx)
    return _finish(idx, ax, ay, gx0, gy0, f, outline, 0 if add else 3)


def _finish(idx, ax, ay, gx0, gy0, f, outline, rounds):
    """텍셀 번호 → 얼룩 정리, 외곽선, 잘라 내기. 돌려줌은 pixelate 와 같다"""
    if outline and rounds:                             # 얼룩 정리는 외곽선을 두르는 그림만(빛 이펙트의 낱개 점은 불티라 둔다)
        idx = _despeckle(idx, rounds)
        if HALO[0]:
            idx = _unhalo(idx)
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
    """mode: head | cell | feet | center | bottom | mid | lying | propfeet | blob. scale: 원본 px → 월드 단위. reg: 반복 동작이면 몸통 위치 맞추기.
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
        elif mode == 'lying':     # 대시처럼 몸이 거의 눕는 자세: 기준점(= 게임의 발밑 그림자)을 몸 한가운데 밑, 가장 낮은 픽셀에 둔다
            ax, ay = bxs.mean(), r['m'][1].max() + 1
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
# 시트의 마지막 두 칸(5, 6)은 서 있는 그림을 옆으로 눕힌 모양이라(블라인드 감사 6번, P-09) 팔을 뻗고 엎어진 4번에서 멈춘다.
# 칸 수는 7 그대로 둔다(09_player.js 가 주인공 칸 수로 모든 캐릭터의 쓰러짐 시간을 나눈다). 그래서 4번을 두 번 더 둔다
d2 = anim('hx', 418, 612, 125, 1505, 7, 'feet', S_HX, hero=True, take=[3, 4])
add('death', d1 + d2 + [d2[-1]] * 2)
add('dash', anim('hx', 620, 776, 125, 1175, 4, 'lying', S_HX, hero=True))
add('charge', anim('hx', 780, 1012, 118, 980, 4, 'head', S_HX, hero=True))
for nm, (y0, y1) in zip(['atk1', 'atk2', 'atk3', 'spc'], [(15, 245), (245, 520), (520, 760), (760, 1024)]):
    add(nm, anim('ha', y0, y1, 0, 1536, 6, 'cell', S_HA, hero=True))

# ---------------- 몬스터
# 2026-12-26 주인공 화풍으로 다시 그린 시트(monsters_v2, bosses_v2). 예전 원본 두 장은 저장소 루트에 그대로 있다.
# monsters_v2 는 줄마다 7칸: 걷기는 모두, 공격은 앞 6칸, 사망은 마지막 칸(누운 자세)으로 끝낸다
# 보라 빼기(U-01): 월드 시트의 적 투사체는 청록 넋불로, 저주 아이콘은 검붉은 색으로
GHOST, WINE = (245, 320, 180, 0.12), (245, 320, 345, 0.10)
A6, D6 = [0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 6]
def mon(name, y0, y1, mode, sc, take=None, reg=False):
    add(name, anim('mon', y0, y1, 11, 1005, 7, mode, sc, take=take, reg=reg))
def big(name, y0, y1, sc, take=None, reg=False, **pix):
    add(name, anim('boss', y0, y1, 0, 1254, 6, 'feet', sc, take=take, reg=reg, **pix))
GS, BS, SS = 0.70, 0.65, 0.72
mon('ghoul_walk', 15, 150, 'bottom', GS, reg=True)
# 걷기 줄의 다리 움직임이 작아서, 두 걸음마다 몸을 1텍셀씩 들어 절뚝이는 느낌을 준다
A['ghoul_walk'] = [(im, ax, ay + (PX if i % 4 in (1, 2) else 0), k) for i, (im, ax, ay, k) in enumerate(A['ghoul_walk'][:4] + A['ghoul_walk'][4:7] + A['ghoul_walk'][:1])]
mon('ghoul_atk', 155, 285, 'bottom', GS, A6)
mon('ghoul_hurt', 292, 420, 'bottom', GS, [0, 1])
mon('ghoul_death', 428, 550, 'bottom', GS, D6)
mon('bat_walk', 565, 675, 'center', BS)
mon('bat_atk', 690, 790, 'center', BS, A6)
# 시트의 날갯짓 줄은 날개가 거의 멈춰 있다. 날개를 접은 공격 칸과 섞어 위 → 중간 → 접음 → 중간으로 친다
A['bat_walk'] = [A['bat_walk'][0], A['bat_walk'][3], A['bat_atk'][3], A['bat_atk'][0], A['bat_atk'][5], A['bat_atk'][2]]
mon('bat_hurt', 810, 915, 'center', BS, [0, 1])
mon('bat_death', 925, 1020, 'bottom', BS, D6)
mon('skull_walk', 1032, 1135, 'center', SS)
mon('skull_atk', 1140, 1250, 'center', SS, A6)
mon('skull_hurt', 1252, 1372, 'center', SS, [0, 1])
mon('skull_death', 1380, 1500, 'bottom', SS, D6)
RS, KS = 1.05, 1.36
big('brute_walk', 5, 158, RS, reg=True)
big('brute_atk', 160, 322, RS)
big('brute_hurt', 325, 488, RS, [0, 1])
big('brute_death', 492, 626, RS)
KL = dict(lift=0.78, dull=True)                                    # 거의 검은 갑옷이라 어두운 바닥에 묻힌다: 중간톤을 올린다
big('knight_walk', 630, 781, KS, reg=True, **KL)
big('knight_atk', 783, 955, KS, **KL)
big('knight_dash', 960, 1093, KS, **KL)
big('knight_death', 1096, 1240, KS, **KL)
def thick_ring(fr):
    """외곽선을 한 텍셀 더 두른다: 새로 그린 두 보스(테두리 두 텍셀)와 나란히 서게"""
    im, ax, ay, k = fr
    a = np.pad(np.asarray(im), ((1, 1), (1, 1), (0, 0))).copy()
    m = a[..., 3] > 0
    a[_dilate4(m) & ~m] = (*PAL[OUT_I], 255)
    return Image.fromarray(a), ax + PX, ay + PX, k
for nm in ('walk', 'atk', 'dash', 'death'):
    A['knight_' + nm] = [thick_ring(f) for f in A['knight_' + nm]]

# ---------------- 색 바꾼 변종(palette swap): 같은 그림을 다른 램프로 다시 칠한다. 48색 팔레트 안의 색만 쓴다.
# 원래 색을 밝기(OKLab L) 단계로 나눠, 단계마다 새 램프의 색 하나로 바꾼다. keep 보다 어두운 색(외곽선·가장 깊은 그림자)은 그대로.
# accent: 채도 높은 빨강(눈, 피)을 따로 바꿀 색(밝기 단계별). keep_red: 채도 높은 빨강(눈, 핏자국)은 그대로 둔다.
def ramp_lut(keep, tones, accent=None, keep_red=False):
    rgb = PAL.astype(int)
    lab = PAL_LAB
    table = {}
    for i, h in enumerate(PAL_HEX):
        L, C = lab[i, 0], float(np.hypot(lab[i, 1], lab[i, 2]))
        hue = float(np.degrees(np.arctan2(lab[i, 2], lab[i, 1])) % 360)
        red = C >= 0.045 and (hue >= 340 or hue <= 35)
        if L < keep or (keep_red and red and C >= 0.1):
            continue
        if accent and red and C >= 0.12:
            t = next(c for u, c in accent if L < u)
        else:
            t = next(c for u, c in tones if L < u)
        table[tuple(rgb[i])] = tuple(int(t[j:j + 2], 16) for j in (0, 2, 4))
    return {k: v for k, v in table.items() if k != v}


def recolor(img, lut):
    a = np.array(img.convert('RGBA')); o = a.copy()     # 원래 색으로 찾는다(바꾼 색이 다시 바뀌지 않게)
    for k, v in lut.items():
        m = (o[..., 3] > 0) & (o[..., 0] == k[0]) & (o[..., 1] == k[1]) & (o[..., 2] == k[2])
        a[m, :3] = v
    return Image.fromarray(a, 'RGBA')


def ramp_swap(src, dst, keep, tones, accent=None, keep_red=False):
    lut = ramp_lut(keep, tones, accent, keep_red)
    for an in [n for n in A if n.startswith(src + '_')]:
        add(dst + an[len(src):], [(recolor(fr[0], lut),) + tuple(fr[1:]) for fr in A[an]])
# 돌진형 구울: 녹슨 주황(어두운 갈색 → 녹 → 주황, 눈은 노랑)
ramp_swap('ghoul', 'ghoulC', 0.2, [(0.29, '322b28'), (0.40, '71413b'), (0.52, '8e5252'), (0.62, 'bb7547'), (0.75, 'fa6a0a'), (9, 'f9a31b')],
          accent=[(0.55, 'f9a31b'), (9, 'ffd541')])
# 자폭형 박쥐: 독 빛(청록 막, 밝은 민트, 노란 눈·반점). 팔레트에 순수한 녹색은 없어서 ghost 램프와 노랑으로 만든다.
# 터지는 적이라 바닥(어두운 회색)에서 잘 보이게 보통 박쥐보다 한 단계 밝게 칠한다
ramp_swap('bat', 'batX', 0.2, [(0.24, '122020'), (0.34, '477d85'), (0.45, '20d6c7'), (9, 'a6fcdb')],
          accent=[(0.55, 'ffd541'), (9, 'fef3c0')])
# 최종 보스: 창백한 판(어두운 쪽은 잿빛, 밝은 쪽은 뼈 색, 붉은 눈과 핏자국은 그대로)
ramp_swap('knight', 'knightP', 0.13, [(0.2, '3d3d3d'), (0.25, '5d5d5d'), (0.31, '858585'), (0.38, 'a08662'), (0.5, 'c7b08b'), (0.66, 'e4d2aa'), (9, 'ffffff')],
          keep_red=True)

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
    if bg.min() > 190:                                 # 밝은 배경이 외곽선에 번진 회색 테: 배경에 닿은 밝은 무채색을 몇 겹 더 걷는다(검은 외곽선에서 멈춘다)
        pale = (rgb.min(axis=2) > 70) & (rgb.max(axis=2) - rgb.min(axis=2) < 40)
        for _ in range(4):
            seen |= dilate(seen, 1) & pale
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
    """4방향 연결 성분: 라벨 배열과 성분별 픽셀 수. 줄마다 이어진 토막을 찾고, 윗줄 토막과 겹치면 한 덩어리로 묶는다"""
    H, W = m.shape
    d = np.diff(np.pad(m.astype(np.int8), ((0, 0), (1, 1))), axis=1)
    segs, par, prev = [], [], []
    def root(a):
        while par[a] != a:
            par[a] = par[par[a]]; a = par[a]
        return a
    for y in range(H):
        cur = []
        for x0, x1 in zip(np.nonzero(d[y] == 1)[0].tolist(), np.nonzero(d[y] == -1)[0].tolist()):
            k = len(par); par.append(k); segs.append((y, x0, x1)); cur.append((x0, x1, k))
            for p0, p1, pk in prev:
                if p0 < x1 and x0 < p1:
                    a, b = root(k), root(pk); par[max(a, b)] = min(a, b)
        prev = cur
    lab, sizes, num = np.zeros((H, W), np.int32), [0], {}
    for k, (y, x0, x1) in enumerate(segs):
        r = root(k)
        if r not in num:
            num[r] = len(sizes); sizes.append(0)
        lab[y, x0:x1] = num[r]; sizes[num[r]] += x1 - x0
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


def open_sheet(path, teal=False):
    """시트를 열어 배경을 지운다. 녹색 배경이면 가장자리에 남은 초록 번짐도 뺀다. teal: 청록 천을 두른 캐릭터는 파랑보다 초록이 센 곳만"""
    raw = np.array(Image.open(path).convert('RGBA'))
    G = strip_bg(raw)
    if (raw[..., 3] < 10).mean() > 0.3:
        return G
    near = dilate(G[..., 3] < 100, 4)                  # 흰 머리·칼날 가장자리에 남는 초록 번짐(청록 점)
    rg = G[..., :3].astype(int)
    if teal:
        near &= rg[..., 1] > rg[..., 2] * 1.12
    G[..., 1] = np.where(near, np.minimum(rg[..., 1], (rg[..., 0] + rg[..., 2]) // 2 + 4), rg[..., 1])
    return G


def body_of(m, r):
    """굵은 몸(머리·몸통·다리)만 남긴 마스크: r 번 깎아 가장 큰 덩어리를 고르고, 원래 모양 안에서 2r 번 되불린다.
    자루나 팔로 가늘게 이어진 무기는 떨어져 나가고, 신발과 모자 끝은 되살아난다"""
    e = m
    for _ in range(r):
        e = _erode4(e)
    if not e.any():
        return m
    lab, sizes = components(e)
    e = lab == 1 + int(np.argmax(sizes[1:]))
    for _ in range(r * 2):
        e = _dilate4(e) & m
    return e


def body_rows(sub, r):
    """몸의 (꼭대기 줄, 발끝 줄 + 1)"""
    v = np.where(body_of(np.asarray(sub)[..., 3] > 100, r).any(1))[0]
    return int(v.min()), int(v.max()) + 1


def body_fit(subs, refs):
    """원본 조각 subs 의 몸이 텍셀 그림 refs 의 몸과 같은 키가 되는 배율(텍셀 하나에 드는 원본 px). 치켜든 무기는 재지 않는다"""
    tall = lambda s, r: float(np.subtract(*body_rows(s, r)[::-1]))
    want, f = float(np.median([tall(i, 2) for i in refs])), 2.0
    for _ in range(3):
        f = float(np.median([tall(s, max(1, round(2 * f))) for s in subs])) / want
    return f


def whole_slots(G, rows, cuts):
    """줄 rows [(y0, y1)] 와 줄마다의 칸 경계 cuts 로 나눈다. 이웃 칸으로 넘어간 무기 끝을 자르지 않게, 이어진 덩어리는 통째로
    가장 많이 들어 있는 칸에 준다. 몸끼리 붙어 버린 덩어리만 경계에서 자른다. 같은 줄의 조각은 세로 범위가 같다"""
    m = G[..., 3] > 100
    n, own = len(cuts[0]) - 1, np.full(m.shape, -1, np.int32)
    for r, ((y0, y1), c) in enumerate(zip(rows, cuts)):
        for i in range(n):
            own[y0:y1, c[i]:c[i + 1]] = r * n + i
    lab, sizes = components(m)
    cnt = np.zeros((len(sizes), len(rows) * n))
    ok = m & (own >= 0)
    np.add.at(cnt, (lab[ok], own[ok]), 1)
    body = float(np.median(cnt.max(0)))
    to = np.where(np.sort(cnt, 1)[:, -2] < body * 0.25, cnt.argmax(1), -1)
    to[np.array(sizes) < body * 0.003] = -2             # 부스러기는 버린다
    own = np.where(to[lab] == -1, own, to[lab])
    own[~m] = -2
    out = []
    for r in range(len(rows)):
        ys = np.where(((own >= r * n) & (own < (r + 1) * n)).any(1))[0]
        row = []
        for i in range(n):
            k = own == r * n + i
            xs = np.where(k.any(0))[0]
            if not len(xs):
                row.append(np.zeros((1, 1, 4), np.uint8)); continue
            box = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
            s = G[box].copy(); s[..., 3] = np.where(k[box], 255, 0)
            row.append(s)
        out.append(row)
    return out


def char_sheet(prefix, fname, layout, cols=6, fix=(), like=None, teal=True):
    """layout: 줄마다 애니메이션 이름. 'dash+hurt' 는 앞 4칸 대시, 뒤 2칸 피격, '-' 는 버리는 줄. 줄마다 cols 칸(기본 6).
    칸이 6보다 많은 시트: 대기·달리기는 모두 쓰고, 공격은 앞 6칸, 사망은 앞 5칸 + 마지막 칸(누운 자세)을 쓴다
    fix: [줄, 칸, 대신 쓸 칸] 목록(0부터). 그림이 틀린 칸을 같은 줄의 다른 칸으로 바꾼다
    like: 몸집을 맞출 텍셀 그림들. 주면 키와 발 자리를 무기 빼고 몸으로만 재고, 칸을 넘어간 무기도 자르지 않는다. teal 은 open_sheet"""
    path = os.path.join(SRC, fname)
    if not os.path.exists(path):
        return False
    G = open_sheet(path, teal) if like else strip_bg(np.array(Image.open(path).convert('RGBA')))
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
    slots, cuts = [], []
    for r in range(len(layout)):
        y0, y1 = rowsY[r]
        xs = np.where(m[y0:y1].any(0))[0]
        cc = grid_cuts(m[y0:y1].sum(0).astype(float), xs.min(), xs.max() + 1, cols)
        cuts.append(cc)
        if not like:
            slots.append([clean_slot(G[y0:y1, cc[i]:cc[i + 1]]) for i in range(cols)])
    if like:
        slots = whole_slots(G, rowsY, cuts)
    for row, bad, good in fix:
        slots[row][bad] = slots[row][good]
    thick = 0
    def bbox(sub):
        a = sub[..., 3] > 100
        return np.where(body_of(a, thick) if thick else a)
    hs = [np.ptp(bbox(s)[0]) for s in slots[0]]
    sc = OLD_H * 1.05 / float(np.median(hs))
    if like:
        sc = PX / body_fit(slots[0], like)
        thick = max(1, round(2 * PX / sc))
    def frames(subs, reg=False, lying=False, swing=False, fall=False):
        base = max(bbox(s)[0].max() + 1 for s in subs)
        if swing:                                      # 땅을 찍은 무기가 발보다 낮은 칸에 끌려 몸이 뜨지 않게
            base = int(np.median([bbox(s)[0].max() + 1 for s in subs]))
        axs, ays = [], []
        for sub in subs:
            yy, xx = bbox(sub)
            bt = yy.max() + 1
            feet = yy > bt - (bt - yy.min()) * 0.22
            # lying(대시): 발 평균은 뒤로 뻗은 다리에 끌려 그림자가 몸 뒤에 남는다. 몸 한가운데 밑, 그 프레임의 가장 낮은 픽셀에 둔다
            axs.append(xx.mean() if lying else xx[feet].mean())
            ays.append(bt if lying or fall else base)          # fall(사망): 쓰러진 몸은 칸마다 제 바닥에 눕힌다
        if reg:
            axs = register_x(subs, axs, ays)
        out = []
        for sub, ax, ay in zip(subs, axs, ays):
            img, tx, ty = pixelate(sub, ax, ay, PX / sc)
            out.append((img, tx * PX, ty * PX, PX))
        return out
    for nm, row in zip(layout, slots):
        if nm == '-':
            continue
        if nm == 'dash+hurt':
            add(f'{prefix}_dash', frames(row[:4], lying=True)); add(f'{prefix}_hurt', frames(row[-2:], True))
        else:
            if len(row) > 6 and nm not in ('idle', 'run'):
                row = row[:5] + [row[-1] if nm == 'death' else row[5]]
            add(f'{prefix}_{nm}', frames(row, nm in ('idle', 'run'), swing=bool(like) and nm in ('atk1', 'atk2', 'atk3', 'spc'), fall=bool(like) and nm == 'death'))
    print(' ', fname, '->', prefix, len(layout), 'rows', f'scale {sc:.3f}')
    return True


MANIFEST = json.load(open(os.path.join(HERE, 'sprites.json'), encoding='utf-8'))
for c in MANIFEST['characters']:
    char_sheet(c['prefix'], c['file'], c['layout'], c.get('cols', 6), c.get('fix', ()))

def _core_x(img, rows=1.0):
    """굵은 몸통(머리 포함)의 가운데 x(텍셀). 망토 끝·무기·리본처럼 가는 부분은 깎아 낸다. rows: 위에서부터 볼 높이 비율"""
    m = np.asarray(img)[..., 3] > 100
    m = m[:max(1, int(m.shape[0] * rows))]
    for _ in range(4):
        if _erode4(m).any():
            m = _erode4(m)
    return float(np.where(m)[1].mean())

def center_run(run, idle):
    """달리기 기준점(= 게임의 발밑 그림자)을 몸 한가운데에 둔다. 발 평균이나 머리를 기준으로 잡으면 멈췄다 달릴 때
    몸이 앞뒤로 튄다. 머리로 프레임끼리 맞추고(떨림 없음), 굵은 몸통의 가운데를 대기 자세와 같은 자리로 옮긴다"""
    R, I = A[run], A[idle]
    head = [_core_x(f[0], 0.45) for f in R]
    lag = float(np.mean([_core_x(f[0]) - h for f, h in zip(R, head)]))          # 머리에서 몸통 가운데까지
    base = float(np.mean([_core_x(f[0]) - f[1] / f[3] for f in I]))             # 대기 자세 몸통이 기준점에서 떨어진 정도
    A[run] = [(f[0], round(h + lag - base) * f[3], f[2], f[3]) for f, h in zip(R, head)]

# ---------------- 방향 시트 (sprites.json 의 dirs): 앞(s)·앞대각(se)·뒤대각(ne)·뒤(n) 달리기 6칸씩 + 다섯째 줄 선 자세
# 옆모습은 원래 시트를 쓰고 왼쪽은 게임이 뒤집어 그린다(09_player.js moveDir)
def _breathe(img):
    """선 자세 한 장으로 숨쉬기 두 장: 둘째 장은 허리 위가 1텍셀 내려앉는다(허리 줄 하나가 접힌다)"""
    a = np.asarray(img).copy(); cut = int(a.shape[0] * 0.68)
    a[1:cut + 1] = a[:cut].copy(); a[0] = 0
    return Image.fromarray(a)

def dir_sheet(prefix, fname, stand, body=False):
    """stand: s, se, ne, n 선 자세로 쓸 다섯째 줄 칸 번호(0부터). body: 선 키를 무기 빼고 몸으로만 잰다(전용 시트를 받은 새 캐릭터)"""
    path = os.path.join(SRC, fname)
    if not os.path.exists(path):
        return
    G = open_sheet(path, body)
    m = G[..., 3] > 100
    ys = np.where(m.sum(1) > 4)[0]
    cy = grid_cuts(m.sum(1).astype(float), ys.min(), ys.max() + 1, 5)
    rows = []
    for r in range(5):
        y0, y1 = cy[r], cy[r + 1]
        xs = np.where(m[y0:y1].any(0))[0]
        cx = grid_cuts(m[y0:y1].sum(0).astype(float), xs.min(), xs.max() + 1, 6)
        rows.append([clean_slot(G[y0:y1, cx[i]:cx[i + 1]]) for i in range(6)])
    def ext(s):
        v = np.where((s[..., 3] > 100).any(1))[0]
        return v.min(), v.max() + 1
    # 크기: 선 키를 이 캐릭터의 옆모습 대기 자세와 같게
    want = float(np.median([f[0].height for f in A[prefix + 'idle']]))
    sc = float(np.median([ext(s)[1] - ext(s)[0] for s in rows[4]])) / want          # 텍셀 하나에 드는 원본 px
    if body:
        sc = body_fit(rows[4], [f[0] for f in A[prefix + 'idle']])
    def cut(s, base):
        img, tx, ty = pixelate(s, s.shape[1] / 2, base, sc)
        if body and 'left' in DIRATK.SPECS.get(prefix, ()):
            img = _to_pal(DIRATK.drop_left(img, round(_core_x(img)), DIRATK.SPECS[prefix]))
        return img, ty
    for r, d in enumerate(('s', 'se', 'ne', 'n')):
        base = max(ext(s)[1] for s in rows[r])
        got = [cut(s, base) for s in rows[r]]
        head = [_core_x(i, 0.45) for i, _ in got]
        lag = float(np.mean([_core_x(i) - h for (i, _), h in zip(got, head)]))
        add(f'{prefix}run_{d}', [(i, round(h + lag) * PX, ty * PX, PX) for (i, ty), h in zip(got, head)])
        s = rows[4][stand[r]]
        i, ty = cut(s, ext(s)[1])
        x = round(_core_x(i)) * PX
        add(f'{prefix}idle_{d}', [(i, x, ty * PX, PX), (_breathe(i), x, ty * PX, PX)])
    print(' ', fname, '->', prefix or 'reaper', '8방향', f'{sc:.2f}px/텍셀')

# 방향별 공격 시트 두 장(sprites.json 의 dirs 의 atk: 가로 베기, 내려찍기). 줄은 s, se, ne, n, 줄마다 6칸
# (준비, 뒤로 뺌, 휘두름, 힘껏 뻗음, 지나침, 돌아옴 / 준비, 치켜듦, 가장 높이, 내려옴, 땅을 침, 거둠).
# 04_combat.js COMBO 는 1·2타를 셋째 칸에서, 3타를 셋째와 넷째 칸에서 맞힌다. 그 순간에 힘껏 뻗은 그림이 나오게 준비 칸을 앞에서 뺀다
ATK_TAKE = {'atk1': (1, 2, 3, 4, 5, 0), 'atk2': (5, 4, 3, 2, 1, 0), 'atk3': (7, 8, 9, 10, 10, 11)}
def _trunk(sub, f):
    """머리와 몸통처럼 13텍셀 넘게 굵은 곳의 가운데 (x, y) px. 도끼날이나 삽날은 깎여 없어진다"""
    m = np.asarray(sub)[..., 3] > 100
    for _ in range(round(6 * f)):
        if not _erode4(m).any():
            break
        m = _erode4(m)
    y, x = np.where(m)
    return float(x.mean()) + 0.5, float(y.mean()) + 0.5

def _lay_over(sub, ref, f0, zoom=range(-10, 11, 2)):
    """선 자세 조각 sub 를 같은 방향의 텍셀 그림 ref 위에 겹쳐, 색이 가장 잘 맞는 (텍셀 하나에 드는 px, ref 왼쪽 위 모서리의 sub 속 x, y).
    키로 재면 옆에 세운 무기만큼 틀어진다. 겹쳐 보면 무기는 어디에 있든 머리와 몸이 맞는 자리가 이긴다. zoom: f0 에서 볼 배율(%)"""
    R = np.asarray(ref).astype(int); h, w = R.shape[:2]; ro = R[..., 3] > 0
    cx, cy = _trunk(ref, 1); sx, sy = _trunk(sub, f0)
    H, W = sub.shape[:2]; S, best = sub.astype(int), None
    def look(zs, ys, xs):
        nonlocal best
        for z, dy, dx in ((z, dy, dx) for z in zs for dy in ys for dx in xs):
            f = f0 * (1 + z / 100)
            x0, y0 = sx - (cx + dx) * f, sy - (cy + dy) * f
            yy = np.floor(y0 + (np.arange(-12, h + 12) + 0.5) * f).astype(int); xx = np.floor(x0 + (np.arange(-12, w + 12) + 0.5) * f).astype(int)
            q = S[np.clip(yy, 0, H - 1)][:, np.clip(xx, 0, W - 1)]
            so = (q[..., 3] > 100) & ((yy >= 0) & (yy < H))[:, None] & ((xx >= 0) & (xx < W))
            both = so[12:-12, 12:-12] & ro
            far = np.minimum(np.abs(q[12:-12, 12:-12, :3] - R[..., :3]).sum(-1) / 200, 1)[both].sum()
            union = so.sum() + ro.sum() - both.sum()
            e = (union - both.sum() + far) / union
            if best is None or e < best[0]:
                best = (e, f, x0, y0, z, dy, dx)
    look(zoom, range(-5, 6), range(-5, 6))
    if len(zoom) > 1:
        z, dy, dx = best[4:]
        look((z - 1, z + 1), range(dy - 1, dy + 2), range(dx - 1, dx + 2))
    return best[1:4]

def atk_sheets(prefix, files, take={}):
    """적힌 장이 다 있어야 atk1~3_<방향> 을 바꾸고 True. 하나라도 없거나 칸이 비면 그대로 두고 False.
    크기와 기준점은 첫 칸(선 자세)을 그 방향의 idle_* 에 겹쳐 맞추고, 다른 칸은 굵은 몸통과 발끝 줄로 첫 칸을 따라간다
    take: 칸을 다르게 고를 동작 {'atk3_n': [여섯 칸]}. 첫째 장이 0~5, 둘째 장이 6~11. 'row': {'n': 'ne'} 는 그 방향에 다른 줄의 그림을 쓴다"""
    paths = [os.path.join(SRC, f) for f in files]
    if not paths or not all(map(os.path.exists, paths)) or f'{prefix}idle_n' not in A:
        return False
    dirs, cells = ('s', 'se', 'ne', 'n'), {}
    if max(k for nm, d3 in ATK_TAKE.items() for d in dirs for k in take.get(f'{nm}_{d}', d3)) >= 6 * len(paths):
        return False                                               # 한 장뿐이면 3타도 첫째 장에서 고르게 take 에 적어 둔 캐릭터만
    for nm, path in zip(('atk1', 'atk3'), paths):
        G = open_sheet(path, prefix[:-1] in HERO_SHEET)
        m = G[..., 3] > 100
        ys = np.where(m.sum(1) > 4)[0]
        cy = grid_cuts(m.sum(1).astype(float), ys.min(), ys.max() + 1, 4)
        rows, cuts = [(cy[r], cy[r + 1]) for r in range(4)], []
        for y0, y1 in rows:
            xs = np.where(m[y0:y1].any(0))[0]
            cuts.append(grid_cuts(m[y0:y1].sum(0).astype(float), xs.min(), xs.max() + 1, 6))
        slots = whole_slots(G, rows, cuts)
        if min(s.size for row in slots for s in row) < 400:
            print('  !', os.path.basename(path), '빈 칸이 있어 쓰지 않는다'); return False
        idle = [A[f'{prefix}idle_{d}'][0] for d in dirs]
        f0 = min(body_fit(row[:1], [i[0]]) for row, i in zip(slots, idle))      # 무기는 몸을 커 보이게만 하니 가장 작은 값에서 찾는다
        fits = [_lay_over(row[0], i[0], f0) for row, i in zip(slots, idle)]
        mid = float(np.median([f for f, _, _ in fits]))
        for d, row, i, (f, x0, _) in zip(dirs, slots, idle, fits):
            if abs(f / mid - 1) > 0.06:                            # 한 줄만 크게 다르면 잘못 잰 것이다
                f, x0, _ = _lay_over(row[0], i[0], mid, (0,))
            bots, fr = [body_rows(s, max(1, round(2 * f)))[1] for s in row], []
            base = float(np.sort(bots)[1])                         # 발끝 줄. 무기가 발보다 낮은 칸은 아래로만 벗어나니 위에서 둘째 값을 쓴다(첫째는 뛰어오른 칸일 수 있다)
            lag = x0 + i[1] / PX * f - _trunk(row[0], f)[0]        # 몸통에서 기준점까지
            for s, b in zip(row, bots):
                img, tx, ty = pixelate(s, _trunk(s, f)[0] + lag, b if abs(b - base) <= 1.5 * f else base, f)
                fr.append((img, tx * PX, ty * PX, PX))
            cells[d] = cells.get(d, []) + fr
        print(' ', os.path.basename(path), '->', prefix or 'reaper', '방향 공격', ' '.join(f'{f:.2f}' for f, _, _ in fits), 'px/텍셀')
    for d in cells:
        fr = cells[take.get('row', {}).get(d, d)]
        pick = lambda nm: [fr[k] for k in take.get(f'{nm}_{d}', ATK_TAKE[nm])]
        add(f'{prefix}atk1_{d}', pick('atk1'))
        # 2타: 앞과 뒤는 1타를 좌우로 뒤집고, 대각은 거꾸로 되감는다(되감으면 힘껏 뻗은 칸이 셋째)
        add(f'{prefix}atk2_{d}', [(t[0].transpose(Image.FLIP_LEFT_RIGHT), t[0].width * PX - t[1]) + t[2:] for t in pick('atk1')] if d in ('s', 'n') else pick('atk2'))
        add(f'{prefix}atk3_{d}', pick('atk3'))
    return True

# 방향별 공격 1~3타: 방향 시트의 몸에 팔과 무기를 휘두르는 각도로 찍는다(dir_attack.py)
_sp = importlib.util.spec_from_file_location('dir_attack', os.path.join(HERE, 'dir_attack.py'))
DIRATK = importlib.util.module_from_spec(_sp); _sp.loader.exec_module(DIRATK)
def _to_pal(img):
    a = np.asarray(img).copy(); on = a[..., 3] > 0
    a[..., :3][on] = PAL[nearest(a[..., :3][on])]
    return Image.fromarray(a)
def dir_attacks(prefix):
    tex = lambda f: (f[0], round(f[1] / f[3]), round(f[2] / f[3]))
    for d in ('s', 'se', 'ne', 'n'):
        if f'{prefix}run_{d}' not in A:
            continue
        for nm in ('atk1', 'atk2', 'atk3'):
            fr = DIRATK.make(tex(A[f'{prefix}idle_{d}'][0]), tex(A[f'{prefix}run_{d}'][1]), d, nm, DIRATK.SPECS[prefix])
            add(f'{prefix}{nm}_{d}', [(_to_pal(i), x * PX, y * PX, PX) for i, x, y in fr])

for pre, d in MANIFEST.get('dirs', {}).items():
    dir_sheet(pre, d['file'], d['stand'])
    if pre in DIRATK.SPECS:
        dir_attacks(pre)

for pre in [''] + [c['prefix'] + '_' for c in MANIFEST['characters']]:
    if pre + 'run' in A:
        center_run(pre + 'run', pre + 'idle')

# ---------------- 나중에 받은 그림(다시 그린 옆모습 v3, 방향별 공격 시트)은 여기서 위에 덮는다. 파일이 없으면 지금까지 만든 그림 그대로다.
# BASE: 덮기 전의 그림. 아래 임시 캐릭터 다섯의 색 표는 이 그림의 색으로 짰으니 새 시트가 와도 여기서 만든다
BASE = dict(A)
HERO_SHEET = {h['prefix']: h for h in MANIFEST.get('heroes', [])}
for c in MANIFEST['characters']:
    p = c['prefix'] + '_'
    if 'v3' in c and char_sheet(c['prefix'], c['v3'], c['layout'], c.get('v3cols', 6), c.get('v3fix', ()), [f[0] for f in BASE[p + 'idle']], False):
        center_run(p + 'run', p + 'idle')
r = MANIFEST.get('reaper')                                                  # 주인공 옆모습도 새 시트가 오면 그쪽을 쓴다(이름에 접두사가 없다)
if r and char_sheet('rp', r['file'], r['layout'], r.get('cols', 6), r.get('fix', ()), [f[0] for f in BASE['idle']], False):
    for nm in [k for k in A if k.startswith('rp_')]:
        A[nm[3:]] = A.pop(nm)
    A['death'] += [A['death'][-1]] * (len(BASE['death']) - len(A['death']))   # 쓰러짐 시간은 주인공 칸 수로 나눈다(09_player.js)
    center_run('run', 'idle')
for pre, d in MANIFEST.get('dirs', {}).items():
    atk_sheets(pre, d.get('atk', ()), d.get('take', {}))
    if d.get('swap'):                                  # 옆모습과 색이 다르게 온 방향 시트: 옆모습의 색으로 바꾼다
        to = {bytes.fromhex(x): bytes.fromhex(y) for x, y in d['swap'].items()}
        for nm in [k for k in A if k.startswith(pre) and k.rsplit('_', 1)[-1] in ('s', 'se', 'ne', 'n')]:
            for i, (im, *at) in enumerate(A[nm]):
                a, b = np.array(im), np.array(im)
                for x, y in to.items():
                    b[(a[..., :3] == tuple(x)).all(-1) & (a[..., 3] > 0), :3] = tuple(y)
                A[nm][i] = (Image.fromarray(b), *at)

# ---------------- 새 캐릭터 다섯(hero_art.py): 있는 캐릭터를 다시 칠하고 장식을 덧그린다. 전용 시트가 있으면 그쪽을 쓴다.
# 캐릭터마다 제 장(hero_<이름>.png)에 담는다: 큰 장에 섞으면 쓰지 않는 캐릭터까지 흰색·붉은색 사본이 생겨 아이패드 메모리를 먹는다
_sp = importlib.util.spec_from_file_location('hero_art', os.path.join(HERE, 'hero_art.py'))
HART = importlib.util.module_from_spec(_sp); _sp.loader.exec_module(HART)
OWN_PAGE = {}
def hero_sheet(dst, src):
    """옆모습과 방향 시트가 둘 다 온 캐릭터: 전용 시트를 쓴다. 몸집은 임시본과 같게. 하나만 왔으면 False(임시본 그대로)"""
    h = HERO_SHEET.get(dst)
    if not h or not all(os.path.exists(os.path.join(SRC, h[k])) for k in ('file', 'dir')):
        return False
    HALO[0] = bool(h.get('halo'))
    char_sheet(dst, h['file'], h['layout'], fix=h.get('fix', ()), like=[HART.make('idle', BASE[src + 'idle'][0], dst)[0]])
    HALO[0] = False
    dir_sheet(dst + '_', h['dir'], h['stand'], True)
    if not atk_sheets(dst + '_', h['atk'], h.get('take', {})):
        dir_attacks(dst + '_')
    center_run(dst + '_run', dst + '_idle')
    OWN_PAGE.update({nm: dst for nm in A if nm.startswith(dst + '_')})
    return True
for dst, spec in HART.HEROES.items():
    if hero_sheet(dst, spec[0]):
        continue
    src, base = spec[0], ['idle', 'run', 'dash', 'hurt', 'death', 'atk1', 'atk2', 'atk3', 'spc']
    if dst == 'nw':                                    # 야경꾼: 쏘는 자세만 따로 만든다
        base = base[:5]
        for nm, (fr0, _) in HART.SHOOT.items():
            add(f'nw_{nm}', HART.shoot(nm, BASE[src + fr0], dst)); OWN_PAGE[f'nw_{nm}'] = dst
    for nm in base + [f'{b}_{d}' for b in (('run', 'idle') if dst == 'nw' else ('run', 'idle', 'atk1', 'atk2', 'atk3')) for d in ('s', 'se', 'ne', 'n')]:
        if src + nm in BASE:
            add(f'{dst}_{nm}', [HART.make(nm, fr, dst) for fr in BASE[src + nm]]); OWN_PAGE[f'{dst}_{nm}'] = dst

# ---------------- 아이콘 시트 (스탯 카드 + 기술, 가운데 기준점)
ICON_LIFT = 0.55   # 아이콘 원본이 검붉은 색 위주라 작게 줄이면 형체가 묻힌다. 감마로 중간톤을 올린다(0.7 보다 방패·장화·단두대가 읽힘)
# 같은 id 가 여러 줄에 있으면 뒤에 온 줄이 이기고, 파일이 없는 줄은 건너뛴다. 그래서 새 시트가 오면 저절로 바뀌고, 새 시트에 빠진 그림은 예전 것이 남는다.
# flat: 새 화풍 시트(밝고 납작한 색, 굵은 검은 테두리). 감마로 올리면 금색이 크림색으로 바래니 색은 그대로 두고, 가는 부분을 지키고(thin), 조각째로 자른다(piece_cells)
FLAT = {'lift': 1.0, 'thin': True}
def piece_cells(G, cols):
    """떨어진 조각(연결 성분)을 칸에 나눠 담아 차례대로 돌려준다(빈 칸은 None). cols: 줄마다 칸 수. 큰 조각은 한가운데가 놓인 칸으로 가고,
    작은 조각(핏방울, 속도선)은 가장 가까운 큰 조각을 따라간다. 세로로 자르면 자리가 겹친 이웃끼리 서로 잘린다"""
    H, W = G.shape[:2]
    lab, sizes = components(G[..., 3] > 100)
    box = {}
    for k in range(1, len(sizes)):
        if sizes[k] >= 40:
            ys, xs = np.nonzero(lab == k)
            box[k] = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    order = sorted(box, key=lambda k: -sizes[k])
    big = sizes[order[min(len(order), sum(cols)) // 2]] * 0.15
    cell = {}
    for k in order:
        x0, y0, x1, y1 = box[k]
        if sizes[k] >= big:
            r = int((y0 + y1) * len(cols) // (2 * H))
            cell[k] = r, int((x0 + x1) * cols[r] // (2 * W))
        else:
            def far(j):
                a, b, c, d = box[j]
                return max(a - x1, x0 - c, 0) + max(b - y1, y0 - d, 0), abs(a + c - x0 - x1) + abs(b + d - y0 - y1)
            cell[k] = cell[min((j for j in cell if sizes[j] >= big), key=far)]
    out = []
    for at in [(r, c) for r, n in enumerate(cols) for c in range(n)]:
        sub = G.copy()
        sub[~np.isin(lab, [k for k in cell if cell[k] == at]), 3] = 0
        out.append(trim(sub) if at in cell.values() else None)
    return out


def vivid_teal(G):
    """팔레트의 청록은 넷뿐이라 옅은 청록(얼음, 바람, 망토)이 회색이나 살색으로 떨어진다. 색을 맞추기 전에 채도를 올린다"""
    a = G[..., :3].astype(float)
    m = a.mean(-1, keepdims=True)
    teal = (a[..., 1] > a[..., 0] * 1.12)[..., None]
    return np.dstack([np.where(teal, np.clip(m + (a - m) * 1.6, 0, 255), a).astype(np.uint8), G[..., 3]])


def side_by_side(front, back):
    """한 아이콘에 두 사람(분신): 뒤 사람을 오른쪽 위로 비껴 깔고 앞사람을 겹친다"""
    h, w = front.shape[:2]
    bh, bw = back.shape[:2]
    dx, dy = round(w * 0.75), round(h * 0.25)          # 이보다 많이 겹치면 16텍셀에서 한 사람으로 보인다
    o = np.zeros((max(h + dy, bh), max(w, dx + bw), 4), np.uint8)
    o[:bh, dx:dx + bw] = back
    at = o[dy:dy + h, :w]
    at[front[..., 3] > 100] = front[front[..., 3] > 100]
    return o


def icon_sheet(fname, ids, n_rows, n_cols, flat=False, lift={}, size=96):
    path = os.path.join(SRC, fname)
    if not os.path.exists(path):
        return
    G = strip_bg(np.array(Image.open(path).convert('RGBA')))
    if flat:
        got = {}
        for nm, sub in zip(ids, piece_cells(vivid_teal(G), n_cols if isinstance(n_cols, list) else [n_cols] * n_rows)):
            if sub is None:
                print('  !', fname, nm, 'empty cell')
            else:
                got[nm] = side_by_side(got[nm], sub) if nm in got else sub      # 한 id 가 두 번 적힌 칸은 한 아이콘으로 겹친다
    else:
        rows = sheet_rows(G, n_rows)
        if len(rows) != n_rows or any(len(r) != n_cols for r in rows):
            print('  !', fname, 'icon grid', [len(r) for r in rows], '- skipped'); return
        got = {nm: trim(G[y0:y1, x0:x1]) for nm, (x0, y0, x1, y1) in zip(ids, [b for r in rows for b in r])}
    for nm, sub in got.items():
        ICON_SRC[nm] = sub
        ICON_PIX[nm] = {**FLAT, 'lift': lift.get(nm, 1.0)} if flat else {'lift': ICON_LIFT}
        make_icon(nm, sub, size, **ICON_PIX[nm])
    print(' ', fname, '-> icons', len(got))


def trim(sub, a=60):
    ys, xs = np.where(sub[..., 3] > a)
    return sub[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def thicken_thin(sub, f):
    """칸(텍셀)보다 가는 자루·사슬은 줄이면 검은 테두리에 져서 끊긴다. 줄이기 전에 가는 부분만 테두리 자리까지 넓힌다.
    밝은 색이 이기고, 그림의 바깥 윤곽은 넘지 않는다(고리 구멍이 메워지지 않게)"""
    a = np.pad(sub, ((2, 2), (2, 2), (0, 0)))
    op = a[..., 3] >= 128
    L = oklab(a[..., :3].reshape(-1, 3)).reshape(op.shape + (3,))[..., 0]
    rim = ~op
    for _ in range(12):                                # 바깥에서부터 이어진 검은 테두리
        rim |= _dilate4(rim) & op & (L < 0.24)
    core = fill = op & ~rim
    r = max(1, round(f * 0.4))
    for _ in range(r): core = _erode4(core)
    for _ in range(r + 2): core = _dilate4(core)
    thin = fill & ~core
    V, free = np.where(thin, L, -1.0), thin | rim & op
    for _ in range(r):
        nV, nA = V, a
        for d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            v = np.roll(V, d, (0, 1))
            put = free & (v > nV + 1e-6)
            nV = np.where(put, v, nV); nA = np.where(put[..., None], np.roll(a, d, (0, 1)), nA)
        V, a = nV, nA
    return a[2:-2, 2:-2]


def make_icon(nm, sub, size=96, lut=None, thin=False, **pix):
    """픽셀 아이콘 두 벌: ic_ = 24텍셀(상점·레벨업 카드), ics_ = 16텍셀(HUD 기술 칸처럼 작은 자리). 프레임 크기는 둘 다 월드 size.
    무기(w_)는 등급 연출에서 크게 뜨니 48텍셀판 icb_ 를 하나 더 만든다.
    lut: 찍은 뒤 다시 칠할 색표(ramp_lut). thin: 24·16텍셀판에서 가는 부분을 지킨다. pix: pixelate 옵션(기본 lift=ICON_LIFT)"""
    pix.setdefault('lift', ICON_LIFT)
    h, w = sub.shape[:2]
    up = sub.copy(); up[..., :3] = np.round(255 * (sub[..., :3] / 255.0) ** pix['lift']).astype(np.uint8)
    use_paint(f'icon {nm} {len(SETS)}', up, 8)
    for pre, T in (('ic_', 24), ('ics_', 16), ('icb_', 48))[:3 if nm.startswith('w_') else 2]:
        f = max(w, h) / (T - 2)
        img, tx, ty = pixelate(thicken_thin(sub, f), w / 2, h / 2, f, cov=0.4, **pix) if thin and T < 48 else pixelate(sub, w / 2, h / 2, f, **pix)
        k = size / T
        add(pre + nm, [(recolor(img, lut) if lut else img, tx * k, ty * k, k)])
    use_paint()


# 얼굴 아이콘 ic_face_<캐릭터>: 대기 첫 칸의 머리만. 32px 칸(도전 과제)에 월드 그림을 그대로 넣으면 눈 하나만 보인다
def face_icon(pre):
    a = np.asarray(A[pre + '_idle'][0][0])
    top, mid = -1, []
    for y in range(a.shape[0]):                       # 머리: 끊기지 않은 가로줄이 14텍셀을 넘는 첫 줄부터 34줄(02_sprites.js headAt 과 같은 규칙)
        r = max(runs((a[y, :, 3] > 0).astype(int), 1, 1) or [(0, 0)], key=lambda s: s[1] - s[0])
        if top < 0 and r[1] - r[0] >= 14: top = y
        if top >= 0 and len(mid) < 30: mid.append((r[0] + r[1]) / 2)
    cx, y0 = int(round(np.mean(mid))), max(0, top - 6)
    make_icon('face_' + pre, trim(a[y0:top + 34, max(0, cx - 21):cx + 21]), lift=0.8)
for pre in [c['prefix'] for c in MANIFEST['characters']] + [h for h in HART.HEROES if h + '_idle' in OWN_PAGE]:
    face_icon(pre)

ICON_SRC, ICON_PIX, ITEM_SRC = {}, {}, {}
for c in MANIFEST['icons']:
    icon_sheet(c['file'], c['ids'], c['rows'], c['cols'], c.get('flat', False), c.get('lift', {}))

# ---------------- 아이템 시트 (2x2: 닫힌 상자, 열린 상자, 회복 구슬, 피의 자석) — 상자는 바닥 기준, 나머지는 가운데
def thicken_gold(sub, f):
    """칸(텍셀)보다 가는 금테·징(상자 모서리 쇠붙이)을 줄이기 전에 f/6 px 만큼 넓힌다. 그냥 줄이면 칸마다 많은 색(검붉은 판자)이
    이겨 금테가 끊긴 점으로만 남고, 상자가 상자 모양 대신 붉은 덩어리로 보인다(블라인드 감사 4번 '보스 상자 = 불덩이')"""
    a = sub.copy()
    lab = oklab(a[..., :3].reshape(-1, 3)).reshape(a.shape[:2] + (3,))
    hue = np.degrees(np.arctan2(lab[..., 2], lab[..., 1])) % 360
    m = (a[..., 3] > 128) & (lab[..., 0] > 0.55) & (np.hypot(lab[..., 1], lab[..., 2]) > 0.05) & (hue > 50) & (hue < 110)
    op = a[..., 3] > 128
    H, W = m.shape
    for _ in range(max(1, round(f / 6))):
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):     # 이웃 금 픽셀의 색을 한 칸 옮겨 칠한다(가장자리 너머는 없음)
            ys, yd = (slice(0, H - dy), slice(dy, H)) if dy >= 0 else (slice(-dy, H), slice(0, H + dy))
            xs, xd = (slice(0, W - dx), slice(dx, W)) if dx >= 0 else (slice(-dx, W), slice(0, W + dx))
            put = np.zeros_like(m)
            put[yd, xd] = m[ys, xs]
            put &= ~m & op
            src = np.zeros_like(a)
            src[yd, xd] = a[ys, xs]
            a[put] = src[put]
            m = m | put
    return a


def item_sheet(fname, flat=False):
    path = os.path.join(SRC, fname)
    if not os.path.exists(path):
        return
    G = strip_bg(np.array(Image.open(path).convert('RGBA')))
    if flat:
        got = piece_cells(G, [2, 2])
    else:
        rows = sheet_rows(G, 2)
        if len(rows) != 2 or any(len(r) != 2 for r in rows):
            print('  !', fname, 'item grid', [len(r) for r in rows], '- skipped'); return
        got = [trim(G[y0:y1, x0:x1]) for r in rows for x0, y0, x1, y1 in r]
    spec = [('it_chest', 92, 'bottom'), ('it_chest_open', 92, 'bottom'), ('it_orb', 40, 'center'), ('it_magnet', 38, 'center')]
    for (nm, size, anc), sub in zip(spec, got):
        if sub is None:
            print('  !', fname, nm, 'empty cell'); continue
        ITEM_SRC[nm] = sub
        ICON_PIX[nm] = FLAT if flat else {'lift': 0.8}
        use_paint(f'{nm} {fname}', sub, 10)
        h, w = sub.shape[:2]
        k = size / w if anc == 'bottom' else size / max(w, h)       # 원본 px → 월드
        img, tx, ty = pixelate(thicken_gold(sub, PX / k) if nm.startswith('it_chest') and not flat else sub, w / 2, h if anc == 'bottom' else h / 2, PX / k)
        use_paint()
        add(nm, [(img, tx * PX, ty * PX, PX)])
    print(' ', fname, '-> items')
for c in MANIFEST['items']:
    item_sheet(c['file'], c.get('flat', False))

# ---------------- 상점 아이콘 ic_u_<상점 id> (블라인드 감사 29번: 상점 '행운' 이 카드 '가시 화관' 그림을 쓰는 식의 돌려쓰기)
# 규칙: 레벨 업 카드와 뜻이 같은 상점 항목은 같은 물건을 금빛으로 다시 칠한다(상점 = 영구 강화라는 표시, 카드는 은빛 그대로).
# 뜻이 다른 항목은 다른 그림: 타일셋·아이템 시트의 물건(무덤, 켈트 십자가, 촛대, 물약, 열린 상자 …), 시트에 맞는 물건이
# 없는 카드 조작 항목(선택지·다시 뽑기·지우기·건너뛰기)과 깃발·이중 조준선은 텍셀을 직접 찍는다(_HAND)
GOLD_TONES = [(0.3, '322b28'), (0.4, '423934'), (0.5, '71413b'), (0.62, 'bb7547'), (0.75, 'dba463'), (9, 'f4d29c')]
GILD = ramp_lut(0.2, GOLD_TONES, keep_red=True)                                         # 붉은 눈·피는 그대로
GILD_ALL = ramp_lut(0.2, GOLD_TONES, accent=[(0.45, '71413b'), (0.58, 'dba463'), (9, 'f4d29c')])   # 거의 붉은 그림(조준선, 새 시트의 심장)


def world_cell(y0, y1, n, i):
    sx0, sx1 = splits(IMG['world'], 0, y0, 1536, y1, n)[i]
    return trim(IMG['world'][y0:y1, sx0:sx1])


def _ci(h):
    return ICON_HEX.index(h)


class _Can:
    """손으로 찍는 아이콘 판: n x n 팔레트 번호(-1 = 빈칸)"""
    def __init__(self, n):
        self.n, self.a = n, np.full((n, n), -1, int)

    def rect(self, x0, y0, x1, y1, h):                    # 양 끝 포함
        self.a[max(0, y0):y1 + 1, max(0, x0):x1 + 1] = _ci(h)

    def px(self, x, y, h):
        if 0 <= x < self.n and 0 <= y < self.n:
            self.a[y, x] = _ci(h)

    def line(self, x0, y0, x1, y1, h, t=1):               # 브레즌햄, t = 굵기(정사각 붓)
        dx, dy = abs(x1 - x0), -abs(y1 - y0)
        sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
        e = dx + dy
        while True:
            for u in range(t):
                for v in range(t):
                    self.px(x0 + u, y0 + v, h)
            if x0 == x1 and y0 == y1:
                break
            e2 = 2 * e
            if e2 >= dy:
                e += dy; x0 += sx
            if e2 <= dx:
                e += dx; y0 += sy

    def ring(self, cx, cy, r0, r1, h, a0=0, a1=360):     # r0 <= 거리 < r1, 각도는 화면 기준(0 = 오른쪽, 시계 방향)
        for y in range(self.n):
            for x in range(self.n):
                d = np.hypot(x + 0.5 - cx, y + 0.5 - cy)
                ang = np.degrees(np.arctan2(y + 0.5 - cy, x + 0.5 - cx)) % 360
                if r0 <= d < r1 and (a0 <= ang <= a1 or a0 <= ang + 360 <= a1):
                    self.a[y, x] = _ci(h)


def _card(c, x, y, w, h, face=True):
    """카드 한 장: 검은 테 + 앞면(뼈색, 붉은 마름모) 또는 뒷면(검붉은 바탕, 금 마름모). 빛은 왼쪽 위에서"""
    c.rect(x, y, x + w - 1, y + h - 1, '060608')
    if face:
        c.rect(x + 1, y + 1, x + w - 2, y + h - 2, 'c7b08b')
        c.rect(x + 1, y + 1, x + w - 2, y + 1, 'e4d2aa'); c.rect(x + 1, y + 1, x + 1, y + h - 2, 'e4d2aa')
        c.rect(x + w - 2, y + 2, x + w - 2, y + h - 2, 'a08662'); c.rect(x + 2, y + h - 2, x + w - 2, y + h - 2, 'a08662')
        mid, cen = ('b4202a', 'df3e23')
    else:
        c.rect(x + 1, y + 1, x + w - 2, y + h - 2, '5b3138')
        c.rect(x + 1, y + 1, x + w - 2, y + 1, '8e5252'); c.rect(x + 1, y + 1, x + 1, y + h - 2, '8e5252')
        c.rect(x + w - 2, y + 2, x + w - 2, y + h - 2, '3b1725'); c.rect(x + 2, y + h - 2, x + w - 2, y + h - 2, '3b1725')
        mid, cen = ('bb7547', 'dba463')
    mx, my = x + (w - 1) // 2, y + (h - 1) // 2
    r = 2 if w >= 10 else 1
    for d in range(-r, r + 1):
        for e in range(-(r - abs(d)), r - abs(d) + 1):
            c.px(mx + d, my + e, mid)
    c.px(mx, my, cen)


def _hand_choices(c, n):                       # 카드 선택지: 펼친 석 장
    w, h = (11, 15) if n > 16 else (7, 10)
    _card(c, 0, 1, w, h, False); _card(c, n - w, 1, w, h, False); _card(c, (n - w) // 2, n - h, w, h)


def _path(c, pts, t, h):
    """굵기 t 의 꺾은선(검은 테 1텍셀 포함). pts: 가운데 줄 꼭짓점"""
    for col, tt, o in (('060608', t + 2, -1), (h, t, 0)):
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            c.line(x0 + o, y0 + o, x1 + o, y1 + o, col, tt)


def _head(c, x, y, k, dx, dy, h):
    """화살촉: (x, y) 가 뾰족한 끝, (dx, dy) 가 가리키는 방향(가로 또는 세로 하나), 길이 k. 검은 테를 먼저 한 칸 크게 깐다"""
    for col, x0, y0, kk in (('060608', x + dx, y + dy, k + 1), (h, x, y, k)):
        for i in range(kk + 1):
            for j in range(-i, i + 1):
                c.px(*((x0 - dx * i, y0 + j) if dx else (x0 + j, y0 - dy * i)), col)


def _hand_reroll(c, n):                        # 다시 뽑기: 카드 한 장 + 되돌아 나오는 화살표
    w, h = (11, 15) if n > 16 else (7, 10)
    _card(c, 0, n - h, w, h)
    big = n > 16
    t, xa, xb, yt, yb = (2, 12, 19, 1, 9) if big else (1, 8, 12, 1, 6)
    _path(c, [(xa, yt), (xb, yt), (xb, yb), (xa + 3, yb)], t, 'dba463')
    _head(c, xa if big else xa + 1, yb + (t - 1) // 2, 3 if big else 2, -1, 0, 'f4d29c')


def _gem(c, cx, top, w, h):
    """피 수정(02b_ui.js 혈정 그림과 같은 색): 위 1/3 까지 넓어지고 아래로 좁아지는 육각, 왼쪽이 밝다"""
    half = w // 2
    rows = []
    for y in range(h):
        u = y / max(1, h - 1)
        hw = round(half * (u / 0.34 if u < 0.34 else (1 - u) / 0.66))
        rows.append(hw)
    for y, hw in enumerate(rows):
        c.rect(cx - hw - 1, top + y, cx + hw + 1, top + y, '060608')
    c.rect(cx, top - 1, cx, top - 1, '060608'); c.rect(cx, top + h, cx, top + h, '060608')
    for y, hw in enumerate(rows):
        for x in range(-hw, hw + 1):
            col = ('f5a097' if y < h * 0.34 and x < 0 else 'e86a73') if x < 0 else ('b4202a' if x <= hw // 2 or y < h * 0.34 else '73172d')
            c.px(cx + x, top + y, col)
    c.px(cx - max(1, half // 2), top + max(1, h // 4), 'fad6b8')


def _hand_greed(c, n):                         # 탐욕(혈정 더 받기): 피 수정 무더기
    if n > 16:
        _gem(c, 5, 9, 7, 11); _gem(c, 16, 8, 7, 12); _gem(c, 11, 2, 9, 17)
    else:
        _gem(c, 3, 6, 5, 7); _gem(c, 10, 5, 5, 8); _gem(c, 7, 1, 7, 12)


def _hand_dashcd(c, n):                       # 대시 쿨타임: 겹친 금빛 갈매기표(≫). 대시 베기(dashHit)가 금빛 대시 그림을 쓴다
    big = n > 16
    k, t = (7, 3) if big else (5, 2)                  # 꺾쇠 반높이, 굵기
    my = n // 2
    for x0 in ((2, 10) if big else (1, 7)):
        for col, grow in (('060608', 1), ('dba463', 0)):
            for i in range(k + 1):                     # 위 팔과 아래 팔: x 가 i 만큼 오른쪽으로
                for u in range(-grow, t + grow):
                    for y in (my - k + i, my + k - i):
                        for v in range(-grow, grow + 1):
                            c.px(x0 + i + u, y + v, col)
        for i in range(k + 1):
            c.px(x0 + i, my - k + i, 'f4d29c')          # 위 팔 윗변에 빛


def _hand_third(c, n):                         # 3타 위력: 나란히 그은 세 줄 베기(가운데가 가장 길고 밝다)
    big = n > 16
    t, gap = (2, 6) if big else (1, 4)
    segs = []
    for k, l in ((0, 0.7), (1, 1.0), (2, 0.7)):
        L = round((n - 3) * l)
        x0, y0 = 1 + gap * k, n - 2 - (0 if l == 1 else 2)
        segs.append((x0, y0, x0 + round(L * 0.45), y0 - L, 'f4d29c' if l == 1 else 'df3e23'))
    for x0, y0, x1, y1, _ in segs:
        c.line(x0 - 1, y0 - 1, x1 - 1, y1 - 1, '060608', t + 2)
    for x0, y0, x1, y1, col in segs:
        c.line(x0, y0, x1, y1, col, t)


def _hand_gauge(c, n):                         # 시작 필살기 게이지: 금빛 번개
    s = n / 22
    pts = [(14, 0), (4, 12), (10, 12), (6, 21), (18, 8), (12, 8), (17, 0)]
    pts = [(round(x * s), round(y * s)) for x, y in pts]
    from PIL import ImageDraw as _D
    for col, grow in (('060608', 1), ('dba463', 0)):
        m = Image.new('L', (n, n), 0)
        _D.Draw(m).polygon(pts, fill=255)
        a = np.array(m) > 0
        for _ in range(grow):
            a = _dilate4(a)
        c.a[a] = _ci(col)
    m = Image.new('L', (n, n), 0)
    _D.Draw(m).line(pts[:3], fill=255)            # 왼쪽 위 가장자리에 밝은 줄
    c.a[(np.array(m) > 0) & (c.a == _ci('dba463'))] = _ci('f4d29c')


def _hand_startlv(c, n):                       # 시작 카드: 카드 한 장 + 위로 오르는 화살표
    w, h = (11, 15) if n > 16 else (7, 10)
    _card(c, 0, n - h, w, h)
    t = 2 if n > 16 else 1
    x = n - 3 - t
    _path(c, [(x, n - 2), (x, 5 if n > 16 else 4)], t, 'dba463')
    _head(c, x + (t - 1) // 2, 1, 3 if n > 16 else 2, 0, -1, 'f4d29c')


def _hand_banish(c, n):                        # 지우기: 카드 위 붉은 X
    w, h = (13, 18) if n > 16 else (9, 12)
    _card(c, (n - w) // 2, (n - h) // 2, w, h)
    t = 2 if n > 16 else 1
    for (x0, y0, x1, y1) in ((1, 2, n - 2 - t, n - 1 - t), (n - 2 - t, 2, 1, n - 1 - t)):
        c.line(x0, y0, x1, y1, '060608', t + 2)
    for (x0, y0, x1, y1) in ((2, 3, n - 3 - t + 1, n - 2 - t + 1), (n - 3 - t + 1, 3, 2, n - 2 - t + 1)):
        c.line(x0, y0, x1, y1, 'df3e23', t)


def _hand_skip(c, n):                          # 건너뛰기: 엎어 둔 카드 위로 지나가는 화살표
    w, h = (11, 15) if n > 16 else (7, 10)
    _card(c, 1, (n - h) // 2, w, h, False)
    my = n // 2
    t = 2 if n > 16 else 1
    c.rect(0, my - t - 1, n - 5, my + t - 1, '060608')         # 화살대: 검은 테 안에 금빛 t 줄
    c.rect(1, my - t, n - 6, my - 1, 'dba463')
    k = 6 if n > 16 else 4
    for i in range(k + 1):                    # 화살촉(오른쪽 끝이 뾰족)
        x = n - 1 - k + i
        c.line(x, my - (k - i) - 1, x, my + (k - i), '060608')
        if i < k:
            c.line(x, my - (k - i), x, my + (k - i) - 1, 'f4d29c' if i < 2 else 'dba463')


def _hand_march(c, n):                         # 시작 웨이브: 깃대와 제비꼬리 군기
    s = n / 22
    p0 = round(4 * s)
    c.rect(p0 - 1, round(2 * s), p0 + 1, n - 1, '060608')
    c.rect(p0, round(3 * s), p0, n - 1, '796755')
    c.rect(p0 - 1, 0, p0 + 1, round(2 * s), 'dba463'); c.px(p0, 0, 'f4d29c')
    x0, x1, y0, y1 = p0 + 1, n - 1, round(3 * s), round(14 * s)
    c.rect(x0, y0, x1, y1, '060608')
    c.rect(x0, y0 + 1, x1 - 1, y1 - 1, 'b4202a')
    c.rect(x0, y0 + 1, x1 - 1, y0 + 1, 'df3e23')
    c.rect(x0, y1 - 1, x1 - 1, y1 - 1, '73172d')
    my, d = (y0 + y1) // 2, round(4 * s)
    for i in range(d + 1):                    # 오른쪽 가운데를 V 로 파낸다
        for y in range(my - (d - i), my + (d - i) + 1):
            c.a[y, x1 - i] = -1
        c.px(x1 - i - 1, my - (d - i), '060608'); c.px(x1 - i - 1, my + (d - i), '060608')


def _hand_overcrit(c, n):                      # 이중 치명타: 금 고리 안의 붉은 고리, 십자선
    cx = cy = n / 2
    c.ring(cx, cy, n * 0.5 - 2.2, n * 0.5, '060608')
    c.ring(cx, cy, n * 0.5 - 1.6, n * 0.5 - 0.5, 'dba463')
    c.ring(cx, cy, n * 0.25 - 1.0, n * 0.25 + 1.0, '060608')
    c.ring(cx, cy, n * 0.25 - 0.5, n * 0.25 + 0.5, 'df3e23')
    m = n // 2
    for a, b in ((0, m - 3), (m + 2, n - 1)):
        c.rect(a, m - 1, b, m, '060608'); c.rect(m - 1, a, m, b, '060608')
    for a, b in ((1, m - 4), (m + 3, n - 2)):
        c.rect(a, m - 1, b, m - 1, 'f4d29c'); c.rect(a, m, b, m, 'bb7547')
        c.rect(m - 1, a, m - 1, b, 'f4d29c'); c.rect(m, a, m, b, 'bb7547')
    c.rect(m - 1, m - 1, m, m, 'ffffff')


# 줄 하나가 텍셀 한 줄인 글자 그림. half 면 왼쪽 절반만 적고 뒤집어 붙인다
_KEY = {'k': '060608', 'd': '221c1a', 'n': '5a4e44', 'o': 'a08662', 'b': 'c7b08b', 'B': 'e4d2aa', 'w': 'fef3c0', 'r': '73172d', 'R': 'b4202a', 'e': 'df3e23', 'E': 'fa6a0a', 'y': 'ffd541',
        's': '4a5462', 'S': '8b93af', 'T': 'dae0ea', 'g': 'bb7547'}


def _grid(c, rows, y0=0, x0=0, half=False):
    for y, r in enumerate(rows):
        for x, ch in enumerate(r + r[::-1] if half else r):
            if ch in _KEY:
                c.px(x0 + x, y0 + y, _KEY[ch])


def _hand_elite(c, n):                         # 엘리트 피해: 이마가 갈라진 뿔 달린 해골
    if n > 16:
        _grid(c, ['..b........', '.bB........', '.bB........', '.boB.......', '.boBb...ooo', '..noBbobbBB', '...nobbBBBB', '....nbBBBBB', '....obBBBBB', '....obBBBBB', '....obkkBBB',
                  '....okkkkBB', '....okRekBb', '....onkkkbk', '.....nobbbk', '......obBBB', '......ookBk', '......nokBk', '......nnkok', '.......nnnn'], 1, 0, True)
        for x, y in ((13, 6), (12, 7), (13, 8), (12, 9), (11, 10)):
            c.px(x, y, '5a4e44')
    else:
        _grid(c, ['b......', 'bB.....', 'boB.ooo', '.nobbBB', '..obBBB', '..okkBB', '..okekb', '..nbkbk', '...obBB', '...nkBk', '...nkok', '....nnn'], 1, 0, True)


def _hand_curse(c, n):                         # 저주: 피눈물 흘리는 눈
    if n > 16:
        _grid(c, ['......R...R', '...R...R..R', '....R...kkk', '..R...kkrrr', '...kkkrobbb', '..kroobBrrr', '.kobBBBrRRR', 'kobBBBrReky', 'kobBBBrRkkk', '.kobBBrRekk', '..kroBBrRRR', '...kkkobrrr',
                  '......kkooo', '........kkk'], 3, 0, True)
        for x, y in ((7, 17), (7, 18), (7, 19), (6, 19), (8, 19), (14, 16), (14, 17), (14, 18)):
            c.px(x, y, 'b4202a')
    else:
        _grid(c, ['...R..R', '.R...kk', '...kkoo', '.kkobrr', 'kobBrRe', 'kobBrkk', '.kkobrR', '...kkoo', '.....kk'], 2, 0, True)
        for y in (10, 11):
            c.px(4, y, 'b4202a')


def _hand_critdmg(c, n):                       # 치명타 피해: 뼈를 뚫고 나온 칼끝과 터진 피
    if n > 16:
        _grid(c, ['..........R...........', '...R......R......R....', '....RR....e.....R.....', '.....Re..ReR...eR.....', '......eR.ReR..Re......', '......RRReEeRRRR......', '.......ReEyEeR........',
                  'RR.....RETTyER.....RR.', '..ReeRRRETTSyERRReeR..', '....ReEEySTTSyEEeR....', '......RReyTTSkeRR.....', '....ReEEyyTTSkEeR.....', '..ReeRRRETTSkeRRReeR..', 'RR.....RETTSkeR....RR.',
                  '.......RSTTSkR........', '......ReSTTSkeR.......', '.....Re.STTSk.eR......', '....R..kggggggk.R.....', '........kkobkk........', '.........kgnk.........', '.........kgnk.........'], 0, 0)
    else:
        _grid(c, ['......R.......', '.R....e....R..', '..Re.ReR..R...', '...eReEeRe....', '....eETyE.....', 'ReeREyTTyERee.', '...ReETSke....', '..ReEyTSkEeR..', '.R..ReTSke..R.', '....eRTSkRe...', '...R.kggk..R..', '......gn......', '......gn......'], 0, 0)


def _hand_spc(c, n):                           # 필살기 피해: 크게 돌려 벤 자국 두 겹
    r = n / 2 - 0.5
    for y in range(n):
        for x in range(n):
            u, v = x - r, y - r
            d, e, f = np.hypot(u, v), np.hypot(u - n * 0.17, v + n * 0.12), np.hypot(u + n * 0.1, v - n * 0.05)
            if d <= r + 0.3 and e > r * 0.86:
                k = d - (e - r * 0.86)
                c.px(x, y, 'fef3c0' if d > r - 0.8 else 'ffd541' if d > r - 1.7 and n > 16 else 'fa6a0a' if e > r * 1.02 else 'df3e23')
            elif d <= r * 0.62 and np.hypot(u + n * 0.12, v - n * 0.1) > r * 0.5 and u > -r * 0.4:
                c.px(x, y, 'e4d2aa' if d > r * 0.62 - 1 else 'b4202a')


_HAND = {'choices': _hand_choices, 'reroll': _hand_reroll, 'banish': _hand_banish, 'skip': _hand_skip,
         'march': _hand_march, 'overcrit': _hand_overcrit, 'greed': _hand_greed, 'startLv': _hand_startlv,
         'gauge': _hand_gauge, 'dashCd': _hand_dashcd, 'third': _hand_third,
         'critDmg': _hand_critdmg, 'spc': _hand_spc, 'boss': _hand_elite, 'curse': _hand_curse}


def _hand_wound(c, n):                         # 벌어진 상처: 비스듬히 길게 째진 상처, 그 아래로 흐르는 피
    big = n > 16
    L = n * 0.62
    cx, cy = n * 0.5, n * 0.4
    for x0, y0, h in (((7, 10, 7), (11, 8, 12), (15, 6, 8)) if big else ((5, 6, 4), (8, 5, 7))):     # 흐르는 줄기(상처보다 먼저 깔린다)
        c.line(x0, y0, x0, y0 + h, 'b4202a', 2 if big else 1)
        c.rect(x0, y0 + h, x0 + (1 if big else 0), y0 + h + 1, 'df3e23')
    for y in range(n):
        for x in range(n):
            dx, dy = x + 0.5 - cx, y + 0.5 - cy
            a, b = dx * 0.86 - dy * 0.51, dx * 0.51 + dy * 0.86          # a 는 상처를 따라, b 는 가로질러
            h = n * 0.15 * (1 - abs(a / L) ** 1.6) + (0.5 if (x + y) % 3 == 0 else 0)      # 가장자리는 들쭉날쭉
            if abs(a) < L and abs(b) < h:
                k = b / h
                c.px(x, y, 'fad6b8' if k < -0.7 else 'df3e23' if k < -0.35 or k > 0.65 else '3b1725' if abs(k) < 0.25 else '73172d')


def _hand_spat(c, n):                          # 튀는 피: 사방으로 튄 핏자국과 떨어져 나간 방울
    m = n / 2
    for y in range(n):
        for x in range(n):
            dx, dy = x + 0.5 - m, y + 0.5 - m
            d, a = np.hypot(dx, dy), np.arctan2(dy, dx)
            spike = max(0, np.cos(a * 5 + 0.7)) ** 3 * (0.75 + 0.25 * np.cos(a * 2 + 1.1))
            r = n * (0.2 + 0.25 * spike)
            if d < r:
                c.px(x, y, 'fad6b8' if np.hypot(dx + n * 0.08, dy + n * 0.09) < n * 0.05 else 'df3e23' if d < r * 0.55 and dx + dy < n * 0.08 else 'b4202a' if d < r * 0.85 else '73172d')
    for a, d, w in ((-0.75, 0.46, 2), (0.45, 0.47, 3), (2.0, 0.44, 2), (3.55, 0.46, 3), (4.4, 0.45, 2)):
        x, y = round(m + np.cos(a) * d * n - w / 2), round(m + np.sin(a) * d * n - w / 2)
        w = w if n > 16 else max(1, w - 1)
        c.rect(x, y, x + w - 1, y + w - 1, 'b4202a'); c.px(x, y, 'e86a73')


def _hand_brand(c, n):                         # 사형수 낙인: 달군 쇠고리와 그 안의 가위표
    m, big = n / 2, n > 16
    c.ring(m, m, m - (3.2 if big else 2.2), m, 'b4202a')
    c.ring(m, m, m - (2.4 if big else 1.6), m - 0.9, 'ffd541')
    k = n * 0.24
    for y in range(n):
        for x in range(n):
            dx, dy = x + 0.5 - m, y + 0.5 - m
            o = min(abs(dx - dy), abs(dx + dy))
            if max(abs(dx), abs(dy)) < k and o < (2.6 if big else 1.6):
                c.px(x, y, 'fef3c0' if o < (0.9 if big else 0.6) else 'ffd541' if o < 1.7 else 'df3e23')


def _hand_venom(c, n):                         # 독 위에 독: 해골 얼굴을 한 독방울과 튀어 나간 작은 방울 둘
    big = n > 16
    cx, cy, R = n * 0.46, n * 0.6, n * 0.31
    for y in range(n):
        for x in range(n):
            dx, dy = x + 0.5 - cx, y + 0.5 - cy
            tip = -dy > R * 0.35 and abs(dx) < R * 0.94 * (1 - (-dy - R * 0.35) / (n * 0.45))        # 위로 뾰족하게 모이는 꼭지
            if np.hypot(dx, dy) < R or tip and -dy < n * 0.55:
                s = dx * 0.8 + dy * 0.6
                c.px(x, y, 'e4ff9a' if s < -R * 0.62 else '8fdc3c' if s < R * 0.42 else '3f8a24')
    e = 3 if big else 2
    for ex in (round(cx - R * 0.55 - e / 2), round(cx + R * 0.5 - e / 2)):
        c.rect(ex, round(cy - e / 2), ex + e - 1, round(cy - e / 2) + e - (0 if big else 1), '122020')
    if big:
        c.rect(round(cx) - 2, round(cy + R * 0.62), round(cx) + 1, round(cy + R * 0.62), '122020')
    for x, y, w in (((18, 3, 3), (19, 11, 2)) if big else ((12, 2, 2), (13, 8, 1))):
        c.rect(x, y, x + w - 1, y + w - 1, '8fdc3c'); c.px(x, y, 'e4ff9a')


def _hand_kin(c, n):                           # 연좌제: 비스듬히 이어진 쇠사슬 고리 셋, 가운데 고리는 달아올라 있다
    big = n > 16
    R, r = n * 0.225, n * 0.115
    for i, (k, hi, md, lo) in enumerate(((0.21, 'dae0ea', '8b93af', '4a5462'), (0.79, 'dae0ea', '8b93af', '4a5462'), (0.5, 'ffd541', 'df3e23', '73172d'))):
        cx, cy = n * k, n * (1 - k)
        for y in range(n):
            for x in range(n):
                dx, dy = x + 0.5 - cx, y + 0.5 - cy
                u, v = (dx - dy) * 0.7071, (dx + dy) * 0.7071      # 사슬 방향, 그 옆 방향
                d = np.hypot(u * 0.72, v)
                if r < d < R:
                    s = dx + dy
                    c.px(x, y, hi if s < -R * 0.5 else md if s < R * 0.55 else lo)


def _hand_grudge(c, n):                        # 한 놈만 팬다: 정면으로 내지른 주먹과 맞은 자리의 금
    big = n > 16
    x0, x1, y0, y1 = round(n * 0.2), round(n * 0.8) - 1, round(n * 0.3), round(n * 0.74)
    c.rect(x0, y0, x1, y1, 'df3e23'); c.rect(x0, y1 - (2 if big else 1), x1, y1, '73172d')
    w = (x1 - x0 + 1) / 4
    for i in range(4):                                             # 손가락 넷
        a, b = round(x0 + i * w), round(x0 + (i + 1) * w) - 1
        top = y0 - (2 if big else 1) * (1 if i in (1, 2) else 0) - (1 if big else 0)
        c.rect(a, top, b, y0 + (5 if big else 3), 'e86a73'); c.rect(a, top, b, top + (1 if big else 0), 'fef3c0')
        if i:
            c.rect(a, top + 1, a, y0 + (6 if big else 3), '73172d')
    c.rect(x0 + 1, y0 + (8 if big else 5), x1 - (5 if big else 3), y0 + (11 if big else 6), 'e86a73')      # 접은 엄지
    c.rect(x0 + 1, y0 + (12 if big else 7), x1 - (5 if big else 3), y0 + (12 if big else 7), '73172d')
    for x, y, dx, dy in ((1, 1, 1, 1), (n - 2, 1, -1, 1), (1, n - 2, 1, -1), (n - 2, n - 2, -1, -1)):      # 네 귀퉁이로 튀는 금
        for k in range(3 if big else 2):
            c.px(x + dx * k, y + dy * k, 'ffd541')


def _hand_ledger(c, n):                        # 살생부: 펼친 두루마리에 먹으로 적은 이름, 그중 한 줄은 붉게 그었다
    big = n > 16
    x0, x1 = round(n * 0.16), round(n * 0.84) - 1
    c.rect(x0 + 1, 2 if big else 1, x1 - 1, n - 3 if big else n - 2, 'fef3c0'); c.rect(x1 - (2 if big else 1), 2, x1 - 1, n - 3, 'dba463')
    for y in ((0, n - 3) if big else (0, n - 2)):                  # 위아래 축
        c.rect(x0 - 1, y, x1 + 1, y + (2 if big else 1), '73172d'); c.rect(x0 - 1, y, x1 + 1, y, 'b4202a')
    cols = (0.28, 0.44, 0.60) if big else (0.28, 0.5)
    for i, k in enumerate(cols):                                   # 세로로 쓴 이름
        x = round(n * k)
        for y in range(5 if big else 3, n - (5 if big else 3)):
            if (y * 7 + i * 3) % 5:
                c.rect(x, y, x + (1 if big else 0), y, '122020')
            elif big:
                c.rect(x - 1, y, x + 2, y, '122020')
    x = round(n * cols[-1])
    for y in range(3, n - 3):
        q = x + round((y - n / 2) * 0.22)
        c.rect(q, y, q + (1 if big else 0), y, 'df3e23')


def hand_icon(nm, paint, size=96):
    for pre, T in (('ic_', 24), ('ics_', 16)):
        c = _Can(T - 2)
        paint(c, T - 2)
        idx = np.pad(c.a, 1, constant_values=-1)
        m = idx >= 0
        idx[_dilate4(m) & ~m] = OUT_I                 # 1텍셀 외곽선
        out = np.zeros(idx.shape + (4,), np.uint8)
        out[idx >= 0, :3] = ICON_PAL[idx[idx >= 0]]; out[idx >= 0, 3] = 255
        k = size / T
        add(pre + nm, [(Image.fromarray(out, 'RGBA'), T / 2 * k, T / 2 * k, k)])


# 상점 id → (그림 출처, 금빛 여부). ICON_SRC = 아이콘 시트, ITEM_SRC = 아이템 시트, world_cell = 타일셋(소품 줄 y 290~560, 심장 줄 585~770)
SHOP_ICONS = {
    'dmg': (ICON_SRC.get('dmg'), GILD), 'crit': (ICON_SRC.get('crit'), GILD_ALL),
    'aspd': (ICON_SRC.get('aspd'), GILD), 'heat': (ICON_SRC.get('heat'), GILD),
    'hp': (ICON_SRC.get('hp'), GILD_ALL if ICON_PIX.get('hp', {}).get('thin') else GILD), 'armor': (ICON_SRC.get('armor'), GILD),
    'dashHit': (ICON_SRC.get('dash'), GILD), 'comboKeep': (ICON_SRC.get('comboT'), GILD), 'xp': (ICON_SRC.get('xp'), GILD),
    'regen': (ITEM_SRC.get('it_orb'), None),              # 심장 모양 피 물약
    'revive': (world_cell(290, 560, 8, 1), None),         # 십자가 새긴 묘비
}
for nm, (sub, lut) in SHOP_ICONS.items():
    if sub is not None:
        # 아이콘 시트(검붉은 그림)는 아이콘과 같은 감마, 타일셋·아이템 그림은 원래 밝아서 조금만 올린다
        make_icon('u_' + nm, sub, lut=lut, shift=WINE if nm == 'curse' else None,
                  **next((ICON_PIX[k] for k, v in {**ICON_SRC, **ITEM_SRC}.items() if v is sub), {'lift': 0.8}))
for nm, paint in _HAND.items():
    hand_icon('u_' + nm, paint)
# 적중 기술 일곱(벌어진 상처, 튀는 피, 사형수 낙인, 독 위에 독, 연좌제, 한 놈만 팬다, 살생부): 시트에 없는 그림이라 손으로 찍는다
for nm, paint in {'wound': _hand_wound, 'spat': _hand_spat, 'brand': _hand_brand, 'venom': _hand_venom, 'kin': _hand_kin, 'grudge': _hand_grudge,
                  'ledger': _hand_ledger}.items():
    hand_icon(nm, paint)

# ---------------- 적 시트 (sprites.json 의 mobs): 칸을 읽는 순서대로 이어 붙여 정해진 수만큼 동작으로 나눈다.
# 파일이 다 있고 칸이 맞게 잘렸을 때만 옛 그림(색만 바꾼 변종)을 지우고 새 그림을 넣는다. 아니면 옛 그림 그대로다.
def _thick(m, k=0.35):
    """가는 부분(무기 자루, 칼, 왕관의 뿔, 날개 끝)을 걷어 낸 굵은 몸통. k: 가장 굵은 곳 반지름의 몇 배보다 가는 것을 걷나.
    자루가 걷혀 따로 떨어진 도끼날 같은 작은 덩어리는 빼고, 등짐처럼 몸통에 맞먹는 덩어리는 남긴다"""
    e, step = m, []
    while e.any():
        step.append(e); e = _erode4(e)
    r = int(len(step) * k)
    lab, n = components(step[r]); n[0] = 0; e = (np.array(n) >= max(n) * 0.35)[lab]
    for _ in range(r):
        e = _dilate4(e)
    return e & m


def _trapped(raw, G):
    """그려 넣은 밝은 체크무늬 배경: strip_bg 는 가장자리에서 이어진 곳만 지우니, 다리 사이나 팔 안쪽처럼 외곽선에 갇힌 조각도 지운다.
    조각의 밝기가 배경과 같을 때만이다(강철과 뼈의 밝은 면은 배경보다 어둡다). 흰 배경이 검은 외곽선에 번진 회색은
    검게 되돌린다(그대로 두면 pixelate 가 그 바깥에 외곽선을 한 겹 더 두른다)"""
    rgb = raw[..., :3].astype(int); lo, hi = rgb.min(-1), rgb.max(-1)
    edge = np.concatenate([lo[0], lo[-1], lo[:, 0], lo[:, -1]])
    if np.median(edge) <= 190:
        return
    lab, n = components((lo > 175) & (hi - lo < 25) & (G[..., 3] > 0))
    order = np.argsort(lab.ravel(), kind='stable'); v = lo.ravel()[order]; at = np.cumsum([0, *np.bincount(lab.ravel(), minlength=len(n))])
    floor = np.percentile(edge, 5) - 12
    bad = np.array([k > 0 and at[k + 1] > at[k] and np.median(v[at[k]:at[k + 1]]) > floor for k in range(len(n))])[lab]
    pale = (lo > 70) & (hi - lo < 40)
    for _ in range(4):
        bad |= dilate(bad, 1) & pale
    G[..., 3] = np.where(bad, 0, G[..., 3])
    rim = dilate(G[..., 3] == 0, 3) & (hi - lo < 40)
    G[..., :3] = np.where(rim[..., None], np.minimum(G[..., :3], 12), G[..., :3])


def mob_cells(G, n_rows, n_cols):
    """칸마다 그 칸의 그림만 남긴 조각과 시트 안의 자리. 줄로 자르지 않고 이어진 덩어리째 담아서, 길게 뻗은 무기가 옆 칸으로
    넘어가도 잘리지 않는다. 두 칸의 그림이 붙어 버렸을 때만 사이의 가장 얇은 줄에서 자른다. 빈 칸이 있으면 None"""
    m = G[..., 3] > 100
    H, W = m.shape
    def cuts(prof, n):                              # 같은 간격의 칸 경계 근처(칸 폭의 30%)에서 가장 넓게 빈 곳의 가운데
        w, out = len(prof) / n, [0]
        for i in range(1, n):
            a = int(w * (i - 0.3)); seg = prof[a:int(w * (i + 0.3))]
            s, e = max(runs((seg <= seg.min()).astype(int), 1, 1), key=lambda q: q[1] - q[0])
            out.append(a + (s + e) // 2)
        return out + [len(prof)]
    cell = np.zeros((H, W), np.int32)
    cy = cuts(m.sum(1), n_rows)
    for r in range(n_rows):
        cx = cuts(m[cy[r]:cy[r + 1]].sum(0), n_cols)
        for c in range(n_cols):
            cell[cy[r]:cy[r + 1], cx[c]:cx[c + 1]] = r * n_cols + c
    N = n_rows * n_cols
    lab, sizes = components(m)
    hit = np.bincount(lab.ravel() * N + cell.ravel(), minlength=len(sizes) * N).reshape(-1, N); hit[0] = 0
    big = float(np.median(hit.max(0)))
    own, box = np.full(len(sizes), -1), {}
    for k in np.nonzero(hit.sum(1) >= big * 0.15)[0]:
        top = np.sort(hit[k])[::-1]
        if top[1] < max(big, top[0]) * 0.3:
            own[k] = c = int(hit[k].argmax()); ys, xs = np.nonzero(lab == k)
            b = box.get(c, (W, H, 0, 0)); box[c] = (min(b[0], xs.min()), min(b[1], ys.min()), max(b[2], xs.max()), max(b[3], ys.max()))
    for k in np.nonzero((hit.sum(1) >= big * 0.0025) & (hit.sum(1) < big * 0.15))[0]:      # 동전 같은 조각은 제 칸에(옆 칸 그림 속에 있으면 그 그림에), 더 작은 티는 버린다
        ys, xs = np.nonzero(lab == k); x, y, c = xs.mean(), ys.mean(), int(hit[k].argmax())
        inside = [q for q, b in box.items() if b[0] <= x <= b[2] and b[1] <= y <= b[3]]
        own[k] = c if c in inside or not inside else inside[0]
    who = np.where(own[lab] >= 0, own[lab], np.where(hit.sum(1)[lab] >= big * 0.15, cell, -1))
    out = []
    for c in range(N):
        ys, xs = np.nonzero(who == c)
        if len(ys) < big * 0.15:
            return None
        x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        sub = G[y0:y1, x0:x1].copy(); sub[..., 3] = np.where(who[y0:y1, x0:x1] == c, 255, 0)
        out.append(dict(sub=sub, m=sub[..., 3] > 0, x=x0, y=y0, row=c // n_cols))
    return out


def mob_sheet(prefix, files, rows, layout, tall, cols=4, fly=False, plant=False, also=None, drops=(), size=None, shift=None):
    """files: 순서대로 이어지는 시트. layout: [동작, 칸 수] 목록. 순서대로가 아니면 칸 수 대신 칸 번호들을
    쓴다(0부터, 같은 칸을 거듭 써도 되고 안 쓰는 칸은 버린다). tall: 걷는 자세의 키(텍셀, 가는 무기와 왕관의 뿔은 빼고 잰다).
    fly: 떠 있는 적(기준점이 발이 아니라 몸 가운데, 쓰러진 칸만 바닥). plant: 공격하는 동안 두 발이 제자리에 있다(몸통은 앞뒤로 기운다). also: {동작: 다시 쓸 칸 번호들}. drops: 이 그림이 오면 필요 없는 옛 이름.
    size: 장마다 곱할 배율(자동으로 맞춘 크기가 눈으로 보아 틀렸을 때만). shift: hue_shift 값(팔레트로 바꿀 때 엉뚱한 계열로 가는 색을 돌린다)"""
    paths = [os.path.join(SRC, f) for f in files]
    if not all(map(os.path.exists, paths)):
        if any(map(os.path.exists, paths)):
            print('  !', prefix, '시트가 아직 다 없다:', [f for f, p in zip(files, paths) if not os.path.exists(p)], '- 옛 그림 그대로')
        return False
    cells, tone = [], []
    for n, p in enumerate(paths):
        raw = np.array(Image.open(p).convert('RGBA')); G = strip_bg(raw)
        if (raw[..., 3] < 10).mean() <= 0.3:            # 배경이 칠해진 시트. 녹색이면 가장자리에 번진 초록을 뺀다(금색과 청록은 그대로 남는다)
            _trapped(raw, G)
            near = dilate(G[..., 3] < 100, 3); rg = G[..., :3].astype(int)
            G[..., 1] = np.where(near, np.minimum(rg[..., 1], np.maximum(rg[..., 0], rg[..., 2]) + 8), rg[..., 1])
        # 따로 그린 장끼리는 밝기가 다르다: 밝은 면의 밝기를 첫 장에 맞춘다(안 맞추면 걷다가 돌진할 때 망토와 갑옷의 색이 바뀐다)
        v = G[..., :3].max(-1); tone.append(np.percentile(v[(G[..., 3] > 200) & (v > 70)], [50, 75, 90]))
        gain = float(np.median(tone[0] / tone[n]))
        if abs(gain - 1) > 0.03:
            G[..., :3] = np.clip(G[..., :3] * gain, 0, 255).astype(np.uint8)
        got = mob_cells(G, rows, cols)
        if got is None:
            print('  !', files[n], f'{cols}칸 {rows}줄로 나눌 수 없다 - {prefix} 는 옛 그림 그대로'); return False
        cells += [dict(c, sheet=n) for c in got]
    pick, i = {}, 0
    for nm, k in layout:
        pick[nm] = k if isinstance(k, list) else list(range(i, i + k)); i = pick[nm][-1] + 1
    if max(map(max, pick.values())) >= len(cells) or all(isinstance(k, int) for _, k in layout) and i != len(cells):
        print('  !', prefix, 'layout 의 칸 수가 시트와 다르다:', len(cells)); return False
    for nm, ks in pick.items():
        for k in ks:
            cells[k]['an'] = nm
    every, cells = cells, [c for c in cells if 'an' in c]
    for c in cells:
        t = c['t'] = _thick(c['m'], 0.6 if fly else 0.35)
        ys, xs = np.nonzero(t)
        c['top'], c['cx'], c['cy'] = ys.min(), float(xs.mean()), (ys.min() + ys.max() + 1) / 2
        h = ys.max() + 1 - ys.min(); a, b = 0 if c['an'] == 'dash' else max(0, int(c['cx'] - h * 0.3)), int(c['cx'] + h * 0.3) + 1       # 발은 몸통 아래에서만 찾는다(앞으로 내려친 무기를 빼려고). 돌진은 뒤로 뻗은 발까지
        c['bot'] = int(np.nonzero(c['m'][:, a:b])[0].max()) + 1
        a, b = max(0, int(c['cx'] - h * 0.55)), int(c['cx'] + h * 0.55) + 1                 # 두 발 사이의 가운데(다리를 벌려도 다 들어오는 폭)
        xx = np.nonzero(c['m'][max(0, int(c['bot'] - h * 0.06)):c['bot'], a:b])[1]; c['feet'] = (xx.min() + xx.max() + 1) / 2 + a
    by = lambda *an: [c for c in cells if c['an'] in an]
    # 크기: 걷는 키로 정한다. 두 장짜리는 둘째 장에 선 자세가 없어 키로는 못 맞춘다. 같은 인물은 자세가 바뀌어도 칠해진 넓이가
    # 거의 같으니(옛 시트로 재면 2~6% 안, 비틀거리는 키는 22%까지 틀린다) 넓이의 제곱근으로 맞추고, 5% 안쪽의 차이는 자세 탓으로 보고 둔다
    walk = by('walk')
    f0 = float(np.median([(c['bot'] if not fly else np.nonzero(c['t'])[0].max() + 1) - c['top'] for c in walk])) / tall
    area = lambda s: float(np.median([np.sqrt(c['m'].sum()) for c in cells if c['sheet'] == s and c['an'] != 'death']))
    fs = [f0]
    for s in range(1, len(paths)):
        k = area(s) / area(0); fs.append(f0 * (k if abs(k - 1) > 0.05 else 1))
    fs = [f / k for f, k in zip(fs, size or [1] * len(fs))]
    # 세로 기준: 같은 줄의 발끝은 한 줄이다. 몇 px 어긋난 칸은 제 발끝으로, 많이 벗어난 칸(뛰어오른 발, 바닥에 박힌 무기)은 줄의 값으로 맞춘다
    line = {}
    for c in cells:
        if c['an'] != 'death':
            line.setdefault((c['sheet'], c['row']), []).append(c['y'] + c['bot'])
    step = float(np.mean([c['feet'] - c['cx'] for c in walk]))       # 걸을 때 몸통 가운데에서 발까지. 선 동작은 모두 이만큼 옮겨 그림자가 발밑에 온다
    for c in cells:
        base = float(np.median(line.get((c['sheet'], c['row']), [0]))) - c['y']
        if c['an'] == 'death':                          # 쓰러지는 몸은 칸마다 제 바닥에 눕는다
            lab, n = components(c['m']); c['ay'] = int(np.nonzero(lab == int(np.argmax(n[1:])) + 1)[0].max()) + 1
        elif fly:
            c['ay'] = c['cy']
        else:
            c['ay'] = c['bot'] if c['an'] == 'dash' or abs(c['bot'] - base) <= tall * f0 * 0.04 else base
        c['ax'] = c['feet'] if c['an'] == 'hurt' and not fly else c['cx'] + (0 if fly or c['an'] in ('dash', 'death') else step)
    done = {}
    for nm, _ in layout:
        fr = by(nm); lead = 1 if nm == 'dash' else 0    # 돌진의 첫 칸(웅크림)은 자세가 달라 따로 둔다
        if nm != 'death' and len(fr) > lead + 1:        # 칸끼리 몸통을 맞춘다. 공격과 피격은 첫 칸(선 자세)이 걷는 자리에서 이어진다
            run = fr[lead:]; axs = register_x([c['sub'] for c in run], [c['ax'] for c in run], [c['ay'] for c in run])
            d = axs[0] - run[0]['ax'] if nm in ('atk', 'hurt') else 0; at0 = run[0]['ax'] - run[0]['feet']
            for c, ax in zip(run, axs):
                c['ax'] = ax - d; ft = c['feet'] + at0
                if plant and nm == 'atk' and abs(ft - c['ax']) < tall * f0 * 0.15:      # 더 벌어지면 발이 아니라 바닥에 닿은 무기를 잡은 것이다
                    c['ax'] = ft
        for c in fr:
            img, tx, ty = pixelate(c['sub'], c['ax'], c['ay'], fs[c['sheet']], shift=shift)
            c['fr'] = (img, tx * PX, ty * PX, PX)
    for nm, ks in {**pick, **(also or {})}.items():
        done[nm] = [every[k]['fr'] for k in ks]
    for old in [n for n in A if n.split('_')[0] in (prefix, *drops)]:
        del A[old]
    for nm, fr in done.items():
        add(f'{prefix}_{nm}', fr)
    print(' ', ' + '.join(files), '->', prefix, ' '.join(f'{nm} {len(fr)}' for nm, fr in done.items()), ' '.join(f'{f:.2f}' for f in fs) + 'px/텍셀')
    if min(fs) < 1.5:
        print('  !', prefix, '원본이 작다: 텍셀 하나에 1.5px 이 안 되어 지저분하게 나올 수 있다')
    last = done['death'][-1][0].size
    if last[1] > last[0] * 0.8:
        print('  !', prefix, '죽음의 마지막 칸이 누운 자세가 아니다', last)
    return True


for c in MANIFEST.get('mobs', []):
    mob_sheet(**c)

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

# ---------------- 배경 그림 셋(2026-12-29). 원본이 있을 때만 들어가고, 없으면 게임이 예전 바닥·소품·타이틀을 그린다
EXTRA_JS = []                                          # atlas.js 뒤에 붙는 줄(그림이 있을 때만)
def flat_texels(rgb, xs, ys):
    """불투명한 그림을 텍셀로(외곽선 없음). xs, ys: 텍셀 경계(원본 px). 칸마다 (가운데값 색, 가장 많은 선명한 색 번호 또는 -1).
    pixelate 의 '가장 많은 색' 은 넓고 어두운 면의 색이 팔레트 두 색 사이에 걸리면 얼룩덜룩해져서, 면은 가운데값으로 고르고 팔레트에는 나중에 맞춘다"""
    u = 1 if min(xs[1] - xs[0], ys[1] - ys[0]) >= 1.5 else 2                 # 원본이 작으면 최근접으로 키워 빈 텍셀이 없게
    y0, x0 = int(ys[0]), int(xs[0])
    sub = np.repeat(np.repeat(rgb[y0:int(np.ceil(ys[-1])), x0:int(np.ceil(xs[-1]))], u, 0), u, 1)
    nx, ny = len(xs) - 1, len(ys) - 1
    tx = np.clip(np.searchsorted(xs, x0 + (np.arange(sub.shape[1]) + 0.5) / u, 'right') - 1, 0, nx - 1)
    ty = np.clip(np.searchsorted(ys, y0 + (np.arange(sub.shape[0]) + 0.5) / u, 'right') - 1, 0, ny - 1)
    key, px = (ty[:, None] * nx + tx[None]).ravel(), sub.reshape(-1, 3)
    n = np.bincount(key, minlength=ny * nx)
    mid = np.cumsum(n) - n + n // 2
    med = np.stack([px[np.lexsort((px[:, k], key)), k][mid] for k in range(3)], -1)
    q = nearest(px)
    hot = np.bincount(key * len(PAL) + q, ACCENT[q] * 1.0, ny * nx * len(PAL)).reshape(ny * nx, -1)
    return med.reshape(ny, nx, 3), np.where(hot.max(-1) * 2.5 >= n, hot.argmax(-1), -1).reshape(ny, nx)


def calm(lab):
    """한 면 안의 잔 얼룩을 고른다: 텍셀 색(OKLab)을 둘레 8칸 중 거의 같은 색끼리만 평균한다. 금, 모서리, 줄눈은 색 차이가 커서 그대로 남는다"""
    for _ in range(2):
        nb = np.stack([np.roll(lab, d, (-3, -2)) for d in [(0, 0)] + _D8]); near = (((nb - lab) ** 2).sum(-1) < 0.015 ** 2)[..., None]
        lab = (nb * near).sum(0) / near.sum(0)
    return lab

def hue_near(lab, ok=np.arange(len(PAL))):
    """가까운 팔레트 색. 어두운 색끼리는 밝기 차이보다 색상 차이를 더 친다: 푸른 돌이 잿빛·녹색으로, 붉은 벽돌이 갈색으로 넘어가지 않게"""
    d = np.stack([((lab - PAL_LAB[k]) ** 2 * [1, 6, 6]).sum(-1) for k in ok], -1)
    return ok[d.argmin(-1)]


# 바닥은 여기서 만들지 않는다: 장소마다 한 장을 게임이 그린다(02c_ground.js). floor_tiles.png 는 이제 쓰지 않는 원본이다

# 소품: 4×4 칸, 줄 = 보스 구간, 넷째 칸은 불이 있는 것. 키(텍셀)는 물건마다, 누운 관·분수처럼 넓은 것은 폭 PROP_W 에서 멈춘다
PROP_W = 84
PROP_H = [60, 74, 60, 76,  70, 78, 64, 78,  60, 60, 78, 70,  78, 62, 74, 68]
# 촛대의 불꽃은 줄이면서 붉은 조각으로 뭉갠다. 초마다 같은 불꽃을 손으로 찍는다
FLAME = ['...o...', '..ooo..', '..oyo..', '.oyyoo.', '.oywyo.', '.oywyo.', '..oyo..']
def candle_flames(img):
    """돌려주는 것: 그림, 위로 늘어난 줄 수"""
    a = np.array(img); a = np.vstack([np.zeros((9, a.shape[1], 4), a.dtype), a])
    q = nearest(a[..., :3].reshape(-1, 3)).reshape(a.shape[:2]); q[a[..., 3] == 0] = -1
    hot = np.isin(q, [PAL_HEX.index(h) for h in ('fa6a0a', 'f9a31b', 'ffd541', 'df3e23', 'b4202a')])
    lab, sizes = components(dilate(hot, 1)); tone_of = {'o': 'f9a31b', 'y': 'ffd541', 'w': 'fef3c0'}
    ch, cw = len(FLAME), len(FLAME[0])
    for k in range(1, len(sizes)):
        yy, xx = np.nonzero((lab == k) & hot)
        if len(yy) < 4:
            continue
        cx, low = int(round((xx.min() + xx.max()) / 2)), yy.max()
        a[:low + 1, max(0, cx - 5):cx + 6] = 0                # 옛 불꽃과 그 테두리
        f = np.zeros(a.shape[:2], bool)
        for y, row in enumerate(FLAME):
            for x, c in enumerate(row):
                if c != '.' and 0 <= cx - cw // 2 + x < a.shape[1]:
                    h = tone_of[c]; at = low - ch + 1 + y, cx - cw // 2 + x
                    a[at] = [int(h[j:j + 2], 16) for j in (0, 2, 4)] + [255]; f[at] = True
        a[dilate(f, 1) & (a[..., 3] == 0)] = [6, 6, 8, 255]
    n = int(np.nonzero(a[..., 3].any(1))[0].min()); return Image.fromarray(a[n:]), 9 - n
def prop_sheet(fname):
    path = os.path.join(SRC, fname)
    if not os.path.exists(path):
        return
    G = strip_bg(np.array(Image.open(path).convert('RGBA')))
    rg = G[..., :3].astype(int)                        # 녹색 배경이 가장자리에 번진 것(청록 불꽃은 파랑도 밝아서 남는다)
    G[..., 1] = np.where(dilate(G[..., 3] < 100, 4), np.minimum(rg[..., 1], np.maximum(rg[..., 0], rg[..., 2]) + 4), rg[..., 1])
    m = G[..., 3] > 100
    ys = grid_cuts(m.sum(1).astype(float), 0, m.shape[0], 4)
    warm, cold = ([PAL_HEX.index(h) for h in hs] for hs in (('fa6a0a', 'f9a31b', 'ffd541'), ('20d6c7', 'a6fcdb')))
    out, base, fire = [], [], []
    for i in range(16):
        r, c = divmod(i, 4)
        xs = grid_cuts(m[ys[r]:ys[r + 1]].sum(0).astype(float), 0, m.shape[1], 4)
        sub = G[ys[r]:ys[r + 1], xs[c]:xs[c + 1]].copy()
        lab, sizes = components(sub[..., 3] > 100)
        if len(sizes) < 2:
            print('  !', fname, '빈 칸', r, c); return
        edge = set(np.concatenate([lab[:2].ravel(), lab[-2:].ravel(), lab[:, :2].ravel(), lab[:, -2:].ravel()]).tolist())
        keep = [k for k, n in enumerate(sizes) if k and n >= max(sizes) * (0.35 if k in edge else 0.002)]      # 옆 칸 조각과 점만 버린다(떨어진 작은 불꽃은 남긴다)
        sub[..., 3] = np.where(np.isin(lab, keep), 255, 0)
        yy, xx = np.nonzero(sub[..., 3])
        w, h = np.ptp(xx) + 1, np.ptp(yy) + 1
        low = xx[yy > yy.max() - h * 0.1]              # 바닥에 닿는 부분: 기준점과 그림자 폭
        use_paint(f'prop{i}', sub, 10)
        img, tx, ty = pixelate(sub, (low.min() + low.max() + 1) / 2, yy.max() + 1, max(h / (PROP_H[i] - 2), w / (PROP_W - 2)))
        use_paint()
        if i in (3, 11):
            img, up = candle_flames(img); ty += up
        out.append((img, tx * PX, ty * PX, PX)); base.append(round(np.ptp(low) / w * img.width / 2 * PX))
        if c == 3:                                     # 불빛의 가운데와 색: 불꽃 색 텍셀이 모인 곳. 못 찾으면 꼭대기 근처의 따뜻한 빛
            a = np.array(img); q = nearest(a[..., :3].reshape(-1, 3)).reshape(a.shape[:2]); q[a[..., 3] == 0] = -1
            hot, ice = np.isin(q, warm), np.isin(q, cold)
            f = ice if ice.sum() > hot.sum() else hot
            fy, fx = np.nonzero(f) if f.sum() > 3 else (np.array([img.height * 0.15]), np.array([tx]))
            fire.append([round((fx.mean() - tx) * PX), round((fy.mean() - ty) * PX), int(f is ice)])
    add('prop2', out); A.pop('prop', None)             # 옛 소품은 자리를 비운다(원본 PNG 는 그대로)
    EXTRA_JS.append('const PROP2 = ' + json.dumps({'base': base, 'fire': fire}, separators=(',', ':')) + ';   // 그림자 반폭, 넷째 칸의 불빛 [x, y, 청록이면 1]\n')
    print(' ', fname, '-> prop2', [t[0].size for t in out], fire)
prop_sheet('props_v2.png')

# 타이틀 배경: 가운데 16:9 를 640×360 텍셀로. 공용 장에 넣지 않고, 있는지는 atlas.js 의 TITLE_BG 가 알려 준다
def title_bg(fname):
    import hashlib
    path, png = os.path.join(SRC, fname), os.path.join(HERE, 'assets', 'title_bg.png')
    if os.path.exists(png):
        os.remove(png)
    if not os.path.exists(path):
        return
    G = np.array(Image.open(path).convert('RGB'))
    H, W = G.shape[:2]
    f = min(W / 640, H / 360); x, y = (W - 640 * f) / 2, (H - 360 * f) / 2
    med, hot = flat_texels(G, x + np.arange(641) * f, y + np.arange(361) * f)
    lab = calm(oklab(med.reshape(-1, 3)).reshape(med.shape))
    idx = _despeckle(_denoise(np.where(hot >= 0, hot, hue_near(lab))))       # 촛불·핏빛처럼 선명한 점은 반이 안 돼도 살린다
    im = Image.fromarray(idx.astype(np.uint8), 'P')
    im.putpalette(PAL.ravel().tolist()); im.save(png, 'PNG', optimize=True)
    EXTRA_JS.append(f"const TITLE_BG = 'assets/title_bg.png?v={hashlib.sha1(open(png, 'rb').read()).hexdigest()[:10]}';\n")
    print(' ', fname, '-> title_bg.png', os.path.getsize(png) // 1024, 'KB')
title_bg('title_bg_src.png')

# ---------------- 물건 시트 (떨어지고 날아가는 무기 효과, 오락실). 칸마다 물건 하나를 px_<이름> 으로 넣는다(10d_weaponfx.js drawPix)
# 게임이 그리는 크기마다 따로 찍는다: 하나를 늘리고 줄이면 텍셀이 화면 2px 가 아니게 된다(P-04)
def fit_pix(sub, tw, th, fit, f=0):
    """tw × th 텍셀에 맞춰 찍는다. 외곽선을 걷고 새로 두르면 한두 텍셀이 달라지니 맞을 때까지 고쳐 찍는다.
    fit: w 폭을 맞춤, h 높이를 맞춤, in 안에 들어가게, box 폭과 높이를 모두(카드·표처럼 틀에 꼭 맞아야 하는 것). f: 텍셀 하나의 원본 px 를 정해 줄 때"""
    h, w = sub.shape[:2]
    if fit == 'box':
        F = max(2, round(h / th)); cw, ch = tw, th
        for _ in range(6):
            img = pixelate(np.asarray(Image.fromarray(sub).resize((cw * F, ch * F), Image.NEAREST)), 0, 0, F)[0]
            if img.size == (tw, th): break
            cw += tw - img.size[0]; ch += th - img.size[1]
        return img
    if f:
        return pixelate(sub, w / 2, h / 2, f)[0]
    ax = 1 if fit == 'h' or fit == 'in' and h / th > w / tw else 0
    want = (tw, th)[ax]; f = (w, h)[ax] / want
    for _ in range(6):
        img = pixelate(sub, w / 2, h / 2, f)[0]
        if img.size[ax] == want: break
        f *= img.size[ax] / want
    return img


def pix_sheet(fname, n_rows, n_cols, cells, k=PX):
    """cells: 칸 순서대로 {id, size: [[폭, 높이], …] 텍셀, fit(기본 w), foot: 크기마다 기준점에서 아래 끝까지 텍셀(없으면 가운데를 맞춤),
    off: 가운데가 기준점에서 오른쪽으로 벗어난 만큼(폭의 몇 배), same: 같은 값끼리 한 배율로(가위바위보의 한 손)}. k: 텍셀 하나의 크기(월드 PX, 메뉴 화면 2)"""
    path = os.path.join(SRC, fname)
    if not os.path.exists(path):
        return
    G = strip_bg(np.array(Image.open(path).convert('RGBA')))
    m = G[..., 3] > 100
    H, W = m.shape
    ry = grid_cuts(m.sum(1).astype(float), 0, H, n_rows)
    subs, same = {}, {}
    for i, c in enumerate(cells):
        r, q = divmod(i, n_cols)
        cx = grid_cuts(m[ry[r]:ry[r + 1]].sum(0).astype(float), 0, W, n_cols)
        sub = clean_slot(G[ry[r]:ry[r + 1], cx[q]:cx[q + 1]])
        if (sub[..., 3] > 100).sum() < 400:
            print('  !', fname, c['id'], '빈 칸 - 옛 그림을 쓴다'); continue
        sub = subs[c['id']] = trim(sub, 100)
        if 'same' in c:
            same[c['same']] = max(same.get(c['same'], 0), sub.shape[1] / c['size'][0][0], sub.shape[0] / c['size'][0][1])
    for c in cells:
        if c['id'] not in subs:
            continue
        fr = []
        for j, (tw, th) in enumerate(c['size']):
            img = fit_pix(subs[c['id']], tw, th, c.get('fit', 'w'), same.get(c.get('same'), 0))
            w, h = img.size
            fr.append((img, round(w * (0.5 - c.get('off', 0))) * k, (h - c['foot'][j] if 'foot' in c else round(h / 2)) * k, k))
        add('px_' + c['id'], fr)
        print('  px_' + c['id'], [f'{t[0].size[0]}x{t[0].size[1]} (지금 {a}x{b})' for t, (a, b) in zip(fr, c['size'])])
for c in MANIFEST.get('pix', []):
    pix_sheet(c['file'], c['rows'], c['cols'], c['cells'], c.get('k', PX))

for c in MANIFEST['words']:
    p = os.path.join(SRC, c['file'])
    if os.path.exists(p):
        for nm, fr in zip(c['names'], glyph_rows(p, 1, 44, outline_r=9, tex_h=12)):
            add(nm, fr)

# ---------------- 패킹 (높이순 선반 배치). 한 장이 PAGE_H 를 넘으면 다음 장(atlas1.png …)으로 넘긴다
# 프레임: (그림, 기준점 x, y [월드], 텍셀 하나의 월드 크기 k). 아틀라스에는 텍셀 그대로(1텍셀 = 1px) 넣고,
# atlas.js 에는 [x, y, 월드 폭, 월드 높이, 기준점 x, y, 장, k] 로 적는다. 원본 칸 크기 = 월드 크기 / k (02_sprites.js drawA)
for nm in A:                                               # 소품의 외곽선은 한 텍셀
    if nm == 'prop2':
        got = {id(f[0]): None for f in A[nm]}
        A[nm] = [((got.__setitem__(id(f[0]), tone.thin_ring(f[0])) or got[id(f[0])]) if got[id(f[0])] is None else got[id(f[0])],) + tuple(f[1:]) for f in A[nm]]
items = [(nm, i, t[0], t[1], t[2], t[3] if len(t) > 3 else 1) for nm, fl in A.items() for i, t in enumerate(fl)]
order = sorted((k for k in range(len(items)) if items[k][0] not in OWN_PAGE), key=lambda k: -items[k][2].size[1])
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
page_nm = [f'atlas{i}' for i in range(len(pages))]
for own in sorted(set(OWN_PAGE.values()), key=list(HART.HEROES).index):       # 캐릭터 장: 폭 1024
    x = y = rowh = 0
    for k in sorted((k for k in range(len(items)) if OWN_PAGE.get(items[k][0]) == own), key=lambda k: -items[k][2].size[1]):
        w, h = items[k][2].size
        if x + w > 1024:
            x = 0; y += rowh + 2; rowh = 0
        pos[k] = (len(pages), x, y); x += w + 2; rowh = max(rowh, h)
    pages.append(Image.new('RGBA', (1024, y + rowh), (0, 0, 0, 0))); page_nm.append('hero_' + own)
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
for old in glob.glob(os.path.join(HERE, 'assets', 'atlas*.png')) + glob.glob(os.path.join(HERE, 'assets', 'hero_*.png')):
    os.remove(old)
srcs, total = [], 0
for pg, im in enumerate(pages):
    png = os.path.join(HERE, 'assets', page_nm[pg] + '.png')
    im.save(png, 'PNG', optimize=True)
    total += os.path.getsize(png)
    ver = hashlib.sha1(open(png, 'rb').read()).hexdigest()[:10]     # 캐시 무효화: 그림이 바뀌면 주소가 바뀐다
    srcs.append(f'assets/{page_nm[pg]}.png?v={ver}')
js = ('// build.py 가 생성한다. 직접 고치지 말 것\n"use strict";\n'
      f'const ATLAS_PX = {PX};   // 월드 스프라이트 텍셀 하나의 월드 크기\n'
      'const ATLAS_SRC = ' + json.dumps(srcs) + ';\n'
      'const ATLAS = ' + json.dumps(meta, separators=(',', ':')) + ';\n' + ''.join(EXTRA_JS))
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
