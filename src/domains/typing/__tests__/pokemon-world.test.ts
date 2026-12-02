import {
  chooseWorldOpponent,
  initialTrailWorld,
  inspectTrailWorld,
  LEGENDARIES,
  walkable,
  walkTrailWorld,
  worldArea,
  worldEncounterPool,
  worldTile,
  WORLD_AREAS,
  WORLD_DISCOVERIES,
  WORLD_HEIGHT,
  WORLD_SHRINES,
  WORLD_WIDTH,
} from '../pokemon-world';
import type { TrailArea, TrailDirection } from '../pokemon-world';
import { POKEMON_LINES, STARTERS } from '../pokemon';

it('keeps walls and water solid, including bounds and the cabin', () => {
  const start = { ...initialTrailWorld(), x: 1, y: 1 };
  expect(walkTrailWorld(start, ['left', 'up']).world).toMatchObject({ x: 1, y: 1, steps: 0 });
  expect(start.facing).toBe('down');
  expect(walkable(worldTile(17, 3))).toBe(false);
  expect(walkable(worldTile(17, 12))).toBe(true);
  expect(walkable(worldTile(3, 9))).toBe(false);
});
it('connects every discovery, shrine, and habitat to camp without crossing walls or water', () => {
  const seen = new Set<string>(),
    queue = [[4, 12]];
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i],
      key = `${x},${y}`;
    if (seen.has(key) || !walkable(worldTile(x, y))) continue;
    seen.add(key);
    for (const [dx, dy] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ])
      if (x + dx >= 0 && x + dx < WORLD_WIDTH && y + dy >= 0 && y + dy < WORLD_HEIGHT)
        queue.push([x + dx, y + dy]);
  }
  for (const point of [...WORLD_DISCOVERIES, ...WORLD_SHRINES])
    expect(seen.has(`${point.x},${point.y}`)).toBe(true);
  expect(
    new Set([...seen].map((key) => worldArea(...(key.split(',').map(Number) as [number, number])))),
  ).toEqual(new Set(Object.keys(WORLD_AREAS)));
});
it('persists one-time discoveries and requires both relics and wins at shrines', () => {
  const found = inspectTrailWorld(initialTrailWorld(), 0);
  expect(found.world.discoveries).toEqual(['camp-note']);
  expect(inspectTrailWorld(found.world, 0).world.discoveries).toEqual(['camp-note']);
  const shrine = { ...found.world, x: 12, y: 3 };
  expect(inspectTrailWorld(shrine, 20).trigger).toBeUndefined();
  const unlocked = { ...shrine, discoveries: ['grove-relic', 'coast-relic', 'ruins-relic'] };
  expect(inspectTrailWorld(unlocked, 4).trigger).toBeUndefined();
  expect(inspectTrailWorld(unlocked, 5).trigger).toEqual({
    area: 'grove',
    shrine: 'forest-shrine',
  });
});
it('makes every non-legendary family reachable in a habitat and reserves starters for the badge', () => {
  const areas = Object.keys(WORLD_AREAS) as TrailArea[];
  const all = new Set(areas.flatMap((area) => worldEncounterPool(area, true)));
  expect(all).toEqual(
    new Set(Object.keys(POKEMON_LINES).filter((id) => !LEGENDARIES.includes(id as never))),
  );
  for (const area of areas)
    for (const starter of STARTERS) expect(worldEncounterPool(area, false)).not.toContain(starter);
  expect(worldEncounterPool('meadow', false)).toContain('sentret');
  expect(worldEncounterPool('grove', false)).toContain('spinarak');
  expect(worldEncounterPool('coast', false)).toContain('chinchou');
  expect(worldEncounterPool('ruins', false)).toContain('larvitar');
});
it('stops a batch at the first encounter and replays the same path deterministically', () => {
  let checked = false;
  for (let seed = 0; seed < 100 && !checked; seed++) {
    const start = { ...initialTrailWorld(seed), x: 10, y: 14 };
    const directions: TrailDirection[] = Array.from({ length: 24 }, (_, i) =>
      i % 2 ? 'left' : 'right',
    );
    const result = walkTrailWorld(start, directions);
    if (!result.trigger) continue;
    expect(result.world.steps).toBeGreaterThanOrEqual(6);
    expect(result.world.steps).toBeLessThanOrEqual(24);
    expect(walkTrailWorld(start, directions)).toEqual(result);
    expect(result.world.encounterStep).toBe(result.world.steps);
    checked = true;
  }
  expect(checked).toBe(true);
});
it('allows rare random legendaries as well as shrine discoveries, without a belt gate', () => {
  const found = new Set<string>();
  for (let seed = 0; seed < 20000; seed++) {
    const opponent = chooseWorldOpponent(initialTrailWorld(seed), { area: 'meadow' }, false, {});
    if (LEGENDARIES.includes(opponent)) found.add(opponent);
  }
  expect(found).toEqual(new Set(LEGENDARIES));
  expect(
    chooseWorldOpponent(initialTrailWorld(), { area: 'grove', shrine: 'forest-shrine' }, false, {
      celebi: 0,
      mew: 0,
    }),
  ).toBe('raikou');
});
