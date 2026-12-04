// Staged scenes for the screenshots, reached with ?shot=<name>&seed=<n>.
// A shot is not a picture pasted over the game: it sets the real state —
// sol, resources, codex, ship position, mode — and lets the real renderer
// draw it, exactly as the starter kit's shots worked. The four shots are
// the four frames the entry is judged on, so each one stages a different
// system at a late, honest state of play.

import { CODEX_ENTRIES } from './codexEntries.js';
import { planetPosition } from './sectorGeneration.js';
import { umbraAngleAt } from './eclipseShadow.js';
import { WORLD } from './config.js';

// Elapsed seconds at which the umbra's centre bears on a given chart angle.
export function elapsedWhenUmbraBears(bearing, afterSol = 40) {
  let sols = ((bearing + Math.PI / 2) / (Math.PI * 2)) * WORLD.umbraSolsPerRevolution;
  while (sols < afterSol) sols += WORLD.umbraSolsPerRevolution;
  return sols * WORLD.solSeconds;
}

function stageLateGame(state, codexCount) {
  state.resources.starlight = 74;
  state.resources.hull = 82;
  state.resources.oxygen = 67;
  state.resources.data = 148;
  state.resources.salvage = 23;
  state.resources.credits = 412;
  state.log.codexFound = CODEX_ENTRIES.slice(0, codexCount).map((e) => e.id);
  state.landings = 31;
  state.sitesFoundTotal = 88;
  state.anomaliesVisited = 9;
  for (const p of state.sector.planets.slice(0, 120)) state.scanned.add(p.id);
}

function aimShipAt(state, flight, fromPos, targetPos) {
  flight.position.copy(fromPos);
  const dx = targetPos.x - fromPos.x;
  const dz = targetPos.z - fromPos.z;
  flight.heading = Math.atan2(-dx, -dz);
  flight.velocity.set(dx * 0.04, 0, dz * 0.04);
}

export function stageShot(name, ctx) {
  const { state, flight } = ctx;
  const beaconPlanet = state.planetById.get(state.sector.beaconPlanets[2]);
  const beaconStar = state.starById.get(beaconPlanet.starId);
  if (name === 'orbit') {
    // The orbit frame belongs to a storm giant: a ringed violet giant
    // filling the view, the scan ring halfway out to it, its readout in
    // the banner — the scan system, shown answering.
    stageLateGame(state, 54);
    state.beaconsLit = [true, true, false];
    const storm = state.sector.planets.find((p) => p.classId === 'storm' && p.hasRings) || state.sector.planets.find((p) => p.classId === 'storm');
    const stormStar = state.starById.get(storm.starId);
    const t = elapsedWhenUmbraBears(Math.atan2(stormStar.z, stormStar.x), 44);
    state.elapsed = t;
    state.sol = Math.floor(t / WORLD.solSeconds) + 1;
    const pPos = planetPosition(storm, stormStar, t);
    // Approach from the heart-star side, swung 20 degrees: the one point
    // light sits at the sector's heart, so only the face turned toward
    // it is lit — and at the full 185 the whole system stays in frame.
    // The swing keeps the giant the nearest world (Seune I would win a
    // straight approach and steal the banner); solved from the real
    // sector data, margin 21 over the runner-up.
    const out = Math.hypot(pPos.x, pPos.z) || 1;
    const lit = { x: -pPos.x / out, z: -pPos.z / out };
    const swing = (20 * Math.PI) / 180;
    const dir = {
      x: lit.x * Math.cos(swing) - lit.z * Math.sin(swing),
      z: lit.x * Math.sin(swing) + lit.z * Math.cos(swing),
    };
    const from = { x: pPos.x + dir.x * 185, y: pPos.y + 28, z: pPos.z + dir.z * 185 };
    aimShipAt(state, flight, from, pPos);
    flight.camStyle = 'hero';
    flight.thrusting = true;
    state.nearestPlanetOverride = storm.id;
    state.scanned.add(storm.id);
    state.lastDiscovery = null;
    ctx.fireScanAtShip(640);
    const lines = [
      ['scan', `${storm.name} — Storm Giant. Its bands hide wrecks in orbit.`],
      ['find', 'THE STORM LEDGER — every ship the giant took, and what it owed.'],
      ['route', 'No landing here. Scan, salvage the band wrecks, move on.'],
    ];
    for (const [kind, text] of lines) ctx.log(kind, text);
    return 'flight';
  }
  if (name === 'cover') {
    stageLateGame(state, 54);
    state.beaconsLit = [true, true, false];
    const t = elapsedWhenUmbraBears(Math.atan2(beaconStar.z, beaconStar.x), 44);
    state.elapsed = t;
    state.sol = Math.floor(t / WORLD.solSeconds) + 1;
    const pPos = planetPosition(beaconPlanet, beaconStar, t);
    const back = 300;
    const from = { x: pPos.x - Math.sin(0.8) * back, y: pPos.y + 46, z: pPos.z - Math.cos(0.8) * back };
    aimShipAt(state, flight, from, pPos);
    flight.camStyle = 'heroFront';
    flight.thrusting = true;
    state.nearestPlanetOverride = beaconPlanet.id;
    const two = CODEX_ENTRIES.find((e) => e.id === 'beacon-two');
    state.lastDiscovery = two;
    // A log worthy of Sol 47.
    const lines = [
      ['route', 'Charted the salt road into Sector 8 — tanks full, dark ahead.'],
      ['find', 'BEACON II — THE LANTERN woke. A wormhole opened behind us.'],
      ['scan', 'Relic world Thalune III: 3 sites, all dark-side, all glowing.'],
      ['find', 'THE STAR-MAP CHAMBER — every star in the sector, named.'],
      ['sail', 'Harvested 41 starlight riding the penumbra edge.'],
      ['route', 'Beacon III bears through the umbra. Going in dark, on purpose.'],
    ];
    for (const [kind, text] of lines) ctx.log(kind, text);
    return 'flight';
  }
  if (name === 'chart') {
    stageLateGame(state, 57);
    state.beaconsLit = [true, true, false];
    state.elapsed = elapsedWhenUmbraBears(0.9, 46);
    state.sol = Math.floor(state.elapsed / WORLD.solSeconds) + 1;
    flight.position.set(beaconStar.x - 300, 40, beaconStar.z + 200);
    // A long honest track across the chart.
    state.track = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      state.track.push([-1800 + t * (beaconStar.x + 1500), -1400 + Math.sin(t * 9) * 500 + t * (beaconStar.z + 1100)]);
    }
    const lines = [
      ['find', 'THE UMBRA ATLAS — our own dark places, bound and kept.'],
      ['route', 'Sector 8 crossing planned: 2 lit refills, 1 dark run of 340.'],
      ['scan', 'Sector 7 fully charted — 21 worlds, 4 relic, 1 silent zone.'],
    ];
    for (const [kind, text] of lines) ctx.log(kind, text);
    return 'chart';
  }
  if (name === 'surface') {
    stageLateGame(state, 57);
    state.beaconsLit = [true, true, false];
    const t = elapsedWhenUmbraBears(Math.atan2(beaconStar.z, beaconStar.x), 47);
    state.elapsed = t;
    state.sol = Math.floor(t / WORLD.solSeconds) + 1;
    state.pendingLanding = { planetId: beaconPlanet.id, inUmbra: true };
    const lines = [
      ['land', `Down on ${beaconPlanet.name}. Dark side. The plinth is lit.`],
      ['find', 'THE CHOIR RUIN — nine hundred seats, all facing the star-maps.'],
      ['site', 'Star-map chamber searched: +6 data, +4 salvage.'],
      ['route', 'Beacon III plinth ahead — 62 paces, dead ahead, glowing.'],
    ];
    for (const [kind, text] of lines) ctx.log(kind, text);
    return 'surface';
  }
  if (name === 'start') {
    const lines = [['route', 'Undocked from Verge Station. Tanks 62. The chart is mostly dark.']];
    for (const [kind, text] of lines) ctx.log(kind, text);
    return 'flight';
  }
  return null;
}
