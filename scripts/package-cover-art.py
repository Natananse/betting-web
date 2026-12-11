"""Run with python3 scripts/package-cover-art.py after updating the gallery artwork."""

import json
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "public/downloads/eat-bet-cover-art.zip"


def main():
    covers = json.loads((ROOT / "artwork/covers.json").read_text(encoding="utf-8"))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=OUTPUT.parent) as staging:
        archive_path = Path(staging) / OUTPUT.name
        with ZipFile(archive_path, "w") as archive:
            for cover in covers:
                folder = "public/art/covers" if cover.get("game") else "artwork/reference-collection"
                filename = cover["id"] + ".webp"
                image = (ROOT / folder / filename).read_bytes()
                # Match individual download names and keep identical inputs byte-reproducible.
                entry = ZipInfo(filename)
                entry.external_attr = 0o100644 << 16
                archive.writestr(entry, image)
        archive_path.replace(OUTPUT)
    print(f"Packaged {len(covers)} covers in {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
