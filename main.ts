// Umbra Verge — hand-in program for the make.fun space exploration bounty.
//
// The game itself is the game/ folder beside this file: plain static files
// (an index.html and its ES modules — Three.js 3D flight and 3D planetary
// surfaces with a vendored three.module.min.js, plus a hand-drawn 2D star
// chart) that a desktop browser opens offline. This program's one job is to hand that
// game in exactly as the kit requires: copy game/ and screenshots/ into
// the output directory and write dossier.json there with the kit's own
// buildDossier, under the competition's caps. It never deletes the output
// directory itself (in the grader that directory is a mount point), never
// touches the network, and writes byte-identical output on every run —
// the harness runs it twice and compares.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The harness runs this program twice into the same output directory, and
// the first run's copies inherit the repo's read-only modes — so before
// copying, clear the previous run's contents (never the output directory
// itself: in the grader it is a mount point) and make anything that stays
// writable. Run two then writes exactly the bytes run one wrote.
function makeWritableTree(dir: string) {
  // Deleting a file needs write access to its parent directory, so the
  // whole copied tree is chmodded top-down before anything is removed.
  chmodSync(dir, 0o755);
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) makeWritableTree(p);
    else chmodSync(p, 0o644);
  }
}

function clearContents(dir: string) {
  if (!existsSync(dir)) return;
  makeWritableTree(dir);
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

mkdirSync(out, { recursive: true });
clearContents(join(out, 'game'));
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
clearContents(join(out, 'screenshots'));
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The caps from the competition's gate: at most 4 screenshots of at most
// 256 KiB each, at most 993 entries and 48 MiB under game/, and the
// dossier's source text capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  const dossierPath = join(out, 'dossier.json');
  if (existsSync(dossierPath)) chmodSync(dossierPath, 0o644);
  writeFileSync(dossierPath, dossier);
} catch (err) {
  // buildDossier names the first refusal it meets; a local run is where
  // that message can be read and fixed before submitting.
  console.error(`main.ts: no dossier.json written: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
}
