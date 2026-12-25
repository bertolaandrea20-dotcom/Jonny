# Sound for "Grandpa's Rocket": an original score + synthesized SFX timed to the picture (frames from
# src/videos/space/story.ts + cast.ts), mixed under the narration with the user's standard mix:
#   voice unchanged, music +3 dB, SFX -6 dB (against "naive" levels: music bed at voice -16 LU, SFX events at voice -6 LU).
# Output: audio/out/mix.wav (48 kHz stereo, exact picture length) + stems + cues.md.
# Usage: python audio/space_audio.py
import os, sys, json
import numpy as np
from scipy.signal import resample_poly
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from dsp import (SR, ns, tt, rng, dbg, lp, hp, bp, peq, pan, st, place, fades, widen, make_ir, convolve_st, integrated,
                 momentary_max, read_wav, write_wav, colored, smooth_noise, modal, phase)
import instruments as I
from scipy import signal, ndimage
def limiter(x, ceil_db=-1.2, look=0.003, rel=0.08):
    """4x-oversampled peak detection, look-ahead min filter, release one-pole, centred smoothing -> gain curve"""
    c = dbg(ceil_db)
    n = x.shape[1]
    up = np.abs(signal.resample_poly(x, 4, 1, axis=-1)).max(0)
    pk = np.pad(up, (0, max(0, 4 * n - len(up))))[: 4 * n].reshape(n, 4).max(1)
    gr = np.minimum(1.0, c / np.maximum(pk, 1e-12))
    La = max(1, ns(look))
    g1 = ndimage.minimum_filter1d(gr, 2 * La + 1, mode="nearest")
    g2 = g1.copy()
    idx = np.flatnonzero(g1 < 1.0)
    if len(idx):
        # one-pole release, run only over clusters of reduced samples (elsewhere the gain is 1)
        kr = 1 - np.exp(-1 / (rel * SR))
        gap = ns(rel * 8)
        brk = np.flatnonzero(np.diff(idx) > gap)
        starts = np.concatenate([[idx[0]], idx[brk + 1]])
        ends = np.concatenate([idx[brk], [idx[-1]]])
        for a, b_ in zip(starts, ends):
            e = min(n, b_ + gap)
            seg = g1[a:e]
            out = np.empty(len(seg))
            g = 1.0
            for k in range(len(seg)):
                g = min(seg[k], g + (1 - g) * kr)
                out[k] = g
            g2[a:e] = out
    g3 = ndimage.uniform_filter1d(g2, 2 * La + 1, mode="nearest")
    g3 = np.minimum(g3, 1.0)
    return x * g3[None, :], g3



import sfx_gen as G

FPS, TOTAL = 30, 1711
DUR = TOTAL / FPS
N = ns(DUR)
F = lambda f: f / FPS
ROOT = os.path.dirname(HERE)
OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)
CUES = []

def cue(kind, t, what):
    CUES.append((t, kind, what))

# ---------------------------------------------------------------- voice
v, sr = read_wav(os.path.join(ROOT, "voice", "voice.wav"))
v = v[0]
if sr != SR:
    v = resample_poly(v, SR // 1000, sr // 1000)
VOICE = np.zeros(N); VOICE[: min(N, len(v))] = v[:N]
WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json")))
V_LU = integrated(st(VOICE))

# ---------------------------------------------------------------- music (original, C major / A minor, 120 bpm)
Q = 0.5
m = np.zeros((2, N))
R = rng(57)
f2 = I.m2f
NOTE = {**{n: i for i, n in enumerate(["C", "C#", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"])}, "F#": 6, "G#": 8, "Db": 1}
def nm(s):
    return 12 * (int(s[-1]) + 1) + NOTE[s[:-1]]
CHORD = {"C": ["C2", "E4", "G4", "C4"], "Am": ["A1", "C4", "E4", "A3"], "F": ["F2", "A3", "C4", "F4"], "G7": ["G2", "B3", "D4", "F4"],
         "Dm": ["D2", "A3", "D4", "F4"], "E": ["E2", "Ab4", "B3", "E4"], "Fm": ["F2", "Ab3", "C4", "F4"], "Bb": ["Bb1", "D4", "F4", "Bb3"]}
# the "satellite" theme: a little rising arpeggio that turns round and comes home
THEME = [("E5", .5), ("G5", .5), ("C6", 1), ("B5", .5), ("G5", .5), ("A5", 1), ("F5", .5), ("A5", .5), ("D6", 1), ("C6", .5), ("B5", .5), ("G5", 1),
         ("E5", .5), ("G5", .5), ("C6", 1), ("D6", .5), ("E6", .5), ("D6", 1), ("B5", .5), ("G5", .5), ("C6", 2)]
THEME_CH = ["C", "F", "G7", "C"]

def put(x, t, g=1.0, p=0.0):
    x = np.asarray(x, float)
    place(m, pan(x, p) if x.ndim == 1 else x, t, g)

def melody(t0, notes, inst="horn", vel=0.6, tr=0, p=0.0, stop=None, k=1.0):
    t = t0
    for nn, b in notes:
        if stop is not None and t >= stop:
            break
        f = f2(nm(nn) + tr); d = b * Q * k
        if inst in ("horn", "tuba", "soft", "stab"):
            put(I.brass(f, d * 0.92, vel, R, inst), t, 0.5, p)
        elif inst == "glock":
            put(I.glock(f, vel, R, 1.4), t, 0.35, p)
        elif inst == "vibes":
            put(I.vibes(f, vel, R, 1.4), t, 0.4, p)
        elif inst == "musicbox":
            put(I.musicbox(f, vel, R, 1.6), t, 0.45, p)
        elif inst == "pluck":
            put(I.pluck(f, vel, R, 0.8), t, 0.5, p)
        elif inst == "fife":
            put(I.fife(f, d * 0.9, vel, R), t, 0.3, p)
        t += d
    return t

def oompah(t0, chords, vel=0.55, stop=None):
    t = t0
    for ch in chords:
        notes = CHORD[ch]
        for k in range(4):
            if stop is not None and t >= stop:
                return
            if k % 2 == 0:
                put(I.brass(f2(nm(notes[0]) + (7 if k == 2 else 0)), Q * 0.7, vel, R, "tuba"), t, 0.55, -0.1)
            else:
                for nn in notes[1:]:
                    put(I.brass(f2(nm(nn)), Q * 0.35, vel * 0.55, R, "horn"), t, 0.16, 0.15)
            t += Q

def snare_bar(t0, bars, vel=0.35, stop=None):
    for b in range(bars):
        for k, a in enumerate([1, 0, 0.6, 0, 1, 0, 0.6, 0.5]):
            t = t0 + b * 4 * Q + k * Q / 2
            if stop is not None and t >= stop:
                return
            if a:
                put(I.snare(vel * a, R, 0.25), t, 0.35, 0.2)

def roll(t0, t1, v0, v1):
    for t, vv in I.snare_roll(t0, t1, v0, v1, R):
        put(I.snare(vv, R, 0.2, buzz=True), t, 0.3, 0.2)

def pad(t0, dur, chord, vel=0.4, warm=900.0):
    put(I.pad([f2(nm(n)) for n in CHORD[chord][1:]], dur, vel, R, warm=warm), t0, 0.35)

def arps(t0, chords, inst="glock", per=2.0, vel=0.45, up=12):
    t = t0
    for ch in chords:
        pad(t, per + 0.3, ch, 0.3)
        ns_ = CHORD[ch][1:] + [CHORD[ch][2]]
        for k, nn in enumerate(ns_):
            if inst == "glock":
                put(I.glock(f2(nm(nn) + up), vel, R, 1.4), t + k * per / 4, 0.3, 0.35 * (-1) ** k)
            else:
                put(I.musicbox(f2(nm(nn) + up), vel, R, 1.6), t + k * per / 4, 0.4, 0.35 * (-1) ** k)
        t += per

def wahwah(t0, notes=("G3", "Gb3", "F3", "E3"), vel=0.7, step=0.42, last=1.1):
    for k, nn in enumerate(notes):
        d = last if k == len(notes) - 1 else step * 0.9
        put(I.brass(f2(nm(nn)), d, vel, R, "horn", fall=-4 if k == len(notes) - 1 else 0), t0 + k * step, 0.4)


# ---------------------------------------------------------------- music (original): a bouncy tinkerer's theme in F,
# grandma's music box, a church organ, a dreamy space waltz, a fanfare for the take-off
CHORD.update({"C7": ["C2", "E3", "Bb3", "G3"], "Gm": ["G1", "Bb3", "D4", "G3"], "Bbm": ["Bb1", "Db4", "F4", "Bb3"], "Dm": ["D2", "A3", "D4", "F4"],
              "A7": ["A1", "C#4", "E4", "G4"], "Em": ["E2", "G3", "B3", "E4"], "Fmaj": ["F2", "A3", "C4", "E4"]})
NOTE["C#"] = 1
TINK = [("F5", .5), ("A5", .5), ("C6", .5), ("A5", .5), ("Bb5", .5), ("G5", .5), ("E5", 1),
        ("G5", .5), ("Bb5", .5), ("D6", .5), ("Bb5", .5), ("A5", .5), ("F5", .5), ("C5", 1),
        ("F5", .5), ("A5", .5), ("C6", .5), ("D6", .5), ("C6", .5), ("A5", .5), ("Bb5", .5), ("G5", .5), ("F5", 2)]
TINK_CH = ["F", "C7", "C7", "F"]
BOX = [("A5", 1), ("C6", .5), ("A5", .5), ("F5", 1.5), ("G5", .5), ("E5", 1), ("G5", .5), ("C6", .5), ("A5", 2)]
ORGAN = ["F", "Bb", "C7", "F", "Dm", "Gm", "C7", "F"]
def organ(t0, chords, per=1.0, vel=0.5, stop=None):
    t = t0
    for ch in chords:
        if stop is not None and t >= stop:
            break
        d = min(per + 0.25, (stop - t) if stop else 99)
        put(I.pad([f2(nm(n)) for n in CHORD[ch]] + [f2(nm(CHORD[ch][1]) + 12)], d, vel, R, att=0.08, rel=0.3, warm=2200, detune=3), t, 0.4)
        t += per

# A hook (0 - 4.2): the tinkerer's theme on fife over oompah, a glock sparkle up to the Moon
oompah(0.0, TINK_CH, 0.5, stop=F(122))
melody(0.0, TINK[:14], "fife", 0.75, stop=F(95), k=0.85)
snare_bar(0.0, 2, 0.28, stop=F(95))
for k, nn in enumerate(["F5", "A5", "C6", "F6", "A6"]):
    put(I.glock(f2(nm(nn)), 0.55, R, 1.6), F(93) + k * 0.07, 0.35, 0.3 * (-1) ** k)
put(I.cymbal(0.4, R, 2.0), F(97), 0.25)
cue("music", 0.0, "A hook: tinkerer's theme (fife + oompah), glock sparkle up on 'Moon'")
# B grandma (4.2 - 6.3): music box, one dry pluck on 'dinner'
melody(F(128), BOX, "musicbox", 0.5, stop=F(186), k=0.8)
put(I.pluck(f2(nm("F3")), 0.6, R, 0.5), F(175), 0.5)
# C the garage (6.3 - 11.7): busy montage, bubbly glock on the bottles, triangle on the deck chair
oompah(F(192), ["F", "C7", "F", "C7", "Bb", "C7"], 0.5, stop=F(350))
melody(F(192), TINK, "pluck", 0.6, stop=F(262), k=0.7)
for k in range(14):
    put(I.glock(f2(nm(["C6", "F6", "A6", "G6", "E6", "C7"][k % 6])), 0.4, R, 1.0), F(267) + k * 0.13, 0.28, 0.4 * (-1) ** k)
put(I.triangle(0.6, R), F(336), 0.5)
cue("music", F(192), "C garage montage: oompah + pluck theme, bubbly glock on the bottles, triangle on 'deck chair'")
# D attempt one (11.7 - 15.7): suspense roll, a tiny stab on the hop, crash on 'cat'
roll(F(354), F(386), 0.08, 0.45)
for nn in ["F4", "A4", "C5"]:
    put(I.brass(f2(nm(nn)), 0.25, 0.6, R, "stab"), F(388), 0.25)
put(I.cymbal(0.8, R, 2.2), F(442), 0.45)
put(I.timpani(f2(nm("F2")), 0.7, R), F(442), 0.5)
# E the cat was fine / Grandpa was not (15.7 - 19.3): a vibes 'ding', a tuba sag
put(I.vibes(f2(nm("C6")), 0.5, R, 1.4), F(494), 0.4)
wahwah(F(548), ("C4", "B3", "Bb3", "A3"), 0.6, 0.12, 0.8)
cue("music", F(354), "D-E: suspense roll, stab on the hop, crash on 'cat'; vibes 'fine'; tuba sag on 'was not'")
# F the pool party (19.3 - 24.5): roll on the launch, a party polka on glock + oompah that stops dead at the splash
roll(F(580), F(600), 0.1, 0.4)
oompah(F(615), ["F", "C7", "F", "C7"], 0.55, stop=F(658))
melody(F(615), [("C6", .5), ("A5", .5), ("F5", .5), ("A5", .5), ("C6", .5), ("D6", .5), ("C6", 1), ("Bb5", .5), ("G5", .5), ("E5", .5), ("G5", .5)], "glock", 0.55, stop=F(658), k=0.6)
put(I.cymbal(0.7, R, 2.0), F(659), 0.4)
for k, nn in enumerate(["F2", "E2", "Eb2", "D2"]):
    put(I.brass(f2(nm(nn)), 0.22 if k < 3 else 0.7, 0.6, R, "tuba"), F(700) + k * 0.2, 0.5)
melody(F(713), [("C5", .5), ("F5", .5)], "pluck", 0.5)
# G the church (24.5 - 31.0): organ chords, a crash on the roof, wedding organ, a brass+glock 'ta-da' on 'best man'
organ(F(737), ORGAN[:2], 1.0, 0.35, stop=F(792))
put(I.cymbal(0.85, R, 2.4), F(794), 0.45)
organ(F(808), ORGAN, 0.9, 0.42, stop=F(898))
for nn in ["F4", "A4", "C5", "F5"]:
    put(I.brass(f2(nm(nn)), 0.9, 0.75, R, "soft"), F(900), 0.3)
melody(F(900), [("C6", .25), ("F6", .5)], "glock", 0.6)
cue("music", F(580), "F-G: launch roll, party polka cut dead by the splash, tuba bloop; organ, crash on the roof, wedding organ, ta-da on 'best man'")
# H four, five and six (31.0 - 35.0): silence for the booms; one low pluck under 'we don't talk about those'
put(I.pluck(f2(nm("D2")), 0.6, R, 1.6, bright=0.2), F(1004), 0.5)
# I the doctor (35.0 - 38.2): tiptoe pizzicato, vibes on 'glue'
for k, nn in enumerate(["F4", "A4", "C5", "A4", "G4", "Bb4", "D5", "Bb4"] * 2):
    if F(1053) + k * 0.25 >= F(1124):
        break
    put(I.pluck(f2(nm(nn)), 0.45, R, 0.4), F(1053) + k * 0.25, 0.35, 0.3 * (-1) ** k)
put(I.vibes(f2(nm("F5")), 0.5, R, 1.8), F(1124), 0.4)
# J attempt seven (38.2 - 42.5): a long rising roll and climbing arps, then the theme as a fanfare on 'worked'
roll(F(1150), F(1240), 0.05, 0.6)
arps(F(1150), ["F", "Bb", "C7", "Dm"], "glock", per=1.4, vel=0.35)
put(I.cymbal(0.9, R, 2.6), F(1242), 0.5)
put(I.timpani(f2(nm("F2")), 0.85, R), F(1242), 0.55)
oompah(F(1244), TINK_CH, 0.62, stop=F(1290))
melody(F(1244), TINK[:7], "horn", 0.85, stop=F(1290), k=0.75)
cue("music", F(1150), "J: rising roll + climbing glock arps, cymbal + timpani + horn fanfare on 'worked'")
# K the Moon (42.5 - 48.9): a slow dreamy version of the theme on vibes over pads, a music-box twinkle on 'slippers'
for k, ch in enumerate(["F", "Dm", "Bb", "C7", "F", "Dm"]):
    pad(F(1292) + k * 1.0, 1.25, ch, 0.3, 700)
melody(F(1292), TINK[:14], "vibes", 0.5, stop=F(1400), k=1.35)
for k, nn in enumerate(["C7", "A6", "F6"]):
    put(I.musicbox(f2(nm(nn)), 0.5, R, 1.4), F(1379) + k * 0.12, 0.35)
melody(F(1432), [("F5", .5), ("A5", .5), ("C6", 1.5)], "horn", 0.7)
# L the kitchen (48.9 - 52.7): a ticking pizz; a minor stab on 'gas'
for k in range(14):
    if F(1470) + k * 0.25 >= F(1552):
        break
    put(I.pluck(f2(nm(["C5", "G4"][k % 2])), 0.35, R, 0.3, bright=0.7), F(1470) + k * 0.25, 0.3, 0.3 * (-1) ** k)
for nn in ["Db4", "F4", "Ab4", "C5"]:
    put(I.brass(f2(nm(nn)), 0.6, 0.8, R, "stab"), F(1553), 0.3)
put(I.timpani(f2(nm("C2")), 0.6, R), F(1553), 0.45)
# M he had not (52.7 - 54.2): silence, a falling tuba
wahwah(F(1598), ("E3", "Eb3", "D3", "Db3"), 0.55, 0.14, 0.9)
# N the house takes off (54.2 - end): the theme in full, cymbals, button chord
put(I.cymbal(0.9, R, 2.6), F(1640), 0.5)
put(I.timpani(f2(nm("F2")), 0.85, R), F(1640), 0.55)
oompah(F(1642), TINK_CH, 0.65, stop=F(1700))
melody(F(1642), TINK, "horn", 0.85, stop=F(1698), k=0.62)
snare_bar(F(1642), 2, 0.38, stop=F(1698))
for nn in ["F2", "C4", "F4", "A4", "C5"]:
    put(I.brass(f2(nm(nn)), 0.5, 0.85, R, "stab"), F(1699), 0.3)
cue("music", F(1292), "K-N: dreamy vibes on the Moon, music-box twinkle on 'slippers'; ticking pizz, stab on 'gas'; falling tuba; full theme as the house takes off")
m = fades(m, 0.0, 0.5)
m = m + 0.2 * convolve_st(m, make_ir(1.8, 4))[:, :N]
# ---------------------------------------------------------------- SFX
s_ev = np.zeros((2, N))
s_bed = np.zeros((2, N))
r = rng(61)
def ev(x, t, g=1.0, p=0.0, kind="sfx", what=""):
    x = np.asarray(x, float)
    place(s_ev, pan(x, p) if x.ndim == 1 else x, t, g)
    if what:
        cue(kind, t, what)

def span_env(a, b, fin=0.4, fout=0.4):
    e = np.zeros(N); i0, i1 = ns(a), min(N, ns(b))
    e[i0:i1] = 1.0
    k = ns(fin); e[i0:i0 + k] *= np.linspace(0, 1, k)[: len(e[i0:i0 + k])]
    k = min(ns(fout), i1 - i0); e[i1 - k:i1] *= np.linspace(1, 0, k)
    return e

def beep(f=1000.0, d=0.22, harm=0.25):
    t_ = tt(d)
    x = np.sin(2 * np.pi * f * t_) + harm * np.sin(2 * np.pi * 2 * f * t_) + 0.1 * np.sign(np.sin(2 * np.pi * f * t_))
    return x * np.clip(t_ / 0.006, 0, 1) * np.clip((d - t_) / 0.01, 0, 1) * 0.5

def beeps(a, b, f=1000.0, per=0.6, g=0.5, radio=False, p=0.0):
    t = a
    while t < b:
        x = beep(f)
        if radio:
            x = bp(x + 0.3 * r.standard_normal(len(x)) * 0.2, 600, 2800, 2)
        ev(x, t, g, p); t += per

def roar(dur, r_, lo=60.0, cut=500.0, crackle=0.4):
    n = ns(dur); t_ = np.arange(n) / SR
    body = lp(colored(n, r_, -1.0), cut, 2) * 2.5
    rum = np.sin(2 * np.pi * lo * t_ + 3 * smooth_noise(n, r_, 4)) * 0.4
    cr = hp(r_.standard_normal(n), 1500) * (r_.random(n) < 0.004) * 3 * crackle
    mod = 0.75 + 0.25 * smooth_noise(n, r_, 7)
    return (body + rum + lp(cr, 6000)) * mod

def boom(r_, size=1.0):
    d = 2.6 * size; n = ns(d); t_ = np.arange(n) / SR
    low = np.sin(phase(np.linspace(70, 28, n))) * np.exp(-t_ / (0.5 * size)) * 1.4
    nz = lp(r_.standard_normal(n), 1800, 2) * np.exp(-t_ / (0.35 * size)) * 1.6
    tail = lp(colored(n, r_, -1.5), 400) * np.exp(-t_ / (1.0 * size)) * 1.5
    return low + nz + tail

def slide_whistle(d, f0, f1, r_):
    n = ns(d); fr = np.geomspace(f0, f1, n) * (1 + 0.01 * np.sin(2 * np.pi * 6 * np.arange(n) / SR))
    x = np.sin(phase(fr)) + 0.15 * bp(r_.standard_normal(n), 800, 4000, 1)
    return x * np.clip(np.arange(n) / ns(0.04), 0, 1) * np.clip((n - np.arange(n)) / ns(0.06), 0, 1) * 0.35

def sizzle(d, r_):
    n = ns(d); x = hp(r_.standard_normal(n), 2500) * (0.5 + 0.5 * smooth_noise(n, r_, 20)) + bp(r_.standard_normal(n), 300, 1200, 1) * 0.6
    return x * np.linspace(0.2, 1, n)

def bonk(r_):
    return modal(0.35, [(520, 1.0, 0.09), (1310, 0.5, 0.05), (2240, 0.3, 0.02)], r_) * 0.9

def plop(r_):
    return modal(0.25, [(180, 1.0, 0.06), (420, 0.4, 0.03)], r_) + lp(r_.standard_normal(ns(0.25)), 900) * np.exp(-tt(0.25) / 0.02) * 0.5

def paper_slap(r_):
    n = ns(0.18); return bp(r_.standard_normal(n), 900, 7000, 2) * np.exp(-tt(0.18) / 0.03) * 1.3

def rustle(d, r_):
    n = ns(d); return bp(r_.standard_normal(n), 1500, 7000, 2) * (r_.random(n) < 0.15) * np.exp(-np.arange(n) / ns(d / 2)) * 1.5

def arf(r_, base=520):
    d = 0.16; n = ns(d); t_ = np.arange(n) / SR
    f0 = base * np.interp(t_, [0, 0.04, d], [0.9, 1.25, 0.8])
    forms = G.vowel_track(n, [(0, "a"), (d, "U")])
    amp = np.clip(t_ / 0.01, 0, 1) * np.clip((d - t_) / 0.03, 0, 1)
    return G.vox(f0, forms, amp, r_, 1.35, tilt=1.0, breath=0.4)

def laugh(r_, base=120, k=6):
    out = []
    for i in range(k):
        d = 0.12; n = ns(d + 0.06); t_ = np.arange(n) / SR
        f0 = base * (1.35 - 0.05 * i) * np.interp(t_, [0, d], [1.05, 0.92])
        forms = G.vowel_track(n, [(0, "a"), (d, "A")])
        amp = np.clip((t_ - 0.025) / 0.012, 0, 1) * np.clip((d - t_) / 0.02, 0, 1)
        y = G.vox(f0, forms, amp, r_, 1.0, tilt=1.05, breath=0.3) + bp(r_.standard_normal(n), 800, 4000, 1) * np.exp(-t_ / 0.02) * 0.3
        out.append(y)
    return np.concatenate(out)

def static(d, r_):
    n = ns(d); return bp(r_.standard_normal(n), 400, 5000, 1) * (0.5 + 0.5 * smooth_noise(n, r_, 3)) * 0.12


def snore(r_, d=1.4, f=180.0, whistle=1600.0):
    n = ns(d); t_ = np.arange(n) / SR
    env = np.sin(np.pi * np.clip(t_ / d, 0, 1)) ** 2
    x = lp(colored(n, r_, -1.0), 700) * 1.6 * (0.6 + 0.4 * np.sin(2 * np.pi * f / 6 * t_)) * env
    w = np.sin(phase(np.linspace(whistle, whistle * 1.3, n))) * 0.12 * np.clip((t_ - d * 0.55) / (d * 0.3), 0, 1) * np.clip((d - t_) / (d * 0.15), 0, 1)
    return x + w

def chew(r_, d=0.12):
    n = ns(d); return bp(r_.standard_normal(n), 1500, 6000, 2) * (r_.random(n) < 0.25) * np.exp(-np.arange(n) / ns(0.04)) * 0.9

def scribble(d, r_):
    n = ns(d); t_ = np.arange(n) / SR
    return bp(r_.standard_normal(n), 2500, 8000, 2) * (0.4 + 0.6 * np.abs(np.sin(2 * np.pi * 7 * t_))) * 0.35

def bell_ring(d, r_, f=1850.0):
    n = ns(d); t_ = np.arange(n) / SR
    hit = (np.sin(2 * np.pi * 22 * t_) > 0).astype(float)
    tone = np.sin(2 * np.pi * f * t_) + 0.6 * np.sin(2 * np.pi * f * 2.76 * t_) + 0.3 * np.sin(2 * np.pi * f * 5.4 * t_)
    return lp(hit, 600) * tone * 0.35 * np.clip((d - t_) / 0.05, 0, 1)

def buzz(d, r_):
    n = ns(d); t_ = np.arange(n) / SR
    fr = 210 * (1 + 0.08 * smooth_noise(n, r_, 3))
    return lp(np.sign(np.sin(phase(fr))) * (0.6 + 0.4 * smooth_noise(n, r_, 5)), 2500) * 0.15

def chime_coin(r_):
    return modal(0.9, [(2100, 1.0, 0.5), (3150, 0.6, 0.35), (5200, 0.4, 0.2)], r_) * 0.6

def engine(d, r_, f0=38.0):
    n = ns(d); t_ = np.arange(n) / SR
    fr = f0 * (1 + 0.05 * smooth_noise(n, r_, 2))
    return lp(np.sign(np.sin(phase(fr))) * 0.5 + lp(colored(n, r_, -1.0), 300) * 1.5, 500)

# beds: square murmur and breeze, chamber room tone, river at the gorge, studio hush, evening birds, night crickets
def meow(r_, f0=620, d=0.55, angry=False):
    n = ns(d); t_ = np.arange(n) / SR
    fr = f0 * np.interp(t_, [0, d * 0.35, d], [0.8, 1.45, 0.75]) * (1 + 0.02 * np.sin(2 * np.pi * 7 * t_))
    ph = phase(fr)
    x = sum(np.sin(k * ph) / k ** 0.8 for k in range(1, 8))
    x = bp(x, 700, 3200, 2) + 0.3 * bp(x, 1800, 2600, 2)
    if angry:
        x += 0.3 * hp(r_.standard_normal(n), 2500) * np.clip(t_ / 0.05, 0, 1)
    return x * np.clip(t_ / 0.03, 0, 1) * np.clip((d - t_) / 0.12, 0, 1) * 0.5
def fizz(d, r_, level=1.0):
    n = ns(d); x = hp(r_.standard_normal(n), 2500) * 0.6 + bp(r_.standard_normal(n), 600, 2400, 2) * 0.5
    pops = np.zeros(n); idx = r_.integers(0, n, int(d * 300)); pops[idx] = r_.uniform(-1, 1, len(idx))
    x += bp(pops, 1500, 6000, 2) * 2
    return x * level * np.clip(np.arange(n) / ns(0.05), 0, 1)
def slosh(d, r_):
    return G.water_bed(d, r_, close=1.0, slosh_rate=4.0)

# beds: suburban birds and breeze, garage hush, party chatter, church hush, space hush, kitchen clock
place(s_bed, st(G.bird_chirps(F(352), r, 0.6)) * 0.6, 0.0)
place(s_bed, st(G.breeze(F(735), r, 0.5)) * 0.7, 0.0)
place(s_bed, st(G.bird_chirps(F(735 - 470), r, 0.5)) * 0.5, F(470))
place(s_bed, widen(G.babble(F(660 - 640), r, 150, 1.1, rate=5.0), r) * 0.6, F(640))
place(s_bed, widen(G.babble(F(929 - 805), r, 140, 0.9, rate=3.5, active=0.4), r) * 0.25, F(805))
place(s_bed, st(G.bird_chirps(F(1275 - 929), r, 0.5)) * 0.5, F(929))
place(s_bed, st(G.breeze(F(1275 - 1146), r, 0.8)) * 0.6, F(1146))
for k in range(int(F(1582 - 1467) / 0.5)):
    place(s_bed, st(G.clink(r, 2600 if k % 2 else 2200, 0.03, 0.5)) * 0.35, F(1467) + k * 0.5)
place(s_bed, st(G.breeze(F(TOTAL - 1626), r, 1.0)) * 0.7, F(1626))
cue("bed", 0, "beds: birds + breeze outside, party chatter, church hush, kitchen clock tick")
# 1-2: Moon shimmer, rocking chair creak, knitting clicks
ev(G.creak(F(190 - 125), r, 60, 90, scale=0.6), F(125), 0.35, what="rocking chair creaks")
for k in range(10):
    ev(G.clink(r, 3600, 0.03, 0.6), F(130) + k * 0.19, 0.25, 0.2, what="knitting needles" if k == 0 else "")
# 3: hammering, bottles fizz, deck chair
for tt_ in [6.507, 6.956, 7.405, 7.854, 8.302]:
    ev(G.hammer_hit(r, 0.8), tt_, 0.7, -0.2, what="hammer on the rocket" if tt_ < 6.6 else "")
ev(G.bubbles(F(320 - 251), r, 18, 400, 2200), F(251), 0.6, what="soda bubbles")
ev(G.creak(0.5, r, 90, 140, scale=0.5), F(322), 0.5, what="deck chair creak as he sits")
# 4: attempt one
ev(G.rattle(F(388 - 376), r, 60), F(376), 0.6, what="rocket shakes")
ev(fizz(F(430 - 382), r), F(382), 0.8, what="fizz blast")
ev(slide_whistle(F(410 - 388), 500, 1400, r), F(388), 0.5, what="slide whistle up and down: the hop")
ev(slide_whistle(F(440 - 410), 1400, 400, r), F(410), 0.5)
ev(meow(r, 700, 0.35), F(426), 0.5, what="the cat looks up: mew")
ev(boom(r, 0.5), F(442), 0.8, what="rocket lands on the cat: thud + bonk")
ev(bonk(r), F(442), 0.6)
ev(meow(r, 560, 0.7, True), F(444), 0.7, what="squashed yowl")
# 5: the cat pops back; Grandpa groans
ev(plop(r), F(494), 0.8, what="cat pops back into shape")
ev(meow(r, 520, 0.45, True), F(502), 0.5, what="offended mrrow")
ev(G.oof(r, "oof"), F(549), 0.7, what="Grandpa groans")
# 6: attempt two, the pool party
ev(G.rattle(F(605 - 584), r, 60), F(584), 0.6)
ev(fizz(F(655 - 600), r), F(600), 0.8, what="fizz blast over the fence")
ev(G.whoosh(1.0, r, 0.6, 400, 3000), F(630), 0.5)
ev(laugh(r, 170, 5), F(645), 0.5, 0.3, what="party laughter")
ev(G.splash_big(r), F(659), 1.0, what="SPLASH into the pool")
ev(G.whoa(r), F(663), 0.6, -0.3, what="guests gasp"); ev(G.whoa(r), F(665), 0.5, 0.3)
ev(G.bubbles(1.0, r, 20, 300, 1600), F(672), 0.5, what="Grandpa bubbles up")
# 7: the church roof
ev(G.whoosh(1.6, r, 0.8, 300, 2500), F(745), 0.7, what="falling whoosh")
ev(fizz(F(794 - 740), r, 0.6), F(740), 0.5)
ev(G.wood_crack(r), F(794), 1.0, what="CRASH through the church roof")
ev(G.timber_tear(r, 0.9), F(795), 0.7)
ev(G.rattle(1.2, r, 70, heavy=True), F(797), 0.7, what="tiles rain down")
# 8: the wedding
ev(G.rattle(F(828 - 806), r, 30), F(806), 0.5)
ev(boom(r, 0.8), F(828), 0.9, what="lands in the aisle")
ev(G.whoa(r), F(831), 0.7, 0.3, what="wedding guests gasp"); ev(G.whoa(r), F(833), 0.6, -0.3)
ev(G.applause(1.6, r, 20), F(902), 0.5, what="applause for the best man")
# 9: four, five and six
for f_, s_ in [(944, 1.0), (951, 1.1), (967, 1.4)]:
    ev(boom(r, s_), F(f_), 1.0, what="boom (attempts four, five, six)" if f_ == 944 else "")
ev(G.rattle(1.0, r, 30), F(970), 0.4)
ev(G.creak(F(1040 - 1000), r, 60, 90, scale=0.5), F(1000), 0.3, what="rocking chair, deadpan")
# 10: the X-ray
ev(paper_slap(r), F(1057), 0.6, what="X-ray flaps")
# 11: attempt seven
ev(G.rattle(F(1242 - 1178), r, 40, heavy=True), F(1178), 0.7, what="every bottle shaken")
ev(slosh(F(1242 - 1180), r), F(1180), 0.5)
ev(G.bubbles(F(1242 - 1190), r, 40, 500, 3000), F(1190), 0.5)
ev(boom(r, 1.3), F(1242), 1.0, what="LAUNCH: boom + huge fizz roar")
ev(roar(F(1275 - 1242) + 0.6, r, 80, 900, 0.3), F(1242), 0.8)
ev(fizz(F(1275 - 1242) + 0.6, r, 1.2), F(1242), 0.7)
# 12: the Moon
ev(G.whoosh(0.8, r, 0.3, 200, 1200), F(1270), 0.3)
ev(np.sin(phase(np.linspace(90, 40, ns(0.4)))) * np.exp(-tt(0.4) / 0.12), F(1276), 0.5, what="soft crunch landing on the Moon")
for k in range(3):
    ev(G.stroll_step(r, 0.8), F(1381) + k * 0.28, 0.35, what="slipper shuffles" if k == 0 else "")
for k in range(7):
    ev(beep(1200 + 150 * (k % 3), 0.09, 0.1), F(1404) + k * 0.14, 0.25, what="dials home" if k == 0 else "")
# 13: the kitchen phone, the gas
ev(lp(hp(G.babble(F(1508 - 1470), r, 130, 1.1, rate=5.5, active=0.95), 700), 2800) * 1.2, F(1470), 0.6, what="Grandpa's tinny voice in the phone")
ev(lp(sizzle(F(1582 - 1545), r), 3000), F(1545), 0.6, what="gas burner hiss")
# 14: gulp
ev(plop(r), F(1600), 0.5, what="gulp")
# 15: the house takes off
ev(boom(r, 1.6), F(1640), 1.0, what="KABOOM: the house takes off")
ev(roar(F(TOTAL - 1636), r, 60, 700, 0.6), F(1636), 0.9, what="flames roar")
ev(G.creak(1.6, r, 40, 70, scale=1.2), F(1644), 0.6, what="the house groans")
ev(G.rattle(1.5, r, 40, heavy=True), F(1646), 0.5)
# soft whooshes on cuts
for f_ in [95, 125, 190, 251, 320, 352, 428, 470, 527, 578, 642, 700, 735, 805, 860, 929, 996, 1051, 1108, 1146, 1238, 1275, 1352, 1402, 1467, 1545, 1582, 1626]:
    ev(G.whoosh(0.6, r, 0.5), F(f_) - 0.28, 0.25)
cue("sfx", 0, "soft whooshes on cuts")
for f_ in [442, 661, 794, 830, 1242, 1640]:
    ev(np.sin(phase(np.linspace(80, 45, ns(0.25)))) * np.exp(-tt(0.25) / 0.07), F(f_), 0.4)
cue("sfx", 0, "low thumps under the camera kicks")
# ---------------------------------------------------------------- mix: voice unchanged, music +3 dB, SFX -6 dB
def lu(x):
    v_ = integrated(x)
    return v_ if np.isfinite(v_) else -70.0
music = m * dbg((V_LU - 16.0) - lu(m)) * dbg(3.0)
sfx = s_ev * dbg((V_LU - 6.0) - momentary_max(s_ev)) * dbg(-6.0)
sfx += s_bed * dbg((V_LU - 20.0) - lu(s_bed)) * dbg(-6.0)
# duck the music 3 dB under speech (word spans from words.json)
duck = np.ones(N)
for w in WORDS:
    a, b = ns(w["start"] - 0.08), ns(w["end"] + 0.15)
    duck[max(0, a):min(N, b)] = dbg(-3.0)
k = ns(0.12)
duck = np.convolve(duck, np.ones(k) / k, mode="same")
music = music * duck
mix = st(VOICE) + music + sfx
# master: whole mix to -16 LUFS (stems keep their balance), true-peak limiter at -1.2 dBTP
G_M = dbg(-16.0 - integrated(mix))
mix, gr = limiter(mix * G_M)
print(f"master gain {20*np.log10(G_M):+.1f} dB, limiter max reduction {20*np.log10(gr.min()):.1f} dB")
mix = fades(mix, 0.0, 0.3)
write_wav(os.path.join(OUT, "mix.wav"), mix)
write_wav(os.path.join(OUT, "stem_voice.wav"), st(VOICE) * G_M)
write_wav(os.path.join(OUT, "stem_music.wav"), music * G_M)
write_wav(os.path.join(OUT, "stem_sfx.wav"), sfx * G_M)
with open(os.path.join(OUT, "cues.md"), "w") as fh:
    fh.write("# Sound cues — Grandpa's Rocket\n\nMix: voice unchanged, music +3 dB (whole mix then mastered to -16 LUFS / -1.2 dBTP) (bed at voice -16 LU before the +3), SFX -6 dB, music ducked 3 dB under speech.\n\n")
    for t, kind, what in sorted(CUES):
        fh.write(f"- {t:6.2f} s (f{round(t*FPS)}) [{kind}] {what}\n")
print(f"voice {V_LU:.1f} LUFS, music {lu(music):.1f}, sfx {lu(sfx):.1f}, mix {lu(mix):.1f}; {mix.shape[1]/SR:.3f} s")
