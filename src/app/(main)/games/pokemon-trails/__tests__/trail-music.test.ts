import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TRAIL_MUSIC, trailMusicScene } from '../trail-music';
import { worldTile } from '@/domains/typing/pokemon-world';

const dir = join(process.cwd(), 'public/pokemon-trails/music');
const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));

it('matches the encoded files, hashes, and tagged loop points', () => {
  expect(Object.keys(manifest.tracks).sort()).toEqual(Object.keys(TRAIL_MUSIC).sort());
  for (const [track, info] of Object.entries(TRAIL_MUSIC)) {
    const entry = manifest.tracks[track];
    expect(entry.title).toBe(info.title);
    expect(info.loopStart).toBeCloseTo(entry.loopStartSample / entry.sampleRate, 5);
    expect(info.loopEnd).toBeCloseTo(entry.loopEndSample / entry.sampleRate, 5);
    expect(info.loopEnd - info.loopStart).toBeGreaterThan(10);
    for (const format of ['opus', 'm4a']) {
      const file = entry.files[format];
      expect(file.file).toBe(`${info.slug}.${format}`);
      const bytes = readFileSync(join(dir, file.file));
      expect(bytes.length).toBe(file.bytes);
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(file.sha256);
    }
  }
  expect(manifest.rights).toContain('permission letter');
});
it('uses the town theme only on base camp ground', () => {
  expect(trailMusicScene(4, 12)).toBe('town');
  expect(trailMusicScene(7, 12)).toBe('route');
  expect(trailMusicScene(1, 9)).toBe('route');
  for (let y = 10; y <= 14; y++)
    for (let x = 1; x <= 6; x++) expect(worldTile(x, y)).not.toBe('grass');
});
