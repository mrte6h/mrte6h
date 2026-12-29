#!/usr/bin/env python3
"""Validate the generated profile and its packaged dependencies."""
import json
import re
import subprocess
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
SVG = "{http://www.w3.org/2000/svg}"
XLINK = "{http://www.w3.org/1999/xlink}href"


class ReadmeAssets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.images = []
        self.mobile_sources = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "img":
            self.images.append(values["src"])
            assert "alt" in values, f"Missing alt attribute: {values['src']}"
        if tag == "source":
            self.mobile_sources.append(values["srcset"])
        if tag == "a":
            link = urlsplit(values["href"])
            assert link.scheme == "mailto" or (link.scheme == "https" and link.hostname), values["href"]


def main():
    for folder in ("data", "scripts"):
        for path in (ROOT / folder).rglob("*.json"):
            json.loads(path.read_text(encoding="utf-8"))
    snapshot = ROOT / "data/github.json"
    if snapshot.is_file():
        data = json.loads(snapshot.read_text(encoding="utf-8"))
        assert data["user"]["login"].lower() == "mrte6h"
        for key in ("public_repos", "followers", "following"):
            assert type(data["user"][key]) is int and data["user"][key] >= 0, key
        # Both image variants and their README references must reflect the same snapshot.
        result = subprocess.run(["node", "scripts/generate.mjs", "--check"], cwd=ROOT)
        if result.returncode:
            raise SystemExit(result.returncode)

    assets = set()
    for path in (ROOT / "assets").rglob("*.svg"):
        root = ET.parse(path).getroot()
        assert root.tag == f"{SVG}svg" and root.find(f"{SVG}title") is not None, path
        assert root.get("viewBox"), path
        style = root.findtext(f"{SVG}style", "")
        if path.is_relative_to(ROOT / "assets/mobile") and path != ROOT / "assets/mobile/hero.svg":
            assert "animation:" not in style and "@keyframes" not in style, path
        else:
            assert "prefers-reduced-motion" in style, path
        assert not re.search(r"@import|url\(\s*[^#]", style), path
        for node in root.iter():
            assert node.tag not in (f"{SVG}script", f"{SVG}foreignObject"), path
            assert not any(key.startswith("on") for key in node.attrib), path
            for attr in ("href", XLINK):
                assert not node.get(attr) or node.get(attr).startswith("#"), path
        assets.add(path.resolve())

    parser = ReadmeAssets()
    parser.feed((ROOT / "README.md").read_text(encoding="utf-8"))
    assert parser.images and parser.images[0] == "./assets/hero.svg"
    assert parser.mobile_sources == [src.replace("./assets/", "./assets/mobile/", 1) for src in parser.images]
    for src in parser.images + parser.mobile_sources:
        assert src.startswith("./assets/") and (ROOT / src).resolve() in assets, src
    print(f"Validated JSON, {len(assets)} SVGs and {len(parser.images)} README image references.")


if __name__ == "__main__":
    main()
