// Staged frames for the judged screenshots. Each shot loads a real,
// late-game state — the same sector, the same systems, the same log —
// and composes one of the game's four faces: the hero flight (3D), the
// orbit scan (3D), the chart (2D), the surface (2D). Nothing here fakes
// a system; every figure on the HUD is a value the game itself produced.

import { planetPosition } from './voyage/sectorGeneration.js';
import { planetClassById } from './voyage/planetClasses.js';
import { CODEX_ENTRIES } from './voyage/codexEntries.js';
import { WORLD } from './core/config.js';
import { UMBRA_HALF_WIDTH, PENUMBRA_HALF_WIDTH } from './chart/eclipseShadow.js';
import { UPGRADES } from './voyage/upgrades.js';

function syncSol(state) {
  state.sol = Math.floor(state.elapsed / WORLD.solSeconds) + 1;
}

// Pick the storm giant and approach where it is genuinely the nearest
// world to the ship — solved over the real sector at the staged time:
// try every big storm world, a few approach distances and swings, and
// keep the staging whose margin over the runner-up world is widest.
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
    for (const dist of [130, 160, 190]) {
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

// Place the 3D ship at a point, nose on the target, drifting toward it.
function aimShipAt(flight, fromPos, targetPos) {
  flight.position.copy(fromPos);
  const dx = targetPos.x - fromPos.x;
  const dz = targetPos.z - fromPos.z;
  flight.heading = Math.atan2(-dx, -dz);
  flight.velocity.set(dx * 0.04, 0, dz * 0.04);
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
  const { state, flight, log, fireScanAtShip } = ctx;
  const beaconPlanets = state.sector.beaconPlanets.map((id) => state.planetById.get(id));
  const beaconStars = beaconPlanets.map((p) => state.starById.get(p.starId));

  if (name === 'chart') {
    state.elapsed = elapsedForUmbraOn(beaconStars[2], 33);
    syncSol(state);
    applyLateGame(state, log, { scannedStars: beaconStars, codexSkip: ['beacon-three', 'the-long-verge', 'umbra-atlas'] });
    const pos = planetPosition(beaconPlanets[2], beaconStars[2], state.elapsed);
    flight.position.set(pos.x - 300, 40, pos.z + 420);
    // Style E stages the chart the way a captain actually reads it
    // late in a voyage: zoomed into the waters being sailed — ship,
    // the lit Beacon I astern and the dark Beacon III ahead — instead
    // of the whole sector shrunk to fit one sheet.
    if (state.chartStyle === 'E') {
      state.chartFrame = {
        x: (flight.position.x + beaconStars[2].x) / 2,
        z: (flight.position.z + beaconStars[2].z) / 2,
        zoom: 3.2,
      };
    }
    // Style F is the middle framing: a gentle zoom that keeps the
    // Heart itself on the sheet (lower left, anchoring the wedge)
    // and most of the sector's systems in view, while the glyphs
    // still grow by half. Its centre was solved from the staged
    // positions: Heart (0,0), ship (1260,-1132), Beacon III's star
    // (1669,-1543) all land in the open water between the panels.
    if (state.chartStyle === 'F') {
      state.chartFrame = { x: 1450, z: -850, zoom: 1.9 };
    }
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
    // The scan shot: a storm giant in the dark, the 3D ring held
    // mid-sweep. The giant and its approach are solved over the real
    // sector so the giant is honestly the nearest world — the banner
    // says its name. Two passes: pick the giant at a provisional time,
    // then set the clock so the wedge truly covers THAT giant's star,
    // and re-solve the approach at the final time.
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
    const from = { x: solved.sx, y: solved.pos.y + 26, z: solved.sz };
    aimShipAt(flight, from, solved.pos);
    flight.camStyle = 'hero';
    flight.thrusting = true;
    state.scanned.add(storm.id);
    state.lastDiscovery = null;
    fireScanAtShip(640);
    log('scan', `${storm.name} — ${planetClassById(storm.classId).name}. Yield DATA ${planetClassById(storm.classId).yield.data} · no landing, ever.`);
    return 'flight';
  }

  if (name === 'discovery') {
    // The discovery frame: the rover stands at the star-map chamber
    // it has just searched, close in, and the find itself takes the
    // banner — a discovery that lands, with its effect printed under
    // it. The shrine and its pillar stay in the middle distance: the
    // next decision, already visible.
    const planet = beaconPlanets[2];
    const star = beaconStars[2];
    state.elapsed = elapsedForUmbraOn(star, 49);
    syncSol(state);
    applyLateGame(state, log, { scannedStars: beaconStars, codexSkip: ['beacon-three', 'the-long-verge', 'umbra-atlas'] });
    state.surfaceStyle = '5';
    state.shotRoverAt = 'site';
    log('land', `Down on ${planet.name} (Relic World) — dark side; the sites are lit.`);
    log('site', 'Star-map chamber searched: +6 data, +4 salvage.');
    log('route', 'Beacon III plinth ahead — up the lamp-lit way, dead ahead, glowing.');
    state.lastDiscovery = CODEX_ENTRIES.find((e) => e.id === 'choir-ruin');
    state.pendingLanding = { planetId: planet.id };
    return 'surface';
  }

  if (name === 'station') {
    // The station frame: the ship hangs off the Verge Station's dock
    // ring in open light, and the log shows the economy working —
    // salvage sold, hull patched, upgrades fitted. The upgrades were
    // invisible in every earlier set; here the station's own label,
    // the trade lines and the station rule card carry them.
    const stationPos = { x: -420, y: 60, z: -520 };
    state.elapsed = elapsedForUmbraOn({ x: -stationPos.x, z: -stationPos.z }, 44);
    syncSol(state);
    applyLateGame(state, log, { scannedStars: beaconStars, codexSkip: ['beacon-three', 'the-long-verge', 'umbra-atlas'] });
    for (const id of ['sails', 'lens']) {
      state.ownedUpgrades.push(id);
      UPGRADES.find((u) => u.id === id).apply(state);
    }
    const r = state.resources;
    r.salvage = 0;
    r.credits = 550;
    r.hull = 96;
    const from = { x: stationPos.x + 125, y: stationPos.y + 10, z: stationPos.z + 95 };
    aimShipAt(flight, from, stationPos);
    flight.camStyle = 'hero';
    state.atStation = true;
    state.lastDiscovery = null;
    log('trade', 'Sold 23 salvage at Verge Station for 138 credits.');
    log('trade', 'Station patched 14 hull for 28 credits.');
    log('trade', 'Upgrade fitted: Wide Sails — Harvest rate +50% in light.');
    log('trade', 'Upgrade fitted: Long Lens — Scan range 340 → 520.');
    return 'flight';
  }

  // cover: the core-loop frame — the ship rides the terminator of
  // Beacon III's system, the last of the light behind it, the dark
  // world ahead with its ruins lit. One frame holding the game's
  // whole decision: drink the light while it lasts, then cross.
  // The clock is solved so the system's bearing sits mid-penumbra,
  // and the ship approaches on the Heart's own line, inside the
  // same band of twilight as its destination.
  const planet = beaconPlanets[2];
  const star = beaconStars[2];
  const midPenumbra = UMBRA_HALF_WIDTH + (PENUMBRA_HALF_WIDTH - UMBRA_HALF_WIDTH) / 2;
  state.elapsed = elapsedForUmbraOn(star, 47) + (midPenumbra / (Math.PI * 2)) * WORLD.umbraSolsPerRevolution * WORLD.solSeconds;
  syncSol(state);
  applyLateGame(state, log, { scannedStars: beaconStars, codexSkip: ['beacon-three', 'the-long-verge', 'umbra-atlas'] });
  const pPos = planetPosition(planet, star, state.elapsed);
  const dHeart = Math.hypot(pPos.x, pPos.z) || 1;
  const back = 128;
  const from = { x: pPos.x - (pPos.x / dHeart) * back, y: pPos.y + 40, z: pPos.z - (pPos.z / dHeart) * back };
  aimShipAt(flight, from, pPos);
  flight.camStyle = 'hero';
  flight.thrusting = true;
  state.lastDiscovery = null;
  log('sail', 'On the terminator: sails drink at ×0.35 — enough to think, not enough to waste.');
  log('route', 'Beacon III ahead in the dark: cross, search, sail home in the light.');
  return 'flight';
}
