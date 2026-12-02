"""Check XP-format tile selection against known corner/edge source coordinates."""

import importlib.util
from pathlib import Path
import unittest

from PIL import Image, ImageDraw

SCRIPT = Path(__file__).resolve().parents[1] / "prepare-pokemon-world-assets.py"
SPEC = importlib.util.spec_from_file_location("world_assets", SCRIPT)
ASSETS = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(ASSETS)


class AutotileTests(unittest.TestCase):
    def setUp(self):
        self.source = Image.new("RGBA", (96, 128))
        draw = ImageDraw.Draw(self.source)
        for y in range(0, 128, 16):
            for x in range(0, 96, 16):
                draw.rectangle((x, y, x + 15, y + 15), fill=(x, y, 10, 255))
        draw.rectangle((32, 0, 63, 31), fill=(255, 0, 255, 255))

    def assert_quarters(self, neighbors, coordinates):
        art = ASSETS.autotile(self.source, lambda dx, dy: (dx, dy) in neighbors)
        for destination, source in zip(((0, 0), (16, 0), (0, 16), (16, 16)), coordinates):
            self.assertEqual(art.getpixel(destination), self.source.getpixel(source))

    def test_isolated_tile_uses_four_outer_corners(self):
        self.assert_quarters(set(), ((0, 32), (80, 32), (0, 112), (80, 112)))

    def test_solid_region_uses_the_center_tile(self):
        neighbors = {(x, y) for x in (-1, 0, 1) for y in (-1, 0, 1)}
        self.assert_quarters(neighbors, ((32, 64), (48, 64), (32, 80), (48, 80)))

    def test_missing_diagonals_use_concave_corners(self):
        self.assert_quarters(
            {(-1, 0), (1, 0), (0, -1), (0, 1)},
            ((64, 0), (80, 0), (64, 16), (80, 16)),
        )

    def test_horizontal_and_vertical_paths_use_their_bank_edges(self):
        self.assert_quarters({(-1, 0), (1, 0)}, ((32, 32), (48, 32), (32, 112), (48, 112)))
        self.assert_quarters({(0, -1), (0, 1)}, ((0, 64), (80, 64), (0, 80), (80, 80)))

    def test_all_256_neighborhoods_exclude_source_preview_placeholders(self):
        directions = [(x, y) for x in (-1, 0, 1) for y in (-1, 0, 1) if (x, y) != (0, 0)]
        for mask in range(256):
            neighbors = {direction for i, direction in enumerate(directions) if mask & (1 << i)}
            art = ASSETS.autotile(self.source, lambda dx, dy: (dx, dy) in neighbors)
            colors = [color for _, color in art.getcolors(maxcolors=1024)]
            self.assertNotIn((255, 0, 255, 255), colors, f"neighborhood {mask}")

    def test_enlarged_grass_stays_aligned_across_world_tile_edges(self):
        texture = Image.new("RGBA", (48, 48))
        for y in range(48):
            for x in range(48):
                texture.putpixel((x, y), (x, y, 10, 255))
        for world_x, world_y in ((0, 0), (32, 0), (64, 32), (96, 64)):
            art = ASSETS.repeat_texture(texture, world_x, world_y)
            for x, y in ((0, 0), (15, 15), (31, 31), (0, 31), (31, 0)):
                self.assertEqual(
                    art.getpixel((x, y)),
                    ((world_x + x) % 48, (world_y + y) % 48, 10, 255),
                )


if __name__ == "__main__":
    unittest.main()
