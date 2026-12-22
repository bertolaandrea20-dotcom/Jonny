# Sound for "The War of the Heads": an original score + synthesized SFX timed to the picture (frames from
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

FPS, TOTAL = 30, 2048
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
# A hook (0 - 122): a big comic war march, three armies
WAR = [("A4", .5), ("A4", .5), ("E5", 1), ("D5", .5), ("C5", .5), ("B4", 1), ("C5", .5), ("D5", .5), ("E5", 1), ("A4", 2),
       ("E5", .5), ("E5", .5), ("A5", 1), ("G5", .5), ("F5", .5), ("E5", 1), ("D5", .5), ("B4", .5), ("C5", 1), ("A4", 2)]
oompah(0.0, ["Am", "E", "Am", "E"], 0.62, stop=F(118))
melody(0.0, WAR, "horn", 0.75, stop=F(118), k=0.8)
melody(0.0, WAR, "fife", 0.55, tr=12, stop=F(118), k=0.8)
snare_bar(0.0, 3, 0.45, stop=F(118))
put(I.cymbal(0.5, R, 1.6), F(74), 0.35)
melody(F(92), [("B4", .5), ("A4", 1.5)], "horn", 0.6, tr=-12)
put(I.cymbal(0.7, R, 2.2), F(122), 0.4)
cue("music", 0.0, "A: the war march (horns + fife + oompah), deflating two notes on 'zero brain cells'")
# B Luca: a heavy minor anthem on tuba + horns
LUCA_TH = [("A3", 1), ("E4", 1), ("D4", .5), ("C4", .5), ("B3", 1), ("C4", 1), ("A3", .5), ("B3", .5), ("C4", 1), ("E4", 2)]
oompah(F(124), ["Am", "Dm", "E", "Am"], 0.6, stop=F(266))
melody(F(124), LUCA_TH, "horn", 0.7, stop=F(240), k=1.0)
melody(F(124), LUCA_TH, "tuba", 0.5, tr=-12, stop=F(240), k=1.0)
wahwah(F(246), ("E3", "Eb3", "D3"), 0.6, 0.25, 0.6)
cue("music", F(124), "B: Luca's heavy minor anthem; a deflating wah on 'smelled'")
# C Jack and the Megaminds: a 'thinking' vibes / glock figure over a low pad
arps(F(270), ["Em", "Am", "Em", "B" if "B" in CHORD else "E"], "glock", 1.1, 0.45, 12)
put(I.pad([f2(nm("E2")), f2(nm("B2")), f2(nm("G3"))], F(404 - 270), 0.25, R, warm=500), F(270), 0.3)
put(I.timpani(f2(nm("E1")), 0.7, R), F(382), 0.45)
cue("music", F(270), "C: a 'thinking' glock arp for the Megaminds; timpani on 'heads'")
# D Sonia and the Divas: a glamorous little cha-cha on plucks + vibes; trot on 'ponies'
t0 = F(406)
for k, nn in enumerate(["F4", "A4", "C5", "A4", "Bb4", "D5", "F5", "D5", "C5", "E5", "G5", "E5", "F5", "A5", "C6", "A5"]):
    if t0 + k * 0.25 >= F(508): break
    put(I.pluck(f2(nm(nn)), 0.5, R, 0.5), t0 + k * 0.25, 0.45, 0.3 * (-1) ** k)
pad(F(406), F(508 - 406), "F", 0.3, 1200)
melody(F(478), [("C6", .5), ("F6", .5), ("A6", 1)], "glock", 0.6)
cue("music", F(406), "D: glamorous plucks for the Divas, glock sparkle on 'ponies'")
# E war declared: roll, stab, cymbal, timpani
decree_roll(F(512), F(535), ("A3", "C4", "E4", "A4"))
# F the merge: a creeping pluck bass, a pop chord on 'merged', a growing brass climb for 'four hundred'
for k in range(40):
    tb = F(577) + k * 0.25
    if tb >= F(708): break
    put(I.pluck(f2(nm(["E2", "G2", "A2", "Bb2"][k % 4])), 0.5, R, 0.4, bright=0.3), tb, 0.5, -0.1)
for nn in ["C5", "E5", "G5"]:
    put(I.glock(f2(nm(nn) + 12), 0.6, R, 1.4), F(678), 0.35)
for k, nn in enumerate(["C3", "E3", "G3", "C4", "E4", "G4", "C5"]):
    put(I.brass(f2(nm(nn)), 0.35, 0.7, R, "stab"), F(712) + k * 0.16, 0.3)
put(I.cymbal(0.85, R, 2.4), F(731), 0.5); put(I.timpani(f2(nm("C2")), 0.9, R), F(731), 0.55)
cue("music", F(577), "F: creeping bass for the merge; glock on 'merged'; brass climb + cymbal on 'four hundred'")
# G the rolling head: a fast galop on plucks + tuba; dead stop; a sad little tuba for 'I'm hungry'
t0 = F(764)
for k in range(64):
    tb = t0 + k * 0.18
    if tb >= F(852): break
    put(I.pluck(f2(nm(["C5", "E5", "G5", "E5", "D5", "F5", "A5", "F5"][k % 8])), 0.5, R, 0.35), tb, 0.4, 0.25 * (-1) ** k)
    if k % 2 == 0: put(I.brass(f2(nm(["C2", "G1"][(k // 2) % 2])), 0.15, 0.5, R, "tuba"), tb, 0.45)
melody(F(870), [("G2", 1), ("Gb2", 1), ("F2", 2)], "tuba", 0.6)
cue("music", t0, "G: a galop for the rolling head; dead stop; sad tuba for 'I'm hungry'")
# H Luca's decree, then the committee (slow minor oompah)
decree_roll(F(900), F(940), ("A3", "C#4", "E4", "A4"))
oompah(F(968), ["Am", "Dm", "E", "Am"], 0.45, stop=F(1052))
# I Thursdays: a lullaby music box; Monday: a minor stab
melody(F(1054), LULL, "musicbox", 0.5, stop=F(1130), k=0.85)
pad(F(1054), F(1130 - 1054), "C", 0.25, 600)
for nn in ["A3", "C4", "Eb4"]:
    put(I.brass(f2(nm(nn)), 0.5, 0.85, R, "stab"), F(1145), 0.3)
put(I.timpani(f2(nm("A1")), 0.8, R), F(1145), 0.5)
cue("music", F(1054), "I: music box for 'Thursdays'; stab on 'Monday'")
# J the freeze: one held, eerie pad (music frozen), a vibes ping per frozen thing
put(I.pad([f2(nm("C3")), f2(nm("F#3")), f2(nm("B3"))], F(1294 - 1172), 0.3, R, warm=700), F(1172), 0.3)
for f_ in [1190, 1235, 1269, 1279]:
    put(I.vibes(f2(nm(["B5", "F#5", "C6", "B4"][[1190, 1235, 1269, 1279].index(f_)])), 0.5, R, 2.0), F(f_), 0.35)
# K the Communists cheer (oompah), then the smell lands: wah-wah
oompah(F(1296), ["Am", "E", "Am"], 0.55, stop=F(1365))
melody(F(1296), LUCA_TH, "horn", 0.6, stop=F(1365), k=0.8)
wahwah(F(1368), ("G3", "Gb3", "F3", "E3"), 0.75, 0.3, 0.9)
cue("music", F(1296), "K: the Communists' anthem cut off by a wah-wah when the smell lands")
# L the nightclub: a disco groove (timpani kick on every beat, snare backbeat, octave bass, glock riff)
t0 = F(1419)
for k in range(int((F(1612) - t0) / Q)):
    tb = t0 + k * Q
    put(I.timpani(f2(nm("C2")), 0.55, R), tb, 0.45)
    if k % 2: put(I.snare(0.4, R, 0.18), tb, 0.35, 0.2)
    put(I.snare(0.12, R, 0.05), tb + Q / 2, 0.25, -0.3)
    bn = ["C2", "C3", "Eb2", "Eb3", "F2", "F3", "G2", "Bb2"][k % 8]
    put(I.pluck(f2(nm(bn)), 0.6, R, 0.3, bright=0.5), tb, 0.5)
    put(I.pluck(f2(nm(bn)), 0.4, R, 0.25, bright=0.5), tb + Q / 2, 0.35)
for k in range(int((F(1612) - F(1504)) / (Q / 2))):
    put(I.glock(f2(nm(["G5", "Bb5", "C6", "Eb6"][k % 4])), 0.45, R, 0.8), F(1504) + k * Q / 2, 0.25, 0.3 * (-1) ** k)
cue("music", t0, "L: disco groove for the nightclub on the head")
# M Thursday: the vote, roll and stab on 'unanimous'
melody(F(1618), [("C5", .5), ("E5", .5), ("G5", 1)], "glock", 0.6)
decree_roll(F(1650), F(1708), ("C4", "E4", "G4", "C5"))
# N the fall: slide-whistle (SFX), silence, then a tiny pizzicato 'fine'
for k, nn in enumerate(["C5", "G4", "C5", "E5"]):
    put(I.pluck(f2(nm(nn)), 0.5, R, 0.4), F(1835) + k * 0.2, 0.4)
put(I.pluck(f2(nm("C4")), 0.6, R, 0.6), F(1891), 0.45)
# O finale: the war march turned major and bright; sparkle on 'perfume'
WAR_MAJ = [(n.replace("A4", "C5").replace("E5", "G5").replace("A5", "C6"), b) for n, b in WAR]
oompah(F(1914), ["C", "G7", "C", "C"], 0.6)
melody(F(1914), WAR_MAJ, "horn", 0.75, k=0.7)
melody(F(1914), WAR_MAJ, "fife", 0.55, tr=12, k=0.7)
snare_bar(F(1914), 2, 0.4, stop=F(2030))
for k, nn in enumerate(["C6", "E6", "G6", "C7"]):
    put(I.glock(f2(nm(nn)), 0.6, R, 1.6), F(1986) + k * 0.08, 0.35)
put(I.cymbal(0.7, R, 2.6), F(2004), 0.45)
cue("music", F(1914), "O: the war march in major for the finale; glock sparkle on 'perfume'")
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
# beds
place(s_bed, widen(G.babble(F(1052), r, 140, 1.0), r) * 0.45, 0.0)
place(s_bed, st(G.breeze(F(1417 - 1168), r, 0.5)), F(1168))
place(s_bed, st(G.crickets(F(1616 - 1417), r)) * 0.6, F(1417))
place(s_bed, widen(G.babble(F(TOTAL - 1738), r, 140, 1.0), r) * 0.4, F(1738))
cue("bed", 0, "beds: crowd murmur of three armies, breeze for the freeze, crickets under the club")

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

ev(G.hurrah(r, 130, 1.0), 0.2, 0.4, -0.5, what="three armies: hurrah, march, whinny")
for k in range(int(F(118) / 0.5)):
    ev(G.column_stomp(r, 0.5, foot=k % 2, boots=12)[0], k * 0.5, 0.5)
ev(whinny(r), 1.2, 0.4, 0.5)
ev(buzz(F(122), r), F(74), 0.2, what="a fly buzzes through 'zero brain cells'")
# Luca: flies
ev(buzz(F(266 - 140), r), F(140), 0.35, 0.3, what="flies round Luca")
ev(buzz(F(266 - 246), r) * 1.4, F(246), 0.5, -0.3)
ev(G.oof(r, "eww"), F(250), 0.4, 0.4) if hasattr(G, "oof") else None
# Megaminds: a deep 'hmm'
ev(G.babble(F(330 - 300), r, 95, 0.8, rate=2.0, active=0.6), F(300), 0.35, what="Megaminds hum, thinking")
# Divas: clip-clop + whinny on 'ponies'
for k in range(int((F(508) - F(474)) / 0.22)):
    ev(clop(r), F(474) + k * 0.22, 0.6, r.uniform(-0.5, 0.5))
ev(whinny(r), F(484), 0.8, what="pony whinny on 'ponies'")
# war
ev(G.babble(F(572 - 537), r, 150, 1.2, rate=7.0, active=0.95) * 1.3, F(537), 0.7, what="three armies shout")
ev(G.applause(1.2, r, 30) * 0.5, F(540), 0.4)
# merge
for k in range(int((F(645) - F(577)) / 0.3)):
    ev(G.stroll_step(r, 0.4), F(577) + k * 0.3, 0.45)
ev(bonk(r), F(650), 0.8, what="foreheads bonk")
ev(plop(r) * 1.3, F(678), 1.0, what="POP: two heads merge")
for k in range(8):
    ev(plop(r), F(714) + k * 0.15, 0.7, r.uniform(-0.6, 0.6), what="pop pop pop: four hundred" if k == 0 else "")
ev(slide_whistle(0.8, 300, 1400, r), F(712), 0.5)
# rolling
ev(roar(F(852 - 764), r, 40, 300, 0.2), F(764), 0.7, what="the giant head rolls (rumble)")
for k in range(4):
    ev(G.whoa(r), F(780) + k * 0.4, 0.4, r.uniform(-0.6, 0.6))
ev(bonk(r) * 0.6, F(852), 0.6)
ev(G.babble(F(895 - 868), r, 85, 1.0, rate=2.5, active=0.8) * 1.3, F(868), 0.6, what="the head's stomach-deep 'hungry' groan")
# decree
ev(rustle(0.7, r), F(905), 0.7, what="decree unrolls"); ev(stamp(r), F(940), 1.0, what="STAMP on 'gravity'")
ev(G.babble(F(1050 - 970), r, 130, 0.9, rate=4.0, active=0.5) * 0.6, F(970), 0.4, what="committee mutters")
ev(G.clink(r, 1800, 0.05), F(1132), 0.5)
# freeze
ev(rewind(0.45, r)[::-1].copy(), F(1186), 0.6, what="everything freezes: reverse zip")
ev(engine(F(1250 - 1230), r) * 0.4, F(1230), 0.4)
ev(coo(r), F(1266), 0.6, 0.3, what="a frozen pigeon coos")
ev(G.babble(F(1294 - 1278), r, 85, 0.8, rate=2.0, active=0.6), F(1278), 0.45)
# the smell
ev(G.applause(1.5, r, 25), F(1296), 0.5, what="Communists cheer")
for k in range(3):
    ev(G.hurrah(r, 130 + 20 * k, 1.0), F(1300) + 0.3 * k, 0.4, r.uniform(-0.6, 0.6))
ev(G.whoosh(0.6, r, 0.5, 120, 800), F(1362), 0.6, what="the smell drops onto them")
ev(G.oof(r, "oof"), F(1374), 0.5, -0.3); ev(G.oof(r), F(1380), 0.5, 0.3)
ev(buzz(F(1415 - 1372), r) * 1.3, F(1372), 0.5)
# club
for k in range(int((F(1500) - F(1421)) / 0.2)):
    ev(clop(r), F(1421) + k * 0.2, 0.5, r.uniform(-0.6, 0.6))
cue("sfx", F(1421), "ponies clop up through the air")
ev(whinny(r), F(1480), 0.6, -0.3)
ev(G.applause(2.5, r, 40), F(1506), 0.6, what="club crowd cheers")
for k in range(4):
    ev(G.hurrah(r, 150 + 15 * k, 1.0), F(1510) + 0.4 * k, 0.4, r.uniform(-0.6, 0.6))
for k in range(5):
    ev(chime_coin(r), F(1560) + k * 0.28, 0.6, r.uniform(-0.4, 0.4), what="coins: the Megaminds pay" if k == 0 else "")
# vote
for k in range(8):
    ev(rustle(0.25, r) * 0.6, F(1671) + k * 4 / FPS, 0.4, r.uniform(-0.6, 0.6))
cue("sfx", F(1671), "sleeves: hands go up")
ev(stamp(r), F(1708), 1.0, what="STAMP on 'unanimous'")
# the fall
ev(slide_whistle(0.9, 1600, 250, r), F(1752), 0.7, what="slide whistle down: the head falls")
ev(boom(r, 0.9), F(1781), 1.0, what="BOOM: the head lands on Luca")
ev(G.whoosh(0.5, r, 0.8, 200, 2000), F(1781), 0.6)
ev(squeak(r, 1400, 0.2, 0.7), F(1837), 0.6, what="a squeak: flat, but fine")
ev(squeak(r, 1700, 0.15, 1.3), F(1872), 0.5)
ev(buzz(F(1984 - 1840), r) * 0.7, F(1840), 0.3)
# finale
ev(spray(r), F(1984), 0.9, what="psst: perfume")
ev(spray(r), F(1994), 0.7)
ev(chime_coin(r), F(1990), 0.5)
ev(G.applause(2.0, r, 30) * 0.7, F(1996), 0.5, what="Divas cheer")
for f_ in [72, 122, 210, 268, 332, 404, 474, 510, 575, 712, 762, 860, 898, 966, 1052, 1130, 1168, 1272, 1294, 1417, 1504, 1550, 1616, 1646, 1738, 1812, 1912, 1978]:
    ev(G.whoosh(0.6, r, 0.5), F(f_) - 0.28, 0.25)
cue("sfx", 0, "soft whooshes on cuts")
for f_ in [246, 485, 535, 678, 731, 940, 1145, 1372, 1708, 1781, 1872, 1986]:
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
    fh.write("# Sound cues — The War of the Heads\n\nMix: voice unchanged, music +3 dB (whole mix then mastered to -16 LUFS / -1.2 dBTP) (bed at voice -16 LU before the +3), SFX -6 dB, music ducked 3 dB under speech.\n\n")
    for t, kind, what in sorted(CUES):
        fh.write(f"- {t:6.2f} s (f{round(t*FPS)}) [{kind}] {what}\n")
print(f"voice {V_LU:.1f} LUFS, music {lu(music):.1f}, sfx {lu(sfx):.1f}, mix {lu(mix):.1f}; {mix.shape[1]/SR:.3f} s")
