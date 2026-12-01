# Original cozy farm-game style tune, 30 s at 120 BPM (one bar = 2 s, so scene cuts land on bar lines).
# Flute lead, marimba, plucked bass, music box, soft drums, plus sound effects synced to the video.
import numpy as np, wave, os
SR = 44100
B = 0.5                    # one beat
TOTAL = 30.0
N = int(SR * (TOTAL + 2))
mus = np.zeros(N); sfx = np.zeros(N)
rng = np.random.default_rng(7)

def hz(m): return 440 * 2 ** ((m - 69) / 12)
NAMES = {"C":0,"D":2,"E":4,"F":5,"G":7,"A":9,"B":11}
def m(s):  # "C5" -> MIDI
    return 12 * (int(s[-1]) + 1) + NAMES[s[0]] + (1 if "#" in s else 0)
def T(n): return np.arange(n) / SR
def put(buf, sig, t0, g):
    i = int(t0 * SR); j = min(N, i + len(sig)); buf[i:j] += sig[:j - i] * g
def adsr(n, a=.01, d=.1, s=.7, r=.08):
    e = np.ones(n) * s; ai = max(1, int(a * SR)); di = int(d * SR); ri = min(n, int(r * SR))
    e[:ai] = np.linspace(0, 1, ai)
    if di: e[ai:ai + di] = np.linspace(1, s, len(e[ai:ai + di]))
    e[-ri:] *= np.linspace(1, 0, ri); return e
def lp(x, k):  # cheap low-pass
    return np.convolve(x, np.ones(k) / k, mode="same")

# ---- instruments ----
def flute(f, dur):
    n = int(dur * SR); t = T(n)
    vib = 1 + .006 * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - .12) / .2, 0, 1)
    ph = 2 * np.pi * np.cumsum(f * vib) / SR
    s = np.sin(ph) + .18 * np.sin(2 * ph) + .06 * np.sin(3 * ph)
    s += lp(rng.uniform(-1, 1, n), 9) * .05
    return s * adsr(n, a=.035, d=.12, s=.8, r=min(.09, dur * .4))
def marimba(f, dur=.45):
    n = int(dur * SR); t = T(n)
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * 7) + .3 * np.sin(2 * np.pi * 3.9 * f * t) * np.exp(-t * 28)
    s[:200] += rng.uniform(-1, 1, 200) * np.linspace(.2, 0, 200)
    return s * adsr(n, a=.002, d=0, s=1, r=.04)
def mbox(f, dur=1.2):
    n = int(dur * SR); t = T(n)
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * 3.2) + .35 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 6) + .12 * np.sin(2 * np.pi * 5.4 * f * t) * np.exp(-t * 16)
    return s * adsr(n, a=.002, d=0, s=1, r=.1)
def bass(f, dur=.42):
    n = int(dur * SR); t = T(n)
    s = np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t) * np.exp(-t * 9)
    return s * np.exp(-t * 3.5) * adsr(n, a=.004, d=0, s=1, r=.06)
def pad(fs, dur):
    n = int(dur * SR); t = T(n); s = np.zeros(n)
    for f in fs:
        for d in (-.12, .12): s += np.sin(2 * np.pi * (f + d) * t) + .2 * np.sin(4 * np.pi * (f + d) * t)
    return s / len(fs) * adsr(n, a=.5, d=0, s=1, r=.6)
def kick():
    n = int(.16 * SR); t = T(n)
    return np.sin(2 * np.pi * (48 + 110 * np.exp(-t * 32)) * t) * np.exp(-t * 20)
def rim():
    n = int(.09 * SR); t = T(n)
    return (lp(rng.uniform(-1, 1, n), 3) * .7 + .5 * np.sin(2 * np.pi * 820 * t)) * np.exp(-t * 45)
def shaker():
    n = int(.05 * SR); x = rng.uniform(-1, 1, n); x = x - lp(x, 6)
    return x * np.exp(-T(n) * 80)

# ---- song ----
CH = {"C":["C3","E3","G3"],"Am":["A2","C3","E3"],"F":["F2","A2","C3"],"G":["G2","B2","D3"],"Em":["E2","G2","B2"]}
bars = ["C","G","C","Am","F","G","C","Am","F","G","F","G","FG","C","C"]
def swing(b):  # swung eighths
    whole = np.floor(b); frac = b - whole
    return whole + (0.56 if abs(frac - .5) < 1e-6 else frac)

# intro: pad + music box arpeggio
put(mus, pad([hz(m(x) + 12) for x in CH["C"]], 2.2), 0, .05)
put(mus, pad([hz(m(x) + 12) for x in CH["G"]], 2.2), 2, .05)
for k, nt in enumerate(["C6","E6","G6","C7","G6","E6","D6","B5","G5","B5","D6","G6"]):
    put(mus, mbox(hz(m(nt))), .18 + k * (3.6 / 12), .09)

for bi, name in enumerate(bars):
    t0 = bi * 2
    if bi < 2 or bi == 14: continue
    halves = [("F", 0), ("G", 2)] if name == "FG" else [(name, 0)]
    for cn, off in halves:
        ch = CH[cn]; length = 2 if name == "FG" else 4
        # bass: root on 1, fifth on 3, bounce note on the "and" of 4
        for b, nt, oct in [(0, ch[0], 0), (2, ch[2], 0), (3.5, ch[0], 12)]:
            if b < length: put(mus, bass(hz(m(nt) - 12 + oct)), t0 + (off + swing(b)) * B, .32)
        # marimba chords on beats 2 and 4, arpeggio 8ths in between
        for b in (1, 3):
            if b < length:
                for nt in ch: put(mus, marimba(hz(m(nt) + 12)), t0 + (off + b) * B, .07)
        arp = [ch[0], ch[1], ch[2], ch[1]]
        for k in range(int(length * 2)):
            if k % 2: put(mus, marimba(hz(m(arp[(k // 2) % 4]) + 24), .3), t0 + (off + swing(k / 2)) * B, .045)
    if bi <= 12:  # drums
        for b in (0, 2): put(mus, kick(), t0 + b * B, .42)
        for b in (1, 3): put(mus, rim(), t0 + b * B, .12)
        for k in range(8): put(mus, shaker(), t0 + swing(k / 2) * B, .07 if k % 2 else .04)

R = None
A = [("E5",.5),("G5",.5),("C6",1),("B5",.5),("A5",.5),("G5",1),
     ("A5",.5),("G5",.5),("E5",1),("C5",1),("E5",1),
     ("F5",.5),("A5",.5),("C6",1),("A5",.5),("F5",.5),("A5",1),
     ("G5",1.5),("F5",.5),("E5",.5),("D5",.5),("B4",.5),("D5",.5)]
A2 = [("E5",.5),("G5",.5),("C6",1),("D6",.5),("C6",.5),("G5",1),
      ("A5",.5),("C6",.5),("E6",1),("D6",.5),("C6",.5),("A5",1),
      ("F5",.5),("G5",.5),("A5",.5),("C6",.5),("B5",.5),("A5",.5),("G5",1),
      ("G5",2),(R,.5),("D5",.5),("E5",.5),("F5",.5)]
Bs = [("A5",1),("C6",.5),("A5",.5),("G5",1),("F5",1),
      ("G5",.5),("A5",.5),("B5",1),("D6",1),("B5",1),
      ("C6",1),("A5",1),("B5",1),("D6",1),
      ("C6",3.6)]
SCALE = [0, 2, 4, 5, 7, 9, 11]
def third_below(n):
    pc = n % 12; o = n - pc
    i = SCALE.index(pc) if pc in SCALE else 0
    j = i - 2; return o + SCALE[j % 7] - (12 if j < 0 else 0)

t = 4.0
for sec, harm in ((A, False), (A2, True), (Bs, True)):
    for nt, beats in sec:
        st = t + (swing((t - 4) / B % 4) - (t - 4) / B % 4) * B
        d = beats * B * .95
        if nt:
            put(mus, flute(hz(m(nt)), d), st, .16)
            put(mus, flute(hz(m(nt)), d), st + .24, .045)   # echo
            if harm: put(mus, flute(hz(third_below(m(nt))) , d), st, .07)
        t += beats * B
# final chord and sparkle
for nt in ["C5","E5","G5","C6"]: put(mus, mbox(hz(m(nt)), 3.0), 26.0, .07)
put(mus, bass(hz(m("C2")), 1.6), 26.0, .35); put(mus, kick(), 26.0, .4)
for k, nt in enumerate(["C6","E6","G6","C7","E7","G7"]): put(mus, mbox(hz(m(nt)), 2.0), 27.0 + k * .11, .06)
put(mus, pad([hz(m(x) + 12) for x in CH["C"]], 3.5), 26.0, .05)

# ---- sound effects synced to the video ----
def pop(f0=420, f1=980, d=.08):
    n = int(d * SR); t = T(n); f = f0 + (f1 - f0) * (t / d)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 30)
def swish(d=.5, up=True):
    n = int(d * SR); x = rng.uniform(-1, 1, n); e = np.sin(np.pi * np.linspace(0, 1, n)) ** 2
    lo = lp(x, 14); hi = x - lp(x, 4)
    mix = np.linspace(0, 1, n) if up else np.linspace(1, 0, n)
    return (lo * (1 - mix) + hi * mix * .5) * e
def click():
    n = int(.012 * SR); return rng.uniform(-1, 1, n) * np.exp(-T(n) * 300)
def thud():
    n = int(.25 * SR); t = T(n)
    return (np.sin(2 * np.pi * (70 + 60 * np.exp(-t * 25)) * t) + lp(rng.uniform(-1, 1, n), 20) * .6) * np.exp(-t * 14)
def chime(notes, gap=.07, g=1):
    s = np.zeros(int(2.2 * SR))
    for k, nt in enumerate(notes):
        b = mbox(hz(m(nt)), 1.5); i = int(k * gap * SR); s[i:i + len(b)] += b
    return s
def boop(): 
    return np.concatenate([flute(hz(m("E5")), .14) * 0, ]) 

put(sfx, thud(), .45, .5)                       # title sign lands
put(sfx, pop(), 1.8, .25)                       # hackathon tag
for T0 in (4, 8, 12, 16, 20, 24): put(sfx, swish(.55), T0 - .45, .18)   # transitions
for T0 in (4, 8, 12, 16, 20): put(sfx, pop(380, 760, .1), T0 + .35, .18)  # caption sign drops
put(sfx, click(), 5.0, .9); put(sfx, click(), 5.06, .6)                  # camera shutter
put(sfx, swish(.6, False), 5.15, .12)                                    # photo flies over
for t0 in (9.2, 9.3): put(sfx, pop(600, 1300, .06), t0, .16)             # AI boxes
for k in range(10): put(sfx, pop(1500, 1500, .02), 9.6 + k * .1, .05)    # counting ticks
put(sfx, chime(["E6","G6"], .09), 10.7, .1)                              # "just right" chips
put(sfx, chime(["C7","E7","G7","C7"], .08), 13.0, .07)                   # sparkles
put(sfx, chime(["E7","G7"], .08), 13.45, .05)
def alert():
    n = int(.13 * SR); t = T(n)
    a = np.sign(np.sin(2 * np.pi * hz(m("E5")) * t)) * np.exp(-t * 14)
    b = np.sign(np.sin(2 * np.pi * hz(m("C5")) * t)) * np.exp(-t * 14)
    return lp(np.concatenate([a, b]), 6)
put(sfx, alert(), 16.55, .07)                                            # too dry
put(sfx, pop(), 16.8, .15)
for t0 in (21.15, 21.35): put(sfx, pop(500, 900, .07), t0, .15)
put(sfx, thud(), 24.6, .4); put(sfx, pop(), 25.15, .22)

# ---- mix: small room reverb, fades, normalise ----
def reverb(x, secs=1.3, wet=.18):
    n = int(secs * SR); ir = rng.uniform(-1, 1, n) * np.exp(-T(n) * 4.2); ir = lp(ir, 5); ir[0] = 0
    L = 1 << int(np.ceil(np.log2(len(x) + n)))
    y = np.fft.irfft(np.fft.rfft(x, L) * np.fft.rfft(ir, L), L)[:len(x)]
    y /= np.max(np.abs(y)) + 1e-9; return x + y * wet * np.max(np.abs(x))
mix = reverb(mus) + reverb(sfx, .6, .1)
mix = mix[:int(SR * TOTAL)]
fi = int(.25 * SR); fo = int(1.6 * SR)
mix[:fi] *= np.linspace(0, 1, fi); mix[-fo:] *= np.linspace(1, 0, fo) ** 1.4
mix = np.tanh(mix / np.max(np.abs(mix)) * 1.15) ; mix = mix / np.max(np.abs(mix)) * .89
# a touch of stereo width: delay the right channel 9 ms on the reverb-y part
r = np.roll(lp(mix, 3), int(.009 * SR)) * .25 + mix * .75
pcm = (np.column_stack([mix, r]) * 32767).astype(np.int16)
with wave.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "music.wav"), "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print("ok", len(mix) / SR)
