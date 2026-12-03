'use server';

import { randomInt, randomUUID } from 'node:crypto';
import { getUserSession } from '@/lib/aws/auth-utils';
import { getQuestAccess } from '@/lib/quest-access';
import { PokemonRepository } from '@/lib/aws/repositories/pokemon.repository';
import { UserRepository } from '@/lib/aws/repositories/user.repository';
import { createTrailTyping } from '@/domains/typing/pokemon-typing';
import {
  encounterPool,
  isPokemonFamily,
  pokemonForm,
  pokemonName,
  replayTrail,
  STARTERS,
} from '@/domains/typing/pokemon';
import type { PokemonCollection, PokemonFamily } from '@/domains/typing/pokemon';
import { isTrailTrainer } from '@/domains/typing/pokemon-trainer';
import {
  chooseWorldOpponent,
  initialTrailWorld,
  inspectTrailWorld,
  isTrailDirection,
  LEGENDARIES,
  walkTrailWorld,
  WORLD_AREAS,
} from '@/domains/typing/pokemon-world';
import { TypingEvaluator } from '@/domains/typing/evaluator';

async function learner() {
  const user = await getUserSession();
  if (!user || user.role !== 'student') throw new Error('Sign in as a student to explore.');
  const access = await getQuestAccess(user.id);
  if (!access.profile?.grade_level)
    throw new Error('Complete onboarding before choosing a partner.');
  return { user, access };
}
export async function chooseTrailStarter(value: unknown) {
  const { user } = await learner();
  if (!isPokemonFamily(value) || !STARTERS.includes(value))
    throw new Error('Choose one of the six starters.');
  return PokemonRepository.chooseStarter(user.id, value);
}
export async function chooseTrailTrainer(value: unknown) {
  const { user } = await learner();
  if (!isTrailTrainer(value)) throw new Error('Choose one of the available trainers.');
  const collection = await PokemonRepository.get(user.id);
  if (!collection) throw new Error('Choose a starter first.');
  if (collection.trainer === value) return collection;
  return PokemonRepository.replace(user.id, collection, {
    ...collection,
    trainer: value,
  });
}
export async function changeTrailPartner(value: unknown) {
  const { user } = await learner();
  const collection = await PokemonRepository.get(user.id);
  if (!collection || !isPokemonFamily(value) || collection.caught[value] === undefined)
    throw new Error('Choose a Pokémon in your collection.');
  if (collection.active)
    throw new Error('Finish or leave the current encounter before changing partners.');
  return PokemonRepository.replace(user.id, collection, { ...collection, partner: value });
}
export async function prepareTrailEncounter(guardian = false) {
  const { user, access } = await learner();
  if (typeof guardian !== 'boolean') throw new Error('Invalid encounter.');
  const collection = await PokemonRepository.get(user.id);
  if (!collection) throw new Error('Choose your starter first.');
  if (collection.active) {
    if (Date.now() - Date.parse(collection.active.createdAt) < 1800_000) return collection;
    throw new Error('This encounter has expired. Leave it and start a new one.');
  }
  if (guardian && collection.wins < 3)
    throw new Error('Win three encounters before meeting the guardian.');
  const pool = encounterPool(access.belt, collection.guardian);
  const opponent = guardian ? 'pidgey' : pool[randomInt(pool.length)];
  const active = await newEncounter(user.id, access.belt, collection, opponent, guardian);
  return PokemonRepository.replace(user.id, collection, { ...collection, active });
}
async function newEncounter(
  userId: string,
  belt: number,
  collection: PokemonCollection,
  opponent: PokemonFamily,
  guardian = false,
  area = 'Meadow Trail',
) {
  const dna = await UserRepository.getTypingDNA(userId).catch(() => null);
  const partner = pokemonForm(collection.partner, collection.caught[collection.partner] ?? 0);
  const typing = createTrailTyping(belt, dna?.weak_keys ?? {}, {
    partner: pokemonName(partner),
    opponent: pokemonName(guardian ? 'pidgeotto' : opponent),
    area,
  });
  return {
    id: randomUUID(),
    opponent,
    guardian,
    tutorial: collection.wins === 0,
    words: typing.words,
    prompts: typing.prompts,
    createdAt: new Date().toISOString(),
    belt,
    rulesVersion: 3 as const,
    partner,
    seed: randomInt(0x7fffffff),
    legendary: LEGENDARIES.includes(opponent),
    area,
  };
}
/** Batch movement, not client-supplied coordinates, catches, loot, or species. */
export async function travelTrailWorld(
  directions: unknown,
  expectedSteps: unknown,
  interact: unknown = false,
) {
  const { user, access } = await learner();
  if (
    !Array.isArray(directions) ||
    directions.length > 24 ||
    !directions.every(isTrailDirection) ||
    !Number.isSafeInteger(expectedSteps) ||
    typeof interact !== 'boolean'
  )
    throw new Error('Invalid trail movement.');
  const collection = await PokemonRepository.get(user.id);
  if (!collection) throw new Error('Choose a starter first.');
  if (!collection.trainer) throw new Error('Choose your trainer before walking.');
  if (collection.active) throw new Error('Finish or leave your encounter before walking.');
  const start = collection.world ?? initialTrailWorld();
  if (start.steps !== expectedSteps)
    throw new Error('Your trail changed in another tab. Reload to restore your saved position.');
  const walked = walkTrailWorld(start, directions);
  const inspected =
    !walked.trigger && interact
      ? inspectTrailWorld(walked.world, collection.wins)
      : { world: walked.world, message: 'Trail saved.' };
  const trigger = walked.trigger ?? ('trigger' in inspected ? inspected.trigger : undefined);
  const active = trigger
    ? await newEncounter(
        user.id,
        access.belt,
        collection,
        chooseWorldOpponent(inspected.world, trigger, collection.guardian, collection.caught),
        false,
        WORLD_AREAS[trigger.area].name,
      )
    : undefined;
  const next = await PokemonRepository.replace(user.id, collection, {
    ...collection,
    world: inspected.world,
    ...(active ? { active } : {}),
  });
  return { collection: next, message: inspected.message };
}
export async function leaveTrailEncounter(encounterId: unknown) {
  const { user } = await learner();
  const collection = await PokemonRepository.get(user.id);
  if (!collection) throw new Error('Choose a starter first.');
  if (!collection.active) return collection;
  if (collection.active.id !== encounterId)
    throw new Error('This encounter changed in another tab. Reload the trail.');
  return PokemonRepository.replace(user.id, collection, { ...collection, active: undefined });
}
export async function finishTrailEncounter(encounterId: unknown, inputs: unknown) {
  const { user } = await learner();
  if (typeof encounterId !== 'string' || !/^[a-f0-9-]{36}$/.test(encounterId))
    throw new Error('Invalid encounter ID.');
  const collection = await PokemonRepository.get(user.id);
  if (!collection) throw new Error('Choose a starter first.');
  if (collection.lastEncounter?.id === encounterId) {
    const receipt = await PokemonRepository.receipt(user.id, collection.lastEncounter);
    if (receipt) return { collection, receipt };
  }
  const encounter = collection.active;
  if (!encounter || encounter.id !== encounterId)
    throw new Error('This encounter is no longer active. Reload the trail.');
  const elapsed = Date.now() - Date.parse(encounter.createdAt);
  if (elapsed < 1000 || elapsed >= 1800_000)
    throw new Error('This encounter has expired or is too short to save.');
  const battle = replayTrail(encounter, inputs, elapsed);
  const duration = battle.keystrokes.at(-1)!.timestamp_ms;
  const result = new TypingEvaluator().evaluate({
    studentId: user.id,
    exerciseId: 'game-pokemon-trails',
    passage: battle.passage,
    keystrokes: battle.keystrokes,
    startedAt: 0,
    completedAt: duration,
    skillIds: ['typing-common-words'],
    mode: 'accuracy',
  });
  if (!result.isValid || result.wpm > 220)
    throw new Error('This typing session could not be validated. Return to camp and try again.');
  return PokemonRepository.finish(user.id, collection, encounter, battle, result);
}
