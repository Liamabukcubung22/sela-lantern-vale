// main.ts — entrypoint: copies game/ and screenshots/ to the output
// directory and writes dossier.json via the kit's buildDossier.
// Runs twice in a fresh container with no network; both runs must be
// byte-identical, so copying is sorted and nothing embeds timestamps.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(output, { recursive: true });
cpSync(join(root, 'game'), join(output, 'game'), { recursive: true });
cpSync(join(root, 'screenshots'), join(output, 'screenshots'), { recursive: true });

const dossier = buildDossier(root, {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
});
writeFileSync(join(output, 'dossier.json'), dossier);
console.log(`dossier.json: ${dossier.length} bytes`);
