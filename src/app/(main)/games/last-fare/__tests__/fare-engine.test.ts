import { createFareGame, GORE_LAYOUT } from '../fare-engine';
import type { FareRun } from '@/domains/typing/last-fare';

const LANES = [250, 320, 390];

it('steers with typing, keeps gore opt-in, clears it immediately, and cleans up', () => {
  let now = 0;
  let callback: FrameRequestCallback = () => {};
  let status: FareRun;
  const fills: { color: string; w: number; h: number }[] = [];
  const draws: { src: string; sx: number; sy: number }[] = [];
  const moves: { x: number; y: number }[] = [];
  const context = new Proxy(
    { fillStyle: '' },
    {
      get: (target, key) =>
        key === 'fillStyle'
          ? target.fillStyle
          : key === 'fillRect'
            ? (_x: number, _y: number, w: number, h: number) =>
                fills.push({ color: target.fillStyle, w, h })
            : key === 'drawImage'
              ? (image: { src: string }, sx: number, sy: number) =>
                  draws.push({ src: image.src, sx, sy })
              : key === 'translate'
                ? (x: number, y: number) => moves.push({ x, y })
                : () => {},
      set: (target, key, value) => {
        if (key === 'fillStyle') target.fillStyle = value;
        return true;
      },
    },
  );
  const canvas = { getContext: () => context };
  const images: { onload: (() => void) | null; onerror: (() => void) | null }[] = [];
  const descriptors = new Map<string, PropertyDescriptor | undefined>();
  const install = (name: string, value: unknown) => {
    descriptors.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, value, writable: true });
  };
  install('requestAnimationFrame', (cb: FrameRequestCallback) => {
    callback = cb;
    return 5;
  });
  const cancel = jest.fn();
  install('cancelAnimationFrame', cancel);
  install(
    'Image',
    class {
      complete = true;
      naturalWidth = 320;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      private path = '';
      constructor() {
        images.push(this);
      }
      get src() {
        return this.path;
      }
      set src(value: string) {
        this.path = value;
        this.onload?.();
      }
    },
  );
  const clock = jest.spyOn(performance, 'now').mockImplementation(() => now);
  const ready = jest.fn();
  const artError = jest.fn();
  const frames = (ms: number) => {
    for (let t = 0; t < ms; t += 16) {
      now += 16;
      callback(now);
    }
  };
  const goreDraws = () => draws.filter((d) => d.src.endsWith('gore.png'));
  const cab = () => moves.filter((m) => m.y === 306).at(-1)!.x;
  try {
    const game = createFareGame(
      canvas as unknown as HTMLCanvasElement,
      'rookie',
      1,
      (value) => {
        status = value;
      },
      ready,
      artError,
    );
    expect(images).toHaveLength(3);
    expect(ready).toHaveBeenCalledTimes(1);
    expect(artError).not.toHaveBeenCalled();
    expect(status!.paused).toBe(true);
    now = 1000;
    callback(now);
    expect(status!.elapsed).toBe(0);
    game.pause(false);
    now += 500;
    callback(now);
    expect(status!.elapsed).toBe(500);
    const complete = () => {
      for (const key of status!.task.prompt.slice(status!.cursor)) game.typeKey(key);
    };

    // Swerve: the wreck sits in the cab's lane and typing drifts the cab toward the gap.
    const swerve = status!.task;
    expect(swerve.action).toBe('swerve');
    draws.length = 0;
    frames(32);
    expect(draws.some((d) => d.src.endsWith('sprites.png') && d.sx === 32)).toBe(true);
    for (const key of swerve.prompt.slice(0, Math.ceil(swerve.prompt.length / 2)))
      game.typeKey(key);
    frames(600);
    const from = LANES[swerve.from];
    const to = LANES[swerve.lane];
    expect(Math.abs(cab() - from)).toBeGreaterThan(5);
    expect(Math.abs(cab() - to)).toBeLessThan(Math.abs(from - to));
    complete();
    frames(800);
    expect(Math.abs(cab() - to)).toBeLessThan(3);
    expect(status!.nearMisses).toBe(1);

    // Ram with gore off: whole zombies tumble away with gold sparks, no gore atlas.
    fills.length = 0;
    draws.length = 0;
    complete();
    frames(200);
    expect(fills.some((p) => p.color === '#f6bd46' && p.w === 3 && p.h === 3)).toBe(true);
    expect(goreDraws()).toHaveLength(0);

    game.setGore(true);
    complete();
    complete(); // Swerve and pickup.
    frames(1500);
    expect(status!.task.action).toBe('ram');
    draws.length = 0;
    complete(); // Ram with gore on.
    const { blast, parts, stains } = GORE_LAYOUT;
    // Hit-stop holds the picture for a moment while the shift clock keeps running.
    const elapsed = status!.elapsed;
    frames(128);
    expect(status!.elapsed).toBeGreaterThan(elapsed);
    frames(300);
    expect(goreDraws().some((d) => d.sy === blast.y)).toBe(true);
    expect(goreDraws().some((d) => d.sy === parts.y && d.sx >= parts.x)).toBe(true);
    // Severed limbs and stains stay on the road after landing.
    frames(2500);
    draws.length = 0;
    frames(16);
    expect(goreDraws().some((d) => d.sy === stains.y)).toBe(true);
    expect(goreDraws().some((d) => d.sy === parts.y)).toBe(true);

    draws.length = 0;
    game.setGore(false);
    frames(32);
    expect(goreDraws()).toHaveLength(0);

    game.pause(true);
    const pausedAt = status!.elapsed;
    now += 50_000;
    callback(now);
    expect(status!.elapsed).toBe(pausedAt);
    game.setReducedMotion(true);
    game.destroy();
    expect(cancel).toHaveBeenCalledWith(5);
    for (const image of images) expect(image.onload).toBeNull();
  } finally {
    clock.mockRestore();
    for (const [key, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
