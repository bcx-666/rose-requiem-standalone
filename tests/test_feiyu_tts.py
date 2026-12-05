"""Security and CORS tests for the local Feiyu TTS server and launcher."""
from http.server import ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen
import importlib.util
import json
import threading
import unittest


ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("feiyu_tts_server", ROOT / "tools/feiyu_tts_server.py")
feiyu = importlib.util.module_from_spec(spec)
spec.loader.exec_module(feiyu)


class StubEngine:
    ready = True
    error = ""
    active_style = "gentle"
    sample_rate = 24000
    cuda_available = False
    load_seconds = 0.01
    styles = {"gentle": {}, "cute": {}}
    manifest = {"version": "1.0.1"}

    def synthesize(self, text: str, style: str = "gentle", speed: float = 1.0):
        if text == "trigger_internal_error":
            raise ZeroDivisionError("secret internal stack detail")
        return b"RIFF0000WAVEfmt ", {
            "style": style,
            "sample_rate": 24000,
            "duration_seconds": 0.5,
            "elapsed_seconds": 0.01,
        }


class FeiyuTtsSecurityTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), feiyu.make_handler(StubEngine()))
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f"http://127.0.0.1:{cls.server.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=3)

    def test_launcher_defaults_to_loopback_host(self):
        ps1 = (ROOT / "tools/start_feiyu_tts.ps1").read_text(encoding="utf-8")
        self.assertIn('[string]$BindHost = "127.0.0.1"', ps1)
        self.assertNotIn("0.0.0.0", ps1)

    def test_is_allowed_origin_accepts_only_loopback(self):
        self.assertTrue(feiyu.is_allowed_origin("http://127.0.0.1:8776"))
        self.assertTrue(feiyu.is_allowed_origin("http://localhost:8776"))
        self.assertTrue(feiyu.is_allowed_origin("https://[::1]:8443"))
        self.assertFalse(feiyu.is_allowed_origin("https://evil.example.com"))
        self.assertFalse(feiyu.is_allowed_origin("http://127.0.0.1.evil.com"))
        self.assertFalse(feiyu.is_allowed_origin("null"))
        self.assertFalse(feiyu.is_allowed_origin(""))

    def test_cors_and_403_for_disallowed_origin(self):
        preflight_ok = Request(
            self.base + "/v1/audio/speech",
            method="OPTIONS",
            headers={"Origin": "http://127.0.0.1:8776"},
        )
        with urlopen(preflight_ok) as resp:
            self.assertEqual(resp.status, 204)
            self.assertEqual(resp.headers["Access-Control-Allow-Origin"], "http://127.0.0.1:8776")
            self.assertEqual(resp.headers["Vary"], "Origin")

        preflight_bad = Request(
            self.base + "/v1/audio/speech",
            method="OPTIONS",
            headers={"Origin": "https://evil.example.com"},
        )
        with self.assertRaises(HTTPError) as ctx:
            urlopen(preflight_bad)
        self.assertEqual(ctx.exception.code, 403)
        self.assertIsNone(ctx.exception.headers.get("Access-Control-Allow-Origin"))

        post_bad = Request(
            self.base + "/v1/audio/speech",
            method="POST",
            data=json.dumps({"input": "你好"}).encode("utf-8"),
            headers={"Content-Type": "application/json", "Origin": "https://evil.example.com"},
        )
        with self.assertRaises(HTTPError) as ctx2:
            urlopen(post_bad)
        self.assertEqual(ctx2.exception.code, 403)

    def test_error_responses_do_not_leak_internal_exceptions(self):
        bad_json = Request(
            self.base + "/v1/audio/speech",
            method="POST",
            data=b"{bad",
            headers={"Content-Type": "application/json", "Content-Length": "4", "Origin": "http://localhost:8776"},
        )
        with self.assertRaises(HTTPError) as ctx:
            urlopen(bad_json)
        self.assertEqual(ctx.exception.code, 400)
        body = json.loads(ctx.exception.read().decode("utf-8"))
        self.assertEqual(body["error"], "Invalid JSON payload")

        boom_req = Request(
            self.base + "/v1/audio/speech",
            method="POST",
            data=json.dumps({"input": "trigger_internal_error"}).encode("utf-8"),
            headers={"Content-Type": "application/json", "Origin": "http://localhost:8776"},
        )
        with self.assertRaises(HTTPError) as ctx2:
            urlopen(boom_req)
        self.assertEqual(ctx2.exception.code, 500)
        body2 = json.loads(ctx2.exception.read().decode("utf-8"))
        self.assertEqual(body2["error"], "TTS synthesis failed")
        self.assertNotIn("secret internal stack detail", body2["error"])


if __name__ == "__main__":
    unittest.main()
