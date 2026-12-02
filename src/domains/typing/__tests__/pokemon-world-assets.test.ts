import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { WORLD_HEIGHT, WORLD_WIDTH, worldTile } from '../pokemon-world';

const directory = join(process.cwd(), 'public/pokemon-trails/world');
const manifest = JSON.parse(readFileSync(join(directory, 'manifest.json'), 'utf8'));

it('keeps the baked Ekat scene aligned with every authoritative collision and encounter tile', () => {
  const layout = {
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    tiles: Array.from({ length: WORLD_WIDTH * WORLD_HEIGHT }, (_, i) =>
      worldTile(i % WORLD_WIDTH, Math.floor(i / WORLD_WIDTH)),
    ),
  };
  expect(manifest.tileSize).toBe(32);
  expect(manifest.layoutSha256).toBe(
    createHash('sha256').update(JSON.stringify(layout)).digest('hex'),
  );
});

it('ships the checked, native-scale scene with its exact dimensions, hash, and source records', () => {
  expect(manifest.assets).toHaveLength(1);
  const asset = manifest.assets[0];
  const png = readFileSync(join(directory, asset.file));
  expect(asset.width).toBe(WORLD_WIDTH * 32);
  expect(asset.height).toBe(WORLD_HEIGHT * 32);
  expect(png.readUInt32BE(16)).toBe(asset.width);
  expect(png.readUInt32BE(20)).toBe(asset.height);
  expect(png[25]).toBe(6); // PNG RGBA color type.
  expect(png.length).toBe(asset.bytes);
  expect(createHash('sha256').update(png).digest('hex')).toBe(asset.sha256);
  expect(asset.technical_checks_passed).toBe(true);
  expect(manifest.sources.map((source: { role: string }) => source.role)).toEqual([
    'lawn',
    'grass',
    'tree',
    'path',
    'sand',
    'stone',
    'water',
    'bridge',
    'camp',
  ]);
  for (const source of manifest.sources) {
    const [x, y, width, height] = source.crop;
    expect(x + width).toBeLessThanOrEqual(source.sourceSize[0]);
    expect(y + height).toBeLessThanOrEqual(source.sourceSize[1]);
    expect(source.credits).toContain('Ekat');
    expect(source.sha256).toMatch(/^[0-9a-f]{64}$/);
  }
  const credits = readFileSync(join(directory, manifest.credits.file));
  expect(credits.toString('utf8')).toContain('Tileset Credits');
  expect(createHash('sha256').update(credits).digest('hex')).toBe(manifest.credits.sha256);
  expect(manifest.credits.sourceSha256).toMatch(/^[0-9a-f]{64}$/);
  expect(manifest.license).toContain('not a license grant');
});
