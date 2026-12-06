# BearLoop - ses efektlerini sıfırdan üretir (sentez; dış ses dosyası yok). Çıktı: common/sfx/*.mp3
# Kullanım: qvenv/bin/python tools/sfx.py   (pip install lameenc)
import math, os, random, struct
import lameenc

SR = 22050
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'entry', 'src', 'main', 'js', 'default', 'common', 'sfx')
random.seed(7)

def env(t, dur, a=0.005, r=None):
    r = r if r is not None else dur * 0.6
    if t < a:
        return t / a
    if t > dur - r:
        return max(0.0, (dur - t) / r)
    return 1.0

def tone(f0, f1, dur, wave='sine', vol=0.6, a=0.005, r=None, vib=0.0):
    out = []; ph = 0.0
    n = int(SR * dur)
    for i in range(n):
        t = i / SR
        f = f0 + (f1 - f0) * (t / dur)
        f *= 1 + vib * math.sin(2 * math.pi * 7 * t)
        ph += 2 * math.pi * f / SR
        if wave == 'sine':
            v = math.sin(ph)
        elif wave == 'tri':
            v = 2 / math.pi * math.asin(math.sin(ph))
        else:  # yumuşak kare
            v = math.tanh(3 * math.sin(ph)) * 0.7
        out.append(v * vol * env(t, dur, a, r))
    return out

def noise(dur, vol=0.4, lp=0.2, a=0.005, r=None, sweep=0.0):
    out = []; y = 0.0
    n = int(SR * dur)
    for i in range(n):
        t = i / SR
        k = min(0.95, max(0.01, lp + sweep * t / dur))
        y += k * (random.uniform(-1, 1) - y)
        out.append(y * vol * env(t, dur, a, r))
    return out

def mix(*parts):
    n = max(len(p[1]) + int(p[0] * SR) for p in parts)
    o = [0.0] * n
    for off, s in parts:
        st = int(off * SR)
        for i, v in enumerate(s):
            o[st + i] += v
    return o

def seq(*notes, gap=0.0, **kw):
    parts = []; t = 0.0
    for f, d in notes:
        parts.append((t, tone(f, f, d, **kw))); t += d + gap
    return mix(*parts)

SFX = {
    'jump': lambda: tone(330, 760, 0.16, 'tri', 0.55),
    'slide': lambda: noise(0.24, 0.5, 0.08, sweep=0.25, a=0.02),
    'honey': lambda: mix((0, tone(1320, 1320, 0.06, 'sine', 0.45)), (0.05, tone(1760, 1760, 0.09, 'sine', 0.4))),
    'power': lambda: seq((523, 0.07), (659, 0.07), (784, 0.07), (1047, 0.14), wave='tri', vol=0.5),
    'chime': lambda: mix((0, tone(1047, 1047, 0.35, 'sine', 0.4, r=0.3)), (0.08, tone(1568, 1568, 0.32, 'sine', 0.35, r=0.28)),
                         (0.16, tone(2093, 2093, 0.3, 'sine', 0.3, r=0.26))),
    'hit': lambda: mix((0, noise(0.18, 0.6, 0.3)), (0, tone(180, 90, 0.18, 'sq', 0.5))),
    'over': lambda: seq((392, 0.14), (330, 0.14), (262, 0.3), wave='tri', vol=0.5, gap=0.02),
    'tick': lambda: tone(880, 880, 0.05, 'sine', 0.45),
    'go': lambda: tone(1175, 1175, 0.18, 'tri', 0.5, r=0.12),
    'best': lambda: seq((523, 0.09), (659, 0.09), (784, 0.09), (1047, 0.09), (784, 0.09), (1047, 0.3), wave='tri', vol=0.5, gap=0.01),
}

def mp3(samples, path):
    pcm = b''.join(struct.pack('<h', int(max(-1.0, min(1.0, v)) * 32000)) for v in samples)
    enc = lameenc.Encoder(); enc.set_bit_rate(32); enc.set_in_sample_rate(SR); enc.set_channels(1); enc.set_quality(2)
    data = enc.encode(pcm) + enc.flush()
    open(path, 'wb').write(data)
    return len(data)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    tot = 0
    for k, fn in SFX.items():
        tot += mp3(fn(), os.path.join(OUT, k + '.mp3'))
    print('sfx', len(SFX), 'dosya,', tot, 'bayt')
