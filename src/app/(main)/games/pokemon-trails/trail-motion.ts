export const TRAIL_STEP_MS = 140;
export const TRAIL_WALK_FRAME_MS = TRAIL_STEP_MS / 2;
export const TRAIL_ENCOUNTER_MS = 720;

export function prefersReducedTrailMotion() {
  return (
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
  );
}
