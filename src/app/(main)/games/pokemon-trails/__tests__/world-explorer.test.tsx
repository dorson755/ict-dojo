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
jest.mock('../world.module.css', () => ({}));

const collection: PokemonCollection = {
  version: 1,
  partner: 'cyndaquil',
  caught: { cyndaquil: 0 },
  wins: 0,
  guardian: false,
  rewardDay: '',
  rewardsToday: 0,
};
let host: HTMLDivElement, root: Root;
let saved: PokemonCollection;
const travel = jest.fn();
beforeEach(() => {
  jest.useFakeTimers();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  saved = { ...collection };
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
  act(() => root.render(<WorldExplorer collection={saved} disabled={false} onTravel={travel} />));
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
  act(() => map().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })));
}
function button(prefix: string) {
  return [...host.querySelectorAll('button')].find((b) => b.textContent?.startsWith(prefix))!;
}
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
      <WorldExplorer key="restored" collection={saved} disabled={false} onTravel={travel} />,
    ),
  );
  expect(map().getAttribute('aria-label')).toContain('Position 6, 13');
  act(() => host.querySelector<HTMLButtonElement>('[aria-label="Walk left"]')!.click());
  expect(map().getAttribute('aria-label')).toContain('Position 5, 13');
  expect(document.activeElement).toBe(map());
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
  act(() => root.render(<WorldExplorer collection={saved} disabled onTravel={travel} />));
  key('ArrowRight');
  expect(map().getAttribute('aria-label')).toContain('Position 4, 12');
  act(() =>
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })),
  );
  expect(travel).not.toHaveBeenCalled();
});
