import { readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import manifest from '../../../../public/last-fare/manifest.json';

it('ships only original, checked, bounded assets matching the recorded hashes', () => {
  let total = 0;
  for (const asset of manifest.assets) {
    const path = join(process.cwd(), 'public', 'last-fare', asset.file);
    expect(asset.source.kind).toMatch(/^(generated|code-authored)$/);
    expect(asset.license).toMatch(/Original/);
    expect(asset.technical_checks_passed).toBe(true);
    expect(createHash('sha256').update(readFileSync(path)).digest('hex')).toBe(asset.sha256);
    expect(statSync(path).size).toBe(asset.bytes);
    total += asset.bytes;
  }
  expect(total).toBeLessThan(100_000);
});
