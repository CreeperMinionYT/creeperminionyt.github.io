#!/usr/bin/env python3
"""Import local SVG flags needed by the canonical weapon database.

Pinned flag-icons sources, plus two public-domain historical flags.
Existing valid files are retained. --check is offline and fails for missing/invalid assets.
"""
import argparse
import json
from pathlib import Path
import re
import sys
from urllib.parse import quote
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "assets" / "flags"
MODERN = "https://raw.githubusercontent.com/lipis/flag-icons/fe15c16e7463d0c66d6c5730e9d0e832438d98e1/flags/4x3/"
HISTORICAL = "https://raw.githubusercontent.com/johnmorrisdotca/hata/f806f0fa11920ddf0a81e362bf4c749989f99ead/data-sources/commons/"
SPECIAL = {"su": "Flag_of_the_Soviet_Union.svg", "yu": "Flag_of_Yugoslavia_(1946-1992).svg"}
LIMIT = 300_000

def valid_svg(data):
    if len(data) > LIMIT or b"<!DOCTYPE" in data.upper() or b"<!ENTITY" in data.upper():
        return False
    try:
        root = ET.fromstring(data)
    except ET.ParseError:
        return False
    if root.tag != "{http://www.w3.org/2000/svg}svg":
        return False
    for node in root.iter():
        tag = node.tag.rsplit("}", 1)[-1].lower()
        if tag in {"script", "foreignobject", "iframe"}:
            return False
        for name, value in node.attrib.items():
            name = name.rsplit("}", 1)[-1].lower()
            if name.startswith("on") or (name == "href" and not value.startswith("#")):
                return False
    return True

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="validate current assets without network access")
    parser.add_argument("--all", action="store_true", help="include every mapped country, not just those in the database")
    args = parser.parse_args()
    mapping = json.loads((ROOT / "scripts/country_flags.json").read_text(encoding="utf-8"))
    db = json.loads((ROOT / "content/weapon-stats.json").read_text(encoding="utf-8"))
    countries = {part.strip().lower() for w in db["weapons"] for part in str(w.get("country_of_origin") or "").split("/") if part.strip()}
    unknown = countries - mapping.keys()
    if unknown:
        print("Unmapped countries (shown as text): " + ", ".join(sorted(unknown)), file=sys.stderr)
    codes = set(mapping.values()) if args.all else {mapping[c] for c in countries if c in mapping}
    if not args.check:
        DEST.mkdir(parents=True, exist_ok=True)
    failed = []
    for code in sorted(codes):
        if not re.fullmatch(r"[a-z]{2}", code):
            raise ValueError("Invalid flag code: " + code)
        path = DEST / (code + ".svg")
        if path.is_file() and valid_svg(path.read_bytes()):
            continue
        if args.check:
            failed.append(code)
            continue
        url = HISTORICAL + quote(SPECIAL[code]) if code in SPECIAL else MODERN + code + ".svg"
        try:
            with urlopen(Request(url, headers={"User-Agent": "CreeperMinion-FlagImporter/1.0"}), timeout=20) as response:
                data = response.read(LIMIT + 1)
            if not valid_svg(data):
                raise ValueError("Not a safe SVG")
            temp = path.with_suffix(".svg.tmp")
            temp.write_bytes(data)
            temp.replace(path)
            print("Imported " + code)
        except Exception as exc:
            print(f"Flag {code}: {exc}", file=sys.stderr)
            failed.append(code)
    if failed:
        print("Missing or invalid flags: " + ", ".join(failed), file=sys.stderr)
        return 1
    print(f"Validated {len(codes)} local flags.")
    return 0

if __name__ == "__main__":
    sys.exit(main())
