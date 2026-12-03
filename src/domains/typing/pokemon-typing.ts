import { POKEMON_TYPES, TRAIL_MOVE_NAMES } from './pokemon-combat';
import { GAME_WORDS, pickGameWords } from './word-bank';

/**
 * Pokémon Trails battle prompts. White–Orange belts type several longer words per
 * attack; Green and above type sentences with capitals and punctuation, adding
 * numbers at Brown and symbols at Black. Prompts are printable ASCII only.
 */
export type TrailTypingPlan =
  | { mode: 'words'; perPrompt: number; min: number; max: number }
  | { mode: 'sentences'; tier: 0 | 1 | 2 | 3 | 4 };

export const TRAIL_TYPING_PLANS: readonly TrailTypingPlan[] = [
  { mode: 'words', perPrompt: 3, min: 4, max: 6 }, // White
  { mode: 'words', perPrompt: 3, min: 4, max: 7 }, // Yellow
  { mode: 'words', perPrompt: 4, min: 5, max: 8 }, // Orange
  { mode: 'sentences', tier: 0 }, // Green: capitals and periods
  { mode: 'sentences', tier: 1 }, // Blue: commas, ! and ?
  { mode: 'sentences', tier: 2 }, // Purple: apostrophes and quotes
  { mode: 'sentences', tier: 3 }, // Brown: numbers
  { mode: 'sentences', tier: 4 }, // Black: symbols
];

/** Classroom-safe adventure vocabulary that widens the shared game word bank. */
export const TRAIL_WORDS = [
  'berry',
  'river',
  'grass',
  'trail',
  'forest',
  'meadow',
  'potion',
  'badge',
  'ember',
  'bubble',
  'thunder',
  'flame',
  'stone',
  'cave',
  'ocean',
  'wing',
  'claw',
  'shell',
  'spark',
  'storm',
  'bloom',
  'petal',
  'acorn',
  'cliff',
  'valley',
  'canyon',
  'island',
  'harbor',
  'lantern',
  'compass',
  'journal',
  'explore',
  'travel',
  'camp',
  'tent',
  'rope',
  'ladder',
  'bridge',
  'tower',
  'shrine',
  'relic',
  'pearl',
  'amber',
  'crystal',
  'glacier',
  'desert',
  'jungle',
  'volcano',
  'thicket',
  'marsh',
  'pond',
  'waves',
  'breeze',
  'sunset',
  'sunrise',
  'moonlit',
  'starry',
  'quiet',
  'gentle',
  'nimble',
  'swift',
  'mighty',
  'clever',
  'curious',
  'patient',
  'friendly',
  'loyal',
  'sturdy',
  'bright',
  'shiny',
  'frosty',
  'misty',
  'sandy',
  'rocky',
  'grassy',
  'leafy',
  'trainer',
  'partner',
  'battle',
  'dodge',
  'tackle',
  'release',
  'evolve',
  'hatch',
  'nest',
  'feather',
  'scale',
  'fossil',
  'puzzle',
  'riddle',
  'treasure',
  'route',
  'village',
  'garden',
  'orchard',
  'harvest',
  'picnic',
  'apple',
  'melon',
  'cherry',
  'peach',
  'honey',
  'pepper',
  'mint',
  'ginger',
  'pebble',
  'boulder',
  'branch',
  'blossom',
  'whistle',
  'jacket',
  'boots',
  'backpack',
  'snack',
  'window',
  'puddle',
  'rainbow',
  'thistle',
  'clover',
  'maple',
  'willow',
  'cedar',
  'falcon',
  'beetle',
  'cricket',
  'turtle',
  'otter',
  'rabbit',
  'squirrel',
  'badger',
  'zigzag',
  'quest',
  'oxygen',
  'voyage',
  'kayak',
  'pyramid',
  'wizard',
  'quartz',
  'vivid',
] as const;

type Slots = { P: string; O: string; A: string };
const FINDS = [
  'berry',
  'pebble',
  'feather',
  'acorn',
  'potion',
  'shell',
  'pearl',
  'compass',
  'lantern',
  'map',
  'apple',
  'leaf',
  'fossil',
  'badge',
  'flower',
  'notebook',
  'clover',
  'crystal',
] as const;
const article = (word: string) => `${/^[aeiou]/i.test(word) ? 'an' : 'a'} ${word}`;
const PLACES = [
  'the bridge',
  'the river',
  'the old tree',
  'the pond',
  'the cliff',
  'the cave',
  'the tall grass',
  'the shrine',
  'the camp',
  'the stone path',
  'the garden',
  'the hill',
] as const;
type Template = (s: Slots, r: Rand) => string;
type Rand = {
  int: (min: number, max: number) => number;
  pick: <T>(items: readonly T[]) => T;
};

const TEMPLATES: readonly (readonly Template[])[] = [
  [
    (s) => `${s.P} is ready to battle.`,
    (s) => `A wild ${s.O} jumps out of the grass.`,
    (s, r) => `${s.P} used ${r.pick(TRAIL_MOVE_NAMES)} on ${s.O}.`,
    (s) => `We walk along the path to ${s.A}.`,
    (_, r) => `A shiny ${r.pick(FINDS)} sits near ${r.pick(PLACES)}.`,
    (_, r) => `My partner found ${article(r.pick(FINDS))} by ${r.pick(PLACES)}.`,
    () => `Keep calm and type each key.`,
    (s) => `${s.O} hides in the tall grass.`,
    () => `Rest at camp after a long day.`,
    (_, r) => `Pack ${article(r.pick(FINDS))} and a snack for the trip.`,
    (s) => `The sun is warm over ${s.A}.`,
    (s) => `${s.P} looks brave and strong today.`,
  ],
  [
    (s, r) => `${s.P}, use ${r.pick(TRAIL_MOVE_NAMES)} right now!`,
    (s) => `Look out, ${s.O} is very fast!`,
    (s) => `Is ${s.O} hiding somewhere in ${s.A}?`,
    (_, r) => `First ${r.pick(PLACES)}, then ${r.pick(PLACES)}, then back to camp.`,
    (_, r) => `Steady hands, clear mind, strong ${r.pick(TRAIL_MOVE_NAMES)}!`,
    (s) => `Wow, ${s.P} landed a clean hit!`,
    (s) => `Where did the wild ${s.O} go next?`,
    (s) => `Slow down, aim well, and ${s.P} will win.`,
    (_, r) => `Can you spot the ${r.pick(FINDS)} near ${r.pick(PLACES)}?`,
    (s) => `Well done, ${s.P}! Keep going.`,
  ],
  [
    (s, r) => `${s.P}'s ${r.pick(TRAIL_MOVE_NAMES)} wasn't enough, so try again.`,
    (s) => `"Don't give up," the trainer said to ${s.P}.`,
    (s, r) => `It's ${article(r.pick(POKEMON_TYPES))}-type move, and ${s.O} can't dodge it!`,
    (s) => `We'll explore ${s.A} when it's quiet tonight.`,
    () => `Your partner's focus is sharp; don't rush the next word.`,
    (s) => `"Nice work!" you shout as ${s.O} steps back.`,
    (_, r) => `The ranger's ${r.pick(FINDS)} isn't where we left it.`,
    (s) => `"Ready?" ${s.P} asks. "Let's finish this!"`,
  ],
  [
    (s, r) => `${s.P} has ${r.int(12, 98)} HP left after ${r.int(2, 9)} turns.`,
    (s, r) => `Route ${r.int(101, 134)} is ${r.int(120, 950)} steps from ${s.A}.`,
    (_, r) => `You have ${r.int(10, 60)} wins and ${r.int(2, 8)} badges so far.`,
    (s, r) => `Level ${r.int(5, 60)}: ${s.P} learned ${r.pick(TRAIL_MOVE_NAMES)}!`,
    (_, r) =>
      `Collect ${r.int(2, 9)} berries, ${r.int(3, 12)} stones, and ${r.int(10, 40)} leaves.`,
    (s, r) => `${s.O} was spotted ${r.int(2, 9)} times near ${s.A} in ${r.int(2018, 2026)}.`,
    (_, r) => `Meet at camp at ${r.int(1, 12)}:${r.int(10, 59)} with ${r.int(3, 9)} friends.`,
  ],
  [
    (_, r) => {
      const a = r.int(12, 48);
      const b = r.int(5, 25);
      return `Damage: ${a} + ${b} = ${a + b} HP!`;
    },
    (_, r) => {
      const q = r.int(80, 100);
      return `Hit chance = ${Math.round((q * q) / 100)}% (accuracy ${q}%, squared).`;
    },
    (s, r) => `${s.P} [Lv. ${r.int(10, 60)}] vs. ${s.O} [Lv. ${r.int(10, 60)}]`,
    (_, r) => `Score: ${r.int(100, 499)}/${r.int(500, 999)} points (#${r.int(1, 9)} on the team).`,
    (_, r) => `Saved @ camp: ${r.int(1, 3)} relics & ${r.int(5, 40)} wins.`,
    (_, r) => {
      const hit = r.int(12, 30);
      const times = r.int(2, 4);
      return `${r.pick(TRAIL_MOVE_NAMES)} x${times} => ${hit * times} total damage!`;
    },
    (s, r) => `${s.P}'s HP: ${r.int(40, 99)}/100 * guard = safe; ${s.O}'s HP: ${r.int(1, 39)}/100.`,
  ],
];

const PRINTABLE = /^[!-~](?:[ -~]*[!-~])?$/;
export function isTrailPrompt(prompt: unknown): prompt is string {
  return (
    typeof prompt === 'string' &&
    prompt.length >= 3 &&
    prompt.length <= 100 &&
    PRINTABLE.test(prompt) &&
    !prompt.includes('  ')
  );
}

function asciiName(name: string, fallback: string) {
  const clean = name
    .replace(/[\u2019]/g, "'")
    .replace(/[^A-Za-z0-9 .'-]/g, '')
    .trim();
  return clean.length >= 2 ? clean : fallback;
}

export function trailTypingPlan(belt: number): TrailTypingPlan {
  return TRAIL_TYPING_PLANS[Math.max(0, Math.min(TRAIL_TYPING_PLANS.length - 1, Math.floor(belt)))];
}

export function trailWordPool(min: number, max: number): string[] {
  return [...new Set<string>([...GAME_WORDS, ...TRAIL_WORDS])].filter(
    (word) => word.length >= min && word.length <= max,
  );
}

/**
 * Words (for guards and validation) plus ready-made attack prompts for one encounter.
 * Weak keys weight the word choice; enough prompts are made that a battle rarely repeats.
 */
export function createTrailTyping(
  belt: number,
  weakKeys: Record<string, number>,
  context: { partner: string; opponent: string; area: string },
  rand: () => number = Math.random,
): { words: string[]; prompts: string[] } {
  const plan = trailTypingPlan(belt);
  if (plan.mode === 'words') {
    const words = pickGameWords(weakKeys, plan.perPrompt * 16, {
      pool: trailWordPool(plan.min, plan.max),
      rand,
    });
    const prompts: string[] = [];
    for (let i = 0; i + plan.perPrompt <= words.length; i += plan.perPrompt)
      prompts.push(words.slice(i, i + plan.perPrompt).join(' '));
    return { words, prompts };
  }
  // Guards in sentence belts still practice weak keys with single words.
  const words = pickGameWords(weakKeys, 24, { pool: trailWordPool(5, 9), rand });
  const r: Rand = {
    int: (min, max) => min + Math.floor(rand() * (max - min + 1)),
    pick: (items) => items[Math.floor(rand() * items.length)],
  };
  const slots: Slots = {
    P: asciiName(context.partner, 'Partner'),
    O: asciiName(context.opponent, 'Rival'),
    A: asciiName(context.area, 'the meadow'),
  };
  const prompts: string[] = [];
  const seen = new Set<string>();
  for (let attempt = 0; prompts.length < 24 && attempt < 200; attempt++) {
    // Mostly this belt's skills, with some review from the belts below.
    const tier = plan.tier === 0 || rand() < 0.8 ? plan.tier : Math.floor(rand() * plan.tier);
    const prompt = r.pick(TEMPLATES[tier])(slots, r);
    if (isTrailPrompt(prompt) && !seen.has(prompt)) {
      seen.add(prompt);
      prompts.push(prompt);
    }
  }
  return { words, prompts };
}
