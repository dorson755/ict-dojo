// Downloads Kanto and Johto (251 species). No external code is executed.
// Keep this list in sync with POKEMON_LINES in src/domains/typing/pokemon.ts;
// src/domains/typing/__tests__/pokemon-assets.test.ts verifies the manifest covers it.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../public/pokemon-trails/', import.meta.url));
const species = [
  'bulbasaur',
  'ivysaur',
  'venusaur',
  'charmander',
  'charmeleon',
  'charizard',
  'squirtle',
  'wartortle',
  'blastoise',
  'caterpie',
  'metapod',
  'butterfree',
  'weedle',
  'kakuna',
  'beedrill',
  'pidgey',
  'pidgeotto',
  'pidgeot',
  'rattata',
  'raticate',
  'spearow',
  'fearow',
  'ekans',
  'arbok',
  'pikachu',
  'raichu',
  'sandshrew',
  'sandslash',
  'nidoranf',
  'nidorina',
  'nidoqueen',
  'nidoranm',
  'nidorino',
  'nidoking',
  'clefairy',
  'clefable',
  'vulpix',
  'ninetales',
  'jigglypuff',
  'wigglytuff',
  'zubat',
  'golbat',
  'oddish',
  'gloom',
  'vileplume',
  'paras',
  'parasect',
  'venonat',
  'venomoth',
  'diglett',
  'dugtrio',
  'meowth',
  'persian',
  'psyduck',
  'golduck',
  'mankey',
  'primeape',
  'growlithe',
  'arcanine',
  'poliwag',
  'poliwhirl',
  'poliwrath',
  'abra',
  'kadabra',
  'alakazam',
  'machop',
  'machoke',
  'machamp',
  'bellsprout',
  'weepinbell',
  'victreebel',
  'tentacool',
  'tentacruel',
  'geodude',
  'graveler',
  'golem',
  'ponyta',
  'rapidash',
  'slowpoke',
  'slowbro',
  'magnemite',
  'magneton',
  'farfetchd',
  'doduo',
  'dodrio',
  'seel',
  'dewgong',
  'grimer',
  'muk',
  'shellder',
  'cloyster',
  'gastly',
  'haunter',
  'gengar',
  'onix',
  'drowzee',
  'hypno',
  'krabby',
  'kingler',
  'voltorb',
  'electrode',
  'exeggcute',
  'exeggutor',
  'cubone',
  'marowak',
  'hitmonlee',
  'hitmonchan',
  'lickitung',
  'koffing',
  'weezing',
  'rhyhorn',
  'rhydon',
  'chansey',
  'tangela',
  'kangaskhan',
  'horsea',
  'seadra',
  'goldeen',
  'seaking',
  'staryu',
  'starmie',
  'mrmime',
  'scyther',
  'jynx',
  'electabuzz',
  'magmar',
  'pinsir',
  'tauros',
  'magikarp',
  'gyarados',
  'lapras',
  'ditto',
  'eevee',
  'vaporeon',
  'jolteon',
  'flareon',
  'porygon',
  'omanyte',
  'omastar',
  'kabuto',
  'kabutops',
  'aerodactyl',
  'snorlax',
  'articuno',
  'zapdos',
  'moltres',
  'dratini',
  'dragonair',
  'dragonite',
  'mewtwo',
  'mew',
  ...`chikorita bayleef meganium cyndaquil quilava typhlosion totodile croconaw feraligatr
  sentret furret hoothoot noctowl ledyba ledian spinarak ariados crobat chinchou lanturn
  pichu cleffa igglybuff togepi togetic natu xatu mareep flaaffy ampharos bellossom marill
  azumarill sudowoodo politoed hoppip skiploom jumpluff aipom sunkern sunflora yanma
  wooper quagsire espeon umbreon murkrow slowking misdreavus unown wobbuffet girafarig
  pineco forretress dunsparce gligar steelix snubbull granbull qwilfish scizor shuckle
  heracross sneasel teddiursa ursaring slugma magcargo swinub piloswine corsola remoraid
  octillery delibird mantine skarmory houndour houndoom kingdra phanpy donphan porygon2
  stantler smeargle tyrogue hitmontop smoochum elekid magby miltank blissey raikou entei
  suicune larvitar pupitar tyranitar lugia hooh celebi`.split(/\s+/),
];
// Battle sprite ids follow Pokémon Showdown; PokéSprite names these icons differently.
const ICON_NAMES = {
  nidoranf: 'nidoran-f',
  nidoranm: 'nidoran-m',
  mrmime: 'mr-mime',
  hooh: 'ho-oh',
};
const variants = [
  ['front', 'https://play.pokemonshowdown.com/sprites/gen5', 'png'],
  ['back', 'https://play.pokemonshowdown.com/sprites/gen5-back', 'png'],
  ['animated', 'https://play.pokemonshowdown.com/sprites/gen5ani', 'gif'],
  ['animated-back', 'https://play.pokemonshowdown.com/sprites/gen5ani-back', 'gif'],
  [
    'icons',
    'https://raw.githubusercontent.com/msikma/pokesprite/c5aaa610ff2acdf7fd8e2dccd181bca8be9fcb3e/pokemon-gen8/regular',
    'png',
  ],
];
let previous = [];
try {
  previous = JSON.parse(await readFile(path.join(root, 'manifest.json'), 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const manifest = Array(variants.length * species.length);
const jobs = variants.flatMap(([directory, source, extension]) =>
  species.map((name) => ({ directory, source, extension, name })),
);
for (const [directory] of variants) await mkdir(path.join(root, directory), { recursive: true });
let cursor = 0;
await Promise.all(
  Array.from({ length: 6 }, async () => {
    while (cursor < jobs.length) {
      const index = cursor++;
      const { directory, source, extension, name } = jobs[index];
      const file = `${directory}/${name}.${extension}`;
      const existing = previous.find((entry) => entry.file === file);
      if (existing) {
        const bytes = await readFile(path.join(root, file));
        if (createHash('sha256').update(bytes).digest('hex') !== existing.sha256)
          throw new Error(`Existing asset was modified: ${file}`);
        manifest[index] = existing;
        continue;
      }
      const sourceName = directory === 'icons' ? (ICON_NAMES[name] ?? name) : name;
      const url = `${source}/${sourceName}.${extension}`;
      let response;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
          if (response.ok || response.status === 404) break;
        } catch (error) {
          if (attempt === 2) throw error;
        }
      }
      if (!response?.ok) throw new Error(`${response?.status}: ${url}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      const isPng = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      const isGif = /^GIF8[79]a$/.test(bytes.subarray(0, 6).toString());
      if (!(extension === 'png' ? isPng : isGif) || bytes.length > 1_000_000)
        throw new Error(`Unexpected image content: ${url}`);
      await writeFile(path.join(root, file), bytes);
      manifest[index] = {
        file,
        source: url,
        bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      };
    }
  }),
);
await writeFile(path.join(root, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(
  `Prepared ${manifest.length} Pokémon assets (${manifest.reduce((sum, image) => sum + image.bytes, 0)} bytes).`,
);
