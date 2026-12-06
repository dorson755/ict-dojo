import {
  advanceFare,
  createFareRun,
  fareStats,
  LAST_FARE_MODES,
  pauseFare,
  SHIFT_MS,
  typeFareKey,
  type FareRun,
} from '../last-fare';

function complete(run: FareRun) {
  for (const key of run.task.prompt.slice(run.cursor)) run = typeFareKey(run, key);
  return run;
}

it('starts a fresh 90-second shift without persistent progress', () => {
  const run = createFareRun('rookie', 42);
  expect(run).toMatchObject({ health: 100, elapsed: 0, cash: 0, cursor: 0, phase: 'playing' });
  expect(run.task.prompt).toMatch(/^[a-z]+(?: [a-z]+){1,2}$/);
  expect(fareStats(run)).toEqual({ wpm: 0, accuracy: 0, survived: false });
  expect(advanceFare(run, 0)).toBe(run);
  expect(advanceFare(run, Infinity)).toBe(run);
  expect(advanceFare(run, -1)).toBe(run);
});

it.each(LAST_FARE_MODES)(
  'plays a complete %s shift through the real time and key entry points',
  (mode) => {
    let run = createFareRun(mode, 19);
    while (run.phase === 'playing') {
      run = advanceFare(run, 150);
      run = typeFareKey(run, run.task.prompt[run.cursor]);
    }
    expect(run.elapsed).toBe(SHIFT_MS);
    expect(fareStats(run).survived).toBe(true);
    expect(run.health).toBe(100);
    expect(run.cash).toBeGreaterThan(100);
    expect(run.fares).toBeGreaterThan(0);
    expect(run.kills).toBeGreaterThan(0);
    expect(run.bestCombo).toBeGreaterThan(5);
    expect(fareStats(run).accuracy).toBe(100);
    expect(fareStats(run).wpm).toBeGreaterThanOrEqual(75);
  },
);

it('pauses both deadlines and typing time, including partially typed prompts', () => {
  let run = advanceFare(createFareRun('night', 10), 500);
  run = typeFareKey(run, run.task.prompt[0]);
  const paused = pauseFare(run, true);
  expect(advanceFare(paused, 50_000)).toBe(paused);
  expect(typeFareKey(paused, paused.task.prompt[1])).toBe(paused);
  expect(typeFareKey(paused, 'Backspace')).toBe(paused);
  run = advanceFare(pauseFare(paused, false), 250);
  expect(run.elapsed).toBe(750);
  expect(run.taskElapsed).toBe(750);
  expect(run.cursor).toBe(1);
});

it('holds the cursor on errors, supports backspace, and does not accept control keys', () => {
  const start = createFareRun('rookie', 1);
  let run = typeFareKey(start, '!');
  expect(run).toMatchObject({ cursor: 0, attempts: 1, correct: 0, health: 99 });
  run = typeFareKey(run, run.task.prompt[0]);
  expect(run.cursor).toBe(1);
  run = typeFareKey(run, 'Backspace');
  expect(run.cursor).toBe(0);
  expect(run.attempts).toBe(2);
  expect(typeFareKey(run, 'Enter')).toBe(run);
  expect(typeFareKey(run, 'é')).toBe(run);
  expect(fareStats(run).accuracy).toBe(50);
});

it('missed deadlines damage the cab and eventually end a shift once', () => {
  const start = createFareRun('rookie', 7);
  const missed = advanceFare(start, start.task.budget);
  expect(missed).toMatchObject({ health: 74, cursor: 0, taskIndex: 1, effect: 'hit', combo: 0 });
  const ended = advanceFare(missed, SHIFT_MS * 10);
  expect(ended).toMatchObject({ phase: 'finished', health: 0 });
  expect(ended.elapsed).toBeLessThan(SHIFT_MS);
  expect(fareStats(ended).survived).toBe(false);
  expect(advanceFare(ended, 10_000)).toBe(ended);
  expect(typeFareKey(ended, 'x')).toBe(ended);
});

it('clean actions earn tips, repair damage, change lanes, deliver fares, and clear zombies', () => {
  let run = createFareRun('rookie', 23);
  run = typeFareKey(run, '!');
  for (let i = 0; i < 6; i++) {
    const prior = run;
    run = complete(advanceFare(run, 1000));
    expect(run.cash).toBeGreaterThan(prior.cash);
    expect(run.lane).toBe(prior.task.lane);
    expect(run.effect).toBe(prior.task.action);
    expect(run.cursor).toBe(0);
    expect(run.taskIndex).toBe(prior.taskIndex + 1);
  }
  expect(run.fares).toBe(1);
  expect(run.kills).toBe(7);
  expect(run.nearMisses).toBe(3);
  expect(run.health).toBe(100);
  expect(run.bestCombo).toBe(6);
});

it('swerve lines name the turn, put the wreck in the cab lane, and steer to an adjacent lane', () => {
  for (const mode of LAST_FARE_MODES) {
    let run = createFareRun(mode, 31);
    let swerves = 0;
    const directions = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const { task } = run;
      expect(task.from).toBe(run.lane);
      if (task.action === 'swerve') {
        swerves++;
        expect(Math.abs(task.lane - task.from)).toBe(1);
        expect(task.direction).toBe(task.lane < task.from ? 'left' : 'right');
        expect(task.prompt.toLowerCase()).toContain(task.direction!);
        directions.add(task.direction!);
      } else expect(task.direction).toBeNull();
      run = i % 8 === 7 ? advanceFare(run, task.budget) : complete(run);
      // A missed swerve hits the wreck, so the cab stays where it was.
      expect(run.lane).toBe(i % 8 === 7 ? task.from : task.lane);
    }
    expect(swerves).toBeGreaterThan(10);
    expect(directions).toEqual(new Set(['left', 'right']));
  }
});

it('ends exactly at 90 seconds, never after it, and freezes the receipt', () => {
  let run = createFareRun('graveyard', 55);
  while (run.elapsed < SHIFT_MS - 50) {
    const dt = Math.min(1000, SHIFT_MS - 50 - run.elapsed);
    run = complete(advanceFare(run, dt));
  }
  expect(run.phase).toBe('playing');
  const finished = advanceFare(run, 2000);
  expect(finished.elapsed).toBe(SHIFT_MS);
  expect(finished.phase).toBe('finished');
  expect(typeFareKey(finished, 'a')).toBe(finished);
});

it('uses deterministic, varied prompts with progressively richer keyboard practice', () => {
  for (const mode of LAST_FARE_MODES) {
    let a = createFareRun(mode, 199);
    let b = createFareRun(mode, 199);
    const prompts = new Set<string>();
    for (let i = 0; i < 24; i++) {
      expect(a.task).toEqual(b.task);
      expect(a.task.prompt.length).toBeLessThan(80);
      expect(a.task.prompt).toMatch(/^[ -~]+$/);
      expect(a.task.budget).toBeGreaterThanOrEqual(7000);
      prompts.add(a.task.prompt);
      a = complete(a);
      b = complete(b);
    }
    expect(prompts.size).toBeGreaterThanOrEqual(10);
    if (mode !== 'rookie') expect([...prompts].join(' ')).toMatch(/[A-Z].*[.!]/);
    if (mode === 'graveyard') expect([...prompts].join(' ')).toMatch(/[#@$%&]/);
  }
});
