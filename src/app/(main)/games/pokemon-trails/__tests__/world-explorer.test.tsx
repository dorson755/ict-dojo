/** @jest-environment jsdom */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import WorldExplorer from '../WorldExplorer';
import {
  initialTrailWorld,
  inspectTrailWorld,
  walkTrailWorld,
} from '@/domains/typing/pokemon-world';
import type { PokemonCollection } from '@/domains/typing/pokemon';
import type { TrailDirection } from '@/domains/typing/pokemon-world';
import type { TrailTrainer } from '@/domains/typing/pokemon-trainer';
import { TRAIL_STEP_MS } from '../trail-motion';
jest.mock('../world.module.css', () => ({}));

const collection: PokemonCollection = {
  version: 1,
  partner: 'cyndaquil',
  caught: { cyndaquil: 0 },
  wins: 0,
  guardian: false,
  rewardDay: '',
  rewardsToday: 0,
  trainer: 'brendan',
};
let host: HTMLDivElement, root: Root;
let saved: PokemonCollection;
const travel = jest.fn();
const chooseTrainer = jest.fn();
beforeEach(() => {
  jest.useFakeTimers();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  saved = { ...collection };
  chooseTrainer.mockReset().mockImplementation(async (trainer: TrailTrainer) => {
    saved = { ...saved, trainer, version: saved.version + 1 };
    return saved;
  });
  travel
    .mockReset()
    .mockImplementation(async (directions: TrailDirection[], steps: number, interact: boolean) => {
      const start = saved.world ?? initialTrailWorld();
      expect(start.steps).toBe(steps);
      let { world } = walkTrailWorld(start, directions);
      const result = interact ? inspectTrailWorld(world, saved.wins) : null;
      if (result) world = result.world;
      saved = { ...saved, world, version: saved.version + 1 };
      return { collection: saved, message: result?.message ?? 'Trail saved.' };
    });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root.render(
      <WorldExplorer
        collection={saved}
        disabled={false}
        onTravel={travel}
        onChooseTrainer={chooseTrainer}
      />,
    ),
  );
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  jest.useRealTimers();
});
function map() {
  return host.querySelector<HTMLDivElement>('[aria-label^="Walkable world"]')!;
}
function key(key: string) {
  act(() => {
    map().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    map().dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }));
  });
}
function button(prefix: string) {
  return [...host.querySelectorAll('button')].find((b) => b.textContent?.startsWith(prefix))!;
}
it('renders the Ekat map underneath the trainer and interactive discoveries without changing saves', () => {
  const art = map().querySelector('[data-world-art="ekat"]')!;
  expect(art.getAttribute('href')).toBe('/pokemon-trails/world/scene.png');
  expect(art.getAttribute('width')).toBe('1152');
  expect(art.getAttribute('height')).toBe('768');
  expect(map().querySelector('[data-trainer="brendan"]')).not.toBeNull();
  expect(button('Examine Explorer')).not.toBeNull();
  expect(saved).toEqual(collection);
  expect(travel).not.toHaveBeenCalled();
  expect(chooseTrainer).not.toHaveBeenCalled();
});
it('walks via keys and buttons, batches a short path, and restores the saved position on remount', async () => {
  key('ArrowRight');
  key('d');
  key('ArrowDown');
  expect(map().getAttribute('aria-label')).toContain('Position 6, 13');
  expect(travel).not.toHaveBeenCalled();
  await act(async () => {
    jest.advanceTimersByTime(901);
  });
  expect(travel).toHaveBeenCalledWith(['right', 'right', 'down'], 0, false);
  expect(saved.world).toMatchObject({ x: 6, y: 13, steps: 3 });
  act(() =>
    root.render(
      <WorldExplorer
        key="restored"
        collection={saved}
        disabled={false}
        onTravel={travel}
        onChooseTrainer={chooseTrainer}
      />,
    ),
  );
  expect(map().getAttribute('aria-label')).toContain('Position 6, 13');
  act(() => host.querySelector<HTMLButtonElement>('[aria-label="Walk left"]')!.click());
  expect(map().getAttribute('aria-label')).toContain('Position 5, 13');
  expect(document.activeElement).toBe(map());
});
it('lets an existing collection choose an avatar without losing Pokédex or trail progress', async () => {
  saved = {
    ...collection,
    trainer: undefined,
    caught: { cyndaquil: 6, lugia: 1 },
    wins: 9,
    world: {
      ...initialTrailWorld(),
      x: 22,
      y: 16,
      steps: 31,
      discoveries: ['grove-relic', 'camp-note'],
    },
  };
  act(() =>
    root.render(
      <WorldExplorer
        key="picker"
        collection={saved}
        disabled={false}
        onTravel={travel}
        onChooseTrainer={chooseTrainer}
      />,
    ),
  );
  await act(async () => button('Choose Lyra').click());
  expect(host.textContent).toContain('Your collection and trail progress are unchanged.');
  act(() =>
    root.render(
      <WorldExplorer
        key="selected"
        collection={saved}
        disabled={false}
        onTravel={travel}
        onChooseTrainer={chooseTrainer}
      />,
    ),
  );
  expect(chooseTrainer).toHaveBeenCalledWith('lyra');
  expect(saved).toMatchObject({
    trainer: 'lyra',
    caught: { cyndaquil: 6, lugia: 1 },
    wins: 9,
    world: { x: 22, y: 16, steps: 31, discoveries: ['grove-relic', 'camp-note'] },
  });
  expect(host.querySelector('[data-trainer="lyra"]')).not.toBeNull();
});
it('animates the selected trainer in the facing row while walking', () => {
  key('ArrowRight');
  expect(map().querySelector('[data-trainer="brendan"]')?.getAttribute('viewBox')).toBe(
    '0 96 32 48',
  );
  act(() => jest.advanceTimersByTime(100));
  expect(map().querySelector('[data-trainer="brendan"]')?.getAttribute('data-frame')).toBe('1');
  act(() => jest.advanceTimersByTime(160));
  expect(map().querySelector('[data-trainer="brendan"]')?.getAttribute('data-frame')).toBe('0');
});
it('uses the same visual step duration for the trainer and clamped camera', () => {
  saved = { ...collection, world: { ...initialTrailWorld(), x: 10 } };
  act(() =>
    root.render(
      <WorldExplorer
        key="camera"
        collection={saved}
        disabled={false}
        onTravel={travel}
        onChooseTrainer={chooseTrainer}
      />,
    ),
  );
  key('ArrowRight');
  expect(map().querySelector<SVGGElement>('[data-world-camera]')!.style.transform).toBe(
    'translate(-32px, -192px)',
  );
  expect(map().querySelector<SVGGElement>('[data-world-trainer]')!.style.transform).toBe(
    'translate(352px, 368px)',
  );
  expect(host.querySelector('section')!.style.getPropertyValue('--trail-step-duration')).toBe(
    `${TRAIL_STEP_MS}ms`,
  );
});
it('walks steadily while a key is held, ignores OS repeats, and stops on keyup or blur', async () => {
  act(() =>
    map().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })),
  );
  act(() =>
    map().dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', repeat: true, bubbles: true }),
    ),
  );
  expect(map().getAttribute('aria-label')).toContain('Position 5, 12');
  await act(async () => jest.advanceTimersByTime(TRAIL_STEP_MS * 3));
  expect(map().getAttribute('aria-label')).toContain('Position 8, 12');
  act(() => map().dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight', bubbles: true })));
  await act(async () => jest.advanceTimersByTime(TRAIL_STEP_MS * 2));
  expect(map().getAttribute('aria-label')).toContain('Position 8, 12');
  act(() => {
    map().focus();
    map().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    map().blur();
  });
  await act(async () => jest.advanceTimersByTime(TRAIL_STEP_MS * 2));
  expect(map().getAttribute('aria-label')).toContain('Position 9, 12');
});
it.each(['brendan', 'ethan', 'lyra', 'may'] as const)(
  'clips %s to one native-sized frame in each direction',
  (trainer) => {
    saved = { ...collection, trainer };
    act(() =>
      root.render(
        <WorldExplorer
          collection={saved}
          disabled={false}
          onTravel={travel}
          onChooseTrainer={chooseTrainer}
        />,
      ),
    );
    const width = trainer === 'lyra' ? 40 : 32;
    for (const [direction, row] of [
      ['Down', 0],
      ['Left', 1],
      ['Right', 2],
      ['Up', 3],
    ] as const) {
      key(`Arrow${direction}`);
      const sprite = map().querySelector(`[data-trainer="${trainer}"]`)!;
      expect(sprite.getAttribute('viewBox')).toBe(`0 ${row * 48} ${width} 48`);
      expect(sprite.getAttribute('overflow')).toBe('hidden');
      expect(sprite.getAttribute('width')).toBe(String(width));
    }
  },
);
it('saves 900 ms after the last step even while animation frames rerender', async () => {
  key('ArrowRight');
  for (let i = 0; i < 8; i++) {
    await act(async () => jest.advanceTimersByTime(100));
  }
  expect(travel).not.toHaveBeenCalled();
  await act(async () => jest.advanceTimersByTime(100));
  expect(travel).toHaveBeenCalledWith(['right'], 0, false);
});
it('keeps an idle sprite while still allowing movement with reduced motion', () => {
  const original = window.matchMedia;
  window.matchMedia = jest.fn(() => ({ matches: true })) as unknown as typeof window.matchMedia;
  try {
    key('ArrowRight');
    act(() => jest.advanceTimersByTime(100));
    expect(map().getAttribute('aria-label')).toContain('Position 5, 12');
    expect(map().querySelector('[data-trainer="brendan"]')?.getAttribute('data-frame')).toBe('0');
  } finally {
    window.matchMedia = original;
  }
});
it('examines an adjacent discovery exactly once and pauses walking while the journal is open', async () => {
  await act(async () => button('Examine Explorer').click());
  expect(saved.world?.discoveries).toEqual(['camp-note']);
  expect(host.textContent).toContain('Explorer’s notebook:');
  act(() => button('Field journal').click());
  key('ArrowRight');
  expect(map().getAttribute('aria-label')).toContain('Position 4, 12');
  expect(host.querySelector('[aria-label="Discovery journal"]')).not.toBeNull();
  act(() => button('Field journal').click());
  key('ArrowRight');
  expect(map().getAttribute('aria-label')).toContain('Position 5, 12');
});
it('blocks overlapping saves, preserves failed movement, and retries an interaction with no queued moves', async () => {
  let resolve!: (value: unknown) => void;
  travel.mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  key('ArrowRight');
  await act(async () => {
    jest.advanceTimersByTime(901);
  });
  key('ArrowRight');
  expect(map().getAttribute('aria-label')).toContain('Position 5, 12');
  expect(travel).toHaveBeenCalledTimes(1);
  await act(async () =>
    resolve({
      collection: { ...collection, world: { ...initialTrailWorld(), x: 5, steps: 1 } },
      message: 'Saved',
    }),
  );
  saved = { ...collection, world: { ...initialTrailWorld(), x: 5, steps: 1 } };
  travel.mockRejectedValueOnce(new Error('offline'));
  await act(async () => button('Examine Explorer').click());
  expect(host.textContent).toContain('Trail save failed');
  key('ArrowDown');
  expect(map().getAttribute('aria-label')).toContain('Position 5, 12');
  await act(async () => button('Retry trail save').click());
  expect(travel).toHaveBeenLastCalledWith([], 1, true);
  expect(host.textContent).toContain('Explorer’s notebook:');
});
it('does not move behind an unfinished encounter or intercept keys outside the map', () => {
  act(() =>
    root.render(
      <WorldExplorer
        collection={saved}
        disabled
        onTravel={travel}
        onChooseTrainer={chooseTrainer}
      />,
    ),
  );
  key('ArrowRight');
  expect(map().getAttribute('aria-label')).toContain('Position 4, 12');
  act(() =>
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })),
  );
  expect(travel).not.toHaveBeenCalled();
});
