import { readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import manifest from '../../../../public/last-fare/manifest.json';
import { GORE_LAYOUT } from '@/app/(main)/games/last-fare/fare-engine';

it('ships only original or CC0, checked, bounded assets matching the recorded hashes', () => {
  let total = 0;
  for (const asset of manifest.assets) {
    const path = join(process.cwd(), 'public', 'last-fare', asset.file);
    if (asset.source.kind === 'licensed') expect(asset.license).toMatch(/^CC0 1\.0/);
    else {
      expect(asset.source.kind).toMatch(/^(generated|code-authored)$/);
      expect(asset.license).toMatch(/Original/);
    }
    expect(asset.technical_checks_passed).toBe(true);
    expect(createHash('sha256').update(readFileSync(path)).digest('hex')).toBe(asset.sha256);
    expect(statSync(path).size).toBe(asset.bytes);
    total += asset.bytes;
  }
  expect(total).toBeLessThan(120_000);
});

it('draws the gore atlas with the same cell layout the asset script packed', () => {
  const gore = manifest.assets.find((asset) => asset.file === 'gore.png');
  expect(gore?.layout).toEqual(GORE_LAYOUT);
  expect(gore?.size).toEqual(GORE_LAYOUT.size);
});
