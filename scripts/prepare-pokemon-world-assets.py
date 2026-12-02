#!/usr/bin/env python3
"""Compose the existing trail map from a user-supplied Ekat tile pack.

Requires Python 3.11+ and Pillow 10–13. No game state or database is accessed.
Usage: python scripts/prepare-pokemon-world-assets.py "/path/to/Ekat's Public Tiles"
"""

import argparse
import hashlib
import json
from pathlib import Path
import subprocess

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
TILE = 32
GRASS_SCALE = 1.5
SOURCES = {
    "lawn": ("Tall Grass.png", (0, 0, 16, 16)),
    "grass": ("Tall Grass.png", (0, 48, 32, 32)),
    "tree": ("The Basics.png", (0, 48, 32, 64)),
    "path": ("Autotiles/Default_2.png", (0, 0, 96, 128)),
    "sand": ("Autotiles/Default_3.png", (0, 0, 96, 128)),
    "stone": ("Autotiles/Default_6.png", (0, 0, 96, 128)),
    "water": ("Autotiles/0 water test.png", (0, 0, 96, 128)),
    "bridge": ("Pond and Bridge Formatted.png", (176, 32, 32, 64)),
    "camp": ("Brick House Tiles.png", (0, 24, 80, 96)),
}
PACK_CREDITS = ["Ekat", "Vurtax", "Heartlessdragoon", "thedeadheroalistar"]
SPECIFIC_CREDITS = {
    "Brick House Tiles.png": ["Ekat", "Heartlessdragoon"],
    "Pond and Bridge Formatted.png": ["Ekat", "Heartlessdragoon"],
}


def game_layout():
    # Read the authoritative, pure domain module instead of duplicating its map.
    result = subprocess.run(
        [
            "node",
            "-e",
            """
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, file) => module._compile(
  ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText, file);
const world = require('./src/domains/typing/pokemon-world.ts');
process.stdout.write(JSON.stringify({
  width: world.WORLD_WIDTH, height: world.WORLD_HEIGHT,
  tiles: Array.from({length: world.WORLD_WIDTH * world.WORLD_HEIGHT},
    (_, i) => world.worldTile(i % world.WORLD_WIDTH, Math.floor(i / world.WORLD_WIDTH)))
}));
""",
        ],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=True,
    )
    return json.loads(result.stdout), hashlib.sha256(result.stdout.encode()).hexdigest()


def crop(image, rectangle):
    x, y, width, height = rectangle
    assert x >= 0 and y >= 0 and x + width <= image.width and y + height <= image.height
    return image.crop((x, y, x + width, y + height))


def autotile(source, connected):
    """Assemble XP-format 16px quarters, including concave diagonal corners.

    The unused top-middle preview/placeholder is deliberately never sampled.
    """
    result = Image.new("RGBA", (TILE, TILE))
    for qy, dy in enumerate((-1, 1)):
        for qx, dx in enumerate((-1, 1)):
            horizontal, vertical = connected(dx, 0), connected(0, dy)
            sx = 32 if horizontal else (0 if qx == 0 else 64)
            sy = 64 if vertical else (32 if qy == 0 else 96)
            if horizontal and vertical and not connected(dx, dy):
                sx, sy = 64, 0
            result.paste(crop(source, (sx + qx * 16, sy + qy * 16, 16, 16)), (qx * 16, qy * 16))
    return result


def repeat_texture(source, world_x, world_y):
    """Sample a world-aligned texture without restarting its pattern at tile edges."""
    result = Image.new("RGBA", (TILE, TILE))
    for y in range(-(world_y % source.height), TILE, source.height):
        for x in range(-(world_x % source.width), TILE, source.width):
            result.paste(source, (x, y))
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pack", type=Path)
    parser.add_argument("--preview-dir", type=Path)
    args = parser.parse_args()
    output = ROOT / "public/pokemon-trails/world"
    output.mkdir(parents=True, exist_ok=True)
    layout, layout_hash = game_layout()
    sources, records = {}, []
    for name, (filename, rectangle) in SOURCES.items():
        path = args.pack / filename
        with Image.open(path) as original:
            image = original.convert("RGBA")
        sources[name] = crop(image, rectangle)
        if name == "grass":
            sources[name] = sources[name].resize(
                (round(rectangle[2] * GRASS_SCALE), round(rectangle[3] * GRASS_SCALE)),
                Image.Resampling.NEAREST,
            )
        records.append({
            "role": name,
            "file": filename,
            "sourceSize": list(image.size),
            "crop": list(rectangle),
            "renderScale": GRASS_SCALE if name == "grass" else 1,
            "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
            "credits": SPECIFIC_CREDITS.get(filename, PACK_CREDITS),
            "creditNote": (
                "Autotiles are not individually attributed in Credits.txt; pack contributors are retained."
                if filename.startswith("Autotiles/") else "Credits.txt entry for this sheet."
            ),
        })
        if args.preview_dir:
            args.preview_dir.mkdir(parents=True, exist_ok=True)
            sources[name].save(args.preview_dir / f"{name}.png")

    def tile(x, y):
        if not (0 <= x < layout["width"] and 0 <= y < layout["height"]):
            return None
        return layout["tiles"][y * layout["width"] + x]

    lawn = Image.new("RGBA", (TILE, TILE))
    for x in (0, 16):
        for y in (0, 16):
            lawn.paste(sources["lawn"], (x, y))
    scene = Image.new("RGBA", (layout["width"] * TILE, layout["height"] * TILE))
    for y in range(layout["height"]):
        for x in range(layout["width"]):
            kind = tile(x, y)
            art = lawn
            if kind == "grass":
                art = repeat_texture(sources["grass"], x * TILE, y * TILE)
            elif kind in ("path", "sand", "stone", "water"):
                group = {kind}
                if kind == "path":
                    group.add("bridge")
                elif kind == "water":
                    group.add("bridge")
                art = autotile(sources[kind], lambda dx, dy: tile(x + dx, y + dy) in group)
            elif kind == "bridge":
                art = Image.new("RGBA", (TILE, TILE))
                deck = crop(sources["bridge"], (0, 16, 32, 32))
                art.paste(deck, (0, 0))
                if tile(x, y - 1) != "bridge":
                    art.paste(crop(sources["bridge"], (0, 8, 32, 8)), (0, 0))
                if tile(x, y + 1) != "bridge":
                    art.paste(crop(sources["bridge"], (0, 48, 32, 8)), (0, 24))
            scene.paste(lawn, (x * TILE, y * TILE))
            scene.alpha_composite(art, (x * TILE, y * TILE))

    for y in range(layout["height"]):
        for x in range(layout["width"]):
            if tile(x, y) == "tree" and not (2 <= x <= 4 and 9 <= y <= 10):
                scene.alpha_composite(sources["tree"], (x * TILE, y * TILE - 32))
    # Roof extends above the existing 3×2 camp collision footprint, as in a tile RPG.
    scene.alpha_composite(sources["camp"], (72, 256))
    assert scene.getchannel("A").getextrema() == (255, 255), "Ground must be fully opaque."
    scene_path = output / "scene.png"
    scene.save(scene_path, optimize=True)
    colors = scene.getcolors(maxcolors=257)
    assert colors is not None and len(colors) <= 256, "Scene exceeds the 256-color art budget."
    source_credits = args.pack / "Credits.txt"
    retained_credits = output / "CREDITS.txt"
    credit_text = "\n".join(line.rstrip() for line in source_credits.read_text(encoding="utf-8").splitlines()) + "\n"
    retained_credits.write_text(credit_text, encoding="utf-8")
    manifest = {
        "sourcePack": "Ekat's Public Tiles",
        "license": "No separate license supplied. Credits.txt records attribution, not a license grant. Retain the owner's separate clearance.",
        "credits": {
            "file": "CREDITS.txt",
            "sourceFile": "Credits.txt",
            "sourceSha256": hashlib.sha256(source_credits.read_bytes()).hexdigest(),
            "sha256": hashlib.sha256(retained_credits.read_bytes()).hexdigest(),
            "normalization": "LF line endings and trimmed trailing whitespace; all credit text retained.",
        },
        "edits": "Native-resolution crops; tall grass enlarged 1.5x with nearest-neighbor sampling. World-aligned deterministic composition; no palette changes.",
        "tileSize": TILE,
        "layoutSha256": layout_hash,
        "sources": records,
        "assets": [{
            "file": "scene.png",
            "width": scene.width,
            "height": scene.height,
            "sha256": hashlib.sha256(scene_path.read_bytes()).hexdigest(),
            "bytes": scene_path.stat().st_size,
            "alpha": "RGBA with opaque ground; source objects alpha-composited",
            "maxColors": 256,
            "technical_checks_passed": True,
        }],
    }
    (output / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    print(f"Composed {scene.width}×{scene.height} world from {len(records)} source crops.")


if __name__ == "__main__":
    main()
