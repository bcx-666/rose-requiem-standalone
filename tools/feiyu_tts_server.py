"""Persistent warm local HTTP server for Feiyu CosyVoice3 TTS (runs inside WSL)."""
from __future__ import annotations

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import argparse
import io
import json
import os
import sys
import threading
import time


DEFAULT_PACKAGE_DIR = Path("/home/bcx/feiyu-tts-preview/tts/package")
DEFAULT_RUNTIME_JSON = Path("/home/bcx/feiyu-tts-preview/tts/runtime.local.json")


def load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8-sig"))


class FeiyuWarmEngine:
    def __init__(self, package_dir: Path, runtime_json: Path, initial_style: str = "gentle"):
        self.package_dir = package_dir.resolve()
        self.manifest = load_json(self.package_dir / "manifest.json")
        self.runtime = load_json(runtime_json.resolve())
        self.repo = Path(self.runtime["repo"]).resolve()
        self.base_model_dir = (self.package_dir / self.manifest["base_model_dir"]).resolve()
        self.styles: dict = self.manifest["styles"]
        self.inference_params: dict = self.manifest["inference"]
        self.lock = threading.Lock()
        self.ready = False
        self.error = ""
        self.active_style = ""
        self.sample_rate = 24000
        self.cuda_available = False
        self.load_seconds = 0.0
        self._voice = None
        self._torch = None
        self._np = None
        self._sf = None
        self._set_seed = None
        self._style_states: dict[str, dict] = {}
        self._initial_style = initial_style if initial_style in self.styles else self.manifest.get("default_style", "gentle")

    def load(self) -> None:
        t0 = time.perf_counter()
        os.environ.update(
            HF_HUB_OFFLINE="1",
            TRANSFORMERS_OFFLINE="1",
            PYTHONDONTWRITEBYTECODE="1",
            OMP_NUM_THREADS="4",
        )
        os.chdir(self.repo)
        if str(self.repo) not in sys.path:
            sys.path.insert(0, str(self.repo))
        matcha_path = str(self.repo / "third_party/Matcha-TTS")
        if matcha_path not in sys.path:
            sys.path.append(matcha_path)

        import numpy as np
        import soundfile as sf
        import torch
        from cosyvoice.cli.cosyvoice import AutoModel
        from cosyvoice.utils.common import set_all_random_seed

        torch.set_num_threads(4)
        self._torch = torch
        self._np = np
        self._sf = sf
        self._set_seed = set_all_random_seed
        self.cuda_available = bool(torch.cuda.is_available())

        voice = AutoModel(
            model_dir=str(self.base_model_dir),
            fp16=False,
            load_trt=False,
            load_vllm=False,
        )
        self._voice = voice
        self.sample_rate = int(getattr(voice, "sample_rate", 24000))

        # Pre-cache CPU state dicts for fast switching between gentle and cute without disk I/O
        for style_name, info in self.styles.items():
            ckpt = (self.package_dir / info["llm_checkpoint"]).resolve()
            self._style_states[style_name] = torch.load(ckpt, map_location="cpu", weights_only=True)

        self._switch_style_locked(self._initial_style)
        self.load_seconds = round(time.perf_counter() - t0, 2)
        self.ready = True
        print(
            f"[feiyu-tts] Model warm in {self.load_seconds}s | cuda={self.cuda_available} | "
            f"sample_rate={self.sample_rate} | style={self.active_style}",
            flush=True,
        )

    def _switch_style_locked(self, style: str) -> None:
        if style == self.active_style:
            return
        state = self._style_states[style]
        self._voice.model.llm.load_state_dict(state, strict=True)
        self._voice.model.llm.eval()
        self.active_style = style

    def synthesize(self, text: str, style: str = "gentle", speed: float = 1.0) -> tuple[bytes, dict]:
        clean = " ".join(str(text or "").strip().split())
        if not clean:
            raise ValueError("input text must not be empty")
        if len(clean) > 900:
            clean = clean[:900]
        target_style = style if style in self.styles else self._initial_style
        clamped_speed = max(0.75, min(1.35, float(speed or self.inference_params.get("speed", 1.0))))

        with self.lock:
            if not self.ready:
                raise RuntimeError(self.error or "Feiyu TTS model is still loading")
            t0 = time.perf_counter()
            self._switch_style_locked(target_style)
            selected = self.styles[target_style]
            reference = str((self.package_dir / selected["reference_audio"]).resolve())
            prompt_text = self.inference_params["prompt_prefix"] + selected["reference_text"]
            self._set_seed(int(self.inference_params.get("seed", 42)))

            with self._torch.inference_mode():
                chunks = [
                    x["tts_speech"].detach().cpu().numpy()[0]
                    for x in self._voice.inference_zero_shot(
                        clean,
                        prompt_text,
                        reference,
                        stream=False,
                        speed=clamped_speed,
                        text_frontend=True,
                    )
                ]
            if not chunks:
                raise RuntimeError("No audio chunks returned by CosyVoice3")
            audio = self._np.concatenate(chunks)
            peak = float(abs(audio).max()) if len(audio) else 0.0
            if len(audio) < 800 or not self._np.isfinite(audio).all() or peak <= 1e-4:
                raise RuntimeError("Generated audio failed energy validation")
            gain = min(1.0, 0.98 / peak)
            buf = io.BytesIO()
            self._sf.write(buf, audio * gain, self.sample_rate, format="WAV", subtype="PCM_16")
            elapsed = round(time.perf_counter() - t0, 2)
            duration = round(len(audio) / self.sample_rate, 2)
            print(
                f"[feiyu-tts] style={target_style} chars={len(clean)} dur={duration}s elapsed={elapsed}s",
                flush=True,
            )
            return buf.getvalue(), {
                "style": target_style,
                "sample_rate": self.sample_rate,
                "duration_seconds": duration,
                "elapsed_seconds": elapsed,
            }


def is_allowed_origin(origin: str) -> bool:
    if not origin or not isinstance(origin, str):
        return False
    try:
        parsed = urlsplit(origin.strip())
    except ValueError:
        return False
    return (
        parsed.scheme in ("http", "https")
        and parsed.hostname in ("127.0.0.1", "localhost", "::1")
    )


def make_handler(engine: FeiyuWarmEngine):
    class FeiyuHandler(BaseHTTPRequestHandler):
        def log_message(self, fmt, *args):
            return

        def _send_cors(self):
            origin = self.headers.get("Origin")
            if origin and is_allowed_origin(origin):
                self.send_header("Access-Control-Allow-Origin", origin.strip())
                self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
            self.send_header("Cache-Control", "no-store")

        def _send_json(self, status: int, payload: dict):
            raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self._send_cors()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def do_OPTIONS(self):
            origin = self.headers.get("Origin")
            if origin and not is_allowed_origin(origin):
                self.send_response(403)
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                return
            self.send_response(204)
            self._send_cors()
            self.end_headers()

        def do_GET(self):
            path = urlsplit(self.path).path.rstrip("/") or "/"
            if path in ("/", "/health"):
                self._send_json(
                    200 if engine.ready else 503,
                    {
                        "status": "ok" if engine.ready else ("error" if engine.error else "loading"),
                        "engine": "feiyu-cosyvoice3",
                        "version": engine.manifest.get("version", "1.0.1"),
                        "cuda": engine.cuda_available,
                        "sample_rate": engine.sample_rate,
                        "styles": list(engine.styles.keys()),
                        "active_style": engine.active_style,
                        "load_seconds": engine.load_seconds,
                        "error": engine.error or None,
                    },
                )
                return
            if path == "/v1/models":
                self._send_json(
                    200,
                    {
                        "object": "list",
                        "data": [
                            {"id": "feiyu-cosyvoice3", "object": "model", "owned_by": "feiyu-local"},
                        ],
                    },
                )
                return
            self._send_json(404, {"error": "Not found"})

        def do_POST(self):
            origin = self.headers.get("Origin")
            if origin and not is_allowed_origin(origin):
                self._send_json(403, {"error": "Origin not allowed"})
                return
            path = urlsplit(self.path).path.rstrip("/")
            if path not in ("/v1/audio/speech", "/v1/speech"):
                self._send_json(404, {"error": "Not found"})
                return
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if length <= 0 or length > 256 * 1024:
                    self._send_json(400, {"error": "Invalid request body size"})
                    return
                body = json.loads(self.rfile.read(length).decode("utf-8"))
            except Exception as exc:
                print(f"[feiyu-tts] Invalid request JSON: {exc}", file=sys.stderr, flush=True)
                self._send_json(400, {"error": "Invalid JSON payload"})
                return

            text = body.get("input") or body.get("text") or ""
            style = body.get("voice") or body.get("style") or "gentle"
            speed = body.get("speed", 1.0)
            try:
                wav_bytes, meta = engine.synthesize(text=text, style=style, speed=speed)
            except ValueError as exc:
                self._send_json(422, {"error": str(exc)})
                return
            except RuntimeError as exc:
                self._send_json(503, {"error": str(exc)})
                return
            except Exception as exc:
                print(f"[feiyu-tts] TTS synthesis error: {exc}", file=sys.stderr, flush=True)
                self._send_json(500, {"error": "TTS synthesis failed"})
                return

            self.send_response(200)
            self._send_cors()
            self.send_header("Content-Type", "audio/wav")
            self.send_header("Content-Length", str(len(wav_bytes)))
            self.send_header("X-Feiyu-Style", meta["style"])
            self.send_header("X-Feiyu-Duration", str(meta["duration_seconds"]))
            self.send_header("X-Feiyu-Elapsed", str(meta["elapsed_seconds"]))
            self.end_headers()
            self.wfile.write(wav_bytes)

    return FeiyuHandler


def main() -> int:
    parser = argparse.ArgumentParser(description="Persistent warm HTTP server for local Feiyu CosyVoice3 TTS.")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=9880)
    parser.add_argument("--package-dir", type=Path, default=DEFAULT_PACKAGE_DIR)
    parser.add_argument("--runtime-json", type=Path, default=DEFAULT_RUNTIME_JSON)
    parser.add_argument("--style", default="gentle", choices=["gentle", "cute"])
    args = parser.parse_args()

    engine = FeiyuWarmEngine(args.package_dir, args.runtime_json, initial_style=args.style)
    try:
        engine.load()
    except Exception as exc:
        engine.error = str(exc)
        print(f"[feiyu-tts] Failed to load model: {exc}", file=sys.stderr, flush=True)
        return 1

    server = ThreadingHTTPServer((args.host, args.port), make_handler(engine))
    print(f"[feiyu-tts] Listening on http://{args.host}:{args.port} (styles: gentle, cute)", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
