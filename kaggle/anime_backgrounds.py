# Kaggle (free T4): painted anime BACKGROUNDS (no people) for the code-drawn Meera/Madhav reel, + depth maps.
# Writes key_<shot>_<seed>.png, depth_<shot>_<seed>.png, timings.json to /kaggle/working.
import json, os, subprocess, sys, time, traceback

os.environ["HF_HOME"] = "/tmp/hf"
subprocess.run([sys.executable, "-m", "pip", "install", "-q", "-U", "diffusers", "transformers", "accelerate"], check=True)

import numpy as np
import torch
from diffusers import AutoencoderKL, StableDiffusionXLPipeline
from PIL import Image
from transformers import pipeline

OUT = "/kaggle/working"
Q = "masterpiece, high score, great score, absurdres, cinematic lighting, dramatic shadows, depth of field, highly detailed background, anime screencap"
NEG = ("lowres, bad anatomy, bad hands, text, error, missing finger, extra digits, fewer digits, cropped, worst quality, "
       "low quality, low score, bad score, average score, signature, watermark, username, blurry, chibi, 3d, realistic, "
       "1boy, 1girl, people, person, human, character, crowd, chinese architecture, pagoda, japanese architecture, torii")
SHOTS = {
    "office": "no humans, scenery, indoors, small office cubicle at night, desk with glowing laptop, coffee mug, papers, "
              "large window with heavy rain, blurred city lights bokeh, wall clock, blue and orange light",
    "ghat": "no humans, scenery, varanasi ghat stone steps by the ganges river at dusk, hindu shikhara temples, "
            "floating diyas on water, marigold garlands, wooden boats, orange and purple sky, water reflections",
    "rooftop": "no humans, scenery, rooftop terrace at night in an old indian city, string fairy lights, full moon, "
               "hindu temple spires in the distance, potted tulsi plant, starry sky, warm window lights",
    "sunrise": "no humans, scenery, rooftop terrace at sunrise in an old indian city, golden sky, rising sun, birds, "
               "hindu temple spires, soft clouds, warm hopeful light",
    "battlefield": "no humans, scenery, vast ancient indian battlefield plain at sunrise, huge sun on the horizon, "
                   "dust in the air, saffron flags on tall poles, golden god rays, epic wide shot",
}
SEEDS = [11, 42]
t = {}

try:
    s = time.time()
    vae = AutoencoderKL.from_pretrained("madebyollin/sdxl-vae-fp16-fix", torch_dtype=torch.float16)
    pipe = StableDiffusionXLPipeline.from_pretrained("cagliostrolab/animagine-xl-4.0", vae=vae,
                                                     torch_dtype=torch.float16, use_safetensors=True).to("cuda")
    t["load_s"] = round(time.time() - s)
    for name, prompt in SHOTS.items():
        for seed in SEEDS:
            s = time.time()
            img = pipe(f"{prompt}, {Q}", negative_prompt=NEG, width=832, height=1216, num_inference_steps=28,
                       guidance_scale=5.0, generator=torch.Generator("cuda").manual_seed(seed)).images[0]
            img.save(f"{OUT}/key_{name}_{seed}.png")
            t[f"{name}_{seed}_s"] = round(time.time() - s)
    del pipe, vae
    torch.cuda.empty_cache()
except Exception:
    t["image_error"] = traceback.format_exc()[-1500:]

try:
    s = time.time()
    depth = pipeline("depth-estimation", model="depth-anything/Depth-Anything-V2-Small-hf", device=0)
    for f in sorted(os.listdir(OUT)):
        if f.startswith("key_"):
            d = np.array(depth(Image.open(f"{OUT}/{f}"))["predicted_depth"].squeeze(), dtype=np.float32)
            d = (255 * (d - d.min()) / (d.max() - d.min() + 1e-6)).astype(np.uint8)  # bright = near
            Image.fromarray(d).resize(Image.open(f"{OUT}/{f}").size).save(f"{OUT}/depth_{f[4:]}")
    t["depth_s"] = round(time.time() - s)
except Exception:
    t["depth_error"] = traceback.format_exc()[-1500:]

print(json.dumps(t, indent=1))
json.dump(t, open(f"{OUT}/timings.json", "w"), indent=1)
