"""픽셀아트 측정기 (P 규칙의 measure 항목).

    python3 -I tools/ai-check/pixel_stats.py            # 결과: tools/ai-check/out/pixel.md
    python3 -I tools/ai-check/pixel_stats.py 파일.png ...  # 특정 그림만

그림마다 다음을 잰다(불투명 부분만):
- 격자 맞음: 색이 바뀌는 자리가 한 픽셀 격자(간격 p, 위상 q)에 얼마나 맞는지. 정수배로 키운 진짜 픽셀아트는 0.9 이상,
  생성 이미지(격자가 흔들리는 'mixel')는 0.5 아래로 나온다. 1/p 를 우연 수준으로 보고 0~1 로 다시 맞춘 값.
- 색 수: 정확한 RGB 가짓수와, 채널당 4비트로 묶은 가짓수. 손으로 찍은 스프라이트는 보통 한 캐릭터 16~48색.
- 반투명 비율: 알파 16~239 픽셀 / 알파 16 이상 픽셀. 손 픽셀아트는 거의 0, 배경을 지운 생성 이미지는 가장자리가 반투명으로 남는다.
  알파 최댓값도 적는다(ChatGPT 시트는 255 가 한 픽셀도 없이 249~252 로 찍힌 경우가 있었다).
- 그라데이션 비율: 이웃 픽셀과 색 차이가 아주 작게(1~6) 나는 쌍의 비율. 손 픽셀아트는 색이 계단으로 바뀌어 낮다.
같은 입력이면 같은 숫자가 나온다.
"""
import sys
import os
import glob

import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'tools', 'ai-check', 'out')


def grid_fit(rgb, mask):
    """가로·세로 색 바뀜 위치가 간격 p 격자에 맞는 정도. (best_p, phase, fit, raw)"""
    a = rgb.astype(np.int16)
    best = (0, 0, 0.0, 0.0)
    pos = []
    for axis in (1, 0):
        d = np.abs(np.diff(a, axis=axis)).max(axis=2) > 28
        m = mask[:, 1:] & mask[:, :-1] if axis == 1 else mask[1:, :] & mask[:-1, :]
        d &= m
        ys, xs = np.nonzero(d)
        pos.append((xs + 1) if axis == 1 else (ys + 1))
    if not sum(len(p) for p in pos):
        return best
    fits = []
    for p in range(2, 17):
        tot, hit = 0, 0
        phases = []
        for arr in pos:
            if not len(arr):
                phases.append(0)
                continue
            h = np.bincount(arr % p, minlength=p)
            ph = int(h.argmax())
            phases.append(ph)
            tot += len(arr)
            hit += int(h[ph])
        raw = hit / tot
        chance = 1 / p
        fit = (raw - chance) / (1 - chance)
        fits.append((p, phases, round(fit, 3), round(raw, 3)))
    # p 의 약수도 같은 맞음이 나오므로(4 격자는 2 격자에도 맞는다), 최고 맞음에 가까운 것 중 가장 큰 p 를 고른다
    top = max(f[2] for f in fits)
    best = [f for f in fits if f[2] >= top - 0.03][-1]
    return best


def stats(path):
    im = Image.open(path).convert('RGBA')
    a = np.asarray(im)
    alpha = a[:, :, 3]
    rgb = a[:, :, :3]
    has_alpha = alpha.min() < 255
    if has_alpha:
        mask = alpha > 200
    else:
        # 알파가 없는 시트: 테두리 색(배경)과 다른 곳을 그림으로 본다
        bg = np.median(np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]]), axis=0)
        mask = np.abs(rgb.astype(np.int16) - bg).max(axis=2) > 24
    n = int(mask.sum())
    if n == 0:
        return None
    px = rgb[mask]
    exact = len(np.unique(px.view([('', px.dtype)] * 3)))
    q = (px >> 4).astype(np.int32)
    q4 = len(np.unique(q[:, 0] * 256 + q[:, 1] * 16 + q[:, 2]))
    # 가장자리 반투명: 알파 16~239 인 픽셀 / 알파 16 이상인 픽셀. 생성 이미지는 알파가 255 에 못 미치게 찍히는 일도 있어 따로 최댓값을 본다
    semi = float(((alpha >= 16) & (alpha < 240)).sum() / max(1, (alpha >= 16).sum())) if has_alpha else None
    amax = int(alpha.max())
    d = np.abs(np.diff(rgb.astype(np.int16), axis=1)).max(axis=2)
    mm = mask[:, 1:] & mask[:, :-1]
    dd = d[mm]
    soft = float(((dd >= 1) & (dd <= 6)).sum() / max(1, len(dd)))
    p, ph, fit, raw = grid_fit(rgb, mask)
    return dict(size=f'{im.width}x{im.height}', alpha=f'있음(최대 {amax})' if has_alpha else '없음', opaque=n, exact=exact, q4=q4,
                semi=None if semi is None else round(semi, 3), soft=round(soft, 3), p=p, fit=fit)


def main():
    files = sys.argv[1:]
    if not files:
        files = sorted(glob.glob(os.path.join(ROOT, '*.png'))) + sorted(glob.glob(os.path.join(ROOT, 'game', 'assets', 'atlas*.png')))
    rows = []
    for f in files:
        s = stats(f)
        if s:
            rows.append((os.path.relpath(f, ROOT), s))
            print(os.path.relpath(f, ROOT), s)
    md = ['# 픽셀아트 측정 (P 규칙)', '', '도구: `python3 -I tools/ai-check/pixel_stats.py`. 기준값은 docs/ai-check/rules/P-pixel-art.md', '',
          '| 그림 | 크기 | 알파 | 격자 간격 p | 격자 맞음(0~1) | 색 수(정확) | 색 수(4비트) | 반투명 비율 | 그라데이션 비율 |',
          '|---|---|---|---|---|---|---|---|---|']
    for f, s in rows:
        md.append(f"| {f} | {s['size']} | {s['alpha']} | {s['p']} | {s['fit']} | {s['exact']:,} | {s['q4']:,} | {'-' if s['semi'] is None else s['semi']} | {s['soft']} |")
    md += ['', '대조군(같은 도구로 잰 값): 40×40 24색 그림을 최근접 5배 → 격자 5, 맞음 1.0, 24색, 반투명 0. 같은 그림을 LANCZOS 4.7배 → 맞음 0.005, 26,486색, 반투명 0.15.', '',
           '읽는 법: 격자 맞음 0.9 이상 + 4비트 색 수 수백 이하 + 반투명 0.01 이하면 손 픽셀아트에 가깝다. '
           '격자 맞음 0.5 아래, 정확한 색 수 수만, 그라데이션 비율 0.3 이상이면 생성 이미지 특징(P-01, P-03, P-05).', '']
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, 'pixel.md'), 'w', encoding='utf-8') as fh:
        fh.write('\n'.join(md))


if __name__ == '__main__':
    main()
