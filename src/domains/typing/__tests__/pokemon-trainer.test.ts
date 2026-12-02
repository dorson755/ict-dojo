import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isTrailTrainer, TRAIL_TRAINERS } from '../pokemon-trainer';

it('offers Brendan, Ethan, Lyra, and May with the right sheet widths', () => {
  expect(Object.keys(TRAIL_TRAINERS)).toEqual(['brendan', 'ethan', 'lyra', 'may']);
  expect(TRAIL_TRAINERS.lyra.frameWidth).toBe(40);
  for (const trainer of Object.values(TRAIL_TRAINERS)) {
    expect(trainer.columns).toBe(4);
    const png = readFileSync(join(process.cwd(), 'public/pokemon-trails/trainers', trainer.file));
    expect(png.readUInt32BE(16)).toBe(trainer.columns * trainer.frameWidth);
    expect(png.readUInt32BE(20)).toBe(4 * 48);
  }
});

it('validates only known trainer IDs', () => {
  expect(isTrailTrainer('lyra')).toBe(true);
  expect(isTrailTrainer('myra')).toBe(false);
  expect(isTrailTrainer('__proto__')).toBe(false);
  expect(isTrailTrainer(null)).toBe(false);
});
