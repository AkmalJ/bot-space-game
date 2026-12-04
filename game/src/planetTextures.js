// Paints each planet's skin on a canvas: banded, mottled and cratered from
// its class palette and its own seed, so 192 worlds share eight families
// but no two skins. The painter runs once per planet at sector build and
// the result is a plain CanvasTexture — no image files, no network.

import { mulberry32, rngRange } from './seededRandom.js';

export function paintPlanetTexture(planetClass, seed, size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size / 2;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);
  const pal = planetClass.palette;

  // Base: horizontal climate bands blended from the palette.
  const bands = 9;
  for (let b = 0; b < bands; b++) {
    const t = b / (bands - 1);
    const idx = Math.min(pal.length - 1, Math.floor(Math.abs(Math.sin(t * Math.PI * 1.2 + seed % 3)) * pal.length));
    ctx.fillStyle = pal[idx];
    ctx.fillRect(0, (canvas.height / bands) * b, size, canvas.height / bands + 1);
  }
  // Weather swirls and continents: soft ellipses in lighter tones.
  for (let i = 0; i < 90; i++) {
    const x = rng() * size;
    const y = rng() * canvas.height;
    const r = rngRange(rng, 4, 26);
    ctx.fillStyle = pal[Math.floor(rng() * pal.length)];
    ctx.globalAlpha = rngRange(rng, 0.05, 0.22);
    ctx.beginPath();
    ctx.ellipse(x, y, r * rngRange(rng, 1, 2.6), r, rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Craters and dark patches.
  ctx.globalAlpha = 1;
  for (let i = 0; i < 42; i++) {
    const x = rng() * size;
    const y = rng() * canvas.height;
    const r = rngRange(rng, 1.5, 6);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Polar caps when the palette runs pale.
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, 'rgba(255,255,255,0.5)');
  grad.addColorStop(0.14, 'rgba(255,255,255,0)');
  grad.addColorStop(0.86, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(255,255,255,0.4)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, canvas.height);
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
