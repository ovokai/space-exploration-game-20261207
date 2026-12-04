// Starfall Survey — entry program (Node 22, standard library only).
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from
// vendor/makefun-game.ts, exactly as the kit requires.
//
// Run from the repository root:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The output directory itself is never deleted — only its contents are
// cleared — and every copied file and directory is made writable, so a
// second run over the first succeeds and writes identical bytes.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The caps the bounty's gate hands buildDossier (see RULES.txt / gate.json).
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/* Clear the output directory's contents without removing the directory itself. */
function clearOutputContents(dir) {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

/* Copy one tree, entries in sorted order so the copy is deterministic. */
function copyTreeSorted(source, target) {
  mkdirSync(target, { recursive: true });
  for (const entry of readdirSync(source).sort()) {
    cpSync(join(source, entry), join(target, entry), { recursive: true });
  }
}

/* Make every file and directory under a tree writable (owner write bit). */
function makeTreeWritable(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      makeTreeWritable(path);
      chmodSync(path, 0o755);
    } else if (entry.isFile()) {
      chmodSync(path, 0o644);
    }
  }
}

/* Fail fast with a readable message when the entry is missing its parts. */
function requireEntryDir(name) {
  const path = join(REPO_ROOT, name);
  if (!existsSync(path)) {
    throw new Error('main.ts: missing ./' + name + '/ next to main.ts — nothing to hand in');
  }
  return path;
}

clearOutputContents(OUTPUT_DIR);
copyTreeSorted(requireEntryDir('game'), join(OUTPUT_DIR, 'game'));
copyTreeSorted(requireEntryDir('screenshots'), join(OUTPUT_DIR, 'screenshots'));
makeTreeWritable(join(OUTPUT_DIR, 'game'));
makeTreeWritable(join(OUTPUT_DIR, 'screenshots'));

const dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
chmodSync(join(OUTPUT_DIR, 'dossier.json'), 0o644);

console.log('wrote ' + OUTPUT_DIR + '/dossier.json (' + dossier.length + ' bytes)');
