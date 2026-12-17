"""Render one day's reel: content JSON -> Hinglish voice (edge-tts) -> 1080x1920 MP4
with the character pose per section, Sanskrit on screen and burned-in subtitles.

usage: python pipeline/render.py content/2026-12-17.json out/reel.mp4
"""
import asyncio
import json
import os
import subprocess
import sys
from pathlib import Path

import edge_tts

VOICE = "hi-IN-MadhurNeural"  # the channel's one voice: never change it per day
RATE = "+10%"
FONT = os.environ.get("REEL_FONT", "Noto Sans Devanagari")
POSES = Path(__file__).resolve().parent.parent / "character"
FPS = 30


async def tts(text, mp3):
    """Speak text into mp3; return sentence cues as (start_s, end_s, text)."""
    cues, audio = [], bytearray()
    async for ch in edge_tts.Communicate(text, VOICE, rate=RATE).stream():
        if ch["type"] == "audio":
            audio += ch["data"]
        elif ch["type"].endswith("Boundary"):
            cues.append((ch["offset"] / 1e7, (ch["offset"] + ch["duration"]) / 1e7, ch["text"]))
    if not audio:
        raise RuntimeError(f"edge-tts returned no audio for: {text[:40]}")
    mp3.write_bytes(audio)
    return cues


def duration(f):
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(f)])
    return float(out)


def chunks(start, end, text, n=4):
    """Split one spoken sentence into n-word subtitle pieces, timed by length."""
    words = text.split()
    groups = [" ".join(words[i:i + n]) for i in range(0, len(words), n)]
    total = sum(map(len, groups)) or 1
    t = start
    for g in groups:
        d = (end - start) * len(g) / total
        yield t, t + d, g
        t += d


def ts(t):
    return f"{int(t // 3600)}:{int(t % 3600 // 60):02}:{t % 60:05.2f}"


def esc(t):
    return t.replace("\\", "/").replace("{", "(").replace("}", ")").replace("\n", "\\N")


ASS_HEAD = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,{FONT},62,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,1,0,0,0,100,100,0,0,1,5,2,2,70,70,330,1
Style: Top,{FONT},66,&H0066D9FF,&H00FFFFFF,&H00301018,&HA0301018,1,0,0,0,100,100,0,0,3,22,0,8,80,80,200,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""


def main(content_path, out_path):
    c = json.loads(Path(content_path).read_text(encoding="utf-8"))
    out = Path(out_path).resolve()
    work = out.parent / (out.stem + "_work")
    work.mkdir(parents=True, exist_ok=True)

    events, vin, ain, filters, t0 = [], [], [], [], 0.0
    secs = c["sections"]
    for i, s in enumerate(secs):
        mp3 = work / f"{i}.mp3"
        cues = asyncio.run(tts(s["say"], mp3))
        d = duration(mp3)
        for a, b, txt in cues:
            events += [("Sub", t0 + x, t0 + y, g) for x, y, g in chunks(a, b, txt)]
        if s.get("show"):
            events.append(("Top", t0, t0 + d, s["show"]))
        img = POSES / f"{s['pose']}.png"
        if img.exists():
            vin += ["-loop", "1", "-framerate", str(FPS), "-t", f"{d:.3f}", "-i", str(img)]
        else:  # placeholder until the character art is added
            print(f"warning: {img.name} missing, using plain background")
            vin += ["-f", "lavfi", "-t", f"{d:.3f}", "-i", f"color=c=0x24103a:s=1080x1920:r={FPS}"]
        ain += ["-i", str(mp3)]
        n = max(round(d * FPS), 1)
        # slow push-in on the still pose gives the 2.5D camera feel
        filters.append(
            f"[{i}:v]scale=1620:2880:force_original_aspect_ratio=increase,crop=1620:2880,"
            f"zoompan=z='1+0.08*on/{n}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=1080x1920:fps={FPS},"
            f"setsar=1[v{i}]")
        t0 += d

    lines = [f"Dialogue: 0,{ts(a)},{ts(b)},{st},,0,0,0,,{esc(t)}" for st, a, b, t in events]
    (work / "subs.ass").write_text(ASS_HEAD + "\n".join(lines) + "\n", encoding="utf-8")

    k = len(secs)
    pairs = "".join(f"[v{i}][{k + i}:a]" for i in range(k))
    graph = ";".join(filters) + f";{pairs}concat=n={k}:v=1:a=1[v][a];[v]ass=subs.ass[vo]"
    # cwd=work so the ass filter gets a relative path (Windows drive colons break it)
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", *vin, *ain, "-filter_complex", graph,
         "-map", "[vo]", "-map", "[a]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20",
         "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(out)],
        cwd=work, check=True)
    print(f"rendered {out} ({t0:.1f}s)")
    if t0 > 90:
        raise SystemExit("reel is longer than 90s: shorten the script")


if __name__ == "__main__":
    main(*sys.argv[1:3])
