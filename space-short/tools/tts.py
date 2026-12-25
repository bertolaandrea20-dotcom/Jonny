"""Narration with Kokoro (onnx). Synthesises clause by clause so word timings are exact at clause edges;
words inside a clause get times proportional to letter count (+ a constant), trimmed to the clause's voiced span.
usage: python tts.py MODEL_DIR SCRIPT_MD OUT_DIR [voice] [speed]"""
import sys, re, json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
mdir, script, out = sys.argv[1:4]
voice = sys.argv[4] if len(sys.argv) > 4 else "am_michael"
speed = float(sys.argv[5]) if len(sys.argv) > 5 else 1.0
k = Kokoro(f"{mdir}/kokoro-v1.0.onnx", f"{mdir}/voices-v1.0.bin")
txt = open(script).read().split("## Script")[1].split("##")[0].strip().splitlines()[1:]
lines = [l.strip() for l in txt if l.strip()]
# TTS-only respellings (captions keep the script spelling)
SAY = {"Baiae": "Bye-eye", "1957": "nineteen fifty-seven", "1958": "nineteen fifty-eight", "2200": "twenty-two hundred", "Kaputnik": "Ka-pootnik"}
SR = 24000; GAP = {",": .10, ".": .38, "?": .42, "!": .38, ":": .2}
audio, words, t = [np.zeros(int(.25 * SR))], [], .25
for li, line in enumerate(lines):
    # sentence-level splits keep '?' pauses; clause split on commas
    sents = [x for x in re.findall(r"[^.?!]+(?:[.?!]|$)", line) if x.strip()]
    for s in sents:
        clauses = re.findall(r"[^,]+,?", s.strip())
        for c in clauses:
            c = c.strip()
            if not c: continue
            say = c
            for a, b in SAY.items(): say = say.replace(a, b)
            y, sr = k.create(say, voice=voice, speed=speed, lang="en-us")
            y = np.asarray(y, dtype=np.float32)
            env = np.abs(y) > 0.01
            idx = np.nonzero(env)[0]
            a, b = (idx[0], idx[-1]) if len(idx) else (0, len(y))
            y = y[max(0, a - 240): b + 480]
            v0, v1 = t + min(240, a) / SR, t + (len(y) - 480) / SR
            ws = c.split(); wts = np.array([len(re.sub(r"\W", "", w)) + 2.5 for w in ws])
            edges = v0 + (v1 - v0) * np.concatenate([[0], np.cumsum(wts) / wts.sum()])
            for w, s0, s1 in zip(ws, edges[:-1], edges[1:]):
                words.append({"word": re.sub(r"[^\w'-]", "", w), "start": round(float(s0), 3), "end": round(float(s1), 3), "line": li})
            audio.append(y); t += len(y) / SR
            g = GAP.get(c[-1], .06) if c != clauses[-1].strip() or c[-1] == "," else GAP.get(c[-1], .3)
            audio.append(np.zeros(int(g * SR))); t += g
audio.append(np.zeros(int(.6 * SR)))
y = np.concatenate(audio); y = y / max(1e-6, np.abs(y).max()) * 0.89
sf.write(f"{out}/voice.wav", y, SR, subtype="PCM_16")
json.dump(words, open(f"{out}/words.json", "w"), indent=0)
print(f"{len(words)} words, {len(y)/SR:.2f} s, {len(words)/(len(y)/SR):.2f} w/s")
