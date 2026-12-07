// Paints each planet's skin per-pixel from a seeded Perlin field, so a
// world is a place with geography — continents with coastlines, storm
// bands with a great spot, lava fields split by glowing cracks — not a
// striped ball. Three canvases come out of one field pass: the colour
// map, a bump map from the same field, and an emissive map for the
// classes that glow (ember cracks, storm charge, relic ley-lines).
// Painters run once per planet at sector build; plain CanvasTextures,
// no image files, no network.

import { mulberry32, rngRange, makeNoise2D, fbm2 } from '../core/seededRandom.js';

const GIANTS = new Set(['storm']);
const WATERS = new Set(['ocean', 'verdant', 'garden']);
const EMISSIVE_COLORS = { ember: '#ff5a1a', storm: '#9a6aff', relic: '#57e8ff' };

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixRgb(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

// A horizontal field with no seam: the field at x is blended toward the
// field one period back, so the texture wraps around the sphere cleanly.
function makeWrapField(noise, periodX, periodY) {
  return (x01, y01, octaves = 4) => {
    const nx = x01 * periodX;
    const ny = y01 * periodY;
    const a = fbm2(noise, nx, ny, octaves);
    const b = fbm2(noise, nx - periodX, ny, octaves);
    return a * (1 - x01) + b * x01;
  };
}

export function paintPlanetTexture(planetClass, seed, width = 512) {
  const height = width / 2;
  const pal = planetClass.palette.map(hexRgb);
  const noise = makeNoise2D(seed * 7919 + 13);
  const detail = makeNoise2D(seed * 31 + 7);
  const field = makeWrapField(noise, 5, 2.6);
  const isGiant = GIANTS.has(planetClass.id);
  const isWater = WATERS.has(planetClass.id);
  const glowColor = EMISSIVE_COLORS[planetClass.id] ? hexRgb(EMISSIVE_COLORS[planetClass.id]) : null;

  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = width;
  mapCanvas.height = height;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const glowCanvas = glowColor ? document.createElement('canvas') : null;
  if (glowCanvas) {
    glowCanvas.width = width;
    glowCanvas.height = height;
  }
  const mctx = mapCanvas.getContext('2d');
  const bctx = bumpCanvas.getContext('2d');
  const gctx = glowCanvas ? glowCanvas.getContext('2d') : null;
  const mImg = mctx.createImageData(width, height);
  const bImg = bctx.createImageData(width, height);
  const gImg = gctx ? gctx.createImageData(width, height) : null;
  if (gImg) {
    for (let i = 0; i < gImg.data.length; i += 4) {
      gImg.data[i + 3] = 255;
    }
  }

  for (let y = 0; y < height; y++) {
    const v = y / height; // 0 top (north pole) → 1 bottom
    const lat = Math.abs(v - 0.5) * 2; // 0 equator → 1 poles
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const idx = (y * width + x) * 4;
      let rgb;
      let bump;
      let glow = 0;
      if (isGiant) {
        // Storm bands: latitude bands warped hard by the field so they
        // churn instead of striping, plus a great warm oval spot.
        const warp = field(u, v, 3) * 0.24;
        const bandT = 0.5 + 0.5 * Math.sin((v + warp) * Math.PI * 7 + seed % 5);
        const bandIdx = Math.min(3.99, bandT * 4);
        rgb = mixRgb(pal[Math.floor(bandIdx)], pal[Math.min(4, Math.floor(bandIdx) + 1)], bandIdx % 1);
        const du = Math.min(Math.abs(u - 0.68), Math.abs(u - 0.68 + 1), Math.abs(u - 0.68 - 1));
        const spot = Math.exp(-((du * 3.4) ** 2 + ((v - 0.62) * 5.2) ** 2));
        rgb = mixRgb(rgb, [255, 214, 150], spot * 0.8);
        rgb = mixRgb(rgb, pal[4], spot * 0.35);
        const turb = field(u * 3 % 1, v, 4);
        rgb = mixRgb(rgb, pal[1], Math.max(0, turb) * 0.4);
        rgb = mixRgb(rgb, pal[0], Math.max(0, -turb) * 0.3);
        bump = 110 + bandT * 60;
        glow = Math.max(0, field((u + 0.37) % 1, v, 5)) > 0.42 ? (field((u + 0.37) % 1, v, 5) - 0.42) * 3.2 : 0;
      } else if (isWater) {
        // Ocean first, then land where the field rises past the coast.
        const n = field(u, v, 5);
        const coast = 0.02;
        if (n < coast) {
          const depth = Math.min(1, (coast - n) * 3.2);
          rgb = mixRgb(pal[2], pal[0], depth);
          bump = 70 - depth * 40;
        } else {
          const rise = Math.min(1, (n - coast) * 3.4);
          rgb = mixRgb(pal[2], pal[3], rise * 0.85);
          if (rise > 0.62) rgb = mixRgb(rgb, pal[4], (rise - 0.62) * 1.6);
          bump = 90 + rise * 110;
        }
        // Ice creeping in from the poles.
        const ice = Math.max(0, lat - 0.78 - field(u, v, 3) * 0.1) * 6;
        if (ice > 0) {
          rgb = mixRgb(rgb, [240, 248, 255], Math.min(1, ice));
          bump = Math.max(bump, 130);
        }
      } else {
        // Rocky worlds: highland / lowland from the field, craters of
        // colour where a second field spikes, dark maria in the lows.
        const n = field(u, v, 5);
        const t = Math.min(1, Math.max(0, n * 1.5 + 0.5));
        const seg = Math.min(3.99, t * 4);
        rgb = mixRgb(pal[Math.floor(seg)], pal[Math.min(4, Math.floor(seg) + 1)], seg % 1);
        const maria = field((u + 0.53) % 1, v, 3);
        if (maria < -0.18) rgb = mixRgb(rgb, pal[0], Math.min(0.7, (-maria - 0.18) * 2.4));
        bump = 60 + t * 130;
        if (planetClass.id === 'ember') {
          // Lava cracks: the bright ridges of a ridged field glow.
          const r = 1 - Math.abs(fbm2(detail, u * 9, v * 5, 3));
          if (r > 0.9) glow = Math.min(1, (r - 0.9) * 9);
        } else if (planetClass.id === 'relic') {
          // Ley-lines: thin bright seams along a field contour.
          const seam = Math.abs(field((u + 0.21) % 1, v, 4));
          if (seam < 0.035) glow = 1 - seam / 0.035;
        }
      }
      // Fine grain so nothing reads as flat vector fill.
      const grain = fbm2(detail, u * 26, v * 14, 2) * 14;
      mImg.data[idx] = Math.max(0, Math.min(255, rgb[0] + grain));
      mImg.data[idx + 1] = Math.max(0, Math.min(255, rgb[1] + grain));
      mImg.data[idx + 2] = Math.max(0, Math.min(255, rgb[2] + grain));
      mImg.data[idx + 3] = 255;
      const bv = Math.max(0, Math.min(255, bump + grain));
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
      if (gImg && glowColor) {
        gImg.data[idx] = glowColor[0] * glow;
        gImg.data[idx + 1] = glowColor[1] * glow;
        gImg.data[idx + 2] = glowColor[2] * glow;
      }
    }
  }
  mctx.putImageData(mImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);
  if (gctx) gctx.putImageData(gImg, 0, 0);

  // Craters stamped over the rocky worlds: a dark bowl, a lit rim.
  if (!isGiant && !isWater) {
    const rng = mulberry32(seed * 17 + 3);
    for (let i = 0; i < 26; i++) {
      const x = rng() * width;
      const y = height * 0.12 + rng() * height * 0.76;
      const r = rngRange(rng, 1.5, 5.5);
      mctx.fillStyle = 'rgba(0,0,0,0.28)';
      mctx.beginPath();
      mctx.arc(x, y, r, 0, Math.PI * 2);
      mctx.fill();
      mctx.fillStyle = 'rgba(255,255,255,0.16)';
      mctx.beginPath();
      mctx.arc(x - r * 0.35, y - r * 0.35, r * 0.55, 0, Math.PI * 2);
      mctx.fill();
    }
  }
  return { map: mapCanvas, bump: bumpCanvas, emissive: glowCanvas };
}

// A shared cloud skin per water class: white noise-field wisps with a
// transparent alpha, wrapped on a slightly larger sphere than the world.
export function paintCloudTexture(seed, width = 192) {
  const height = width / 2;
  const noise = makeNoise2D(seed * 104729 + 5);
  const field = makeWrapField(noise, 4, 2.2);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    const v = y / height;
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const idx = (y * width + x) * 4;
      const n = field(u, v, 4) + fbm2(noise, u * 14, v * 8, 2) * 0.3;
      const a = Math.max(0, Math.min(1, (n - 0.06) * 3.4));
      img.data[idx] = 245;
      img.data[idx + 1] = 249;
      img.data[idx + 2] = 255;
      img.data[idx + 3] = a * 215;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// A ring skin: transparent except for icy bands across its height, with
// grain along its length. flightScene remaps the ring geometry's UVs so
// u runs around the ring and v runs across it.
export function paintRingTexture(seed, width = 256, height = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(width, height);
  const rng = mulberry32(seed * 331 + 19);
  const rowAlpha = new Float32Array(height);
  for (let y = 0; y < height; y++) {
    const t = y / height;
    let a = 0.12 + 0.5 * Math.exp(-(((t - 0.3) / 0.13) ** 2)) + 0.65 * Math.exp(-(((t - 0.62) / 0.09) ** 2)) + 0.4 * Math.exp(-(((t - 0.85) / 0.06) ** 2));
    if (t < 0.06 || t > 0.97) a *= 0.25;
    rowAlpha[y] = Math.min(1, a) * (0.85 + rng() * 0.3);
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const grain = 0.82 + 0.36 * Math.abs(Math.sin(x * 0.7 + y * 2.1 + seed));
      const a = Math.max(0, Math.min(1, rowAlpha[y] * grain));
      img.data[idx] = 205;
      img.data[idx + 1] = 216;
      img.data[idx + 2] = 236;
      img.data[idx + 3] = a * 235;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// A nebula skin: two Perlin fields — one carves the cloud's shape, the
// other mixes its colours — so deep space has weather with structure,
// not round glow blobs. Painted once per hue family, shared by sprites.
export function paintNebulaTexture(seed, colorA, colorB, width = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = width;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(width, width);
  const shape = makeNoise2D(seed * 37 + 3);
  const hue = makeNoise2D(seed * 91 + 17);
  const ca = hexRgb(colorA);
  const cb = hexRgb(colorB);
  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const u = x / width;
      const v = y / width;
      const d = Math.hypot(u - 0.5, v - 0.5) * 2;
      const n = fbm2(shape, u * 5, v * 5, 5) + (1 - d) * 0.55;
      const a = Math.max(0, Math.min(1, (n - 0.28) * 2.6)) * Math.max(0, 1 - d * 0.85);
      const t = Math.min(1, Math.max(0, fbm2(hue, u * 3 + 9, v * 3, 3) * 1.6 + 0.5));
      const rgb = mixRgb(ca, cb, t);
      img.data[idx] = rgb[0];
      img.data[idx + 1] = rgb[1];
      img.data[idx + 2] = rgb[2];
      img.data[idx + 3] = a * 235;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// A distant spiral galaxy: arms wound out of a bright core, alpha only
// where the arms run. A few of these hang at the sector's edge.
export function paintGalaxyTexture(seed, width = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = width;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(width, width);
  const noise = makeNoise2D(seed * 53 + 7);
  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const dx = x / width - 0.5;
      const dy = y / width - 0.5;
      const r = Math.hypot(dx, dy) * 2;
      const ang = Math.atan2(dy, dx);
      const arm = 0.5 + 0.5 * Math.sin(ang * 2 + r * 9 - seed % 3);
      const dust = fbm2(noise, x / width * 6, y / width * 6, 3) * 0.3;
      const a = Math.max(0, (arm * 0.75 + dust)) * Math.exp(-r * 2.6) + Math.exp(-r * 9) * 0.9;
      img.data[idx] = 214;
      img.data[idx + 1] = 226;
      img.data[idx + 2] = 255;
      img.data[idx + 3] = Math.max(0, Math.min(1, a)) * 230;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// The heart-star's skin: granulated fire, bright heart, dark freckles.
export function paintStarTexture(seed, width = 256) {
  const height = width / 2;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(width, height);
  const noise = makeNoise2D(seed * 17 + 5);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const n = fbm2(noise, (x / width) * 10, (y / height) * 5, 4);
      const t = Math.min(1, Math.max(0, n * 1.7 + 0.55));
      const rgb = mixRgb(mixRgb([214, 110, 20], [255, 178, 64], t), [255, 240, 190], Math.max(0, t - 0.72) * 2.6);
      img.data[idx] = rgb[0];
      img.data[idx + 1] = rgb[1];
      img.data[idx + 2] = rgb[2];
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// The inside of the sky for flight: one big painted dome so that
// EVERY direction a pilot can face has weather in it — nebula clouds
// in five hue families, a galactic band with its own star clusters,
// and four thousand stars over a deep blue-black. The point shells
// still fly in front of it for parallax; the dome is the guarantee
// that no heading ever looks into a void.
export function paintSpaceDomeTexture(seed, width = 2048, height = 1024) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);
  const base = ctx.createLinearGradient(0, 0, 0, height);
  base.addColorStop(0, '#01020a');
  base.addColorStop(0.5, '#030818');
  base.addColorStop(1, '#01020a');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);
  // The galactic band: a soft bright river tilted across the sky.
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate(-0.32);
  const band = ctx.createLinearGradient(0, -190, 0, 190);
  band.addColorStop(0, 'rgba(160,190,255,0)');
  band.addColorStop(0.5, 'rgba(170,200,255,0.065)');
  band.addColorStop(1, 'rgba(160,190,255,0)');
  ctx.fillStyle = band;
  ctx.fillRect(-width, -190, width * 2, 380);
  for (let i = 0; i < 1100; i++) {
    const x = rngRange(rng, -width, width);
    const y = (rng() + rng() + rng() - 1.5) * 130;
    ctx.fillStyle = `rgba(210,225,255,${rngRange(rng, 0.15, 0.6)})`;
    ctx.fillRect(x, y, rngRange(rng, 0.6, 1.7), rngRange(rng, 0.6, 1.7));
  }
  ctx.restore();
  // Nebula clouds: big soft radial blooms, some stretched, each with
  // a brighter heart so the colour reads as gas, not fog.
  const families = [[96, 44, 168], [22, 92, 128], [150, 44, 96], [36, 64, 168], [150, 104, 36], [64, 30, 128]];
  for (let i = 0; i < 17; i++) {
    const [r, g, b] = families[i % families.length];
    const x = rng() * width;
    const y = height * 0.16 + rng() * height * 0.68;
    const rad = rngRange(rng, 150, 470);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rngRange(rng, 1, 2.1), 1);
    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, rad);
    grad.addColorStop(0, `rgba(${r},${g},${b},${rngRange(rng, 0.08, 0.13)})`);
    grad.addColorStop(0.55, `rgba(${r},${g},${b},0.04)`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(-rad, -rad, rad * 2, rad * 2);
    ctx.restore();
    if (rng() < 0.7) {
      const core = ctx.createRadialGradient(x, y, 2, x, y, rad * 0.34);
      core.addColorStop(0, `rgba(${Math.min(255, r + 70)},${Math.min(255, g + 70)},${Math.min(255, b + 70)},0.065)`);
      core.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = core;
      ctx.fillRect(x - rad * 0.34, y - rad * 0.34, rad * 0.68, rad * 0.68);
    }
  }
  // The star field proper: four thousand points, a few dozen heroes.
  for (let i = 0; i < 4200; i++) {
    const x = rng() * width;
    const y = rng() * height;
    const pick = rng();
    const col = pick < 0.55 ? '225,235,255' : (pick < 0.8 ? '170,200,255' : '255,224,178');
    const s = rngRange(rng, 0.6, 1.9);
    ctx.fillStyle = `rgba(${col},${rngRange(rng, 0.25, 0.95)})`;
    ctx.fillRect(x, y, s, s);
  }
  for (let i = 0; i < 90; i++) {
    const x = rng() * width;
    const y = rng() * height;
    const rad = rngRange(rng, 5, 11);
    const glow = ctx.createRadialGradient(x, y, 0.5, x, y, rad);
    glow.addColorStop(0, 'rgba(255,255,255,0.85)');
    glow.addColorStop(0.25, 'rgba(200,220,255,0.28)');
    glow.addColorStop(1, 'rgba(200,220,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  return canvas;
}

// A small radial sprite texture for glows, stars and the scan ring.
export function paintGlowSprite(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.45)'));
  grad.addColorStop(1, outer);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return canvas;
}
