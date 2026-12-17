# Kaggle (free 2x T4): Wan 2.2 I2V-A14B image-to-video, 4-step Lightning LoRA, from the Flow rooftop frame.
# The two 14B experts (GGUF Q4, ~9 GB each) sit one per GPU; text encoder runs once on CPU, then is dropped.
# Writes clip.mp4, timings.json (+ errors) to /kaggle/working.
import fnmatch, gc, json, os, subprocess, sys, time, traceback

os.environ["HF_HOME"] = "/tmp/hf"
os.environ["PYTORCH_CUDA_ALLOC_CONF"] = "expandable_segments:True"  # 1st try OOMed by 0.9 GB from fragmentation
subprocess.run([sys.executable, "-m", "pip", "install", "-q", "-U", "diffusers", "transformers", "accelerate", "peft",
                "gguf", "ftfy", "imageio-ffmpeg", "sentencepiece"], check=True)

import torch
from accelerate.hooks import AlignDevicesHook, add_hook_to_module
from diffusers import AutoencoderKLWan, GGUFQuantizationConfig, WanImageToVideoPipeline, WanTransformer3DModel
from diffusers.utils import export_to_video, load_image
from huggingface_hub import hf_hub_download, list_repo_files, snapshot_download
from transformers import UMT5EncoderModel

OUT = "/kaggle/working"
MID = "Wan-AI/Wan2.2-I2V-A14B-Diffusers"
GGUF = "QuantStack/Wan2.2-I2V-A14B-GGUF"
LORA = "lightx2v/Wan2.2-Lightning"
IMG = "https://raw.githubusercontent.com/ArchitSagar/gita-daily-reels/main/kaggle/inputs/rooftop_start.png"
PROMPT = ("The young woman gently pats the worried young man's shoulder and softly speaks to him. He slowly looks up "
          "at her and his sad face softens into a small hopeful smile. Her braid and dupatta sway in the night breeze, "
          "string lights twinkle, full moon, slow cinematic camera push-in, natural realistic motion.")
t = {"gpus": [torch.cuda.get_device_name(i) for i in range(torch.cuda.device_count())]}


def pick(repo, *pats):
    files = list_repo_files(repo)
    hit = [f for f in files if all(fnmatch.fnmatch(f.lower(), p) for p in pats)]
    assert hit, f"no file in {repo} matching {pats}: {files[:40]}"
    return sorted(hit, key=len)[0]


def save():
    print(json.dumps(t, indent=1))
    json.dump(t, open(f"{OUT}/timings.json", "w"), indent=1)


try:
    s = time.time()
    base = snapshot_download(MID, ignore_patterns=["transformer*/diffusion_pytorch_model*", "text_encoder/model*"])
    q = GGUFQuantizationConfig(compute_dtype=torch.float16)
    experts = []
    for name, sub, dev in (("highnoise", "transformer", "cuda:0"), ("lownoise", "transformer_2", "cuda:1")):
        f = pick(GGUF, f"*{name}*", "*q4_k_m.gguf")
        t[f"gguf_{sub}"] = f
        m = WanTransformer3DModel.from_single_file(hf_hub_download(GGUF, f), quantization_config=q, config=base,
                                                   subfolder=sub, torch_dtype=torch.float16).to(dev)
        experts.append(m)
        gc.collect()
    te = UMT5EncoderModel.from_pretrained(MID, subfolder="text_encoder", torch_dtype=torch.bfloat16)  # CPU, used once
    vae = AutoencoderKLWan.from_pretrained(base, subfolder="vae", torch_dtype=torch.float32)
    pipe = WanImageToVideoPipeline.from_pretrained(base, transformer=experts[0], transformer_2=experts[1], text_encoder=te,
                                                   vae=vae, torch_dtype=torch.float16)
    pipe.vae.to("cuda:0")
    pipe.vae.enable_tiling()
    t["load_s"] = round(time.time() - s)

    s = time.time()
    lora_dir = "Wan2.2-I2V-A14B-4steps-lora*"
    pipe.load_lora_weights(LORA, weight_name=pick(LORA, lora_dir.lower() + "/high_noise_model.safetensors"), adapter_name="hi")
    pipe.load_lora_weights(LORA, weight_name=pick(LORA, lora_dir.lower() + "/low_noise_model.safetensors"), adapter_name="lo",
                           load_into_transformer_2=True)
    t["lora_s"] = round(time.time() - s)
    # after LoRA: diffusers treats any accelerate hook as cpu-offload and re-offloads, which breaks GGUF weights
    add_hook_to_module(experts[1], AlignDevicesHook(execution_device=torch.device("cuda:1"), io_same_device=True))

    s = time.time()
    with torch.no_grad():
        pe, _ = pipe.encode_prompt(PROMPT, do_classifier_free_guidance=False, device=torch.device("cpu"))
    pipe.text_encoder = None
    del te
    gc.collect()
    t["text_s"] = round(time.time() - s)

    torch.cuda.empty_cache()
    s = time.time()
    frames = pipe(image=load_image(IMG).resize((832, 480)), prompt_embeds=pe.to("cuda:0", torch.float16),
                  height=480, width=832, num_frames=49, num_inference_steps=4, guidance_scale=1.0, guidance_scale_2=1.0,
                  generator=torch.Generator("cuda:0").manual_seed(7)).frames[0]
    t["clip_49f_832x480_s"] = round(time.time() - s)
    t["mean_pixel"] = float(frames.mean()) if hasattr(frames, "mean") else None  # ~0 means black (fp16 overflow)
    export_to_video(frames, f"{OUT}/clip.mp4", fps=16)
except Exception:
    t["error"] = traceback.format_exc()[:1200] + " ... " + traceback.format_exc()[-1500:]
save()
