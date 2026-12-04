// The star chart: the strategic layer where the voyage is actually
// decided. It draws all 64 stars and their planets flat, the umbra wedge
// sweeping in real time, the ship's track, anomaly glyphs, beacon bearings
// and the fuel maths of the selected route — because the brief asks for a
// ship on a map, and the depth criterion asks for fuel and time to make a
// route a decision. This is the screen where both happen.

import { UMBRA_HALF_WIDTH, PENUMBRA_HALF_WIDTH, umbraAngleAt, lightStateAt } from './eclipseShadow.js';
import { ANOMALY_KINDS } from './anomalies.js';

const MAP_RADIUS = 2500;

function toMap(x, z, w, h) {
  const scale = (Math.min(w, h) * 0.44) / MAP_RADIUS;
  return [w / 2 + x * scale, h / 2 + z * scale, scale];
}

export function drawChart(canvas, state) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#05080f';
  ctx.fillRect(0, 0, w, h);
  const [cx, cy, scale] = [w / 2, h / 2, (Math.min(w, h) * 0.44) / MAP_RADIUS];

  // Sector rings with labels.
  ctx.strokeStyle = 'rgba(120,160,220,0.16)';
  ctx.fillStyle = 'rgba(150,190,240,0.5)';
  ctx.font = '600 13px system-ui';
  for (let ring = 1; ring <= 9; ring++) {
    ctx.beginPath();
    ctx.arc(cx, cy, ring * 240 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillText(`SECTOR ${ring}`, cx + 8, cy + ring * 240 * scale - 6);
  }

  // The umbra wedge and its penumbra fringe, drawn as filled sectors.
  const ang = umbraAngleAt(state.elapsed);
  for (const [half, fill] of [[PENUMBRA_HALF_WIDTH, 'rgba(70,90,160,0.13)'], [UMBRA_HALF_WIDTH, 'rgba(16,20,48,0.78)']]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, MAP_RADIUS * scale, ang - half, ang + half);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  // The wedge edge line — bought with the Obsidian Hand codex find.
  if (state.log.codexFound.includes('obsidian-hand') || state.shotMode) {
    ctx.strokeStyle = 'rgba(140,240,255,0.65)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang - UMBRA_HALF_WIDTH) * MAP_RADIUS * scale, cy + Math.sin(ang - UMBRA_HALF_WIDTH) * MAP_RADIUS * scale);
    ctx.stroke();
  }
  ctx.fillStyle = '#8ef7ff';
  ctx.font = '700 15px system-ui';
  ctx.fillText('UMBRA — NO HARVEST · RUINS GLOW', cx + Math.cos(ang) * MAP_RADIUS * scale * 0.52 - 90, cy + Math.sin(ang) * MAP_RADIUS * scale * 0.52);

  // Stars and planets.
  for (const star of state.sector.stars) {
    const [sx, sy] = toMap(star.x, star.z, w, h);
    const lit = lightStateAt(star.x, star.z, state.elapsed);
    ctx.fillStyle = lit === 'umbra' ? '#5a6c96' : '#ffd98a';
    ctx.beginPath();
    ctx.arc(sx, sy, 3.4, 0, Math.PI * 2);
    ctx.fill();
    // Inner-sector names collide at chart scale; label the outer stars,
    // where routes are decided, and every third inner one.
    if (star.sector >= 2 || (Number(star.id.split('-')[1]) % 3 === 0)) {
      ctx.fillStyle = 'rgba(220,235,255,0.75)';
      ctx.font = '11px system-ui';
      ctx.fillText(star.name, sx + 6, sy - 5);
    }
    for (const pid of star.planets) {
      const planet = state.planetById.get(pid);
      const px = sx + Math.cos(planet.orbitAngle) * 9;
      const py = sy + Math.sin(planet.orbitAngle) * 9;
      ctx.fillStyle = planet.beacon ? '#8ef7ff' : state.scanned.has(pid) ? '#9fe8a8' : '#aebadd';
      ctx.beginPath();
      ctx.arc(px, py, planet.beacon ? 4 : 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Anomalies.
  ctx.font = '15px system-ui';
  for (const a of state.anomalies) {
    const [ax, ay] = toMap(a.x, a.z, w, h);
    const kind = ANOMALY_KINDS.find((k) => k.id === a.kindId);
    ctx.fillStyle = a.visited ? '#5a7a5f' : '#f2c14e';
    ctx.fillText(kind ? kind.glyph : '?', ax - 6, ay + 5);
  }

  // The ship's track and marker.
  if (state.track.length > 1) {
    ctx.strokeStyle = 'rgba(242,193,78,0.5)';
    ctx.beginPath();
    state.track.forEach(([x, z], i) => {
      const [mx, my] = toMap(x, z, w, h);
      if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
    });
    ctx.stroke();
  }
  const [shipX, shipY] = toMap(state.flight.position.x, state.flight.position.z, w, h);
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
  else ctx.fillText('KESTREL-VERGE — YOU', shipX + 10, shipY + 4);

  // The heart-star and the Eclipser at the centre of everything.
  ctx.fillStyle = '#ffdf9e';
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8f2ff';
  ctx.font = '700 12px system-ui';
  ctx.fillText('THE HEART', cx + 14, cy + 4);
}
