import {
  attackHitChance,
  POKEMON_TYPES,
  resolveTrailAttack,
  trailMove,
  typeEffectiveness,
} from '../pokemon-combat';
import {
  applyTrailInput,
  createTrailBattle,
  POKEMON_DEX,
  pokemonForm,
  pokemonTypes,
  replayTrail,
  trailCounterDamage,
  trailFinished,
} from '../pokemon';
import type { PokemonEncounter, TrailBattle, TrailInput } from '../pokemon';
import { fallbackQuestContent, QUEST_STAGES } from '../quest';

const encounter: PokemonEncounter = {
  id: 'combat',
  opponent: 'chikorita',
  partner: 'cyndaquil',
  guardian: false,
  tutorial: false,
  words: fallbackQuestContent(QUEST_STAGES[0], {}).words,
  belt: 0,
  createdAt: '2026-12-02T00:00:00.000Z',
  rulesVersion: 3,
  seed: 345,
};
function turn(state: TrailBattle, config = encounter, mistakes = 0) {
  for (const key of '!'.repeat(mistakes) + state.prompt.slice(state.cursor))
    state = applyTrailInput(state, config, { kind: 'key', key, at: 1000 });
  return state;
}
it.each([
  ['Fire', ['Grass'], 2],
  ['Water', ['Rock', 'Ground'], 4],
  ['Grass', ['Fire', 'Flying'], 0.25],
  ['Electric', ['Ground'], 0],
  ['Normal', ['Ghost'], 0],
  ['Ghost', ['Normal'], 0],
  ['Dragon', ['Fairy'], 0],
  ['Poison', ['Steel'], 0],
  ['Ground', ['Flying'], 0],
  ['Psychic', ['Dark'], 0],
  ['Ice', ['Dragon', 'Flying'], 4],
  ['Neutral', ['Ghost', 'Rock'], 1],
] as const)('uses the type chart for %s against %j', (attack, defenders, expected) => {
  expect(typeEffectiveness(attack, defenders)).toBe(expected);
});
it('provides valid single and dual typings and preserves Kanto evolution milestones', () => {
  for (const species of POKEMON_DEX) {
    const types = pokemonTypes(species);
    expect(types.length).toBeGreaterThanOrEqual(1);
    expect(types.length).toBeLessThanOrEqual(2);
    for (const type of types) expect(POKEMON_TYPES).toContain(type);
  }
  expect(pokemonTypes('tyranitar')).toEqual(['Rock', 'Dark']);
  expect(pokemonTypes('steelix')).toEqual(['Steel', 'Ground']);
  expect(pokemonTypes('togetic')).toEqual(['Fairy', 'Flying']);
  expect(pokemonTypes('charizard')).toEqual(['Fire', 'Flying']);
  expect(pokemonForm('zubat', 5)).toBe('zubat');
  expect(pokemonForm('zubat', 6)).toBe('golbat');
});
it('guarantees clean hits, makes accuracy affect hit chance, and varies power and criticals', () => {
  expect(attackHitChance(1)).toBe(1);
  expect(attackHitChance(0.9)).toBeCloseTo(0.81);
  expect(attackHitChance(0.5)).toBe(0.25);
  const damages = new Set<number>(),
    hits = new Set<boolean>(),
    criticals = new Set<boolean>();
  for (let seed = 0; seed < 100; seed++) {
    expect(resolveTrailAttack(['Fire'], ['Grass'], seed, 0, 1, 1).hit).toBe(true);
    const attack = resolveTrailAttack(['Fire'], ['Grass'], seed, 0, 0.5, 0);
    hits.add(attack.hit);
    damages.add(attack.damage);
    criticals.add(attack.critical);
  }
  expect(hits).toEqual(new Set([false, true]));
  expect(damages.size).toBeGreaterThan(4);
  expect(criticals).toEqual(new Set([false, true]));
});
it('cycles varied typed moves with neutral coverage for otherwise immune opponents', () => {
  for (const type of POKEMON_TYPES) {
    const moves = Array.from({ length: 3 }, (_, i) => trailMove([type], 41, i));
    expect(new Set(moves.map((move) => move.name)).size).toBe(3);
    expect(moves.some((move) => move.type === 'Neutral')).toBe(true);
  }
  const ghost = { ...encounter, opponent: 'gastly' as const, partner: 'sentret' as const };
  let state = createTrailBattle(ghost);
  for (let i = 0; i < 30 && !trailFinished(state); i++) state = turn(state, ghost);
  expect(state.phase).toBe('caught');
});
it('uses the resolved move for UI feedback, applies matchup-based counters, and retains no mid-word damage', () => {
  const config = { ...encounter, opponent: 'totodile' as const };
  let checkedTypedCounter = false;
  for (let seed = 0; seed < 10; seed++) {
    const battle = createTrailBattle({ ...config, seed });
    const result = turn(battle, { ...config, seed }, 1);
    expect(result.lastAttack?.accuracy).toBeCloseTo(
      battle.prompt.length / (battle.prompt.length + 1),
    );
    expect(result.lastCounter?.damage).toBe(100 - result.playerHp);
    if (result.lastCounter?.type === 'Water') {
      expect(result.lastCounter.damage).toBe(12); // 6 base × Water against Fire.
      expect(trailCounterDamage({ ...config, seed }, 1, true, 0)).toBe(3);
      checkedTypedCounter = true;
    }
    const typo = applyTrailInput(battle, config, { kind: 'key', key: '!', at: 0 });
    expect(typo.playerHp).toBe(100);
  }
  expect(checkedTypedCounter).toBe(true);
});
it('replays complete seeded wild, legendary, tutorial, and guardian battles identically', () => {
  for (const config of [
    encounter,
    { ...encounter, legendary: true, opponent: 'lugia' as const },
    { ...encounter, tutorial: true },
    { ...encounter, guardian: true },
  ]) {
    let state = createTrailBattle(config),
      at = 0;
    const inputs: TrailInput[] = [];
    for (let i = 0; i < 80 && !trailFinished(state); i++) {
      for (const key of state.prompt) {
        const input: TrailInput = { kind: 'key', key, at: (at += 150) };
        inputs.push(input);
        state = applyTrailInput(state, config, input);
      }
    }
    expect(trailFinished(state)).toBe(true);
    expect(state.playerHp).toBe(100);
    expect(
      replayTrail(
        config,
        inputs.map((input) => ({
          ...input,
          damage: 99999,
          seed: 0,
          hit: true,
          rulesVersion: 1,
        })),
        at,
      ),
    ).toEqual(state);
    expect(state.phase).toBe(config.guardian ? 'escaped' : 'caught');
  }
});
