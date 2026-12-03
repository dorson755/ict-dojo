import { createTrailBattle } from '../pokemon';
import type { PokemonEncounter } from '../pokemon';
import {
  createTrailTyping,
  isTrailPrompt,
  trailTypingPlan,
  trailWordPool,
  TRAIL_WORDS,
} from '../pokemon-typing';
import { GAME_WORDS } from '../word-bank';

function seeded(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const plain = { partner: 'Nidoran♀', opponent: 'Pikachu', area: 'Sunlit Meadow' };
const context = { partner: 'Nidoran♀', opponent: 'Farfetch’d', area: 'Sunlit Meadow' };

it('keeps the adventure vocabulary lowercase, unique, and new to the game word bank', () => {
  expect(new Set(TRAIL_WORDS).size).toBe(TRAIL_WORDS.length);
  for (const word of TRAIL_WORDS) expect(word).toMatch(/^[a-z]{4,9}$/);
  expect(
    TRAIL_WORDS.filter((w) => !(GAME_WORDS as readonly string[]).includes(w)).length,
  ).toBeGreaterThan(120);
});
it.each([
  [0, 3, 4, 6],
  [1, 3, 4, 7],
  [2, 4, 5, 8],
])('belt %i types %i words of %i-%i letters per attack, without repeats', (belt, per, min, max) => {
  for (let seed = 1; seed <= 20; seed++) {
    const { words, prompts } = createTrailTyping(belt, {}, context, seeded(seed));
    expect(new Set(words).size).toBe(words.length);
    expect(prompts).toHaveLength(16);
    for (const prompt of prompts) {
      const parts = prompt.split(' ');
      expect(parts).toHaveLength(per);
      for (const word of parts) {
        expect(word.length).toBeGreaterThanOrEqual(min);
        expect(word.length).toBeLessThanOrEqual(max);
      }
    }
  }
});
it('weights word belts toward the learner’s weak keys', () => {
  const { words } = createTrailTyping(0, { q: 9, z: 9 }, context, seeded(3));
  const available = trailWordPool(4, 6).filter((w) => /[qz]/.test(w)).length;
  const weak = words.filter((w) => /[qz]/.test(w)).length;
  expect(weak).toBe(Math.min(available, Math.ceil(words.length * 0.6)));
  expect(weak).toBeGreaterThan(words.length * 0.2);
});
it('adds capitals, punctuation, numbers, and symbols as belts rise', () => {
  const sample = (belt: number) =>
    Array.from(
      { length: 10 },
      (_, seed) => createTrailTyping(belt, {}, plain, seeded(seed + 1)).prompts,
    ).flat();
  for (let belt = 3; belt <= 7; belt++) {
    const prompts = sample(belt);
    expect(trailTypingPlan(belt).mode).toBe('sentences');
    for (const prompt of prompts) {
      expect(isTrailPrompt(prompt)).toBe(true);
      expect(prompt).toMatch(/^[A-Z"]/);
      expect(prompt).not.toMatch(/[♀’]/);
    }
    const share = (re: RegExp) => prompts.filter((p) => re.test(p)).length / prompts.length;
    if (belt === 3) expect(share(/[0-9,!?'"]/)).toBeLessThan(0.05);
    if (belt === 4) expect(share(/[,!?]/)).toBeGreaterThan(0.6);
    if (belt === 5) expect(share(/['"]/)).toBeGreaterThan(0.6);
    if (belt === 6) expect(share(/[0-9]/)).toBeGreaterThan(0.6);
    if (belt === 7) expect(share(/[+=%@&#/[\]*>]/)).toBeGreaterThan(0.6);
    expect(prompts.some((p) => p.includes('Nidoran'))).toBe(true);
  }
});
it('produces enough distinct sentences that a battle does not repeat', () => {
  for (let belt = 3; belt <= 7; belt++)
    for (let seed = 1; seed <= 10; seed++) {
      const { prompts } = createTrailTyping(belt, {}, context, seeded(seed));
      expect(prompts.length).toBeGreaterThanOrEqual(16);
      expect(new Set(prompts).size).toBe(prompts.length);
    }
});
it('rejects unprintable or malformed stored prompts', () => {
  for (const bad of [
    '',
    'ab',
    ' leading',
    'trailing ',
    'two  spaces',
    'tab\there',
    'é accent',
    'x'.repeat(101),
  ])
    expect(isTrailPrompt(bad)).toBe(false);
  const encounter = {
    id: 'e',
    opponent: 'pidgey',
    guardian: false,
    tutorial: false,
    createdAt: new Date().toISOString(),
    belt: 3,
    rulesVersion: 3,
    ...createTrailTyping(3, {}, context, seeded(1)),
  } as PokemonEncounter;
  expect(createTrailBattle(encounter).prompt).toBe(encounter.prompts![0]);
  const names = encounter.prompts!.join(' ');
  expect(names).toMatch(/Nidoran|Farfetch'd/);
  expect(names).not.toMatch(/[^\x20-\x7e]/);
  expect(() => createTrailBattle({ ...encounter, prompts: ['short', 'two  spaces'] })).toThrow(
    'prompts',
  );
});
