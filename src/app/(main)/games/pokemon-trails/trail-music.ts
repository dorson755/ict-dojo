export type TrailMusicTrack = 'route' | 'town' | 'battle' | 'victory';
export type TrailMusicFormat = 'opus' | 'm4a';

/** Loop points in seconds, from each source's LOOPSTART/LOOPLENGTH tags, with measured corrections recorded in music/manifest.json. */
export const TRAIL_MUSIC: Record<
  TrailMusicTrack,
  { title: string; slug: string; loopStart: number; loopEnd: number }
> = {
  route: { title: 'Route 101', slug: 'route-101', loopStart: 26.178844, loopEnd: 59.963719 },
  town: { title: 'Oldale Town', slug: 'oldale-town', loopStart: 9.690068, loopEnd: 48.205805 },
  battle: {
    title: 'Battle! (Trainer Battle)',
    slug: 'trainer-battle',
    loopStart: 63.683084,
    loopEnd: 141.500204,
  },
  victory: {
    title: 'Victory! (Trainer Battle)',
    slug: 'trainer-victory',
    loopStart: 16.156848,
    loopEnd: 30.316009,
  },
};

export function trailMusicUrl(track: TrailMusicTrack, format: TrailMusicFormat) {
  return `/pokemon-trails/music/${TRAIL_MUSIC[track].slug}.${format}`;
}

/** Base camp's lawn and house use the town theme; the rest of the map uses the route theme. */
export function trailMusicScene(x: number, y: number): 'town' | 'route' {
  return x <= 6 && y >= 10 && y <= 14 ? 'town' : 'route';
}
