"""Prepare 9:16 green-screen portrait plates and pack RGB+Alpha stacked action clips."""
from __future__ import annotations

import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw

DEFAULT_INPUT = Path("study/assets/character-restricted/portraits/heroine_room_portrait_v2_painterly.webp")
DEFAULT_OUT_DIR = Path("tmp/live2d_action")
DEFAULT_BG_RGB = (0, 177, 64)
PLATE_SIZE = (1350, 2400)  # Exact 9:16 portrait canvas for 1280x1600 bottom-aligned rig.
TARGET_SIZE = (768, 960)   # Exact 4:5 output; stacked RGB+Alpha becomes 768x1920.


def prepare_plate(input_path: Path, out_dir: Path, bg_rgb: tuple[int, int, int]) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    portrait = Image.open(input_path).convert("RGBA")
    pw, ph = portrait.size
    plate_w, plate_h = PLATE_SIZE
    if pw > plate_w or ph > plate_h:
        raise ValueError(f"Portrait {pw}x{ph} exceeds 9:16 plate {plate_w}x{plate_h}")

    x = (plate_w - pw) // 2
    y = plate_h - ph  # Bottom-aligned so the model does not invent legs below the skirt hem.

    backdrop = Image.new("RGBA", PLATE_SIZE, (*bg_rgb, 255))
    overlay = Image.new("RGBA", PLATE_SIZE, (0, 0, 0, 0))
    overlay.paste(portrait, (x, y))
    plate_rgba = Image.alpha_composite(backdrop, overlay)
    plate_rgb = plate_rgba.convert("RGB")

    alpha_mask = Image.new("L", PLATE_SIZE, 0)
    alpha_mask.paste(portrait.getchannel("A"), (x, y))

    plate_path = out_dir / "plate.png"
    alpha_path = out_dir / "first_frame_alpha.png"
    meta_path = out_dir / "plate_meta.json"

    plate_rgb.save(plate_path, format="PNG")
    alpha_mask.save(alpha_path, format="PNG")

    meta = {
        "input": str(input_path.as_posix()),
        "input_size": [pw, ph],
        "plate_size": [plate_w, plate_h],
        "crop_px": [x, y, pw, ph],
        "crop_norm": [x / plate_w, y / plate_h, pw / plate_w, ph / plate_h],
        "target_size": list(TARGET_SIZE),
        "bg_rgb": list(bg_rgb),
        "plate_file": str(plate_path.as_posix()),
        "first_frame_alpha_file": str(alpha_path.as_posix()),
    }
    meta_path.write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    return meta


def probe_video(video_path: Path) -> dict:
    cmd = [
        "ffprobe", "-v", "error", "-select_streams", "v:0",
        "-show_entries", "stream=width,height,nb_frames,r_frame_rate,duration",
        "-of", "json", str(video_path),
    ]
    raw = subprocess.check_output(cmd, text=True, encoding="utf-8")
    info = json.loads(raw)
    streams = info.get("streams") or []
    if not streams:
        raise RuntimeError(f"No video stream found in {video_path}")
    return streams[0]


def compute_crop_box(video_w: int, video_h: int, meta: dict) -> tuple[int, int, int, int]:
    cx, cy, cw, ch = meta["crop_norm"]
    in_w, in_h = meta["input_size"]
    y = max(0, min(video_h - 2, round(cy * video_h)))
    # Preserve exact bottom alignment and 4:5 aspect ratio inside the generated 9:16 frame.
    h = min(video_h - y, max(2, round(ch * video_h)))
    if y + h >= video_h - 2:
        h = video_h - y
    w = round(h * (in_w / in_h))
    if w > video_w:
        w = video_w
        h = round(w * (in_h / in_w))
        y = max(0, video_h - h)
    x = max(0, (video_w - w) // 2)
    # Keep even dimensions for clean YUV420 scaling.
    w -= w % 2
    h -= h % 2
    return x, y, w, h


def build_qa_contact_sheet(stacked_mp4: Path, out_qa: Path, target_w: int, target_h: int) -> None:
    tmp_dir = out_qa.parent / "_qa_frames"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    for old in tmp_dir.glob("frame_*.png"):
        old.unlink()

    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error", "-i", str(stacked_mp4),
            "-vf", "fps=4", "-frames:v", "64", str(tmp_dir / "frame_%03d.png"),
        ],
        check=True,
    )
    frames = sorted(tmp_dir.glob("frame_*.png"))
    if not frames:
        raise RuntimeError(f"Failed to extract frames from {stacked_mp4}")

    picks = sorted({
        0,
        len(frames) // 4,
        len(frames) // 2,
        (3 * len(frames)) // 4,
        len(frames) - 1,
    })
    if len(picks) < 5 and len(frames) >= 5:
        picks = [0, 1, 2, 3, len(frames) - 1]

    thumb_w = 320
    thumb_h = round(thumb_w * target_h / target_w)
    pad = 16
    sheet = Image.new("RGB", (len(picks) * (thumb_w + pad) + pad, thumb_h * 2 + pad * 3), (12, 6, 10))
    draw = ImageDraw.Draw(sheet)

    composited_thumbs: list[Image.Image] = []
    for idx, frame_idx in enumerate(picks):
        img = Image.open(frames[frame_idx]).convert("RGB")
        rgb_half = img.crop((0, 0, target_w, target_h))
        alpha_half = img.crop((0, target_h, target_w, target_h * 2)).convert("L")

        bg_dark = Image.new("RGBA", (target_w, target_h), (24, 11, 18, 255))
        fg = rgb_half.convert("RGBA")
        fg.putalpha(alpha_half)
        comp = Image.alpha_composite(bg_dark, fg).convert("RGB")
        composited_thumbs.append(comp)

        comp_thumb = comp.resize((thumb_w, thumb_h), Image.Resampling.LANCZOS)
        alpha_thumb = alpha_half.convert("RGB").resize((thumb_w, thumb_h), Image.Resampling.LANCZOS)
        ox = pad + idx * (thumb_w + pad)
        sheet.paste(comp_thumb, (ox, pad))
        sheet.paste(alpha_thumb, (ox, pad * 2 + thumb_h))
        draw.text((ox + 6, pad + 6), f"f{frame_idx}/{len(frames)-1}", fill=(232, 198, 138))

    first_last_diff = np.asarray(ImageChops.difference(composited_thumbs[0], composited_thumbs[-1]), dtype=np.float32)
    mean_diff = float(first_last_diff[:, :, 0].mean())
    draw.text((pad, pad * 2 + thumb_h + 6), f"first/last R-diff={mean_diff:.2f}", fill=(232, 198, 138))

    out_qa.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_qa, format="PNG")
    for old in tmp_dir.glob("frame_*.png"):
        old.unlink()


def clean_edge_chroma_and_stack(
    rgb_video: Path,
    alpha_video: Path,
    crop_box: tuple[int, int, int, int],
    target_size: tuple[int, int],
    fps: str,
    out_path: Path,
) -> None:
    """Crop, scale, suppress green/cyan chroma residue in hair gaps, and pack RGB+Alpha MP4."""
    cx, cy, cw, ch = crop_box
    tw, th = target_size
    vf = f"crop={cw}:{ch}:{cx}:{cy},scale={tw}:{th}:flags=lanczos"

    dec_rgb = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-i", str(rgb_video), "-vf", vf, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        stdout=subprocess.PIPE,
    )
    dec_alp = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-i", str(alpha_video), "-vf", vf, "-f", "rawvideo", "-pix_fmt", "gray", "-"],
        stdout=subprocess.PIPE,
    )
    enc = subprocess.Popen(
        [
            "ffmpeg", "-y", "-v", "error",
            "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{tw}x{th * 2}", "-r", fps, "-i", "-",
            "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "18",
            "-pix_fmt", "yuv420p",
            "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
            "-movflags", "+faststart",
            str(out_path),
        ],
        stdin=subprocess.PIPE,
    )

    rgb_bytes = tw * th * 3
    alp_bytes = tw * th
    try:
        while True:
            rbuf = dec_rgb.stdout.read(rgb_bytes) if dec_rgb.stdout else b""
            abuf = dec_alp.stdout.read(alp_bytes) if dec_alp.stdout else b""
            if len(rbuf) < rgb_bytes or len(abuf) < alp_bytes:
                break
            rgb = np.frombuffer(rbuf, dtype=np.uint8).reshape((th, tw, 3)).astype(np.float32)
            alp_u8 = np.frombuffer(abuf, dtype=np.uint8).reshape((th, tw))
            alp = alp_u8.astype(np.float32) / 255.0

            # Suppress residual #00b140 chroma (high G and B=64 when R is low), including enclosed hair gaps.
            r = rgb[:, :, 0]
            g = rgb[:, :, 1]
            b = rgb[:, :, 2]
            edge = np.clip(1.0 - (alp - 0.08) / 0.88, 0.0, 1.0)
            cyan_diff = np.maximum(0.0, np.minimum(g, b) - r)
            hole_alpha = np.clip((cyan_diff - 6.0) / 14.0, 0.0, 1.0)
            despill_w = np.maximum(edge, np.clip((cyan_diff - 3.0) / 8.0, 0.0, 1.0))
            g_lim = r + 2.0 + (1.0 - despill_w) * 32.0
            b_lim = r + 4.0 + (1.0 - despill_w) * 32.0
            g_clean = np.minimum(g, g_lim)
            b_clean = np.minimum(b, b_lim)

            alp_clean = np.clip(alp * (1.0 - hole_alpha) * 255.0, 0.0, 255.0).astype(np.uint8)

            rgb_clean = np.stack([
                np.clip(r, 0.0, 255.0),
                np.clip(g_clean, 0.0, 255.0),
                np.clip(b_clean, 0.0, 255.0),
            ], axis=-1).astype(np.uint8)
            alp_rgb = np.repeat(alp_clean[:, :, None], 3, axis=2)
            stacked = np.vstack([rgb_clean, alp_rgb])
            if enc.stdin:
                enc.stdin.write(stacked.tobytes())
    finally:
        if enc.stdin:
            enc.stdin.close()
        dec_rgb.wait()
        dec_alp.wait()
        if enc.wait() != 0:
            raise RuntimeError("ffmpeg encoder failed while packing stacked clip")


def pack_stacked_clip(
    meta_path: Path,
    rgb_video: Path,
    alpha_video: Path,
    out_path: Path,
    qa_path: Path | None,
) -> dict:
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    rgb_info = probe_video(rgb_video)
    alpha_info = probe_video(alpha_video)

    rw, rh = int(rgb_info["width"]), int(rgb_info["height"])
    aw, ah = int(alpha_info["width"]), int(alpha_info["height"])
    if (rw, rh) != (aw, ah):
        raise ValueError(f"Mismatched RGB ({rw}x{rh}) and Alpha ({aw}x{ah}) video dimensions")

    cx, cy, cw, ch = compute_crop_box(rw, rh, meta)
    tw, th = meta["target_size"]
    fps = str(rgb_info.get("r_frame_rate") or "24/1")
    out_path.parent.mkdir(parents=True, exist_ok=True)

    clean_edge_chroma_and_stack(rgb_video, alpha_video, (cx, cy, cw, ch), (tw, th), fps, out_path)
    packed_info = probe_video(out_path)

    if qa_path is not None:
        build_qa_contact_sheet(out_path, qa_path, tw, th)

    return {
        "source_size": [rw, rh],
        "crop_box": [cx, cy, cw, ch],
        "target_size": [tw, th],
        "stacked_size": [int(packed_info["width"]), int(packed_info["height"])],
        "output_bytes": out_path.stat().st_size,
        "output_path": str(out_path.as_posix()),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Prepare and pack Live2D action video clips.")
    sub = parser.add_subparsers(dest="command", required=True)

    prep = sub.add_parser("prepare", help="Create bottom-aligned 9:16 chroma green plate and frame-0 mask.")
    prep.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    prep.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)

    pack = sub.add_parser("pack", help="Crop, despill-stack RGB+Alpha, strip audio, and generate QA sheet.")
    pack.add_argument("--meta", type=Path, required=True)
    pack.add_argument("--rgb", type=Path, required=True)
    pack.add_argument("--alpha", type=Path, required=True)
    pack.add_argument("--out", type=Path, required=True)
    pack.add_argument("--qa", type=Path, default=None)

    args = parser.parse_args()
    if args.command == "prepare":
        result = prepare_plate(args.input, args.out_dir, DEFAULT_BG_RGB)
    else:
        result = pack_stacked_clip(args.meta, args.rgb, args.alpha, args.out, args.qa)
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
