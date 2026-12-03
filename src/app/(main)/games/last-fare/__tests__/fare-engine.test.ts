import { createFareGame } from '../fare-engine';
import type { FareRun } from '@/domains/typing/last-fare';

it('starts paused, renders gore only on opt-in, clears it immediately, and cleans up', () => {
  let now = 0;
  let callback: FrameRequestCallback = () => {};
  let status: FareRun;
  const fills: { color: string; w: number; h: number }[] = [];
  const context = new Proxy(
    { fillStyle: '' },
    {
      get: (target, key) =>
        key === 'fillStyle'
          ? target.fillStyle
          : key === 'fillRect'
            ? (_x: number, _y: number, w: number, h: number) =>
                fills.push({ color: target.fillStyle, w, h })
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
      constructor() {
        images.push(this);
      }
      set src(_value: string) {
        this.onload?.();
      }
    },
  );
  const clock = jest.spyOn(performance, 'now').mockImplementation(() => now);
  const ready = jest.fn();
  const artError = jest.fn();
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
      for (const key of status!.task.prompt) game.typeKey(key);
    };
    complete(); // Swerve.
    fills.length = 0;
    complete(); // Ram with gore off.
    expect(fills.some((p) => p.color === '#f6bd46' && p.w === 3 && p.h === 3)).toBe(true);
    expect(fills.some((p) => p.color === '#a82945' || (p.w === 5 && p.h === 9))).toBe(false);
    game.setGore(true);
    complete();
    complete(); // Pickup and boost.
    fills.length = 0;
    complete(); // Ram with gore on.
    expect(fills.some((p) => p.color === '#a82945')).toBe(true);
    expect(fills.some((p) => p.w === 5 && p.h === 9)).toBe(true);
    fills.length = 0;
    game.setGore(false);
    expect(fills.some((p) => p.color === '#a82945' || (p.w === 5 && p.h === 9))).toBe(false);
    game.pause(true);
    const elapsed = status!.elapsed;
    now += 50_000;
    callback(now);
    expect(status!.elapsed).toBe(elapsed);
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
