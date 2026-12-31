# Sound for "Princess Matilde: The Hundred Attempts": an original score + synthesized SFX timed to the picture (frames from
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

FPS, TOTAL = 30, 1830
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

# ---- GIGIO's march: a pompous little anthem on fife + horns (original)
GIG_TH = [("G4", .5), ("C5", .5), ("C5", .5), ("C5", .5), ("E5", 1), ("C5", 1), ("G5", 1.5), ("E5", .5), ("C5", 2),
          ("D5", .5), ("D5", .5), ("E5", .5), ("F5", .5), ("G5", 1), ("F5", 1), ("E5", .5), ("D5", .5), ("C5", .5), ("D5", .5), ("C5", 2)]
GIG_CH = ["C", "G7", "C", "C", "Dm", "G7", "G7", "C"]
def decree_roll(t0, t_hit, chord=("C4", "E4", "G4", "C5")):
    roll(t0, t_hit, 0.1, 0.55)
    for nn in chord:
        put(I.brass(f2(nm(nn)), 0.7, 0.9, R, "stab"), t_hit, 0.33)
    put(I.cymbal(0.8, R, 2.2), t_hit, 0.45)
    put(I.timpani(f2(nm("C2")), 0.8, R), t_hit, 0.5)

# ================= Matilde: original fairy-tale score =================
CHORD.update({"Bb": ["Bb1", "D4", "F4", "Bb3"], "Gm": ["G2", "Bb3", "D4", "G4"], "C7": ["C2", "E4", "G4", "Bb3"], "Dm": ["D2", "A3", "D4", "F4"]})
# the princess theme (F major), a gentle rising waltz line
PRIN = [("C5", 1), ("F5", .5), ("A5", .5), ("C6", 1), ("A5", .5), ("G5", .5), ("F5", 1), ("G5", .5), ("A5", .5), ("Bb5", 1), ("A5", .5), ("G5", .5), ("F5", 2)]
arps(0.0, ["F", "Dm", "Bb", "C7"], "musicbox", 1.0, 0.45, 12)
melody(0.0, PRIN, "glock", 0.5, stop=F(124), k=0.9)
for k, nn in enumerate(["F6", "A6", "C7"]): put(I.glock(f2(nm(nn)), 0.5, R, 1.4), F(63) + k * 0.07, 0.3, 0.3)
cue("music", 0.0, "A: the princess theme on music box + glock; sparkle on 'beautiful'")
# castle fanfare
for k, (nn, d) in enumerate([("F4", .5), ("A4", .5), ("C5", 1), ("F5", 2)]):
    pass
melody(F(130), [("C4", .5), ("F4", .5), ("A4", .5), ("C5", 1.5), ("A4", .5), ("C5", .5), ("F5", 3)], "horn", 0.75)
melody(F(130), [("C4", .5), ("F4", .5), ("A4", .5), ("C5", 1.5), ("A4", .5), ("C5", .5), ("F5", 3)], "fife", 0.45, tr=12)
pad(F(130), F(200 - 130), "F", 0.35, 1200)
put(I.cymbal(0.6, R, 2.2), F(182), 0.4); put(I.timpani(f2(nm("F2")), 0.8, R), F(182), 0.45)
cue("music", F(130), "fanfare for the magnificent castle, cymbal on 'castle'")
# Gigio's march (fife + oompah), heroic but small
GIG = [("F4", .5), ("A4", .5), ("C5", .5), ("C5", .5), ("D5", 1), ("C5", 1), ("A4", .5), ("C5", .5), ("F5", 2)]
oompah(F(202), ["F", "C7", "F"], 0.5, stop=F(286))
melody(F(202), GIG, "fife", 0.6, stop=F(286))
put(I.glock(f2(nm("A6")), 0.6, R, 1.4), F(258), 0.35)
# the plans: a sneaky pluck figure, deflating wah on 'terrible'
for k in range(30):
    tb = F(292) + k * 0.25
    if tb >= F(394): break
    put(I.pluck(f2(nm(["F3", "A3", "C4", "A3", "G3", "Bb3", "D4", "Bb3"][k % 8])), 0.5, R, 0.4), tb, 0.45, 0.25 * (-1) ** k)
wahwah(F(400), ("C4", "B3", "Bb3", "A3"), 0.65, 0.22, 0.6)
cue("music", F(292), "sneaky plucks for the plans; wah-wah on 'terrible'")
# serenade: a romantic lute line (plucks) over a pad; it stops dead when the dragon wakes
SEREN = [("A4", 1), ("C5", .5), ("F5", 1.5), ("E5", .5), ("D5", .5), ("C5", 1), ("Bb4", .5), ("A4", .5), ("G4", 1), ("C5", 2)]
for k, (nn, b) in enumerate(SEREN):
    pass
melody(F(432), SEREN, "pluck", 0.6, stop=F(510))
pad(F(432), F(510 - 432), "F", 0.3, 900)
put(I.timpani(f2(nm("D2")), 0.9, R), F(531), 0.55)
for nn in ["D3", "F3", "Ab3"]: put(I.brass(f2(nm(nn)), 0.9, 0.85, R, "stab"), F(531), 0.32)
cue("music", F(432), "serenade on plucks, stops dead; low stab + timpani when the dragon wakes")
# the complaint: a slow, bureaucratic tuba
melody(F(566), [("D2", 1), ("A1", 1), ("D2", 1), ("A1", 1), ("E2", 1), ("A1", 1)], "tuba", 0.55, stop=F(636))
# the white horse: proud fanfare, then a sad wah on 'cow', rain: minor music box
melody(F(646), [("F4", .5), ("A4", .5), ("C5", .5), ("F5", 1.5)], "horn", 0.75)
put(I.cymbal(0.5, R, 1.8), F(682), 0.3)
wahwah(F(729), ("A3", "Ab3", "G3", "Gb3"), 0.7, 0.24, 0.8)
melody(F(808), [("D5", 1), ("C5", .5), ("A4", 1.5), ("F4", 2)], "musicbox", 0.45)
pad(F(806), F(842 - 806), "Dm", 0.3, 600)
cue("music", F(646), "proud fanfare for the 'horse'; wah-wah on 'cow'; sad music box in the rain")
# catapult: a roll, the launch, a galop in flight, a crash, two stern stabs for the wrong castle
roll(F(846), F(889), 0.1, 0.5)
for k in range(40):
    tb = F(902) + k * 0.16
    if tb >= F(962): break
    put(I.pluck(f2(nm(["C5", "F5", "A5", "F5", "D5", "G5", "Bb5", "G5"][k % 8])), 0.5, R, 0.3), tb, 0.4, 0.3 * (-1) ** k)
put(I.cymbal(0.9, R, 2.4), F(966), 0.5); put(I.timpani(f2(nm("C2")), 0.9, R), F(966), 0.55)
for t_, ch in [(F(970), ("Db3", "F3", "Ab3")), (F(982), ("C3", "E3", "G3"))]:
    for nn in ch: put(I.brass(f2(nm(nn)), 0.45, 0.8, R, "stab"), t_, 0.3)
cue("music", F(846), "roll, galop in the air, crash; two stern stabs for 'wrong castle'")
# the poem: romantic music box; cut by the chomp; a flat review: two dull notes
melody(F(1012), PRIN, "musicbox", 0.5, stop=F(1088), k=0.8)
pad(F(1012), F(1088 - 1012), "F", 0.28, 900)
melody(F(1132), [("F3", 1), ("E3", 1), ("Eb3", 1)], "tuba", 0.5)
for k, nn in enumerate(["C5", "C5"]): put(I.brass(f2(nm(nn)), 0.3, 0.6, R, "horn"), F(1190) + k * 0.3, 0.3)
cue("music", F(1012), "music box for the poem; tuba for the review; two flat notes on 'two stars'")
# the tunnel: a digging rhythm (low plucks on the beat), then a big swell for the geyser
for k in range(26):
    tb = F(1226) + k * 0.3
    if tb >= F(1320): break
    put(I.pluck(f2(nm(["F2", "C3"][k % 2])), 0.55, R, 0.4, bright=0.3), tb, 0.5)
roll(F(1312), F(1328), 0.1, 0.5)
put(I.cymbal(0.9, R, 2.6), F(1328), 0.5)
for k, nn in enumerate(["F4", "A4", "C5", "F5", "A5", "C6"]): put(I.glock(f2(nm(nn)), 0.6, R, 1.2), F(1330) + k * 0.07, 0.3)
cue("music", F(1226), "digging rhythm; cymbal + glock run up the geyser")
# attempt one hundred: a slow heroic theme, tired; timpani on the knocks
melody(F(1372), [("F4", 1.5), ("A4", .5), ("C5", 2), ("Bb4", 1), ("A4", 1), ("G4", 2)], "horn", 0.55, stop=F(1438), k=0.9)
pad(F(1372), F(1438 - 1372), "Dm", 0.3, 800)
for f_ in [1441, 1452, 1460]: put(I.timpani(f2(nm("F2")), 0.5, R), F(f_), 0.35)
# yes: the princess theme swells, big
arps(F(1490), ["F", "Bb", "C7"], "glock", 0.75, 0.5, 12)
melody(F(1500), [("C5", .5), ("F5", .5), ("A5", .5), ("C6", 2)], "horn", 0.7)
put(I.cymbal(0.7, R, 2.6), F(1527), 0.4)
for k, nn in enumerate(["F6", "A6", "C7", "F7"]): put(I.glock(f2(nm(nn)), 0.55, R, 1.4), F(1527) + k * 0.07, 0.3)
cue("music", F(1490), "the theme swells for 'yes'")
# not to Gigio: dead stop (record scratch SFX), then a sneaky card-game tango in D minor
for k in range(24):
    tb = F(1612) + k * 0.25
    if tb >= F(1676): break
    put(I.pluck(f2(nm(["D3", "A3", "D4", "A3", "C#4", "A3", "D4", "F4"][k % 8])), 0.5, R, 0.35), tb, 0.45, 0.25 * (-1) ** k)
put(I.timpani(f2(nm("D2")), 0.7, R), F(1637), 0.45)
cue("music", F(1612), "silence after 'not to Gigio'; a sneaky tango for the bet")
# the wedding march (original) in F, then quieter under the dragon's speech, final chord
WED = [("C5", 1), ("F5", .75), ("F5", .25), ("F5", 2), ("C5", 1), ("G5", .75), ("E5", .25), ("F5", 2), ("C5", 1), ("F5", .75), ("A5", .25), ("C6", 1.5), ("A5", .5), ("F5", 1), ("G5", 1), ("F5", 2)]
melody(F(1682), WED, "horn", 0.7, stop=F(1790), k=0.9)
melody(F(1682), WED, "fife", 0.4, tr=12, stop=F(1726), k=0.9)
pad(F(1682), F(1790 - 1682), "F", 0.35, 1000)
put(I.cymbal(0.5, R, 2.2), F(1682), 0.35)
for nn in ["F3", "A3", "C4", "F4"]: put(I.brass(f2(nm(nn)), 1.4, 0.8, R, "horn"), F(1792), 0.3)
put(I.glock(f2(nm("F6")), 0.5, R, 2.0), F(1792), 0.3); put(I.timpani(f2(nm("F2")), 0.7, R), F(1792), 0.4)
cue("music", F(1682), "an original wedding march; final chord")
m = fades(m, 0.0, 0.6)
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

def stamp(r_):
    return modal(0.3, [(140, 1.0, 0.05), (380, 0.5, 0.03)], r_) * 1.2 + lp(r_.standard_normal(ns(0.3)), 1500) * np.exp(-tt(0.3) / 0.02) * 0.8
def yawn(r_, base=150, d=1.1):
    n = ns(d); t_ = np.arange(n) / SR
    f0 = base * np.interp(t_, [0, d * 0.3, d], [1.3, 1.5, 0.8])
    forms = G.vowel_track(n, [(0, "a"), (d * 0.6, "A"), (d, "U")])
    amp = np.clip(t_ / 0.1, 0, 1) * np.clip((d - t_) / 0.3, 0, 1)
    return G.vox(f0, forms, amp, r_, 1.0, tilt=1.1, breath=0.6)
def cry(r_, base=260, k=3):
    out = []
    for i in range(k):
        d = 0.7; n = ns(d + 0.1); t_ = np.arange(n) / SR
        f0 = base * np.interp(t_, [0, 0.15, d], [1.0, 1.35, 0.85]) * (1 + 0.04 * np.sin(2 * np.pi * 7 * t_))
        forms = G.vowel_track(n, [(0, "U"), (0.12, "a"), (d, "A")])
        amp = np.clip(t_ / 0.05, 0, 1) * np.clip((d - t_) / 0.2, 0, 1)
        out.append(G.vox(f0, forms, amp, r_, 1.1, tilt=1.0, breath=0.35))
    return np.concatenate(out)
def rewind(d, r_):
    n = ns(d); t_ = np.arange(n) / SR
    fr = np.geomspace(300, 2400, n)
    return (np.sin(phase(fr)) * 0.25 + bp(r_.standard_normal(n), 1500, 6000, 1) * 0.4) * (0.6 + 0.4 * np.sin(2 * np.pi * 18 * t_))
def shop_bell(r_):
    return modal(1.2, [(2400, 1.0, 0.6), (3700, 0.5, 0.4), (5100, 0.3, 0.25)], r_) * 0.5
def cuffs_click(r_):
    a = G.clink(r_, 3000, 0.08); b = G.clink(r_, 2200, 0.06); a[: len(b)] += 0.7 * b; return a
def clop(r_):
    return modal(0.12, [(900, 1.0, 0.03), (1900, 0.5, 0.02)], r_) * 0.8
def whinny(r_, d=0.7):
    n = ns(d); t_ = np.arange(n) / SR
    f0 = 900 * np.interp(t_, [0, d * 0.2, d], [0.8, 1.3, 0.7]) * (1 + 0.08 * np.sin(2 * np.pi * 14 * t_))
    x = np.sin(phase(f0)) + 0.4 * np.sin(phase(2 * f0)) + 0.1 * bp(r_.standard_normal(n), 1000, 5000, 1)
    return x * np.clip(t_ / 0.03, 0, 1) * np.clip((d - t_) / 0.2, 0, 1) * 0.35
def spray(r_, d=0.45):
    n = ns(d); return hp(r_.standard_normal(n), 3500) * np.clip(np.arange(n) / ns(0.01), 0, 1) * np.exp(-np.arange(n) / ns(0.2)) * 0.6
def coo(r_):
    n = ns(0.5); t_ = np.arange(n) / SR
    f0 = 420 * np.interp(t_, [0, 0.2, 0.5], [1.0, 1.15, 0.9])
    forms = G.vowel_track(n, [(0, "U"), (0.5, "U")])
    return G.vox(f0, forms, np.sin(np.pi * t_ / 0.5) ** 2, r_, 0.7, tilt=1.2, breath=0.2) * 0.6


place(s_bed, st(G.bird_chirps(DUR, r, 0.4)) * 0.6, 0.0)
place(s_bed, st(G.breeze(DUR, r, 0.35)), 0.0)
cue("bed", 0, "beds: birds and a light breeze all through")
def moo(r_, d=0.9):
    n = ns(d); t_ = np.arange(n) / SR
    f0 = 110 * np.interp(t_, [0, 0.2, d], [0.9, 1.05, 0.8])
    forms = G.vowel_track(n, [(0, "U"), (0.35, "U"), (d, "U")])
    return G.vox(f0, forms, np.clip(t_ / 0.08, 0, 1) * np.clip((d - t_) / 0.25, 0, 1), r_, 1.5, tilt=1.1, breath=0.3)
def growl(r_, d=0.9, base=70):
    n = ns(d); t_ = np.arange(n) / SR
    f0 = base * (1 + 0.15 * smooth_noise(n, r_, 6))
    forms = G.vowel_track(n, [(0, "A"), (d, "U")])
    return G.vox(f0, forms, np.clip(t_ / 0.05, 0, 1) * np.clip((d - t_) / 0.2, 0, 1), r_, 1.6, tilt=1.0, breath=0.6) + lp(colored(n, r_, -1.0), 300) * 0.4 * np.sin(np.pi * t_ / d)
def knock(r_):
    return modal(0.25, [(160, 1.0, 0.05), (420, 0.5, 0.03), (900, 0.3, 0.015)], r_) * 1.3
def crunch(r_):
    n = ns(0.3); return bp(r_.standard_normal(n), 800, 5000, 2) * (r_.random(n) < 0.3) * np.exp(-np.arange(n) / ns(0.12)) * 1.2
def thunk(r_):
    return modal(0.4, [(90, 1.0, 0.12), (240, 0.6, 0.06)], r_) * 1.3
def scratch(r_, d=0.45):
    n = ns(d); t_ = np.arange(n) / SR
    fr = np.interp(t_, [0, d * 0.3, d], [300, 1800, 200])
    return bp(r_.standard_normal(n), 500, 4000, 1) * 0.6 + np.sin(phase(fr)) * 0.3
# 1-3
ev(G.whoosh(0.9, r, 0.4, 300, 1600), F(124), 0.4)
ev(G.flag_flutter(F(200 - 130), r) * 0.5, F(130), 0.4, what="pennants flutter over the castle")
ev(G.clink(r, 2600, 0.2), F(256), 0.4, what="a ting for 'heart'")
# 4 plans
ev(rustle(1.2, r), F(300), 0.7, what="the plans unroll (long)")
ev(paper_slap(r), F(362), 0.6)
# 5 serenade + dragon
ev(snore(r, 1.6, 120, 900), F(470), 0.5, -0.4, what="the dragon snores behind the wall")
ev(growl(r, 1.0, 80), F(530), 0.9, what="dragon growl on 'dragon'")
ev(stamp(r), F(611), 1.0, what="STAMP: the noise complaint")
ev(scribble(0.8, r), F(586), 0.6)
# 7 horse / cow / rain
for k in range(4): ev(clop(r), F(650) + k * 0.24, 0.6, -0.3)
ev(moo(r), F(731), 1.0, what="MOO on 'cow'")
ev(hp(r.standard_normal(ns(F(842 - 804))), 2500) * 0.25 * np.linspace(0, 1, ns(F(842 - 804))) ** 0.3, F(804), 0.6, what="rain")
ev(boom(r, 0.5) * 0.4, F(806), 0.5)
# 8 catapult
ev(G.creak(1.0, r), F(850), 0.5, what="catapult creaks")
ev(thunk(r), F(889), 1.0, what="THUNK: launch")
ev(slide_whistle(1.6, 400, 1800, r), F(890), 0.7, what="slide whistle up: Gigio flies")
ev(G.whoa(r), F(905), 0.6)
ev(G.whoosh(0.7, r, 0.6, 200, 2400), F(925), 0.6, what="whoosh past the balcony")
ev(boom(r, 0.6), F(966), 0.9, what="CRASH: wrong castle")
ev(G.wood_crack(r), F(966), 0.6)
ev(G.babble(0.6, r, 120, 1.0, rate=6, active=0.9), F(970), 0.5, what="guards: huh?")
# 9-10 poem, chomp, review
ev(rustle(0.4, r), F(1012), 0.5)
ev(G.whoosh(0.4, r, 0.5, 200, 1800), F(1078), 0.5)
ev(crunch(r), F(1092), 1.0, what="CHOMP: the dragon eats the poem")
for k in range(5): ev(chew(r), F(1100) + k * 0.25, 0.7)
ev(G.whoa(r), F(1094), 0.5)
ev(scribble(0.7, r), F(1150), 0.6, what="the dragon writes a review")
ev(paper_slap(r), F(1188), 0.7)
# 11 digging, geyser
for k in range(12): ev(crunch(r) * 0.6, F(1228) + k * 0.33, 0.6)
cue("sfx", F(1228), "shovel digs")
ev(G.splash_big(r), F(1328), 1.0, what="SPLOOSH: the geyser")
ev(G.bubbles(1.2, r, 25), F(1330), 0.6)
ev(G.whoa(r), F(1334), 0.6)
# 12-13 knocks, door, yes
for k in range(5): ev(G.stroll_step(r, 0.6), F(1372) + k * 0.5, 0.5)
for f_ in [1441, 1452, 1460]: ev(knock(r), F(f_), 1.0)
cue("sfx", F(1441), "knock, knock, knock")
ev(G.creak(1.2, r, 60, 90), F(1486), 0.7, what="the gate door creaks open")
ev(G.clink(r, 2800, 0.3), F(1527), 0.4)
# 14 not to Gigio
ev(scratch(r), F(1556), 0.9, what="record scratch: 'not to Gigio'")
for k in range(5): ev(chime_coin(r), F(1631) + k * 0.12, 0.6, r.uniform(-0.4, 0.4), what="coins: the bet" if k == 0 else "")
ev(laugh(r, 90, 5), F(1640), 0.6, what="the dragon chuckles")
# 15 wedding
ev(G.applause(2.4, r, 30), F(1684), 0.6, what="wedding guests applaud")
for k in range(4): ev(G.hurrah(r, 140 + 20 * k, 1.0), F(1688) + 0.3 * k, 0.35, r.uniform(-0.6, 0.6))
ev(G.babble(F(1800 - 1730), r, 75, 1.4, rate=3.0, active=0.7) * 0.5, F(1730), 0.35, what="the dragon drones on")
ev(yawn(r, 160, 1.2), F(1772), 0.5, 0.4, what="a guest yawns")
for f_ in [63, 128, 200, 288, 390, 428, 508, 560, 640, 712, 842, 900, 965, 1009, 1075, 1125, 1186, 1222, 1320, 1368, 1415, 1485, 1555, 1610, 1680, 1726]:
    ev(G.whoosh(0.6, r, 0.5), F(f_) - 0.28, 0.25)
cue("sfx", 0, "soft whooshes on cuts")
for f_ in [182, 260, 403, 531, 611, 731, 889, 966, 1092, 1190, 1328, 1527, 1574, 1637, 1763]:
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
    fh.write("# Sound cues — Princess Matilde: The Hundred Attempts\n\nMix: voice unchanged, music +3 dB (whole mix then mastered to -16 LUFS / -1.2 dBTP) (bed at voice -16 LU before the +3), SFX -6 dB, music ducked 3 dB under speech.\n\n")
    for t, kind, what in sorted(CUES):
        fh.write(f"- {t:6.2f} s (f{round(t*FPS)}) [{kind}] {what}\n")
print(f"voice {V_LU:.1f} LUFS, music {lu(music):.1f}, sfx {lu(sfx):.1f}, mix {lu(mix):.1f}; {mix.shape[1]/SR:.3f} s")
