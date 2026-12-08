#!/usr/bin/env python3
"""QuantNiti Runner.

Builds the Vite React bundle if missing or stale, starts the FastAPI server
on 0.0.0.0:8000 (reclaiming the port if needed), and cleans up on Ctrl+C.
"""

import os
import socket
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent
DIST_INDEX = REPO_ROOT / "src" / "app" / "static" / "dist" / "index.html"


def get_lan_ip() -> str:
    """Detect local LAN IPv4 address."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
    except Exception:
        try:
            ip = socket.gethostbyname(socket.gethostname())
        except Exception:
            ip = "127.0.0.1"
    finally:
        s.close()
    return ip


def get_python_exe() -> str:
    """Resolve virtual environment Python interpreter if available."""
    venv = REPO_ROOT / ".venv"
    if sys.platform == "win32":
        candidate = venv / "Scripts" / "python.exe"
    else:
        candidate = venv / "bin" / "python"
    return str(candidate) if candidate.exists() else sys.executable


def is_server_ready(port: int = 8000) -> bool:
    """Check if the backend FastAPI server is listening and returning HTTP 200."""
    url = f"http://127.0.0.1:{port}/api/health"
    try:
        with urllib.request.urlopen(url, timeout=1.5) as resp:
            return resp.status == 200
    except Exception:
        return False


def kill_process_on_port(port: int = 8000) -> None:
    """Terminate any existing process bound to the target port."""
    current_pid = str(os.getpid())
    if sys.platform == "win32":
        try:
            res = subprocess.run(["netstat", "-ano"], capture_output=True, text=True)
            pids = set()
            for line in res.stdout.splitlines():
                if f":{port} " in line and "LISTENING" in line:
                    parts = line.strip().split()
                    if parts:
                        pids.add(parts[-1])
            for pid in pids:
                if pid != current_pid and pid.isdigit() and int(pid) > 0:
                    subprocess.run(["taskkill", "/F", "/PID", pid], capture_output=True)
        except Exception:
            pass
    else:
        try:
            res = subprocess.run(["lsof", "-ti", f":{port}"], capture_output=True, text=True)
            for pid in res.stdout.splitlines():
                pid_clean = pid.strip()
                if pid_clean and pid_clean != current_pid:
                    subprocess.run(["kill", "-9", pid_clean], capture_output=True)
        except Exception:
            pass
    time.sleep(0.5)


def is_web_bundle_stale() -> bool:
    """Return True if dist/index.html is missing or older than any frontend source file."""
    if not DIST_INDEX.exists():
        return True
    dist_mtime = DIST_INDEX.stat().st_mtime
    watch_paths = [
        REPO_ROOT / "index.html",
        REPO_ROOT / "package.json",
        REPO_ROOT / "vite.config.ts",
    ]
    frontend_dir = REPO_ROOT / "src" / "frontend"
    if frontend_dir.is_dir():
        watch_paths.extend(p for p in frontend_dir.rglob("*") if p.is_file())
    return any(p.exists() and p.stat().st_mtime > dist_mtime for p in watch_paths)


def build_web_assets_if_needed() -> None:
    """Build Vite production bundle if missing or stale."""
    if is_web_bundle_stale():
        print("[1/2] Building web production assets (Vite)...", flush=True)
        npm_cmd = "npm.cmd" if sys.platform == "win32" else "npm"
        subprocess.run([npm_cmd, "run", "build"], cwd=REPO_ROOT, check=True)
    else:
        print("[1/2] Production Vite bundle up to date (dist/index.html).", flush=True)


def start_backend_server(port: int = 8000) -> subprocess.Popen:
    """Launch the FastAPI server, reclaiming the port if already in use."""
    if is_server_ready(port):
        print(f"[2/2] Reclaiming port {port} for fresh session...", flush=True)
        kill_process_on_port(port)

    print(f"[2/2] Starting QuantNiti FastAPI server on 0.0.0.0:{port}...", flush=True)
    env = os.environ.copy()
    env["PYTHONPATH"] = str(REPO_ROOT / "src")

    env_file = REPO_ROOT / ".env"
    if env_file.exists():
        with open(env_file, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    env[k.strip()] = v.strip().strip("\"'")

    server_cmd = [
        get_python_exe(),
        "-m",
        "uvicorn",
        "app.api.app:app",
        "--app-dir",
        str(REPO_ROOT / "src"),
        "--host",
        "0.0.0.0",
        "--port",
        str(port),
    ]

    proc = subprocess.Popen(server_cmd, cwd=REPO_ROOT, env=env)

    for _ in range(40):
        if is_server_ready(port):
            print(f"      FastAPI backend is healthy and listening on port {port}.", flush=True)
            return proc
        time.sleep(0.5)

    print("Warning: Backend server started but healthcheck timed out.", flush=True)
    return proc


def main() -> None:
    os.chdir(REPO_ROOT)
    port = int(os.getenv("PORT", "8000"))
    lan_ip = get_lan_ip()

    print("==================================================================", flush=True)
    print("                     QuantNiti App Runner                         ", flush=True)
    print("==================================================================", flush=True)

    build_web_assets_if_needed()
    server_proc = start_backend_server(port)

    print("\n==================================================================", flush=True)
    print("                         App Running!                             ", flush=True)
    print("==================================================================", flush=True)
    print(f"  [Local]  : http://localhost:{port}/", flush=True)
    print(f"  [LAN]    : http://{lan_ip}:{port}/", flush=True)
    print("==================================================================", flush=True)
    print("Press Ctrl+C at any time to stop the server.\n", flush=True)

    try:
        server_proc.wait()
    except KeyboardInterrupt:
        print("\nShutting down QuantNiti server...", flush=True)
        server_proc.terminate()
        try:
            server_proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            server_proc.kill()
        print(f"Server stopped. Port {port} released.", flush=True)


if __name__ == "__main__":
    main()
