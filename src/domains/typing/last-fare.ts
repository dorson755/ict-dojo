/** Local-only arcade simulation. Rendering and gore never affect the outcome. */
export const SHIFT_MS = 90_000;
export const LAST_FARE_MODES = ['rookie', 'night', 'graveyard'] as const;
export type FareMode = (typeof LAST_FARE_MODES)[number];
export type FareAction = 'swerve' | 'ram' | 'pickup' | 'boost';
export type FareTask = {
  action: FareAction;
  prompt: string;
  label: string;
  radio: string;
  lane: number;
  budget: number;
};
export type FareRun = {
  mode: FareMode;
  seed: number;
  phase: 'playing' | 'finished';
  paused: boolean;
  elapsed: number;
  health: number;
  cash: number;
  fares: number;
  kills: number;
  combo: number;
  bestCombo: number;
  cleared: number;
  words: number;
  characters: number;
  attempts: number;
  correct: number;
  cursor: number;
  taskIndex: number;
  taskElapsed: number;
  lane: number;
  task: FareTask;
  eventId: number;
  effect: 'none' | 'hit' | 'swerve' | 'ram' | 'pickup' | 'boost';
  message: string;
};

const STREETS = [
  'Neon Avenue',
  'Graveyard Road',
  'Boneyard Lane',
  'Dead End Drive',
  'Midnight Mile',
];
const RADIO = [
  'My last driver was dead. You are already an improvement.',
  'Five stars if we arrive with all my limbs.',
  'The meter is running. So are the zombies.',
  'Please avoid the cemetery. My ex lives there.',
  'Keep the change. It might be contagious.',
  'Is that the engine knocking, or the passenger?',
];
const ACTIONS: readonly FareAction[] = ['swerve', 'ram', 'pickup', 'boost', 'ram', 'pickup'];
const SHORT: Record<FareAction, readonly string[]> = {
  swerve: ['neon avenue', 'midnight detour', 'swerve left', 'boneyard lane', 'take cover'],
  ram: ['bumper buffet', 'clear the road', 'zombie bowling', 'street sweeper', 'night patrol'],
  pickup: ['last passenger', 'meter running', 'graveyard fare', 'backseat panic', 'cash only'],
  boost: ['full throttle', 'nitro express', 'burn rubber', 'green light', 'escape route'],
};

function roll(seed: number, index: number, channel: number) {
  let value = (seed ^ Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(channel + 1, 0x85ebca6b)) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}
function task(mode: FareMode, seed: number, index: number): FareTask {
  const action = ACTIONS[index % ACTIONS.length];
  const street = STREETS[Math.floor(roll(seed, index, 1) * STREETS.length)];
  const lane = Math.floor(roll(seed, index, 2) * 3);
  const choice = Math.floor(roll(seed, index, 3) * SHORT[action].length);
  const medium: Record<FareAction, string> = {
    swerve: `Turn onto ${street}.`,
    ram: 'Clear the road, not the sidewalk!',
    pickup: `Next fare: ${street}.`,
    boost: 'No brakes, no brains, no problem!',
  };
  const long: Record<FareAction, string> = {
    swerve: `Detour #${index + 1}: ${street}, then left!`,
    ram: `Dispatch: "Clear ${3 + (index % 4)} zombies & keep the change!"`,
    pickup: `Fare #${index + 1}: $${20 + index * 3} to ${street}.`,
    boost: 'Engine @ 110%; passengers: "Please slow down!"',
  };
  const prompt =
    mode === 'rookie' ? SHORT[action][choice] : mode === 'night' ? medium[action] : long[action];
  // A full task allows roughly 20 / 30 / 38 WPM, plus reaction time.
  const wpm = mode === 'rookie' ? 20 : mode === 'night' ? 30 : 38;
  return {
    action,
    prompt,
    label: {
      swerve: 'DODGE THE WRECK',
      ram: 'CLEAR THE HORDE',
      pickup: 'DELIVER THE FARE',
      boost: 'HIT THE SHORTCUT',
    }[action],
    radio: RADIO[index % RADIO.length],
    lane,
    budget: Math.max(7_000, (prompt.length / (wpm * 5)) * 60_000 + 2_500),
  };
}

export function createFareRun(mode: FareMode, seed: number): FareRun {
  return {
    mode,
    seed,
    phase: 'playing',
    paused: false,
    elapsed: 0,
    health: 100,
    cash: 0,
    fares: 0,
    kills: 0,
    combo: 0,
    bestCombo: 0,
    cleared: 0,
    words: 0,
    characters: 0,
    attempts: 0,
    correct: 0,
    cursor: 0,
    taskIndex: 0,
    taskElapsed: 0,
    lane: 1,
    task: task(mode, seed, 0),
    eventId: 0,
    effect: 'none',
    message: 'Keep the cab alive for 90 seconds. Type the dispatch line.',
  };
}
function nextTask(run: FareRun): FareRun {
  const taskIndex = run.taskIndex + 1;
  return {
    ...run,
    taskIndex,
    task: task(run.mode, run.seed, taskIndex),
    taskElapsed: 0,
    cursor: 0,
  };
}
export function pauseFare(run: FareRun, paused: boolean): FareRun {
  return run.phase === 'playing' ? { ...run, paused } : run;
}
export function advanceFare(run: FareRun, delta: number): FareRun {
  if (run.paused || run.phase !== 'playing' || !Number.isFinite(delta) || delta <= 0) return run;
  let next = run;
  let remaining = delta;
  while (remaining > 0 && next.phase === 'playing') {
    const step = Math.min(remaining, SHIFT_MS - next.elapsed, next.task.budget - next.taskElapsed);
    next = { ...next, elapsed: next.elapsed + step, taskElapsed: next.taskElapsed + step };
    remaining -= step;
    if (next.elapsed >= SHIFT_MS) {
      next = {
        ...next,
        phase: 'finished',
        message: 'Shift complete. You lived to bill another day.',
      };
    } else if (next.taskElapsed >= next.task.budget) {
      const health = Math.max(0, next.health - 26);
      next = {
        ...next,
        health,
        combo: 0,
        effect: 'hit',
        eventId: next.eventId + 1,
        phase: health === 0 ? 'finished' : 'playing',
        message:
          health === 0
            ? 'Cab totaled. Dispatch is sending a hearse.'
            : 'Too late! Cab damage +26. Catch the next dispatch.',
      };
      if (health > 0) next = nextTask(next);
    }
  }
  return next;
}
export function typeFareKey(run: FareRun, key: string): FareRun {
  if (run.paused || run.phase !== 'playing') return run;
  if (key === 'Backspace') return { ...run, cursor: Math.max(0, run.cursor - 1) };
  if (key.length !== 1 || !/^[ -~]$/.test(key)) return run;
  const attempts = run.attempts + 1;
  if (key !== run.task.prompt[run.cursor]) {
    const health = Math.max(0, run.health - 1);
    return {
      ...run,
      attempts,
      health,
      combo: 0,
      phase: health === 0 ? 'finished' : 'playing',
      message:
        health === 0
          ? 'Cab totaled. Dispatch is sending a hearse.'
          : 'Wrong key. Engine strain +1. Try that letter again.',
    };
  }
  const cursor = run.cursor + 1;
  const typed = { ...run, cursor, attempts, correct: run.correct + 1 };
  if (cursor < run.task.prompt.length) return typed;
  const combo = run.combo + 1;
  const bonus = Math.min(5, combo);
  const action = run.task.action;
  const fare = action === 'pickup';
  const kills = action === 'ram' ? 3 + (run.taskIndex % 4) : 0;
  const cash = (fare ? 45 : action === 'boost' ? 15 : 10) + bonus * 5;
  return nextTask({
    ...typed,
    cash: run.cash + cash,
    fares: run.fares + Number(fare),
    kills: run.kills + kills,
    combo,
    bestCombo: Math.max(run.bestCombo, combo),
    cleared: run.cleared + 1,
    words: run.words + run.task.prompt.split(' ').length,
    characters: run.characters + run.task.prompt.length,
    health: Math.min(100, run.health + 4),
    lane: run.task.lane,
    eventId: run.eventId + 1,
    effect: action,
    message: `${{ swerve: 'Wreck dodged.', ram: `${kills} zombies cleared.`, pickup: 'Passenger delivered.', boost: 'Shortcut nailed.' }[action]} +$${cash}. Clean dispatch repairs 4 HP.`,
  });
}
export function fareStats(run: FareRun) {
  return {
    accuracy: run.attempts ? Math.round((run.correct / run.attempts) * 100) : 0,
    wpm:
      run.elapsed > 0 ? Math.round((run.characters + run.cursor) / 5 / (run.elapsed / 60_000)) : 0,
    survived: run.phase === 'finished' && run.health > 0 && run.elapsed >= SHIFT_MS,
  };
}
