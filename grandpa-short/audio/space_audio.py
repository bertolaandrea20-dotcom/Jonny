# Sound for "The Grapefruit That Won": an original score + synthesized SFX timed to the picture (frames from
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

FPS, TOTAL = 30, 2024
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

# A hook (0 - 5.3): bright space-age theme on vibes + light march, then a deflating trombone on "four feet"
oompah(0.0, THEME_CH, 0.5, stop=F(126))
melody(0.0, THEME[:12], "vibes", 0.6, stop=F(126))
snare_bar(0.0, 2, 0.3, stop=F(124))
roll(F(126), F(146), 0.1, 0.5)
wahwah(F(150), ("C4", "B3", "Bb3", "A3"), 0.65, 0.12, 0.6)
put(I.cymbal(0.7, R, 2.4), F(160), 0.4)
cue("music", 0.0, "A hook: theme on vibes over a light oompah, snare roll on the lift-off, trombone sag on 'four feet', cymbal on the flash")
# B Sputnik (5.3 - 10.3): eerie A minor pad + glock arpeggios
arps(F(162), ["Am", "F", "Dm", "E"], "glock", 1.25, 0.4)
put(I.pad([f2(nm("A2")), f2(nm("E3"))], F(309 - 162), 0.25, R, warm=500), F(162), 0.3)
cue("music", F(162), "B Sputnik: A minor pad + glock arpeggios")
# C yard (10.3 - 13.1): quiet; one low nervous brass on "America"
put(I.brass(f2(nm("Eb3")), 1.0, 0.6, R, "horn", fall=-2), F(374), 0.35)
put(I.pad([f2(nm("C3")), f2(nm("Eb3")), f2(nm("Gb3"))], 1.6, 0.25, R, warm=500), F(374), 0.3)
cue("music", F(374), "C yard: low nervous brass + dim chord on 'America'")
# D Soviets again (13.1 - 16.7): snare roll -> brass stab on 'launched'; glock sting on 'dog'
roll(F(398), F(429), 0.12, 0.6)
for nn in ["A3", "C4", "E4", "A4"]:
    put(I.brass(f2(nm(nn)), 0.7, 0.8, R, "stab"), F(429), 0.33)
put(I.timpani(f2(nm("A2")), 0.8, R), F(429), 0.6)
melody(F(478), [("E6", .5), ("G6", .5), ("C7", 1)], "glock", 0.55)
cue("music", F(398), "D Soviet launch: roll -> A minor stab + timpani; glock 'ding-ding' on the dog")
# E Navy hurries (16.7 - 20.8): the theme as a brisk march on horns
t0 = F(503)
oompah(t0, THEME_CH, 0.6, stop=F(622))
melody(t0, THEME[:12], "horn", 0.7, stop=F(622) - 0.05, k=0.95)
snare_bar(t0, 2, 0.38, stop=F(622))
put(I.triangle(0.6, R), F(604), 0.5)
cue("music", t0, "E Navy hurries: march (horns), triangle ding on 'grapefruit'")
# F launch (20.8 - 25.9): roll, hopeful chord on 'lit', a sliding trombone as it sinks, then silence for the boom
roll(F(630), F(664), 0.1, 0.55)
pad(F(666), 1.3, "C", 0.4)
wahwah(F(708), ("G3", "Gb3", "F3", "E3"), 0.7, 0.33, 0.9)
cue("music", F(630), "F launch: roll -> hopeful C chord on 'lit', 'wah-wah-wah-waaah' as it sinks; music out for the fireball")
# G thrown clear (25.9 - 30.2): a pizzicato 'luckily' figure, slide whistle carries the satellite
t0 = F(800)
for k, nn in enumerate(["C5", "E5", "G5", "E5", "F5", "D5", "B4", "G4", "C5", "E5", "G5", "C6"]):
    put(I.pluck(f2(nm(nn)), 0.55, R, 0.5), t0 + k * 0.25, 0.45, 0.25 * (-1) ** k)
cue("music", t0, "G luckily: pizzicato figure")
# H newspapers (30.2 - 33.5): oompah in minor, a brass 'bwomp' on each name
oompah(F(910), ["Am", "Dm", "E", "Am"], 0.45, stop=F(1002))
for f_, nn in [(952, "A2"), (964, "G2"), (982, "F2")]:
    put(I.brass(f2(nm(nn)), 0.3, 0.75, R, "tuba"), F(f_), 0.55)
cue("music", F(910), "H newspapers: minor oompah, tuba bwomp on each nickname")
# I UN (33.5 - 38.4): stately strings (pad) + a polite horn line, sting on 'backward nations'
for k, ch in enumerate(["F", "C", "Dm", "G7"]):
    pad(F(1008) + k * 1.0, 1.2, ch, 0.3)
melody(F(1008), [("A4", 1), ("C5", 1), ("F5", 2), ("E5", 1), ("D5", 1), ("C5", 2)], "soft", 0.4, stop=F(1118))
for nn in ["B3", "D4", "F4", "Ab4"]:
    put(I.brass(f2(nm(nn)), 0.45, 0.85, R, "stab"), F(1131), 0.33)
put(I.timpani(f2(nm("G2")), 0.7, R), F(1131), 0.5)
cue("music", F(1008), "I UN: stately pad + soft horn line, diminished stab on 'backward nations'")
# J orbit lesson (38.4 - 48.4): bouncy plucks + glock theme, building toward 'you never land'
t0 = F(1158)
for k, ch in enumerate(["C", "F", "C", "G7", "Am", "F", "G7", "C"]):
    tb = t0 + k * 2.0
    if tb >= F(1440):
        break
    put(I.brass(f2(nm(CHORD[ch][0])), Q * 0.6, 0.4, R, "tuba"), tb, 0.45)
    put(I.brass(f2(nm(CHORD[ch][0]) + 7), Q * 0.6, 0.35, R, "tuba"), tb + 1.0, 0.45)
    for j in range(4):
        put(I.pluck(f2(nm(CHORD[ch][1 + j % 3])), 0.4, R, 0.6), tb + 0.5 + j * 0.5, 0.33, 0.3)
melody(F(1316), THEME, "glock", 0.5, stop=F(1426), k=0.85)
put(I.cymbal(0.4, R, 2.0), F(1419), 0.3)
cue("music", t0, "J orbit lesson: plucks + tuba; theme on glock as the ball circles")
# K air + Sputnik burns (48.4 - 53.2): low pad, falling figure
pad(F(1455), 1.6, "Dm", 0.3, 600)
pad(F(1500), 2.8, "Am", 0.3, 600)
melody(F(1540), [("E5", 1), ("D5", 1), ("C5", 1), ("A4", 2)], "vibes", 0.45)
cue("music", F(1455), "K air / burn-up: low pads, falling vibes")
# L March 1958 (53.2 - 56.3): triumphant theme on horns, cymbal on 'grapefruit up'
roll(F(1600), F(1627), 0.1, 0.5)
t0 = F(1629)
oompah(t0, ["C", "F"], 0.65, stop=F(1690))
melody(t0, THEME[:8], "horn", 0.85, stop=F(1690))
put(I.cymbal(0.75, R, 2.4), F(1654), 0.45)
cue("music", F(1600), "L success: roll -> theme on full horns, cymbal on 'grapefruit up'")
# M high orbit (56.3 - 57.7): airy pad
pad(F(1690), 1.6, "F", 0.3)
# N Khrushchev (57.7 - 60.1): a cheeky tuba 'oom-pa' under the laugh, glock 'ding' on 'grapefruit satellite'
for k in range(4):
    put(I.brass(f2(nm(["C2", "G2"][k % 2])), 0.25, 0.5, R, "tuba"), F(1742) + k * 0.5, 0.45)
melody(F(1771), [("G6", .5), ("C7", 1)], "glock", 0.55)
cue("music", F(1742), "N Khrushchev: cheeky tuba, glock ding on 'grapefruit satellite'")
# O ending (60.1 - 67.5): the theme slowed on music box over warm pads, final C
t0 = F(1812)
for k, ch in enumerate(["C", "Am", "F", "G7", "C"]):
    pad(t0 + k * 1.4, 1.6 if k < 4 else 2.8, ch, 0.32)
melody(t0, THEME, "musicbox", 0.5, k=0.62, stop=F(1990))
put(I.vibes(f2(nm("C5")), 0.45, R, 2.4), F(1987), 0.4)
put(I.glock(f2(nm("E6")), 0.35, R, 2.0), F(1990), 0.3)
cue("music", t0, "O ending: theme on music box, final C on '2200'")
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

# beds: ocean + breeze at the Cape, crickets in the yard, wind on the steppe, a hall murmur at the UN, a faint hum in space
CAPE = [(0, 160), (500, 1005), (1596, 1690)]
cape = np.clip(sum(span_env(F(a), F(b), 0.25, 0.3) for a, b in CAPE), 0, 1)
s_bed += st(G.water_bed(DUR, r, close=0.25, slosh_rate=0.35)[:N] * cape) * 0.8 + st(G.breeze(DUR, r, 0.8)[:N] * cape) * 0.6
place(s_bed, st(G.crickets(F(394 - 309), r)) * 0.8, F(309))
place(s_bed, st(G.breeze(F(461 - 394), r, 1.0)) * 0.7, F(394))
place(s_bed, widen(G.babble(F(1153 - 1005), r, 130, 1.0), r) * 0.35, F(1005))
place(s_bed, widen(G.babble(F(1804 - 1732), r, 140, 1.0), r) * 0.4, F(1732))
SPACE = [(160, 309), (461, 500), (1153, 1596), (1690, 1732), (1804, TOTAL)]
hum = lp(colored(N, r, -2.0), 200) * 0.5
s_bed += st(hum * np.clip(sum(span_env(F(a), F(b), 0.3, 0.3) for a, b in SPACE), 0, 1)) * 0.5
cue("bed", 0, "beds: surf + breeze at the Cape, crickets in the yard, steppe wind, UN murmur, low hum in space")
# shot 1: TV crowd murmur, ignition, a puny lift, a sputter
place(s_bed, widen(G.babble(F(160), r, 150, 1.0), r) * 0.3, 0.0)
ev(roar(F(160 - 128), r, cut=380) * np.linspace(0.3, 1, ns(F(160 - 128))), F(128), 0.9, what="Vanguard ignition rumble (hook)")
ev(G.whoa(r), F(150), 0.5, -0.3, what="press 'whoa' on 'feet'")
ev(G.whoosh(1.0, r, 0.5), F(160) - 0.5, 0.7, what="flash whoosh")
# shot 2: Sputnik's beep
beeps(F(170), F(309), 1000, 0.6, 0.55)
cue("sfx", F(170), "Sputnik 'beep ... beep' (1 kHz, 0.22 s every 0.6 s)")
# shot 3: through the radio
ev(static(F(394 - 309), r), F(309), 1.0)
beeps(F(313), F(394), 1000, 0.6, 0.5, radio=True)
cue("sfx", F(313), "the beep through a radio, with static")
# shot 4: the R-7 roars, engineers cheer
ev(roar(F(461 - 426), r, lo=45, cut=600) * np.linspace(0.6, 1, ns(F(461 - 426))), F(426), 1.0, what="R-7 roar on 'launched'")
for k in range(3):
    ev(G.hurrah(r, 140 + 20 * k, 1.0), F(432) + 0.15 * k, 0.45, 0.4 - 0.3 * k)
# shot 5: a dog, a beep
ev(arf(r), F(481), 0.7, what="dog: arf")
ev(arf(r, 560), F(489), 0.5)
beeps(F(463), F(500), 1100, 0.6, 0.3)
# shot 6: hurrying footsteps, a 'ding' for the grapefruit
for k in range(22):
    ev(G.boot(r, 0.5) * 0.6, F(500) + k * 0.19 + r.uniform(0, 0.03), 0.5, r.uniform(-0.5, 0.5))
cue("sfx", F(500), "hurrying footsteps")
# shot 7: countdown hush, ignition, rise, sink, BOOM
ev(roar(F(745 - 664), r, cut=450) * np.concatenate([np.linspace(0.3, 1, ns(F(30))), np.ones(ns(F(745 - 664)) - ns(F(30)))]), F(664), 1.0, what="Vanguard ignition on 'lit'")
ev(G.creak(1.0, r, 50, 80, G.TIMBER) * 0.5, F(709), 0.6, what="the rocket sags back down")
ev(slide_whistle(0.9, 900, 300, r), F(709), 0.5)
ev(boom(r, 1.2), F(746), 1.6, what="FIREBALL boom")
ev(G.whoa(r), F(752), 0.5, 0.3)
ev(G.whoa(r), F(755), 0.45, -0.3)
ev(G.whoosh(0.8, r, 0.5), F(740) - 0.3, 0.4)
# shot 8: debris, the satellite whistles over and lands in the bushes, beeping
for k in range(14):
    ev(G.clink(r), F(780) + r.uniform(0, 2.0), 0.3, r.uniform(-0.6, 0.6))
ev(slide_whistle(F(850 - 778), 600, 1800, r)[: ns(F(36))], F(778), 0.5, what="slide whistle: the satellite flies")
ev(slide_whistle(F(36), 1800, 500, r), F(814), 0.5)
ev(rustle(0.6, r), F(849), 0.8, what="lands in the bushes: rustle + thud")
ev(plop(r), F(850), 0.7)
beeps(F(876), F(906), 1000, 0.6, 0.45)
cue("sfx", F(876), "still beeping")
# shot 9: newspapers
for f_ in [931, 952, 964, 982]:
    ev(G.whoosh(0.35, r, 0.6), F(f_ - 4) - 0.1, 0.5)
    ev(paper_slap(r), F(f_ + 4), 0.6)
cue("sfx", F(927), "newspaper whoosh + slap x4 (931, 952, 964, 982)")
# shot 10: the UN: murmur, a gasp on 'backward nations'
for k in range(4):
    ev(G.whoa(r), F(1133) + 0.08 * k, 0.3, r.uniform(-0.6, 0.6))
cue("sfx", F(1133), "UN gasp after 'backward nations'")
# shot 11: throws, plops, the orbit whoosh, the bonk
for f_ in [1196, 1250, 1313]:
    ev(G.whoosh(0.4, r, 0.5, 600, 3000), F(f_), 0.5)
ev(plop(r), F(1223), 0.55, what="ball plops (near)")
ev(plop(r) * 0.8, F(1291), 0.5, what="ball plops (farther)")
ev(G.whoosh(F(1428 - 1316), r, 0.5, 300, 1800, 0.9) * 0.8, F(1316), 0.6, what="orbit whoosh")
ev(bonk(r), F(1428), 0.9, what="BONK: the ball comes round")
ev(G.oof(r, "ow", 260), F(1430), 0.45)
# shot 12: the air slows it: sizzle, then a thud
ev(sizzle(F(1490 - 1458), r), F(1458), 0.45, what="sizzle through the air")
ev(plop(r), F(1492), 0.45)
# shot 13: Sputnik burns up
beeps(F(1500), F(1560), 1000, 0.6, 0.35)
ev(sizzle(F(1574 - 1508), r) * 1.2, F(1508), 0.6, what="Sputnik burns: sizzle rising")
ev(boom(r, 0.4) * 0.6, F(1574), 0.6, what="poof (burned up)")
# shot 14: Vanguard goes up, the press cheers
ev(roar(F(1690 - 1612), r, cut=550) * np.linspace(0.5, 1.0, ns(F(1690 - 1612))), F(1612), 1.0, what="Vanguard roar (March 1958)")
for k in range(4):
    ev(G.hurrah(r, 130 + 25 * k, 1.0), F(1634) + 0.2 * k, 0.5, r.uniform(-0.5, 0.5))
ev(G.applause(2.0, r, 20), F(1640), 0.5)
# shot 15: the grapefruit's own beep (higher)
beeps(F(1694), F(1732), 1250, 0.5, 0.35)
# shot 16: Khrushchev laughs
ev(laugh(r, 115, 7), F(1742), 0.8, what="Khrushchev laughs")
ev(laugh(r, 125, 4) * 0.6, F(1790), 0.6)
# shot 17: faint beeps, then quiet
beeps(F(1857), F(1960), 1250, 0.7, 0.22)
# soft whooshes on cuts
for f_ in [126, 394, 500, 549, 600, 625, 656, 776, 845, 906, 1005, 1038, 1120, 1153, 1240, 1418, 1497, 1596, 1690, 1732, 1804, 1844]:
    ev(G.whoosh(0.6, r, 0.5), F(f_) - 0.28, 0.3)
cue("sfx", 0, "soft whooshes on cuts")
for f_ in [666, 1428, 1629, 1771]:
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
    fh.write("# Sound cues — The Grapefruit That Won\n\nMix: voice unchanged, music +3 dB (whole mix then mastered to -16 LUFS / -1.2 dBTP) (bed at voice -16 LU before the +3), SFX -6 dB, music ducked 3 dB under speech.\n\n")
    for t, kind, what in sorted(CUES):
        fh.write(f"- {t:6.2f} s (f{round(t*FPS)}) [{kind}] {what}\n")
print(f"voice {V_LU:.1f} LUFS, music {lu(music):.1f}, sfx {lu(sfx):.1f}, mix {lu(mix):.1f}; {mix.shape[1]/SR:.3f} s")
