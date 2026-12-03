export const POKEMON_TYPES = [
  'Normal',
  'Fire',
  'Water',
  'Electric',
  'Grass',
  'Ice',
  'Fighting',
  'Poison',
  'Ground',
  'Flying',
  'Psychic',
  'Bug',
  'Rock',
  'Ghost',
  'Dragon',
  'Dark',
  'Steel',
  'Fairy',
] as const;
export type PokemonType = (typeof POKEMON_TYPES)[number];
export interface TrailMove {
  name: string;
  type: PokemonType | 'Neutral';
  power: number;
}
export interface TrailAttack {
  move: TrailMove;
  hit: boolean;
  accuracy: number;
  effectiveness: number;
  critical: boolean;
  damage: number;
}

// Modern type chart. Unlisted pairs deal neutral damage; dual types multiply.
const chart: Record<PokemonType, { strong?: string; weak?: string; immune?: string }> = {
  Normal: { weak: 'Rock Steel', immune: 'Ghost' },
  Fire: { strong: 'Grass Ice Bug Steel', weak: 'Fire Water Rock Dragon' },
  Water: { strong: 'Fire Ground Rock', weak: 'Water Grass Dragon' },
  Electric: { strong: 'Water Flying', weak: 'Electric Grass Dragon', immune: 'Ground' },
  Grass: { strong: 'Water Ground Rock', weak: 'Fire Grass Poison Flying Bug Dragon Steel' },
  Ice: { strong: 'Grass Ground Flying Dragon', weak: 'Fire Water Ice Steel' },
  Fighting: {
    strong: 'Normal Ice Rock Dark Steel',
    weak: 'Poison Flying Psychic Bug Fairy',
    immune: 'Ghost',
  },
  Poison: { strong: 'Grass Fairy', weak: 'Poison Ground Rock Ghost', immune: 'Steel' },
  Ground: { strong: 'Fire Electric Poison Rock Steel', weak: 'Grass Bug', immune: 'Flying' },
  Flying: { strong: 'Grass Fighting Bug', weak: 'Electric Rock Steel' },
  Psychic: { strong: 'Fighting Poison', weak: 'Psychic Steel', immune: 'Dark' },
  Bug: { strong: 'Grass Psychic Dark', weak: 'Fire Fighting Poison Flying Ghost Steel Fairy' },
  Rock: { strong: 'Fire Ice Flying Bug', weak: 'Fighting Ground Steel' },
  Ghost: { strong: 'Psychic Ghost', weak: 'Dark', immune: 'Normal' },
  Dragon: { strong: 'Dragon', weak: 'Steel', immune: 'Fairy' },
  Dark: { strong: 'Psychic Ghost', weak: 'Fighting Dark Fairy' },
  Steel: { strong: 'Ice Rock Fairy', weak: 'Fire Water Electric Steel' },
  Fairy: { strong: 'Fighting Dragon Dark', weak: 'Fire Poison Steel' },
};
export function typeEffectiveness(
  attack: TrailMove['type'],
  defenders: readonly PokemonType[],
): number {
  if (attack === 'Neutral') return 1;
  const row = chart[attack];
  return defenders.reduce(
    (value, type) =>
      value *
      (row.immune?.split(' ').includes(type)
        ? 0
        : row.strong?.split(' ').includes(type)
          ? 2
          : row.weak?.split(' ').includes(type)
            ? 0.5
            : 1),
    1,
  );
}

const moves: Record<PokemonType, readonly [string, string]> = {
  Normal: ['Quick Attack', 'Body Slam'],
  Fire: ['Ember', 'Flamethrower'],
  Water: ['Water Gun', 'Water Pulse'],
  Electric: ['Thunder Shock', 'Thunderbolt'],
  Grass: ['Razor Leaf', 'Energy Ball'],
  Ice: ['Ice Shard', 'Ice Beam'],
  Fighting: ['Mach Punch', 'Brick Break'],
  Poison: ['Poison Sting', 'Sludge Bomb'],
  Ground: ['Mud Shot', 'Earth Power'],
  Flying: ['Gust', 'Air Slash'],
  Psychic: ['Confusion', 'Psybeam'],
  Bug: ['Bug Bite', 'Signal Beam'],
  Rock: ['Rock Throw', 'Rock Slide'],
  Ghost: ['Lick', 'Shadow Ball'],
  Dragon: ['Dragon Breath', 'Dragon Pulse'],
  Dark: ['Bite', 'Dark Pulse'],
  Steel: ['Metal Claw', 'Flash Cannon'],
  Fairy: ['Fairy Wind', 'Dazzling Gleam'],
};
export const TRAIL_MOVE_NAMES: readonly string[] = Object.values(moves).flat();
/** Stable server-seeded rolls. Never depend on timestamps or the number of typos. */
export function trailRoll(seed: number, turn: number, channel = 0): number {
  let value = (seed ^ Math.imul(turn + 1, 0x9e3779b1) ^ Math.imul(channel + 1, 0x85ebca6b)) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x21f0aaad);
  value = Math.imul(value ^ (value >>> 15), 0x735a2d97);
  return ((value ^ (value >>> 15)) >>> 0) / 4294967296;
}
export function trailMove(types: readonly PokemonType[], seed: number, turn: number): TrailMove {
  // Cycle through shuffled typed, secondary/coverage, and neutral moves. The neutral
  // training move prevents an immunity matchup from making a battle unwinnable.
  const slot = (turn + Math.floor(trailRoll(seed, 0, 10) * 3)) % 3;
  if (slot === 2) return { name: 'Struggle', type: 'Neutral', power: 22 };
  const type = slot === 1 ? (types[1] ?? types[0]) : types[0];
  return { name: moves[type][slot], type, power: slot === 0 ? 24 : 30 };
}
export function attackHitChance(accuracy: number): number {
  return Math.max(0, Math.min(1, accuracy)) ** 2;
}
export function resolveTrailAttack(
  attackers: readonly PokemonType[],
  defenders: readonly PokemonType[],
  seed: number,
  turn: number,
  accuracy: number,
  combo: number,
): TrailAttack {
  const move = trailMove(attackers, seed, turn);
  const hit = trailRoll(seed, turn, 1) < attackHitChance(accuracy);
  const effectiveness = typeEffectiveness(move.type, defenders);
  const critical = hit && trailRoll(seed, turn, 2) < 1 / 16;
  const stab = attackers.includes(move.type as PokemonType) ? 1.2 : 1;
  const variance = 0.85 + trailRoll(seed, turn, 3) * 0.15;
  const focus = combo > 0 && combo % 3 === 0 ? 8 : 0;
  const damage =
    !hit || effectiveness === 0
      ? 0
      : Math.max(
          1,
          Math.round((move.power + focus) * stab * effectiveness * variance * (critical ? 1.5 : 1)),
        );
  return { move, hit, accuracy, effectiveness, critical, damage };
}

// Overrides include dual types and evolved forms whose types differ from their family.
// All other forms inherit their family's primary type.
export const SPECIES_TYPE_OVERRIDES: Record<string, readonly PokemonType[]> = {};
const dualTypes: [string, readonly PokemonType[]][] = [
  [
    'bulbasaur ivysaur venusaur oddish gloom vileplume bellsprout weepinbell victreebel',
    ['Grass', 'Poison'],
  ],
  ['charizard moltres hooh', ['Fire', 'Flying']],
  ['butterfree ledyba ledian yanma', ['Bug', 'Flying']],
  ['weedle kakuna beedrill venonat venomoth spinarak ariados', ['Bug', 'Poison']],
  [
    'pidgey pidgeotto pidgeot spearow fearow farfetchd doduo dodrio hoothoot noctowl',
    ['Normal', 'Flying'],
  ],
  ['nidoqueen nidoking', ['Poison', 'Ground']],
  ['jigglypuff wigglytuff igglybuff', ['Normal', 'Fairy']],
  ['zubat golbat crobat', ['Poison', 'Flying']],
  ['paras parasect', ['Bug', 'Grass']],
  ['poliwrath', ['Water', 'Fighting']],
  ['tentacool tentacruel qwilfish', ['Water', 'Poison']],
  ['geodude graveler golem onix larvitar pupitar', ['Rock', 'Ground']],
  ['slowpoke slowbro slowking starmie', ['Water', 'Psychic']],
  ['magnemite magneton', ['Electric', 'Steel']],
  ['dewgong cloyster lapras', ['Water', 'Ice']],
  ['gastly haunter gengar', ['Ghost', 'Poison']],
  ['exeggcute exeggutor celebi', ['Grass', 'Psychic']],
  ['rhyhorn rhydon', ['Ground', 'Rock']],
  ['mrmime', ['Psychic', 'Fairy']],
  ['scyther', ['Bug', 'Flying']],
  ['jynx smoochum', ['Ice', 'Psychic']],
  ['gyarados mantine', ['Water', 'Flying']],
  ['omanyte omastar kabuto kabutops', ['Rock', 'Water']],
  ['aerodactyl', ['Rock', 'Flying']],
  ['articuno delibird', ['Ice', 'Flying']],
  ['zapdos', ['Electric', 'Flying']],
  ['dragonite', ['Dragon', 'Flying']],
  ['chinchou lanturn', ['Water', 'Electric']],
  ['togetic', ['Fairy', 'Flying']],
  ['natu xatu lugia', ['Psychic', 'Flying']],
  ['marill azumarill', ['Water', 'Fairy']],
  ['hoppip skiploom jumpluff', ['Grass', 'Flying']],
  ['wooper quagsire', ['Water', 'Ground']],
  ['murkrow', ['Dark', 'Flying']],
  ['girafarig', ['Normal', 'Psychic']],
  ['forretress scizor', ['Bug', 'Steel']],
  ['gligar', ['Ground', 'Flying']],
  ['steelix', ['Steel', 'Ground']],
  ['shuckle', ['Bug', 'Rock']],
  ['heracross', ['Bug', 'Fighting']],
  ['sneasel', ['Dark', 'Ice']],
  ['magcargo', ['Fire', 'Rock']],
  ['swinub piloswine', ['Ice', 'Ground']],
  ['corsola', ['Water', 'Rock']],
  ['skarmory', ['Steel', 'Flying']],
  ['houndour houndoom', ['Dark', 'Fire']],
  ['kingdra', ['Water', 'Dragon']],
  ['tyranitar', ['Rock', 'Dark']],
];
for (const [species, types] of dualTypes)
  for (const id of species.split(' ')) SPECIES_TYPE_OVERRIDES[id] = types;
