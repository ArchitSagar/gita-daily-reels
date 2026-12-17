"""Anime-style reel: content lines (who/scene/say) -> two voices + word timings -> Remotion "Anime" -> MP4.

usage: python pipeline/anime.py content/anime-sample.json out/anime.mp4
"""
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

from render import REMOTION, duration, speak

VOICES = {"madhav": "hi-IN-MadhurNeural", "meera": "hi-IN-SwaraNeural"}
ASSETS = REMOTION / "public" / "anime"
# soft tanpura-like drone (Sa-Pa-Sa), generated so no music download or licence is needed
DRONE = ("aevalsrc=(0.25*sin(2*PI*130.81*t)+0.18*sin(2*PI*196*t)+0.15*sin(2*PI*261.63*t)+0.05*sin(2*PI*392*t))"
         "*(0.75+0.25*sin(2*PI*0.25*t)):s=44100:d=75")


def main(src, out):
    c = json.loads(Path(src).read_text(encoding="utf-8"))
    shutil.rmtree(ASSETS, ignore_errors=True)
    ASSETS.mkdir(parents=True)
    lines = []
    for i, line in enumerate(c["lines"]):
        mp3 = ASSETS / f"{i}.mp3"
        words = speak(line["say"], mp3, VOICES[line["who"]], line.get("rate", "+22%"))
        lines.append({**line, "audio": f"anime/{i}.mp3", "dur": duration(mp3), "words": words})
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", DRONE,
                    "-af", "lowpass=f=900,volume=0.5", str(ASSETS / "drone.mp3")], check=True)
    total = sum(x["dur"] for x in lines)
    print(f"spoken audio {total:.1f}s over {len(lines)} lines")

    props = ASSETS / "props.json"
    props.write_text(json.dumps({"lines": lines}, ensure_ascii=False), encoding="utf-8")
    cmd = [shutil.which("npx") or "npx", "remotion", "render", "src/index.jsx", "Anime", str(Path(out).resolve()),
           f"--props={props}", "--log=error"]
    if os.environ.get("REMOTION_CHROME"):
        cmd.append(f"--browser-executable={os.environ['REMOTION_CHROME']}")
    env = {**os.environ, "NODE_OPTIONS": "--dns-result-order=ipv4first"}
    subprocess.run(cmd, cwd=REMOTION, env=env, check=True)
    print(f"rendered {out}")


if __name__ == "__main__":
    main(*sys.argv[1:3])
