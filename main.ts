// Lantern Tide entry packager: copies game/ and screenshots/ into the output
// directory and writes dossier.json via the kit's buildDossier. Refuses with
// a readable report instead of a stack trace when the entry is malformed.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function refuse(reason: string): never {
  console.error(`Lantern Tide packager refused: ${reason}`);
  console.error('Fix the entry and run again; nothing was written.');
  process.exit(1);
}

for (const required of ['game/index.html', 'screenshots']) {
  if (!existsSync(join(here, required))) refuse(`missing ${required}`);
}
const shots = readdirSync(join(here, 'screenshots')).filter((n) => !n.startsWith('.'));
if (shots.length < 3 || shots.length > CAPS.screenshots.max) {
  refuse(`screenshots/ holds ${shots.length} files, need 3 or 4`);
}
for (const name of shots) {
  const size = statSync(join(here, 'screenshots', name)).size;
  if (size > CAPS.screenshots.max_bytes) refuse(`screenshots/${name} is ${size} bytes, over ${CAPS.screenshots.max_bytes}`);
}

let dossier: Uint8Array;
try {
  dossier = buildDossier(here, CAPS);
} catch (err) {
  if (err instanceof DossierError) refuse(err.message);
  throw err;
}

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`Lantern Tide packaged to ${outDir}: game/, screenshots/ (${shots.join(', ')}), dossier.json (${dossier.length} bytes). Tight lines.`);
