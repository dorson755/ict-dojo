"""Build Last Fare's city, sprite atlas, and gore atlas.

Usage:
  python scripts/prepare-last-fare-assets.py /path/to/city-draft.png /path/to/gore-downloads

The gore directory must contain the unmodified CC0 downloads:
  rc_art_-_gore_blood_gibs.zip  https://opengameart.org/content/gore-blood-gibs-meat-chunks
  blood_red.png, blood_green.png  https://opengameart.org/content/blood-splatters
Requires Pillow 10–13. No game-franchise assets are used.
"""
import hashlib
import io
import json
import sys
import zipfile
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "last-fare"
PALETTE = {
    "outline": "#071017", "yellow": "#f6bd46", "light": "#ffe0a0",
    "shadow": "#be762b", "glass": "#306576", "shine": "#80cece",
    "tire": "#151e2a", "red": "#d9515d", "skin": "#90aa77",
    "jacket": "#734c69", "pants": "#344052", "white": "#e5d9b6",
    "gore": "#8e1b2c", "bone": "#e8d8b0",
}
# Pinned so a changed upstream download cannot silently replace shipped art.
GORE_SOURCES = {
    "rc_art_-_gore_blood_gibs.zip": {
        "sha256": "59917f2f8aec67316aff9869000d11e19e68b296b7f8f9deb606c587b09c6af5",
        "url": "https://opengameart.org/content/gore-blood-gibs-meat-chunks",
        "author": "Reactorcore",
    },
    "blood_red.png": {
        "sha256": "5e7b9e6044d98e2643831d41b0a06a11dc2ffa6b4a0773b3f49131f39577c522",
        "url": "https://opengameart.org/content/blood-splatters",
        "author": "AntumDeluge",
    },
    "blood_green.png": {
        "sha256": "50c50eb29ede95763592e5a7022897263e54432ff79958ed7079b2c64cffc4db",
        "url": "https://opengameart.org/content/blood-splatters",
        "author": "AntumDeluge",
    },
}
RC = "RC Art - Gore Blood Gibs/Sprites/"
# Must match GORE_LAYOUT in src/app/(main)/games/last-fare/fare-engine.ts (a test checks it).
GORE_LAYOUT = {
    "size": [448, 162],
    "blast": {"x": 0, "y": 0, "w": 34, "h": 34, "frames": 13},
    "burst": {"x": 0, "y": 34, "w": 20, "h": 20, "frames": 9},
    "gibs": {"x": 0, "y": 54, "w": 12, "h": 12, "frames": 21},
    "stains": {"x": 0, "y": 66, "w": 32, "h": 32, "frames": 8},
    "mist": {"x": 0, "y": 98, "w": 64, "h": 64, "frames": 1},
    "parts": {"x": 64, "y": 98, "w": 16, "h": 16, "frames": 4},
}


def drawer(image):
    d = ImageDraw.Draw(image)

    def box(x, y, w, h, color, offset=0, top=0):
        d.rectangle((x + offset, y + top, x + w - 1 + offset, y + h - 1 + top), fill=PALETTE[color])

    return box


def build_sprites():
    atlas = Image.new("RGBA", (128, 64))
    box = drawer(atlas)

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


def build_gore(gore_dir: Path):
    for name, meta in GORE_SOURCES.items():
        digest = hashlib.sha256((gore_dir / name).read_bytes()).hexdigest()
        if digest != meta["sha256"]:
            raise SystemExit(f"{name} does not match the pinned CC0 download ({digest}).")
    archive = zipfile.ZipFile(gore_dir / "rc_art_-_gore_blood_gibs.zip")

    def rc(path):
        return Image.open(io.BytesIO(archive.read(RC + path))).convert("RGBA")

    atlas = Image.new("RGBA", tuple(GORE_LAYOUT["size"]))
    L = GORE_LAYOUT
    for i in range(13):
        atlas.alpha_composite(rc(f"Blood anim frames/Blood3_Blast_{i + 1}.png"), (L["blast"]["x"] + i * 34, L["blast"]["y"]))
    for i in range(9):
        atlas.alpha_composite(rc(f"Blood anim frames/Blood2_Burst_{i + 1}.png"), (L["burst"]["x"] + i * 20, L["burst"]["y"]))
    for i in range(21):
        gib = rc(f"meat gib {i + 1}.png")
        atlas.alpha_composite(gib, (i * 12 + (12 - gib.width) // 2, L["gibs"]["y"] + (12 - gib.height) // 2))
    for column, name in enumerate(("blood_red.png", "blood_green.png")):
        sheet = Image.open(gore_dir / name).convert("RGBA")
        for i in range(4):
            atlas.alpha_composite(sheet.crop((0, i * 32, 32, i * 32 + 32)), ((column * 4 + i) * 32, L["stains"]["y"]))
    atlas.alpha_composite(rc("glow_mist_large.png"), (0, L["mist"]["y"]))

    # Project-authored severed parts, matching the zombie sprite's palette.
    box = drawer(atlas)
    top = L["parts"]["y"]
    # Head with a torn neck.
    box(68, 3, 8, 9, "outline", top=top); box(69, 4, 6, 6, "skin", top=top)
    box(70, 6, 1, 1, "red", top=top); box(73, 6, 1, 1, "red", top=top)
    box(69, 10, 6, 2, "gore", top=top); box(71, 12, 2, 2, "bone", top=top)
    # Torso with stumps.
    box(83, 2, 10, 13, "outline", top=top); box(84, 3, 8, 11, "jacket", top=top)
    box(84, 3, 8, 2, "gore", top=top); box(82, 5, 2, 3, "gore", top=top)
    box(92, 5, 2, 3, "gore", top=top); box(86, 12, 4, 2, "gore", top=top); box(87, 2, 2, 1, "bone", top=top)
    # Arm.
    box(102, 2, 5, 12, "outline", top=top); box(103, 3, 3, 8, "skin", top=top)
    box(103, 11, 3, 2, "gore", top=top); box(104, 13, 1, 2, "bone", top=top)
    # Leg with shoe.
    box(117, 1, 6, 14, "outline", top=top); box(118, 4, 4, 7, "pants", top=top)
    box(118, 1, 4, 3, "gore", top=top); box(119, 0, 2, 1, "bone", top=top); box(117, 11, 6, 3, "tire", top=top)
    atlas.save(OUT / "gore.png", optimize=True)


def main(source: Path, gore_dir: Path):
    OUT.mkdir(parents=True, exist_ok=True)
    city = Image.open(source).convert("RGB").resize((320, 320), Image.Resampling.NEAREST)
    city = city.quantize(colors=32, method=Image.Quantize.MEDIANCUT).convert("RGB")
    city.save(OUT / "city.png", optimize=True)
    build_sprites()
    build_gore(gore_dir)
    manifest = {
        "game": "Last Fare",
        "frame": {"view": "orthographic overhead", "canvas": [640, 400],
                  "filtering": "nearest", "atlas_cell": [32, 64], "palette_limit": 32},
        "art_direction": "Midnight navy, petrol teal, amber cab, coral neon; crisp fixed-grid sprites.",
        "assets": [
            {"file": "city.png", "size": [320, 320], "alpha": False, "max_colors": 32,
             "source": {"kind": "generated", "tool": "GenerateImage",
                        "source_sha256": hashlib.sha256(source.read_bytes()).hexdigest()},
             "license": "Original AI-generated environment; no third-party game art used.",
             "edits": "Nearest-neighbor resize and 32-color quantization."},
            {"file": "sprites.png", "size": [128, 64], "alpha": True, "max_colors": 32,
             "source": {"kind": "code-authored", "file": "scripts/prepare-last-fare-assets.py"},
             "license": "Original project-authored geometric pixel sprites.",
             "frames": ["taxi", "wreck", "zombie", "passenger"],
             "pivot": "center", "collision": "Dispatch simulation, not sprite-alpha collision."},
            {"file": "gore.png", "size": GORE_LAYOUT["size"], "alpha": True, "max_colors": None,
             "source": {"kind": "licensed",
                        "downloads": [{"file": name, **meta} for name, meta in GORE_SOURCES.items()],
                        "project_authored": "Severed head, torso, arm, and leg cells."},
             "license": "CC0 1.0 (Reactorcore; AntumDeluge). Severed parts are original project art.",
             "edits": "Repacked unmodified frames into one atlas; no recoloring.",
             "layout": GORE_LAYOUT,
             "shown": "Only when the player enables pixel gore."},
        ],
    }
    for asset in manifest["assets"]:
        image = Image.open(OUT / asset["file"])
        assert list(image.size) == asset["size"]
        if asset["max_colors"]:
            assert image.getcolors(maxcolors=asset["max_colors"]) is not None
        if asset["alpha"]:
            assert image.mode == "RGBA" and image.getchannel("A").getextrema()[0] == 0
        asset["sha256"] = hashlib.sha256((OUT / asset["file"]).read_bytes()).hexdigest()
        asset["bytes"] = (OUT / asset["file"]).stat().st_size
        asset["technical_checks_passed"] = True
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
