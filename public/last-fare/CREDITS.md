# Last Fare: asset record

This fictional arcade prototype uses no Mortal Kombat, Midway, Crazy Taxi,
Pokémon, or other franchise art, music, characters, logos, or extracted assets.
An arcade-driving reference is a genre inspiration, not a permission claim.
Any future franchise assets require separately confirmed rights before use.

- `city.png`: original AI-generated overhead midnight city environment created
  with Factory's GenerateImage tool. Nearest-neighbor resized to 320×320 and
  quantized to 32 colors. Source and output hashes are recorded in `manifest.json`.
- `sprites.png`: original project-authored geometric pixel sprites for a yellow
  taxi, wreck, zombie, and passenger. Four fixed 32×64 atlas cells. Rebuild with
  `scripts/prepare-last-fare-assets.py`.
- `gore.png`: a 448×162 atlas shown only when the user explicitly enables pixel
  gore. Turning gore off clears every effect, including road stains. Gore has no
  effect on scoring or difficulty. Cells are repacked without recoloring from:
  - "Gore - Blood, Gibs, Meat Chunks" by Reactorcore, CC0 1.0:
    https://opengameart.org/content/gore-blood-gibs-meat-chunks (blood blast and
    burst animations, meat gibs, blood mist).
  - "Blood Splatters" by AntumDeluge, CC0 1.0:
    https://opengameart.org/content/blood-splatters (red and green road stains).
  - Severed zombie head, torso, arm, and leg cells: original project-authored
    pixel art cut from the zombie sprite design.
    CC0 requires no attribution; the authors are credited anyway. Download hashes
    are pinned in `scripts/prepare-last-fare-assets.py` and recorded in `manifest.json`.

Rendering uses nearest-neighbor sampling. No runtime requests to external hosts, fonts,
audio recordings, or third-party game engine scripts are included.
