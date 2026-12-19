# Sound for "The Road Across the Sea": an original score + synthesized SFX timed to the picture (frames from
# src/videos/roman/story.ts + cast.ts), mixed under the narration with the user's standard mix:
#   voice unchanged, music +3 dB, SFX -6 dB (against "naive" levels: music bed at voice -16 LU, SFX events at voice -6 LU).
# Output: audio/out/mix.wav (48 kHz stereo, exact picture length) + stems + cues.md.
# Usage: python audio/roman_audio.py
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

FPS, TOTAL = 30, 2090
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

# ---------------------------------------------------------------- music (original, F major / D minor, 120 bpm)
Q = 0.5
m = np.zeros((2, N))
R = rng(39)
f2 = I.m2f
NOTE = {n: i for i, n in enumerate(["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"])}
def nm(s):  # "C5" -> midi
    return 12 * (int(s[-1]) + 1) + NOTE[s[:-1]]
CHORD = {"F": ["F2", "A3", "C4", "F4"], "Gm": ["G2", "Bb3", "D4", "G4"], "C7": ["C3", "Bb3", "E4", "G4"], "Bb": ["Bb1", "D4", "F4", "Bb3"],
         "Dm": ["D2", "A3", "D4", "F4"], "A": ["A1", "C#4", "E4", "A3"], "Am": ["A1", "C4", "E4", "A3"], "C": ["C3", "E4", "G4", "C4"]}
THEME = [("C5", 1), ("A4", .5), ("C5", .5), ("F5", 1), ("C5", 1), ("D5", 1), ("Bb4", .5), ("D5", .5), ("G5", 1.5), ("F5", .5),
         ("E5", 1), ("G5", .5), ("E5", .5), ("C5", 1), ("Bb4", 1), ("A4", 1), ("C5", 1), ("F5", 2)]
THEME_CH = ["F", "Gm", "C7", "F"]

def put(x, t, g=1.0, p=0.0):
    x = np.asarray(x, float)
    place(m, pan(x, p) if x.ndim == 1 else x, t, g)

def melody(t0, notes, inst="horn", vel=0.6, tr=0, beats=None, p=0.0, stop=None):
    t = t0
    for nn, b in notes:
        if stop is not None and t >= stop:
            break
        f = f2(nm(nn) + tr)
        d = b * Q
        if inst in ("horn", "tuba", "soft", "stab"):
            put(I.brass(f, d * 0.92, vel, R, inst), t, 0.5, p)
        elif inst == "glock":
            put(I.glock(f, vel, R, 1.4), t, 0.35, p)
        elif inst == "musicbox":
            put(I.musicbox(f, vel, R, 1.6), t, 0.45, p)
        elif inst == "pluck":
            put(I.pluck(f, vel, R, 0.8), t, 0.5, p)
        elif inst == "fife":
            put(I.fife(f, d * 0.9, vel, R), t, 0.3, p)
        t += d
    return t

def oompah(t0, chords, vel=0.55, bars_beats=4, pah=True, stop=None):
    t = t0
    for ch in chords:
        notes = CHORD[ch]
        for k in range(bars_beats):
            if stop is not None and t >= stop:
                return
            if k % 2 == 0:
                put(I.brass(f2(nm(notes[0]) + (7 if k == 2 else 0)), Q * 0.7, vel, R, "tuba"), t, 0.55, -0.1)
            elif pah:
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

def pad(t0, dur, chord, vel=0.4):
    put(I.pad([f2(nm(n)) for n in CHORD[chord][1:]], dur, vel, R), t0, 0.35)

# A hook (0 - 4.07): fanfare, theme bars 1-2, cymbal into the flash
oompah(0.0, ["F", "Gm"], 0.6, stop=F(122))
melody(0.0, THEME[:10], "horn", 0.75, stop=F(122) - 0.05)
snare_bar(0.0, 2, 0.4, stop=F(118))
put(I.cymbal(0.8, R, 2.6), F(122), 0.45)
put(I.timpani(f2(nm("F2")), 0.9, R), F(122), 0.6)
cue("music", 0.0, "A hook fanfare (theme bars 1-2), cymbal + timpani on the flash")
# B flashback (4.07 - 12.4): music box arpeggios in D minor over a warm pad
t = F(122) + 0.3
for ch in ["Dm", "Bb", "Gm", "A"]:
    pad(t, 2.2, ch, 0.35)
    for k, nn in enumerate(CHORD[ch][1:] + [CHORD[ch][2]]):
        put(I.musicbox(f2(nm(nn) + 12), 0.5, R, 1.6), t + k * 0.5, 0.4, 0.3 * (-1) ** k)
    t += 2.0
put(I.vibes(f2(nm("A4")), 0.5, R, 2.0), F(356), 0.35)
cue("music", F(122), "B flashback: music box arpeggios Dm-Bb-Gm-A")
# C Rome (12.4 - 15.67): snare roll up to "became emperor", brass stab + cymbal on 439, held chord
roll(F(378), F(439), 0.12, 0.7)
for nn in ["F3", "C4", "F4", "A4", "C5"]:
    put(I.brass(f2(nm(nn)), 0.9, 0.85, R, "stab"), F(439), 0.35)
put(I.cymbal(0.9, R, 3.0), F(439), 0.5)
put(I.timpani(f2(nm("F2")), 1.0, R), F(439), 0.7)
cue("music", F(378), "C Rome: snare roll -> brass stab chord + cymbal on 'emperor' (f439)")
# D ships + building (15.67 - 25.87): the march proper
t0 = F(470)
oompah(t0, THEME_CH * 2 + ["F"], 0.55, stop=F(776))
melody(t0, THEME, "glock", 0.55, stop=F(776))
melody(t0 + 8 * 4 * Q / 4 * 2, THEME, "horn", 0.6, stop=F(776))
snare_bar(t0, 5, 0.3, stop=F(776))
cue("music", t0, "D march: oompah, theme on glock then horns, snare")
# E rest stop (25.87 - 29.5): light plucks
t0 = F(776)
for k, ch in enumerate(["F", "C7"]):
    for j, nn in enumerate(CHORD[ch][1:] * 2 + [CHORD[ch][1]] * 2):
        put(I.pluck(f2(nm(nn)), 0.5, R, 0.7), t0 + k * 2 + j * Q / 2 * 1.0, 0.45, 0.25 * (-1) ** j)
    put(I.brass(f2(nm(CHORD[ch][0])), Q, 0.45, R, "tuba"), t0 + k * 2, 0.5)
cue("music", t0, "E rest stop: plucked strings")
# F the ride (29.5 - 35.9): full march, cymbal on the chariot
t0 = F(886)
oompah(t0, THEME_CH + ["F"], 0.62, stop=F(1078))
melody(t0, THEME, "horn", 0.8, stop=F(1078) - 0.1)
melody(t0, THEME, "glock", 0.45, tr=12, stop=F(1078) - 0.1)
snare_bar(t0, 4, 0.42, stop=F(1074))
put(I.cymbal(0.7, R, 2.0), F(972), 0.4)
put(I.triangle(0.7, R), F(926), 0.5)
cue("music", t0, "F ride: full march (horns + glock), triangle on 'breastplate', cymbal on the chariot")
# G calm (35.9 - 38.3): everything stops, one held pad + triangle
pad(F(1080), 2.6, "F", 0.3)
put(I.triangle(0.35, R, 2.0), F(1135), 0.4)
cue("music", F(1080), "G calm: march stops dead, held pad")
# H Neptune (38.3 - 42.1): tiptoe pizzicato in D minor + plodding tuba, a wobbly brass 'gulp'
t0 = F(1155)
tip = ["D4", "F4", "A4", "F4", "E4", "G4", "Bb4", "G4", "D4", "F4", "A4", "D5"]
for k, nn in enumerate(tip):
    put(I.pluck(f2(nm(nn)), 0.55, R, 0.5), t0 + k * 0.28, 0.5, 0.2)
    if k % 2 == 0:
        put(I.brass(f2(nm(["D2", "A1"][k // 2 % 2])), 0.22, 0.5, R, "tuba"), t0 + k * 0.28, 0.45)
put(I.brass(f2(nm("A3")), 0.7, 0.6, R, "horn", fall=-3), F(1226), 0.35)
cue("music", t0, "H Neptune: tiptoe pizzicato + tuba, falling horn on 'scared'")
# I explanation (42.1 - 54.6): bouncy plucks + glock, tuba bass; a 'bloop' with every arrow
t0 = F(1266)
bars = ["F", "C7", "F", "Bb", "F", "C7"]
for k, ch in enumerate(bars):
    tb = t0 + k * 2.0
    put(I.brass(f2(nm(CHORD[ch][0])), Q * 0.6, 0.45, R, "tuba"), tb, 0.45)
    put(I.brass(f2(nm(CHORD[ch][0]) + 7), Q * 0.6, 0.4, R, "tuba"), tb + 1.0, 0.45)
    for j in range(4):
        put(I.pluck(f2(nm(CHORD[ch][1 + j % 3])), 0.4, R, 0.6), tb + 0.5 + j * 0.5, 0.35, 0.3)
melody(t0 + 4.0, THEME[10:], "glock", 0.45)
cue("music", t0, "I explanation: bouncy plucks + tuba")
# J hundreds of hulls (54.6 - 58.2): build, theme on horns, cymbal swell
t0 = F(1639)
oompah(t0, ["Bb", "C7"], 0.6, stop=F(1745))
melody(t0, THEME[10:], "horn", 0.8, stop=F(1745) - 0.1)
roll(F(1700), F(1730), 0.1, 0.6)
put(I.cymbal(0.75, R, 2.4), F(1732), 0.45)
cue("music", t0, "J hulls: horns + roll, cymbal on 'whole road'")
# K grain (58.2 - 65): minor, sad brass fall on 'problem', slow tuba
put(I.brass(f2(nm("Bb3")), 1.2, 0.7, R, "horn", fall=-5), F(1758), 0.4)
t0 = F(1782)
for k, ch in enumerate(["Dm", "Gm", "Dm", "A"]):
    pad(t0 + k * 1.75, 1.9, ch, 0.3)
    put(I.brass(f2(nm(CHORD[ch][0])), 0.6, 0.45, R, "tuba"), t0 + k * 1.75, 0.45)
put(I.timpani(f2(nm("D2")), 0.7, R), F(1919), 0.5)
cue("music", F(1758), "K grain: sad falling horn on 'problem', minor pad")
# L ending (65 - 69.7): the theme slowed on music box, final F chord
t0 = F(1953)
melody(t0, [(n, b * 0.9) for n, b in THEME[:6]], "musicbox", 0.5)
pad(F(2005), 2.6, "F", 0.35)
put(I.vibes(f2(nm("F4")), 0.45, R, 2.6), F(2053), 0.4)
put(I.glock(f2(nm("C6")), 0.35, R, 2.0), F(2056), 0.3)
cue("music", t0, "L ending: theme on music box, final F")
m = fades(m, 0.0, 0.6)
m = m + 0.18 * convolve_st(m, make_ir(1.6, 4))[:, :N]

# ---------------------------------------------------------------- SFX
s_ev = np.zeros((2, N))   # events
s_bed = np.zeros((2, N))  # ambience beds
r = rng(41)
def ev(x, t, g=1.0, p=0.0, kind="sfx", what=""):
    x = np.asarray(x, float)
    place(s_ev, pan(x, p) if x.ndim == 1 else x, t, g)
    if what:
        cue(kind, t, what)

def span_env(a, b, fin=0.4, fout=0.4):
    e = np.zeros(N); i0, i1 = ns(a), ns(b)
    e[i0:i1] = 1.0
    k = ns(fin); e[i0:i0 + k] *= np.linspace(0, 1, k)[: len(e[i0:i0 + k])]
    k = ns(fout); e[max(i0, i1 - k):i1] *= np.linspace(1, 0, min(k, i1 - i0))
    return e
# beds: sea + breeze in the bay shots, crowd murmur in Rome, crickets on the golden terrace, room water in the bath
sea = G.water_bed(DUR, r, close=0.5, slosh_rate=0.6)
breeze = G.breeze(DUR, r, 0.8)
bay = np.zeros(N)
for a, b in [(0, 122), (470, 1370), (1515, 1848), (1948, TOTAL)]:
    bay += span_env(F(a), F(b), 0.25, 0.3)
bay = np.clip(bay, 0, 1)
s_bed += st(sea[:N] * bay) * 1.0 + st(breeze[:N] * bay) * 0.5
cr = G.crickets(F(372 - 122) + 0.5, r)
place(s_bed, st(cr) * 0.5, F(122))
place(s_bed, st(G.crickets(F(TOTAL - 1948), r)) * 0.4, F(1948))
for a, b in [(372, 470), (1848, 1948)]:
    bab = G.babble(F(b - a), r, 160, 1.0)
    place(s_bed, widen(bab, r) * 0.7, F(a))
bw = G.water_bed(F(1515 - 1370), r, close=1.0, slosh_rate=1.2)
place(s_bed, st(bw) * 0.8, F(1370))
# gull cries (bird chirps pitched as a sea bird) now and then over the bay
for t in [1.2, 17.5, 22.0, 31.0, 36.6, 43.5, 52.0, 56.5]:
    ev(G.bird_chirps(0.8, r, 1.2), t, 0.35, r.uniform(-0.6, 0.6))

def hoof(rr, hard=1.0):
    d = 0.12; tt_ = tt(d)
    k = modal(d, [(rr.uniform(650, 900), 0.7, 0.02), (rr.uniform(1500, 2100), 0.5, 0.012), (rr.uniform(2800, 3600), 0.3, 0.006)], rr)
    return (k + bp(rr.standard_normal(len(tt_)), 600, 5000, 1) * np.exp(-tt_ / 0.004) * 0.6) * hard

def hooves(a, b, rate, g=0.8, p=0.0):
    t = a
    k = 0
    while t < b:
        for off in (0, 0.12, 0.5, 0.62):
            ev(hoof(r, 0.8 + 0.2 * (k % 2)), t + off / rate * 1.0, g, p)
        t += 1.0 / rate; k += 1

def boots(a, b, rate=2.0, g=0.5, men=6):
    t = a
    while t < b:
        for j in range(men):
            ev(G.boot(r, 0.6) * 0.5, t + r.normal(0, 0.012), g / men ** 0.5, r.uniform(-0.4, 0.4))
        t += 1.0 / rate

hooves(0.0, F(122), 1.4, 0.7); cue("sfx", 0.0, "hooves on paving (trot) + guards' boots, shot 1")
boots(0.0, F(122), 2.0, 0.4)
ev(G.whoosh(1.0, r, 0.5), F(122) - 0.5, 0.7, what="flash whoosh")
for f in [46, 87, 197, 296, 437, 545, 597, 716, 852, 924, 972, 1205, 1427, 1483, 1700, 1780, 1917, 2025]:
    ev(G.whoosh(0.7, r, 0.5), F(f) - 0.3, 0.35)
cue("sfx", 0, "soft whooshes on every cut / glide key")
ev(G.hurrah(r, 170, 1.0) , F(439), 0.9, what="Rome: hurrah on 'emperor'")
ev(G.applause(3.0, r, 30), F(441), 0.7)
for k in range(30):  # ships creak and swish in as they slide into the rows
    t = F(470) + r.uniform(0, 5.5)
    ev(G.creak(r.uniform(0.6, 1.2), r, 70, 110, G.TIMBER), t, 0.35, r.uniform(-0.7, 0.7))
ev(G.splash_big(r) * 0.5, F(547), 0.4, what="anchor splash on 'anchored'")
for k in range(16):  # shovels: scrape + earth thud
    t = F(660) + k * 0.68 + r.uniform(0, 0.2)
    sc = bp(r.standard_normal(ns(0.25)), 1500, 6000, 2) * np.exp(-tt(0.25) / 0.08)
    ev(sc * 0.5, t, 0.5, r.uniform(-0.5, 0.5))
    ev(G.boot(r, 0.2) * 0.8, t + 0.45, 0.6, r.uniform(-0.5, 0.5))
cue("sfx", F(660), "shovel scrapes + earth thuds")
for k in range(14):  # paving blocks set down: stone clacks
    ev(hoof(r, 0.9), F(714) + k * 0.12 + r.uniform(0, 0.04), 0.7, r.uniform(-0.5, 0.5))
cue("sfx", F(714), "paving stone clacks")
place(s_bed, st(G.bubbles(F(886 - 776), r, 40) * 0.25), F(776))
cue("bed", F(776), "fountain trickle at the rest stop")
hooves(F(886), F(972), 1.45, 0.75)
ev(I.glock(f2(nm("E7")), 0.6, r, 1.2), F(926), 0.5, what="breastplate ding")
hooves(F(972), F(1078), 0.75 * 2, 0.6)
boots(F(972), F(1078), 2.14, 0.7, 10)
rum = lp(r.standard_normal(ns(F(1078 - 972))), 180) * 1.5
ev(rum, F(972), 0.6, what="chariot wheel rumble, double team, marching guards")
ev(G.oof(r, "oof"), F(1226), 0.55, 0.3, what="Neptune gulp on 'scared'")
for f in [1315, 1483, 1593, 1676]:
    bl = np.sin(phase(np.linspace(300, 900, ns(0.18)))) * np.exp(-tt(0.18) / 0.06)
    ev(bl, F(f), 0.45, what=f"bloop (arrows) f{f}")
ev(G.splash_big(r), F(1392), 0.8, what="bather sits: splash")
ov = bp(r.standard_normal(ns(1.4)), 300, 4000, 2) * np.exp(-tt(1.4) / 0.6)
ev(ov, F(1400), 0.6, what="tub overflows")
for k in range(4):
    ev(G.boot(r, 0.3), F(1525) + k * 0.6, 0.5)
ev(G.creak(1.2, r, 60, 90, G.TIMBER), F(1583) - 0.2, 0.6, what="ship sinks lower: hull groan")
ev(G.creak(1.4, r, 55, 85, G.TIMBER), F(1782), 0.4, what="grain ship creak")
sack = lp(r.standard_normal(ns(0.3)), 400) * np.exp(-tt(0.3) / 0.05) * 2
ev(sack, F(1919), 0.7, what="the last sack flops")
growl = lp(r.standard_normal(ns(1.2)), 120) * (0.5 + 0.5 * np.sin(np.linspace(0, 20, ns(1.2)))) * np.exp(-tt(1.2) / 0.6) * 2
ev(growl, F(1935), 0.5, what="a stomach growls on 'food left'")
for k, f in enumerate([439, 1176, 1400, 1583, 1919]):
    ev(np.sin(phase(np.linspace(80, 45, ns(0.25)))) * np.exp(-tt(0.25) / 0.07), F(f), 0.4)
cue("sfx", 0, "low thumps under the camera kicks (439, 1176, 1400, 1583, 1919)")
lampx = bp(r.standard_normal(ns(F(TOTAL - 1948))), 200, 2000, 1) * 0.03
place(s_bed, st(lampx), F(1948))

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
    fh.write("# Sound cues — The Road Across the Sea\n\nMix: voice unchanged, music +3 dB (whole mix then mastered to -16 LUFS / -1.2 dBTP) (bed at voice -16 LU before the +3), SFX -6 dB, music ducked 3 dB under speech.\n\n")
    for t, kind, what in sorted(CUES):
        fh.write(f"- {t:6.2f} s (f{round(t*FPS)}) [{kind}] {what}\n")
print(f"voice {V_LU:.1f} LUFS, music {lu(music):.1f}, sfx {lu(sfx):.1f}, mix {lu(mix):.1f}; {mix.shape[1]/SR:.3f} s")
