# Kaggle test 2 (free 2x T4):
#  A) storyboard images locked to Madhav's 3D style (IP-Adapter style ref, InstantStyle) + face ref for Madhav
#  B) Wan 2.2 TI2V-5B image-to-video in a fresh process, split across both GPUs
# Writes shot_*.png, clip.mp4, timings.json to /kaggle/working.
import gc, json, os, subprocess, sys, textwrap, time, traceback

os.environ["HF_HOME"] = "/tmp/hf"
subprocess.run([sys.executable, "-m", "pip", "install", "-q", "-U", "diffusers", "transformers",
                "accelerate", "ftfy", "imageio-ffmpeg", "sentencepiece"], check=True)

OUT = "/kaggle/working"
RAW = "https://raw.githubusercontent.com/ArchitSagar/gita-daily-reels/main/character/"
STYLE = ("3D animated feature film still, stylized characters with big expressive eyes, soft global "
         "illumination, subsurface scattering, warm cinematic color grading, highly detailed, vertical frame")
NEG = "text, watermark, logo, blurry, deformed hands, extra fingers, ugly, lowres, 2d, flat illustration, comic, anime, photo"
MADHAV = ("a friendly young Indian man with short wavy black hair, thin U-shaped sandalwood tilak on his forehead, "
          "tulsi bead necklace, mustard-yellow cotton kurta with rolled sleeves")
SHOTS = [  # (name, prompt, use Madhav's face?)
    ("rohan", "a young Indian office worker in a light blue shirt sitting at his desk late at night, nervously "
              "staring at a laptop, wall clock at 11 PM, his boss's glass cabin behind, cool blue office light", False),
    ("chariot", "Lord Krishna with blue skin, peacock feather in his golden crown and yellow silk dhoti, driving a "
                "war chariot pulled by four white horses, Arjuna in silver armor holding a bow beside him, Kurukshetra "
                "battlefield at sunrise, dust, saffron banners", False),
    ("madhav", f"{MADHAV}, telling a story with an open hand gesture, cozy room at golden hour, small Krishna idol "
               "with a flute and a diya on a wooden shelf", True),
]
t = {}

# ---------- A) images ----------
try:
    import torch
    from diffusers import AutoencoderKL, StableDiffusionXLPipeline
    from diffusers.utils import load_image
    t["gpus"] = [torch.cuda.get_device_name(i) for i in range(torch.cuda.device_count())]
    s = time.time()
    vae = AutoencoderKL.from_pretrained("madebyollin/sdxl-vae-fp16-fix", torch_dtype=torch.float16)
    pipe = StableDiffusionXLPipeline.from_pretrained("stabilityai/stable-diffusion-xl-base-1.0", vae=vae,
                                                     torch_dtype=torch.float16, variant="fp16").to("cuda")
    pipe.load_ip_adapter("h94/IP-Adapter", subfolder="sdxl_models", image_encoder_folder="models/image_encoder",
                         weight_name=["ip-adapter_sdxl_vit-h.safetensors", "ip-adapter-plus-face_sdxl_vit-h.safetensors"])
    style_ref, face_ref = load_image(RAW + "smile.png"), load_image(RAW + "story.png")
    style_only = {"up": {"block_0": [0.0, 1.0, 0.0]}}  # InstantStyle: copy the look, not the room
    t["sdxl_load_s"] = round(time.time() - s)
    for name, prompt, face in SHOTS:
        s = time.time()
        pipe.set_ip_adapter_scale([style_only, 0.55 if face else 0.0])
        pipe(f"{prompt}, {STYLE}", negative_prompt=NEG, ip_adapter_image=[style_ref, face_ref], width=768, height=1344,
             num_inference_steps=28, guidance_scale=6.0,
             generator=torch.Generator("cuda").manual_seed(11)).images[0].save(f"{OUT}/shot_{name}.png")
        t[f"img_{name}_s"] = round(time.time() - s)
    del pipe, vae
    gc.collect(); torch.cuda.empty_cache()
except Exception:
    t["images_error"] = traceback.format_exc()[-1500:]

# ---------- B) video, fresh process so no image-model memory is left ----------
VIDEO = textwrap.dedent(f"""
    import json, time, torch, diffusers
    from diffusers import AutoencoderKLWan, WanImageToVideoPipeline
    from diffusers.utils import export_to_video, load_image
    t = {{}}
    mid = "Wan-AI/Wan2.2-TI2V-5B-Diffusers"
    s = time.time()
    vae = AutoencoderKLWan.from_pretrained(mid, subfolder="vae", torch_dtype=torch.float32)
    try:
        pipe = WanImageToVideoPipeline.from_pretrained(mid, vae=vae, torch_dtype=torch.float16, device_map="balanced")
        t["placement"] = "balanced across 2 GPUs"
    except Exception as e:
        pipe = WanImageToVideoPipeline.from_pretrained(mid, vae=vae, torch_dtype=torch.float16)
        pipe.enable_sequential_cpu_offload()
        t["placement"] = "sequential cpu offload (" + str(e)[:120] + ")"
    pipe.vae.enable_tiling()
    t["wan_load_s"] = round(time.time() - s)
    s = time.time()
    frames = pipe(image=load_image("{OUT}/shot_rohan.png").resize((480, 832)),
                  prompt="the young office worker nervously taps his pen, glances at his boss's cabin, rubs his forehead, slow camera push-in, {STYLE}",
                  negative_prompt="static, frozen, blurry, deformed, text, watermark",
                  height=832, width=480, num_frames=49, num_inference_steps=30, guidance_scale=5.0).frames[0]
    t["clip_49f_480x832_s"] = round(time.time() - s)
    import numpy as np
    t["clip_mean_pixel"] = float(np.asarray(frames).mean())  # ~0 or NaN means fp16 broke the video
    export_to_video(frames, "{OUT}/clip.mp4", fps=16)
    print("VIDEO_RESULT", json.dumps(t))
""")
r = subprocess.run([sys.executable, "-c", VIDEO], capture_output=True, text=True)
for line in r.stdout.splitlines():
    if line.startswith("VIDEO_RESULT"):
        t.update(json.loads(line.split(" ", 1)[1]))
if r.returncode:
    t["clip_error"] = r.stderr[-1500:]

print(json.dumps(t, indent=1))
json.dump(t, open(f"{OUT}/timings.json", "w"), indent=1)
