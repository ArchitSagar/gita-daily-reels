# Kaggle (free T4): lip-sync Madhav + Meera onto the Wan 2.2 rooftop clip with LatentSync 1.5 (open source, ByteDance).
# Each person is cropped (one face per crop), upscaled 2x, lip-synced to their own timed voice track, pasted back.
# Writes final.mp4, timings.json (+ errors, tool output tails) to /kaggle/working.
import json, os, subprocess, time, traceback, urllib.request

OUT, WORK, LS, PY = "/kaggle/working", "/tmp/talk", "/tmp/LatentSync", "/tmp/lsenv/bin/python"
RAW = "https://raw.githubusercontent.com/ArchitSagar/gita-daily-reels/main/kaggle/inputs/"
CROPS = {"madhav": 40, "meera": 340}  # x of a 320x480 strip holding only that face (checked on the frames)
t = {}


def sh(cmd, key, cwd=None):
    s = time.time()
    r = subprocess.run(cmd, shell=True, cwd=cwd, capture_output=True, text=True)
    t[f"{key}_s"] = round(time.time() - s)
    if r.returncode:
        t[f"{key}_out"] = (r.stdout + r.stderr)[-2500:]
        raise RuntimeError(f"{key} failed")


try:
    os.makedirs(WORK, exist_ok=True)
    for f in ("talk_base.mp4", "talk_madhav.wav", "talk_meera.wav"):
        urllib.request.urlretrieve(RAW + f, f"{WORK}/{f}")
    # repo pins torch 2.5.1 / py3.10; Kaggle is py3.13, so use an isolated env
    sh(f"pip install -q uv && git clone -q --depth 1 https://github.com/bytedance/LatentSync {LS} && "
       f"uv venv -q -p 3.10 /tmp/lsenv", "setup")
    sh(f"cd {LS} && sed -i 's/^mediapipe==.*/mediapipe/' requirements.txt && uv pip install -q --index-strategy unsafe-best-match --python {PY} -r requirements.txt", "deps")
    sh(f"cd {LS} && {PY} -c \"from huggingface_hub import hf_hub_download as d; "
       f"[d('ByteDance/LatentSync-1.5', f, local_dir='checkpoints') for f in ('latentsync_unet.pt', 'whisper/tiny.pt')]\"", "ckpt")
    for who, x in CROPS.items():
        sh(f"ffmpeg -loglevel error -y -i {WORK}/talk_base.mp4 -vf crop=320:480:{x}:0,scale=640:960:flags=lanczos "
           f"-c:v libx264 -crf 12 {WORK}/{who}_in.mp4", f"crop_{who}")
        sh(f"cd {LS} && {PY} -m scripts.inference --unet_config_path configs/unet/stage2.yaml "
           f"--inference_ckpt_path checkpoints/latentsync_unet.pt --inference_steps 20 --guidance_scale 1.5 --enable_deepcache "
           f"--video_path {WORK}/{who}_in.mp4 --audio_path {WORK}/talk_{who}.wav --video_out_path {WORK}/{who}_out.mp4",
           f"lipsync_{who}")
    m, e = CROPS["madhav"], CROPS["meera"]
    sh(f"ffmpeg -loglevel error -y -i {WORK}/talk_base.mp4 -i {WORK}/madhav_out.mp4 -i {WORK}/meera_out.mp4 "
       f"-i {WORK}/talk_madhav.wav -i {WORK}/talk_meera.wav -filter_complex "
       f"\"[1:v]scale=320:480[a];[2:v]scale=320:480[b];[0:v][a]overlay={m}:0:shortest=1[v1];[v1][b]overlay={e}:0:shortest=1[v];"
       f"[3:a][4:a]amix=inputs=2:normalize=0[au]\" -map [v] -map [au] -c:v libx264 -crf 16 -pix_fmt yuv420p -c:a aac "
       f"{OUT}/final.mp4", "merge")
except Exception:
    t["error"] = traceback.format_exc()[-1500:]
print(json.dumps(t, indent=1))
json.dump(t, open(f"{OUT}/timings.json", "w"), indent=1)
