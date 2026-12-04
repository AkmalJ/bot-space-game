// The paintbox for the 2D Umbra Verge: every sprite in the game is
// painted once onto an offscreen canvas — planets with continents and
// weather, the ship as an illustrated vessel, ruins as lit monuments —
// and then blitted each frame. Painted art is the whole point of the
// rebuild: gradients, grain and glow laid down deliberately, pixel by
// pixel, instead of primitives hoping to read as places.

import { mulberry32, rngRange } from './seededRandom.js';

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgba(hex, a) {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

// A soft radial glow sprite in any colour.
export function paintGlow(color = 'rgba(255,255,255,1)', size = 128) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, color);
  g.addColorStop(0.35, color.replace(/[\d.]+\)$/, '0.32)'));
  g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

// A nebula cloud: dozens of soft ellipses laid over each other with
// darker bites taken out, so the cloud has a body and a torn edge.
export function paintNebula(seed, colorA, colorB, size = 256) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rng = mulberry32(seed);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 110; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.pow(rng(), 1.6) * size * 0.34;
    const x = size / 2 + Math.cos(a) * r;
    const y = size / 2 + Math.sin(a) * r * 0.72;
    const rad = rngRange(rng, 12, 52);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    const col = rng() < 0.6 ? colorA : colorB;
    g.addColorStop(0, rgba(col, 0.055));
    g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.pow(rng(), 1.4) * size * 0.3;
    const x = size / 2 + Math.cos(a) * r;
    const y = size / 2 + Math.sin(a) * r * 0.7;
    const rad = rngRange(rng, 10, 34);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, 'rgba(0,0,0,0.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

// A tileable star layer: pinpoints of varied size, temperature and
// brightness, a few with cross sparkle.
export function paintStarTile(seed, count, size = 512) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rng = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const warm = rng();
    const col = warm < 0.16 ? '255,214,150' : warm < 0.42 ? '170,205,255' : '235,242,255';
    const a = 0.25 + rng() * 0.75;
    const r = rng() < 0.05 ? 1.9 : rng() < 0.3 ? 1.2 : 0.7;
    ctx.fillStyle = `rgba(${col},${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (r > 1.7) {
      ctx.fillStyle = `rgba(${col},${(a * 0.4).toFixed(2)})`;
      ctx.fillRect(x - 5, y - 0.5, 10, 1);
      ctx.fillRect(x - 0.5, y - 5, 1, 10);
    }
  }
  return c;
}

// A planet's skin, painted for a disc: the class palette laid down as
// continents, bands, caps and cracks. Drawn unlit — the light is laid
// over it at render time, from the heart-star's true direction.
export function paintPlanetSkin(cls, seed, size = 192) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rng = mulberry32(seed);
  const pal = cls.palette;
  const cx = size / 2;
  const cy = size / 2;
  const R = size / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = pal[1];
  ctx.fillRect(0, 0, size, size);
  const blob = (color, alpha, rMin, rMax, n) => {
    for (let i = 0; i < n; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rad = rngRange(rng, rMin, rMax);
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, rgba(color, alpha));
      g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  if (cls.id === 'storm') {
    // Horizontal weather bands with wavy edges and one great spot.
    for (let i = 0; i < 15; i++) {
      const y = (i / 15) * size + rngRange(rng, -4, 4);
      ctx.fillStyle = rgba(pal[i % 2 ? 2 : 3], 0.5);
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= size; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.05 + i * 2.2) * 3.5);
      ctx.lineTo(size, y + size / 15);
      ctx.lineTo(0, y + size / 15);
      ctx.fill();
    }
    const spot = ctx.createRadialGradient(cx + R * 0.3, cy + R * 0.22, 2, cx + R * 0.3, cy + R * 0.22, R * 0.3);
    spot.addColorStop(0, rgba('#ffd9a0', 0.85));
    spot.addColorStop(1, rgba('#ffd9a0', 0));
    ctx.fillStyle = spot;
    ctx.beginPath();
    ctx.arc(cx + R * 0.3, cy + R * 0.22, R * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    blob(pal[0], 0.55, R * 0.2, R * 0.62, 9);
    blob(pal[2], 0.5, R * 0.14, R * 0.44, 12);
    blob(pal[3], 0.34, R * 0.08, R * 0.3, 10);
    blob(pal[4], 0.2, R * 0.05, R * 0.16, 8);
  }
  if (cls.id === 'frozen' || cls.id === 'ocean') {
    const capT = ctx.createLinearGradient(0, 0, 0, size * 0.3);
    capT.addColorStop(0, rgba('#f4faff', 0.95));
    capT.addColorStop(1, rgba('#f4faff', 0));
    ctx.fillStyle = capT;
    ctx.fillRect(0, 0, size, size * 0.3);
    const capB = ctx.createLinearGradient(0, size, 0, size * 0.76);
    capB.addColorStop(0, rgba('#f4faff', 0.85));
    capB.addColorStop(1, rgba('#f4faff', 0));
    ctx.fillStyle = capB;
    ctx.fillRect(0, size * 0.76, size, size * 0.24);
  }
  if (cls.id === 'ember') {
    // Lava cracks: jagged bright veins across a cooling crust.
    ctx.strokeStyle = rgba(pal[4], 0.9);
    ctx.shadowColor = pal[3];
    ctx.shadowBlur = 5;
    for (let i = 0; i < 9; i++) {
      ctx.lineWidth = rngRange(rng, 0.8, 2.2);
      ctx.beginPath();
      let x = rng() * size;
      let y = rng() * size;
      ctx.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        x += rngRange(rng, -26, 26);
        y += rngRange(rng, -18, 18);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  }
  if (cls.id === 'relic') {
    // Ley lines: the geometry the ancients cut into the world, faintly lit.
    ctx.strokeStyle = rgba(pal[4], 0.5);
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(cx + rngRange(rng, -R * 0.4, R * 0.4), cy + rngRange(rng, -R * 0.4, R * 0.4), rngRange(rng, R * 0.2, R * 0.7), rng() * 3, rng() * 3 + rngRange(rng, 1, 2.6));
      ctx.stroke();
    }
    ctx.fillStyle = rgba('#8ef7ff', 0.75);
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(rng() * size, rng() * size, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Fine grain over everything, so no surface is a flat fill.
  const img = ctx.getImageData(0, 0, size, size);
  const grainRng = mulberry32(seed ^ 0x51ab);
  for (let i = 0; i < img.data.length; i += 4) {
    const g = (grainRng() - 0.5) * 14;
    img.data[i] += g;
    img.data[i + 1] += g;
    img.data[i + 2] += g;
  }
  ctx.putImageData(img, 0, 0);
  ctx.restore();
  return c;
}

// Broken cloud wisps for ocean and garden worlds, alpha only.
export function paintCloudSkin(seed, size = 192) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rng = mulberry32(seed ^ 0x9e37);
  ctx.save();
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 46; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = rngRange(rng, 8, 30);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(248,251,255,${rngRange(rng, 0.1, 0.3)})`);
    g.addColorStop(1, 'rgba(248,251,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rad * 1.7, rad * 0.55, rng() * 0.6 - 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  return c;
}

// The Kestrel-Verge, painted nose-up: gold prow with the lantern orb
// between its fork prongs, panelled hull, survey ring, twin sail wings
// with solar-cell grids, engine bells at the tail.
export function paintShip(size = 220) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const s = size / 220;
  ctx.scale(s, s);
  // Sail wings (behind the hull) — narrow panels, so the silhouette
  // reads as a ship with wings, not a satellite with arrays.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(110 + side * 45, 130);
    ctx.rotate(side * 0.1);
    ctx.fillStyle = '#101f33';
    ctx.strokeStyle = '#c9a24d';
    ctx.lineWidth = 2.5;
    const w = 42;
    const h = 58;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 5);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(84,140,190,0.55)';
    ctx.lineWidth = 1;
    for (let gx = -w / 2 + 10; gx < w / 2 - 4; gx += 10) {
      ctx.beginPath();
      ctx.moveTo(gx, -h / 2 + 3);
      ctx.lineTo(gx, h / 2 - 3);
      ctx.stroke();
    }
    for (let gy = -h / 2 + 10; gy < h / 2 - 4; gy += 12) {
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 3, gy);
      ctx.lineTo(w / 2 - 3, gy);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Survey ring around the waist.
  ctx.strokeStyle = '#39424f';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(110, 118, 40, 13, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#8ef7ff';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(110 + Math.cos(a) * 40, 118 + Math.sin(a) * 13, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hull: a sleek dart, nose at the top.
  const hullGrad = ctx.createLinearGradient(84, 0, 136, 0);
  hullGrad.addColorStop(0, '#79828f');
  hullGrad.addColorStop(0.5, '#e8ecf2');
  hullGrad.addColorStop(1, '#79828f');
  ctx.beginPath();
  ctx.moveTo(110, 34);
  ctx.bezierCurveTo(126, 62, 130, 92, 126, 128);
  ctx.bezierCurveTo(124, 152, 118, 166, 110, 172);
  ctx.bezierCurveTo(102, 166, 96, 152, 94, 128);
  ctx.bezierCurveTo(90, 92, 94, 62, 110, 34);
  ctx.fillStyle = hullGrad;
  ctx.fill();
  ctx.strokeStyle = '#2c333f';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Gold prow band.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#c9a24d';
  ctx.fillRect(84, 30, 52, 26);
  ctx.fillStyle = '#39424f';
  ctx.fillRect(84, 150, 52, 24);
  // Panel lines and a cheatline.
  ctx.strokeStyle = 'rgba(30,38,50,0.4)';
  ctx.lineWidth = 1;
  for (const y of [72, 96, 128]) {
    ctx.beginPath();
    ctx.moveTo(88, y);
    ctx.lineTo(132, y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(201,162,77,0.85)';
  ctx.fillRect(88, 104, 44, 3.4);
  ctx.restore();
  // Canopy.
  const canGrad = ctx.createRadialGradient(104, 76, 1, 110, 84, 13);
  canGrad.addColorStop(0, '#bfeaff');
  canGrad.addColorStop(0.5, '#2c6d96');
  canGrad.addColorStop(1, '#0d2438');
  ctx.fillStyle = canGrad;
  ctx.beginPath();
  ctx.ellipse(110, 84, 9.5, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  // Fork prongs and the lantern.
  ctx.strokeStyle = '#c9a24d';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(99, 44);
  ctx.lineTo(103, 18);
  ctx.moveTo(121, 44);
  ctx.lineTo(117, 18);
  ctx.stroke();
  const orbGrad = ctx.createRadialGradient(110, 15, 0, 110, 15, 10);
  orbGrad.addColorStop(0, '#ffffff');
  orbGrad.addColorStop(0.45, '#aee6ff');
  orbGrad.addColorStop(1, 'rgba(84,200,238,0.15)');
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(110, 15, 10, 0, Math.PI * 2);
  ctx.fill();
  // Engine bells.
  ctx.fillStyle = '#20262f';
  ctx.fillRect(97, 170, 8, 9);
  ctx.fillRect(115, 170, 8, 9);
  return c;
}

// The thrust flame, drawn under the ship when it burns.
export function paintFlame(size = 90) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size * 0.2, 1, size / 2, size * 0.45, size * 0.5);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.3, 'rgba(140,220,255,0.8)');
  g.addColorStop(0.7, 'rgba(60,130,255,0.35)');
  g.addColorStop(1, 'rgba(60,130,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(size / 2, size * 0.42, size * 0.2, size * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

// The rover, side profile facing right: bevelled wedge hull, gold trim,
// three spoked wheels, a camera mast and its lamp bar at the front.
export function paintRover(w = 168, h = 104) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const s = w / 168;
  ctx.scale(s, s);
  // Wheels first (the hull overlaps their tops).
  for (const wx of [30, 84, 138]) {
    ctx.fillStyle = '#14181f';
    ctx.beginPath();
    ctx.arc(wx, 84, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c9a24d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(wx, 84, 8.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      ctx.moveTo(wx, 84);
      ctx.lineTo(wx + Math.cos(a) * 13, 84 + Math.sin(a) * 13);
    }
    ctx.stroke();
  }
  // Wedge hull.
  const hullGrad = ctx.createLinearGradient(0, 30, 0, 84);
  hullGrad.addColorStop(0, '#dfe5ee');
  hullGrad.addColorStop(0.6, '#98a2b1');
  hullGrad.addColorStop(1, '#5d6774');
  ctx.beginPath();
  ctx.moveTo(14, 78);
  ctx.lineTo(26, 44);
  ctx.lineTo(96, 34);
  ctx.lineTo(146, 44);
  ctx.lineTo(156, 78);
  ctx.closePath();
  ctx.fillStyle = hullGrad;
  ctx.fill();
  ctx.strokeStyle = '#232a34';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = '#c9a24d';
  ctx.fillRect(24, 58, 122, 4);
  // Rear panel light.
  ctx.fillStyle = '#ffb054';
  ctx.fillRect(17, 62, 7, 10);
  // Mast and lamp bar at the front.
  ctx.strokeStyle = '#2c333f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(132, 40);
  ctx.lineTo(138, 14);
  ctx.stroke();
  ctx.fillStyle = '#e8ecf2';
  ctx.fillRect(124, 8, 30, 8);
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(152, 12, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(128, 12, 3.6, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

// A surface monument, standing on the canvas's bottom edge: the beacon
// shrine, towers, a vault gate, or a crystal cluster — stone silhouettes
// in the class palette with their lit parts already glowing.
export function paintRuin(kind, palette, seed, w = 240, h = 240) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = mulberry32(seed);
  const stone = palette[1];
  const stoneDark = palette[0];
  const stoneLight = palette[2];
  const glow = '#8ef7ff';
  const base = h - 6;
  ctx.lineWidth = 2;
  const stoneFill = (path) => {
    // A vertical grade — lit crown, dark foot — plus a speckle pass,
    // so the stone is a material and not a flat silhouette.
    const grad = ctx.createLinearGradient(0, 30, 0, base);
    grad.addColorStop(0, stoneLight);
    grad.addColorStop(0.45, stone);
    grad.addColorStop(1, stoneDark);
    ctx.fillStyle = grad;
    path();
    ctx.fill();
    ctx.strokeStyle = rgba(palette[3], 0.5);
    ctx.stroke();
    ctx.save();
    path();
    ctx.clip();
    for (let i = 0; i < 130; i++) {
      ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.09)';
      ctx.beginPath();
      ctx.arc(rng() * w, rng() * h, rngRange(rng, 0.7, 2.4), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  if (kind.includes('beacon plinth')) {
    // Stepped dais, glyph monolith, floating core.
    for (const [rw, rh, y] of [[150, 16, 0], [112, 15, 15], [74, 14, 29]]) {
      stoneFill(() => {
        ctx.beginPath();
        ctx.ellipse(w / 2, base - y - rh / 2, rw / 2, rh / 2 + 3, 0, 0, Math.PI * 2);
      });
    }
    ctx.fillStyle = '#141a26';
    ctx.fillRect(w / 2 - 11, base - 128, 22, 86);
    ctx.strokeStyle = rgba(palette[3], 0.6);
    ctx.strokeRect(w / 2 - 11, base - 128, 22, 86);
    ctx.fillStyle = glow;
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 2; col++) {
        if (rng() < 0.6) ctx.fillRect(w / 2 - 7 + col * 9, base - 118 + row * 13, 5, 3);
      }
    }
    ctx.save();
    ctx.shadowColor = glow;
    ctx.shadowBlur = 16;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.moveTo(w / 2, base - 168);
    ctx.lineTo(w / 2 + 13, base - 146);
    ctx.lineTo(w / 2, base - 124);
    ctx.lineTo(w / 2 - 13, base - 146);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Corner obelisks with gold caps.
    for (const ox of [w / 2 - 66, w / 2 + 66]) {
      stoneFill(() => {
        ctx.beginPath();
        ctx.moveTo(ox - 6, base - 40);
        ctx.lineTo(ox - 3.4, base);
        ctx.lineTo(ox + 3.4, base);
        ctx.lineTo(ox + 6, base - 40);
        ctx.closePath();
      });
      ctx.fillStyle = '#c9a24d';
      ctx.fillRect(ox - 4, base - 46, 8, 6);
    }
  } else if (kind.includes('crystal') || kind.includes('orchard') || kind.includes('reef') || kind.includes('slag')) {
    for (let i = 0; i < 8; i++) {
      const x = 26 + i * 26 + rngRange(rng, -7, 7);
      const hh = rngRange(rng, 44, 128);
      const grd = ctx.createLinearGradient(x, base - hh, x, base);
      grd.addColorStop(0, rgba(palette[4], 0.95));
      grd.addColorStop(1, rgba(palette[2], 0.75));
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.moveTo(x - 9, base);
      ctx.lineTo(x, base - hh);
      ctx.lineTo(x + 9, base);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind.includes('tower') || kind.includes('temple') || kind.includes('gate') || kind.includes('observatory') || kind.includes('mast') || kind.includes('derelict')) {
    for (let i = 0; i < 3; i++) {
      const x = 52 + i * 66;
      const hh = [128, 168, 96][i];
      const lean = i === 2 ? 7 : 0;
      stoneFill(() => {
        ctx.beginPath();
        ctx.moveTo(x - 15, base);
        ctx.lineTo(x - 8 + lean, base - hh);
        ctx.lineTo(x + 8 + lean, base - hh);
        ctx.lineTo(x + 15, base);
        ctx.closePath();
      });
      ctx.fillStyle = glow;
      for (let wy = 0; wy < 3; wy++) {
        ctx.fillRect(x - 2 + lean * (wy / 3), base - hh + 18 + wy * (hh / 3.6), 4, 9);
      }
      ctx.save();
      ctx.shadowColor = glow;
      ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.arc(x + lean, base - hh - 7, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // A fallen column in front.
    ctx.fillStyle = stoneDark;
    ctx.beginPath();
    ctx.ellipse(w / 2 + 30, base - 7, 34, 8, 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Vault: a great wall, a dark door with a lit seam, two pillars.
    stoneFill(() => {
      ctx.beginPath();
      ctx.rect(w / 2 - 78, base - 118, 156, 118);
    });
    ctx.fillStyle = stoneLight;
    ctx.fillRect(w / 2 - 84, base - 130, 168, 12);
    const doorGrad = ctx.createLinearGradient(0, base - 96, 0, base);
    doorGrad.addColorStop(0, '#0a1220');
    doorGrad.addColorStop(1, '#16283e');
    ctx.fillStyle = doorGrad;
    ctx.fillRect(w / 2 - 21, base - 96, 42, 96);
    ctx.strokeStyle = glow;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w / 2, base - 96);
    ctx.lineTo(w / 2, base);
    ctx.stroke();
    for (const px of [w / 2 - 98, w / 2 + 98]) {
      stoneFill(() => {
        ctx.beginPath();
        ctx.rect(px - 9, base - 138, 18, 138);
      });
      ctx.fillStyle = stoneLight;
      ctx.fillRect(px - 13, base - 146, 26, 9);
    }
  }
  return c;
}

// The heart-star's face for the surface sky and the flight heart.
export function paintSun(size = 160) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, '#fff6d8');
  g.addColorStop(0.45, '#ffd98a');
  g.addColorStop(0.8, '#ff9e45');
  g.addColorStop(1, 'rgba(255,140,50,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}
