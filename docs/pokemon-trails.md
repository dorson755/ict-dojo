# Pokémon Typing Trails

`/games/pokemon-trails` is a single-player, top-down browser RPG with a connected
36×24-tile world, six Kanto/Johto starters, and all 251 Generation I/II species.
It stays on the existing React/Next.js stack; there is no Unity dependency.
The Pidgeotto guardian still unlocks after three wins. Its badge makes all six
starter families available as wild catches.

The numbered, 20-entry-page Pokédex supports name search, region selection,
discovered-only filtering, and partner selection. Undiscovered names and evolution
stages stay masked. Eevee's branches, baby Pokémon, and Johto evolutions of Kanto
families are separate catches. In particular, existing Kanto training milestones
do not change when Crobat, Steelix, Scizor, or other Johto species are added.
Multiplayer, trading, a full campaign, equipment, and traditional move-selection
battles are not implemented.

## Exploration and discoveries

- Choose Brendan, Ethan, Lyra, or May as your trainer. Four-direction movement uses
  the corresponding four-frame pixel-art sprite sheet (32×48 cells, or 40×48 for Lyra).
  Older collections get the choice
  without resetting their Pokédex, caught Pokémon, wins, discoveries, or saved position;
  the trainer can be changed later.
- Focus the map and use WASD or arrow keys; native direction buttons are also
  available. E/Enter or the examine button inspects an adjacent discovery or shrine.
  Tab exits the map. Input belongs to the map, not a global key listener.
- Sunlit Meadow, Whispering Grove, Silverwater Coast, and Emberfall Ruins have
  distinct encounter pools. Paths are safe; trees, water, and the camp cabin block
  movement. The camera follows the trainer and clamps to the world bounds.
- Any non-legendary family can be found in its habitat at any typing belt
  (starters require the badge). Belt changes the words, not overworld access.
  The optional quick practice button retains cumulative belt-based encounter pools.
- After at least six steps since the last encounter, each tall-grass step has a
  seeded 16% encounter roll. A triggered wild encounter has a separate 0.5% roll
  for one of the eleven Kanto/Johto legendary or mythical families, at every belt.
  Neither roll is time-based.
- Six permanent journal discoveries include three relics. Find those three relics
  and win five encounters to awaken the Forest, Tidal, and Rainbow shrines.
  Each shrine has its own legendary pool and prefers families not already caught.
  Shrines can be revisited after a failed catch; no collectible is consumed.
  Legendary opponents are capturable, unlike the meadow badge guardian.
- Short walks save after 900 ms idle, with a maximum of 24 queued directions.
  Encounter triggers and interactions flush immediately. Walking pauses while a
  save is in progress, an encounter is active, the journal is open, or a save
  needs retrying. A failed save retains the pending path. Unload warns when a path
  is unsaved. Reload restores the last acknowledged server position and discoveries.
  Returning from a battle keeps that position. Finds do not award platform XP.
- Each accepted step glides the trainer and camera together over 140 ms. Holding
  a direction walks one tile per 140 ms, ignoring OS key repeat; key release,
  map blur, window blur, and hidden tabs stop it. Routine saves show their
  overlay only after 300 ms, so quick batch saves do not flash.
- New encounters open with a 720 ms horizontal band wipe and status message. The
  typing clock does not start until the battle input receives focus. Skip
  animation or Escape enters immediately. Resumed encounters and
  `prefers-reduced-motion` skip the wipe; reduced motion also disables gliding.

## Learning and gameplay

- Authenticated, onboarded students only. New encounters use fresh, local
  belt-based prompts mixing adventure vocabulary and general typing practice.
  Weak keys weight word selection. Trails no longer uses the 24-hour AI word
  cache; other practice modes are unchanged. No model calls are needed.
- White uses three 4–6-letter words per attack, Yellow three 4–7-letter words,
  and Orange four 5–8-letter words. Green introduces sentences with capitals
  and periods; Blue adds commas, exclamation marks, and questions; Purple adds
  apostrophes and quotes; Brown adds numbers; Black adds symbols. Sentence
  prompts mostly practice the current tier, with some review of earlier tiers.
  Pokémon names, moves, and the encounter area personalize the sentences.
- Type the whole line exactly, including spaces, to power an attack. Typos do not
  advance the cursor. Three consecutive clean turns power a focus move.
  Two one-word guards per encounter recover health
  and reduce incoming damage. The tutorial opponent deals no damage.
- New encounters use `rulesVersion: 3`, with server-snapshotted partner species
  and a random seed. Per-turn hit chance is the square of prompt accuracy:
  100% typing guarantees a hit, 90% gives 81%, and 50% gives 25%. A miss does not
  erase typed letters. Typed moves rotate through seeded, varied attacks including
  secondary-type coverage and a neutral Struggle so immunities cannot soft-lock
  a battle. Damage includes modern single/dual-type effectiveness, a 1.2× same-type
  bonus, an 85–100% roll, a 1/16 chance of a 1.5× critical hit, and focus bonuses.
  These are simplified teaching-game rules, not a full mainline Pokémon simulator.
- Mistakes queue one counterattack at the
  end of the typing turn, never mid-word. Each mistake adds 6 HP of response
  (9 for guardians), capped at three mistakes before type effectiveness. Clean turns avoid the
  response. Guard recovers up to 10 HP before taking a quarter of the queued
  damage, rounded up. Defeated opponents and capture prompts cannot counterattack.
  Already-active version-2 encounters retain their original 18/27 HP caps and
  fixed outgoing damage. Encounters without a rules version retain the original
  12/18 HP response. Neither legacy format is converted during a deployment.
- No countdown or speed-based damage. The input pauses its practice clock on
  blur; hidden pages blur the input. WPM measures focused typing time.
- A wild win leads to another belt-matched line requiring 90% accuracy, with
  one retry. Existing encounters without stored prompts keep their original
  two-word attacks and three-word captures. Failed captures and guardian losses
  still count as valid practice.
- Each valid completed encounter trains the active partner once. Evolution is
  at four and nine training encounters for three-stage lines (displayed levels
  5 and 10), and six for two-stage lines (level 7). Single-form partners do not
  evolve. Existing three-stage collection progress is unchanged. Training
  does not consume platform XP. Duplicate catches do not reset training.
- Partial encounters earn nothing. Reload resumes an unfinished encounter from
  its beginning. Abandon requires confirmation and preserves saved progress.
  Encounters expire after 30 minutes; leaving them starts a fresh encounter.

## Saves and rewards

`PK=USER#<authenticated-user>`, `SK=POKEMON#COLLECTION` stores a bounded collection,
optimistic version, daily reward count, partner, guardian status, and at most one
active encounter. An optional `world` field adds the schema, position, facing,
step count, deterministic world seed, last encounter step, and discovery IDs.
Old collections default to camp without modifying caught Pokémon or training.
The server chooses the encounter ID, opponent, words, prompts, belt, combat seed, and partner
snapshot. World actions accept at most 24 direction names, the acknowledged step
count, and an interaction flag. They recompute collisions, encounter triggers,
nearby items, shrine prerequisites, and opponents; never accept client coordinates,
loot IDs, or selected species. Step checks reject stale paths, and version-checked
repository writes protect against concurrent tabs. If a movement response is lost
after commit, a stale-step error asks the learner to reload rather than applying
the path twice.
Client input contains only raw characters/guard commands and relative timestamps.
The server bounds the replay to 2,500 inputs, validates timing against server
elapsed time, recomputes the battle and capture outcome, then runs TypingEvaluator.
This rejects forged outcomes; it does not prove a human physically typed.

A DynamoDB transaction commits:

1. The version-checked collection and consumed encounter.
2. One session receipt at `SESSION#<encounter-created-at>#pokemon#<id>`.
3. Profile XP, platform level, and streak.
4. Typing DNA, common-word mastery, and mastery history.
5. Improved personal records and daily/weekly practice quest progress.

Receipts make retries idempotent, including a connection failure after commit.
The most recent encounter receipt is discoverable through the collection even
after its active encounter is consumed. Older or replaced encounter IDs cannot
award again. Transactions retry optimistic conflicts three times. No fallback to
non-atomic reward writes is allowed. Runtime IAM must permit the underlying
`dynamodb:PutItem`, `dynamodb:UpdateItem`, and `dynamodb:GetItem` actions without
an `EnclosingOperation` policy denying transactional use. No IAM changes are
made by this feature.

XP uses the shared GamificationService and per-game daily repeat decay. This slice
does not generate a new recommendation record, although saved mastery and weak keys
are available to the existing recommendation flow.

## Assets and accessibility

See `public/pokemon-trails/ASSET-CREDITS.md` for source URLs and the owner's reported
clearance. Downloaded assets comprise 1,255 sprites/icons (15,667,294 bytes total),
with source URLs and hashes in the manifest. No hotlinking, external game scripts,
or fonts. Four Ruby/Sapphire soundtrack tracks are bundled under the owner's reported
permission letter (see the asset record and `music/manifest.json`). The meadow illustration, discovery markers, and shrine icons
are original. The terrain, trees, bridges, and camp building use native-scale crops
(tall grass is enlarged 1.5× with nearest-neighbor sampling, world-aligned across
tiles) from the user-supplied Ekat's Public Tiles pack. Its credits and source hashes are
retained in `world/CREDITS.txt` and `world/manifest.json`; no separate license was
supplied. The 1152×768 PNG scene is baked from the existing `worldTile` layout,
without changing gameplay or saves. A layout-hash test prevents stale map artwork.
Regenerate it with Python 3.11+ and Pillow 10–13:

```sh
python scripts/prepare-pokemon-world-assets.py "/path/to/Ekat's Public Tiles"
```

Autotile composition uses connected 16-pixel quarters, including concave shoreline
and path corners. Unused source preview placeholders are never sampled. The static
scene uses one SVG image behind the unchanged trainer and interactive overlays,
with pixelated rendering and no external asset requests.

The four trainer sheets come from the user-supplied FRLG Accurate NPC Megapack;
its README requests spriter credit and states public use, but includes no standalone
license. See the separate trainer manifest and credits. Recheck the owner's
retained clearance for the expanded roster and trainers; this feature grants no rights.

Native `picture` selects static sprites for reduced-motion preferences. Visible
typing labels, native buttons, focus outlines, text HP values, status messages,
and a responsive stacked layout support keyboard and small-screen use.

Battle feedback includes attack lunges, four reusable elemental projectiles
(leaf, ember, bubble, spark), recoil, delayed counterattacks, guard shields, smooth
HP bars, and a capture throw/shake/reveal. Effects never delay typing, move its
prompt, or determine damage. Rapid turns replace the previous visual effect
instead of queuing animations. Reduced-motion mode disables movement and HP
transitions, hides projectiles, and keeps text feedback available.

Sound effects and music are both off by default, with independent volume
controls and browser-local preferences (`ict-dojo:trail-sound`,
`ict-dojo:trail-music`). Web Audio starts only from a user gesture, even when an
enabled preference is restored. With music on, the overworld plays Route 101, base
camp (lawn x ≤ 6, y 10–14) plays Oldale Town, encounters play Battle! (Trainer Battle)
from the entry wipe onward, and a won battle plays Victory! until returning to camp.
Tracks loop at their tagged loop points and crossfade over 0.3 s. Each track downloads
only when needed (Opus where supported, otherwise AAC; 0.3–1.7 MB each), and the next
likely track is prefetched. Only the current and next decoded tracks stay in memory.
If the battle track cannot load, the original synthesized battle loop plays instead.
Effects use original synthesis, with no cries.
Repeated typo sounds are throttled and effects are capped at 12
simultaneous/scheduled voices. Muting effects, losing focus, hiding the tab,
leaving, or unmounting stops pending sound and music; completion can finish its
short celebration. Unsupported audio or blocked local storage does not block
play. Extended evolution sequences remain out of scope.

## Validation

Run `npx jest --runInBand`, `npx tsc --noEmit`, changed-file ESLint, and
`npm run build`. Tests cover battle/capture/guard rules, replay rejection, partner
ownership, student authorization, encounter reuse, idempotent receipts, lost
responses, and atomic transaction conflicts.
For tile composition, also run this in the Pillow environment:

```sh
python -m unittest discover -s scripts/__tests__ -p 'test_pokemon_world_assets.py'
```

These checks cover outer corners, concave corners, narrow paths, and all 256
neighbor combinations without sampling placeholder cells.

### Integration map

| Contract               | Implementation                                                                                                                                                                                                        |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework/build        | Next.js 16.4.3, React 19.2.8; `npm run dev`, `npm run build`                                                                                                                                                          |
| World lifecycle/input  | `WorldExplorer.tsx`: map-local key events, ref-backed pending path, idle-save timeout cleanup, unload warning                                                                                                         |
| World artwork          | `scripts/prepare-pokemon-world-assets.py`, `public/pokemon-trails/world`: native-scale Ekat crops (1.5× nearest-neighbor tall grass) composed against the shared domain map; scene/source hashes and retained credits |
| Trainer appearance     | `pokemon-trainer.ts`, `WorldExplorer.tsx`, `PokemonCollection.trainer`: saved Brendan/Ethan/Lyra/May selection and reduced-motion-aware direction-row animation                                                       |
| World state/collisions | `pokemon-world.ts`: `walkTrailWorld`, `inspectTrailWorld`, `chooseWorldOpponent`; shared client preview/server rules                                                                                                  |
| Content IDs/assets     | `pokemon.ts`, `pokemon-johto.ts`: stable families/species and national order; `public/pokemon-trails/manifest.json`                                                                                                   |
| Combat/replay          | `pokemon-combat.ts` plus `applyTrailInput`/`replayTrail` in `pokemon.ts`; seeded state, no animation-driven outcomes                                                                                                  |
| Typing prompts         | `pokemon-typing.ts`: fresh belt-based word groups and ASCII sentences, weak-key word weighting, stored prompts shared by client and server replay                                                                     |
| Persistence            | `travelTrailWorld` in `actions.ts`; existing `PokemonRepository.replace` optimistic writes and `finish` atomic reward transaction                                                                                     |
| Music                  | `trail-music.ts`, `trail-audio.ts`, `scripts/prepare-pokemon-music.py`, `public/pokemon-trails/music`: scene-driven tracks, loop points, hashes                                                                       |
| Browser QA             | Isolated, gitignored fixture with actual `TrailsClient`/`WorldExplorer` and in-memory actions; never live student writes                                                                                              |
