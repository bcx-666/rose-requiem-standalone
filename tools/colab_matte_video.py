"""Colab GPU video matting script: propagates frame-0 alpha and suppresses green spill."""
from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

IN_DIR = Path("/content/matte_in")
OUT_DIR = Path("/content/matte_out")


def find_inputs() -> tuple[Path, Path]:
    videos = sorted(IN_DIR.glob("*.mp4"))
    if not videos:
        raise FileNotFoundError(f"No .mp4 file found in {IN_DIR}")
    alpha_path = IN_DIR / "first_frame_alpha.png"
    if not alpha_path.is_file():
        raise FileNotFoundError(f"Missing {alpha_path}")
    return videos[0], alpha_path


def run_cmd(cmd: list[str], cwd: Path | None = None) -> None:
    print("[run]", " ".join(cmd), flush=True)
    subprocess.run(cmd, cwd=str(cwd) if cwd else None, check=True)


def ensure_matanyone() -> Path:
    import importlib
    import importlib.util

    repo_dir = Path("/content/MatAnyone")
    if not repo_dir.exists():
        run_cmd(["git", "clone", "--depth", "1", "https://github.com/pq-yang/MatAnyone.git", str(repo_dir)])

    required = {
        "omegaconf": "omegaconf",
        "hydra": "hydra-core",
        "einops": "einops",
        "av": "av",
        "timm": "timm",
        "huggingface_hub": "huggingface_hub",
        "tqdm": "tqdm",
        "scipy": "scipy",
        "easydict": "easydict",
        "gdown": "gdown",
        "kornia": "kornia",
    }
    missing = [pkg for mod, pkg in required.items() if importlib.util.find_spec(mod) is None]
    if missing:
        run_cmd([sys.executable, "-m", "pip", "install", *missing])

    if str(repo_dir) not in sys.path:
        sys.path.insert(0, str(repo_dir))
    importlib.invalidate_caches()
    return repo_dir


def despill_and_bleed(frame_rgb: np.ndarray, alpha_u8: np.ndarray) -> np.ndarray:
    """Remove chroma-green spill and extend foreground RGB into low-alpha edge pixels."""
    f = frame_rgb.astype(np.float32)
    r = f[:, :, 0]
    g = f[:, :, 1]
    b = f[:, :, 2]

    # Characters in this palette use crimson, silver-ash, skin, brown, and gold (no pure greens).
    rb_max = np.maximum(r, b)
    rb_avg = 0.5 * (r + b)
    alpha = alpha_u8.astype(np.float32) / 255.0

    # Stronger green suppression near semi-transparent edges, gentle clamping inside core body.
    edge_factor = np.clip(1.0 - (alpha - 0.15) / 0.85, 0.0, 1.0)
    ceiling = rb_max * (1.0 - 0.15 * edge_factor) + rb_avg * (0.15 * edge_factor)
    spill = np.maximum(0.0, g - ceiling)
    g_clean = g - spill

    # Compensate luminance drop slightly in warm silver/skin edges where green spill was stripped.
    out = np.stack([
        np.clip(r + spill * 0.08 * edge_factor, 0.0, 255.0),
        np.clip(g_clean, 0.0, 255.0),
        np.clip(b + spill * 0.08 * edge_factor, 0.0, 255.0),
    ], axis=-1).astype(np.uint8)

    # Dilate solid foreground RGB outward into near-zero alpha background to prevent green bleed.
    fg_mask = (alpha_u8 >= 24).astype(np.uint8) * 255
    dist = cv2.distanceTransform(255 - fg_mask, cv2.DIST_L2, 3)
    inpaint_mask = ((alpha_u8 < 24) & (dist <= 12.0)).astype(np.uint8) * 255
    if np.any(inpaint_mask):
        out_bgr = cv2.cvtColor(out, cv2.COLOR_RGB2BGR)
        inpainted = cv2.inpaint(out_bgr, inpaint_mask, 5, cv2.INPAINT_TELEA)
        out = cv2.cvtColor(inpainted, cv2.COLOR_BGR2RGB)
        out[alpha_u8 < 4] = np.clip(out[alpha_u8 < 4] * 0.2, 0, 255).astype(np.uint8)
    return out


def install_torchvision_video_shims() -> None:
    """Provide read_video/write_video shims for TorchVision builds that removed them."""
    import torch
    import torchvision.io as tv_io

    if not hasattr(tv_io, "read_video"):
        def _read_video(filename, start_pts=0, end_pts=None, pts_unit="pts", output_format="THWC"):
            cap = cv2.VideoCapture(str(filename))
            fps = float(cap.get(cv2.CAP_PROP_FPS) or 24.0)
            frames = []
            while True:
                ok, bgr = cap.read()
                if not ok:
                    break
                frames.append(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
            cap.release()
            arr = np.stack(frames, axis=0) if frames else np.zeros((0, 1, 1, 3), dtype=np.uint8)
            tensor = torch.from_numpy(arr)
            if output_format == "TCHW" and tensor.ndim == 4:
                tensor = tensor.permute(0, 3, 1, 2).contiguous()
            return tensor, torch.empty((0,)), {"video_fps": fps}

        tv_io.read_video = _read_video

    if not hasattr(tv_io, "write_video"):
        def _write_video(filename, video_array, fps, **kwargs):
            arr = video_array.detach().cpu().numpy() if hasattr(video_array, "detach") else np.asarray(video_array)
            arr = arr.astype(np.uint8)
            h, w = arr.shape[1], arr.shape[2]
            writer = cv2.VideoWriter(str(filename), cv2.VideoWriter_fourcc(*"mp4v"), float(fps or 24.0), (w, h), True)
            for frame in arr:
                writer.write(cv2.cvtColor(frame, cv2.COLOR_RGB2BGR))
            writer.release()

        tv_io.write_video = _write_video


def matte_with_matanyone(video_path: Path, alpha_path: Path, work_dir: Path) -> tuple[Path, Path]:
    import inspect

    ensure_matanyone()
    install_torchvision_video_shims()
    from matanyone import InferenceCore  # type: ignore

    cap = cv2.VideoCapture(str(video_path))
    fps = cap.get(cv2.CAP_PROP_FPS) or 24.0
    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    cap.release()

    mask_img = Image.open(alpha_path).convert("L").resize((w, h), Image.Resampling.LANCZOS)
    mask_path = work_dir / "seed_mask.png"
    mask_img.save(mask_path)

    processor = InferenceCore("PeiqingYang/MatAnyone")
    kwargs = {
        "input_path": str(video_path),
        "mask_path": str(mask_path),
        "output_path": str(work_dir),
    }
    sig = inspect.signature(processor.process_video)
    for opt_k, opt_v in (("n_warmup", 10), ("r_erode", 0), ("r_dilate", 0)):
        if opt_k in sig.parameters:
            kwargs[opt_k] = opt_v

    fg_path, alpha_out_path = processor.process_video(**kwargs)
    print(f"[matanyone] raw outputs: fg={fg_path}, alpha={alpha_out_path}, fps={fps}", flush=True)
    return Path(fg_path), Path(alpha_out_path)


def matte_with_birefnet_fallback(video_path: Path, alpha_path: Path, work_dir: Path) -> tuple[Path, Path]:
    import torch
    from torchvision import transforms
    from transformers import AutoModelForImageSegmentation

    print("[fallback] Running BiRefNet + green-chroma guided matting", flush=True)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    model = AutoModelForImageSegmentation.from_pretrained("ZhengPeng7/BiRefNet", trust_remote_code=True).to(device).eval()
    transform = transforms.Compose([
        transforms.Resize((1024, 1024)),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])

    cap = cv2.VideoCapture(str(video_path))
    fps = cap.get(cv2.CAP_PROP_FPS) or 24.0
    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

    seed_alpha = np.array(Image.open(alpha_path).convert("L").resize((w, h), Image.Resampling.LANCZOS))
    alpha_vid = work_dir / "raw_alpha.mp4"
    writer = cv2.VideoWriter(str(alpha_vid), cv2.VideoWriter_fourcc(*"mp4v"), fps, (w, h), isColor=False)

    idx = 0
    while True:
        ok, bgr = cap.read()
        if not ok:
            break
        if idx == 0:
            matte = seed_alpha
        else:
            rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
            pil = Image.fromarray(rgb)
            inp = transform(pil).unsqueeze(0).to(device=device, dtype=next(model.parameters()).dtype)
            with torch.no_grad():
                preds = model(inp)[-1].sigmoid().float().cpu()[0, 0].numpy()
            pred_u8 = (np.clip(preds, 0.0, 1.0) * 255.0).astype(np.uint8)
            matte = cv2.resize(pred_u8, (w, h), interpolation=cv2.INTER_LINEAR)
        writer.write(matte)
        idx += 1
    cap.release()
    writer.release()
    return video_path, alpha_vid


def export_despilled_pair(src_video: Path, raw_alpha_video: Path, seed_alpha_path: Path) -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    cap_rgb = cv2.VideoCapture(str(src_video))
    cap_alp = cv2.VideoCapture(str(raw_alpha_video))

    fps = cap_rgb.get(cv2.CAP_PROP_FPS) or 24.0
    w = int(cap_rgb.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(cap_rgb.get(cv2.CAP_PROP_FRAME_HEIGHT))
    seed_alpha = np.array(Image.open(seed_alpha_path).convert("L").resize((w, h), Image.Resampling.LANCZOS))

    raw_rgb_out = OUT_DIR / "_tmp_rgb.mp4"
    raw_alp_out = OUT_DIR / "_tmp_alpha.mp4"
    w_rgb = cv2.VideoWriter(str(raw_rgb_out), cv2.VideoWriter_fourcc(*"mp4v"), fps, (w, h), isColor=True)
    w_alp = cv2.VideoWriter(str(raw_alp_out), cv2.VideoWriter_fourcc(*"mp4v"), fps, (w, h), isColor=False)

    frame_idx = 0
    while True:
        ok_r, bgr = cap_rgb.read()
        ok_a, alp_bgr = cap_alp.read()
        if not ok_r or not ok_a:
            break
        rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
        if frame_idx == 0:
            alp = seed_alpha
        else:
            alp = cv2.cvtColor(alp_bgr, cv2.COLOR_BGR2GRAY)
            if alp.shape[:2] != (h, w):
                alp = cv2.resize(alp, (w, h), interpolation=cv2.INTER_LINEAR)
        clean_rgb = despill_and_bleed(rgb, alp)
        w_rgb.write(cv2.cvtColor(clean_rgb, cv2.COLOR_RGB2BGR))
        w_alp.write(alp)
        frame_idx += 1

    cap_rgb.release()
    cap_alp.release()
    w_rgb.release()
    w_alp.release()

    final_rgb = OUT_DIR / "rgb_despilled.mp4"
    final_alp = OUT_DIR / "alpha_matte.mp4"
    run_cmd([
        "ffmpeg", "-y", "-v", "error", "-i", str(raw_rgb_out),
        "-c:v", "libx264", "-crf", "12", "-pix_fmt", "yuv420p", "-an", str(final_rgb),
    ])
    run_cmd([
        "ffmpeg", "-y", "-v", "error", "-i", str(raw_alp_out),
        "-c:v", "libx264", "-crf", "12", "-pix_fmt", "yuv420p", "-an", str(final_alp),
    ])
    raw_rgb_out.unlink(missing_ok=True)
    raw_alp_out.unlink(missing_ok=True)
    print(f"[done] processed {frame_idx} frames -> {final_rgb}, {final_alp}", flush=True)


def main() -> int:
    work_dir = Path("/content/matte_work")
    work_dir.mkdir(parents=True, exist_ok=True)
    video_path, alpha_path = find_inputs()
    print(f"[input] video={video_path}, alpha={alpha_path}", flush=True)

    try:
        _, raw_alpha = matte_with_matanyone(video_path, alpha_path, work_dir)
    except Exception as exc:
        print(f"[warn] MatAnyone failed ({exc}); switching to BiRefNet fallback", flush=True)
        try:
            import torch
            if torch.cuda.is_available():
                torch.cuda.empty_cache()
        except Exception:
            pass
        _, raw_alpha = matte_with_birefnet_fallback(video_path, alpha_path, work_dir)

    # Always run despill + bleed against the original generated video frames (not green-filled composite).
    export_despilled_pair(video_path, raw_alpha, alpha_path)
    return 0


if __name__ == "__main__":
    os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")
    raise SystemExit(main())
