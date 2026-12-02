export const TRAIL_TRAINERS = {
  brendan: { name: 'Brendan', file: 'brendan.png', columns: 4, frameWidth: 32 },
  ethan: { name: 'Ethan', file: 'ethan.png', columns: 4, frameWidth: 32 },
  lyra: { name: 'Lyra', file: 'lyra.png', columns: 4, frameWidth: 40 },
  may: { name: 'May', file: 'may.png', columns: 4, frameWidth: 32 },
} as const;

export type TrailTrainer = keyof typeof TRAIL_TRAINERS;

export function isTrailTrainer(value: unknown): value is TrailTrainer {
  return typeof value === 'string' && Object.hasOwn(TRAIL_TRAINERS, value);
}
