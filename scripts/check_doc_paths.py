#!/usr/bin/env python3
"""Verify that repository file and directory paths referenced in documentation exist."""

from __future__ import annotations

import argparse
from pathlib import Path
import re
import sys

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DOCS = ["README.md", "docs/ARCHITECTURE.md"]

KNOWN_PREFIXES = (
    "src/",
    "tests/",
    "scripts/",
    "docs/",
    "android/",
    ".github/",
    ".ci/",
)
KNOWN_ROOT_FILES = {
    "AGENTS.md",
    "Caddyfile",
    "Dockerfile",
    "README.md",
    "alembic.ini",
    "docker-compose.yml",
    "index.html",
    "package.json",
    "package-lock.json",
    "pyproject.toml",
    "start_all.py",
    "tsconfig.json",
    "tsconfig.test.json",
    "uv.lock",
    "vite.config.ts",
    ".env.example",
}
SKIP_PREFIXES = ("data/", "./data/", "build/", "node_modules/", ".venv/", "src/app/static/dist/")

MD_LINK_RE = re.compile(r"\[[^\]]+\]\(([^)]+)\)")
INLINE_CODE_RE = re.compile(r"`([^`\n]+)`")


def _clean_candidate(raw: str) -> str:
    token = raw.strip().strip("\"'")
    token = token.split("#", 1)[0].split("?", 1)[0]
    # Strip trailing :line or :line-line suffixes (e.g. src/app/api/app.py:278)
    token = re.sub(r":\d+(?:-\d+)?$", "", token)
    return token


def _is_repo_path_candidate(token: str) -> bool:
    if not token or any(ch in token for ch in ("*", "{", "}", "<", ">", " ")):
        return False
    if token.startswith(("http://", "https://", "mailto:", "#", "/api/", "/#/", "/static/")):
        return False
    if token.startswith(SKIP_PREFIXES) or token == ".env":
        return False
    if token in KNOWN_ROOT_FILES:
        return True
    if token.startswith(KNOWN_PREFIXES):
        return True
    return False


def _extract_candidates(text: str) -> list[tuple[int, str, bool]]:
    """Return (line_no, candidate_path, is_markdown_link) tuples outside fenced code blocks."""
    results: list[tuple[int, str, bool]] = []
    in_fence = False
    for line_no, line in enumerate(text.splitlines(), start=1):
        stripped = line.lstrip()
        if stripped.startswith("```"):
            in_fence = not in_fence
            continue
        if in_fence:
            continue

        for match in MD_LINK_RE.finditer(line):
            candidate = _clean_candidate(match.group(1))
            if not candidate or candidate.startswith(("http://", "https://", "mailto:", "#", "/api/", "/#/", "/static/")):
                continue
            if not candidate.startswith(SKIP_PREFIXES):
                results.append((line_no, candidate, True))

        for match in INLINE_CODE_RE.finditer(line):
            for part in match.group(1).split():
                candidate = _clean_candidate(part.rstrip(",.;:"))
                if _is_repo_path_candidate(candidate):
                    results.append((line_no, candidate, False))

    return results


def check_doc(doc_path: Path, repo_root: Path = REPO_ROOT) -> tuple[int, list[str]]:
    """Check one markdown file and return (checked_count, missing_messages)."""
    text = doc_path.read_text(encoding="utf-8")
    rel_doc = doc_path.relative_to(repo_root) if doc_path.is_relative_to(repo_root) else doc_path
    missing: list[str] = []
    checked = 0

    for line_no, candidate, is_md_link in _extract_candidates(text):
        checked += 1
        target_from_root = (repo_root / candidate).resolve()
        target_from_doc = (doc_path.parent / candidate).resolve()
        # Markdown links resolve relative to the document's directory (GitHub/renderer semantics);
        # inline code paths resolve relative to the repository root.
        exists = target_from_doc.exists() if is_md_link else target_from_root.exists()
        if not exists:
            missing.append(f"{rel_doc}:{line_no}: missing path '{candidate}'")

    return checked, missing


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Validate repo file/dir references in docs.")
    parser.add_argument("docs", nargs="*", help="Markdown files to check (default: README.md docs/ARCHITECTURE.md)")
    args = parser.parse_args(argv)

    targets = [Path(p) for p in args.docs] if args.docs else [REPO_ROOT / p for p in DEFAULT_DOCS]
    total_checked = 0
    all_missing: list[str] = []

    for target in targets:
        doc_path = target if target.is_absolute() else (REPO_ROOT / target)
        if not doc_path.exists():
            all_missing.append(f"{target}: doc file does not exist")
            continue
        checked, missing = check_doc(doc_path, REPO_ROOT)
        total_checked += checked
        all_missing.extend(missing)

    if all_missing:
        for msg in all_missing:
            print(msg, file=sys.stderr)
        return 1

    print(f"OK: verified {total_checked} path references across {len(targets)} docs")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
