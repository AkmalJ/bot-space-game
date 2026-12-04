// Flight, painted: a top-down voyage across a sector of 64 stars and
// 192 worlds, drawn on a 2D canvas in layers — star tiles at three
// parallaxes, nebulae, the heart-star, the Eclipser's sweeping shadow,
// painted planet discs lit from the heart's true direction, and the
// ship as an illustrated vessel. The physics is the same honest drift
// as ever: thrust along the nose, weak drag, a brake that costs you.

import { SHIP } from './config.js';
import { planetClassById } from './planetClasses.js';
import { umbraAngleAt, lightStateAt, UMBRA_HALF_WIDTH, PENUMBRA_HALF_WIDTH } from './eclipseShadow.js';
import { mulberry32, rngRange } from './seededRandom.js';
import { makeCanvas, paintGlow, paintNebula, paintStarTile, paintPlanetSkin, paintCloudSkin, paintShip, paintFlame, paintSun } from './painters.js';

export const STATION_POS = { x: 210, z: 150 };
const ZOOM = 1.0;

export function freshFlight2D() {
  return {
    position: { x: -700, z: 620 },
    velocity: { x: 0, z: 0 },
    heading: 2.4,
    speed: 0,
    thrusting: false,
  };
}

// input: { thrust, brake, left, right } booleans, dt seconds.
export function stepFlight2D(flight, input, dt, bonuses) {
  const turn = SHIP.turnRate * dt;
  if (input.left) flight.heading += turn;
  if (input.right) flight.heading -= turn;
  const fx = -Math.sin(flight.heading);
  const fz = -Math.cos(flight.heading);
  flight.thrusting = !!input.thrust;
  if (input.thrust) {
    flight.velocity.x += fx * SHIP.thrustAccel * dt;
    flight.velocity.z += fz * SHIP.thrustAccel * dt;
  }
  if (input.brake) {
    const k = Math.max(0, 1 - dt * 1.7);
    flight.velocity.x *= k;
    flight.velocity.z *= k;
  }
  const drag = Math.max(0, 1 - SHIP.dampingPerSecond * dt * 0.22);
  flight.velocity.x *= drag;
  flight.velocity.z *= drag;
  const maxSpeed = SHIP.maxSpeed * (bonuses ? bonuses.speedFactor : 1);
  const sp = Math.hypot(flight.velocity.x, flight.velocity.z);
  if (sp > maxSpeed) {
    flight.velocity.x *= maxSpeed / sp;
    flight.velocity.z *= maxSpeed / sp;
  }
  flight.position.x += flight.velocity.x * dt;
  flight.position.z += flight.velocity.z * dt;
  const limit = 2900;
  flight.position.x = Math.max(-limit, Math.min(limit, flight.position.x));
  flight.position.z = Math.max(-limit, Math.min(limit, flight.position.z));
  flight.speed = Math.hypot(flight.velocity.x, flight.velocity.z);
}

// The scan answers as an expanding ring: a planet is scanned at the
// moment the ring's edge crosses it, which the player can watch happen.
export class ScanPulse2D {
  constructor() {
    this.active = false;
    this.x = 0;
    this.z = 0;
    this.r = 0;
    this.range = 0;
  }
  fire(x, z, range) {
    this.active = true;
    this.x = x;
    this.z = z;
    this.r = 0;
    this.range = range;
  }
  tick(dt, positions) {
    if (!this.active) return [];
    this.r += dt * 320;
    const touched = [];
    for (const [id, pos] of positions) {
      const d = Math.hypot(pos.x - this.x, pos.z - this.z);
      if (d <= this.range && Math.abs(d - this.r) < 30) touched.push(id);
    }
    if (this.r > this.range + 30) this.active = false;
    return touched;
  }
}

const NEBULA_SPOTS = [
  { x: -1500, z: -900, s: 1500, a: 0.85, pair: ['#274b8f', '#5a2d82'] },
  { x: 1300, z: 500, s: 1250, a: 0.7, pair: ['#7a2d4d', '#274b8f'] },
  { x: 400, z: -1700, s: 1100, a: 0.65, pair: ['#14586b', '#274b8f'] },
  { x: -600, z: 1500, s: 1350, a: 0.6, pair: ['#3d2d7a', '#7a2d4d'] },
  { x: 2100, z: -1400, s: 1000, a: 0.55, pair: ['#274b8f', '#14586b'] },
  { x: -2300, z: 400, s: 1200, a: 0.6, pair: ['#14586b', '#3d2d7a'] },
  { x: 1000, z: 2100, s: 1250, a: 0.6, pair: ['#5a2d82', '#274b8f'] },
  { x: -200, z: -500, s: 1050, a: 0.5, pair: ['#274b8f', '#7a2d4d'] },
  { x: 2400, z: 700, s: 1150, a: 0.55, pair: ['#3d2d7a', '#14586b'] },
  { x: -1900, z: -2200, s: 1100, a: 0.5, pair: ['#7a2d4d', '#274b8f'] },
];

export function createFlightRenderer(sector) {
  const tiles = [paintStarTile(11, 90), paintStarTile(23, 60), paintStarTile(37, 34)];
  const nebulas = NEBULA_SPOTS.map((n, i) => ({ ...n, img: paintNebula(100 + i * 17, n.pair[0], n.pair[1], 256) }));
  const glowGold = paintGlow('rgba(242,193,78,1)');
  const glowCyan = paintGlow('rgba(142,247,255,1)');
  const glowWhite = paintGlow('rgba(235,242,255,1)');
  const shipImg = paintShip(220);
  const flameImg = paintFlame(90);
  const sunImg = paintSun(160);
  const skins = new Map();
  const clouds = new Map();
  const cam = { x: 0, z: 0, init: false };

  function skinFor(planet) {
    if (!skins.has(planet.id)) {
      skins.set(planet.id, paintPlanetSkin(planetClassById(planet.classId), planet.seed, 192));
      if (planet.classId === 'ocean' || planet.classId === 'verdant' || planet.classId === 'garden') {
        clouds.set(planet.id, paintCloudSkin(planet.seed, 192));
      }
    }
    return skins.get(planet.id);
  }

  function draw(ctx, state, positions, w, h) {
    const flight = state.flight;
    // Camera: staged shots hold their composed anchor; play follows
    // the ship with a velocity lead so speed is visible.
    let tx;
    let tz;
    if (state.shotMode && state.cameraAnchor) {
      tx = state.cameraAnchor.x;
      tz = state.cameraAnchor.z;
    } else {
      tx = flight.position.x + flight.velocity.x * 0.45;
      tz = flight.position.z + flight.velocity.z * 0.45;
    }
    if (!cam.init) {
      cam.x = tx;
      cam.z = tz;
      cam.init = true;
    }
    cam.x += (tx - cam.x) * (state.shotMode ? 0.35 : 0.08);
    cam.z += (tz - cam.z) * (state.shotMode ? 0.35 : 0.08);
    // Staged frames sit closer than play does: the worlds must loom.
    const ZOOM_EFF = state.shotMode && state.cameraAnchor ? (state.shotZoom || 1) : ZOOM;
    const toScreen = (wx, wz) => [(wx - cam.x) * ZOOM_EFF + w / 2, (wz - cam.z) * ZOOM_EFF + h / 2];

    // Deep space.
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#04060f');
    bg.addColorStop(0.55, '#060a18');
    bg.addColorStop(1, '#03040a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Milky way band, far behind everything.
    ctx.save();
    ctx.translate(w / 2 - cam.x * 0.04, h / 2 - cam.z * 0.04);
    ctx.rotate(-0.42);
    const band = ctx.createLinearGradient(0, -190, 0, 190);
    band.addColorStop(0, 'rgba(140,160,210,0)');
    band.addColorStop(0.5, 'rgba(140,160,210,0.075)');
    band.addColorStop(1, 'rgba(140,160,210,0)');
    ctx.fillStyle = band;
    ctx.fillRect(-w, -190, w * 2, 380);
    ctx.restore();

    // Ambient nebula washes, nearly screen-locked: whatever system the
    // camera visits, the deep field behind it is coloured cloud, not
    // black void — the difference between a chart and a place.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const washes = [
      { img: nebulas[0].img, x: 0.16, y: 0.2, s: 880, a: 0.66 },
      { img: nebulas[1].img, x: 0.86, y: 0.68, s: 980, a: 0.58 },
      { img: nebulas[2].img, x: 0.62, y: 0.06, s: 720, a: 0.46 },
    ];
    for (const wash of washes) {
      ctx.globalAlpha = wash.a;
      ctx.drawImage(wash.img, wash.x * w - wash.s / 2 - cam.x * 0.02, wash.y * h - wash.s / 2 - cam.z * 0.02, wash.s, wash.s);
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    // Star tiles at three parallaxes.
    const pars = [0.18, 0.42, 0.68];
    for (let li = 0; li < 3; li++) {
      const T = 512;
      const ox = ((-cam.x * pars[li]) % T + T) % T;
      const oz = ((-cam.z * pars[li]) % T + T) % T;
      for (let x = -ox - T; x < w + T; x += T) {
        for (let y = -oz - T; y < h + T; y += T) {
          ctx.drawImage(tiles[li], x, y);
        }
      }
    }

    // Nebulae, nearly world-locked.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const n of nebulas) {
      const [nx, ny] = toScreen(n.x + cam.x * 0.08, n.z + cam.z * 0.08);
      ctx.globalAlpha = n.a;
      ctx.drawImage(n.img, nx - n.s / 2, ny - n.s / 2, n.s, n.s);
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    // The Eclipser and its wedge, drawn under the worlds: a dead star
    // parked off the heart, its shadow a slow dark fan across the map.
    const ang = umbraAngleAt(state.elapsed);
    const ex = Math.cos(ang) * 170;
    const ez = Math.sin(ang) * 170;
    const wedge = (half, fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      const [sx0, sy0] = toScreen(ex, ez);
      ctx.moveTo(sx0, sy0);
      for (let i = 0; i <= 10; i++) {
        const a = ang - half + (2 * half * i) / 10;
        const [px, py] = toScreen(ex + Math.cos(a) * 4600, ez + Math.sin(a) * 4600);
        ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    };
    wedge(PENUMBRA_HALF_WIDTH, 'rgba(4,6,18,0.34)');
    wedge(UMBRA_HALF_WIDTH, 'rgba(2,3,10,0.52)');

    // The heart-star.
    {
      const [hx, hy] = toScreen(0, 0);
      ctx.drawImage(glowGold, hx - 190, hy - 190, 380, 380);
      ctx.drawImage(sunImg, hx - 62, hy - 62, 124, 124);
      ctx.fillStyle = 'rgba(255,230,170,0.85)';
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('THE HEART', hx, hy + 84);
    }
    // The Eclipser's black disc with its thin fire rim.
    {
      const [dx, dy] = toScreen(ex, ez);
      ctx.fillStyle = '#000103';
      ctx.beginPath();
      ctx.arc(dx, dy, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,170,80,0.75)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(dx, dy, 21.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Sector stars: warm points with a breath of glow.
    ctx.textAlign = 'center';
    for (const star of sector.stars) {
      const [sx, sy] = toScreen(star.x, star.z);
      if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) continue;
      const r = 1.6 + star.heat * 1.7;
      ctx.drawImage(glowWhite, sx - r * 5, sy - r * 5, r * 10, r * 10);
      ctx.fillStyle = '#fff3d0';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Orbit rings for systems in view.
    ctx.strokeStyle = 'rgba(160,180,220,0.08)';
    ctx.lineWidth = 1;
    for (const planet of sector.planets) {
      const pos = positions.get(planet.id);
      const star = state.starById.get(planet.starId);
      const [sx, sy] = toScreen(star.x, star.z);
      const rr = planet.orbitRadius * ZOOM_EFF; // orbit ring, screen units
      if (sx + rr < 0 || sx - rr > w || sy + rr < 0 || sy - rr > h) continue;
      if (Math.abs(pos.x - flight.position.x) > 1500) continue;
      ctx.beginPath();
      ctx.arc(sx, sy, rr, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Planets.
    for (const planet of sector.planets) {
      const pos = positions.get(planet.id);
      const [sx, sy] = toScreen(pos.x, pos.z);
      const r = planet.size * ZOOM_EFF; // disc radius, screen units
      if (sx < -r * 3 || sx > w + r * 3 || sy < -r * 3 || sy > h + r * 3) continue;
      const cls = planetClassById(planet.classId);
      const light = lightStateAt(pos.x, pos.z, state.elapsed);
      // Rings behind the disc.
      if (planet.hasRings) {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(-0.32);
        ctx.strokeStyle = 'rgba(200,205,220,0.30)';
        ctx.lineWidth = Math.max(2, r * 0.14);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 2.05, r * 0.6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      // The disc: painted skin, then cloud wisps, then the light.
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(skinFor(planet), sx - r, sy - r, r * 2, r * 2);
      const cloud = clouds.get(planet.id);
      if (cloud) ctx.drawImage(cloud, sx - r, sy - r, r * 2, r * 2);
      // Light falls from the heart: bright toward the origin, a deep
      // terminator on the far side.
      const dl = Math.hypot(pos.x, pos.z) || 1;
      const lx = -pos.x / dl;
      const ly = -pos.z / dl;
      const shade = ctx.createRadialGradient(sx + lx * r * 0.7, sy + ly * r * 0.7, r * 0.2, sx, sy, r * 1.75);
      shade.addColorStop(0, 'rgba(0,0,0,0)');
      shade.addColorStop(0.55, 'rgba(2,4,12,0.08)');
      shade.addColorStop(1, 'rgba(1,2,8,0.60)');
      ctx.fillStyle = shade;
      ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
      if (light === 'umbra') {
        ctx.fillStyle = 'rgba(3,5,16,0.36)';
        ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
        // In the dark the sites glow through: three lit points.
        ctx.fillStyle = '#8ef7ff';
        ctx.shadowColor = '#8ef7ff';
        ctx.shadowBlur = 7;
        const siteRng = mulberry32(planet.seed);
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(sx + rngRange(siteRng, -0.55, 0.55) * r, sy + rngRange(siteRng, -0.55, 0.55) * r, 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.shadowBlur = 0;
      } else if (light === 'penumbra') {
        ctx.fillStyle = 'rgba(3,5,16,0.18)';
        ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
      }
      ctx.restore();
      // A bright limb where the heart-light lands, plus the atmosphere
      // rim: the two strokes that give a painted disc its volume.
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.clip();
      const limb = ctx.createRadialGradient(sx + lx * r * 0.85, sy + ly * r * 0.85, 0, sx + lx * r * 0.85, sy + ly * r * 0.85, r * 0.9);
      limb.addColorStop(0, 'rgba(255,244,214,0.20)');
      limb.addColorStop(1, 'rgba(255,244,214,0)');
      ctx.fillStyle = limb;
      ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
      ctx.restore();
      ctx.strokeStyle = cls.atmosphere;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(sx, sy, r + 1, Math.atan2(ly, lx) - 1.15, Math.atan2(ly, lx) + 1.15);
      ctx.stroke();
      ctx.globalAlpha = 1;
      // Rings' front pass.
      if (planet.hasRings) {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(-0.32);
        ctx.strokeStyle = 'rgba(215,220,235,0.4)';
        ctx.lineWidth = Math.max(2, r * 0.13);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 2.05, r * 0.6, 0, 0.15, Math.PI - 0.15);
        ctx.stroke();
        ctx.restore();
      }
      // Scanned ring / beacon ring.
      if (state.scanned.has(planet.id)) {
        ctx.strokeStyle = 'rgba(242,193,78,0.65)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(sx, sy, r + 4.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (planet.beacon) {
        const pulseA = 0.55 + Math.sin(state.elapsed * 2.4) * 0.3;
        ctx.strokeStyle = `rgba(142,247,255,${pulseA.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, r + 9, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Name label: near worlds and every beacon world.
      const dShip = Math.hypot(pos.x - flight.position.x, pos.z - flight.position.z);
      if (planet.beacon || dShip < 950) {
        ctx.font = '600 12px system-ui, sans-serif';
        const label = planet.beacon ? `${planet.name} · BEACON ${['I', 'II', 'III'][planet.beacon - 1]}` : planet.name;
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = 'rgba(5,9,18,0.72)';
        ctx.beginPath();
        ctx.roundRect(sx - tw / 2 - 7, sy - r - 30, tw + 14, 19, 4);
        ctx.fill();
        ctx.fillStyle = planet.beacon ? '#8ef7ff' : '#dbe6f5';
        ctx.fillText(label, sx, sy - r - 16.5);
      }
    }

    // Anomalies: honest glyphs in stroked circles.
    for (const a of state.anomalies) {
      if (a.visited) continue;
      const [ax, ay] = toScreen(a.x, a.z);
      if (ax < -30 || ax > w + 30 || ay < -30 || ay > h + 30) continue;
      const pulseA = 0.5 + Math.sin(state.elapsed * 2 + a.x) * 0.25;
      ctx.strokeStyle = `rgba(200,170,255,${pulseA.toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ax, ay, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(220,195,255,0.9)';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText(a.name.split(' ')[0] === 'Wormhole' ? '◎' : a.name.split(' ')[0] === 'Dark' ? '▣' : a.name.split(' ')[0] === 'Derelict' ? '✚' : '◌', ax, ay + 4.5);
    }

    // Verge Station, orbiting the heart.
    {
      const [sx, sy] = toScreen(STATION_POS.x, STATION_POS.z);
      ctx.drawImage(glowGold, sx - 34, sy - 34, 68, 68);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(state.elapsed * 0.3);
      ctx.strokeStyle = '#c9a24d';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#e8ecf2';
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(6, 5);
      ctx.lineTo(-6, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(242,193,78,0.9)';
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.fillText('VERGE STATION', sx, sy + 30);
    }

    // The scan ring, expanding from the ship.
    if (state.pulse && state.pulse.active) {
      const [px, py] = toScreen(state.pulse.x, state.pulse.z);
      const pr = state.pulse.r * ZOOM_EFF; // scan ring, screen units
      ctx.strokeStyle = `rgba(142,247,255,${Math.max(0, 0.95 * (1 - state.pulse.r / state.pulse.range)).toFixed(2)})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(142,247,255,0.25)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.stroke();
    }

    // The ship.
    {
      const [sx, sy] = toScreen(flight.position.x, flight.position.z);
      // A soft engine-glow halo: the ship carries its own light, so it
      // reads as a vessel under way, not a sticker on the dark.
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.drawImage(glowCyan, sx - 62, sy - 62, 124, 124);
      ctx.restore();
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-flight.heading);
      if (state.sailsOpen) {
        ctx.globalAlpha = 0.75;
        ctx.drawImage(glowGold, -68, -68, 136, 136);
        ctx.globalAlpha = 1;
      }
      if (flight.thrusting) {
        const flick = 0.85 + Math.sin(state.elapsed * 41) * 0.15;
        ctx.save();
        ctx.translate(0, 66);
        ctx.scale(1, flick);
        ctx.drawImage(flameImg, -20, 0, 40, 52);
        ctx.restore();
      }
      ctx.drawImage(shipImg, -54, -54, 108, 108);
      ctx.restore();
    }

    // Vignette.
    const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  }

  return { draw };
}
