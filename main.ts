// Lantern Tide hand-in: copy the static game and its screenshots to the
// output directory, then write the dossier the judge reads. The dossier
// builder is the kit's own library, vendored unchanged.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
});
writeFileSync(join(out, 'dossier.json'), dossier);
console.log('Lantern Tide handed in: game, screenshots and dossier.json (' + dossier.length + ' bytes) in ' + out);
console.log('Eight species, three spots, twelve casts — may the Old Brass Carp bite.');
