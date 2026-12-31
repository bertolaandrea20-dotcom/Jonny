# Sound for "Mayor Biscuit": an original score + synthesized SFX timed to the picture (frames from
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

FPS, TOTAL = 30, 1685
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


# ---------------------------------------------------------------- music (original): a pompous little civic march,
# a lullaby for the meetings, a galop for the wheel, a spy bass for the ending
CHORD.update({"Em": ["E2", "G3", "B3", "E4"], "D7": ["D2", "F#3", "C4", "A3"], "A7": ["A1", "C#4", "E4", "G4"]})
NOTE["C#"] = 1
CIVIC = [("C5", 1), ("E5", .5), ("G5", .5), ("C6", 1), ("G5", 1), ("A5", .5), ("G5", .5), ("F5", .5), ("E5", .5), ("D5", 2),
         ("D5", 1), ("F5", .5), ("A5", .5), ("D6", 1), ("B5", 1), ("C6", .5), ("B5", .5), ("A5", .5), ("B5", .5), ("C6", 2)]
CIVIC_CH = ["C", "G7", "G7", "C"]
LULL = [("E5", 1.5), ("G5", .5), ("E5", 1), ("C5", 2), ("D5", 1.5), ("F5", .5), ("D5", 1), ("B4", 2)]

def squeak(r_, f0=2200, d=0.13, up=1.25):
    n = ns(d); t_ = np.arange(n) / SR
    fr = f0 * np.interp(t_, [0, d * 0.4, d], [0.9, up, 1.0]) * (1 + 0.03 * np.sin(2 * np.pi * 28 * t_))
    x = np.sin(phase(fr)) + 0.3 * np.sin(phase(2 * fr)) + 0.05 * hp(r_.standard_normal(n), 3000)
    return x * np.clip(t_ / 0.008, 0, 1) * np.clip((d - t_) / 0.03, 0, 1) * 0.45

# A hook (0 - 5.3): civic march on horns, cymbal + glock on 'hamster', a tuba sag on 'By accident'
oompah(0.0, CIVIC_CH, 0.55, stop=F(120))
melody(0.0, CIVIC[:10], "horn", 0.75, stop=F(120))
snare_bar(0.0, 2, 0.32, stop=F(118))
put(I.cymbal(0.6, R, 2.0), F(76), 0.4)
melody(F(77), [("C6", .5), ("G6", 1)], "glock", 0.6)
wahwah(F(124), ("E3", "Eb3", "D3", "Db3"), 0.65, 0.12, 0.7)
put(I.cymbal(0.6, R, 2.2), F(160), 0.35)
cue("music", 0.0, "A hook: civic march on horns + oompah, cymbal/glock on 'hamster', tuba sag on 'By accident'")
# B the ballot (5.3 - 11.2): sneaky pizzicato, triangle on 'joke', a stab when the box bursts, then a frantic oompah
t0 = F(164)
for k, nn in enumerate(["C4", "E4", "G4", "E4", "F4", "A4", "G4", "E4"] * 3):
    if t0 + k * 0.25 >= F(236):
        break
    put(I.pluck(f2(nm(nn)), 0.5, R, 0.4), t0 + k * 0.25, 0.4, 0.3 * (-1) ** k)
put(I.triangle(0.6, R), F(237), 0.5)
for nn in ["C4", "E4", "G4", "C5"]:
    put(I.brass(f2(nm(nn)), 0.6, 0.85, R, "stab"), F(271), 0.33)
put(I.cymbal(0.7, R, 2.0), F(271), 0.4)
oompah(F(285), ["C", "F", "G7", "C"], 0.6, stop=F(335))
melody(F(285), CIVIC[:8], "horn", 0.7, stop=F(335), k=0.7)
cue("music", t0, "B ballot: sneaky pizzicato, triangle on 'joke', stab + cymbal on the burst, frantic oompah")
# C took office (11.2 - 13.7): a little fanfare
melody(F(339), [("G4", .5), ("C5", .5), ("E5", .5), ("G5", 1.5), ("E5", .5), ("G5", 2)], "horn", 0.8)
pad(F(339), 2.4, "C", 0.35)
put(I.cymbal(0.5, R, 2.0), F(360), 0.3)
cue("music", F(339), "C took office: fanfare")
# D asleep (13.7 - 19.2): a lullaby on music box, restarted with a glock 'ding' on each 'And'
for t0, stop in [(F(414), F(487)), (F(491), F(535)), (F(539), F(575))]:
    melody(t0, LULL, "musicbox", 0.5, stop=stop, k=0.9)
    pad(t0, (stop - t0) + 0.3, "C", 0.25, 600)
for f_ in [489, 537]:
    put(I.glock(f2(nm("C7")), 0.5, R, 1.4), F(f_), 0.35)
cue("music", F(414), "D lullaby on music box; glock ding on each 'And'")
# E nothing happened (19.2 - 25.0): a lazy tuba walk + plucks, a descending vibes 'nothing' on built / broken / wasted
t0 = F(580)
for k in range(12):
    tb = t0 + k * 0.5
    put(I.brass(f2(nm(["C2", "G2", "A2", "E2"][k % 4])), 0.3, 0.45, R, "tuba"), tb, 0.45)
    if k % 2:
        put(I.pluck(f2(nm(["E4", "G4", "C5"][k % 3])), 0.35, R, 0.5), tb, 0.3, 0.3)
for f_ in [642, 676, 717]:
    melody(F(f_), [("G5", .4), ("E5", .4), ("C5", .8)], "vibes", 0.45)
cue("music", t0, "E lazy tuba walk, vibes 'nothing' figure on built / broken / wasted")
# F taxes (25.0 - 26.9): a cash 'ding' and a fanfare on 'half'
melody(F(783), [("C5", .5), ("E5", .5), ("G5", .5), ("C6", 1.5)], "horn", 0.8)
put(I.cymbal(0.55, R, 1.8), F(783), 0.35)
# G the rival (26.9 - 28.4): angry minor oompah
oompah(F(808), ["Am", "E", "Am", "E"], 0.55, stop=F(852))
# H the debate (28.4 - 35.2): roll, a crash on the bite, plucks while he stuffs, a galop on the wheel
roll(F(856), F(892), 0.1, 0.5)
put(I.cymbal(0.85, R, 2.4), F(893), 0.5)
for nn in ["Db4", "F4", "Ab4", "C5"]:
    put(I.brass(f2(nm(nn)), 0.5, 0.8, R, "stab"), F(893), 0.3)
for k in range(14):
    put(I.pluck(f2(nm(["G4", "A4", "B4", "C5", "D5", "E5", "F5"][k % 7])), 0.45, R, 0.35), F(928) + k * 0.085 * 3, 0.35, 0.3 * (-1) ** k)
t0 = F(986)
gal = [("C5", .5), ("E5", .5), ("G5", .5), ("E5", .5), ("F5", .5), ("A5", .5), ("G5", .5), ("E5", .5)] * 3
melody(t0, gal, "horn", 0.75, stop=F(1055), k=0.62)
for k in range(18):
    tb = t0 + k * 0.31
    if tb >= F(1055):
        break
    put(I.brass(f2(nm(["C2", "G2"][k % 2])), 0.15, 0.55, R, "tuba"), tb, 0.5)
    put(I.snare(0.4, R, 0.2), tb + 0.155, 0.3, 0.2)
cue("music", F(856), "H debate: roll, crash + stab on the bite, rising plucks while he stuffs, a galop on the wheel")
# I re-elected (35.2 - 38.1): the civic march in full
oompah(F(1059), CIVIC_CH, 0.65, stop=F(1140))
melody(F(1059), CIVIC, "horn", 0.85, stop=F(1140), k=0.8)
snare_bar(F(1059), 2, 0.38, stop=F(1140))
put(I.cymbal(0.7, R, 2.4), F(1117), 0.45)
# J critics (38.1 - 43.3): minor stabs; at 'He didn't call them anything' the music drops to one vibes note
for f_ in [1142, 1156, 1175]:
    for nn in ["A3", "C4", "Eb4"]:
        put(I.brass(f2(nm(nn)), 0.35, 0.6, R, "stab"), F(f_), 0.25)
put(I.vibes(f2(nm("E5")), 0.4, R, 2.4), F(1196), 0.35)
# K evening (43.3 - 47.5): the theme gently on vibes over warm pads, a boing on 'round'
for k, ch in enumerate(["F", "C", "Dm", "G7"]):
    pad(F(1300) + k * 1.0, 1.2, ch, 0.32)
melody(F(1300), CIVIC[:10], "vibes", 0.5, stop=F(1398), k=0.9)
put(I.timpani(f2(nm("C2")), 0.6, R), F(1400), 0.45)
# L seeds (47.5 - 51.0): the march, bright, glock sparkles in the seed rain
oompah(F(1427), CIVIC_CH, 0.6, stop=F(1528))
melody(F(1427), CIVIC, "horn", 0.8, stop=F(1528), k=0.75)
for k in range(10):
    put(I.glock(f2(nm(["C6", "E6", "G6", "C7"][k % 4])), 0.35, R, 1.2), F(1487) + k * 0.2, 0.25, 0.4 * (-1) ** k)
put(I.cymbal(0.7, R, 2.4), F(1487), 0.45)
cue("music", F(1059), "I-L: civic march in full; critics' stabs; evening vibes; boing on 'round'; march + sparkles for the seeds")
# M the capital (51.0 - end): a spy bass walk in A minor, suspense pad, a sting on 'brother'
t0 = F(1534)
walk = ["A1", "C2", "E2", "G2", "A2", "G2", "E2", "C2"]
for k in range(40):
    tb = t0 + k * 0.25
    if tb >= F(1678):
        break
    put(I.pluck(f2(nm(walk[k % 8])), 0.6, R, 0.5, bright=0.3), tb, 0.55, -0.1)
put(I.pad([f2(nm("A2")), f2(nm("E3")), f2(nm("Bb3"))], F(1680 - 1534), 0.25, R, warm=500), t0, 0.3)
for nn in ["A3", "C4", "E4", "G#4"]:
    put(I.brass(f2(nm(nn)), 1.2, 0.7, R, "soft"), F(1651), 0.28)
put(I.timpani(f2(nm("A1")), 0.7, R), F(1651), 0.5)
put(I.vibes(f2(nm("A4")), 0.4, R, 2.0), F(1676), 0.35)
cue("music", t0, "M spy bass walk + suspense pad, sting on 'brother'")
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
place(s_bed, widen(G.babble(F(160), r, 140, 1.0), r) * 0.5, 0.0)
place(s_bed, st(G.breeze(F(337 - 160), r, 0.6)), F(160))
place(s_bed, st(G.water_bed(F(674 - 640), r, close=0.4, slosh_rate=0.5)) * 0.9, F(640))
place(s_bed, st(G.bird_chirps(F(750 - 640), r, 0.5)) * 0.5, F(640))
place(s_bed, widen(G.babble(F(880 - 750), r, 150, 1.0), r) * 0.4, F(750))
place(s_bed, widen(G.babble(F(1057 - 853), r, 130, 0.8), r) * 0.15, F(853))
place(s_bed, widen(G.babble(F(1258 - 1057), r, 145, 1.0), r) * 0.45, F(1057))
place(s_bed, st(G.breeze(F(1425 - 1298), r, 0.9)) * 0.8, F(1298))
place(s_bed, st(G.bird_chirps(F(1530 - 1298), r, 0.3)) * 0.4, F(1298))
place(s_bed, st(G.crickets(F(TOTAL - 1530), r)) * 0.6, F(1530))
cue("bed", 0, "beds: square murmur, breeze, river + birds at the gorge, studio hush, evening birds, night crickets")
# 1-2: the cheer, the squeak, chewing
ev(G.applause(2.6, r, 30), 0.1, 0.7, what="crowd applause + cheers")
for k in range(5):
    ev(G.hurrah(r, 130 + 20 * k, 1.0), 0.2 + 0.35 * k, 0.45, r.uniform(-0.6, 0.6))
ev(squeak(r), F(80), 0.8, what="Biscuit squeaks on 'hamster'")
for k in range(10):
    ev(chew(r), F(126) + k * 0.13, 0.5)
ev(G.whoosh(1.0, r, 0.5), F(160) - 0.5, 0.6, what="flash whoosh")
# 3: pencil, a snicker
ev(scribble(F(236 - 176), r), F(176), 0.8, what="pencil scribble")
ev(G.whoa(r), F(240), 0.3)
# 4: the box bursts
ev(G.whoosh(0.8, r, 0.6, 500, 4000), F(268), 0.7)
ev(rustle(2.0, r) * 1.2, F(271), 1.0, what="ballots burst out of the box")
ev(rustle(2.0, r), F(285), 0.8)
ev(G.whoa(r), F(274), 0.6, 0.3); ev(G.whoa(r), F(277), 0.5, -0.3)
# 5: took office
ev(G.applause(2.2, r, 10), F(345), 0.6, what="council applause")
ev(squeak(r, 2400), F(390), 0.6)
# 6: snores, coffee, the clock spinning
for k in range(4):
    ev(snore(r, 1.3, 180, 2600), F(418) + k * 1.4, 0.5, what="Biscuit snores" if k == 0 else "")
for k in range(2):
    ev(G.clink(r), F(492) + 0.6 * k, 0.4)
for k in range(20):
    ev(G.clink(r, 2600, 0.05), F(537) + 1.3 * (1 - (1 - k / 20) ** 0.5), 0.3)
ev(G.whoosh(0.9, r, 0.5, 300, 1500), F(548), 0.5, what="clock spins: ticks + whoosh")
ev(snore(r, 1.0, 120, 0), F(545), 0.4); ev(snore(r, 1.1, 100, 0), F(556), 0.35, 0.3)
# 7: paper stacks thud
for k in range(10):
    ev(paper_slap(r), F(584) + k * 0.17, 0.5, r.uniform(-0.3, 0.3))
ev(snore(r, 1.2, 180, 2600), F(608), 0.45)
# 8-10: crane snore, worker snore, fly
ev(snore(r, 1.1, 70, 0) * 1.4, F(645), 0.6, what="the crane snores")
ev(snore(r, 1.2, 110, 0), F(680), 0.6, what="the worker snores")
ev(buzz(F(750 - 716), r), F(716), 0.7, what="a fly buzzes over the empty bin")
# 11: coin
ev(chime_coin(r), F(753), 0.6, what="coin appears: ching")
ev(G.whoosh(0.3, r, 0.7, 1500, 6000), F(781), 0.5)
ev(G.clink(r, 3200, 0.2), F(783), 0.8, what="the coin splits")
for k in range(4):
    ev(G.hurrah(r, 140 + 20 * k, 1.0), F(786) + 0.15 * k, 0.5, r.uniform(-0.5, 0.5))
# 12: the rival shouts
ev(G.babble(F(852 - 812), r, 115, 1.25, rate=6.0, active=0.9) * 1.2, F(812), 0.7, what="the rival shouts")
# 13: debate
ev(G.applause(1.6, r, 16), F(855), 0.35)
ev(bonk(r), F(893), 1.0, what="CHOMP on the mic"); ev(paper_slap(r), F(893), 0.5)
ev(bell_ring(0.5, r, 2900) * 0.6, F(896), 0.4, what="mic feedback squeal")
ev(G.whoa(r), F(899), 0.5, -0.4)
for k in range(14):
    ev(rustle(0.25, r), F(930) + k * 0.17, 0.5)
ev(slide_whistle(1.2, 500, 1400, r), F(930), 0.4, what="cheeks inflate: rustle + slide whistle")
for k in range(24):
    tb = F(986) + k * 0.28
    if tb >= F(1055):
        break
    ev(G.swing_squeak(r, 0.6, k % 2 == 0) * 0.6, tb, 0.35)
    ev(G.clink(r, 900, 0.04) * 0.5, tb + 0.14, 0.3)
cue("sfx", F(986), "wheel squeaks + tiny patter")
for k in range(3):
    ev(G.clink(r, 1800, 0.08), F(1018) + 0.4 * k, 0.4)
# 14: re-elected
ev(G.applause(2.8, r, 40), F(1060), 0.7, what="re-election cheers")
for k in range(5):
    ev(G.hurrah(r, 125 + 20 * k, 1.0), F(1062) + 0.3 * k, 0.5, r.uniform(-0.6, 0.6))
# 15-16: critics shout, Biscuit chews, squeaks
ev(G.babble(F(1192 - 1142), r, 120, 1.2, rate=6.0, active=0.9), F(1142), 0.6, what="critics shout")
for k in range(16):
    ev(chew(r), F(1198) + k * 0.2, 0.45)
ev(squeak(r, 2600, 0.16, 1.35), F(1276), 0.9, what="'He's a hamster': squeak")
# 17-18: tumbleweed, boing, squeak, seeds
ev(rustle(1.3, r), F(1346), 0.5, what="tumbleweed")
ev(slide_whistle(0.45, 400, 1300, r), F(1394), 0.6, what="boing: he goes round")
ev(squeak(r, 2300), F(1446), 0.7)
ev(G.rattle(F(1530 - 1487), r, 40), F(1487), 0.5, what="seed rain")
for k in range(4):
    ev(G.hurrah(r, 135 + 20 * k, 1.0), F(1489) + 0.25 * k, 0.5, r.uniform(-0.5, 0.5))
# 19: the phone rings
for k in range(3):
    ev(bell_ring(1.0, r), F(1536) + 2.0 * k * 0.95, 0.8, what="old phone rings" if k == 0 else "")
ev(snore(r, 1.2, 180, 2600), F(1540), 0.3)
# 20: the limousine
ev(engine(F(1642 - 1598), r), F(1598), 0.8, what="limousine purr")
ev(G.whoosh(0.6, r, 0.5, 200, 1200), F(1612), 0.4)
ev(rustle(0.35, r) * 0.7, F(1623), 0.5, what="tyres stop")
# 21: one last chew
for k in range(6):
    ev(chew(r), F(1664) + k * 0.3, 0.4)
# soft whooshes on cuts
for f_ in [75, 122, 214, 236, 268, 288, 337, 412, 489, 537, 577, 640, 674, 715, 750, 807, 853, 880, 925, 982, 1012, 1033, 1057, 1094, 1142, 1193, 1258, 1298, 1378, 1425, 1485, 1530, 1600, 1642, 1662]:
    ev(G.whoosh(0.6, r, 0.5), F(f_) - 0.28, 0.25)
cue("sfx", 0, "soft whooshes on cuts")
for f_ in [271, 783, 893, 1275, 1400, 1624]:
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
    fh.write("# Sound cues — Mayor Biscuit\n\nMix: voice unchanged, music +3 dB (whole mix then mastered to -16 LUFS / -1.2 dBTP) (bed at voice -16 LU before the +3), SFX -6 dB, music ducked 3 dB under speech.\n\n")
    for t, kind, what in sorted(CUES):
        fh.write(f"- {t:6.2f} s (f{round(t*FPS)}) [{kind}] {what}\n")
print(f"voice {V_LU:.1f} LUFS, music {lu(music):.1f}, sfx {lu(sfx):.1f}, mix {lu(mix):.1f}; {mix.shape[1]/SR:.3f} s")
