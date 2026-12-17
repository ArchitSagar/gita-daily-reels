"""Make one day's reel:
content JSON -> Hinglish voice + word timings (edge-tts)
             -> up to 2 AI motion clips of Madhav (free Hugging Face Wan 2.2; skipped if unavailable)
             -> Remotion animation (remotion/src/Reel.jsx) -> 1080x1920 MP4

usage: python pipeline/render.py content/2026-12-17.json out/reel.mp4
Local Windows: set REMOTION_CHROME to chrome.exe if Remotion can't fetch its own browser.
"""
import asyncio
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
POSES = ROOT / "character"
REMOTION = ROOT / "remotion"
DAY = REMOTION / "public" / "day"  # per-day assets Remotion reads via staticFile("day/...")
VOICE = "hi-IN-MadhurNeural"  # the channel's one voice: never change it per day
RATE = "+10%"
FPS = 30
SPACE = "zerogpu-aoti/wan2-2-fp8da-aoti-faster"
MAX_CLIPS = 2  # shortcut: free ZeroGPU quota fits ~2 five-second clips a day; Kaggle/Modal for more
STYLE = ", warm golden-hour light, stylized 3D animated film, smooth natural motion, same character, same outfit"


async def tts(text, mp3, voice=VOICE, rate=RATE):
    """Speak text into mp3; return word timings as [start_s, end_s, word]."""
    words, audio = [], bytearray()
    async for ch in edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary").stream():
        if ch["type"] == "audio":
            audio += ch["data"]
        elif ch["type"] == "WordBoundary":
            words.append([round(ch["offset"] / 1e7, 3), round((ch["offset"] + ch["duration"]) / 1e7, 3), ch["text"]])
    if not audio:
        raise RuntimeError(f"edge-tts returned no audio for: {text[:40]}")
    mp3.write_bytes(audio)
    return words


def speak(text, mp3, voice=VOICE, rate=RATE):
    for attempt in range(5):  # the free voice service sometimes drops a connection
        try:
            return asyncio.run(tts(text, mp3, voice, rate))
        except Exception as e:
            if attempt == 4:
                raise
            print(f"voice retry {attempt + 1}: {e.__class__.__name__}")
            time.sleep(8 * (attempt + 1))


def duration(f):
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(f)])
    return float(out)


def ai_clip(image, prompt, seconds, out):
    """Turn a pose picture into a moving clip covering `seconds`. Returns False (never raises) on any failure."""
    try:
        from gradio_client import Client, handle_file

        client = Client(SPACE, token=os.environ.get("HF_TOKEN") or None, verbose=False)
        job = client.submit(input_image=handle_file(str(image)), prompt=prompt + STYLE, steps=6,
                            duration_seconds=5, randomize_seed=False, seed=7, api_name="/generate_video")
        vid, _ = job.result(timeout=600)
        raw = vid["video"] if isinstance(vid, dict) else vid
        stretch = max(1.0, seconds / duration(raw))  # gentle slow-motion so 5s of motion covers the section
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-an", "-vf",
             f"setpts=PTS*{stretch:.4f},minterpolate=fps={FPS}:mi_mode=mci,"
             f"scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1920",
             "-t", f"{seconds:.3f}", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", str(out)],
            check=True)
        return True
    except Exception as e:
        print(f"AI clip skipped ({e.__class__.__name__}: {str(e)[:150]}); using animated picture")
        return False


def main(content_path, out_path):
    c = json.loads(Path(content_path).read_text(encoding="utf-8"))
    out = Path(out_path).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)
    shutil.rmtree(DAY, ignore_errors=True)
    DAY.mkdir(parents=True)

    sections, clips = [], 0
    for i, s in enumerate(c["sections"]):
        mp3 = DAY / f"{i}.mp3"
        words = speak(s["say"], mp3)
        d = duration(mp3)
        pose = POSES / f"{s['pose']}.png"
        shutil.copy(pose, DAY / pose.name)
        clip = None
        if s.get("motion") and clips < MAX_CLIPS and ai_clip(pose, s["motion"], d, DAY / f"clip{i}.mp4"):
            clip, clips = f"day/clip{i}.mp4", clips + 1
        sections.append({"id": s["id"], "pose": f"day/{pose.name}", "show": s.get("show", ""),
                         "audio": f"day/{i}.mp3", "dur": d, "words": words, "clip": clip})
    total = sum(x["dur"] for x in sections)
    if total > 90:
        raise SystemExit(f"reel is {total:.0f}s, longer than 90s: shorten the script")

    props = DAY / "props.json"
    props.write_text(json.dumps({"sections": sections}, ensure_ascii=False), encoding="utf-8")
    cmd = [shutil.which("npx") or "npx", "remotion", "render", "src/index.jsx", "Reel", str(out),
           f"--props={props}", "--log=error"]
    if os.environ.get("REMOTION_CHROME"):
        cmd.append(f"--browser-executable={os.environ['REMOTION_CHROME']}")
    # ipv4first: Node 18 on Windows resolves localhost to ::1 and Remotion's asset server misses it
    env = {**os.environ, "NODE_OPTIONS": "--dns-result-order=ipv4first"}
    subprocess.run(cmd, cwd=REMOTION, env=env, check=True)
    print(f"rendered {out} ({total:.1f}s, {clips} AI clip(s))")


if __name__ == "__main__":
    main(*sys.argv[1:3])
