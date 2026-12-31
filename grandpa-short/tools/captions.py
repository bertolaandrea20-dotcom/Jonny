"""Burned-in captions: ASS subtitles from voice/words.json (word times) + SCRIPT.md (punctuation).
Chunks of up to 3 words (break after punctuation), the spoken word highlighted, a small pop on each new chunk.
usage: python tools/captions.py SCRIPT.md voice/words.json out/captions.ass
Burn with ffmpeg: -vf "...,ass=out/captions.ass"  (PlayRes 1440x2560; libass scales it to any output size)."""
import json, re, sys

script, words_path, out = sys.argv[1:4]
txt = open(script).read().split("## Script")[1].split("##")[0].strip().splitlines()[1:]
toks = " ".join(l.strip().lstrip("> ") for l in txt if l.strip()).split()
W = json.load(open(words_path))
assert len(toks) == len(W), (len(toks), len(W))
for w, t in zip(W, toks):
    assert re.sub(r"[^\w'-]", "", t) == w["word"], (t, w["word"])
    w["text"] = t

MAXW, MAXC = 3, 18
chunks, cur = [], []
for i, w in enumerate(W):
    cur.append(w)
    nxt = W[i + 1] if i + 1 < len(W) else None
    full = len(cur) >= MAXW or (nxt and len(" ".join(x["text"] for x in cur + [nxt])) > MAXC)
    if re.search(r"[.,?!:;]$", w["text"]) or full or not nxt or nxt["line"] != w["line"]:
        chunks.append(cur); cur = []

def ts(t):
    cs = int(round(t * 100)); return f"{cs // 360000}:{cs // 6000 % 60:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}"

YEL = r"{\c&H3FD8FF&}"  # #FFD83F (ASS is BGR)
WHT = r"{\c&HFFFFFF&}"
ev = []
for ci, ch in enumerate(chunks):
    end = ch[-1]["end"] + 0.35
    if ci + 1 < len(chunks): end = min(end, chunks[ci + 1][0]["start"])
    for wi, w in enumerate(ch):
        a = w["start"]; b = ch[wi + 1]["start"] if wi + 1 < len(ch) else end
        if b - a < 0.01: continue
        body = " ".join((YEL + x["text"] + WHT) if k == wi else x["text"] for k, x in enumerate(ch))
        pop = r"\fscx82\fscy82\t(0,90,\fscx100\fscy100)" if wi == 0 else ""
        ev.append(f"Dialogue: 0,{ts(a)},{ts(b)},Cap,,0,0,0,,{{\\pos(720,1835){pop}}}{body}")

head = """[Script Info]
ScriptType: v4.00+
PlayResX: 1440
PlayResY: 2560
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Inter Display Black,150,&H00FFFFFF,&H00FFFFFF,&H00101010,&H80000000,0,0,0,0,100,100,1,0,1,12,6,5,50,50,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
open(out, "w").write(head + "\n".join(ev) + "\n")
print(f"{len(chunks)} chunks, {len(ev)} events -> {out}")
