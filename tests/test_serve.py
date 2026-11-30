"""Behavior checks for serving the intended checkout instead of an old preview."""
from pathlib import Path
from urllib.request import Request, urlopen
from unittest import TestCase, main
import importlib.util
import socket
import subprocess
import sys
import tempfile
import threading
import time

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("study_serve", ROOT / "tools/serve.py")
serve = importlib.util.module_from_spec(spec)
spec.loader.exec_module(serve)


class StudyServerTests(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = serve.make_server(ROOT, 0)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f"http://127.0.0.1:{cls.server.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=3)

    def test_correct_cover_and_current_study_are_served(self):
        for path, marker in [("/", 'href="./study/"'), ("/study/", 'id="global-nav"')]:
            with urlopen(self.base + path) as response:
                self.assertIn(marker, response.read().decode("utf-8"))
                self.assertIn("no-store", response.headers["Cache-Control"])

    def test_old_conditional_cache_cannot_hide_updated_code(self):
        for path in ["/study/", "/study/standalone-views.js", "/study/study.js"]:
            request = Request(self.base + path, headers={"If-Modified-Since": "Tue, 01 Jan 2030 00:00:00 GMT"})
            with urlopen(request) as response:
                self.assertEqual(response.status, 200)
                self.assertTrue(response.read())
                self.assertIn("no-store", response.headers["Cache-Control"])

    def test_occupied_port_fails_without_opening_old_page_or_changing_ports(self):
        with tempfile.TemporaryDirectory() as directory:
            result = subprocess.run(
                [sys.executable, "-X", "utf8", str(ROOT / "tools/serve.py"),
                 "--port", str(self.server.server_port), "--no-open"],
                cwd=directory, capture_output=True, text=True, encoding="utf-8", timeout=10,
            )
        self.assertEqual(result.returncode, 1)
        self.assertIn(str(self.server.server_port), result.stderr)
        self.assertIn("旧预览服务", result.stderr)

    def test_starting_from_an_unrelated_directory_serves_the_checkout(self):
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", 0))
            port = probe.getsockname()[1]
        with tempfile.TemporaryDirectory() as directory:
            process = subprocess.Popen(
                [sys.executable, "-X", "utf8", str(ROOT / "tools/serve.py"),
                 "--port", str(port), "--no-open"],
                cwd=directory, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
            try:
                deadline = time.monotonic() + 8
                while True:
                    try:
                        with urlopen(f"http://127.0.0.1:{port}/study/", timeout=.5) as response:
                            self.assertIn('id="global-nav"', response.read().decode("utf-8"))
                        break
                    except OSError:
                        if process.poll() is not None or time.monotonic() > deadline:
                            self.fail("Launcher did not serve the intended checkout")
                        time.sleep(.05)
            finally:
                process.terminate()
                process.wait(timeout=5)

    def test_incomplete_or_old_study_is_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            with self.assertRaises(ValueError):
                serve.validate_root(root)
            for name in ["index.html", "study/index.html", "study/study.js",
                         "study/standalone-views.js", "study/room-sanctuary/room-sanctuary.js",
                         "study/assets/rain-desk-4k.webp"]:
                target = root / name
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text("Old preview", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "旧书房"):
                serve.validate_root(root)


if __name__ == "__main__":
    main()
