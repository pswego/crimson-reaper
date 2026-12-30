"""박쥐: 시트의 박쥐는 날개와 몸이 한 덩어리로 뭉쳐 있어 텍셀로 새로 찍는다. 몸은 글자 그림 하나, 날개는 어깨·손목·손가락 끝의 자리로 그린다.
frames() -> {동작: [(그림, 기준점 x, 기준점 y)]} (텍셀 단위). 얼굴은 오른쪽을 본다"""
import numpy as np
from PIL import Image, ImageDraw

W, H = 50, 46
OX, OY = 18, 11                                             # 몸 그림의 왼쪽 위
COL = {'k': '060608', 'D': '333941', 'm': '4a5462', 'M': '6d758d', 'r': '8e5252', 'w': 'e4d2aa', 'y': 'ffd541', 'o': 'fa6a0a', 'R': '73172d', 'b': '796755', 'B': 'a08662'}
BODY = ['..k......k....', '.kMk....kMk...', '.kMrk..kMrk...', '.kmrDkkmmrk...', '.kmmMMMMmmmk..', 'kmmMMMMMMmmmk.', 'kmmmkkmmmkkmk.', 'kmmkyykmkyykk.', 'kDmmyomkmyomk.', 'kDmmmmmmmmmmk.',
        '.kDmkwkkwkmk..', '..kDmbBBbmk...', '..kDbbBbbDk...', '...kDbbbDk....', '....kkDkk.....', '...kDk.kDk....', '....k...k.....']
# 자폭 박쥐: 독 빛 몸에 화약통을 매달았다. 바뀌는 색만 적는다
POWDER = {'333941': '122020', '4a5462': '333941', '6d758d': '477d85', '8e5252': '20d6c7', '73172d': '477d85', '422433': '333941', '3b1725': '122020', '5b3138': '333941', '796755': '333941', 'a08662': '477d85'}
KEG = ['.k....k.', 'kkkkkkkk', 'kHhhhhck', 'kCCCCCCk', 'kHhhhhck', 'kHhhhhck', 'kCCCCCCk', '.kkkkkk.']
KEG_COL = {'k': '060608', 'H': 'bb7547', 'h': '8e5252', 'c': '5b3138', 'C': '3d3d3d'}
OPEN = {6: 'kmkkmmmmkkmmk.', 7: 'kmmkykmkykmmk.', 9: 'kDmkkkkkkkkmk.', 10: '.kDkwRRRRwkk..', 11: '..kDkwRRwkk...', 12: '..kDbkkkkDk...'}      # 덮칠 때: 눈을 찌푸리고 입을 벌린다
SHUT = {7: 'kmmmmmmmmmmmk.', 8: 'kDmkkkmmkkkmk.', 6: 'kmmmmmmmmmmmk.'}                                                                       # 맞았을 때: 감은 눈
# 왼 날개의 손목과 손가락 끝 셋. 위로 든 것부터 내려친 것까지. 오른 날개는 뒤집어 조금 짧게
WING = [((11, 7), (4, 2), (2, 13), (8, 21)), ((9, 11), (1, 7), (2, 18), (9, 24)), ((9, 16), (0, 16), (4, 25), (12, 28)), ((11, 20), (3, 26), (8, 32), (15, 31))]


def _c(h):
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


def _wing(d, sh, base, pts, far):
    w, *tips = pts
    skin, low, bone = (_c('5b3138'), _c('3b1725'), _c('333941')) if far else (_c('73172d'), _c('422433'), _c('4a5462'))
    edge = []
    for a, b in zip(tips, tips[1:] + [base]):               # 손가락 사이가 손목 쪽으로 파인다
        m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        edge += [a, (m[0] + (w[0] - m[0]) * 0.34, m[1] + (w[1] - m[1]) * 0.34)]
    poly = [sh, w] + edge + [base]
    d.polygon(poly, fill=skin)
    d.polygon([w, edge[4], edge[5], base, sh], fill=low)    # 몸에 붙은 칸은 그늘
    for t in tips[1:]:
        d.line([w, t], fill=low if t is tips[1] else _c('3b1725'))
    d.line([sh, w], fill=bone, width=2); d.line([w, tips[0]], fill=bone)
    d.point([(w[0], w[1] - 1)], fill=_c('c7b08b'))


def _paint(pose, swap=None, dy=0, body=True, cut=0):
    im = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(im)
    L = [(x, y + dy) for x, y in pose]
    R = [(round(49 - x * 0.86), round(y * 0.92 + 1) + dy) for x, y in pose]
    _wing(d, (OX + 10, OY + 7 + dy), (OX + 9, OY + 12 + dy), R, True)
    _wing(d, (OX + 2, OY + 7 + dy), (OX + 3, OY + 12 + dy), L, False)
    a = np.array(im); a[a[..., 3] > 0, 3] = 255
    on = a[..., 3] > 0; q = np.pad(on, 1); near = q[:-2, 1:-1] | q[2:, 1:-1] | q[1:-1, :-2] | q[1:-1, 2:]
    a[near & ~on] = _c('060608')
    for y, row in enumerate(BODY[:len(BODY) - cut]):
        for x, ch in enumerate((swap or {}).get(y, row)):
            if ch in COL and 0 <= OY + y + dy < H:
                a[OY + y + dy, OX + x] = _c(COL[ch])
    return Image.fromarray(a)


def _fit(im, ax, ay):
    x0, y0, x1, y1 = im.getbbox(); return im.crop((x0, y0, x1, y1)), ax - x0, ay - y0


def _powder(im, dy, spark):
    a = np.array(im); on = a[..., 3] > 0
    for f, t in POWDER.items():
        a[on & (a[..., :3] == _c(f)[:3]).all(-1)] = _c(t)
    if spark is not None:                                   # 화약통과 타는 심지
        y0, x0 = OY + 14 + dy, OX + 3
        for y, row in enumerate(KEG):
            for x, ch in enumerate(row):
                if ch != '.' and 0 <= y0 + y < H:
                    a[y0 + y, x0 + x] = _c(KEG_COL[ch])
        for y, x, c in [(1, 8, '796755'), (0, 9, '796755')] + [(-1, 10, 'ffd541'), (0, 10, 'fa6a0a')] + ([(-2, 11, 'f9a31b')] if spark else [(-1, 11, 'f9a31b')]):
            if 0 <= y0 + y < H:
                a[y0 + y, x0 + x] = _c(c)
    return Image.fromarray(a)


def frames(powder=False):
    pre, n = 'batX' if powder else 'bat', [0]

    def fly(k, s=None, dy=0):
        im = _paint(WING[k], s, dy); n[0] += 1
        return _fit(_powder(im, dy, n[0] % 2) if powder else im, OX + 6.5, OY + 9)

    def low(im):
        im = _powder(im, 0, None) if powder else im
        return _fit(im, OX + 6.5, im.getbbox()[3])
    heap = [((10, 21), (3, 27), (8, 29), (13, 28)), ((10, 18), (2, 23), (6, 25), (12, 25)), ((10, 17), (1, 21), (6, 22), (12, 22))]
    return {pre + '_walk': [fly(0, None, 2), fly(1, None, 1), fly(2), fly(3, None, -2), fly(2, None, -1), fly(1)],
            pre + '_atk': [fly(0, None, 1), fly(0, OPEN, 2), fly(1, OPEN, 1), fly(3, OPEN, -2), fly(2, OPEN), fly(1)],
            pre + '_hurt': [fly(0, SHUT, 1), fly(1, SHUT)],
            pre + '_death': [low(_paint(WING[1], SHUT)), low(_paint(WING[2], SHUT, 1)), low(_paint(heap[0], SHUT, 5)), low(_paint(heap[1], SHUT, 9, cut=2)), low(_paint(heap[2], SHUT, 11, cut=4)), low(_paint(heap[2], SHUT, 12, cut=5))]}


if __name__ == '__main__':
    import sys
    F = [f for q in (False, True) for v in frames(q).values() for f in v]
    o = Image.new('RGB', (7 * 300, 6 * 230), '#5a5248')
    for i, (im, ax, ay) in enumerate(F):
        o.paste(b := im.resize((im.width * 6, im.height * 6), 0), (i % 7 * 300 + 4, i // 7 * 230 + 4), b)
    o.save(sys.argv[1])
