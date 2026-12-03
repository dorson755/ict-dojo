#!/usr/bin/env python3
"""Encode the user-supplied Ruby/Sapphire/Emerald music for Pokémon Trails.

Usage: python scripts/prepare-pokemon-music.py "/path/to/RSE Music"

Requires ffmpeg/ffprobe with libopus and aac_at (macOS) or aac. Each source keeps
its LOOPSTART/LOOPLENGTH sample tags; output is trimmed 50 ms after the loop end so
the browser can loop it seamlessly.
"""

import hashlib
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "public" / "pokemon-trails" / "music"
TRACKS = {
    "route": ("RSE 111 Route 101.ogg", "route-101", "Route 101"),
    "town": ("RSE 112 Oldale Town.ogg", "oldale-town", "Oldale Town"),
    "battle": ("RSE 117 Battle! (Trainer Battle).ogg", "trainer-battle", "Battle! (Trainer Battle)"),
    "victory": ("RSE 118 Victory! (Trainer Battle).ogg", "trainer-victory", "Victory! (Trainer Battle)"),
}
# Measured by cross-correlating 1.8 s after each tagged loop end with the audio after
# its loop start; the supplied Battle tag is 35 ms early and Oldale Town is 12 samples off.
LOOP_START_CORRECTION = {"town": -12, "battle": -1545}
# Encoders may drop a few milliseconds at the end; keep real audio past the loop end so
# every decoded buffer fully contains the loop. Playback never passes loopEnd.
TAIL_SAMPLES = 2205
FORMATS = {
    "opus": ["-c:a", "libopus", "-b:a", "80k", "-vbr", "on"],
    "m4a": ["-c:a", "aac_at", "-b:a", "96k", "-movflags", "+faststart"],
}


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def probe(path):
    data = json.loads(
        subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "stream=sample_rate:stream_tags:format_tags", "-of", "json", str(path)],
            check=True,
            capture_output=True,
            text=True,
        ).stdout
    )
    stream = data["streams"][0]
    tags = {
        key.upper(): value
        for key, value in {**data.get("format", {}).get("tags", {}), **stream.get("tags", {})}.items()
    }
    return int(stream["sample_rate"]), int(tags["LOOPSTART"]), int(tags["LOOPLENGTH"])


def main(source_dir):
    source_dir = Path(source_dir)
    OUTPUT.mkdir(parents=True, exist_ok=True)
    manifest = {
        "source": "User-supplied Pokémon Ruby/Sapphire/Emerald music folder (RSE Music).",
        "rights": "Music © Nintendo / Creatures Inc. / GAME FREAK inc. The platform owner reported holding a "
        "permission letter covering web distribution (December 2, 2026); not independently verified.",
        "edits": "Trimmed 50 ms after each source's tagged loop end; re-encoded to Opus 80 kb/s and AAC 96 kb/s. "
        "Loop starts for Battle (-1545 samples) and Oldale Town (-12) corrected by waveform "
        "correlation. No other changes.",
        "tracks": {},
    }
    for track, (filename, slug, title) in TRACKS.items():
        source = source_dir / filename
        rate, tagged_start, loop_length = probe(source)
        loop_end = tagged_start + loop_length
        loop_start = tagged_start + LOOP_START_CORRECTION.get(track, 0)
        files = {}
        for extension, codec in FORMATS.items():
            target = OUTPUT / f"{slug}.{extension}"
            subprocess.run(
                ["ffmpeg", "-v", "error", "-y", "-i", str(source), "-map_metadata", "-1", "-vn",
                 "-af", f"atrim=end_sample={loop_end + TAIL_SAMPLES}", *codec, str(target)],
                check=True,
            )
            files[extension] = {"file": target.name, "bytes": target.stat().st_size, "sha256": sha256(target)}
        manifest["tracks"][track] = {
            "title": title,
            "sourceFile": filename,
            "sourceSha256": sha256(source),
            "sampleRate": rate,
            "taggedLoopStartSample": tagged_start,
            "loopStartSample": loop_start,
            "loopEndSample": loop_end,
            "loopStart": round(loop_start / rate, 6),
            "loopEnd": round(loop_end / rate, 6),
            "files": files,
        }
    (OUTPUT / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")
    total = sum(f["bytes"] for t in manifest["tracks"].values() for f in t["files"].values())
    print(f"Encoded {len(TRACKS)} tracks in {len(FORMATS)} formats ({total:,} bytes).")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
