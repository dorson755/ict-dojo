"""Normalize the original city draft and draw a fixed-grid arcade sprite atlas.

Usage: python scripts/prepare-last-fare-assets.py /path/to/city-draft.png
Requires Pillow 10–13. No game-franchise assets are used.
"""
import hashlib
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "last-fare"
PALETTE = {
    "outline": "#071017", "yellow": "#f6bd46", "light": "#ffe0a0",
    "shadow": "#be762b", "glass": "#306576", "shine": "#80cece",
    "tire": "#151e2a", "red": "#d9515d", "skin": "#90aa77",
    "jacket": "#734c69", "pants": "#344052", "white": "#e5d9b6",
}


def main(source: Path):
    OUT.mkdir(parents=True, exist_ok=True)
    city = Image.open(source).convert("RGB").resize((320, 320), Image.Resampling.NEAREST)
    city = city.quantize(colors=32, method=Image.Quantize.MEDIANCUT).convert("RGB")
    city.save(OUT / "city.png", optimize=True)
    atlas = Image.new("RGBA", (128, 64))
    d = ImageDraw.Draw(atlas)

    def box(x, y, w, h, color, offset=0):
        d.rectangle((x + offset, y, x + w - 1 + offset, y + h - 1), fill=PALETTE[color])

    def car(offset, wreck=False):
        for x in (5, 25):
            box(x, 14, 3, 7, "tire", offset)
            box(x, 36, 3, 8, "tire", offset)
        box(7, 6, 18, 44, "outline", offset)
        box(9, 4, 14, 48, "outline", offset)
        box(9, 7, 14, 42, "jacket" if wreck else "yellow", offset)
        box(10, 8, 2, 39, "red" if wreck else "light", offset)
        box(21, 8, 2, 39, "shadow", offset)
        box(10, 18, 12, 8, "glass", offset)
        box(11, 19, 5, 2, "shine", offset)
        box(11, 28, 10, 9, "pants" if wreck else "yellow", offset)
        box(10, 39, 12, 5, "glass", offset)
        box(9, 7, 4, 3, "white", offset)
        box(19, 7, 4, 3, "white", offset)
        box(9, 46, 3, 2, "red", offset)
        box(20, 46, 3, 2, "red", offset)
        if not wreck:
            box(12, 28, 8, 4, "outline", offset)
            box(13, 29, 6, 2, "light", offset)
            for x in range(11, 22, 4):
                box(x, 15, 2, 2, "outline", offset)
        else:
            box(13, 9, 2, 6, "outline", offset)
            box(15, 13, 4, 2, "outline", offset)
            box(16, 22, 2, 4, "white", offset)

    def person(offset, zombie=True):
        box(9, 18, 14, 31, "outline", offset)
        box(12, 13, 8, 8, "outline", offset)
        box(13, 14, 6, 6, "skin" if zombie else "white", offset)
        box(14, 16, 1, 1, "red" if zombie else "outline", offset)
        box(18, 16, 1, 1, "red" if zombie else "outline", offset)
        box(11, 22, 10, 12, "jacket" if zombie else "shine", offset)
        box(8, 24, 3, 11, "skin" if zombie else "white", offset)
        box(21, 22, 3, 10, "skin" if zombie else "white", offset)
        box(11, 34, 4, 13, "pants", offset)
        box(17, 34, 4, 13, "pants", offset)
        box(10, 47, 5, 3, "tire", offset)
        box(17, 47, 6, 3, "tire", offset)

    car(0)
    car(32, True)
    person(64)
    person(96, False)
    atlas.save(OUT / "sprites.png", optimize=True)
    manifest = {
        "game": "Last Fare",
        "frame": {"view": "orthographic overhead", "canvas": [640, 400],
                  "filtering": "nearest", "atlas_cell": [32, 64], "palette_limit": 32},
        "art_direction": "Midnight navy, petrol teal, amber cab, coral neon; crisp fixed-grid sprites.",
        "assets": [
            {"file": "city.png", "size": [320, 320], "alpha": False,
             "source": {"kind": "generated", "tool": "GenerateImage",
                        "source_sha256": hashlib.sha256(source.read_bytes()).hexdigest()},
             "license": "Original AI-generated environment; no third-party game art used.",
             "edits": "Nearest-neighbor resize and 32-color quantization."},
            {"file": "sprites.png", "size": [128, 64], "alpha": True,
             "source": {"kind": "code-authored", "file": "scripts/prepare-last-fare-assets.py"},
             "license": "Original project-authored geometric pixel sprites.",
             "frames": ["taxi", "wreck", "zombie", "passenger"],
             "pivot": "center", "collision": "Dispatch simulation, not sprite-alpha collision."},
        ],
    }
    for asset in manifest["assets"]:
        image = Image.open(OUT / asset["file"])
        assert list(image.size) == asset["size"]
        assert image.getcolors(maxcolors=32) is not None
        if asset["alpha"]:
            assert image.mode == "RGBA" and image.getchannel("A").getextrema()[0] == 0
        asset["sha256"] = hashlib.sha256((OUT / asset["file"]).read_bytes()).hexdigest()
        asset["bytes"] = (OUT / asset["file"]).stat().st_size
        asset["technical_checks_passed"] = True
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
