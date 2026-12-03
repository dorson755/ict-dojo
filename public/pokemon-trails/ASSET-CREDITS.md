# Pokémon Typing Trails asset record

Pokémon character artwork and names are © Nintendo / Creatures Inc. / GAME FREAK Inc.
ICT Dojo is not affiliated with or endorsed by these companies.

- Battle sprites: https://play.pokemonshowdown.com/sprites/
  - Generation 5 static front/back and animated front/back sprites.
- Collection icons: https://github.com/msikma/pokesprite
  - Pinned revision: c5aaa610ff2acdf7fd8e2dccd181bca8be9fcb3e
  - PokéSprite distinguishes Pokémon image copyrights from its MIT-licensed code.
- Additional source reviewed, not bundled: https://github.com/hexparrot/pokemon-assets
- Trainer movement sprites: the user-provided FRLG Accurate NPC Megapack (Relic Castle Edition),
  v1.0, compiled by SoulfulLex and released October 3, 2021. Its README says the pack was posted
  for public use and credits Brendan/May extra sprites to GreenWithAwesome / 15avaughn, and Ethan/
  Lyra sprites among Pokésho, Marnic, Reign, and KisiroKitsune. No standalone license file was
  included in the supplied pack; retain the project’s clearance and the pack’s attribution notes.
  Per-file details and hashes are in `trainers/manifest.json`.
- Overworld terrain, trees, bridges, and camp building: the user-provided
  **Ekat's Public Tiles** pack. The selected sheets credit Ekat, Vurtax,
  Heartlessdragoon, and thedeadheroalistar; the camp building and bridge sheets
  credit Ekat and Heartlessdragoon. Autotiles have no separate per-file credit
  entries. The complete supplied credits are retained in `world/CREDITS.txt`.
  No separate license was included. Native-scale crops, source hashes, and
  deterministic composition details are recorded in `world/manifest.json`.

- Music: four tracks from the user-supplied **RSE Music** folder (Pokémon Ruby/Sapphire/
  Emerald soundtrack): Route 101, Oldale Town, Battle! (Trainer Battle), and Victory!
  (Trainer Battle). Music © Nintendo / Creatures Inc. / GAME FREAK inc. On December 2, 2026,
  the platform owner reported holding a permission letter that covers web distribution.
  Files are trimmed 50 ms after their tagged loop end and re-encoded to Opus and AAC; source and
  output hashes plus loop points are in `music/manifest.json`. Regenerate with
  `python scripts/prepare-pokemon-music.py "/path/to/RSE Music"` (needs ffmpeg).

The platform owner reported obtaining fair-use clearance in the project conversation
on November 1, 2026. This records the owner's statement, not an independent legal
determination or a new license grant. Retain the actual clearance and its scope with
the project's permission records. Reassess it before expanding use or distribution.

No Showdown client code, game fonts, or cries are bundled; the only game music is the four
listed soundtrack tracks.
The meadow illustration, discovery markers, and shrine icons are original ICT Dojo SVG
artwork. The world layout is original; its terrain and camp artwork now use the
user-supplied Ekat pack, which includes edited game graphics. This records provenance,
not an independent rights determination or a new license grant.

`manifest.json` records the original URL, byte size, and SHA-256 of each downloaded
image. The Kanto and Johto expansion includes all 251 species, with five sprite variants per
species. The owner's requested expansion does not itself extend any third-party
rights; confirm the retained clearance covers this expanded roster.
Regenerate the set with `node scripts/prepare-pokemon-assets.mjs`.
