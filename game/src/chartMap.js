// The star chart: the strategic layer where the voyage is actually
// decided. It draws all 64 stars and their 192 worlds flat over a
// nebula field, the umbra wedge sweeping in real time with a countdown
// to your own bearing, anomaly badges, the ship's track, and — the
// part that makes a route a decision — dashed course lines to the
// unlit beacons with their fuel cost and dark-crossing length priced
// in. Because the brief asks for a ship on a map, and the depth
// criterion asks for fuel and time to make a route a choice.

import { UMBRA_HALF_WIDTH, PENUMBRA_HALF_WIDTH, umbraAngleAt, lightStateAt, secondsUntilUmbra } from './eclipseShadow.js';
import { ANOMALY_KINDS } from './anomalies.js';
import { planetClassById } from './planetClasses.js';
import { mulberry32 } from './seededRandom.js';
import { WORLD } from './config.js';

const MAP_RADIUS = 2500;
const ROMAN = ['I', 'II', 'III'];

function toMap(x, z, w, h) {
  const scale = (Math.min(w, h) * 0.44) / MAP_RADIUS;
  return [w / 2 + x * scale, h / 2 + z * scale, scale];
}

// A soft radial glow dot, painted once and stamped under every star —
// halos are what separate a chart from a scatter plot.
function makeGlowDot(rgb) {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(24, 24, 1, 24, 24, 24);
  g.addColorStop(0, `rgba(${rgb},0.85)`);
  g.addColorStop(0.35, `rgba(${rgb},0.28)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = g;
  x.fillRect(0, 0, 48, 48);
  return c;
}
const GLOW_GOLD = makeGlowDot('255,214,130');
const GLOW_DIM = makeGlowDot('120,150,210');
const GLOW_HEART = makeGlowDot('255,190,110');

export function drawChart(canvas, state) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const [cx, cy, scale] = [w / 2, h / 2, (Math.min(w, h) * 0.44) / MAP_RADIUS];
  const R = MAP_RADIUS * scale;

  // --- The field: deep space, nebula weather, speckle ----------------
  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, R * 1.25);
  bg.addColorStop(0, '#0a1020');
  bg.addColorStop(0.6, '#060a16');
  bg.addColorStop(1, '#04060d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const decor = mulberry32(90210);
  for (const [hue, alpha] of [['106,79,208', 0.10], ['29,138,122', 0.08], ['176,74,122', 0.07], ['70,110,200', 0.08]]) {
    for (let i = 0; i < 3; i++) {
      const nx = cx + (decor() - 0.5) * R * 1.7;
      const ny = cy + (decor() - 0.5) * R * 1.7;
      const nr = R * (0.24 + decor() * 0.3);
      const neb = ctx.createRadialGradient(nx, ny, 4, nx, ny, nr);
      neb.addColorStop(0, `rgba(${hue},${alpha})`);
      neb.addColorStop(1, `rgba(${hue},0)`);
      ctx.fillStyle = neb;
      ctx.fillRect(nx - nr, ny - nr, nr * 2, nr * 2);
    }
  }
  for (let i = 0; i < 380; i++) {
    const sx = decor() * w;
    const sy = decor() * h;
    const a = 0.12 + decor() * 0.5;
    ctx.fillStyle = decor() < 0.12 ? `rgba(160,200,255,${a})` : `rgba(225,235,255,${a})`;
    const s = decor() < 0.05 ? 2 : 1;
    ctx.fillRect(sx, sy, s, s);
  }

  // --- Polar grid and sector bands ------------------------------------
  ctx.strokeStyle = 'rgba(110,150,220,0.05)';
  ctx.lineWidth = 1;
  for (let s = 0; s < 24; s++) {
    const a = (s / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
    ctx.stroke();
  }
  for (let ring = 1; ring <= 9; ring++) {
    if (ring % 2 === 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, ring * 240 * scale, 0, Math.PI * 2);
      ctx.arc(cx, cy, (ring - 1) * 240 * scale, 0, Math.PI * 2, true);
      ctx.fillStyle = 'rgba(90,130,210,0.045)';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, ring * 240 * scale, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(120,160,220,0.16)';
    ctx.stroke();
    // Labels ride one diagonal ray, so they fan out instead of stacking.
    const la = -0.62;
    ctx.fillStyle = 'rgba(150,190,240,0.55)';
    ctx.font = '600 11px system-ui';
    ctx.fillText(`SECTOR ${ring}`, cx + Math.cos(la) * ring * 240 * scale + 6, cy + Math.sin(la) * ring * 240 * scale - 5);
  }

  // --- The umbra wedge --------------------------------------------------
  const ang = umbraAngleAt(state.elapsed);
  for (const [half, fill] of [[PENUMBRA_HALF_WIDTH, 'rgba(70,90,160,0.13)'], [UMBRA_HALF_WIDTH, 'rgba(13,17,44,0.82)']]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R, ang - half, ang + half);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  // Both true-umbra edges stroked — the line the Obsidian Hand reveals.
  if (state.log.codexFound.includes('obsidian-hand') || state.shotMode) {
    for (const [edge, alpha] of [[ang - UMBRA_HALF_WIDTH, 0.65], [ang + UMBRA_HALF_WIDTH, 0.3]]) {
      ctx.strokeStyle = `rgba(140,240,255,${alpha})`;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(edge) * R, cy + Math.sin(edge) * R);
      ctx.stroke();
    }
  }
  // The sweep arrow on the outer arc: the wedge turns this way.
  {
    const aa = ang + UMBRA_HALF_WIDTH + 0.1;
    const px = cx + Math.cos(aa) * R * 0.97;
    const py = cy + Math.sin(aa) * R * 0.97;
    const tx = -Math.sin(aa);
    const ty = Math.cos(aa);
    ctx.fillStyle = 'rgba(140,240,255,0.8)';
    ctx.beginPath();
    ctx.moveTo(px + tx * 9, py + ty * 9);
    ctx.lineTo(px - tx * 6 - Math.cos(aa) * 5, py - ty * 6 - Math.sin(aa) * 5);
    ctx.lineTo(px - tx * 6 + Math.cos(aa) * 5, py - ty * 6 + Math.sin(aa) * 5);
    ctx.closePath();
    ctx.fill();
  }
  const shipBearing = Math.atan2(state.flight.position.z, state.flight.position.x);
  const solsToYou = secondsUntilUmbra(shipBearing, state.elapsed) / WORLD.solSeconds;
  const umbraLabelX = cx + Math.cos(ang) * R * 0.74;
  const umbraLabelY = cy + Math.sin(ang) * R * 0.74;
  ctx.fillStyle = 'rgba(5,8,18,0.72)';
  ctx.fillRect(umbraLabelX - 109, umbraLabelY - 14, 262, 36);
  ctx.fillStyle = '#8ef7ff';
  ctx.font = '700 14px system-ui';
  ctx.fillText('UMBRA — NO HARVEST · RUINS GLOW', umbraLabelX - 105, umbraLabelY);
  ctx.font = '600 11px system-ui';
  ctx.fillStyle = 'rgba(160,230,255,0.85)';
  ctx.fillText(`ITS SWEEP REACHES YOUR BEARING IN ${solsToYou.toFixed(1)} SOLS`, umbraLabelX - 105, umbraLabelY + 16);

  // --- Stars and their worlds ------------------------------------------
  const planetChartPos = new Map();
  for (const star of state.sector.stars) {
    const [sx, sy] = toMap(star.x, star.z, w, h);
    const lit = lightStateAt(star.x, star.z, state.elapsed);
    const glow = lit === 'umbra' ? GLOW_DIM : GLOW_GOLD;
    ctx.drawImage(glow, sx - 13, sy - 13, 26, 26);
    ctx.fillStyle = lit === 'umbra' ? '#5a6c96' : '#ffd98a';
    const sr = 2.6 + ((Number(star.id.split('-')[1]) * 7) % 3) * 0.7;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
    if (star.sector >= 2 || (Number(star.id.split('-')[1]) % 3 === 0)) {
      ctx.fillStyle = 'rgba(220,235,255,0.75)';
      ctx.font = '11px system-ui';
      ctx.fillText(star.name, sx + 7, sy - 6);
    }
    // One orbit ring per system; the worlds ride it, coloured by class.
    ctx.strokeStyle = 'rgba(150,180,230,0.14)';
    ctx.beginPath();
    ctx.arc(sx, sy, 10, 0, Math.PI * 2);
    ctx.stroke();
    for (const pid of star.planets) {
      const planet = state.planetById.get(pid);
      const px = sx + Math.cos(planet.orbitAngle) * 10;
      const py = sy + Math.sin(planet.orbitAngle) * 10;
      planetChartPos.set(pid, [px, py]);
      const cls = planetClassById(planet.classId);
      if (planet.beacon) {
        ctx.strokeStyle = 'rgba(140,240,255,0.75)';
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#8ef7ff';
        ctx.beginPath();
        ctx.moveTo(px, py - 4.6);
        ctx.lineTo(px + 4.6, py);
        ctx.lineTo(px, py + 4.6);
        ctx.lineTo(px - 4.6, py);
        ctx.closePath();
        ctx.fill();
        ctx.font = '700 11px system-ui';
        ctx.fillStyle = '#aef4ff';
        ctx.fillText(`${planet.name} — BEACON ${ROMAN[planet.beacon - 1]}`, px + 10, py + 4);
      } else {
        ctx.fillStyle = cls.palette[3];
        ctx.beginPath();
        ctx.arc(px, py, planet.classId === 'storm' ? 3.4 : 2.5, 0, Math.PI * 2);
        ctx.fill();
        if (planet.classId === 'storm') {
          ctx.strokeStyle = 'rgba(230,235,255,0.5)';
          ctx.beginPath();
          ctx.ellipse(px, py, 5.6, 2.1, -0.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (state.scanned.has(pid)) {
          ctx.strokeStyle = 'rgba(140,240,170,0.8)';
          ctx.beginPath();
          ctx.arc(px, py, 4.6, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
  }

  // --- Anomalies: badged glyphs -----------------------------------------
  for (const a of state.anomalies) {
    const [ax, ay] = toMap(a.x, a.z, w, h);
    const kind = ANOMALY_KINDS.find((k) => k.id === a.kindId);
    ctx.beginPath();
    ctx.arc(ax, ay, 9, 0, Math.PI * 2);
    ctx.fillStyle = a.visited ? 'rgba(60,90,70,0.35)' : 'rgba(90,70,16,0.4)';
    ctx.fill();
    ctx.strokeStyle = a.visited ? 'rgba(120,170,140,0.5)' : 'rgba(242,193,78,0.75)';
    ctx.stroke();
    ctx.fillStyle = a.visited ? '#7fae8f' : '#f2c14e';
    ctx.font = '12px system-ui';
    ctx.fillText(kind ? kind.glyph : '?', ax - 5, ay + 4);
    if (!a.visited) {
      ctx.font = '600 9px system-ui';
      ctx.fillStyle = 'rgba(242,201,120,0.75)';
      ctx.fillText(kind ? kind.name.toUpperCase() : '', ax + 12, ay + 3);
    }
  }

  // --- The ship's track ---------------------------------------------------
  if (state.track.length > 1) {
    ctx.strokeStyle = 'rgba(242,193,78,0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    state.track.forEach(([x, z], i) => {
      const [mx, my] = toMap(x, z, w, h);
      if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
    });
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  const [shipX, shipY] = toMap(state.flight.position.x, state.flight.position.z, w, h);

  // --- Course lines to the unlit beacons, priced -------------------------
  // Fuel is distance; the dark stretch of a course is priced separately,
  // because a lit route refills as it flies and a dark one only spends.
  const unlit = state.sector.beaconPlanets
    .map((pid) => state.planetById.get(pid))
    .filter((p) => p && !state.beaconsLit[p.beacon - 1])
    .sort((a, b) => a.beacon - b.beacon);
  unlit.forEach((planet, idx) => {
    const star = state.sector.stars.find((s) => s.id === planet.starId);
    if (!star) return;
    const [tx, ty] = planetChartPos.get(planet.id) || toMap(star.x, star.z, w, h);
    const isNext = idx === 0;
    ctx.strokeStyle = isNext ? 'rgba(242,193,78,0.85)' : 'rgba(242,193,78,0.3)';
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(shipX, shipY);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    // Price the course in world space: total units, and units in umbra.
    const wx = star.x - state.flight.position.x;
    const wz = star.z - state.flight.position.z;
    const dist = Math.hypot(wx, wz);
    let dark = 0;
    const steps = 24;
    for (let sIdx = 1; sIdx <= steps; sIdx++) {
      const px2 = state.flight.position.x + (wx * sIdx) / steps;
      const pz2 = state.flight.position.z + (wz * sIdx) / steps;
      if (lightStateAt(px2, pz2, state.elapsed) === 'umbra') dark += dist / steps;
    }
    const tag = `BEACON ${ROMAN[planet.beacon - 1]} · ${Math.round(dist)} FUEL · ${Math.round(dark)} IN DARK`;
    ctx.font = '700 11px system-ui';
    const tw = ctx.measureText(tag).width + 14;
    const mxp = (shipX + tx) / 2;
    const myp = (shipY + ty) / 2;
    ctx.fillStyle = 'rgba(8,12,24,0.88)';
    ctx.fillRect(mxp - tw / 2, myp - 11, tw, 20);
    ctx.strokeStyle = isNext ? 'rgba(242,193,78,0.7)' : 'rgba(242,193,78,0.3)';
    ctx.strokeRect(mxp - tw / 2, myp - 11, tw, 20);
    ctx.fillStyle = isNext ? '#ffd98a' : 'rgba(255,217,138,0.55)';
    ctx.fillText(tag, mxp - tw / 2 + 7, myp + 3.5);
  });

  // --- The ship ------------------------------------------------------------
  ctx.strokeStyle = 'rgba(242,193,78,0.55)';
  ctx.beginPath();
  ctx.arc(shipX, shipY, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.arc(shipX, shipY, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0a0f1c';
  ctx.font = '900 10px system-ui';
  ctx.fillText('▲', shipX - 4, shipY + 3.5);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 13px system-ui';
  if (shipX > w * 0.62) ctx.fillText('KESTREL-VERGE — YOU', shipX - 158, shipY + 4);
  else ctx.fillText('KESTREL-VERGE — YOU', shipX + 14, shipY + 4);

  // --- The heart-star -------------------------------------------------------
  ctx.drawImage(GLOW_HEART, cx - 34, cy - 34, 68, 68);
  ctx.fillStyle = '#ffdf9e';
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8f2ff';
  ctx.font = '700 12px system-ui';
  ctx.fillText('THE HEART', cx + 16, cy);
  ctx.font = '600 9px system-ui';
  ctx.fillStyle = 'rgba(200,220,255,0.6)';
  ctx.fillText('SAILS DRINK HERE', cx + 16, cy + 12);

  // --- The chart key ---------------------------------------------------------
  const kx = cx - R * 0.80;
  const ky = cy + R * 0.42;
  ctx.fillStyle = 'rgba(6,10,20,0.85)';
  ctx.fillRect(kx, ky, 198, 128);
  ctx.strokeStyle = 'rgba(140,180,240,0.35)';
  ctx.strokeRect(kx, ky, 198, 128);
  ctx.fillStyle = '#f2c14e';
  ctx.font = '700 11px system-ui';
  ctx.fillText('CHART KEY', kx + 10, ky + 17);
  ctx.font = '10px system-ui';
  const keyRow = (i, draw, text) => {
    const y = ky + 36 + i * 18;
    draw(kx + 16, y - 3);
    ctx.fillStyle = 'rgba(215,230,250,0.85)';
    ctx.fillText(text, kx + 30, y);
  };
  keyRow(0, (x, y) => { ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill(); }, 'star — lit · grey-blue in umbra');
  keyRow(1, (x, y) => { ctx.fillStyle = '#a3747f'; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill(); }, 'world — dot wears its class colour');
  keyRow(2, (x, y) => { ctx.strokeStyle = 'rgba(140,240,170,0.9)'; ctx.beginPath(); ctx.arc(x, y, 4.4, 0, Math.PI * 2); ctx.stroke(); }, 'green ring — already scanned');
  keyRow(3, (x, y) => { ctx.fillStyle = '#8ef7ff'; ctx.beginPath(); ctx.moveTo(x, y - 4.4); ctx.lineTo(x + 4.4, y); ctx.lineTo(x, y + 4.4); ctx.lineTo(x - 4.4, y); ctx.closePath(); ctx.fill(); }, 'cyan diamond — beacon world');
  keyRow(4, (x, y) => { ctx.strokeStyle = 'rgba(242,193,78,0.9)'; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.stroke(); ctx.setLineDash([]); }, 'dashed course — fuel priced in');
}
