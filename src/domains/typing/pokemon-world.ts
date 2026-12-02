import { encounterPool, POKEMON_INFO } from './pokemon';
import type { PokemonFamily } from './pokemon';
import { trailRoll } from './pokemon-combat';

export type TrailDirection = 'up' | 'down' | 'left' | 'right';
export type TrailArea = 'meadow' | 'grove' | 'coast' | 'ruins';
export type TrailTile = 'tree' | 'water' | 'path' | 'grass' | 'lawn' | 'sand' | 'stone' | 'bridge';
export interface TrailWorld {
  schema: 1;
  x: number;
  y: number;
  facing: TrailDirection;
  steps: number;
  seed: number;
  encounterStep: number;
  discoveries: string[];
}
export interface WorldTrigger {
  area: TrailArea;
  shrine?: string;
}
export const WORLD_WIDTH = 36;
export const WORLD_HEIGHT = 24;
export const WORLD_AREAS: Record<TrailArea, { name: string; hint: string }> = {
  meadow: { name: 'Sunlit Meadow', hint: 'Tall grass rustles with Kanto and Johto Pokémon.' },
  grove: {
    name: 'Whispering Grove',
    hint: 'Follow the woodland path. Something old sleeps between the trees.',
  },
  coast: { name: 'Silverwater Coast', hint: 'Water Pokémon gather in the reeds beside the shore.' },
  ruins: {
    name: 'Emberfall Ruins',
    hint: 'Ancient stones shelter unusual Pokémon and forgotten relics.',
  },
};
export const LEGENDARIES: PokemonFamily[] = [
  'articuno',
  'zapdos',
  'moltres',
  'mewtwo',
  'mew',
  'raikou',
  'entei',
  'suicune',
  'lugia',
  'hooh',
  'celebi',
];
export const WORLD_DISCOVERIES = [
  {
    id: 'camp-note',
    x: 5,
    y: 12,
    name: 'Explorer’s notebook',
    relic: false,
    text: 'Walk in tall grass to meet Pokémon. Follow paths for a peaceful journey. E or Enter examines nearby discoveries.',
  },
  {
    id: 'meadow-berry',
    x: 10,
    y: 17,
    name: 'Sunlit berry',
    relic: false,
    text: 'A berry growing in the meadow. Your partner enjoys a snack. Camp restores your partner before every battle.',
  },
  {
    id: 'grove-relic',
    x: 7,
    y: 4,
    name: 'Ancient leaf',
    relic: true,
    text: 'A leaf preserved in amber. One of three relics that awaken the legendary shrines.',
  },
  {
    id: 'coast-relic',
    x: 28,
    y: 18,
    name: 'Silver pearl',
    relic: true,
    text: 'A pearl that hums with the tide. One of three relics that awaken the legendary shrines.',
  },
  {
    id: 'ruins-relic',
    x: 28,
    y: 5,
    name: 'Ember tablet',
    relic: true,
    text: 'A warm stone inscribed with wings. One of three relics that awaken the legendary shrines.',
  },
  {
    id: 'bridge-note',
    x: 19,
    y: 12,
    name: 'Ranger’s field notes',
    relic: false,
    text: 'Legendaries can appear very rarely in any tall grass, at every belt. Find three relics and win five encounters to awaken the shrines.',
  },
] as const;
export const WORLD_SHRINES = [
  {
    id: 'forest-shrine',
    x: 12,
    y: 3,
    name: 'Forest shrine',
    pokemon: ['celebi', 'mew', 'raikou'] as PokemonFamily[],
  },
  {
    id: 'tide-shrine',
    x: 31,
    y: 20,
    name: 'Tidal shrine',
    pokemon: ['lugia', 'suicune', 'articuno'] as PokemonFamily[],
  },
  {
    id: 'ember-shrine',
    x: 31,
    y: 3,
    name: 'Rainbow shrine',
    pokemon: ['hooh', 'entei', 'moltres', 'zapdos', 'mewtwo'] as PokemonFamily[],
  },
] as const;
const DELTAS: Record<TrailDirection, readonly [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};
export function initialTrailWorld(seed = 731): TrailWorld {
  return {
    schema: 1,
    x: 4,
    y: 12,
    facing: 'down',
    steps: 0,
    seed,
    encounterStep: 0,
    discoveries: [],
  };
}
export function worldArea(x: number, y: number): TrailArea {
  return x < 18 ? (y < 10 ? 'grove' : 'meadow') : y < 10 ? 'ruins' : 'coast';
}
export function worldTile(x: number, y: number): TrailTile {
  if (x <= 0 || y <= 0 || x >= WORLD_WIDTH - 1 || y >= WORLD_HEIGHT - 1) return 'tree';
  if (x >= 2 && x <= 4 && y >= 9 && y <= 10) return 'tree';
  if (x === 17 || x === 18) return y === 11 || y === 12 || y === 6 ? 'bridge' : 'water';
  if (
    WORLD_DISCOVERIES.some((d) => d.x === x && d.y === y) ||
    WORLD_SHRINES.some((d) => d.x === x && d.y === y)
  )
    return 'stone';
  if (y === 11 || y === 12 || x === 8 || x === 27 || (y === 6 && x > 7 && x < 28)) return 'path';
  if (x < 7 && y > 9 && y < 15) return 'lawn';
  // Authored clearings remain connected; sparse trees break up the silhouette.
  if ((x * 7 + y * 11) % 29 === 0) return 'tree';
  const area = worldArea(x, y);
  if (area === 'coast') {
    if (x > 32 && y > 14) return 'water';
    return (x + y) % 4 === 0 || x < 24 ? 'grass' : 'sand';
  }
  if (area === 'ruins') return (x + y) % 3 === 0 ? 'stone' : 'grass';
  return 'grass';
}
export function walkable(tile: TrailTile): boolean {
  return tile !== 'tree' && tile !== 'water';
}
export function isTrailDirection(value: unknown): value is TrailDirection {
  return typeof value === 'string' && Object.hasOwn(DELTAS, value);
}
/** Both the client preview and server validation use the same collision/step rules. */
export function walkTrailWorld(start: TrailWorld, directions: readonly TrailDirection[]) {
  let world = { ...start };
  let trigger: WorldTrigger | undefined;
  for (const direction of directions) {
    const [dx, dy] = DELTAS[direction];
    const x = world.x + dx,
      y = world.y + dy;
    world = { ...world, facing: direction };
    if (!walkable(worldTile(x, y))) continue;
    world = { ...world, x, y, steps: world.steps + 1 };
    if (
      worldTile(x, y) === 'grass' &&
      world.steps - world.encounterStep >= 6 &&
      trailRoll(world.seed, world.steps, 20) < 0.16
    ) {
      world = { ...world, encounterStep: world.steps };
      trigger = { area: worldArea(x, y) };
      break;
    }
  }
  return { world, trigger };
}
export function nearbyWorldObject(world: TrailWorld) {
  const near = (point: { x: number; y: number }) =>
    Math.abs(point.x - world.x) + Math.abs(point.y - world.y) <= 1;
  const discovery = WORLD_DISCOVERIES.find((d) => near(d) && !world.discoveries.includes(d.id));
  if (discovery) return { kind: 'discovery' as const, object: discovery };
  const shrine = WORLD_SHRINES.find(near);
  return shrine ? { kind: 'shrine' as const, object: shrine } : null;
}
export function worldRelics(world: TrailWorld): number {
  return WORLD_DISCOVERIES.filter((d) => d.relic && world.discoveries.includes(d.id)).length;
}
export function inspectTrailWorld(world: TrailWorld, wins: number) {
  const nearby = nearbyWorldObject(world);
  if (!nearby)
    return {
      world,
      message: 'Nothing nearby yet. Look for a gold discovery marker or a stone shrine.',
    };
  if (nearby.kind === 'discovery') {
    return {
      world: { ...world, discoveries: [...world.discoveries, nearby.object.id] },
      message: `${nearby.object.name}: ${nearby.object.text}`,
    };
  }
  if (worldRelics(world) < 3 || wins < 5)
    return {
      world,
      message: `${nearby.object.name} is quiet. Find all three relics (${worldRelics(world)}/3) and win five encounters (${Math.min(5, wins)}/5).`,
    };
  return {
    world,
    message: `${nearby.object.name} awakens!`,
    trigger: { area: worldArea(world.x, world.y), shrine: nearby.object.id } as WorldTrigger,
  };
}
const habitatTypes: Record<TrailArea, string[]> = {
  meadow: ['Normal', 'Electric', 'Fairy', 'Fighting'],
  grove: ['Grass', 'Bug', 'Poison', 'Flying'],
  coast: ['Water', 'Ice', 'Dragon'],
  ruins: ['Rock', 'Ground', 'Fire', 'Psychic', 'Ghost', 'Dark', 'Steel'],
};
export function worldEncounterPool(area: TrailArea, badge: boolean): PokemonFamily[] {
  return encounterPool(7, badge).filter(
    (family) =>
      !LEGENDARIES.includes(family) && habitatTypes[area].includes(POKEMON_INFO[family].type),
  );
}
export function chooseWorldOpponent(
  world: TrailWorld,
  trigger: WorldTrigger,
  badge: boolean,
  caught: Partial<Record<PokemonFamily, number>>,
): PokemonFamily {
  const shrine = WORLD_SHRINES.find((s) => s.id === trigger.shrine);
  const rare = trailRoll(world.seed, world.steps, 21) < 0.005;
  let pool = shrine?.pokemon ?? (rare ? LEGENDARIES : worldEncounterPool(trigger.area, badge));
  if (shrine) {
    const missing = pool.filter((family) => caught[family] === undefined);
    if (missing.length) pool = missing;
  }
  return pool[Math.floor(trailRoll(world.seed, world.steps, 22) * pool.length)];
}
