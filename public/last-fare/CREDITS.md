# Last Fare: original asset record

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
- Blood particles and detached pixel body parts: original runtime rectangles,
  shown only when the user explicitly enables pixel gore. Turning gore off
  clears them immediately. Gore has no effect on scoring or difficulty.

Rendering uses nearest-neighbor sampling. No external asset requests, fonts,
audio recordings, or third-party game engine scripts are included.
