"""효과음 빌드: 오픈소스 효과음(CC0)을 잘라 mp3 로 줄여 assets/sfx.js 에 base64 로 담는다.
사용: python3 -I build_sfx.py <Kenney RPG Audio 폴더(OGG 들어있는 곳)> <RPG Sound Pack 폴더>
출처: Kenney RPG Audio (CC0), RPG Sound Pack by artisticdude (CC0) - assets/SFX_CREDITS.txt 참고.
"""
import sys, os, subprocess, base64, json, tempfile

K = sys.argv[1]; P = sys.argv[2]
def k(n): return os.path.join(K, 'OGG', n + '.ogg')
def p(d, n): return os.path.join(P, d, n + '.wav')

# 이름 -> [(파일, 최대길이초, 음량dB)]
MAP = {
  'swing':   [(p('battle','swing'),.3,0), (p('battle','swing2'),.3,0), (p('battle','swing3'),.3,0)],
  'hit':     [(k('knifeSlice'),.35,0), (k('knifeSlice2'),.35,0), (k('metalClick'),.3,-3)],
  'hitH':    [(k('chop'),.3,2), (k('dropLeather'),.4,2), (k('metalPot1'),.6,-2)],
  'kill':    [(p('NPC/gutteral beast','mnstr1'),.45,-2), (p('NPC/gutteral beast','mnstr4'),.45,-2), (p('NPC/shade','shade3'),.5,-2)],
  'hurt':    [(p('NPC/shade','shade2'),.5,0), (p('NPC/shade','shade7'),.5,0), (p('NPC/ogre','ogre2'),.45,-2)],
  'dash':    [(k('clothBelt'),.5,0), (k('cloth2'),.4,0), (k('cloth4'),.4,0)],
  'charge':  [(p('battle','magic1'),.9,-2)],
  'special': [(p('battle','spell'),1.6,0), (p('NPC/giant','giant2'),.9,-2)],
  'slam':    [(k('doorClose_1'),.7,2), (k('metalPot2'),.8,0), (k('dropLeather'),.4,3)],
  'bossSwing':[(p('battle','swing3'),.3,2), (k('drawKnife1'),.4,0)],
  'shoot':   [(p('battle','magic1'),.3,-6)],
  'coin':    [(k('handleCoins'),.4,-2), (k('handleCoins2'),.4,-2), (p('inventory','coin'),.4,-2), (p('inventory','coin2'),.4,-2)],
  'wave':    [(p('NPC/giant','giant1'),.7,0)],
  'boss':    [(p('NPC/giant','giant3'),1.2,0), (p('NPC/ogre','ogre3'),1.0,0)],
  'clear':   [(p('inventory','metal-ringing'),.6,-3), (p('inventory','chainmail1'),.6,0)],
  'lvl':     [(p('battle','spell'),1.1,-2)],
  'card':    [(k('bookFlip1'),.4,0), (k('bookFlip2'),.4,0), (k('bookFlip3'),.4,0)],
  'pick':    [(p('inventory','coin3'),.5,0), (k('metalLatch'),.4,0)],
  'ui':      [(p('interface','interface1'),.2,-2), (p('interface','interface3'),.2,-2)],
  'hover':   [(p('interface','interface2'),.12,-10)],
  'whoosh':  [(k('cloth2'),.4,-2)],
}
out = {}
tmp = tempfile.mkdtemp()
for name, items in MAP.items():
    out[name] = []
    for i, (f, dur, db) in enumerate(items):
        o = os.path.join(tmp, f'{name}{i}.mp3')
        af = f'silenceremove=start_periods=1:start_threshold=-45dB,atrim=0:{dur},afade=t=out:st={max(0,dur-0.06):.2f}:d=0.06,loudnorm=I=-18:TP=-2,volume={db}dB'
        subprocess.run(['ffmpeg','-v','error','-y','-i',f,'-ac','1','-ar','32000','-af',af,'-b:a','56k',o], check=True)
        out[name].append(base64.b64encode(open(o,'rb').read()).decode())
here = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(here,'assets','sfx.js'),'w') as fh:
    fh.write('// build_sfx.py 가 만든 파일. 직접 고치지 않는다.\nconst SFX_DATA = ' + json.dumps(out) + ';\n')
print('assets/sfx.js', os.path.getsize(os.path.join(here,'assets','sfx.js'))//1024, 'KB')
