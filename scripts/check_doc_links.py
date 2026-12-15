"""Check that every Markdown link in the repository resolves.

Enforces the documentation rule in CLAUDE.md ("Links must resolve. Use repository-relative
links."). For every *.md file outside dependency and build folders, each inline link
`[text](target)` is checked:

- `file:///...` links are errors (absolute paths on someone's machine).
- Relative links must point at an existing file or folder.
- `#heading` anchors into a Markdown file must match one of its headings (GitHub's slug
  rules). Line anchors such as `#L10-L20` are not checked.
- External links (http, https, mailto) and links inside code spans or fenced code blocks
  are skipped.

Usage:  python scripts/check_doc_links.py      (exit code 1 if any link is broken)
"""

from __future__ import annotations

import re
import sys
from functools import lru_cache
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[1]
SKIP_DIRS = {"node_modules", ".git", ".venv", "venv", "dist", "playwright-report",
             "test-results", ".next", "__pycache__"}

LINK = re.compile(r"(?<!!)\[(?P<text>[^\]]*)\]\((?P<target>[^)\s]+)(?:\s+\"[^\"]*\")?\)")
IMAGE = re.compile(r"!\[[^\]]*\]\((?P<target>[^)\s]+)\)")
FENCE = re.compile(r"^\s*(```|~~~)")
CODE_SPAN = re.compile(r"`[^`]*`")
HEADING = re.compile(r"^(#{1,6})\s+(.*?)\s*#*\s*$")


def markdown_files() -> list[Path]:
    return sorted(
        p for p in ROOT.rglob("*.md")
        if not any(part in SKIP_DIRS for part in p.relative_to(ROOT).parts)
    )


def slugify(heading: str) -> str:
    """GitHub-style heading anchor."""
    text = re.sub(r"`([^`]*)`", r"\1", heading)
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", text)
    text = text.strip().lower()
    text = re.sub(r"[^\w\- ]", "", text)
    return text.replace(" ", "-")


@lru_cache(maxsize=None)
def anchors(path: Path) -> frozenset[str]:
    found: set[str] = set()
    counts: dict[str, int] = {}
    in_fence = False
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        if FENCE.match(line):
            in_fence = not in_fence
            continue
        match = None if in_fence else HEADING.match(line)
        if match:
            slug = slugify(match.group(2))
            n = counts.get(slug, 0)
            found.add(slug if n == 0 else f"{slug}-{n}")
            counts[slug] = n + 1
    return frozenset(found)


def check(path: Path) -> list[str]:
    errors: list[str] = []
    in_fence = False
    for number, line in enumerate(path.read_text(encoding="utf-8-sig").splitlines(), start=1):
        if FENCE.match(line):
            in_fence = not in_fence
            continue
        if in_fence:
            continue
        visible = CODE_SPAN.sub("", line)
        targets = [m.group("target") for m in LINK.finditer(visible)]
        targets += [m.group("target") for m in IMAGE.finditer(visible)]
        for target in targets:
            problem = check_target(path, target)
            if problem:
                errors.append(f"{path.relative_to(ROOT)}:{number}: {problem}: {target}")
    return errors


def check_target(source: Path, target: str) -> str | None:
    if target.startswith("file://"):
        return "absolute file link"
    if re.match(r"^[a-z][a-z0-9+.-]*:", target):  # http:, https:, mailto:, ...
        return None
    raw_path, _, anchor = target.partition("#")
    resolved = source if not raw_path else (source.parent / unquote(raw_path)).resolve()
    if not resolved.exists():
        return "missing file"
    if anchor and resolved.suffix == ".md" and not re.fullmatch(r"L\d+(-L\d+)?", anchor):
        if unquote(anchor).lower() not in anchors(resolved):
            return "missing heading anchor"
    return None


def main() -> int:
    errors = [error for path in markdown_files() for error in check(path)]
    for error in errors:
        print(error)
    print(f"{len(errors)} broken link(s) in {len(markdown_files())} Markdown files.")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
