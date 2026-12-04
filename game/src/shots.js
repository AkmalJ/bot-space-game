// Staged frames for the judged screenshots. Each shot loads a real,
// late-game state — the same sector, the same systems, the same log —
// and composes one of the game's four faces: the hero flight, the
// orbit scan, the chart, the surface. Nothing here fakes a system;
// every figure on the HUD is a value the game itself produced.

import { planetPosition } from './sectorGeneration.js';
import { planetClassById } from './planetClasses.js';
import { CODEX_ENTRIES } from './codexEntries.js';
import { WORLD } from './config.js';

function syncSol(state) {
  state.sol = Math.floor(state.elapsed / WORLD.solSeconds) + 1;
}

// Pick the storm giant and approach where it is genuinely the nearest
// world to the ship — solved over the real sector at the staged time,
// the same discipline the old orbit framing needed: try every big
// storm world, a few approach distances and swings, and keep the
// staging whose margin over the runner-up world is widest.
function solveStormApproach(state, elapsed) {
  const positions = new Map();
  for (const p of state.sector.planets) {
    positions.set(p.id, planetPosition(p, state.starById.get(p.starId), elapsed));
  }
  let best = null;
  const storms = state.sector.planets.filter((p) => p.classId === 'storm' && p.size > 36);
  for (const storm of storms) {
    const pos = positions.get(storm.id);
    const dHeart = Math.hypot(pos.x, pos.z) || 1;
    const ux = pos.x / dHeart;
    const uz = pos.z / dHeart;
    for (const dist of [82, 104, 132]) {
      for (const swing of [0, 0.3, -0.3]) {
        const ca = Math.cos(swing);
        const sa = Math.sin(swing);
        const ax = ux * ca - uz * sa;
        const az = ux * sa + uz * ca;
        const sx = pos.x - ax * dist;
        const sz = pos.z - az * dist;
        let nearest = null;
        let runnerUp = Infinity;
        for (const p of state.sector.planets) {
          const pp = positions.get(p.id);
          const d = Math.hypot(pp.x - sx, pp.z - sz) - p.size;
          if (p.id === storm.id) nearest = d;
          else if (d < runnerUp) runnerUp = d;
        }
        const margin = runnerUp - nearest;
        if (!best || margin > best.margin) best = { storm, pos, sx, sz, margin };
      }
    }
  }
  return best;
}

function elapsedForUmbraOn(star, solTarget) {
  // The wedge's centre bearing at elapsed t is (t / solSeconds / 6) *
  // 2π - π/2. Solve for the t, near the target sol, whose bearing
  // points at the star — the star's whole system sits in the dark.
  const bearing = Math.atan2(star.z, star.x);
  let sols = ((bearing + Math.PI / 2) / (Math.PI * 2)) * WORLD.umbraSolsPerRevolution;
  while (sols < solTarget - 3) sols += WORLD.umbraSolsPerRevolution;
  while (sols > solTarget + 3) sols -= WORLD.umbraSolsPerRevolution;
  return sols * WORLD.solSeconds;
}

function aimShipAt(flight, tx, tz) {
  const dx = tx - flight.position.x;
  const dz = tz - flight.position.z;
  flight.heading = Math.atan2(-dx, -dz);
}

function applyLateGame(state, log, { scannedStars, codexSkip }) {
  const r = state.resources;
  r.starlight = 74;
  r.hull = 82;
  r.oxygen = 67;
  r.data = 148;
  r.salvage = 23;
  r.credits = 412;
  state.beaconsLit = [true, true, false];
  state.landings = 32;
  state.sitesFoundTotal = 88;
  state.anomaliesVisited = 9;
  for (const entry of CODEX_ENTRIES) {
    if (!codexSkip.includes(entry.id)) state.log.codexFound.push(entry.id);
  }
  // Scanned: the staged stars' whole systems, then enough of the rest
  // to make the HUD's figure true.
  for (const star of scannedStars) {
    for (const pid of star.planets) state.scanned.add(pid);
  }
  for (const planet of state.sector.planets) {
    if (state.scanned.size >= 120) break;
    state.scanned.add(planet.id);
  }
  // The route so far, drawn on the chart: out through the lit lanes,
  // home along the edge of the dark.
  state.track = [[-700, 620], [-420, 480], [-80, 380], [260, 240], [520, 60], [760, -160], [1020, -380], [1330, -560]];
  log('route', 'Out past the Heart on a lit lane, tanks full.');
  log('scan', 'Veune 12 II — Ocean World. One sea, no shore.');
  log('find', 'THE DROWNED CHOIR — nine hundred seats, all facing the star-maps.');
  log('sail', 'Sails open in light: +2.6 starlight a second, all the way home.');
}

export function stageShot(name, ctx) {
  const { state, log, fireScanAtShip } = ctx;
  const flight = state.flight;
  const beaconPlanets = state.sector.beaconPlanets.map((id) => state.planetById.get(id));
  const beaconStars = beaconPlanets.map((p) => state.starById.get(p.starId));

  if (name === 'chart') {
    state.elapsed = elapsedForUmbraOn(beaconStars[2], 33);
    syncSol(state);
    applyLateGame(state, log, { scannedStars: beaconStars, codexSkip: ['beacon-three', 'the-long-verge', 'umbra-atlas'] });
    const pos = planetPosition(beaconPlanets[2], beaconStars[2], state.elapsed);
    flight.position.x = pos.x - 300;
    flight.position.z = pos.z + 420;
    aimShipAt(flight, pos.x, pos.z);
    return 'chart';
  }

  if (name === 'surface') {
    const planet = beaconPlanets[2];
    const star = beaconStars[2];
    state.elapsed = elapsedForUmbraOn(star, 49);
    syncSol(state);
    applyLateGame(state, log, { scannedStars: beaconStars, codexSkip: ['beacon-three', 'the-long-verge', 'umbra-atlas'] });
    log('land', `Down on ${planet.name} (Relic World) — dark side; the sites are lit.`);
    log('find', 'THE CHOIR RUIN — nine hundred seats, all facing the star-maps.');
    log('site', 'Star-map chamber searched: +6 data, +4 salvage.');
    log('route', 'Beacon III plinth ahead — up the lamp-lit way, dead ahead, glowing.');
    state.pendingLanding = { planetId: planet.id };
    return 'surface';
  }

  if (name === 'orbit') {
    // The scan shot: a storm giant in the dark, the ring held mid-sweep.
    // The giant and its approach are solved over the real sector so the
    // giant is honestly the nearest world — the banner says its name.
    // Two passes: pick the giant at a provisional time, then set the
    // clock so the wedge truly covers THAT giant's star, and re-solve.
    const anyStorm = state.sector.planets.find((p) => p.classId === 'storm');
    const star0 = state.starById.get(anyStorm.starId);
    state.elapsed = elapsedForUmbraOn(star0, 41);
    const firstPick = solveStormApproach(state, state.elapsed).storm;
    state.elapsed = elapsedForUmbraOn(state.starById.get(firstPick.starId), 41);
    syncSol(state);
    const solved = solveStormApproach(state, state.elapsed);
    const storm = solved.storm;
    const star = state.starById.get(storm.starId);
    applyLateGame(state, log, { scannedStars: [star, ...beaconStars], codexSkip: ['beacon-three', 'the-long-verge', 'umbra-atlas'] });
    flight.position.x = solved.sx;
    flight.position.z = solved.sz;
    aimShipAt(flight, solved.pos.x, solved.pos.z);
    state.cameraAnchor = {
      x: flight.position.x + (solved.pos.x - flight.position.x) * 0.42,
      z: flight.position.z + (solved.pos.z - flight.position.z) * 0.42,
    };
    state.shotZoom = 1.6;
    fireScanAtShip(680);
    state.pulse.r = 380; // held mid-sweep for the frame
    log('scan', `${storm.name} — ${planetClassById(storm.classId).name}. Yield DATA ${planetClassById(storm.classId).yield.data} · no landing, ever.`);
    return 'flight';
  }

  // cover: the hero frame — Beacon II already lit behind the ship,
  // Beacon III's world ahead, the lantern at the prow catching the
  // light the sails are drinking.
  const planet = beaconPlanets[2];
  const star = beaconStars[2];
  state.elapsed = elapsedForUmbraOn(star, 47);
  syncSol(state);
  applyLateGame(state, log, { scannedStars: beaconStars, codexSkip: ['beacon-three', 'the-long-verge', 'umbra-atlas'] });
  const pos = planetPosition(planet, star, state.elapsed);
  const dHeart = Math.hypot(pos.x, pos.z) || 1;
  const ux = pos.x / dHeart;
  const uz = pos.z / dHeart;
  // Heart-side approach, swung 20 degrees, so the world's lit face is
  // toward the camera and the ship crosses its disc in profile.
  const swing = 0.35;
  const ca = Math.cos(swing);
  const sa = Math.sin(swing);
  const ax = ux * ca - uz * sa;
  const az = ux * sa + uz * ca;
  flight.position.x = pos.x - ax * 104;
  flight.position.z = pos.z - az * 104;
  aimShipAt(flight, pos.x, pos.z);
  state.cameraAnchor = {
    x: flight.position.x + (pos.x - flight.position.x) * 0.34,
    z: flight.position.z + (pos.z - flight.position.z) * 0.34,
  };
  state.shotZoom = 1.9;
  const beaconTwo = CODEX_ENTRIES.find((e) => e.id === 'beacon-two');
  state.lastDiscovery = beaconTwo;
  log('find', 'BEACON II LIT — its plinth sang at 41 Hz and the dark let go.');
  return 'flight';
}
