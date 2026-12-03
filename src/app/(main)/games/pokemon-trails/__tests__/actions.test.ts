jest.mock('@/lib/aws/auth-utils', () => ({ getUserSession: jest.fn() }));
jest.mock('@/lib/quest-access', () => ({ getQuestAccess: jest.fn() }));
jest.mock('@/lib/aws/repositories/pokemon.repository', () => ({
  PokemonRepository: {
    get: jest.fn(),
    chooseStarter: jest.fn(),
    replace: jest.fn(),
    receipt: jest.fn(),
    finish: jest.fn(),
  },
}));
jest.mock('@/lib/aws/repositories/user.repository', () => ({
  UserRepository: { getTypingDNA: jest.fn() },
}));
jest.mock('node:crypto', () => ({
  ...jest.requireActual('node:crypto'),
  randomInt: jest.fn(),
}));

import { randomInt } from 'node:crypto';
import { getUserSession } from '@/lib/aws/auth-utils';
import { getQuestAccess } from '@/lib/quest-access';
import { PokemonRepository } from '@/lib/aws/repositories/pokemon.repository';
import { UserRepository } from '@/lib/aws/repositories/user.repository';
import {
  applyTrailInput,
  createTrailBattle,
  encounterPool,
  trailFinished,
} from '@/domains/typing/pokemon';
import type { PokemonCollection, PokemonEncounter, TrailInput } from '@/domains/typing/pokemon';
import {
  changeTrailPartner,
  chooseTrailTrainer,
  chooseTrailStarter,
  finishTrailEncounter,
  leaveTrailEncounter,
  prepareTrailEncounter,
  travelTrailWorld,
} from '../actions';
import { initialTrailWorld } from '@/domains/typing/pokemon-world';
import { createTrailTyping } from '@/domains/typing/pokemon-typing';

function seeded(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
const repo = PokemonRepository as jest.Mocked<typeof PokemonRepository>;
const collection: PokemonCollection = {
  version: 1,
  partner: 'bulbasaur',
  caught: { bulbasaur: 0 },
  wins: 0,
  guardian: false,
  rewardDay: '',
  rewardsToday: 0,
  trainer: 'brendan',
};
beforeEach(() => {
  jest.resetAllMocks();
  (randomInt as jest.Mock).mockImplementation((max: number) => max - 1);
  (getUserSession as jest.Mock).mockResolvedValue({ id: 'student', role: 'student' });
  (getQuestAccess as jest.Mock).mockResolvedValue({ profile: { grade_level: 5 }, belt: 0 });
  (UserRepository.getTypingDNA as jest.Mock).mockResolvedValue({ weak_keys: { i: 3 } });
  repo.get.mockResolvedValue(collection);
  repo.replace.mockImplementation(async (_id, _previous, next) => next);
});
it.each([null, { id: 'teacher', role: 'teacher' }, { id: 'parent', role: 'parent' }])(
  'blocks non-students from all mutations %#',
  async (user) => {
    (getUserSession as jest.Mock).mockResolvedValue(user);
    await expect(chooseTrailStarter('bulbasaur')).rejects.toThrow();
    await expect(chooseTrailTrainer('lyra')).rejects.toThrow();
    await expect(prepareTrailEncounter()).rejects.toThrow();
    await expect(changeTrailPartner('bulbasaur')).rejects.toThrow();
    await expect(leaveTrailEncounter('id')).rejects.toThrow();
    await expect(finishTrailEncounter('id', [])).rejects.toThrow();
    await expect(travelTrailWorld([], 0, true)).rejects.toThrow();
    expect(repo.replace).not.toHaveBeenCalled();
  },
);
it('requires onboarding and only accepts the six starter families', async () => {
  await expect(chooseTrailStarter('__proto__')).rejects.toThrow();
  await expect(chooseTrailStarter('pidgey')).rejects.toThrow();
  (getQuestAccess as jest.Mock).mockResolvedValue({ profile: {}, belt: 0 });
  await expect(chooseTrailStarter('bulbasaur')).rejects.toThrow();
});
it('chooses a starter using the authenticated user, not a supplied student ID', async () => {
  await chooseTrailStarter('charmander');
  expect(repo.chooseStarter).toHaveBeenCalledWith('student', 'charmander');
});
it('saves a trainer choice without resetting collection, world, or active encounter progress', async () => {
  const original: PokemonCollection = {
    ...collection,
    caught: { bulbasaur: 8, hooh: 1 },
    wins: 12,
    world: { ...initialTrailWorld(), x: 19, y: 7, steps: 42, discoveries: ['grove-relic'] },
    active: { id: 'existing', createdAt: new Date().toISOString() } as PokemonEncounter,
  };
  repo.get.mockResolvedValue(original);
  await chooseTrailTrainer('lyra');
  expect(repo.replace).toHaveBeenCalledWith('student', original, {
    ...original,
    trainer: 'lyra',
  });
  await expect(chooseTrailTrainer('__proto__')).rejects.toThrow('available trainers');
  expect(repo.replace).toHaveBeenCalledTimes(1);
});
it('requires a saved trainer before accepting overworld movement', async () => {
  repo.get.mockResolvedValue({ ...collection, trainer: undefined });
  await expect(travelTrailWorld(['right'], 0)).rejects.toThrow('Choose your trainer');
  expect(repo.replace).not.toHaveBeenCalled();
});
it('creates a server-owned encounter with belt-matched words and attack prompts', async () => {
  const result = await prepareTrailEncounter();
  const active = result.active!;
  expect(UserRepository.getTypingDNA).toHaveBeenCalledWith('student');
  expect(active.words.every((word) => /^[a-z]{4,6}$/.test(word))).toBe(true);
  expect(active.prompts!.length).toBeGreaterThanOrEqual(12);
  expect(active.prompts!.every((prompt) => prompt.split(' ').length === 3)).toBe(true);
  expect(createTrailBattle(active).prompt).toBe(active.prompts![0]);
  expect(result.active).toMatchObject({
    tutorial: true,
    guardian: false,
    belt: 0,
    rulesVersion: 3,
    partner: 'bulbasaur',
    seed: expect.any(Number),
  });
  expect(encounterPool(0)).toContain(result.active?.opponent);
});
it('uses the expanded belt pool and preserves the existing guardian encounter', async () => {
  (getQuestAccess as jest.Mock).mockResolvedValue({ profile: { grade_level: 5 }, belt: 7 });
  repo.get.mockResolvedValue({ ...collection, guardian: true, wins: 5 });
  const result = await prepareTrailEncounter();
  expect(encounterPool(7, true)).toContain(result.active?.opponent);
  expect(result.active?.opponent).toBe('totodile');
  expect(result.active?.belt).toBe(7);
  expect((await prepareTrailEncounter(true)).active).toMatchObject({
    opponent: 'pidgey',
    guardian: true,
  });
});
it('selects newly unlocked families from the authenticated learner’s belt', async () => {
  (getQuestAccess as jest.Mock).mockResolvedValue({ profile: { grade_level: 5 }, belt: 7 });
  expect((await prepareTrailEncounter()).active?.opponent).toBe('celebi');
  (getQuestAccess as jest.Mock).mockResolvedValue({ profile: { grade_level: 5 }, belt: 6 });
  expect((await prepareTrailEncounter()).active?.opponent).toBe('larvitar');
});
it('resumes an active encounter without burning more model tokens', async () => {
  const active = { id: 'existing', createdAt: new Date().toISOString() } as PokemonEncounter;
  repo.get.mockResolvedValue({ ...collection, active });
  const result = await prepareTrailEncounter();
  expect(result.active?.id).toBe('existing');
  expect(result.active?.rulesVersion).toBeUndefined();
  expect(UserRepository.getTypingDNA).not.toHaveBeenCalled();
});
it('blocks premature guardians and expired encounters', async () => {
  await expect(prepareTrailEncounter(true)).rejects.toThrow('three');
  repo.get.mockResolvedValue({
    ...collection,
    active: { createdAt: new Date(Date.now() - 1900_000).toISOString() } as PokemonEncounter,
  });
  await expect(prepareTrailEncounter()).rejects.toThrow('expired');
});
it('only permits owned partners and does not change a partner during an encounter', async () => {
  await expect(changeTrailPartner('pidgey')).rejects.toThrow();
  await changeTrailPartner('bulbasaur');
  expect(repo.replace).toHaveBeenCalled();
  repo.get.mockResolvedValue({ ...collection, active: {} as PokemonEncounter });
  await expect(changeTrailPartner('bulbasaur')).rejects.toThrow();
});
it('only leaves the specified active encounter', async () => {
  repo.get.mockResolvedValue({ ...collection, active: { id: 'current' } as PokemonEncounter });
  await expect(leaveTrailEncounter('old')).rejects.toThrow();
  await leaveTrailEncounter('current');
  expect(repo.replace).toHaveBeenCalledWith(
    'student',
    expect.anything(),
    expect.objectContaining({ active: undefined }),
  );
});
it.each([null, ['teleport'], Array(25).fill('right'), [{ x: 31, y: 3 }]])(
  'rejects malformed or oversized world movement %#',
  async (directions) => {
    await expect(travelTrailWorld(directions, 0, true)).rejects.toThrow();
    expect(repo.replace).not.toHaveBeenCalled();
  },
);
it('saves validated positions and discovers nearby items without awarding XP or model calls', async () => {
  const result = await travelTrailWorld(['right'], 0, true);
  expect(result.collection.world).toMatchObject({
    x: 5,
    y: 12,
    steps: 1,
    discoveries: ['camp-note'],
  });
  expect(result.collection.caught).toEqual(collection.caught);
  expect(result.collection.wins).toBe(0);
  expect(result.message).toContain('Explorer’s notebook');
  expect(UserRepository.getTypingDNA).not.toHaveBeenCalled();
  expect(repo.finish).not.toHaveBeenCalled();
});
it('blocks stale paths and walking during unfinished encounters', async () => {
  repo.get.mockResolvedValue({ ...collection, world: { ...initialTrailWorld(), steps: 8 } });
  await expect(travelTrailWorld(['right'], 0)).rejects.toThrow('another tab');
  repo.get.mockResolvedValue({ ...collection, active: {} as PokemonEncounter });
  await expect(travelTrailWorld([], 0, true)).rejects.toThrow('encounter');
  expect(repo.replace).not.toHaveBeenCalled();
});
it('checks shrine relics and wins on the server, then creates a capturable legendary', async () => {
  const world = { ...initialTrailWorld(), x: 31, y: 3, steps: 50 };
  repo.get.mockResolvedValue({ ...collection, world });
  const locked = await travelTrailWorld([], 50, true);
  expect(locked.collection.active).toBeUndefined();
  expect(locked.message).toContain('three relics');
  expect(UserRepository.getTypingDNA).not.toHaveBeenCalled();
  repo.get.mockResolvedValue({
    ...collection,
    wins: 5,
    world: { ...world, discoveries: ['grove-relic', 'coast-relic', 'ruins-relic'] },
  });
  const result = await travelTrailWorld([], 50, true);
  expect(result.collection.active).toMatchObject({
    legendary: true,
    guardian: false,
    tutorial: false,
    rulesVersion: 3,
    area: 'Emberfall Ruins',
  });
  expect(['hooh', 'entei', 'moltres', 'zapdos', 'mewtwo']).toContain(
    result.collection.active?.opponent,
  );
});
it('returns an existing receipt without applying rewards again', async () => {
  const id = '12345678-1234-1234-1234-123456789012';
  repo.get.mockResolvedValue({ ...collection, lastEncounter: { id, createdAt: 'now' } });
  repo.receipt.mockResolvedValue({
    id,
    xp: 100,
    accuracy: 99,
    wpm: 30,
    won: true,
    guardian: false,
  });
  expect((await finishTrailEncounter(id, [])).receipt.xp).toBe(100);
  expect(repo.finish).not.toHaveBeenCalled();
});
it('evaluates a complete replay on the server and rejects forged or unfinished results', async () => {
  const active: PokemonEncounter = {
    id: '12345678-1234-1234-1234-123456789012',
    ...createTrailTyping(
      7,
      {},
      { partner: 'Mr. Mime', opponent: "Farfetch'd", area: 'Emberfall Ruins' },
      seeded(7),
    ),
    belt: 7,
    opponent: 'caterpie',
    guardian: false,
    tutorial: true,
    createdAt: new Date(Date.now() - 200_000).toISOString(),
  };
  repo.get.mockResolvedValue({ ...collection, active });
  await expect(finishTrailEncounter(active.id, [{ kind: 'caught', at: 10 }])).rejects.toThrow();
  expect(repo.finish).not.toHaveBeenCalled();
  let state = createTrailBattle(active);
  const inputs: TrailInput[] = [];
  let at = 0;
  while (!trailFinished(state)) {
    for (const key of state.prompt) {
      const event: TrailInput = { kind: 'key', key, at: (at += 200) };
      inputs.push(event);
      state = applyTrailInput(state, active, event);
    }
  }
  expect(state.passage).toMatch(/[A-Z]/);
  expect(state.passage).toMatch(/[0-9]/);
  await finishTrailEncounter(active.id, inputs);
  expect(repo.finish).toHaveBeenCalledWith(
    'student',
    expect.anything(),
    active,
    expect.objectContaining({ phase: 'caught' }),
    expect.objectContaining({ accuracy: 100, isValid: true }),
  );
});
