# Kaggle test (free T4): how fast and how good are storyboard images + one moving clip?
# Writes shot_*.png, clip.mp4 and timings.json to /kaggle/working (downloaded by the workflow).
import json, os, subprocess, sys, time, traceback

os.environ["HF_HOME"] = "/tmp/hf"  # big model downloads: keep them off the 20 GB working disk
subprocess.run([sys.executable, "-m", "pip", "install", "-q", "-U", "diffusers", "transformers",
                "accelerate", "ftfy", "imageio-ffmpeg", "sentencepiece"], check=True)

import torch
from diffusers.utils import export_to_video, load_image

OUT = "/kaggle/working"
REF = "https://raw.githubusercontent.com/ArchitSagar/gita-daily-reels/main/character/story.png"
STYLE = ("stylized 3D animated movie still, soft global illumination, expressive characters, "
         "cinematic composition, warm color grading, highly detailed, vertical frame")
NEG = "text, watermark, logo, blurry, deformed hands, extra fingers, ugly, lowres"
SHOTS = [
    ("rohan", "a young Indian office worker in a light blue shirt sitting at his desk late at night, "
              "nervously staring at slides on a laptop, wall clock shows 11 PM, glass cabin of his boss behind"),
    ("chariot", "Krishna in golden armor with a peacock feather crown and Arjuna on a war chariot pulled by "
                "white horses on the Kurukshetra battlefield at sunrise, conch shell, dust and banners"),
    ("madhav", "a friendly young Indian man with a sandalwood tilak and mustard-yellow kurta telling a story, "
               "open hand gesture, cozy room at golden hour, small Krishna idol and diya on a shelf"),
]
t = {"gpu": torch.cuda.get_device_name(0)}

# ---------- 1. storyboard images (SDXL, fp16-safe VAE; IP-Adapter keeps Madhav's face) ----------
try:
    from diffusers import AutoencoderKL, StableDiffusionXLPipeline
    s = time.time()
    vae = AutoencoderKL.from_pretrained("madebyollin/sdxl-vae-fp16-fix", torch_dtype=torch.float16)
    pipe = StableDiffusionXLPipeline.from_pretrained("stabilityai/stable-diffusion-xl-base-1.0", vae=vae,
                                                     torch_dtype=torch.float16, variant="fp16").to("cuda")
    t["sdxl_load_s"] = round(time.time() - s)
    for name, prompt in SHOTS[:2]:
        s = time.time()
        img = pipe(f"{prompt}, {STYLE}", negative_prompt=NEG, width=768, height=1344, num_inference_steps=28,
                   guidance_scale=6.0, generator=torch.Generator("cuda").manual_seed(7)).images[0]
        img.save(f"{OUT}/shot_{name}.png")
        t[f"img_{name}_s"] = round(time.time() - s)
    s = time.time()
    pipe.load_ip_adapter("h94/IP-Adapter", subfolder="sdxl_models", weight_name="ip-adapter-plus-face_sdxl_vit-h.safetensors",
                         image_encoder_folder="models/image_encoder")
    pipe.set_ip_adapter_scale(0.6)
    name, prompt = SHOTS[2]
    img = pipe(f"{prompt}, {STYLE}", negative_prompt=NEG, ip_adapter_image=load_image(REF), width=768, height=1344,
               num_inference_steps=28, guidance_scale=6.0, generator=torch.Generator("cuda").manual_seed(7)).images[0]
    img.save(f"{OUT}/shot_{name}.png")
    t["img_madhav_ipadapter_s"] = round(time.time() - s)
    del pipe; torch.cuda.empty_cache()
except Exception:
    t["images_error"] = traceback.format_exc()[-1500:]

# ---------- 2. one moving clip from the Rohan shot (Wan 2.2 TI2V-5B, offloaded to fit 16 GB) ----------
try:
    import diffusers
    from diffusers import AutoencoderKLWan
    Pipe = getattr(diffusers, "WanImageToVideoPipeline", None) or diffusers.WanPipeline
    s = time.time()
    mid = "Wan-AI/Wan2.2-TI2V-5B-Diffusers"
    vae = AutoencoderKLWan.from_pretrained(mid, subfolder="vae", torch_dtype=torch.float32)
    pipe = Pipe.from_pretrained(mid, vae=vae, torch_dtype=torch.float16)  # T4 has no bf16
    pipe.enable_model_cpu_offload()
    t["wan_load_s"], t["wan_pipeline"] = round(time.time() - s), Pipe.__name__
    s = time.time()
    frames = pipe(image=load_image(f"{OUT}/shot_rohan.png").resize((480, 832)),
                  prompt="the young office worker nervously taps his pen, glances at the boss's cabin, rubs his forehead, "
                         "slow camera push-in, " + STYLE,
                  negative_prompt=NEG + ", static, frozen", height=832, width=480, num_frames=81,
                  num_inference_steps=30, guidance_scale=5.0).frames[0]
    export_to_video(frames, f"{OUT}/clip.mp4", fps=24)
    t["clip_81f_480x832_s"] = round(time.time() - s)
except Exception:
    t["clip_error"] = traceback.format_exc()[-1500:]

print(json.dumps(t, indent=1))
json.dump(t, open(f"{OUT}/timings.json", "w"), indent=1)
