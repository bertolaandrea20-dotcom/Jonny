# Sound for "Gigioland": an original score + synthesized SFX timed to the picture (frames from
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

FPS, TOTAL = 30, 1988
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
# A hook (0 - 5): the march, cymbal for the soldiers
oompah(0.0, GIG_CH, 0.6, stop=F(104))
melody(0.0, GIG_TH, "fife", 0.75, stop=F(104), k=0.75)
melody(0.0, GIG_TH, "horn", 0.6, tr=-12, stop=F(104), k=0.75)
snare_bar(0.0, 3, 0.42, stop=F(104))
put(I.cymbal(0.6, R, 2.0), F(55), 0.4)
# morning: a sleepy music box bar, then a 'ta-da' for the new law
melody(F(106), [("C5", 1), ("E5", 1), ("G5", 2)], "musicbox", 0.5)
melody(F(130), [("G4", .5), ("C5", 1.5)], "horn", 0.7)
put(I.cymbal(0.6, R, 2.2), F(150), 0.35)
cue("music", 0.0, "A: Gigio's march (fife + horns + oompah), cymbal on 'soldiers', music box for the morning")
# B Monday's decree: roll and a stab on 'forbidden'
decree_roll(F(156), F(218))
# C walking backwards: the march played BACKWARDS on plucks (reversed melody), creeping tuba
REV = list(reversed(GIG_TH))
t0 = F(244)
melody(t0, REV, "pluck", 0.6, stop=F(362), k=0.55)
for k in range(30):
    tb = t0 + k * 0.4
    if tb >= F(362):
        break
    put(I.brass(f2(nm(["C2", "G1", "A1", "E2"][k % 4])), 0.3, 0.45, R, "tuba"), tb, 0.4)
# forty loaves: brass fanfare + cymbal
for nn in ["C4", "E4", "G4", "C5"]:
    put(I.brass(f2(nm(nn)), 0.9, 0.85, R, "stab"), F(396), 0.33)
put(I.cymbal(0.75, R, 2.2), F(396), 0.4)
melody(F(398), [("C6", .5), ("G6", 1)], "glock", 0.6)
cue("music", t0, "C: the march backwards on plucks; fanfare stab on 'forty'")
# D Tuesday's decree
decree_roll(F(425), F(475), ("A3", "C4", "E4", "A4"))
# E the calendar arrested: a solemn minor march, stab on 'arrested'
oompah(F(507), ["Am", "E", "Am", "E"], 0.55, stop=F(583))
melody(F(507), [("A4", 1), ("A4", .5), ("A4", .5), ("C5", 1), ("B4", 1), ("A4", 1), ("G#4", 1), ("A4", 2)], "horn", 0.6, stop=F(583), k=0.8)
for nn in ["A3", "C4", "Eb4"]:
    put(I.brass(f2(nm(nn)), 0.5, 0.8, R, "stab"), F(535), 0.3)
cue("music", F(507), "E: minor march for the arrested calendar")
# F Wednesday: the music stops dead; one vibes note; a low timpani on 'vanished'
put(I.vibes(f2(nm("E5")), 0.4, R, 2.4), F(600), 0.35)
put(I.pad([f2(nm("A2")), f2(nm("E3")), f2(nm("Bb3"))], F(690 - 630), 0.25, R, warm=500), F(630), 0.3)
put(I.timpani(f2(nm("A1")), 0.8, R), F(667), 0.55)
# G the interrogation: spy bass walk, stings
t0 = F(692)
walk = ["A1", "C2", "E2", "G2", "A2", "G2", "E2", "C2"]
for k in range(80):
    tb = t0 + k * 0.25
    if tb >= F(1288):
        break
    if F(1022) <= tb < F(1060):  # stop for the crying
        continue
    put(I.pluck(f2(nm(walk[k % 8])), 0.6, R, 0.5, bright=0.3), tb, 0.55, -0.1)
put(I.pad([f2(nm("A2")), f2(nm("E3")), f2(nm("C4"))], F(1288 - 692), 0.2, R, warm=500), t0, 0.25)
for f_, ch in [(840, ("A3", "C4", "E4", "G#4")), (908, ("Bb3", "D4", "F4")), (1239, ("C4", "E4", "G4", "C5"))]:
    for nn in ch:
        put(I.brass(f2(nm(nn)), 0.6, 0.8, R, "stab"), F(f_), 0.28)
put(I.cymbal(0.8, R, 2.2), F(1239), 0.45)
wahwah(F(1026), ("G3", "Gb3", "F3", "E3"), 0.75, 0.32, 1.0)
melody(F(1076), [("C6", .5), ("E6", .5), ("G6", 1)], "glock", 0.5)
cue("music", t0, "G: spy bass walk under the interrogation; stings; sad trombone 'wah-wah' for the crying; cymbal for the bread")
# H Marta investigates: sneaky pizzicato; it stops for the snore
t0 = F(1292)
for k, nn in enumerate(["E4", "G4", "B4", "G4", "A4", "C5", "B4", "G4"] * 4):
    if t0 + k * 0.25 >= F(1458):
        break
    put(I.pluck(f2(nm(nn)), 0.5, R, 0.4), t0 + k * 0.25, 0.4, 0.3 * (-1) ** k)
put(I.triangle(0.6, R), F(1300), 0.45)
put(I.pad([f2(nm("E3")), f2(nm("B3")), f2(nm("G4"))], F(1462 - 1376), 0.25, R, warm=700), F(1376), 0.3)
# I the reveal: a lullaby on music box; a bugle salute for the town
melody(F(1530), [("E5", 1.5), ("G5", .5), ("E5", 1), ("C5", 2), ("D5", 1.5), ("F5", .5), ("D5", 1), ("B4", 2)], "musicbox", 0.5, stop=F(1606), k=0.9)
pad(F(1530), F(1606 - 1530), "C", 0.25, 600)
melody(F(1612), [("G4", .5), ("C5", .5), ("E5", .5), ("G5", 1.5), ("E5", .5), ("C5", .5), ("G4", .5), ("C5", 2)], "horn", 0.75, stop=F(1688))
cue("music", F(1530), "I: lullaby for the sleeping mayor, bugle salute")
# J he wakes: slide up, the decree roll, stab
decree_roll(F(1718), F(1775), ("Db4", "F4", "Ab4", "C5"))
# K arrested: minor march again, stab
oompah(F(1812), ["Am", "E", "Am"], 0.55, stop=F(1885))
for nn in ["A3", "C4", "Eb4"]:
    put(I.brass(f2(nm(nn)), 0.5, 0.85, R, "stab"), F(1843), 0.3)
# L finale: the march in full, bright, cymbal on 'bronze', last chord
oompah(F(1887), GIG_CH, 0.65)
melody(F(1887), GIG_TH, "horn", 0.85, k=0.62)
melody(F(1887), GIG_TH, "fife", 0.7, tr=12, k=0.62)
snare_bar(F(1887), 3, 0.42, stop=F(1975))
put(I.cymbal(0.8, R, 2.6), F(1952), 0.5)
put(I.timpani(f2(nm("C2")), 0.8, R), F(1952), 0.5)
cue("music", F(1887), "L: the march in full for the bronze mayor; cymbal on 'bronze'")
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
place(s_bed, widen(G.babble(F(150), r, 140, 1.0), r) * 0.5, 0.0)
place(s_bed, st(G.breeze(F(583 - 150), r, 0.6)), F(150))
place(s_bed, st(G.bird_chirps(F(583 - 150), r, 0.4)) * 0.4, F(150))
place(s_bed, st(G.crickets(F(690 - 583), r)) * 0.8, F(583))
place(s_bed, st(G.breeze(F(1290 - 690), r, 0.25)) * 0.4, F(690))
place(s_bed, st(G.breeze(F(TOTAL - 1290), r, 0.6)), F(1290))
place(s_bed, st(G.bird_chirps(F(1885 - 1290), r, 0.4)) * 0.4, F(1290))
place(s_bed, widen(G.babble(F(TOTAL - 1885), r, 140, 1.0), r) * 0.5, F(1885))
cue("bed", 0, "beds: square murmur, breeze + birds, crickets for the empty Wednesday, room tone in the interrogation room")
ev(G.applause(1.8, r, 30), 0.1, 0.6, what="crowd cheers")
for k in range(4):
    ev(G.hurrah(r, 130 + 20 * k, 1.0), 0.3 + 0.35 * k, 0.45, r.uniform(-0.6, 0.6))
for k in range(int((F(104) - F(55)) / 0.25)):
    ev(G.column_stomp(r, 0.8, foot=k % 2, boots=24)[0], F(55) + k * 0.25, 0.7, what="3000 boots marching" if k == 0 else "")
ev(yawn(r), F(106), 0.8, what="Gigio yawns")
ev(G.whoosh(1.0, r, 0.5), F(150) - 0.5, 0.6, what="flash whoosh")
for f_ in [158, 425, 1712]:
    ev(rustle(0.7, r), F(f_), 0.7, what="the decree unrolls")
for f_ in [218, 475, 1775]:
    ev(stamp(r), F(f_), 1.0, what="STAMP")
ev(rewind(F(360 - 244), r), F(244), 0.25, what="tape-rewind under the backwards walk")
for k in range(int((F(340) - F(244)) / 0.42)):
    ev(G.stroll_step(r, 0.4), F(244) + k * 0.42, 0.5)
ev(shop_bell(r), F(338), 0.7, what="bakery door bell"); ev(shop_bell(r), F(372), 0.7)
ev(slide_whistle(0.5, 400, 1300, r), F(392), 0.5, what="boing: forty loaves")
for k in range(5):
    ev(G.hurrah(r, 140 + 15 * k, 1.0) * 0.6, F(400) + 0.2 * k, 0.4, r.uniform(-0.5, 0.5))
for k in range(int((F(583) - F(507)) / 0.5)):
    ev(G.column_stomp(r, 0.5, foot=k % 2, boots=2)[0], F(507) + k * 0.5, 0.6)
ev(cuffs_click(r), F(535), 0.9, what="handcuffs on the calendar")
ev(G.whoa(r), F(540), 0.5, 0.3)
ev(G.whoosh(0.7, r, 0.5, 200, 1200), F(630) - 0.3, 0.4)
for k in range(4):
    ev(snore(r, 1.3, 140, 0), F(770) + k * 1.4, 0.55, what="Ennio snores standing up" if k == 0 else "")
ev(G.clink(r, 1800, 0.05), F(838), 0.7, what="lamp click")
ev(G.babble(F(895 - 850), r, 125, 1.2, rate=6.0, active=0.9), F(850), 0.6, what="the soldier shouts")
ev(snore(r, 1.4, 140, 2200), F(855), 0.5)
ev(G.babble(F(950 - 906), r, 170, 1.1, rate=6.5, active=0.95) * 1.2, F(906), 0.65, what="Jack: IT WASN'T ME")
ev(G.whoa(r), F(992), 0.4, -0.3)
ev(cry(r), F(1028), 0.8, what="Jack cries")
ev(G.oof(r, "oof"), F(1066), 0.3)
ev(cuffs_click(r), F(1098), 0.9, what="Yuri's cuffs")
ev(G.whoosh(0.6, r, 0.7, 300, 3000), F(1230), 0.6)
ev(rustle(1.6, r) * 1.3, F(1239), 1.0, what="the backpack bursts: baguettes")
for k in range(10):
    ev(bonk(r) * 0.5, F(1255) + k * 0.12, 0.4, r.uniform(-0.6, 0.6))
ev(chime_coin(r) * 0.6, F(1300), 0.5, what="magnifier glint")
for k in range(5):
    ev(G.stroll_step(r, 0.3), F(1296) + k * 0.45, 0.4)
ev(snore(r, 1.6, 90, 2400) * 1.4, F(1466), 1.0, what="THE STATUE SNORES")
for k in range(4):
    ev(snore(r, 1.4, 120, 2600), F(1530) + k * 1.45, 0.6)
for k in range(8):
    ev(G.boot(r, 0.8), F(1611) + 0.05 * k, 0.5, r.uniform(-0.6, 0.6))
cue("sfx", F(1611), "heels click: the town salutes")
ev(snore(r, 0.6, 140, 0), F(1690), 0.6); ev(G.whoa(r), F(1696), 0.6, what="Gigio wakes")
ev(slide_whistle(0.4, 500, 1500, r), F(1709), 0.4)
for k in range(int((F(1885) - F(1812)) / 0.5)):
    ev(G.column_stomp(r, 0.5, foot=k % 2, boots=3)[0], F(1812) + k * 0.5, 0.6)
ev(cuffs_click(r), F(1843), 1.0, what="handcuffs on the mayor")
ev(G.oof(r), F(1846), 0.5)
ev(G.applause(3.2, r, 40), F(1890), 0.7, what="the town cheers the bronze mayor")
for k in range(5):
    ev(G.hurrah(r, 125 + 20 * k, 1.0), F(1895) + 0.3 * k, 0.5, r.uniform(-0.6, 0.6))
for f_ in [55, 104, 150, 212, 240, 300, 362, 415, 470, 505, 583, 630, 690, 765, 838, 900, 958, 1022, 1060, 1140, 1236, 1290, 1376, 1462, 1522, 1608, 1688, 1748, 1810, 1885, 1940]:
    ev(G.whoosh(0.6, r, 0.5), F(f_) - 0.28, 0.25)
cue("sfx", 0, "soft whooshes on cuts")
for f_ in [218, 396, 475, 535, 1239, 1495, 1775, 1843]:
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
    fh.write("# Sound cues — Gigioland\n\nMix: voice unchanged, music +3 dB (whole mix then mastered to -16 LUFS / -1.2 dBTP) (bed at voice -16 LU before the +3), SFX -6 dB, music ducked 3 dB under speech.\n\n")
    for t, kind, what in sorted(CUES):
        fh.write(f"- {t:6.2f} s (f{round(t*FPS)}) [{kind}] {what}\n")
print(f"voice {V_LU:.1f} LUFS, music {lu(music):.1f}, sfx {lu(sfx):.1f}, mix {lu(mix):.1f}; {mix.shape[1]/SR:.3f} s")
