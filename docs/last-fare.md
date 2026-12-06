# Last Fare

`/games/last-fare` is an original 90-second, top-down zombie taxi typing-survival
prototype. It uses the existing React/Next.js app and a Canvas 2D renderer, not Unity
or a new game-engine dependency. All signed-in roles can access the route; visitors
redirect to login. Students find it in the arcade. Other roles get a navigation link.

## Content and access

Every page load opens a content-warning screen before the garage. Pixel gore is
off by default and is not persisted. Users explicitly opt in to blood, gibs,
dismemberment and road stains; disabling gore immediately clears those effects,
including during a pause. With gore off, rammed zombies tumble away whole with
gold sparks. Gore changes presentation only, never simulation, rewards, or difficulty.
The content warning is not an age check or parental-consent mechanism.

The game is a fictional, dark-humor arcade setting. No franchise assets are
included. The gore atlas repacks CC0 packs by Reactorcore and AntumDeluge. See `public/last-fare/CREDITS.md` and `manifest.json` for provenance.

## Gameplay

- Choose Rookie (word pairs), Night Shift (sentences), or Graveyard (numbers and
  symbols). A random seed picks dispatch variations and target lanes.
- The cab drives automatically. Typing steers it. A swerve puts a wreck in the
  cab's current lane, and the dispatch line names the turn ("cut left", "Hard
  right onto Neon Avenue."). Each typed character pulls the cab toward the gap;
  finishing the line completes the drift into the adjacent lane, leaving tire
  marks and counting a near miss. A missed swerve hits the wreck and the cab
  stays put. Other dispatches clear a horde, deliver a fare, or take a boost.
- A clean ram launches the cab forward into the horde (120 ms), and the hit
  lands when it arrives. With gore on, each zombie loses its head, torso,
  arms and legs on separate arcs, with blood bursts, gibs, mist and green or red
  stains that stay on the road and scroll away. Impacts add a short visual
  hit-stop (90 ms) and trauma-based screen shake; the shift clock keeps running.
- Wrong characters do not advance the cursor and cost 1 HP. Missed dispatch
  deadlines cost 26 HP. Clean dispatches repair 4 HP and earn cash with a capped
  clean-streak bonus. There is no Enter-to-submit step.
- Survive 90 seconds or stop when health reaches zero. The receipt shows cash,
  fares, zombies cleared, focused-time WPM, accuracy, best streak, and survival time.
- Esc, leaving the input, window blur, and hidden tabs pause both the shift timer
  and dispatch deadline. Resume is explicit. Backspace edits accepted characters.
  Paste and held-key repeats do not drive the cab.
- The native input also supports soft-keyboard text changes. Keyboard play is
  recommended. Reduce-motion preferences stop background scrolling, drift, tilt,
  flying debris, hit-stop, boost motion, and shake without changing timing; gore
  aftermath appears in place instead. A manual reduce-motion toggle is
  available. Effects never cover the separate DOM typing prompt.

Results are local and ephemeral. No sessions, XP, mastery, leaderboard entries,
or student records are written. Reload starts at the warning with gore off.

## Implementation and validation

- `src/domains/typing/last-fare.ts`: pure seeded dispatch, timing, input, damage,
  and result simulation. Exact shift boundary and paused states are tested.
- `fare-engine.ts`: nearest-neighbor Canvas presentation, bounded particles and
  road decals, render-only shake, hit-stop and drift, asset fallback, and
  animation cleanup. `GORE_LAYOUT` must match the atlas layout in `manifest.json`.
- `LastFareClient.tsx`: warning, garage, keyboard/native input, pause and receipt.
- `scripts/prepare-last-fare-assets.py <city-draft.png> <gore-download-dir>`:
  normalize the generated city source, author a fixed-grid sprite atlas, and pack
  the hash-pinned CC0 gore downloads. Requires Pillow 10–13.

Run changed-file ESLint, `npm run type-check`, `npx jest --runInBand`, and
`npm run build`. Asset checks verify sizes, transparency, palette bounds, and hashes.
Browser QA must exercise the actual client in an isolated fixture, not live
student-data writes: opt-in/out, all shifts, typo/backspace, repeat/paste handling,
pause/resume, game over, full survival, replay, and a small-screen layout.
