# QuantNiti Utility & Verification Scripts

This directory contains the operational, build, and verification scripts for the QuantNiti platform.

---

## Active Scripts

### 1. Production Server
- **Script**: `serve_production.py`
- **Purpose**: Runs the local production server. Serves the built frontend Single Page Application (SPA) alongside the FastAPI REST and Server-Sent Event (SSE) endpoints using Uvicorn.
- **Prerequisites**: Frontend built via `npm run build`.
- **Usage**:
  ```bash
  .\.venv\Scripts\python.exe scripts/serve_production.py
  # Optional custom port/host flags:
  .\.venv\Scripts\python.exe scripts/serve_production.py --host 0.0.0.0 --port 8000
  ```

### 2. Android Capacitor APK Builder
- **Script**: `build_apk.py`
- **Purpose**: Automates building the Android Capacitor package. Syncs frontend assets (`npm run build && npx cap sync android`) and triggers Gradle compilation to produce the debug APK (`android/app/build/outputs/apk/debug/app-debug.apk`).
- **Prerequisites**: Android SDK & Java JDK configured in PATH.
- **Usage**:
  ```bash
  .\.venv\Scripts\python.exe scripts/build_apk.py
  # Also available via npm script:
  npm run apk:build
  ```

### 3. Mobile LAN Development Server
- **Script**: `serve_mobile.py`
- **Purpose**: Detects the host workstation's local LAN IP, spins up the server, and prints an ASCII QR code in the terminal for instant testing on physical Android/iOS devices on the same Wi-Fi network.
- **Usage**:
  ```bash
  npm run mobile:serve
  # Or directly:
  .\.venv\Scripts\python.exe scripts/serve_mobile.py
  ```

### 4. Academic Paper Figure Reproduction
- **Directory**: `paper_figures/`
- **Purpose**: Standalone vector graphics (`.pdf` and 300 DPI `.png`) generators used by `.agents/skills/paper-builder` to reproduce IEEE/ACM academic paper figures. Needs matplotlib: `uv sync --group figures`.

