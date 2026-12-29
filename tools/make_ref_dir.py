"""옆모습 시트에서 방향 시트를 부탁할 참고 그림(선 자세 한 칸 + 달리기 두 칸)을 만든다.
실행: py -I tools/make_ref_dir.py <옆모습.png> <이름 또는 저장할 .png>     이름만 주면 docs/art-ref/ref_dir_<이름>.png
게임에 들어갈 모습 그대로(크기, 48색, 외곽선) 세 배로 키워 녹색 바탕에 놓는다. 자르는 법은 game/build.py 의 함수를 그대로 쓰고,
줄 구성은 game/sprites.json 에서 파일 이름으로 찾는다. 거기 없는 파일이면 7줄 6칸으로 본다. 받은 그림은 docs/art-ref/dir-prompt.md 와 함께 보낸다.
"""
import ast, json, os, re, sys
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME = os.path.join(ROOT, 'game')
GREEN, ZOOM, GAP, FLOOR, TALL = (0, 255, 0, 255), 3, 20, 400, 420     # 지금 있는 ref_dir_*.png 와 같은 배치
SEVEN = ['idle', 'run', 'atk1', 'atk2', 'atk3', 'dash+hurt', 'death']


def build_tools():
    """build.py 를 끝까지 돌리지 않는다: 그림을 자르기 시작하는 줄(OLD_H) 앞까지와, 그 뒤의 함수만 가져온다"""
    path = os.path.join(GAME, 'build.py')
    env, tree = {'__file__': path, 'OLD_H': 0, 'A': {}}, ast.parse(open(path, encoding='utf-8').read())
    first = next(n.lineno for n in tree.body if isinstance(n, ast.Assign) and getattr(n.targets[0], 'id', '') == 'OLD_H')
    tree.body = [n for n in tree.body if n.lineno < first or isinstance(n, ast.FunctionDef)]
    exec(compile(tree, path, 'exec'), env)
    return env


def standing(name):
    """지금 아틀라스에 있는 대기 자세 첫 칸. 새 시트의 몸집을 여기에 맞춘다"""
    s = open(os.path.join(GAME, 'assets', 'atlas.js'), encoding='utf-8').read()
    src = re.findall(r'assets/([\w.]+\.png)', s[:s.index('const ATLAS =')])
    x, y, w, h, *rest = json.loads(re.search(r'"?\b%s"?:\s*(\[\[.*?\]\])' % name, s[s.index('const ATLAS ='):]).group(1))[0]
    page, k = rest[2] if len(rest) > 2 else 0, rest[3] if len(rest) > 3 else 1
    return Image.open(os.path.join(GAME, 'assets', src[page])).crop((x, y, x + round(w / k), y + round(h / k)))


def main(sheet, out):
    if not out.endswith('.png'):
        out = os.path.join(ROOT, 'docs', 'art-ref', f'ref_dir_{out}.png')
    doc = json.load(open(os.path.join(GAME, 'sprites.json'), encoding='utf-8'))
    spec = next((c for c in doc['heroes'] + doc['characters'] if c['file'] == os.path.basename(sheet)), {})
    b, pre = build_tools(), spec.get('prefix', '')
    if not b['char_sheet']('x', os.path.abspath(sheet), spec.get('layout', SEVEN), spec.get('cols', 6), spec.get('fix', ()),
                           like=[standing(pre + '_idle' if pre else 'idle')]):
        sys.exit('파일이 없다: ' + sheet)
    three = [b['A']['x_idle'][0], b['A']['x_run'][0], b['A']['x_run'][3]]
    im = Image.new('RGBA', (sum(f[0].width for f in three) * ZOOM + GAP * 4, TALL), GREEN)
    x = GAP
    for f in three:
        big = f[0].resize((f[0].width * ZOOM, f[0].height * ZOOM), Image.NEAREST)
        im.paste(big, (x, FLOOR - big.height), big)
        x += big.width + GAP
    im.convert('RGB').save(out, optimize=True)
    print(out, im.size)


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(*sys.argv[1:])
