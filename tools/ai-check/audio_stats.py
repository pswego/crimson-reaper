"""소리 측정기 (A 규칙의 measure 항목).

    python3 -I tools/ai-check/audio_stats.py        # 결과: tools/ai-check/out/audio.md, audio.json
    python3 -I tools/ai-check/audio_stats.py --game 풀어둔/game --out 결과폴더   # 예전 커밋과 비교할 때

- game/assets/sfx.js 의 SFX_DATA(이름 -> base64 mp3 배열)를 풀어 클립마다 길이, 피크, RMS, 순간 최대 음량(LUFS, 400ms),
  스펙트럼 무게중심(Hz), 앞부분 무음 길이를 잰다. 이름마다 변형(variant) 수도 센다.
- game/assets/music/ 아래 음악 파일이 있으면 통합 음량(LUFS), 피크, 길이를 잰다.
- game/src/*.js 에서 createOscillator, sTone(, sNoise( 호출 수와 play() 의 피치 흔들림 인자를 센다.
ffmpeg/ffprobe 가 필요하다. 같은 입력이면 같은 숫자가 나온다.
"""
import base64
import glob
import json
import os
import re
import subprocess
import sys
import tempfile

import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
GAME = os.path.join(ROOT, 'game')
OUT = os.path.join(ROOT, 'tools', 'ai-check', 'out')
# --game 다른/game/폴더 --out 다른/결과/폴더 : 예전 커밋을 풀어 놓은 폴더를 잴 때
if '--game' in sys.argv:
    GAME = os.path.abspath(sys.argv[sys.argv.index('--game') + 1])
if '--out' in sys.argv:
    OUT = os.path.abspath(sys.argv[sys.argv.index('--out') + 1])
LABEL = sys.argv[sys.argv.index('--label') + 1] if '--label' in sys.argv else os.path.relpath(GAME, ROOT)
SR = 44100


def decode(path):
    """ffmpeg 로 모노 float32 PCM 을 얻는다."""
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True)
    return np.frombuffer(r.stdout, dtype=np.float32)


def loudness(path):
    """ebur128: 통합 음량 I 와 순간(400ms) 최대 M. 400ms 보다 짧은 클립도 재도록 뒤에 무음 0.5초를 붙인다."""
    r = subprocess.run(['ffmpeg', '-nostats', '-v', 'verbose', '-i', path, '-af', 'apad=pad_dur=0.5,ebur128=framelog=verbose', '-f', 'null', '-'],
                       capture_output=True, text=True)
    txt = r.stderr
    ms = [float(x) for x in re.findall(r'\bM:\s*(-?[\d.]+)', txt)]
    i = re.findall(r'I:\s*(-?[\d.]+) LUFS', txt)
    return (float(i[-1]) if i else None), (max(ms) if ms else None)


def db(x):
    return round(20 * np.log10(max(float(x), 1e-9)), 1)


def centroid(x):
    if len(x) < 2048:
        x = np.pad(x, (0, 2048 - len(x)))
    win = np.hanning(2048)
    num = den = 0.0
    freqs = np.fft.rfftfreq(2048, 1 / SR)
    for s in range(0, len(x) - 2048 + 1, 512):
        m = np.abs(np.fft.rfft(x[s:s + 2048] * win))
        e = m.sum()
        num += (m * freqs).sum()
        den += e
    return round(num / den) if den > 0 else 0


def clip_stats(path):
    x = decode(path)
    if not len(x):
        return None
    peak = np.abs(x).max()
    rms = np.sqrt(np.mean(x ** 2))
    thr = peak * 0.05
    lead = int(np.argmax(np.abs(x) > thr)) / SR if peak > 0 else 0
    above = np.nonzero(np.abs(x) > peak * 0.01)[0]
    tail = (len(x) - above[-1]) / SR if len(above) else 0
    I, Mmax = loudness(path)
    return dict(dur=round(len(x) / SR, 3), peak_db=db(peak), rms_db=db(rms), crest_db=round(db(peak) - db(rms), 1),
                lufs_i=I, lufs_m_max=Mmax, centroid_hz=centroid(x), lead_ms=round(lead * 1000), tail_ms=round(tail * 1000))


def sfx_clips():
    p = os.path.join(GAME, 'assets', 'sfx.js')
    if not os.path.exists(p):
        return {}
    s = open(p, encoding='utf-8').read()
    m = re.search(r'SFX_DATA\s*=\s*(\{.*\})\s*;?\s*$', s, re.S)
    data = json.loads(m.group(1))
    return data


def code_counts():
    rows = {}
    total = {'createOscillator': 0, 'sTone(': 0, 'sNoise(': 0}
    jits = []
    for f in sorted(glob.glob(os.path.join(GAME, 'src', '*.js'))):
        src = open(f, encoding='utf-8').read()
        name = os.path.basename(f)
        c = {'createOscillator': len(re.findall(r'createOscillator\s*\(', src)),
             'sTone(': len(re.findall(r'\bsTone\s*\(', src)) - len(re.findall(r'function\s+sTone\s*\(', src)),
             'sNoise(': len(re.findall(r'\bsNoise\s*\(', src)) - len(re.findall(r'function\s+sNoise\s*\(', src))}
        if any(c.values()):
            rows[name] = c
            for k in total:
                total[k] += c[k]
        for mm in re.finditer(r'\bplay\(\s*\'(\w+)\'\s*,\s*([\d.]+)\s*(?:,\s*([^,)]+))?(?:,\s*([\d.]+))?\)', src):
            jits.append((mm.group(1), mm.group(4)))
    return rows, total, jits


def main():
    clips = sfx_clips()
    res = {}
    with tempfile.TemporaryDirectory() as td:
        for name in sorted(clips):
            res[name] = []
            for i, b64 in enumerate(clips[name]):
                fp = os.path.join(td, f'{name}_{i}.mp3')
                with open(fp, 'wb') as fh:
                    fh.write(base64.b64decode(b64))
                st = clip_stats(fp)
                if st:
                    res[name].append(st)
    music = {}
    for f in sorted(glob.glob(os.path.join(GAME, 'assets', 'music', '*'))):
        if re.search(r'\.(ogg|mp3|m4a|opus|wav|flac)$', f, re.I):
            st = clip_stats(f)
            if st:
                music[os.path.relpath(f, ROOT)] = st
    rows, total, jits = code_counts()

    # 요약 숫자
    allc = [c for v in res.values() for c in v]
    mm = [c['lufs_m_max'] for c in allc if c['lufs_m_max'] is not None]
    peaks = [c['peak_db'] for c in allc]
    one_var = sorted(n for n, v in res.items() if len(v) == 1)
    md = ['# 소리 측정 (A 규칙)', '', '도구: `python3 -I tools/ai-check/audio_stats.py`. 기준값은 docs/ai-check/rules/A-audio.md', '', f'측정 대상: {LABEL}', '',
          '## 요약', '', '| 항목 | 값 |', '|---|---|',
          f'| 효과음 이름 수 | {len(res)} |', f'| 클립 수(변형 포함) | {len(allc)} |',
          f'| 변형이 1개뿐인 이름 | {len(one_var)} ({", ".join(one_var)}) |',
          f'| 순간 최대 음량(LUFS) 범위 | {min(mm) if mm else "-"} ~ {max(mm) if mm else "-"} (폭 {round(max(mm) - min(mm), 1) if mm else "-"} LU) |',
          f'| 순간 최대 음량 표준편차 | {round(float(np.std(mm)), 1) if mm else "-"} LU |',
          f'| 피크 0 dBFS 근처(-1 이상) 클립 | {sum(1 for p in peaks if p >= -1.0)} |',
          f'| createOscillator 호출 | {total["createOscillator"]} |', f'| sTone( 호출(합성 톤) | {total["sTone("]} |', f'| sNoise( 호출(합성 잡음) | {total["sNoise("]} |',
          f'| 배경음악 파일 | {len(music)} |', '']
    md += ['## 효과음 클립', '', '| 이름 | # | 길이(s) | 피크(dBFS) | RMS(dBFS) | 크레스트(dB) | 순간 최대(LUFS) | 무게중심(Hz) | 앞 무음(ms) | 끝 꼬리(ms) |',
           '|---|---|---|---|---|---|---|---|---|---|']
    for n in sorted(res):
        for i, c in enumerate(res[n]):
            md.append(f"| {n} | {i + 1}/{len(res[n])} | {c['dur']} | {c['peak_db']} | {c['rms_db']} | {c['crest_db']} | {c['lufs_m_max']} | {c['centroid_hz']} | {c['lead_ms']} | {c['tail_ms']} |")
    md += ['', '## 배경음악', '']
    if music:
        md += ['| 파일 | 길이(s) | 통합 음량(LUFS) | 피크(dBFS) | 무게중심(Hz) |', '|---|---|---|---|---|']
        for f, c in music.items():
            md.append(f"| {f} | {c['dur']} | {c['lufs_i']} | {c['peak_db']} | {c['centroid_hz']} |")
    else:
        md.append('없음 (game/assets/music/ 에 파일 없음)')
    md += ['', '## 코드의 합성음 호출', '', '| 파일 | createOscillator | sTone( | sNoise( |', '|---|---|---|---|']
    for f, c in rows.items():
        md.append(f"| {f} | {c['createOscillator']} | {c['sTone(']} | {c['sNoise(']} |")
    md += ['', '## play() 호출의 피치 흔들림(jit) 인자', '', '기본값 0.08(±8%). 0 이나 0.02 처럼 아주 작으면 같은 소리가 같은 높이로 반복된다.', '',
           '| 샘플 | jit |', '|---|---|']
    for n, j in jits:
        md.append(f'| {n} | {j if j is not None else "기본(0.08)"} |')
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, 'audio.md'), 'w', encoding='utf-8') as fh:
        fh.write('\n'.join(md) + '\n')
    with open(os.path.join(OUT, 'audio.json'), 'w', encoding='utf-8') as fh:
        json.dump({'clips': res, 'music': music, 'code': rows, 'total': total}, fh, ensure_ascii=False, indent=1)
    print('\n'.join(md[6:19]))


if __name__ == '__main__':
    main()
