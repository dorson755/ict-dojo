/** @jest-environment jsdom */
import {
  DEFAULT_TRAIL_MUSIC,
  DEFAULT_TRAIL_SOUND,
  readTrailMusic,
  readTrailSound,
  TRAIL_MUSIC_KEY,
  TRAIL_SOUND_KEY,
  TrailAudio,
  writeTrailMusic,
  writeTrailSound,
} from '../trail-audio';
import type { TrailCue, TrailElement } from '../trail-feedback';

function parameter() {
  return {
    setValueAtTime: jest.fn(),
    linearRampToValueAtTime: jest.fn(),
    exponentialRampToValueAtTime: jest.fn(),
  };
}
function oscillator() {
  return {
    type: 'sine',
    frequency: parameter(),
    connect: jest.fn(),
    disconnect: jest.fn(),
    start: jest.fn(),
    stop: jest.fn(),
    onended: null as (() => void) | null,
  };
}
function bufferSource() {
  return {
    buffer: null as unknown,
    loop: false,
    loopStart: 0,
    loopEnd: 0,
    connect: jest.fn(),
    disconnect: jest.fn(),
    start: jest.fn(),
    stop: jest.fn(),
  };
}
const voices: ReturnType<typeof oscillator>[] = [];
const sources: ReturnType<typeof bufferSource>[] = [];
const gains: { gain: ReturnType<typeof parameter> & { value: number } }[] = [];
const context = {
  currentTime: 1,
  state: 'suspended',
  destination: {},
  createGain: jest.fn(() => {
    const node = {
      gain: { ...parameter(), cancelScheduledValues: jest.fn(), value: 1 },
      connect: jest.fn(),
      disconnect: jest.fn(),
    };
    gains.push(node);
    return node;
  }),
  createBufferSource: jest.fn(() => {
    const source = bufferSource();
    sources.push(source);
    return source;
  }),
  decodeAudioData: jest.fn(async (data: ArrayBuffer) => {
    if (!data.byteLength) throw new Error('Undecodable');
    return { duration: 200, size: data.byteLength };
  }),
  createOscillator: jest.fn(() => {
    const voice = oscillator();
    voices.push(voice);
    return voice;
  }),
  resume: jest.fn(async () => {
    context.state = 'running';
  }),
  suspend: jest.fn(async () => {
    context.state = 'suspended';
  }),
  close: jest.fn(async () => {
    context.state = 'closed';
  }),
};
const Audio = jest.fn(() => context);
const original = Object.getOwnPropertyDescriptor(window, 'AudioContext');
beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  voices.length = 0;
  sources.length = 0;
  gains.length = 0;
  context.currentTime = 1;
  context.state = 'suspended';
  Object.defineProperty(window, 'AudioContext', { configurable: true, value: Audio });
});
afterEach(() => {
  jest.restoreAllMocks();
  if (original) Object.defineProperty(window, 'AudioContext', original);
  else Reflect.deleteProperty(window, 'AudioContext');
});
it('defaults to muted, safely restores preferences, and tolerates blocked storage', () => {
  expect(readTrailSound()).toEqual(DEFAULT_TRAIL_SOUND);
  expect(readTrailMusic()).toEqual(DEFAULT_TRAIL_MUSIC);
  writeTrailSound({ enabled: true, volume: 0.4 });
  writeTrailMusic({ enabled: true, volume: 0.4 });
  expect(readTrailSound()).toEqual({ enabled: true, volume: 0.4 });
  expect(readTrailMusic()).toEqual({ enabled: true, volume: 0.4 });
  localStorage.setItem(TRAIL_SOUND_KEY, '{"enabled":true,"volume":9}');
  localStorage.setItem(TRAIL_MUSIC_KEY, '{"enabled":true,"volume":9}');
  expect(readTrailSound().volume).toBe(1);
  expect(readTrailMusic().volume).toBe(1);
  localStorage.setItem(TRAIL_SOUND_KEY, '{"enabled":"true","volume":0.5}');
  localStorage.setItem(TRAIL_MUSIC_KEY, '{"enabled":"true","volume":0.5}');
  expect(readTrailSound()).toEqual(DEFAULT_TRAIL_SOUND);
  expect(readTrailMusic()).toEqual(DEFAULT_TRAIL_MUSIC);
  localStorage.setItem(TRAIL_SOUND_KEY, 'broken json');
  localStorage.setItem(TRAIL_MUSIC_KEY, 'broken json');
  expect(readTrailSound()).toEqual(DEFAULT_TRAIL_SOUND);
  expect(readTrailMusic()).toEqual(DEFAULT_TRAIL_MUSIC);
  jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('Blocked');
  });
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Blocked');
  });
  expect(readTrailSound()).toEqual(DEFAULT_TRAIL_SOUND);
  expect(readTrailMusic()).toEqual(DEFAULT_TRAIL_MUSIC);
  expect(() => writeTrailSound(DEFAULT_TRAIL_SOUND)).not.toThrow();
  expect(() => writeTrailMusic(DEFAULT_TRAIL_MUSIC)).not.toThrow();
});
it('never creates or resumes audio just because preferences were restored', async () => {
  const audio = new TrailAudio();
  audio.play({ cue: 'attack', damage: 28, counter: 0 }, 'leaf');
  expect(await audio.unlock()).toBe(false);
  audio.configure({ enabled: true, volume: 0.35 });
  expect(Audio).not.toHaveBeenCalled();
  audio.play({ cue: 'attack', damage: 28, counter: 0 }, 'leaf');
  expect(voices).toHaveLength(0);
  expect(await audio.unlock()).toBe(true);
  expect(Audio).toHaveBeenCalledTimes(1);
  audio.destroy();
});
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const tracks = (fetcher: jest.Mock) => fetcher.mock.calls.map(([url]) => url as string);
it('falls back to the original synthesized loop only when the battle track cannot load', async () => {
  const fetcher = jest.fn(async () => {
    throw new Error('Offline');
  });
  const audio = new TrailAudio(fetcher);
  audio.configureMusic({ enabled: true, volume: 0.3 });
  expect(await audio.unlock()).toBe(true);
  expect(voices).toHaveLength(0);

  audio.setMusicTrack('route');
  await flush();
  expect(voices).toHaveLength(0);
  expect(sources).toHaveLength(0);

  jest.useFakeTimers();
  try {
    audio.setMusicActive(true);
    await jest.runOnlyPendingTimersAsync();
    expect(voices[0].type).toBe('square');
    expect(voices[0].frequency.setValueAtTime).toHaveBeenCalledWith(659.25, 1.025);
    expect(voices[1].type).toBe('triangle');
    expect(audio.currentMusicTrack).toBe('battle');

    jest.advanceTimersByTime(4000);
    expect(voices.length).toBeGreaterThan(10);

    audio.setMusicActive(false);
    const stoppedCount = voices.length;
    expect(voices.every((voice) => voice.stop.mock.calls.length > 0)).toBe(true);
    jest.advanceTimersByTime(1000);
    expect(voices).toHaveLength(stoppedCount);

    audio.configureMusic({ enabled: false, volume: 0.3 });
    audio.setMusicActive(true);
    await jest.runOnlyPendingTimersAsync();
    jest.advanceTimersByTime(1000);
    expect(voices).toHaveLength(stoppedCount);
  } finally {
    audio.destroy();
    jest.useRealTimers();
  }
});
it('never downloads music while it is off or before a user gesture', async () => {
  const fetcher = jest.fn(async () => new ArrayBuffer(8));
  const audio = new TrailAudio(fetcher);
  audio.setMusicTrack('route');
  audio.configureMusic({ enabled: true, volume: 0.3 });
  await flush();
  expect(fetcher).not.toHaveBeenCalled();
  audio.configureMusic({ enabled: false, volume: 0.3 });
  audio.configure({ enabled: true, volume: 0.3 });
  await audio.unlock();
  await flush();
  expect(fetcher).not.toHaveBeenCalled();
  audio.destroy();
});
it('loops each scene track at its tagged loop points and crossfades between scenes', async () => {
  const fetcher = jest.fn(async () => new ArrayBuffer(8));
  const audio = new TrailAudio(fetcher);
  audio.configureMusic({ enabled: true, volume: 0.3 });
  await audio.unlock();
  audio.setMusicTrack('town');
  await flush();
  await flush();
  expect(tracks(fetcher)).toEqual([
    '/pokemon-trails/music/oldale-town.m4a',
    '/pokemon-trails/music/trainer-battle.m4a',
  ]);
  expect(sources).toHaveLength(1);
  expect(sources[0]).toMatchObject({ loop: true, loopStart: 9.690068, loopEnd: 48.205805 });
  expect(sources[0].start).toHaveBeenCalledWith(1);
  expect(audio.currentMusicTrack).toBe('town');

  audio.setMusicTrack('town');
  await flush();
  expect(sources).toHaveLength(1);

  jest.useFakeTimers();
  try {
    audio.setMusicTrack('battle');
    const townGain = gains.at(-1)!;
    expect(townGain.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, 1.3);
    await jest.advanceTimersByTimeAsync(0);
    expect(sources).toHaveLength(2);
    expect(sources[1]).toMatchObject({ loopStart: 63.683084, loopEnd: 141.500204 });
    expect(tracks(fetcher)).toHaveLength(3);
    expect(tracks(fetcher)[2]).toContain('trainer-victory');
    expect(sources[0].stop).not.toHaveBeenCalled();
    jest.advanceTimersByTime(400);
    expect(sources[0].stop).toHaveBeenCalled();
    expect(audio.currentMusicTrack).toBe('battle');

    // A brief pause, such as the typing input refocusing, keeps the same performance.
    audio.setMusicTrack(null);
    expect(audio.currentMusicTrack).toBeNull();
    audio.setMusicTrack('battle');
    await jest.advanceTimersByTimeAsync(400);
    expect(sources).toHaveLength(2);
    expect(sources[1].stop).not.toHaveBeenCalled();
    expect(audio.currentMusicTrack).toBe('battle');
  } finally {
    audio.destroy();
    jest.useRealTimers();
  }
  expect(sources[1].stop).toHaveBeenCalled();
});
it('prefers Opus when supported and falls back to AAC when a file cannot be decoded', async () => {
  jest.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('probably');
  const fetcher = jest.fn(async (url: string) => new ArrayBuffer(url.endsWith('.opus') ? 0 : 8));
  const audio = new TrailAudio(fetcher);
  audio.configureMusic({ enabled: true, volume: 0.3 });
  await audio.unlock();
  audio.setMusicTrack('victory');
  await flush();
  await flush();
  expect(tracks(fetcher)).toEqual([
    '/pokemon-trails/music/trainer-victory.opus',
    '/pokemon-trails/music/trainer-victory.m4a',
  ]);
  expect(sources).toHaveLength(1);
  expect(sources[0]).toMatchObject({ loopStart: 16.156848, loopEnd: 30.316009 });
  audio.destroy();
});
it('silences music while paused and resumes the chosen scene on the next unlock', async () => {
  const fetcher = jest.fn(async () => new ArrayBuffer(8));
  const audio = new TrailAudio(fetcher);
  audio.configureMusic({ enabled: true, volume: 0.3 });
  await audio.unlock();
  audio.setMusicTrack('route');
  await flush();
  audio.pause();
  expect(sources[0].stop).toHaveBeenCalled();
  expect(audio.currentMusicTrack).toBeNull();
  await audio.unlock();
  await flush();
  expect(sources).toHaveLength(2);
  expect(audio.currentMusicTrack).toBe('route');
  audio.destroy();
});
it('plays distinct elemental attacks and a delayed counterattack with bounded voices', async () => {
  const audio = new TrailAudio();
  audio.configure({ enabled: true, volume: 0.5 });
  await audio.unlock();
  for (const element of ['leaf', 'ember', 'bubble', 'spark'] as TrailElement[])
    audio.play({ cue: 'attack', damage: 20, counter: 6 }, element);
  expect(voices).toHaveLength(8);
  expect(voices[1].start).toHaveBeenCalledWith(1.42);
  expect(voices[0].frequency.setValueAtTime).toHaveBeenCalledWith(420, 1);
  expect(voices[2].frequency.setValueAtTime).toHaveBeenCalledWith(180, 1);
  expect(voices[4].frequency.setValueAtTime).toHaveBeenCalledWith(240, 1);
  expect(voices[6].frequency.setValueAtTime).toHaveBeenCalledWith(740, 1);
  for (let i = 0; i < 100; i++) audio.play({ cue: 'attack', damage: 20, counter: 6 }, 'spark');
  expect(voices).toHaveLength(12);
  voices[0].onended?.();
  expect(voices[0].disconnect).toHaveBeenCalled();
  audio.destroy();
});
it('throttles repeated typo and word sounds, and supports all non-attack cues', async () => {
  const audio = new TrailAudio();
  audio.configure({ enabled: true, volume: 0.5 });
  await audio.unlock();
  for (let i = 0; i < 20; i++) audio.play({ cue: 'mistake', damage: 0, counter: 0 }, 'leaf');
  expect(voices).toHaveLength(1);
  for (const cue of ['word', 'guard', 'capture', 'retry', 'escape'] as TrailCue[]) {
    context.currentTime += 1;
    audio.play({ cue, damage: 0, counter: 0 }, 'leaf');
  }
  expect(voices).toHaveLength(9);
  audio.destroy();
});
it('stops scheduled sounds on mute, volume zero, blur, and teardown without replaying them', async () => {
  const audio = new TrailAudio();
  audio.configure({ enabled: true, volume: 0.5 });
  await audio.unlock();
  audio.play({ cue: 'capture', damage: 0, counter: 0 }, 'bubble');
  expect(voices).toHaveLength(4);
  audio.configure({ enabled: false, volume: 0.5 });
  for (const voice of voices) expect(voice.stop).toHaveBeenCalledTimes(2);
  audio.play({ cue: 'attack', damage: 20, counter: 0 }, 'bubble');
  expect(voices).toHaveLength(4);
  audio.configure({ enabled: true, volume: 0 });
  audio.play({ cue: 'attack', damage: 20, counter: 0 }, 'bubble');
  expect(voices).toHaveLength(4);
  audio.pause();
  expect(context.suspend).toHaveBeenCalled();
  audio.destroy();
  expect(context.close).toHaveBeenCalledTimes(1);
  expect(await audio.unlock()).toBe(false);
});
it('fails silently when browser audio is missing or cannot start', async () => {
  Object.defineProperty(window, 'AudioContext', { configurable: true, value: undefined });
  const audio = new TrailAudio();
  audio.configure({ enabled: true, volume: 0.5 });
  expect(await audio.unlock()).toBe(false);
  expect(() => audio.play({ cue: 'attack', damage: 20, counter: 0 }, 'ember')).not.toThrow();
  Object.defineProperty(window, 'AudioContext', {
    configurable: true,
    value: jest.fn(() => {
      throw new Error('Unavailable');
    }),
  });
  expect(await audio.unlock()).toBe(false);
  audio.destroy();
});
it('does not let an audio-device failure escape into the typing input handler', async () => {
  const audio = new TrailAudio();
  audio.configure({ enabled: true, volume: 0.5 });
  await audio.unlock();
  context.createOscillator.mockImplementationOnce(() => {
    throw new Error('Device lost');
  });
  expect(() => audio.play({ cue: 'attack', damage: 20, counter: 6 }, 'spark')).not.toThrow();
  audio.destroy();
});
