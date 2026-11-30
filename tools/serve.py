"""Serve this checkout, regardless of the caller's working directory."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import argparse
import socket
import subprocess
import sys
import webbrowser


ROOT = Path(__file__).resolve().parents[1]


def validate_root(root):
    required = (
        "index.html", "study/index.html", "study/study.js",
        "study/standalone-views.js", "study/room-sanctuary/room-sanctuary.js",
        "study/assets/rain-desk-4k.webp",
    )
    missing = [name for name in required if not (root / name).is_file()]
    if missing:
        raise ValueError("项目文件不完整，请更新 Rose Requiem 仓库文件：" + ", ".join(missing))
    if 'id="global-nav"' not in (root / "study/index.html").read_text(encoding="utf-8"):
        raise ValueError("这里仍是旧书房。请切换 main 并更新，不要启动旧预览目录。")


class StudyHandler(SimpleHTTPRequestHandler):
    def is_code_request(self):
        path = urlsplit(self.path).path
        return path.endswith("/") or Path(path).suffix.lower() in {".html", ".css", ".js", ".json"}

    def send_head(self):
        # Recheck the actual files even if an older server left a conditional cache.
        if self.is_code_request():
            for header in ("If-Modified-Since", "If-None-Match"):
                if header in self.headers:
                    del self.headers[header]
        return super().send_head()

    def end_headers(self):
        if self.is_code_request():
            self.send_header("Cache-Control", "no-store, max-age=0")
        super().end_headers()


class StudyServer(ThreadingHTTPServer):
    allow_reuse_address = False

    def server_bind(self):
        # Windows otherwise allows a second server to bind a reused listening port.
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


def make_server(root, port):
    validate_root(root)
    return StudyServer(("127.0.0.1", port), partial(StudyHandler, directory=str(root)))


def git_value(*args):
    try:
        return subprocess.check_output(
            ["git", "-C", str(ROOT), *args], stderr=subprocess.DEVNULL,
            text=True, timeout=5,
        ).strip()
    except (OSError, subprocess.SubprocessError):
        return ""


def main(argv=None):
    parser = argparse.ArgumentParser(description="从当前仓库打开书房，不依赖终端所在目录。")
    parser.add_argument("--port", type=int, default=8776)
    parser.add_argument("--no-open", action="store_true", help="不自动打开浏览器")
    args = parser.parse_args(argv)
    if not 1 <= args.port <= 65535:
        parser.error("端口必须在 1 到 65535 之间。")
    try:
        server = make_server(ROOT, args.port)
    except ValueError as exc:
        print(str(exc), file=sys.stderr)
        return 1
    except OSError as exc:
        print(
            f"无法启动：端口 {args.port} 不可用。请先关闭占用该端口的旧预览服务，再重新启动。\n"
            "为避免打开旧页面或切换存档地址，此程序不会结束其他进程，也不会自动换端口。\n"
            f"系统信息：{exc}", file=sys.stderr,
        )
        return 1
    url = f"http://127.0.0.1:{server.server_port}/study/"
    branch = git_value("branch", "--show-current")
    revision = git_value("rev-parse", "--short", "HEAD")
    print(f"项目目录：{ROOT}\n分支：{branch or '压缩包或未命名分支'}\n提交：{revision or '无 Git 信息'}")
    if branch and branch != "main":
        print("提示：当前不是 main 分支。如需共享的最新版，请先切换并更新 main。")
    print(f"书房：{url}\n按 Ctrl+C 关闭服务。", flush=True)
    try:
        if not args.no_open:
            try:
                webbrowser.open(url)
            except webbrowser.Error:
                print("浏览器未自动打开，请复制上面的书房地址。")
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
