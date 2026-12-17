"""Render one day's reel: content JSON -> Hinglish voice (edge-tts) -> 1080x1920 MP4
with the character pose per section (moving camera + crossfades), Sanskrit on screen
and word-by-word highlighted captions.

usage: python pipeline/render.py content/2026-12-17.json out/reel.mp4
"""
import asyncio
import json
import os
import subprocess
import sys
import time
from pathlib import Path

import edge_tts

VOICE = "hi-IN-MadhurNeural"  # the channel's one voice: never change it per day
RATE = "+10%"
FONT = os.environ.get("REEL_FONT", "Noto Sans Devanagari")
POSES = Path(__file__).resolve().parent.parent / "character"
FPS = 30
XF = 0.35  # crossfade seconds between sections
TRANSITIONS = ["fade", "smoothleft", "fade", "smoothup"]


async def tts(text, mp3):
    """Speak text into mp3; return word timings as (start_s, end_s, word)."""
    words, audio = [], bytearray()
    async for ch in edge_tts.Communicate(text, VOICE, rate=RATE, boundary="WordBoundary").stream():
        if ch["type"] == "audio":
            audio += ch["data"]
        elif ch["type"] == "WordBoundary":
            words.append((ch["offset"] / 1e7, (ch["offset"] + ch["duration"]) / 1e7, ch["text"]))
    if not audio:
        raise RuntimeError(f"edge-tts returned no audio for: {text[:40]}")
    mp3.write_bytes(audio)
    return words


def duration(f):
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(f)])
    return float(out)


def caption_lines(words, n=3, gap=0.6):
    """Group timed words into short caption lines; a pause longer than gap starts a new line."""
    lines = []
    for w in words:
        if lines and len(lines[-1]) < n and w[0] - lines[-1][-1][1] < gap:
            lines[-1].append(w)
        else:
            lines.append([w])
    return lines


def karaoke(line, end):
    """ASS text where each word lights up as it is spoken (\\k is in centiseconds)."""
    parts = []
    for i, (s, _, t) in enumerate(line):
        nxt = line[i + 1][0] if i + 1 < len(line) else end
        parts.append(f"{{\\k{max(round((nxt - s) * 100), 1)}}}{esc(t)}")
    return "{\\fad(80,0)}" + " ".join(parts)


def ts(t):
    return f"{int(t // 3600)}:{int(t % 3600 // 60):02}:{t % 60:05.2f}"


def esc(t):
    return t.replace("\\", "/").replace("{", "(").replace("}", ")").replace("\n", "\\N")


def motion(i, n):
    """Camera move for section i over n frames; the face sits ~30% from the top."""
    face_y = "0.30*(ih-ih/zoom)"
    return [
        f"z='1+0.12*on/{n}':x='iw/2-iw/zoom/2':y='{face_y}'",           # slow push in
        f"z='1.14-0.12*on/{n}':x='iw/2-iw/zoom/2':y='{face_y}'",        # slow pull out
        f"z='1.10':x='(iw-iw/zoom)*on/{n}':y='{face_y}'",               # gentle pan
    ][i % 3]


ASS_HEAD = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,{FONT},76,&H0033D4FF,&H00FFFFFF,&H00000000,&H90000000,1,0,0,0,100,100,0,0,1,6,3,2,60,60,360,1
Style: Top,{FONT},66,&H0066D9FF,&H00FFFFFF,&H00301018,&HA0301018,1,0,0,0,100,100,0,0,3,22,0,8,80,80,200,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""


def main(content_path, out_path):
    c = json.loads(Path(content_path).read_text(encoding="utf-8"))
    out = Path(out_path).resolve()
    work = out.parent / (out.stem + "_work")
    work.mkdir(parents=True, exist_ok=True)

    secs = c["sections"]
    k = len(secs)
    events, durs = [], []
    for i, s in enumerate(secs):
        mp3 = work / f"{i}.mp3"
        for attempt in range(4):  # the free voice service sometimes drops a connection
            try:
                words = asyncio.run(tts(s["say"], mp3))
                break
            except Exception as e:
                if attempt == 3:
                    raise
                print(f"voice retry {attempt + 1}: {e.__class__.__name__}")
                time.sleep(5 * (attempt + 1))
        t0, d = sum(durs), duration(mp3)
        for j, line in enumerate(lines := caption_lines(words)):
            nxt = lines[j + 1][0][0] if j + 1 < len(lines) else d
            end = min(nxt, line[-1][1] + 0.5)
            events.append(f"Dialogue: 1,{ts(t0 + line[0][0])},{ts(t0 + end)},Sub,,0,0,0,,{karaoke(line, end)}")
        if s.get("show"):
            events.append(f"Dialogue: 0,{ts(t0)},{ts(t0 + d)},Top,,0,0,0,,{{\\fad(250,200)}}{esc(s['show'])}")
        durs.append(d)
    (work / "subs.ass").write_text(ASS_HEAD + "\n".join(events) + "\n", encoding="utf-8")

    vin, filters = [], []
    for i, (s, d) in enumerate(zip(secs, durs)):
        seg = d + (XF if i < k - 1 else 0)  # each clip overlaps the next by XF so total = audio length
        n = max(round(seg * FPS), 1)
        img = POSES / f"{s['pose']}.png"
        if img.exists():
            vin += ["-loop", "1", "-framerate", str(FPS), "-t", f"{seg:.3f}", "-i", str(img)]
        else:  # placeholder until the character art is added
            print(f"warning: {img.name} missing, using plain background")
            vin += ["-f", "lavfi", "-t", f"{seg:.3f}", "-i", f"color=c=0x24103a:s=1080x1920:r={FPS}"]
        filters.append(
            f"[{i}:v]scale=2160:3840:force_original_aspect_ratio=increase:flags=lanczos,crop=2160:3840,"
            f"zoompan={motion(i, n)}:d=1:s=1080x1920:fps={FPS},setsar=1[v{i}]")

    prev, offset = "v0", 0.0
    for i in range(1, k):
        offset += durs[i - 1]
        filters.append(f"[{prev}][v{i}]xfade=transition={TRANSITIONS[i % len(TRANSITIONS)]}:"
                       f"duration={XF}:offset={offset:.3f}[x{i}]")
        prev = f"x{i}"
    audio = "".join(f"[{k + i}:a]" for i in range(k))
    filters.append(f"{audio}concat=n={k}:v=0:a=1[a]")
    filters.append(f"[{prev}]vignette=PI/6,ass=subs.ass[vo]")

    ain = [a for i in range(k) for a in ("-i", str(work / f"{i}.mp3"))]
    # cwd=work so the ass filter gets a relative path (Windows drive colons break it)
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", *vin, *ain, "-filter_complex", ";".join(filters),
         "-map", "[vo]", "-map", "[a]", "-c:v", "libx264", "-preset", "medium", "-crf", "19",
         "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(out)],
        cwd=work, check=True)
    print(f"rendered {out} ({sum(durs):.1f}s)")
    if sum(durs) > 90:
        raise SystemExit("reel is longer than 90s: shorten the script")


# self-check: a long pause splits lines, and lines hold at most 3 words
assert [len(x) for x in caption_lines([(0, .2, "a"), (.2, .4, "b"), (1.5, 1.7, "c"), (1.7, 2, "d"),
                                       (2, 2.2, "e"), (2.2, 2.4, "f")])] == [2, 3, 1]

if __name__ == "__main__":
    main(*sys.argv[1:3])
