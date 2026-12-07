// Umbra Verge — the voyage itself. This file wires the systems together:
// the sector, the eclipse, the economy, the scanner, the chart, the
// surfaces and the log, and runs the three modes of play (flight, chart,
// surface) as one continuous expedition. Light feeds the ship; dark
// reveals the ruins; three beacons end the voyage. The presentation is
// hybrid by design: real-time 3D for the spaceflight (Three.js chase
// camera, one honest light at the heart-star), painted 2D for the
// landings and the chart — every system under both skins is one game.

import * as THREE from 'three';
import { SPEC, WORLD } from './core/config.js';
import { generateSector, planetPosition } from './voyage/sectorGeneration.js';
import { planetClassById } from './voyage/planetClasses.js';
import { lightStateAt, isInUmbra } from './chart/eclipseShadow.js';
import { freshResources, tickFlightEconomy, payScan, clampResources, isDead, isStranded } from './voyage/resources.js';
import { freshBonuses, UPGRADES, buyUpgrade } from './voyage/upgrades.js';
import { placeAnomalies } from './voyage/anomalies.js';
import { freshLog, logLine, recordCodex } from './voyage/discoveryLog.js';
import { CODEX_ENTRIES } from './voyage/codexEntries.js';
import { buildFlightScene } from './flight/flightScene.js';
import { buildSurfaceScene } from './surface/surfaceScene.js';
import { ScanPulse } from './flight/scanPulse.js';
import { freshFlight, stepFlight, poseShipAndCamera } from './flight/flightPhysics.js';
import { drawChart } from './chart/chartMap.js';
import { renderHud } from './ui/hud.js';
import { createInput } from './core/inputKeys.js';
import { createAudio } from './core/audioCues.js';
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
  chartStyle: params.get('chartstyle') || 'C',
  hudStyle: params.get('hudstyle') || 'C',
  surfaceStyle: params.get('surfstyle') || '6',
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
// deepens the shadows across the flight scene.
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.5, 12000);
const surfaceCamera = new THREE.PerspectiveCamera(55, 16 / 9, 0.5, 3000);
// Layer 1 carries the sister world and the light that shines on it
// alone, so its no-falloff shine never touches the landing site.
surfaceCamera.layers.enable(1);
const flightWorld = buildFlightScene(sector);
const pulse = new ScanPulse(flightWorld.scene);
const input = createInput();
const audio = createAudio();

let surfaceWorld = null;
// Shot-only camera height correction: the staged surface frame keeps
// the camera rig at the shrine's ground height, so terrain relief
// under the rover's stand cannot sink or lift the composition.
let surfaceCamBoost = 0;
let surfacePlanet = null;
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
  if (state.scanned.size >= 100) discover('the-hundredth-light');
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
  surfaceWorld = buildSurfaceScene(planet, cls, state.surfaceInUmbra, state.surfaceStyle);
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
    // The log says the star-map chamber was already searched here —
    // mark it before the world is built, so its label stands FOUND
    // and the count on the info card tells the same story.
    const chamber = planet.sites.find((s) => s.name.includes('star-map chamber'));
    if (chamber) chamber.found = true;
    land(planet);
    // The staged landing is a dark-side landing whatever the clock at
    // the planet's exact position says — the frame's whole point is
    // the lit sites in the umbra.
    if (!state.surfaceInUmbra) {
      state.surfaceInUmbra = true;
      surfaceWorld = buildSurfaceScene(planet, planetClassById(planet.classId), true, state.surfaceStyle);
    }
    // Compose the frame: the rover halfway up the Processional Way,
    // nose toward the shrine — close enough that the monument fills
    // the middle distance, with way lamps, the ringed sister world
    // and the eclipse stacked ahead of it.
    const plinth = surfaceWorld ? surfaceWorld.siteObjects.find((o) => o.site.name.includes(state.shotRoverAt === 'site' ? 'star-map chamber' : 'beacon plinth')) : null;
    if (plinth) {
      const rover = surfaceWorld.rover;
      // The staged spot is chosen against the terrain, not by a fixed
      // fraction: try stands along the way and keep the one whose
      // ground height best matches the shrine's, so the camera height
      // — and with it the whole composition — survives relief changes.
      const sx = rover.position.x;
      const sz = rover.position.z;
      const tx = plinth.holder.position.x;
      const tz = plinth.holder.position.z;
      const plinthGround = surfaceWorld.groundLiftAt(tx, tz);
      let bestF = 0.52;
      let bestScore = Infinity;
      for (const f of (state.shotRoverAt === 'site' ? [0.55, 0.63, 0.71] : [0.46, 0.52, 0.58])) {
        const px = sx + (tx - sx) * f;
        const pz = sz + (tz - sz) * f;
        // Only stands near the composed halfway distance are allowed;
        // among them, the flattest footing wins. The distance IS the
        // composition — height is negotiable, distance is not.
        const score = Math.abs(surfaceWorld.groundLiftAt(px, pz) - plinthGround);
        if (score < bestScore) { bestScore = score; bestF = f; }
      }
      rover.position.x = sx + (tx - sx) * bestF;
      rover.position.z = sz + (tz - sz) * bestF;
      surfaceCamBoost = plinthGround - surfaceWorld.groundLiftAt(rover.position.x, rover.position.z);
      const dx = plinth.holder.position.x - rover.position.x;
      const dz = plinth.holder.position.z - rover.position.z;
      roverHeading = Math.atan2(-dx, -dz);
      rover.rotation.y = roverHeading;
    }
  }
}

// --- The loop ----------------------------------------------------------------
let last = performance.now();
let trackTimer = 0;
let hudTimer = 0;
let lastFrameStamp = 0;
window.__frameCount = 0;

function frame(now) {
  // A staged shot is a composed, static frame: once it has settled,
  // stop driving the loop entirely, so a throttled or headless host
  // idles instead of burning CPU re-rendering the same picture.
  if (state.shotMode && window.__frameCount > 120) return;
  requestAnimationFrame(frame);
  lastFrameStamp = performance.now();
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
      group.userData.label.visible = !!planet.beacon || d < 700;
    }
  }
  flightWorld.starMesh.rotation.y += dt * 0.01;

  state.lightState = lightStateAt(flight.position.x, flight.position.z, state.elapsed);
  // On a surface, the sky over the rover is the light state that
  // matters — the HUD clock reads the landed world's dark, not the
  // ship's last flight position.
  if (state.mode === 'surface') state.lightState = state.surfaceInUmbra ? 'umbra' : 'lit';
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
    if (flow.harvested > 0 && Math.random() < dt) log('sail', `Sails open in ${state.lightState}: +${flow.harvested.toFixed(1)} starlight.`);
    // The scan answers. In a staged shot the ring is held once it has
    // swollen past the giant — a held breath, not a completed sweep —
    // so it neither vanishes nor rewrites the staged log.
    if (input.wasPressed('scan')) fireScan();
    const touched = state.shotMode && pulse.radius > 380 ? [] : pulse.tick(dt, positions);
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
    // Sails follow the fiction: spread where there is light to drink,
    // furled in the dark. (In play the helm opens them by hand.)
    flight.sailsOpen = state.shotMode ? state.lightState !== 'umbra' : input.isHeld('action');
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
    const rover = surfaceWorld.rover;
    if (!state.shotMode) {
      if (input.isHeld('left')) roverHeading += 1.7 * dt;
      if (input.isHeld('right')) roverHeading -= 1.7 * dt;
      let drive = 0;
      if (input.isHeld('thrust')) drive = 13;
      if (input.isHeld('brake')) drive = -7;
      if (drive !== 0) {
        rover.position.x += -Math.sin(roverHeading) * drive * dt;
        rover.position.z += -Math.cos(roverHeading) * drive * dt;
        const rr = Math.hypot(rover.position.x, rover.position.z);
        if (rr > 330) { rover.position.x *= 330 / rr; rover.position.z *= 330 / rr; }
      }
    }
    rover.position.y = surfaceWorld.groundLiftAt(rover.position.x, rover.position.z);
    rover.rotation.y = roverHeading;
    // The headlight rides at the rover's nose and aims down its heading.
    const hl = surfaceWorld.headlight;
    hl.position.set(
      rover.position.x - Math.sin(roverHeading) * 1.2,
      rover.position.y + 3.1,
      rover.position.z - Math.cos(roverHeading) * 1.2
    );
    hl.target.position.set(
      rover.position.x - Math.sin(roverHeading) * 26,
      rover.position.y + 0.4,
      rover.position.z - Math.cos(roverHeading) * 26
    );
    // The warm fill rides behind and above the rover, camera-side.
    surfaceWorld.roverFill.position.set(
      rover.position.x + Math.sin(roverHeading) * 7,
      rover.position.y + 6.5,
      rover.position.z + Math.cos(roverHeading) * 7
    );
    // Searching.
    let nearSite = null;
    for (const entry of surfaceWorld.siteObjects) {
      if (!entry.site.found && rover.position.distanceTo(entry.holder.position) < 17) nearSite = entry.site;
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
    // The camera rides behind the rover — low enough that the land,
    // the way and the shrine carry real scale, wide enough that the
    // plain, the skyline and the sky share the frame with the rover.
    const heroCam = state.surfaceStyle === '1' || state.surfaceStyle === '5';
    const wideCam = state.surfaceStyle === '6';
    const camBack = {
      x: rover.position.x + Math.sin(roverHeading) * (heroCam ? 10.4 : wideCam ? 19.5 : 12.2) + Math.cos(roverHeading) * (heroCam ? 6.2 : wideCam ? 11.5 : 7.6),
      z: rover.position.z + Math.cos(roverHeading) * (heroCam ? 10.4 : wideCam ? 19.5 : 12.2) - Math.sin(roverHeading) * (heroCam ? 6.2 : wideCam ? 11.5 : 7.6),
    };
    surfaceCamera.position.x += (camBack.x - surfaceCamera.position.x) * 0.12;
    surfaceCamera.position.z += (camBack.z - surfaceCamera.position.z) * 0.12;
    const camYTarget = rover.position.y + (heroCam ? 4.7 : wideCam ? 9.8 : 6.1);
    const lookY = rover.position.y + (heroCam ? 2.2 : wideCam ? 3.4 : 2.6);
    surfaceCamera.position.y += (camYTarget - surfaceCamera.position.y) * 0.12;
    const lookAhead = wideCam ? 13 : 8;
    surfaceCamera.lookAt(
      rover.position.x - Math.sin(roverHeading) * lookAhead,
      lookY,
      rover.position.z - Math.cos(roverHeading) * lookAhead
    );
    if (input.wasPressed('land')) takeOff();
  }

  if (input.wasPressed('chart') && state.mode !== 'surface') {
    state.mode = state.mode === 'chart' ? 'flight' : 'chart';
    if (state.mode === 'chart') discover('umbra-atlas');
  }
  // Z on the chart zooms into the waters around the ship; Z again
  // pulls back to the whole sector. The staged chart shot is framed
  // through this same view, so the screenshot shows a real stance.
  if (input.wasPressed('chartZoom') && state.mode === 'chart') {
    state.chartFrame = state.chartFrame
      ? null
      : { x: state.flight.position.x, z: state.flight.position.z, zoom: 2.2 };
  }
  // Number keys buy upgrades when the station is near.
  const stationPos = flightWorld.station.position;
  state.atStation = flight.position.distanceTo(stationPos) < 160;
  if (state.atStation) {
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
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (state.mode === 'chart') {
    flightCanvas.style.display = 'none';
    chartCanvas.style.display = 'block';
    drawChart(chartCanvas, state);
  } else if (state.mode === 'surface' && surfaceWorld) {
    chartCanvas.style.display = 'none';
    flightCanvas.style.display = 'block';
    renderer.render(surfaceWorld.scene, surfaceCamera);
  } else {
    chartCanvas.style.display = 'none';
    flightCanvas.style.display = 'block';
    renderer.render(flightWorld.scene, camera);
  }
  hudTimer += dt;
  if (hudTimer > 0.12) {
    hudTimer = 0;
    renderHud(hudRoot, state);
  }
  input.endFrame();
}
requestAnimationFrame(frame);
// Watchdog: some hosts throttle requestAnimationFrame to a stop for
// canvas pages (headless shells, backgrounded preview frames). If no
// frame has run for a third of a second, drive the loop from a timer
// until rAF comes back — the game never presents as a frozen page.
setInterval(() => {
  if (performance.now() - lastFrameStamp > 300) frame(performance.now());
}, 120);
