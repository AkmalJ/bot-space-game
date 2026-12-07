// The star chart: the strategic layer where the voyage is actually
// decided. It draws all 64 stars and their 192 worlds flat over a
// nebula field, the umbra wedge sweeping in real time with a countdown
// to your own bearing, anomaly badges, the ship's track, and — the
// part that makes a route a decision — dashed course lines to the
// unlit beacons with their fuel cost and dark-crossing length priced
// in. Because the brief asks for a ship on a map, and the depth
// criterion asks for fuel and time to make a route a choice.

import { UMBRA_HALF_WIDTH, PENUMBRA_HALF_WIDTH, umbraAngleAt, lightStateAt, secondsUntilUmbra } from './eclipseShadow.js';
import { ANOMALY_KINDS } from '../voyage/anomalies.js';
import { planetClassById } from '../voyage/planetClasses.js';
import { paintSpaceDomeTexture } from '../surface/planetTextures.js';
import { mulberry32 } from '../core/seededRandom.js';
import { WORLD } from '../core/config.js';

// Style C's backdrop: the flight sky itself, painted once and reused.
let domeImg = null;

const MAP_RADIUS = 2500;
const ROMAN = ['I', 'II', 'III'];

function toMap(x, z, fr) {
  return [fr.cx + x * fr.scale, fr.cy + z * fr.scale, fr.scale];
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
const GLOW_CYAN = makeGlowDot('140,240,255');

export function drawChart(canvas, state) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  // The chart has two framings. The full view fits the whole sector
  // on one sheet; the framed view (state.chartFrame, toggled in play
  // with Z and composed by the staged chart shot) zooms into the
  // waters the ship is actually sailing, so stars and worlds draw at
  // twice the presence and the umbra reads as a wall of dark crossing
  // the sheet instead of a pie slice. Glyph sizes scale by GS, a
  // damped zoom factor, so a framed system reads as a little solar
  // system rather than a magnified dot.
  const frame = state.chartFrame || null;
  const baseScale = (Math.min(w, h) * 0.44) / MAP_RADIUS;
  const scale = frame ? baseScale * frame.zoom : baseScale;
  const cx = frame ? w / 2 - frame.x * scale : w / 2;
  const cy = frame ? h / 2 - frame.z * scale : h / 2;
  const FR = { cx, cy, scale };
  const GS = frame ? 1 + (frame.zoom - 1) * 0.55 : 1;
  const R = MAP_RADIUS * scale;
  // Chart styles, compared side by side before one ships: A is the
  // flat instrument chart, C paints the flight sky behind shaded
  // sphere worlds (the deep field), D tilts the whole table into
  // perspective (rings become ellipses, text stays upright). A
  // framed chart always renders as the deep field.
  const style = state.chartStyle || 'A';
  const CS = style === 'C' || !!frame;
  const SY = style === 'D' ? 0.66 : 1;
  const TM = (x, z) => {
    const [mx, my, s] = toMap(x, z, FR);
    return [mx, cy + (my - cy) * SY, s];
  };
  const disc = (x, y, r) => {
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * SY, 0, 0, Math.PI * 2);
  };

  // --- The field: deep space, nebula weather, speckle ----------------
  // The chart's backdrop is painted like the flight sky, not a black
  // board: a galactic band sweeps the diagonal, nebula blooms give
  // each reach its own weather, and the speckle runs in two tiers so
  // the field has near and far stars. Style C swaps the painted field
  // for the flight sky itself, washed down so the instruments sit on
  // top of it.
  if (CS) {
    if (!domeImg) domeImg = paintSpaceDomeTexture(777, 1280, 720);
    ctx.drawImage(domeImg, 0, 0, w, h);
    ctx.fillStyle = 'rgba(4,6,14,0.29)';
    ctx.fillRect(0, 0, w, h);
    // The Heart's light laid over the sky: a faint gold falloff
    // centred on the sun, so the whole sheet is lit from the same
    // source that lights every world's shading.
    const heartWash = ctx.createRadialGradient(cx, cy, 10, cx, cy, R * 1.15);
    heartWash.addColorStop(0, 'rgba(255,205,120,0.08)');
    heartWash.addColorStop(0.5, 'rgba(255,205,120,0.03)');
    heartWash.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.fillStyle = heartWash;
    ctx.fillRect(0, 0, w, h);
  } else {
  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, R * 1.25);
  bg.addColorStop(0, '#0a1020');
  bg.addColorStop(0.6, '#060a16');
  bg.addColorStop(1, '#04060d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const decor = mulberry32(90210);
  {
    // The galactic band: a soft luminous swath on the diagonal, built
    // from overlapping radial washes so it reads as one structure.
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.62);
    for (let i = 0; i < 26; i++) {
      const bx = (decor() - 0.5) * R * 2.1;
      const by = (decor() - 0.5) * R * 0.30;
      const br = R * (0.10 + decor() * 0.16);
      const band = ctx.createRadialGradient(bx, by, 2, bx, by, br);
      band.addColorStop(0, `rgba(168,190,255,${0.05 + decor() * 0.05})`);
      band.addColorStop(1, 'rgba(168,190,255,0)');
      ctx.fillStyle = band;
      ctx.fillRect(bx - br, by - br, br * 2, br * 2);
    }
    ctx.restore();
  }
  for (const [hue, alpha] of [['106,79,208', 0.13], ['29,138,122', 0.10], ['176,74,122', 0.09], ['70,110,200', 0.10], ['214,150,60', 0.06]]) {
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
  for (let i = 0; i < 520; i++) {
    const sx = decor() * w;
    const sy = decor() * h;
    const a = 0.12 + decor() * 0.5;
    ctx.fillStyle = decor() < 0.12 ? `rgba(160,200,255,${a})` : `rgba(225,235,255,${a})`;
    const s = decor() < 0.05 ? 2 : 1;
    ctx.fillRect(sx, sy, s, s);
  }
  }
  // A vignette over the field alone: corners fall away so the chart
  // reads as an instrument looking into depth, not a flat page.
  {
    const vcx = frame ? w / 2 : cx;
    const vcy = frame ? h / 2 : cy;
    const vg = ctx.createRadialGradient(vcx, vcy, frame ? 360 : R * 0.55, vcx, vcy, frame ? 880 : R * 1.45);
    vg.addColorStop(0, 'rgba(2,3,8,0)');
    vg.addColorStop(1, 'rgba(2,3,8,0.38)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  }

  // --- Polar grid and sector bands ------------------------------------
  ctx.strokeStyle = 'rgba(110,150,220,0.05)';
  ctx.lineWidth = 1;
  for (let s = 0; s < 24; s++) {
    const a = (s / 24) * Math.PI * 2;
    const [ex, ey] = TM(Math.cos(a) * MAP_RADIUS, Math.sin(a) * MAP_RADIUS);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }
  for (let ring = 1; ring <= 9; ring++) {
    if (ring % 2 === 0) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, ring * 240 * scale, ring * 240 * scale * SY, 0, 0, Math.PI * 2);
      ctx.ellipse(cx, cy, (ring - 1) * 240 * scale, (ring - 1) * 240 * scale * SY, 0, 0, Math.PI * 2, true);
      // The deep bands (sectors 7-9) wear violet: the chart's far
      // reaches are a different country from the Heart's blue shallows,
      // and the tint says so without a word of text.
      ctx.fillStyle = ring >= 8 ? 'rgba(122,92,214,0.055)' : 'rgba(90,130,210,0.05)';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(cx, cy, ring * 240 * scale, ring * 240 * scale * SY, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(120,160,220,0.16)';
    ctx.stroke();
    // No SECTOR n text on the rings: nine ghost labels riding one ray
    // read as smudges behind the real names. The rings alone carry the
    // sector structure; the voyage panel states the sector in words.
  }

  // --- The umbra wedge --------------------------------------------------
  const ang = umbraAngleAt(state.elapsed);
  {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.ellipse(cx, cy, R, R * SY, 0, ang - PENUMBRA_HALF_WIDTH, ang + PENUMBRA_HALF_WIDTH);
    ctx.closePath();
    ctx.fillStyle = 'rgba(70,90,160,0.16)';
    ctx.fill();
    // The true dark is graded, not flat: near-black at the Heart,
    // thinning toward the rim, so the wedge reads as a shadow cast
    // across depth instead of a UI slice pasted on top.
    const dark = ctx.createRadialGradient(cx, cy, 10, cx, cy, R);
    dark.addColorStop(0, 'rgba(8,10,30,0.92)');
    dark.addColorStop(0.55, 'rgba(12,16,42,0.84)');
    dark.addColorStop(1, 'rgba(16,22,54,0.66)');
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.ellipse(cx, cy, R, R * SY, 0, ang - UMBRA_HALF_WIDTH, ang + UMBRA_HALF_WIDTH);
    ctx.closePath();
    ctx.fillStyle = dark;
    ctx.fill();
  }
  // Inside the deep field's dark, the ruins glimmer: a deterministic
  // scatter of faint cyan pinpricks that lives only within the true
  // umbra — the old places showing through, which is the game's
  // whole reason to cross. The wedge stops being flat dark and
  // becomes a field with things hiding in it.
  if (CS) {
    const glim = mulberry32(4177);
    for (let i = 0; i < 110; i++) {
      const ga = ang + (glim() * 2 - 1) * UMBRA_HALF_WIDTH * 0.92;
      const gr = R * (0.15 + 0.8 * Math.pow(glim(), 1.3));
      const gx2 = cx + Math.cos(ga) * gr;
      const gy2 = cy + Math.sin(ga) * gr * SY;
      const a2 = 0.18 + glim() * 0.5;
      ctx.fillStyle = `rgba(140,240,255,${a2})`;
      ctx.fillRect(gx2, gy2, glim() < 0.12 ? 2 : 1, glim() < 0.12 ? 2 : 1);
    }
    for (let i = 0; i < 6; i++) {
      const ga = ang + (glim() * 2 - 1) * UMBRA_HALF_WIDTH * 0.8;
      const gr = R * (0.3 + 0.55 * glim());
      const gx2 = cx + Math.cos(ga) * gr;
      const gy2 = cy + Math.sin(ga) * gr * SY;
      ctx.drawImage(GLOW_CYAN, gx2 - 13, gy2 - 13 * SY, 26, 26 * SY);
    }
  }
  // The terminator spills light in the deep field: a soft warm
  // breath along both penumbra boundaries, where the lit world
  // ends and the shadow's country begins.
  if (CS) {
    for (const edge of [ang - PENUMBRA_HALF_WIDTH, ang + PENUMBRA_HALF_WIDTH]) {
      const [ex2, ey2] = TM(Math.cos(edge) * MAP_RADIUS, Math.sin(edge) * MAP_RADIUS);
      ctx.strokeStyle = 'rgba(255,205,120,0.045)';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ex2, ey2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,205,120,0.09)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ex2, ey2);
      ctx.stroke();
      ctx.lineWidth = 1;
    }
  }
  // Both true-umbra edges stroked — the line the Obsidian Hand reveals.
  if (state.log.codexFound.includes('obsidian-hand') || state.shotMode) {
    for (const [edge, alpha] of [[ang - UMBRA_HALF_WIDTH, 0.65], [ang + UMBRA_HALF_WIDTH, 0.3]]) {
      ctx.strokeStyle = `rgba(140,240,255,${alpha})`;
      const [ex, ey] = TM(Math.cos(edge) * MAP_RADIUS, Math.sin(edge) * MAP_RADIUS);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
    // Style C softens the shadow's rim: a wide, faint stroke under
    // the hard edge lines, so the dark falls off like a real shadow
    // instead of ending at a UI boundary.
    if (CS) {
      ctx.strokeStyle = 'rgba(110,170,255,0.06)';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.ellipse(cx, cy, R, R * SY, 0, ang - UMBRA_HALF_WIDTH, ang + UMBRA_HALF_WIDTH);
      ctx.closePath();
      ctx.stroke();
      ctx.lineWidth = 1;
    }
    // The forecast: where the dark will sit one sol from now, drawn as
    // a dashed ghost of the wedge. A chart that only shows the present
    // is a photograph; the sweep's next position is what a route is
    // actually planned against.
    const ahead = ang + (Math.PI * 2) / WORLD.umbraSolsPerRevolution;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.ellipse(cx, cy, R, R * SY, 0, ahead - UMBRA_HALF_WIDTH, ahead + UMBRA_HALF_WIDTH);
    ctx.closePath();
    ctx.fillStyle = 'rgba(120,200,255,0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,240,255,0.42)';
    ctx.setLineDash([7, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // The sweep arrow on the outer arc: the wedge turns this way.
  {
    const aa = ang + UMBRA_HALF_WIDTH + 0.1;
    const [px, py] = TM(Math.cos(aa) * MAP_RADIUS * 0.97, Math.sin(aa) * MAP_RADIUS * 0.97);
    const tx = -Math.sin(aa);
    const ty = Math.cos(aa) * SY;
    ctx.fillStyle = 'rgba(140,240,255,0.8)';
    ctx.beginPath();
    ctx.moveTo(px + tx * 9, py + ty * 9);
    ctx.lineTo(px - tx * 6 - Math.cos(aa) * 5, py - ty * 6 - Math.sin(aa) * 5 * SY);
    ctx.lineTo(px - tx * 6 + Math.cos(aa) * 5, py - ty * 6 + Math.sin(aa) * 5 * SY);
    ctx.closePath();
    ctx.fill();
  }
  const shipBearing = Math.atan2(state.flight.position.z, state.flight.position.x);
  const solsToYou = secondsUntilUmbra(shipBearing, state.elapsed) / WORLD.solSeconds;
  const shipLight = lightStateAt(state.flight.position.x, state.flight.position.z, state.elapsed);
  const rectsHit = (a, b) => a[0] < b[0] + b[2] + 3 && a[0] + a[2] + 3 > b[0] && a[1] < b[1] + b[3] + 3 && a[1] + a[3] + 3 > b[1];
  // The umbra's own label slides along the wedge until it sits clear
  // of every anomaly badge — a badge stamped across the countdown
  // line makes both of them unreadable.
  const badgeRects = state.anomalies.map((a) => {
    const [ax, ay] = TM(a.x, a.z);
    return [ax - 11, ay - 11, 22, 22];
  });
  // The ship's own marker is an obstacle too: in a staged frame it can
  // sit right under the countdown line, and its ring stamps the text.
  {
    const [shx, shy] = TM(state.flight.position.x, state.flight.position.z);
    badgeRects.push([shx - 12, shy - 12, 24, 24]);
  }
  // And the beacon labels' home ground: a beacon's name rides beside
  // or below its diamond and is never dropped, so the big movable
  // umbra box must clear their whole zone, not just the diamond.
  for (const pid of state.sector.beaconPlanets) {
    const planet = state.planetById.get(pid);
    const star = planet && state.sector.stars.find((s) => s.id === planet.starId);
    if (!planet || !star) continue;
    const [sx, sy] = TM(star.x, star.z);
    const px = sx + Math.cos(planet.orbitAngle) * 12.5 * GS;
    const py = sy + Math.sin(planet.orbitAngle) * 12.5 * GS * SY;
    badgeRects.push([px - 85, py - 12, 200, 42]);
  }
  // The DOM furniture that floats over the canvas: the top bar, the
  // headline banner and both side panels. Canvas text under any of
  // them is text half-hidden, so they are obstacles for every label —
  // starting with this one.
  const hudRects = [[0, 0, w, 66], [w / 2 - 374, 68, 748, 90], [8, 146, 276, 246], [w - 284, 146, 276, 268], [0, 630, w, 90]];
  const umbraObstacles = [...badgeRects, ...hudRects];
  let umbraLabelX = cx + Math.cos(ang) * R * 0.74;
  let umbraLabelY = cy + Math.sin(ang) * R * 0.74;
  // Sliding along the wedge alone cannot dodge an obstacle that sits
  // ON the wedge's own centreline — the box is wide and stays centred
  // on it. So the search steps sideways off the line as well as along
  // it, and if no candidate is fully clear it keeps the one that
  // overlaps least.
  let bestOverlap = Infinity;
  outer: for (const perp of [0, 42, -42, 68, -68]) {
    for (const f of [0.74, 0.62, 0.86]) {
      const lx = cx + Math.cos(ang) * R * f - Math.sin(ang) * perp;
      const ly = cy + (Math.sin(ang) * R * f + Math.cos(ang) * perp) * SY;
      const rect = [lx - 109, ly - 14, 262, 36];
      // On a framed chart the wedge's root is off-sheet, so most
      // candidate spots are too; a candidate only counts if its box
      // lands inside the open water between the HUD panels.
      const inFrame = !frame || (rect[0] >= 292 && rect[0] + rect[2] <= 992 && rect[1] >= 168 && rect[1] + rect[3] <= 624);
      if (inFrame && !umbraObstacles.some((b) => rectsHit(rect, b))) { umbraLabelX = lx; umbraLabelY = ly; break outer; }
      let area = 0;
      for (const b of umbraObstacles) {
        const ox = Math.max(0, Math.min(rect[0] + rect[2], b[0] + b[2]) - Math.max(rect[0], b[0]));
        const oy = Math.max(0, Math.min(rect[1] + rect[3], b[1] + b[3]) - Math.max(rect[1], b[1]));
        area += ox * oy;
      }
      if (area < bestOverlap) { bestOverlap = area; umbraLabelX = lx; umbraLabelY = ly; }
    }
  }
  // The umbra label is NOT drawn here: its position is decided now
  // and registered, but the ink is deferred to the final pass, so
  // every text element on the chart is placed against the same
  // complete map of what is already taken.
  const umbraJob = { x: umbraLabelX, y: umbraLabelY, sols: solsToYou, shipLight };
  const deferredDraws = [];

  // Label placement is arbitrated, not first-come: every backed
  // element registers its rectangle, and the free-floating names are
  // drawn last, most important first, only where they fit. A name
  // that cannot fit anywhere is dropped — its dot stays on the chart.
  const placedRects = [[umbraLabelX - 109, umbraLabelY - 14, 262, 36], ...hudRects];
  const labelQueue = [];
  const labelFits = (r) => !placedRects.some((p) => rectsHit(r, p));

  // --- Stars and their worlds ------------------------------------------
  // A name is earned, not automatic: a star is labelled only if it
  // matters to the voyage — it hosts a beacon, hosts a world already
  // scanned, is the star the ship is sailing from, or is one sparse
  // orientation marker in six. Labelling every star turned the chart
  // into a word search; the unlabelled stars keep their dots and
  // halos, so the field still reads full.
  const beaconStarIds = new Set();
  for (const pid of state.sector.beaconPlanets) {
    const p = state.planetById.get(pid);
    if (p) beaconStarIds.add(p.starId);
  }
  let shipStarId = null;
  let shipStarDist = Infinity;
  for (const s of state.sector.stars) {
    const d = Math.hypot(s.x - state.flight.position.x, s.z - state.flight.position.z);
    if (d < shipStarDist) { shipStarDist = d; shipStarId = s.id; }
  }
  const planetChartPos = new Map();
  for (const star of state.sector.stars) {
    const [sx, sy] = TM(star.x, star.z);
    const lit = lightStateAt(star.x, star.z, state.elapsed);
    const glow = lit === 'umbra' ? GLOW_DIM : GLOW_GOLD;
    // The deep field grades its suns by depth: rim stars burn a
    // little smaller and dimmer than Heart-side ones, so the sheet
    // has a near and a far instead of one flat plane of dots.
    const depthK = CS ? 1 - 0.35 * (Math.hypot(star.x, star.z) / MAP_RADIUS) : 1;
    const glowSize = (CS ? 52 : 34) * GS * depthK;
    ctx.drawImage(glow, sx - glowSize / 2, sy - (glowSize / 2) * SY, glowSize, glowSize * SY);
    // Style C gives the suns temperatures: blue-white, white-gold,
    // gold and ember, dealt by the star's own number — a field of
    // identical gold dots reads printed; varied suns read as a sky.
    const starNum = Number(star.id.split('-')[1]);
    const STAR_TINTS = ['#cfe4ff', '#fff3d6', '#ffd98a', '#ffb27a'];
    ctx.fillStyle = lit === 'umbra' ? '#5a6c96' : (CS ? STAR_TINTS[(starNum * 7) % 4] : '#ffd98a');
    const sr = (CS
      ? 4.0 + ((Number(star.id.split('-')[1]) * 7) % 3) * 1.2
      : 3.2 + ((Number(star.id.split('-')[1]) * 7) % 3) * 0.9) * GS * (CS ? 0.7 + 0.3 * depthK : 1);
    disc(sx, sy, sr);
    ctx.fill();
    // The largest stars wear a four-point sparkle: a chart's bright
    // stars should read as stars, not as bigger dots.
    if (sr >= (CS ? 6.0 : 4.6) * GS && lit !== 'umbra') {
      const arm = (CS ? 14 : 10) * GS;
      ctx.strokeStyle = 'rgba(255,224,160,0.55)';
      ctx.beginPath();
      ctx.moveTo(sx - arm, sy);
      ctx.lineTo(sx + arm, sy);
      ctx.moveTo(sx, sy - arm * SY);
      ctx.lineTo(sx, sy + arm * SY);
      ctx.stroke();
    }
    const starMatters = beaconStarIds.has(star.id) || star.id === shipStarId
      || star.planets.some((pid) => state.scanned.has(pid)) || starNum % (frame ? 4 : 6) === 0;
    if (starMatters) {
      labelQueue.push({ x: sx + 7 * GS, y: sy - 6 * GS, altY: sy + 15 * GS, text: star.name, prio: 3, font: frame ? '12.5px system-ui' : '11.5px system-ui', color: 'rgba(220,235,255,0.85)' });
    }
    // One orbit ring per system; the worlds ride it, coloured by class.
    ctx.strokeStyle = 'rgba(150,180,230,0.13)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 12.5 * GS, 12.5 * GS * SY, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (const pid of star.planets) {
      const planet = state.planetById.get(pid);
      const px = sx + Math.cos(planet.orbitAngle) * 12.5 * GS;
      const py = sy + Math.sin(planet.orbitAngle) * 12.5 * GS * SY;
      planetChartPos.set(pid, [px, py]);
      const cls = planetClassById(planet.classId);
      if (planet.beacon) {
        // A beacon world in the dark wears the ruins' glow: the
        // fiction says the dark is where the old places shine, and
        // the chart's beacon should burn cyan through the wedge.
        if (CS && lit === 'umbra') {
          const bg2 = 34 * GS;
          ctx.drawImage(GLOW_CYAN, px - bg2 / 2, py - (bg2 / 2) * SY, bg2, bg2 * SY);
        }
        const bd = (CS ? 6.4 : 5.4) * GS;
        ctx.strokeStyle = 'rgba(140,240,255,0.75)';
        disc(px, py, (CS ? 10.5 : 8.5) * GS);
        ctx.stroke();
        ctx.fillStyle = '#8ef7ff';
        ctx.beginPath();
        ctx.moveTo(px, py - bd * SY);
        ctx.lineTo(px + bd, py);
        ctx.lineTo(px, py + bd * SY);
        ctx.lineTo(px - bd, py);
        ctx.closePath();
        ctx.fill();
        labelQueue.push({ x: px + 12 * GS, y: py + 4, text: `${planet.name} — BEACON ${ROMAN[planet.beacon - 1]}`, prio: 0, font: frame ? '700 12px system-ui' : '700 11px system-ui', color: '#aef4ff', beacon: true, anchorX: px, anchorY: py });
      } else {
        const pr = (CS
          ? (planet.classId === 'storm' ? 6.3 : 4.9)
          : (planet.classId === 'storm' ? 3.8 : 2.9)) * GS;
        // A relic world inside the umbra glows faintly cyan under
        // its sphere — the ruins showing through the dark, the whole
        // reason a captain crosses it.
        if (CS && lit === 'umbra' && planet.classId === 'relic') {
          const rg = pr * 5.2;
          ctx.drawImage(GLOW_CYAN, px - rg / 2, py - (rg / 2) * SY, rg, rg * SY);
        }
        // A soft class-coloured halo first: at chart scale a world is
        // a dot, but a dot with an atmosphere reads as a place.
        ctx.fillStyle = cls.palette[3] + '2e';
        disc(px, py, pr * 2.1);
        ctx.fill();
        if (CS) {
          // A shaded sphere, lit from the Heart: highlight toward the
          // centre of the chart, terminator falling away from it. The
          // same sun lights every world on the map, and the shading
          // is what makes a 4px dot read as a planet.
          const dx = cx - px;
          const dy = (cy - py) / SY;
          const dl = Math.hypot(dx, dy) || 1;
          const gx = px + (dx / dl) * pr * 0.45;
          const gy = py + ((dy / dl) * pr * 0.45) * SY;
          const sph = ctx.createRadialGradient(gx, gy, pr * 0.12, px, py, pr * 1.05);
          sph.addColorStop(0, cls.palette[4]);
          sph.addColorStop(0.45, cls.palette[3]);
          sph.addColorStop(1, cls.palette[1]);
          ctx.fillStyle = sph;
        } else {
          ctx.fillStyle = cls.palette[3];
        }
        disc(px, py, pr);
        ctx.fill();
        if (CS) {
          // One class mark per world, small enough to feel rather
          // than read: an ocean's sun-glint, an ember's hot heart, a
          // frozen cap, a storm's bright band, a verdant continent.
          // The key already promises the dot wears its class; these
          // marks are that promise kept at 5px.
          const dx2 = cx - px;
          const dy2 = (cy - py) / SY;
          const dl2 = Math.hypot(dx2, dy2) || 1;
          const hx = px + (dx2 / dl2) * pr * 0.38;
          const hy = py + ((dy2 / dl2) * pr * 0.38) * SY;
          ctx.fillStyle = cls.palette[4];
          if (planet.classId === 'ocean' || planet.classId === 'garden') {
            ctx.globalAlpha = 0.9;
            disc(hx, hy, pr * 0.22);
            ctx.fill();
          } else if (planet.classId === 'ember') {
            ctx.globalAlpha = 0.85;
            disc(px, py, pr * 0.38);
            ctx.fill();
          } else if (planet.classId === 'frozen') {
            ctx.globalAlpha = 0.8;
            disc(px, py - pr * 0.55 * SY, pr * 0.36);
            ctx.fill();
          } else if (planet.classId === 'verdant' || planet.classId === 'desert') {
            ctx.globalAlpha = planet.classId === 'verdant' ? 0.5 : 0.4;
            ctx.fillStyle = planet.classId === 'verdant' ? cls.palette[1] : cls.palette[4];
            disc(px + pr * 0.3, py + pr * 0.22 * SY, pr * 0.34);
            ctx.fill();
          } else if (planet.classId === 'storm') {
            ctx.globalAlpha = 0.5;
            ctx.strokeStyle = cls.palette[4];
            ctx.beginPath();
            ctx.ellipse(px, py, pr * 0.92, pr * 0.3 * SY, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
          // A third of the worlds carry a moon: one grey companion
          // on a wider circle, dealt by the planet's own id. Systems
          // stop being identical diagrams when some of them have
          // company.
          let hash = 0;
          for (const ch of planet.id) hash += ch.charCodeAt(0);
          if (hash % 3 === 0) {
            const ma = planet.orbitAngle * 2.7 + 1.3;
            const mx = px + Math.cos(ma) * (pr + 5.5 * GS);
            const my = py + Math.sin(ma) * (pr + 5.5 * GS) * SY;
            ctx.fillStyle = 'rgba(201,212,230,0.8)';
            disc(mx, my, 1.3 * GS);
            ctx.fill();
          }
        }
        if (planet.classId === 'storm') {
          ctx.strokeStyle = 'rgba(230,235,255,0.5)';
          ctx.beginPath();
          ctx.ellipse(px, py, (CS ? 9.6 : 6.4) * GS, (CS ? 9.6 : 6.4) * GS * 0.36 * SY, -0.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (state.scanned.has(pid)) {
          ctx.strokeStyle = 'rgba(140,240,170,0.8)';
          disc(px, py, CS ? pr + 2.2 : 5.0);
          ctx.stroke();
        }
      }
    }
  }

  // --- Anomalies: badged glyphs -----------------------------------------
  for (const a of state.anomalies) {
    const [ax, ay] = TM(a.x, a.z);
    const kind = ANOMALY_KINDS.find((k) => k.id === a.kindId);
    // An unvisited site inside the dark glows gold in the deep
    // field: the chart admits the sites shine where nothing else
    // does, which is why their badges are gold at all.
    if (CS && !a.visited && lightStateAt(a.x, a.z, state.elapsed) === 'umbra') {
      ctx.drawImage(GLOW_GOLD, ax - 17, ay - 17, 34, 34);
    }
    ctx.beginPath();
    ctx.arc(ax, ay, 9, 0, Math.PI * 2);
    ctx.fillStyle = a.visited ? 'rgba(60,90,70,0.35)' : 'rgba(90,70,16,0.4)';
    ctx.fill();
    ctx.strokeStyle = a.visited ? 'rgba(120,170,140,0.5)' : 'rgba(242,193,78,0.75)';
    ctx.stroke();
    ctx.fillStyle = a.visited ? '#7fae8f' : '#f2c14e';
    ctx.font = '12px system-ui';
    ctx.fillText(kind ? kind.glyph : '?', ax - 5, ay + 4);
    placedRects.push([ax - 10, ay - 10, 20, 20]);
    if (!a.visited) {
      const nameText = kind ? kind.name.toUpperCase() : '';
      ctx.font = '600 9px system-ui';
      const nw = ctx.measureText(nameText).width;
      // Badges near the right edge wear their name on the left, so the
      // name never runs off the chart into the log panel.
      const flip = ax + 14 + nw > w - 6;
      labelQueue.push({ x: flip ? ax - 14 - nw : ax + 12, y: ay + 3, altY: ay + 17, text: nameText, prio: 2, font: '600 9px system-ui', color: 'rgba(242,201,120,0.8)' });
    }
  }

  // --- The ship's track ---------------------------------------------------
  if (state.track.length > 1) {
    ctx.strokeStyle = 'rgba(242,193,78,0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    state.track.forEach(([x, z], i) => {
      const [mx, my] = TM(x, z);
      if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
    });
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  const [shipX, shipY] = TM(state.flight.position.x, state.flight.position.z);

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
    const [tx, ty] = planetChartPos.get(planet.id) || TM(star.x, star.z);
    const isNext = idx === 0;
    // Price the course in world space first: total units, and units
    // in umbra — the same stepped walk then paints the line, so the
    // price and the picture can never disagree.
    const wx = star.x - state.flight.position.x;
    const wz = star.z - state.flight.position.z;
    const dist = Math.hypot(wx, wz);
    let dark = 0;
    const steps = 24;
    const stepDark = [];
    for (let sIdx = 1; sIdx <= steps; sIdx++) {
      const px2 = state.flight.position.x + (wx * sIdx) / steps;
      const pz2 = state.flight.position.z + (wz * sIdx) / steps;
      const inDark = lightStateAt(px2, pz2, state.elapsed) === 'umbra';
      stepDark.push(inDark);
      if (inDark) dark += dist / steps;
    }
    // The next course wears a soft glow under its dashes in the
    // deep field: the one route that matters should feel lit.
    if (CS && isNext) {
      ctx.strokeStyle = 'rgba(242,193,78,0.10)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(shipX, shipY);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.lineWidth = 1;
    }
    ctx.strokeStyle = isNext ? 'rgba(242,193,78,0.85)' : 'rgba(242,193,78,0.3)';
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(shipX, shipY);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    // The dark stretch of the course is overdrawn solid cyan: the tag
    // prices the crossing, the line itself shows where it happens.
    ctx.strokeStyle = isNext ? 'rgba(140,240,255,0.9)' : 'rgba(140,240,255,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    let penDown = false;
    for (let sIdx = 0; sIdx < steps; sIdx++) {
      const ax = shipX + ((tx - shipX) * sIdx) / steps;
      const ay = shipY + ((ty - shipY) * sIdx) / steps;
      const bx = shipX + ((tx - shipX) * (sIdx + 1)) / steps;
      const by = shipY + ((ty - shipY) * (sIdx + 1)) / steps;
      if (stepDark[sIdx]) {
        if (!penDown) { ctx.moveTo(ax, ay); penDown = true; }
        ctx.lineTo(bx, by);
      } else {
        penDown = false;
      }
    }
    ctx.stroke();
    ctx.lineWidth = 1;
    const tag = `${isNext ? 'NEXT · ' : ''}BEACON ${ROMAN[planet.beacon - 1]} · ${Math.round(dist)} FUEL · ${Math.round(dark)} IN DARK`;
    ctx.font = '700 11px system-ui';
    const tw = ctx.measureText(tag).width + 14;
    // The tag rides the course line, but not into a pile-up: try the
    // midpoint first, then slide along the line until it sits clear
    // of everything already placed — and if no slide is fully clear,
    // keep the one that overlaps least, never a blind last choice.
    let mxp = (shipX + tx) / 2;
    let myp = (shipY + ty) / 2;
    let tagArea = Infinity;
    for (const f of [0.5, 0.35, 0.65, 0.22, 0.78]) {
      const cxp = shipX + (tx - shipX) * f;
      const cyp = shipY + (ty - shipY) * f;
      const rect = [cxp - tw / 2, cyp - 11, tw, 20];
      if (labelFits(rect)) { mxp = cxp; myp = cyp; tagArea = 0; break; }
      let area = 0;
      for (const p of placedRects) {
        const ox = Math.max(0, Math.min(rect[0] + rect[2], p[0] + p[2]) - Math.max(rect[0], p[0]));
        const oy = Math.max(0, Math.min(rect[1] + rect[3], p[1] + p[3]) - Math.max(rect[1], p[1]));
        area += ox * oy;
      }
      if (area < tagArea) { tagArea = area; mxp = cxp; myp = cyp; }
    }
    placedRects.push([mxp - tw / 2, myp - 11, tw, 20]);
    deferredDraws.push(() => {
      ctx.fillStyle = 'rgba(8,12,24,0.88)';
      ctx.fillRect(mxp - tw / 2, myp - 11, tw, 20);
      ctx.strokeStyle = isNext ? 'rgba(242,193,78,0.7)' : 'rgba(242,193,78,0.3)';
      ctx.strokeRect(mxp - tw / 2, myp - 11, tw, 20);
      ctx.fillStyle = isNext ? '#ffd98a' : 'rgba(255,217,138,0.55)';
      ctx.font = '700 11px system-ui';
      ctx.fillText(tag, mxp - tw / 2 + 7, myp + 3.5);
    });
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
  {
    const shipLabel = 'KESTREL-VERGE — YOU';
    const sw = ctx.measureText(shipLabel).width;
    const spots = shipX > w * 0.62
      ? [[shipX - 14 - sw, shipY + 4], [shipX - sw / 2, shipY + 26], [shipX + 14, shipY + 4]]
      : [[shipX + 14, shipY + 4], [shipX - sw / 2, shipY + 26], [shipX - 14 - sw, shipY + 4]];
    let [lx, ly] = spots[0];
    for (const [sx2, sy2] of spots) {
      lx = sx2; ly = sy2;
      if (labelFits([sx2, sy2 - 11, sw, 15])) break;
    }
    placedRects.push([lx, ly - 11, sw, 15]);
    deferredDraws.push(() => {
      ctx.fillStyle = '#ffe9a8';
      ctx.font = '700 13px system-ui';
      ctx.fillText(shipLabel, lx, ly);
    });
  }

  // --- The heart-star -------------------------------------------------------
  // The centre of the chart is a sun, not a marker: a wide corona,
  // eight short rays, and a bright core the whole map orbits.
  // The deep field's sun wears an anamorphic streak: a thin
  // horizontal flare through the Heart, the way a real bright
  // source prints on a lens — the chart's one cinematic gesture.
  if (CS) {
    const streak = ctx.createLinearGradient(cx - R * 0.55, 0, cx + R * 0.55, 0);
    streak.addColorStop(0, 'rgba(255,220,150,0)');
    streak.addColorStop(0.5, 'rgba(255,220,150,0.20)');
    streak.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = streak;
    ctx.fillRect(cx - R * 0.55, cy - 2, R * 1.1, 4);
    ctx.fillStyle = 'rgba(255,220,150,0.05)';
    ctx.fillRect(cx - R * 0.55, cy - 8, R * 1.1, 16);
  }
  ctx.drawImage(GLOW_HEART, cx - (CS ? 54 : 46), cy - (CS ? 54 : 46), CS ? 108 : 92, CS ? 108 : 92);
  ctx.strokeStyle = 'rgba(255,214,140,0.4)';
  for (let i = 0; i < 8; i++) {
    const ra = (i / 8) * Math.PI * 2 + 0.39;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ra) * (CS ? 19 : 16), cy + Math.sin(ra) * (CS ? 19 : 16));
    ctx.lineTo(cx + Math.cos(ra) * (CS ? 29 : 24), cy + Math.sin(ra) * (CS ? 29 : 24));
    ctx.stroke();
  }
  ctx.fillStyle = '#ffdf9e';
  ctx.beginPath();
  ctx.arc(cx, cy, CS ? 15.5 : 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6dd';
  ctx.beginPath();
  ctx.arc(cx, cy, CS ? 8.5 : 7, 0, Math.PI * 2);
  ctx.fill();
  placedRects.push([cx - 74, cy - 14, 196, 30]);
  ctx.fillStyle = '#e8f2ff';
  ctx.font = '700 12px system-ui';
  ctx.fillText('THE HEART', cx + 16, cy);
  ctx.font = '600 9px system-ui';
  ctx.fillStyle = 'rgba(200,220,255,0.6)';
  ctx.fillText('SAILS DRINK HERE', cx + 16, cy + 12);

  // --- The chart key ---------------------------------------------------------
  // On a framed chart the key anchors to the sheet, not to the Heart:
  // the zoom would otherwise throw it off the canvas entirely.
  const kx = frame ? 424 : cx - R * 0.80;
  const ky = frame ? 464 : (style === 'D' ? cy + R * SY * 0.52 : cy + R * 0.33);
  ctx.fillStyle = 'rgba(6,10,20,0.85)';
  ctx.fillRect(kx, ky, 206, 166);
  ctx.strokeStyle = 'rgba(140,180,240,0.35)';
  ctx.strokeRect(kx, ky, 206, 166);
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
  keyRow(5, (x, y) => { ctx.strokeStyle = 'rgba(140,240,255,0.95)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.stroke(); ctx.lineWidth = 1; }, 'cyan stretch — course in the dark');
  keyRow(6, (x, y) => { ctx.strokeStyle = 'rgba(140,240,255,0.6)'; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.stroke(); ctx.setLineDash([]); }, 'dashed wedge — the dark in 1 sol');
  placedRects.push([kx, ky, 206, 166]);

  // --- Deferred ink: the umbra label, course tags, ship label --------
  // The plate keeps clear of both HUD panels: its anchor rides the
  // wedge, but the ink itself clamps into the open water between
  // them — a label half under the log panel reads as a misprint.
  const plateX = Math.max(330, Math.min(umbraJob.x - 109, 975 - 262));
  ctx.fillStyle = 'rgba(5,8,18,0.72)';
  ctx.fillRect(plateX, umbraJob.y - 14, 262, 36);
  ctx.fillStyle = '#8ef7ff';
  ctx.font = '700 14px system-ui';
  ctx.fillText('UMBRA — NO HARVEST · RUINS GLOW', plateX + 4, umbraJob.y);
  ctx.font = '600 11px system-ui';
  ctx.fillStyle = 'rgba(160,230,255,0.85)';
  // A countdown to a bearing you already sit inside reads as 0.0 and
  // says nothing; when the ship is in the dark the line states that
  // instead, and the countdown runs only while it still means time.
  ctx.fillText(umbraJob.shipLight === 'umbra'
    ? 'YOU ARE IN THE DARK — HARVEST ×0'
    : `ITS SWEEP REACHES YOUR BEARING IN ${umbraJob.sols.toFixed(1)} SOLS`, plateX + 4, umbraJob.y + 16);
  for (const draw of deferredDraws) draw();

  // --- The names, drawn last under arbitration -------------------------
  // Beacons first, then anomaly names, then star names. Each takes the
  // first of its candidate spots that collides with nothing placed;
  // beacon names are never dropped, only moved.
  labelQueue.sort((a, b) => a.prio - b.prio);
  for (const job of labelQueue) {
    ctx.font = job.font;
    const tw = ctx.measureText(job.text).width;
    // Names whose home spot sits in the banner's shadow at the top of
    // the screen try their below-the-dot spot first — a name half-cut
    // by the headline reads as a printing error, not a star. Every
    // name gets four candidate spots (right/left × above/below); a
    // beacon that fits nowhere takes the spot that overlaps least —
    // never a blind default.
    const spots = job.beacon
      ? (job.anchorY < 182
        ? [[job.x, job.anchorY + 19], [job.x, job.y], [job.anchorX - 10 - tw, job.anchorY + 19], [job.anchorX - 10 - tw, job.anchorY + 4]]
        : [[job.x, job.y], [job.anchorX - 10 - tw, job.anchorY + 4], [job.x, job.anchorY - 10], [job.anchorX - 10 - tw, job.anchorY - 10]])
      : (job.altY !== undefined
        ? [[job.x, job.y], [job.x, job.altY], [job.x - tw - 14, job.y], [job.x - tw - 14, job.altY]]
        : [[job.x, job.y], [job.x - tw - 14, job.y]]);
    let drawn = false;
    let worstSpot = null;
    let worstArea = Infinity;
    for (const [lx, ly] of spots) {
      const rect = [lx, ly - 10, tw + 3, 14];
      // A star name that would print half off the sheet is worse
      // than no name: on a framed chart the rim stars keep their
      // dots and lose their labels instead of clipping at the edge.
      const onSheet = job.prio !== 3 || (rect[0] >= 4 && rect[1] >= 4 && rect[0] + rect[2] <= w - 4 && rect[1] + rect[3] <= h - 4);
      if (onSheet && labelFits(rect)) {
        // Every name wears a dark backing, beacons strongest: a name
        // may sit over dots, rings and course lines — never under
        // them, and never washed out by a glow behind it.
        ctx.fillStyle = job.beacon ? 'rgba(5,10,20,0.8)' : (job.prio === 2 ? 'rgba(5,10,20,0.62)' : 'rgba(4,8,16,0.66)');
        ctx.fillRect(lx - 3, ly - 11, tw + 6, 15);
        ctx.fillStyle = job.color;
        ctx.fillText(job.text, lx, ly);
        placedRects.push(rect);
        drawn = true;
        break;
      }
      if (job.beacon) {
        let area = 0;
        for (const p of placedRects) {
          const ox = Math.max(0, Math.min(rect[0] + rect[2], p[0] + p[2]) - Math.max(rect[0], p[0]));
          const oy = Math.max(0, Math.min(rect[1] + rect[3], p[1] + p[3]) - Math.max(rect[1], p[1]));
          area += ox * oy;
        }
        if (area < worstArea) { worstArea = area; worstSpot = [lx, ly]; }
      }
    }
    if (!drawn && job.beacon && worstSpot) {
      const [lx, ly] = worstSpot;
      ctx.fillStyle = 'rgba(5,10,20,0.78)';
      ctx.fillRect(lx - 3, ly - 11, tw + 6, 15);
      ctx.fillStyle = job.color;
      ctx.fillText(job.text, lx, ly);
      placedRects.push([lx, ly - 10, tw + 3, 14]);
    }
  }
}
