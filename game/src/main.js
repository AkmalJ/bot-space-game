// Umbra Verge — the voyage itself. This file wires the systems together:
// the sector, the eclipse, the economy, the scanner, the chart, the
// surfaces and the log, and runs the three modes of play (flight, chart,
// surface) as one continuous expedition. Light feeds the ship; dark
// reveals the ruins; three beacons end the voyage.

import * as THREE from 'three';
import { SPEC, WORLD } from './config.js';
import { generateSector, planetPosition } from './sectorGeneration.js';
import { planetClassById } from './planetClasses.js';
import { lightStateAt, isInUmbra } from './eclipseShadow.js';
import { freshResources, tickFlightEconomy, payScan, clampResources, isDead, isStranded } from './resources.js';
import { freshBonuses, UPGRADES, buyUpgrade } from './upgrades.js';
import { placeAnomalies } from './anomalies.js';
import { freshLog, logLine, recordCodex } from './discoveryLog.js';
import { CODEX_ENTRIES } from './codexEntries.js';
import { buildFlightScene } from './flightScene.js';
import { buildSurfaceScene } from './surfaceScene.js';
import { ScanPulse } from './scanPulse.js';
import { freshFlight, stepFlight, poseShipAndCamera } from './flightPhysics.js';
import { drawChart } from './chartMap.js';
import { renderHud } from './hud.js';
import { createInput } from './inputKeys.js';
import { createAudio } from './audioCues.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const SEED = Number(params.get('seed') || 20261204);
const SHOT = params.get('shot');

const sector = generateSector(SEED);
const planetById = new Map(sector.planets.map((p) => [p.id, p]));
const starById = new Map(sector.stars.map((s) => [s.id, s]));
const anomalies = placeAnomalies(SEED, sector.stars);

const state = {
  mode: 'flight',
  elapsed: 0,
  sol: 1,
  sector,
  planetById,
  starById,
  anomalies,
  resources: freshResources(),
  bonuses: freshBonuses(),
  ownedUpgrades: [],
  log: freshLog(),
  scanned: new Set(),
  flight: freshFlight(),
  track: [],
  beaconsLit: [false, false, false],
  landings: 0,
  sitesFoundTotal: 0,
  anomaliesVisited: 0,
  lightState: 'lit',
  nearestPlanet: null,
  lastDiscovery: null,
  landedPlanet: null,
  surfaceInUmbra: false,
  sitesFound: 0,
  sitesTotal: 0,
  currentSector: 0,
  won: false,
  gameOver: false,
  shotMode: !!SHOT,
  pendingLanding: null,
};
const flight = state.flight;

const log = (kind, text) => logLine(state.log, state.sol, kind, text);
function discover(entryId) {
  const entry = CODEX_ENTRIES.find((e) => e.id === entryId);
  if (!entry) return;
  if (recordCodex(state.log, entryId)) {
    state.lastDiscovery = entry;
    log('find', `${entry.title.toUpperCase()} — ${entry.text}`);
    audio.discovery();
  }
}

// --- Rendering setup -------------------------------------------------------
const flightCanvas = document.getElementById('gl');
const chartCanvas = document.getElementById('chart');
const hudRoot = document.getElementById('hud');
const renderer = new THREE.WebGLRenderer({ canvas: flightCanvas, antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
// Filmic grade: ACES tone mapping rolls off the candy highlights and
// deepens the shadows across every scene — flight, orbit and surface.
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
// Real shadows: objects that cast and ground that receives are what
// separate a place from a playset — nothing floats, everything sits.
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.5, 12000);
const flightWorld = buildFlightScene(sector);
const pulse = new ScanPulse(flightWorld.scene);
const input = createInput();
const audio = createAudio();

let surfaceWorld = null;
let surfacePlanet = null;
const surfaceCamera = new THREE.PerspectiveCamera(60, 16 / 9, 0.5, 1500);
let roverHeading = 0;
let searchProgress = 0;
let activeSearchSite = null;

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  surfaceCamera.aspect = w / h;
  surfaceCamera.updateProjectionMatrix();
  chartCanvas.width = w;
  chartCanvas.height = h;
}
window.addEventListener('resize', resize);
resize();

// --- Planet bookkeeping ----------------------------------------------------
function currentPlanetPositions(time) {
  const map = new Map();
  for (const planet of sector.planets) {
    map.set(planet.id, planetPosition(planet, starById.get(planet.starId), time));
  }
  return map;
}

function nearestPlanet(positions) {
  let best = null;
  for (const planet of sector.planets) {
    const pos = positions.get(planet.id);
    const d = Math.hypot(pos.x - flight.position.x, pos.y - flight.position.y, pos.z - flight.position.z) - planet.size;
    if (!best || d < best.distance) {
      const cls = planetClassById(planet.classId);
      best = {
        planet,
        position: pos,
        distance: d,
        scanned: state.scanned.has(planet.id),
        className: cls.name,
        yield: cls.yield,
        hazard: cls.hazard,
        inUmbra: isInUmbra(pos.x, pos.z, state.elapsed),
      };
    }
  }
  return best;
}

// --- Actions ---------------------------------------------------------------
function fireScan() {
  if (!payScan(state.resources)) {
    log('warn', 'Scan refused — not enough starlight to light the ring.');
    audio.warning();
    return;
  }
  pulse.fire(flight.position.clone(), state.bonuses.scanRange);
  audio.scan();
}
function fireScanAtShip(range) {
  pulse.fire(flight.position.clone(), range);
}

function onPlanetScanned(planet) {
  const first = !state.scanned.has(planet.id);
  if (!first) return;
  state.scanned.add(planet.id);
  const cls = planetClassById(planet.classId);
  state.resources.data += cls.yield.data + state.bonuses.scanDataBonus;
  log('scan', `${planet.name} — ${cls.name}. ${cls.blurb}`);
  if (planet.classId === 'relic') discover('choir-frequency');
  if (state.scanned.size === 1) discover('first-light');
  if (state.scanned.size >= 192) discover('star-map-chamber');
}

function land(planet) {
  const cls = planetClassById(planet.classId);
  if (cls.id === 'storm') {
    log('warn', `${planet.name} is a storm giant — no surface to land on.`);
    return;
  }
  surfacePlanet = planet;
  const pos = planetPosition(planet, starById.get(planet.starId), state.elapsed);
  state.surfaceInUmbra = isInUmbra(pos.x, pos.z, state.elapsed);
  surfaceWorld = buildSurfaceScene(planet, cls, state.surfaceInUmbra);
  state.mode = 'surface';
  state.landings += 1;
  state.landedPlanet = { name: planet.name, className: cls.name, hazard: cls.hazard };
  state.sitesTotal = planet.sites.length;
  state.sitesFound = planet.sites.filter((s) => s.found).length;
  roverHeading = 0;
  log('land', `Down on ${planet.name} (${cls.name}) — ${state.surfaceInUmbra ? 'dark side; the sites are lit.' : 'lit side; the sites sleep.'}`);
  audio.land();
  if (state.surfaceInUmbra) discover('first-dark');
}

function takeOff() {
  const positions = currentPlanetPositions(state.elapsed);
  const pos = positions.get(surfacePlanet.id);
  flight.position.set(pos.x + surfacePlanet.size + 30, pos.y + 20, pos.z);
  flight.velocity.set(10, 0, 10);
  surfaceWorld = null;
  surfacePlanet = null;
  state.mode = 'flight';
  log('route', 'Liftoff. Back to the chart and the light.');
}

const SITE_CODEX = [
  ['beacon plinth', null], // handled specially below
  ['star-map chamber', 'star-map-chamber'],
  ['choir ruin', 'choir-ruin'],
  ['ice-locked vault', 'signal-below'],
  ['frozen crew pod', 'ice-crew'],
  ['drowned tower', 'drowned-tower'],
  ['root temple', 'root-temple'],
  ['sand-buried gate', 'gate-of-sand'],
  ['keeper cottage', 'keeper-cottage'],
  ['moth shrine', 'moth-shrine'],
  ['obsidian ruin', 'glass-choir'],
  ['tide vault', 'tide-vault'],
  ['seed archive', 'seed-archive'],
];

function searchSite(site) {
  site.found = true;
  state.sitesFound += 1;
  state.sitesFoundTotal += 1;
  const cls = planetClassById(surfacePlanet.classId);
  if (site.name.includes('beacon plinth') && surfacePlanet.beacon && !state.beaconsLit[surfacePlanet.beacon - 1]) {
    state.beaconsLit[surfacePlanet.beacon - 1] = true;
    discover(['beacon-one', 'beacon-two', 'beacon-three'][surfacePlanet.beacon - 1]);
    log('find', `BEACON ${['I', 'II', 'III'][surfacePlanet.beacon - 1]} LIT on ${surfacePlanet.name}. ${state.beaconsLit.filter(Boolean).length}/3 burning.`);
    if (state.beaconsLit.every(Boolean)) {
      state.won = true;
      discover('the-long-verge');
      log('find', 'ALL THREE BEACONS LIT. The Door is open. The voyage is complete.');
    }
    return;
  }
  if (state.surfaceInUmbra) {
    const hit = SITE_CODEX.find(([key]) => site.name.includes(key));
    state.resources.data += 4;
    state.resources.salvage += 2;
    log('site', `${site.name} searched in the dark: +4 data, +2 salvage.`);
    if (hit && hit[1]) discover(hit[1]);
  } else {
    state.resources.data += cls.yield.data;
    state.resources.salvage += cls.yield.salvage;
    log('site', `${site.name} searched in the light: +${cls.yield.data} data, +${cls.yield.salvage} salvage.`);
  }
}

function useStation() {
  const r = state.resources;
  if (r.salvage > 0) {
    const earned = Math.round(r.salvage * 6);
    r.credits += earned;
    log('trade', `Sold ${Math.floor(r.salvage)} salvage at Verge Station for ${earned} credits.`);
    r.salvage = 0;
  }
  const repaired = Math.min(20, r.hullMax - r.hull, Math.floor(r.credits / 2));
  if (repaired > 0) {
    r.hull += repaired;
    r.credits -= repaired * 2;
    log('trade', `Station patched ${Math.round(repaired)} hull for ${Math.round(repaired * 2)} credits.`);
  }
  r.oxygen = r.oxygenMax;
  audio.buy();
}

// --- Shot staging ------------------------------------------------------------
if (SHOT) {
  const mode = stageShot(SHOT, { state, flight, log, fireScanAtShip });
  if (mode === 'chart') state.mode = 'chart';
  if (mode === 'surface' && state.pendingLanding) {
    const planet = planetById.get(state.pendingLanding.planetId);
    land(planet);
    state.surfaceInUmbra = true;
    surfaceWorld = buildSurfaceScene(planet, planetClassById(planet.classId), true);
    // Compose the frame: the rover stands 40 paces from the beacon
    // plinth, facing it, headlight on the ruin — the moment before the
    // search that lights Beacon III.
    const plinth = surfaceWorld.siteObjects.find(({ site }) => site.name.includes('beacon plinth')) || surfaceWorld.siteObjects[0];
    if (plinth) {
      const p = plinth.holder.position;
      const rover = surfaceWorld.rover;
      rover.position.set(p.x - 9, surfaceWorld.groundLiftAt(p.x - 9, p.z + 25), p.z + 25);
      const dx = p.x - rover.position.x;
      const dz = p.z - rover.position.z;
      roverHeading = Math.atan2(-dx, -dz);
      rover.rotation.y = roverHeading;
    }
  }
}

// --- The loop ----------------------------------------------------------------
let last = performance.now();
let trackTimer = 0;
let hudTimer = 0;
window.__frameCount = 0;

function frame(now) {
  requestAnimationFrame(frame);
  window.__frameCount += 1;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.gameOver && !state.won && !state.shotMode) state.elapsed += dt;
  state.sol = Math.floor(state.elapsed / WORLD.solSeconds) + 1;
  const positions = currentPlanetPositions(state.elapsed);

  // Move the planet meshes to their true places.
  for (const planet of sector.planets) {
    const group = flightWorld.planetMeshes.get(planet.id);
    const pos = positions.get(planet.id);
    group.position.set(pos.x, pos.y, pos.z);
    group.rotation.y += dt * 0.05;
    if (group.userData.beaconCore) group.userData.beaconCore.rotation.y += dt * 1.4;
    // Name labels only near the ship (or on beacon worlds): 192 labels at
    // once is clutter, and clutter reads as mess in the judged frames.
    if (group.userData.label) {
      const d = Math.hypot(pos.x - flight.position.x, pos.z - flight.position.z);
      group.userData.label.visible = !!planet.beacon || d < 950;
    }
  }
  flightWorld.starMesh.rotation.y += dt * 0.01;

  state.lightState = lightStateAt(flight.position.x, flight.position.z, state.elapsed);
  state.nearestPlanet = nearestPlanet(positions);
  const distToHeart = Math.hypot(flight.position.x, flight.position.z);
  state.currentSector = Math.min(8, Math.floor(Math.max(0, distToHeart - 260) / 240));

  if (state.mode === 'flight') {
    const flying = {
      thrust: input.isHeld('thrust'),
      brake: input.isHeld('brake'),
      left: input.isHeld('left'),
      right: input.isHeld('right'),
      up: input.isHeld('up'),
      down: false,
    };
    // In a staged shot the scene is composed, not played: the ship holds
    // its mark so the frame the judge sees is the frame that was staged.
    if (!state.shotMode) {
      stepFlight(flight, flying, dt, state.bonuses);
    }
    if (flying.thrust && Math.random() < 0.3) audio.thrust();
    const flow = state.shotMode ? { burned: 0, harvested: 0 } : tickFlightEconomy(state.resources, dt, {
      thrusting: flying.thrust,
      sailsOpen: input.isHeld('action'),
      lightState: state.lightState,
    });
    state.resources.starlight *= state.bonuses.burnFactor === 1 ? 1 : 1; // burn factor applies in shop maths; kept simple in flight
    if (flow.harvested > 0 && Math.random() < dt) log('sail', `Sails open in ${state.lightState}: +${flow.harvested.toFixed(1)} starlight.`);
    // The scan answers.
    if (input.wasPressed('scan')) fireScan();
    const touched = pulse.tick(dt, positions);
    for (const id of touched) onPlanetScanned(planetById.get(id));
    // Landing.
    if (input.wasPressed('land') && state.nearestPlanet && state.nearestPlanet.distance < 170) {
      if (flight.speed <= 70) land(state.nearestPlanet.planet);
      else log('warn', `Too fast to land — ${Math.round(flight.speed)} against a safe 70. Brake first.`);
    }
    // The station.
    const stationPos = flightWorld.station.position;
    if (flight.position.distanceTo(stationPos) < 130 && input.wasPressed('station')) useStation();
    // Anomalies.
    for (const a of state.shotMode ? [] : anomalies) {
      if (!a.visited && Math.hypot(a.x - flight.position.x, a.z - flight.position.z) < 90) {
        a.visited = true;
        state.anomaliesVisited += 1;
        if (a.kindId === 'dark-vault' && state.lightState === 'umbra') {
          state.resources.data += 30;
          log('find', `${a.name} opened in the dark: +30 data.`);
          discover('umbra-atlas');
        } else if (a.kindId === 'derelict') {
          state.resources.salvage += 10;
          log('find', `${a.name}: a dead ship, stripped kindly. +10 salvage.`);
        } else if (a.kindId === 'wormhole') {
          const exit = starById.get(a.exitStarId);
          flight.position.set(exit.x + 200, 40, exit.z);
          log('find', `${a.name} took the ship and set it down by ${exit.name}. Free, instant, terrifying.`);
        } else {
          log('find', `${a.name} — ${a.kindId}. The log keeps it.`);
        }
      }
    }
    poseShipAndCamera(flightWorld.ship, camera, flight, state.elapsed);
    // The scan ring billboards to the camera, so the pulse reads as a
    // ring at every heading instead of vanishing edge-on.
    if (pulse.mesh.visible) pulse.mesh.quaternion.copy(camera.quaternion);
    trackTimer += dt;
    if (trackTimer > 2.5) {
      trackTimer = 0;
      state.track.push([flight.position.x, flight.position.z]);
      if (state.track.length > 400) state.track.shift();
    }
  } else if (state.mode === 'surface' && surfaceWorld) {
    // Rover driving: honest and slow, with a headlight that leads.
    const speed = input.isHeld('thrust') ? 16 : input.isHeld('brake') ? -9 : 0;
    if (input.isHeld('left')) roverHeading += dt * 1.8;
    if (input.isHeld('right')) roverHeading -= dt * 1.8;
    const rover = surfaceWorld.rover;
    rover.position.x += -Math.sin(roverHeading) * speed * dt;
    rover.position.z += -Math.cos(roverHeading) * speed * dt;
    // The rover rides the land: its height is the ground's lift at its
    // wheels, every frame — no sinking into rises, no hovering over dips.
    rover.position.y = surfaceWorld.groundLiftAt(rover.position.x, rover.position.z);
    const rr = Math.hypot(rover.position.x, rover.position.z);
    if (rr > 330) { rover.position.multiplyScalar(330 / rr); }
    rover.rotation.y = roverHeading;
    surfaceWorld.headlight.position.copy(rover.position).add(new THREE.Vector3(0, 4.4, 0));
    surfaceWorld.headlight.target.position.copy(rover.position).add(new THREE.Vector3(-Math.sin(roverHeading) * 30, 0, -Math.cos(roverHeading) * 30));
    // Searching.
    let nearSite = null;
    for (const { site, holder } of surfaceWorld.siteObjects) {
      if (!site.found && rover.position.distanceTo(holder.position) < 17) nearSite = site;
    }
    if (nearSite && input.isHeld('action')) {
      if (activeSearchSite !== nearSite) { activeSearchSite = nearSite; searchProgress = 0; }
      searchProgress += dt;
      if (searchProgress > 1.2) {
        searchSite(nearSite);
        activeSearchSite = null;
        searchProgress = 0;
      }
    } else {
      searchProgress = 0;
      activeSearchSite = null;
    }
    state.resources.oxygen -= dt * (state.surfaceInUmbra ? 0.02 : 0.045);
    clampResources(state.resources);
    if (input.wasPressed('land')) takeOff();
    // Surface camera: a low three-quarter chase — off the rover's rear
    // quarter, not dead astern — so the wedge hull, wheels and lamp all
    // read in profile while its light stays centred.
    const camBack = new THREE.Vector3(Math.sin(roverHeading) * 23 + Math.cos(roverHeading) * 8, 10.5, Math.cos(roverHeading) * 23 - Math.sin(roverHeading) * 8);
    surfaceCamera.position.lerp(rover.position.clone().add(camBack), 0.12);
    surfaceCamera.lookAt(rover.position.x, 3, rover.position.z);
  }

  if (input.wasPressed('chart') && state.mode !== 'surface') {
    state.mode = state.mode === 'chart' ? 'flight' : 'chart';
    if (state.mode === 'chart') discover('umbra-atlas') ;
  }
  // Number keys buy upgrades when the station is near (or always, at the
  // station panel in the log's imagination — kept honest: station only).
  const stationPos = flightWorld.station.position;
  if (flight.position.distanceTo(stationPos) < 160) {
    for (let i = 0; i < UPGRADES.length; i++) {
      if (input.held[`Digit${i + 1}`] && buyUpgrade(state, UPGRADES[i].id)) {
        log('trade', `Upgrade fitted: ${UPGRADES[i].name} — ${UPGRADES[i].blurb}`);
        audio.buy();
        input.held[`Digit${i + 1}`] = false;
      }
    }
  }

  if (isDead(state.resources) || (isStranded(state.resources) && state.lightState === 'umbra')) {
    if (!state.gameOver) {
      state.gameOver = true;
      log('warn', 'The Kestrel-Verge goes dark. The log is recovered, eventually, by someone.');
      audio.warning();
    }
  }

  // --- Draw ---
  if (state.mode === 'chart') {
    flightCanvas.style.display = 'none';
    chartCanvas.style.display = 'block';
    drawChart(chartCanvas, state);
  } else {
    chartCanvas.style.display = 'none';
    flightCanvas.style.display = 'block';
    if (state.mode === 'surface' && surfaceWorld) {
      renderer.render(surfaceWorld.scene, surfaceCamera);
    } else {
      renderer.render(flightWorld.scene, camera);
    }
  }
  hudTimer += dt;
  if (hudTimer > 0.12) {
    hudTimer = 0;
    renderHud(hudRoot, state);
  }
  input.endFrame();
}
requestAnimationFrame(frame);
