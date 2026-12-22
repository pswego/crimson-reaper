"""소리 빌드: 오픈소스(CC0) 효과음·음악을 잘라 겹치고 음량을 맞춰 게임용 파일로 만든다.

  python3 -I build_sfx.py <원본 폴더> [--fetch] [--only sfx|music]

- <원본 폴더> 아래에 팩마다 PACKS 의 이름으로 하위 폴더가 있어야 한다. --fetch 를 주면 없는 팩을 받아 푼다(curl, unzip 필요).
- 결과: assets/sfx.js (효과음, base64 mp3 모노 44.1kHz), assets/music/*.mp3 + music.json (음악·환경음, 스테레오/모노 mp3)
- 출처와 라이선스: assets/SFX_CREDITS.txt (전부 CC0). 팩을 바꾸면 거기도 고친다.

효과음 처리 순서(한 변주 = 여러 층을 겹친 것):
  층마다: 디코드(피치 rate, 필터) -> 첫 타격 지점 앞까지 잘라냄(on/pre) -> 길이 dur -> 끝 페이드 -> 음량 g(dB) -> 지연 d(ms)
  변주: 층 합치기 -> 35Hz 고역통과(+ shelf: 150Hz 아래 깎기) -> 순간 최대 음량(EBU R128 Momentary max)을 분류 목표 LUFS 에 맞춤
        -> 트루피크가 -1.5 dBTP 를 넘으면 앞을 미리 보는 리미터로 최대 LIM dB 까지 누르고, 그래도 넘으면 전체를 낮춤 -> mp3 (LAME VBR q4)
음악: 반복 이음매를 짧게 겹쳐 주기 신호로 만들고 뒤에 GUARD 초를 덧붙인다(디코더가 앞을 몇 ms 밀어도 이음매가 맞게). 통합 LUFS 로 맞춘다.
재생 쪽 음량·변주·동시 재생 수·우선순위·패닝은 src/01_core.js 의 SOUND 표가 정한다. 여기서는 '파일 자체의 크기'만 분류별로 맞춘다.
"""
import sys, os, subprocess, base64, json, tempfile, re, math, shutil, hashlib
import numpy as np

SR = 44100
OGA = 'https://opengameart.org/sites/default/files/'
# ---------------------------------------------------------------- source packs (all CC0)
PACKS = {
  'kenney_rpg':     dict(name='RPG Audio', by='Kenney', page='https://kenney.nl/assets/rpg-audio', kenney='rpg-audio'),
  'kenney_impact':  dict(name='Impact Sounds', by='Kenney', page='https://kenney.nl/assets/impact-sounds', kenney='impact-sounds'),
  'kenney_ui':      dict(name='Interface Sounds', by='Kenney', page='https://kenney.nl/assets/interface-sounds', kenney='interface-sounds'),
  'kenney_uiaudio': dict(name='UI Audio', by='Kenney', page='https://kenney.nl/assets/ui-audio', kenney='ui-audio'),
  'rpgpack':    dict(name='RPG Sound Pack', by='artisticdude', page='https://opengameart.org/content/rpg-sound-pack', urls=['rpg_sound_pack.zip']),
  'swishes':    dict(name='Swishes Sound Pack', by='artisticdude', page='https://opengameart.org/content/swishes-sound-pack', urls=['swishes.zip']),
  'sword20':    dict(name='20 Sword Sound Effects (Attacks and Clashes)', by='StarNinjas', page='https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes', urls=['sword_-_starninjas_1.zip', 'sword_clash_-_starninjas_0.zip']),
  'squish':     dict(name='Squish Sounds Effects', by='EZduzziteh', page='https://opengameart.org/content/squish-sounds-effects', urls=[f'squish_0{i}.mp3' for i in range(2, 7)] + ['squish_01_0.mp3', 'squishpop.mp3', 'squishsplat_impact.mp3']),
  'wetbreaks':  dict(name='Fleshy Bone Break/Snap SFX', by='Zane Little Music', page='https://opengameart.org/content/fleshy-bone-breaksnap-sfx', urls=['wet_breaks.zip']),
  'deepbreaks': dict(name='Deep Bone Crack/Break SFX', by='Zane Little Music', page='https://opengameart.org/content/deep-bone-crackbreak-sfx', urls=['deep_breaks.zip']),
  'bonesrattle':dict(name='Bones rattle', by='congusbongus', page='https://opengameart.org/content/bones-rattle', urls=['bones_rattle.zip']),
  'creature80': dict(name='80 CC0 creature SFX', by='rubberduck', page='https://opengameart.org/content/80-cc0-creature-sfx', urls=['80-CC0-creature-SFX_0.zip']),
  'creature80b':dict(name='80 CC0 creture SFX #2', by='rubberduck', page='https://opengameart.org/content/80-cc0-creture-sfx-2', urls=['80-CC0-creature-sfx-2.zip']),
  'rpg80':      dict(name='80 CC0 RPG SFX', by='rubberduck', page='https://opengameart.org/content/80-cc0-rpg-sfx', urls=['80-CC0-RPG-SFX_0.zip']),
  'sfx100a':    dict(name='100 CC0 SFX', by='rubberduck', page='https://opengameart.org/content/100-cc0-sfx', urls=['100-CC0-SFX_0.zip']),
  'deeproar':   dict(name='CC0 Deep Monster Roar', by='trazzz123', page='https://opengameart.org/content/cc0-deep-monster-roar', urls=['monster_roar.wav']),
  'magicspell': dict(name='Magic Spell SFX', by='JaggedStone', page='https://opengameart.org/content/magic-spell-sfx', urls=['magical_1_0.ogg', 'magical_3.ogg']),
  'gem':        dict(name='Gem collect SFX', by='Bobjt', page='https://opengameart.org/content/gem-collect-sfx', urls=['gem-gather-stereo.wav']),
  'combat150':  dict(name='150 Combat Sound Effects', by='untamedpixels (모음: Kenney, lentikula, CoMiGo 등, 팩 안 LICENSES.txt)', page='https://opengameart.org/content/150-combat-sound-effects', urls=['150gameeffectsounds.zip']),
  # music / ambience
  'kokopelli':  dict(name="Kokopelli's Graveyard Theme", by='Cleyton Kauffman', page='https://opengameart.org/content/kokopellis-graveyard-theme', urls=['kokopellis_graveyard_theme.zip']),
  'heavybattle2': dict(name='Heavy Battle 2', by='MintoDog', page='https://opengameart.org/content/heavy-battle-2', urls=['heavy_battle_2_bpm185_0.ogg']),
  'bossmetal2': dict(name='Boss Battle #2 [Symphonic Metal]', by='nene', page='https://opengameart.org/content/boss-battle-2-symphonic-metal', urls=['boss_battle_%232_metal_pack.zip']),
  'wind1':      dict(name='wind1', by='Luke.RUSTLTD', page='https://opengameart.org/content/wind1', urls=['wind1.wav']),
}

def fetch(root):
    for key, pk in PACKS.items():
        d = os.path.join(root, key)
        if os.path.isdir(d) and os.listdir(d): continue
        os.makedirs(d, exist_ok=True)
        if 'kenney' in pk:
            jar = os.path.join(d, '.jar'); page = 'https://kenney.nl/assets/' + pk['kenney']
            html = subprocess.run(['curl', '-sL', '-c', jar, '-A', 'Mozilla/5.0', page], capture_output=True, text=True).stdout
            did = re.search(r"data-download-id='([0-9a-f]+)'", html).group(1)
            j = subprocess.run(['curl', '-s', '-b', jar, '-A', 'Mozilla/5.0', '-H', 'Referer: ' + page, '-H', 'Sec-Fetch-Site: same-origin',
                                '-H', 'Sec-Fetch-Mode: cors', 'https://kenney.nl/download-link/' + did], capture_output=True, text=True).stdout
            urls = [json.loads(j)['url']]
        else:
            urls = [OGA + u for u in pk['urls']]
        for u in urls:
            out = os.path.join(d, os.path.basename(u.split('?')[0]).replace('%23', '').replace('%20', '_') or 'pack.zip')
            if 'kenney' in pk: out = os.path.join(d, 'pack.zip')
            subprocess.run(['curl', '-sL', '-A', 'Mozilla/5.0', '-o', out, u], check=True)
            if out.endswith('.zip'): subprocess.run(['unzip', '-q', '-o', out, '-d', d], check=True)
        print('fetched', key)

# ---------------------------------------------------------------- dsp helpers
def decode(path, rate=1.0, hp=None, lp=None, ch=1):
    af = [f'aresample={SR}']
    if rate != 1: af += [f'asetrate={SR * rate:.1f}', f'aresample={SR}']
    if hp: af.append(f'highpass=f={hp}')
    if lp: af.append(f'lowpass=f={lp}')
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-af', ','.join(af), '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'],
                       capture_output=True, check=True).stdout
    a = np.frombuffer(r, dtype=np.float32).reshape(-1, ch).astype(np.float64)
    return a[:, 0] if ch == 1 else a

def onset(a, rel_db, pre):
    pk = np.abs(a).max()
    if pk <= 0: return 0
    i = int(np.argmax(np.abs(a) > pk * 10 ** (rel_db / 20)))
    return max(0, i - int(pre * SR))

def fade(a, fin=0.002, fout=0.05):
    a = a.copy(); n = len(a)
    k = min(n, int(fin * SR))
    if k > 1: a[:k] *= np.sin(np.linspace(0, np.pi / 2, k)) ** 2
    k = min(n, int(fout * SR))
    if k > 1: a[-k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2
    return a

def ebur(a, ch=1, true_peak=True):
    """returns (momentary max LUFS, integrated LUFS, true peak dBTP) via ffmpeg ebur128"""
    pad = np.zeros((int(0.5 * SR),) + (() if ch == 1 else (ch,)))
    x = np.concatenate([a, pad]).astype(np.float32)
    r = subprocess.run(['ffmpeg', '-nostats', '-v', 'info', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-af',
                        f'ebur128=peak={"true" if true_peak else "none"}:metadata=1,ametadata=print:key=lavfi.r128.M', '-f', 'null', '-'],
                       input=x.tobytes(), capture_output=True).stderr.decode()
    M = [float(v) for v in re.findall(r'lavfi\.r128\.M=(-?[\d.]+)', r)]
    I = re.findall(r'I:\s+(-?[\d.]+) LUFS', r); TP = re.findall(r'Peak:\s+(-?[\d.]+|-inf) dBFS', r)
    return (max(M) if M else -99), (float(I[-1]) if I else -99), (float(TP[-1]) if TP and TP[-1] != '-inf' else -99)

def limit(a, ceil_db, la_ms=1.5, rel_ms=40):
    """lookahead peak limiter (mono): gain follows the lowest required gain in the next la_ms, recovers over rel_ms"""
    thr = 10 ** (ceil_db / 20)
    req = np.minimum(1.0, thr / np.maximum(np.abs(a), 1e-9))
    la = max(1, int(la_ms / 1000 * SR))
    pad = np.concatenate([req, np.ones(la)])
    mn = np.min(np.stack([pad[i:i + len(req)] for i in range(la + 1)]), axis=0)
    g = np.empty_like(mn); k = 1 - math.exp(-1 / (rel_ms / 1000 * SR)); cur = 1.0
    for i, v in enumerate(mn):
        cur = v if v < cur else cur + (v - cur) * k
        g[i] = cur
    sm = np.convolve(g, np.ones(la) / la, mode='same')   # soften the attack corner
    return a * np.minimum(g, sm)

def filt(a, af):
    """run a mono array through an ffmpeg filter chain"""
    r = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', af, '-f', 'f32le', '-'],
                       input=a.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
    return np.frombuffer(r, dtype=np.float32).astype(np.float64)[:len(a)]

def encode_mp3(a, out, ch=1, q=3):
    x = a.astype(np.float32)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-c:a', 'libmp3lame',
                    '-q:a', str(q), out], input=x.tobytes(), check=True)

ROOT = None
def P(spec):
    """'pack:relative/path' -> absolute path"""
    k, rel = spec.split(':', 1)
    p = os.path.join(ROOT, k, rel)
    if not os.path.exists(p): raise FileNotFoundError(p)
    return p

def L(f, g=0, d=0, dur=None, rate=1, on=-24, pre=0.004, fout=None, hp=None, lp=None):
    return dict(f=f, g=g, d=d, dur=dur, rate=rate, on=on, pre=pre, fout=fout, hp=hp, lp=lp)

def render(layers, shelf=0):
    parts = []
    for ly in layers:
        a = decode(P(ly['f']), ly['rate'], ly['hp'], ly['lp'])
        a = a[onset(a, ly['on'], ly['pre']):] if ly['on'] is not None else a
        if ly['dur']: a = a[:int(ly['dur'] * SR)]
        fo = ly['fout'] if ly['fout'] is not None else min(0.08, len(a) / SR * 0.35)
        a = fade(a, 0.002, fo) * 10 ** (ly['g'] / 20)
        parts.append((int(ly['d'] / 1000 * SR), a))
    n = max(o + len(a) for o, a in parts)
    mix = np.zeros(n)
    for o, a in parts: mix[o:o + len(a)] += a
    # sub-rumble below 35 Hz only eats headroom; 'shelf' (dB, below ~150 Hz) for sounds that must also read on laptop / phone speakers
    mix = filt(mix, 'highpass=f=35' + (f',lowshelf=f=150:g={shelf}' if shelf else ''))
    # trim trailing near-silence (below -60 dB of peak)
    pk = np.abs(mix).max(); idx = np.where(np.abs(mix) > pk * 1e-3)[0]
    if len(idx): mix = mix[:idx[-1] + int(0.01 * SR)]
    return fade(mix, 0.002, 0.01)

# ---------------------------------------------------------------- sound list
# target = clip loudness, EBU R128 momentary max (LUFS). Groups (see README '소리'):
#   UI -24..-30 | frequent combat (swing, gem, shoot) -20..-25 | hits, kills -17..-20 | player hurt -15 | big events -12..-16
K, KI, KU, KUA = 'kenney_rpg:Audio/', 'kenney_impact:Audio/', 'kenney_ui:Audio/', 'kenney_uiaudio:Audio/'
RP, C150 = 'rpgpack:RPG Sound Pack/', 'combat150:'
SW = lambda i: f'swishes:swishes/swish-{i}.wav'
WB = lambda i: f'wetbreaks:Wet Break {i}.wav'
DB = lambda i: f'deepbreaks:Deep Break {i}.wav'
BR = lambda i: f'bonesrattle:{i}.ogg'
EARTH = lambda i: f'{C150}04_magic_spells/Earth Spell Impact {i}_s07.wav'
HEAL = lambda i: f'{C150}04_magic_spells/Healing Spell Impact {i}_s08.wav'
LIGHT = lambda i: f'{C150}04_magic_spells/Lightning Spell Impact {i}_s06.wav'
LFE0, LFE1 = f'{C150}03_explosions_destruction/low_frequency_explosion_000_48kHz_16bit_2s_84586419_s04.wav', f'{C150}03_explosions_destruction/low_frequency_explosion_001_48kHz_16bit_1s_a63b8c61_s04.wav'
CRUNCH = lambda i: f'{C150}03_explosions_destruction/' + ['explosion_crunch_000_48kHz_16bit_0.78s_e875be4e_s04.wav', 'explosion_crunch_001_48kHz_16bit_1.36s_5803a7f0_s04.wav'][i]
KSL = [K + 'knifeSlice.ogg', K + 'knifeSlice2.ogg', f'{C150}01_combat_melee/knife_slice_48kHz_16bit_0.51s_9438a1db_s03.wav', f'{C150}01_combat_melee/knife_slice2_48kHz_16bit_0.56s_d1b73212_s03.wav']
PM = lambda i: f'{KI}impactPunch_medium_00{i}.ogg'
PH = lambda i: f'{KI}impactPunch_heavy_00{i}.ogg'
SH = lambda i: f'{KI}impactSoft_heavy_00{i}.ogg'
SM = lambda i: f'{KI}impactSoft_medium_00{i}.ogg'
SQ = ['squish:squish_04.mp3', 'squish:squish_06.mp3', 'squish:squish_02.mp3', 'squish:squishsplat_impact.mp3', 'squish:squish_01_0.mp3', 'squish:squish_03.mp3', 'squish:squishpop.mp3', 'squish:squish_05.mp3']

# spec: name: (target M LUFS, [variant = [layer, ...], ...], {options: shelf dB})
SOUNDS = {
  # ---- player sword
  'swing':  (-20, [[L(SW(i), dur=0.22)] for i in (10, 11, 12, 13, 2, 6)]),
  'swingH': (-19, [[L(SW(i), dur=0.3, rate=0.92)] for i in (3, 4, 5, 7, 8, 9)], {'shelf': -4}),
  # ---- hits on enemies: slice transient + body + material
  'hitF': (-17, [[L(KSL[a], g=-4, dur=0.22), L(PM(b), dur=0.3), L(SQ[c], g=-9, dur=0.3, d=8)] for a, b, c in ((1, 0, 0), (2, 1, 1), (0, 2, 2), (3, 3, 3), (1, 4, 4))]),
  'hitB': (-17, [[L(KSL[a], g=-5, dur=0.2), L(DB(b), g=-1, dur=0.26, on=-20), L(PM(c), g=-6, dur=0.25), L(BR(r), g=-6, d=25)] for a, b, c, r in ((1, 1, 0, 2), (2, 2, 1, 5), (3, 3, 2, 6), (0, 8, 3, 0))]),
  'hitA': (-17, [[L(f'sword20:sword_clash.{a}.ogg', g=-7, dur=0.32, fout=0.15), L(f'{KI}impactPlate_{b}.ogg', g=0, dur=0.35), L(PM(c), g=-4, dur=0.25)] for a, b, c in ((1, 'heavy_001', 0), (3, 'medium_000', 1), (5, 'heavy_000', 2), (8, 'medium_002', 3))]),
  'hitH': (-17, [[L(PH(i), dur=0.4), L(SH(j), g=-4, dur=0.35)] for i, j in ((0, 0), (1, 1), (2, 2), (3, 3), (4, 4))]),
  # ---- kills by body type
  'killF':   (-19, [[L(WB(i), dur=0.45, on=-20), L(SM(j), g=-6, d=70, dur=0.15)] for i, j in ((1, 0), (2, 1), (3, 2), (6, 3), (8, 4))]),
  'killBat': (-21, [[L(SQ[i], dur=0.3), L(f'creature80b:bug_0{j}.ogg', g=-8, dur=0.25, rate=1.15)] for i, j in ((6, 6), (5, 8), (7, 5))]),
  'killBone':(-19, [[L(DB(i), dur=0.5, on=-20), L(BR(a), g=-5, d=40), L(BR(b), g=-8, d=115)] for i, a, b in ((1, 1, 3), (3, 4, 8), (6, 7, 9), (8, 0, 2))]),
  'killBig': (-16, [[L(WB(a), g=-3, dur=0.5, on=-20), L(DB(b), g=-4, dur=0.4, on=-20), L(SH(c), d=120, dur=0.5)] for a, b, c in ((6, 6, 0), (3, 1, 3), (1, 8, 4))]),
  'groan':   (-21, [[L(f, dur=0.6, rate=r, on=-30, fout=0.2)] for f, r in (('creature80b:die_01.ogg', 0.85), ('creature80b:die_03.ogg', 0.9), ('creature80:hurt_03.ogg', 0.8), ('creature80:hurt_04.ogg', 0.8), ('creature80:hurt_05.ogg', 0.8))]),
  'groanBig':(-18, [[L(f, dur=1.0, rate=r, on=-30, fout=0.35)] for f, r in (('creature80:monster_06.ogg', 0.75), ('creature80:troll_02.ogg', 0.7), ('creature80b:roar_04.ogg', 0.8))]),
  # ---- player
  'hurt':  (-15, [[L(PH(a), dur=0.35), L(RP + f'inventory/chainmail{b}.wav', g=-5, dur=0.3, fout=0.12), L(SQ[c], g=-7, dur=0.25)] for a, b, c in ((0, 1, 0), (2, 2, 1), (3, 1, 2), (4, 2, 4))], {'shelf': -6}),
  'die':   (-13, [[L(DB(1), g=-2, dur=0.7, on=-20), L(SH(3), d=90, dur=0.5), L(LFE1, g=-5, dur=0.9, fout=0.4)], [L(WB(6), g=-3, dur=0.6, on=-20), L(SH(1), d=110, dur=0.5), L(LFE1, g=-5, dur=0.9, rate=0.9, fout=0.4)]], {'shelf': -4}),
  'dash':  (-21, [[L(SW(a), dur=0.28, rate=1.12), L(K + f'cloth{b}.ogg', g=-6, dur=0.3, on=-30)] for a, b in ((3, 1), (4, 3), (6, 1), (8, 3))]),
  'charge':(-18, [[L('magicspell:magical_3.ogg', dur=1.0, on=-45, fout=0.3)], [L('magicspell:magical_1_0.ogg', dur=1.0, on=-45, fout=0.3)]]),
  'special':(-12, [[L(LFE0, dur=1.4, fout=0.6), L(EARTH(4), g=-2, dur=1.1, on=-18, fout=0.5), L(f'{C150}03_explosions_destruction/BlastImpact_01_s01.wav', g=-8, dur=0.5)],
                   [L(LFE0, dur=1.4, rate=0.94, fout=0.6), L(EARTH(2), g=-2, dur=1.1, on=-18, fout=0.5), L(f'{C150}03_explosions_destruction/BlastImpact_03_s01.wav', g=-8, dur=0.5)]]),
  'slam':  (-14, [[L(EARTH(a), dur=0.85, on=-18, fout=0.4), L(CRUNCH(b), g=-5, dur=0.7, fout=0.35)] for a, b in ((1, 0), (3, 1), (5, 0), (2, 1))]),
  'massKill': (-14, [[L('sfx100a:gong_01.ogg', dur=2.4, rate=0.5, on=-30, fout=1.0), L(LFE0, g=-4, dur=1.4, fout=0.6)]]),
  # ---- enemies
  'bossSwing': (-16, [[L(SW(a), dur=0.5, rate=0.6), L(f'sword20:sword - StarNinjas/sword.{b}.ogg', g=-8, dur=0.35, rate=0.8)] for a, b in ((7, 6), (9, 8), (5, 6))], {'shelf': -6}),
  'shoot': (-23, [[L(f, dur=0.5, on=o, fout=0.2)] for f, o in (('rpg80:spell_01.ogg', -24), ('rpg80:spell_02.ogg', -24), ('rpg80:spell_fire_06.ogg', -30), ('rpg80:spell_fire_07.ogg', -30))]),
  'boss':  (-13, [[L('deeproar:monster_roar.wav', dur=2.6, rate=0.9, on=-30, fout=0.9), L(LFE0, g=-6, dur=1.6, fout=0.8)],
                  [L('rpg80:creature_roar_03.ogg', dur=1.6, rate=0.7, on=-30, fout=0.6), L(LFE0, g=-6, dur=1.4, rate=0.9, fout=0.6)]], {'shelf': -4}),
  'roar':  (-14, [[L(f, dur=1.3, rate=r, on=-30, fout=0.45)] for f, r in (('creature80b:roar_04.ogg', 0.75), ('creature80b:roar_05.ogg', 0.75), ('rpg80:creature_roar_02.ogg', 0.75))], {'shelf': -4}),
  # ---- skills
  'bolt':  (-18, [[L(LIGHT(i), dur=0.9, on=-18, pre=0.01, fout=0.45)] for i in (1, 2, 4)]),
  # ---- pickups, waves, cards
  'orb':   (-20, [[L(HEAL(3), dur=0.9, on=-24, fout=0.4)], [L(HEAL(1), dur=0.9, on=-24, fout=0.4)]]),
  'gem':   (-25, [[L(f, dur=0.22, fout=0.1)] for f in ('rpg80:item_gem_01.ogg', 'rpg80:item_gem_03.ogg', 'gem:gem-gather-stereo.wav', f'{KI}impactGlass_light_000.ogg', f'{KI}impactGlass_light_002.ogg')]),
  'wave':  (-16, [[L('sfx100a:gong_02.ogg', dur=2.2, rate=0.7, on=-30, fout=0.9), L(SH(2), g=-6, dur=0.5)], [L('sfx100a:gong_01.ogg', dur=2.2, rate=0.6, on=-30, fout=0.9), L(SH(0), g=-6, dur=0.5)]]),
  'clear': (-19, [[L('sfx100a:bell_01.ogg', dur=1.6, rate=0.75, on=-30, fout=0.7)], [L(f'{KI}impactBell_heavy_001.ogg', dur=1.4, rate=0.8, on=-30, fout=0.6)]]),
  'lvl':   (-18, [[L(HEAL(1), dur=1.4, on=-30, fout=0.6)], [L(HEAL(4), dur=1.4, on=-30, fout=0.6)]]),
  'card':  (-24, [[L(K + f'bookFlip{i}.ogg', dur=0.3, on=-24)] for i in (1, 2, 3)]),
  'cardRare': (-21, [[L('rpg80:item_gem_01.ogg', dur=0.4, rate=0.8), L(K + 'bookFlip3.ogg', g=-6, dur=0.25)], [L('rpg80:item_gem_03.ogg', dur=0.4, rate=0.8), L(K + 'bookFlip1.ogg', g=-6, dur=0.25)]]),
  'cardEpic': (-18, [[L(HEAL(2), dur=1.2, on=-30, fout=0.5), L('sfx100a:gong_02.ogg', g=-8, dur=1.2, on=-30, fout=0.5)]]),
  'pick':  (-21, [[L(K + 'metalLatch.ogg', dur=0.3)], [L(K + 'beltHandle1.ogg', dur=0.35)], [L(K + 'handleCoins.ogg', dur=0.4)]]),
  # ---- menus (UI bus)
  'ui':    (-24, [[L(RP + 'interface/interface1.wav', dur=0.2)], [L(RP + 'interface/interface3.wav', dur=0.2)], [L(KU + 'select_002.ogg', dur=0.15)]]),
  'hover': (-30, [[L(KU + 'tick_002.ogg', dur=0.08)], [L(KU + 'tick_004.ogg', dur=0.08)], [L(KUA + 'rollover2.ogg', dur=0.08)]]),
  'banish':(-22, [[L(K + 'bookClose.ogg', dur=0.35), L(SW(12), g=-6, dur=0.2, rate=0.8)], [L(K + 'bookPlace1.ogg', dur=0.35), L(SW(10), g=-6, dur=0.2, rate=0.8)]]),
  'whoosh':(-23, [[L(SW(i), dur=0.25, rate=0.9)] for i in (10, 12)]),
  'deny':  (-27, [[L(KU + 'back_002.ogg', dur=0.12, rate=0.8)], [L(KU + 'back_004.ogg', dur=0.12, rate=0.8)]]),
}

# ---------------------------------------------------------------- music & ambience
# loop files: playback starts at 0, loops between loopStart and loopEnd (seconds). The content stays periodic for GUARD seconds
# past loopEnd, so a decoder that shifts the audio by its encoder delay still loops cleanly.
GUARD = 0.2
MUSIC = {
  'title':  dict(src='kokopelli:Kokopelli\'s Graveyard.wav', lufs=-18, xf=0.02),
  'battle': dict(src='heavybattle2:heavy_battle_2_bpm185_0.ogg', lufs=-16, xf=0.005),
  # the pack's file names are swapped (see its page): '_loop' is the opening, '_opening' is the loop
  'boss':   dict(intro='bossmetal2:boss_battle_#2_metal_loop.wav', src='bossmetal2:boss_battle_#2_metal_opening.wav', lufs=-15, xf=0.01),
  'wind':   dict(src='wind1:wind1.wav', lufs=-30, xf=2.0, cut=(4.0, 36.0), mono=True),
}

def periodic(a, xf):
    """a loops with a seam: blend its last xf seconds into the start. Result has period len(a) - xf."""
    X = int(xf * SR)
    if X < 2: return a
    t = np.linspace(0, np.pi / 2, X)
    fi, fo = np.sin(t) ** 2, np.cos(t) ** 2
    if a.ndim == 2: fi, fo = fi[:, None], fo[:, None]
    p = a[:len(a) - X].copy()
    p[:X] = a[:X] * fi + a[len(a) - X:] * fo
    return p

def build_music(outdir):
    os.makedirs(outdir, exist_ok=True)
    man = {}
    for name, m in MUSIC.items():
        ch = 1 if m.get('mono') else 2
        a = decode(P(m['src']), ch=ch)
        if 'cut' in m: a = a[int(m['cut'][0] * SR):int(m['cut'][1] * SR)]
        G = int(GUARD * SR)
        if 'intro' in m:
            it = decode(P(m['intro']), ch=ch); X = int(m['xf'] * SR)
            t = np.linspace(0, np.pi / 2, X)[:, None]
            # intro -> loop with a short equal-power overlap, then the loop rotated by X so it stays periodic
            join = it[len(it) - X:] * np.cos(t) + a[:X] * np.sin(t)
            out = np.concatenate([it[:len(it) - X], join, a[X:], a[:X], a[X:X + G]])
            ls = len(it); le = ls + len(a)
            ls += G // 2; le += G // 2
        else:
            p = periodic(a, m['xf'])
            out = np.concatenate([p, p[:G]]); ls = G // 2; le = ls + len(p)
        M, I, TP = ebur(out, ch)
        gain = m['lufs'] - I
        gain = min(gain, -1.5 - TP)
        out = out * 10 ** (gain / 20)
        f = os.path.join(outdir, name + '.mp3')
        encode_mp3(out.reshape(-1) if ch == 1 else out, f, ch, q=5)
        M2, I2, TP2 = ebur(decode(f, ch=ch), ch)
        ver = hashlib.sha1(open(f, 'rb').read()).hexdigest()[:10]   # cache busting, like build.py --stamp
        man[name] = dict(file=f'{name}.mp3?v={ver}', loopStart=round(ls / SR, 6), loopEnd=round(le / SR, 6), lufs=round(I2, 1))
        print(f'music {name}: {len(out)/SR:.1f}s loop {ls/SR:.2f}-{le/SR:.2f}  I {I2:.1f} LUFS  TP {TP2:.1f}  {os.path.getsize(f)//1024} KB')
    with open(os.path.join(outdir, 'music.json'), 'w') as fh: json.dump(man, fh, indent=1)

LIM = 6   # dB
def build_sfx(out_js):
    out = {}; rows = []; tmp = tempfile.mkdtemp()
    for name, spec in SOUNDS.items():
        target, variants = spec[:2]; opt = spec[2] if len(spec) > 2 else {}
        out[name] = []
        for i, layers in enumerate(variants):
            a = render(layers, opt.get('shelf', 0))
            M, I, TP = ebur(a)
            # reach the target loudness; if the peaks would pass -1.5 dBTP, limit them (at most LIM dB of gain reduction)
            gain = target - M
            over = TP + gain + 1.5
            if over > 0:
                a = limit(a * 10 ** (min(over, LIM) / 20), -2.0) * 10 ** (-min(over, LIM) / 20)
                M, I, TP = ebur(a); gain = min(target - M, -1.5 - TP)
            a = a * 10 ** (gain / 20)
            f = os.path.join(tmp, f'{name}{i}.mp3')
            encode_mp3(a, f, 1, q=4)
            M2, I2, TP2 = ebur(decode(f))
            out[name].append(base64.b64encode(open(f, 'rb').read()).decode())
            rows.append((name, i, round(len(a) / SR, 3), target, round(M2, 1), round(TP2, 1)))
    with open(out_js, 'w') as fh:
        fh.write('// build_sfx.py 가 만든 파일. 직접 고치지 않는다.\nconst SFX_DATA = ' + json.dumps(out, separators=(',', ':')) + ';\n')
    shutil.rmtree(tmp)
    for r in rows: print('sfx %-10s v%d  %.3fs  target %d  M %.1f  TP %.1f' % r)
    print(out_js, os.path.getsize(out_js) // 1024, 'KB,', len(rows), 'clips')

def main():
    global ROOT
    av = sys.argv[1:]
    only = av[av.index('--only') + 1] if '--only' in av else None
    args = [a for i, a in enumerate(av) if not a.startswith('--') and not (i and av[i - 1] == '--only')]
    ROOT = os.path.abspath(args[0])
    if '--fetch' in sys.argv: fetch(ROOT)
    here = os.path.dirname(os.path.abspath(__file__))
    if only in (None, 'sfx'): build_sfx(os.path.join(here, 'assets', 'sfx.js'))
    if only in (None, 'music'): build_music(os.path.join(here, 'assets', 'music'))

main()
