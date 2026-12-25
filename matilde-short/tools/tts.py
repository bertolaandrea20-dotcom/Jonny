"""Narration with Kokoro (onnx), sentence by sentence so the intonation of each sentence is natural (commas are spoken
by the model itself, not stitched). Pauses between sentences are set by hand for comic timing: BEAT before a punchline
sentence, a normal gap otherwise. Word timings: the sentence's voiced span is split at its internal silences (matched to
its commas / colons), and words inside each clause get times proportional to their phoneme count.
usage: python tts.py MODEL_DIR SCRIPT_MD OUT_DIR [voice] [speed]
Script markup (stripped from captions by captions.py, which reads the same file): a line starting with '>' marks
every sentence on it as a punchline (a longer beat before it)."""
import sys, re, json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
from kokoro_onnx.tokenizer import Tokenizer
mdir, script, out = sys.argv[1:4]
voice = sys.argv[4] if len(sys.argv) > 4 else "am_michael"
speed = float(sys.argv[5]) if len(sys.argv) > 5 else 1.0
LANG = "en-gb" if voice.startswith("b") else "en-us"
k = Kokoro(f"{mdir}/kokoro-v1.0.onnx", f"{mdir}/voices-v1.0.bin")
tok = Tokenizer()
txt = open(script).read().split("## Script")[1].split("##")[0].strip().splitlines()[1:]
lines = [l.strip() for l in txt if l.strip()]
SAY = {"1957": "nineteen fifty-seven", "1958": "nineteen fifty-eight", "2200": "twenty-two hundred", "Kaputnik": "Ka-pootnik", "Civalleri": "Cheeval-lehree", "Matilde": "Mah-teel-deh", "Gigio": "Jee-joe"}
SR = 24000
GAP_SENT, GAP_LINE, BEAT = 0.28, 0.40, 0.72  # within a line / between lines / before a punchline


def nph(w):
    w = re.sub(r"[^\w'-]", "", w)
    return max(1, len(tok.phonemize(SAY.get(w, w), LANG).replace(" ", ""))) if w else 1


def silences(y, min_len=0.09, thr=0.012):
    """internal silent runs (start, end) in samples, longest first"""
    e = np.convolve(np.abs(y) > thr, np.ones(int(0.01 * SR)), "same") > 0
    runs, i, n = [], 0, len(e)
    while i < n:
        if not e[i]:
            j = i
            while j < n and not e[j]: j += 1
            if j - i >= min_len * SR and i > 0 and j < n: runs.append((i, j))
            i = j
        else: i += 1
    return sorted(runs, key=lambda r: r[0] - r[1])


audio, words, t = [np.zeros(int(.25 * SR))], [], .25
for li, raw in enumerate(lines):
    punch = raw.startswith(">")
    line = raw.lstrip("> ").strip()
    sents = [x.strip() for x in re.findall(r"[^.?!]+(?:[.?!]|$)", line) if x.strip()]
    for si, s in enumerate(sents):
        if li or si:  # the pause before this sentence
            g = BEAT if punch else (GAP_SENT if si else GAP_LINE)
            audio.append(np.zeros(int(g * SR))); t += g
        say = s
        for a, b in SAY.items(): say = say.replace(a, b)
        y, _ = k.create(say, voice=voice, speed=speed, lang=LANG)
        y = np.asarray(y, dtype=np.float32)
        idx = np.nonzero(np.abs(y) > 0.01)[0]
        a, b = (idx[0], idx[-1]) if len(idx) else (0, len(y))
        y = y[max(0, a - 240): b + 480]
        off = min(240, a)
        # clauses split at , : ;  -> match to the longest internal silences, in time order
        clauses = [c.strip() for c in re.findall(r"[^,:;]+[,:;]?", s) if c.strip()]
        sil = sorted(silences(y[off: len(y) - 480])[: len(clauses) - 1])
        if len(sil) < len(clauses) - 1:  # model ran a comma together: treat as one clause there
            clauses = [" ".join(clauses)] if not sil else clauses[: len(sil)] + [" ".join(clauses[len(sil):])]
        bounds = [0] + [x for r in sil for x in r] + [len(y) - 480 - off]
        for ci, c in enumerate(clauses):
            c0, c1 = t + (off + bounds[2 * ci]) / SR, t + (off + bounds[2 * ci + 1]) / SR
            ws = c.split(); wts = np.array([nph(w) + 1.0 for w in ws], float)
            edges = c0 + (c1 - c0) * np.concatenate([[0], np.cumsum(wts) / wts.sum()])
            for w, s0, s1 in zip(ws, edges[:-1], edges[1:]):
                words.append({"word": re.sub(r"[^\w'-]", "", w), "start": round(float(s0), 3), "end": round(float(s1), 3), "line": li})
        audio.append(y); t += len(y) / SR
audio.append(np.zeros(int(.8 * SR)))
y = np.concatenate(audio); y = y / max(1e-6, np.abs(y).max()) * 0.89
sf.write(f"{out}/voice.wav", y, SR, subtype="PCM_16")
json.dump(words, open(f"{out}/words.json", "w"), indent=0)
print(f"{len(words)} words, {len(y)/SR:.2f} s, {len(words)/(len(y)/SR):.2f} w/s")
