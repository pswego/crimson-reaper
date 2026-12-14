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


def anim(sheet, y0, y1, x0, x1, n, mode, scale, take=None, hero=False):
    """mode: head | cell | feet | center | bottom | mid"""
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
        crop = Image.fromarray(r['sub'][y0b:y1b, x0b:x1b])
        w, h = crop.size
        crop = crop.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS)
        out.append((crop, (ax - x0b) * scale, (ay - y0b) * scale))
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
GS, BS, SS = 0.68, 0.52, 0.52
add('ghoul_walk', anim('mon', 15, 145, 0, 1024, 6, 'bottom', GS))
add('ghoul_atk', anim('mon', 148, 282, 0, 1024, 6, 'bottom', GS))
add('ghoul_hurt', anim('mon', 284, 432, 0, 1024, 6, 'bottom', GS, take=[0, 1]))
add('ghoul_death', anim('mon', 434, 560, 0, 1024, 6, 'bottom', GS))
add('bat_walk', anim('mon', 562, 690, 0, 1024, 6, 'center', BS))
add('bat_atk', anim('mon', 690, 798, 0, 1024, 6, 'center', BS))
add('bat_hurt', anim('mon', 800, 912, 0, 1024, 6, 'center', BS, take=[0, 1]))
add('bat_death', anim('mon', 912, 1023, 0, 1024, 6, 'bottom', BS))
add('skull_walk', anim('mon', 1023, 1136, 0, 1024, 6, 'center', SS))
add('skull_atk', anim('mon', 1136, 1252, 0, 1024, 6, 'center', SS))
add('skull_hurt', anim('mon', 1252, 1376, 0, 1024, 6, 'center', SS, take=[0, 1]))
add('skull_death', anim('mon', 1376, 1536, 0, 1024, 6, 'bottom', SS))
RS, KS = 0.92, 1.08
add('brute_walk', anim('boss', 5, 178, 0, 1212, 6, 'feet', RS))
add('brute_atk', anim('boss', 178, 356, 0, 1212, 6, 'feet', RS))
add('brute_hurt', anim('boss', 356, 511, 0, 1212, 6, 'feet', RS, take=[0, 1]))
add('brute_death', anim('boss', 511, 640, 0, 1212, 6, 'feet', RS))
add('knight_walk', anim('boss', 640, 823, 0, 1212, 6, 'feet', KS))
add('knight_atk', anim('boss', 823, 995, 0, 1212, 6, 'feet', KS))
add('knight_dash', anim('boss', 995, 1134, 0, 1212, 6, 'feet', KS))
add('knight_death', anim('boss', 1134, 1297, 0, 1212, 6, 'feet', KS))

# ---------------- 이펙트
VS = 0.85
add('fx_slashH', anim('vfx', 10, 140, 0, 1024, 5, 'mid', VS))
add('fx_slashU', anim('vfx', 140, 327, 0, 1024, 5, 'mid', VS))
add('fx_slashX', anim('vfx', 327, 530, 0, 1024, 5, 'mid', VS))
add('fx_spark', anim('vfx', 530, 718, 0, 1024, 5, 'mid', VS))
add('fx_blood', anim('vfx', 718, 868, 0, 1024, 5, 'mid', VS))
add('fx_burst', anim('vfx', 868, 1075, 0, 1024, 5, 'mid', VS))
add('fx_dust', anim('vfx', 1080, 1215, 0, 1024, 5, 'bottom', VS))
add('fx_ring', anim('vfx', 1230, 1360, 0, 1024, 5, 'mid', VS))

# ---------------- 월드
add('decal', anim('world', 60, 225, 0, 1536, 8, 'blob', 0.45, take=[4, 5, 6, 7]))
add('prop', anim('world', 290, 560, 0, 1536, 8, 'propfeet', 0.5))
add('heart', anim('world', 585, 770, 0, 1536, 8, 'blob', 0.32, take=[0, 1, 2, 3]))
add('proj', anim('world', 585, 770, 0, 1536, 8, 'blob', 0.34, take=[4, 5, 6, 7]))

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


def glyph_rows(path, n_per_row, target_h, outline_r=4):
    """줄마다 글자를 왼쪽부터 n개 찾아, 기준선(줄 바닥)에 맞춘 프레임 목록을 돌려준다"""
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
            crop = Image.fromarray(sub[t:b])
            w, h = crop.size
            crop = crop.resize((max(1, round(w * sc)), max(1, round(h * sc))), Image.LANCZOS)
            fr.append((crop, 0, (base - t) * sc))
        rows.append(fr)
    return rows

DS = os.path.join(SRC, 'digits_small.png')
if os.path.exists(DS):
    rows = glyph_rows(DS, 12, 48)
    for nm, fr in zip(['dg_norm', 'dg_crit', 'dg_heal', 'dg_hurt', 'dg_ui'], rows):
        add(nm, fr)
DC = os.path.join(SRC, 'digits_combo.png')
if os.path.exists(DC):
    rows = glyph_rows(DC, 10, 96)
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
    def frames(subs):
        base = max(bbox(s)[0].max() + 1 for s in subs)
        out = []
        for sub in subs:
            yy, xx = bbox(sub)
            bt = yy.max() + 1
            feet = yy > bt - (bt - yy.min()) * 0.22
            ax = xx[feet].mean()
            a = sub[..., 3] > 30
            ty, tx = np.where(a)
            t, l, b_, r_ = ty.min(), tx.min(), ty.max() + 1, tx.max() + 1
            crop = Image.fromarray(sub[t:b_, l:r_])
            w, h = crop.size
            crop = crop.resize((max(1, round(w * sc)), max(1, round(h * sc))), Image.LANCZOS)
            out.append((crop, (ax - l) * sc, (base - t) * sc))
        return out
    for nm, row in zip(layout, slots):
        if nm == 'dash+hurt':
            add(f'{prefix}_dash', frames(row[:4])); add(f'{prefix}_hurt', frames(row[4:]))
        else:
            add(f'{prefix}_{nm}', frames(row))
    print(' ', fname, '->', prefix, len(layout), 'rows', f'scale {sc:.3f}')
    return True


MANIFEST = json.load(open(os.path.join(HERE, 'sprites.json'), encoding='utf-8'))
for c in MANIFEST['characters']:
    char_sheet(c['prefix'], c['file'], c['layout'])

# ---------------- 아이콘 시트 (스탯 카드 + 기술, 가운데 기준점)
def icon_sheet(fname, ids, n_rows, n_cols, size=96):
    path = os.path.join(SRC, fname)
    if not os.path.exists(path):
        return
    G = strip_bg(np.array(Image.open(path).convert('RGBA')))
    rows = sheet_rows(G, n_rows)
    got = [b for r in rows for b in r]
    if len(rows) != n_rows or any(len(r) != n_cols for r in rows):
        print('  !', fname, 'icon grid', [len(r) for r in rows], '- skipped'); return
    for nm, (x0, y0, x1, y1) in zip(ids, got):
        sub = G[y0:y1, x0:x1]
        ys, xs = np.where(sub[..., 3] > 60)
        crop = Image.fromarray(sub[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
        w, h = crop.size
        k = size / max(w, h)
        crop = crop.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)
        add('ic_' + nm, [(crop, crop.size[0] / 2, crop.size[1] / 2)])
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
        crop = Image.fromarray(sub[ys.min():ys.max() + 1, xs.min():xs.max() + 1])
        w, h = crop.size
        k = size / w if anc == 'bottom' else size / max(w, h)
        crop = crop.resize((max(1, round(w * k)), max(1, round(h * k))), Image.LANCZOS)
        cw, ch = crop.size
        add(nm, [(crop, cw / 2, ch if anc == 'bottom' else ch / 2)])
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
        fr = []
        for i in range(6):
            sub = G[y0:y1, cc[i]:cc[i + 1]]
            yy, xx = np.where(sub[..., 3] > 30)
            if not len(yy):
                continue
            t, l, b_, r_ = yy.min(), xx.min(), yy.max() + 1, xx.max() + 1
            crop = Image.fromarray(sub[t:b_, l:r_])
            k = 0.5
            crop = crop.resize((max(1, round(crop.width * k)), max(1, round(crop.height * k))), Image.LANCZOS)
            cx = ((cc[i + 1] - cc[i]) / 2 - l) * k
            fr.append((crop, cx, (b_ - t) * k if anc == 'bottom' else ((y1 - y0) / 2 - t) * k))
        add(nm, fr)
    print(' ', fname, '-> fx', [n for n, _ in names])
for c in MANIFEST['fx']:
    fx_sheet(c['file'], [tuple(r) for r in c['rows']])

for c in MANIFEST['words']:
    p = os.path.join(SRC, c['file'])
    if os.path.exists(p):
        for nm, fr in zip(c['names'], glyph_rows(p, 1, 44, outline_r=9)):
            add(nm, fr)

# ---------------- 패킹 (높이순 선반 배치). 한 장이 PAGE_H 를 넘으면 다음 장(atlas1.png …)으로 넘긴다
items = [(nm, i, img, ax, ay) for nm, fl in A.items() for i, (img, ax, ay) in enumerate(fl)]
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
for k, (nm, i, img, ax, ay) in enumerate(items):
    pg, px, py = pos[k]
    pages[pg].paste(img, (px, py))
    fr = [px, py, img.size[0], img.size[1], round(ax, 1), round(ay, 1)]
    if pg:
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
      'const ATLAS_SRC = ' + json.dumps(srcs) + ';\n'
      'const ATLAS = ' + json.dumps(meta, separators=(',', ':')) + ';\n')
open(os.path.join(HERE, 'assets', 'atlas.js'), 'w', encoding='utf-8', newline='\n').write(js)
print('ok', len(pages), 'page(s)', [p.size for p in pages], f'{total // 1024} KB', {k: len(v) for k, v in meta.items()})
stamp_index()

if '--preview' in sys.argv:
    # 각 애니메이션을 한 줄로: 모든 프레임을 같은 기준점에 맞춰 그려서 흔들림 확인
    allrows = list(A.items())
    CW, CH = 230, 230
    p = sys.argv[sys.argv.index('--preview') + 1]
    for c in range(0, len(allrows), 12):
        rows = allrows[c:c + 12]
        prev = Image.new('RGBA', (CW * 8, CH * len(rows)), (70, 66, 80, 255))
        dr = ImageDraw.Draw(prev)
        for r, (nm, fl) in enumerate(rows):
            for i, (img, ax, ay) in enumerate(fl[:8]):
                ox, oy = i * CW + CW // 2, r * CH + int(CH * 0.8)
                prev.alpha_composite(img, (int(ox - ax), int(oy - ay)))
                dr.line([ox - 6, oy, ox + 6, oy], fill=(255, 255, 0)); dr.line([ox, oy - 6, ox, oy + 6], fill=(255, 255, 0))
            dr.text((4, r * CH + 4), nm, fill=(255, 255, 255))
        fn = f'{p}_{c // 12}.png'
        prev.convert('RGB').save(fn)
        print('preview', fn)
