// The surface of a landed planet, built to be unmistakably NOT Earth:
// a violet-black sky ruled by a ringed sister world and a small hard
// moon, black plum ground shot through with glowing ley cracks, crystal
// spires for trees, obsidian ruins, and — in the umbra — the Eclipser's
// disc parked across the parent star. The rover drives the Processional
// Way to the beacon shrine; its headlight is a real spotlight and a warm
// fill rides with it, so searching a ruin at night feels like searching.
// The sky furniture is placed relative to the shrine's bearing, so the
// composed frame — rover, lit way, shrine, ringed world, eclipse — is
// the shot the landing actually gives you.

import * as THREE from 'three';
import { mulberry32, rngRange, makeNoise2D, fbm2 } from '../core/seededRandom.js';
import { buildRover } from '../flight/shipModel.js';
import { makeTextSprite } from '../flight/flightScene.js';
import { paintPlanetTexture, paintGlowSprite, paintStarTexture, paintCloudTexture } from './planetTextures.js';
import { planetClassById } from '../voyage/planetClasses.js';

// The ground skin: real regolith, built in layers the way a planet's
// surface actually reads — a Perlin base in the class palette, then
// maria patches and dust drifts laid soft over it, then the hard detail
// a rover's headlight rakes across: craters with a lit rim and a
// shadowed bowl, hundreds of embedded pebbles each with its own
// highlight, hairline fractures, and fine grain over everything. Flat
// noise alone reads as plastic; features at the rover's own scale are
// what make it read as ground. Night landings keep the palette's dark
// register — lamplight, not albedo, decides what reads bright.
function paintGroundTexture(palette, seed, rich = false) {
  const hex = (h) => {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const cDark = hex(palette[0]);
  const cMid = hex(palette[1]);
  const cLight = hex(palette[2]);
  const cPale = hex(palette[3]);
  const rgba = (rgb, a) => `rgba(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0},${a})`;
  const mix = (a, b, t) => a.map((c, i) => c + (b[i] - c) * t);
  const shade = (rgb, f) => rgb.map((c) => Math.max(0, Math.min(255, c * f)));

  // Layer 1: the Perlin base at 512, exactly as the orbit skin reads.
  const baseSize = 512;
  const base = document.createElement('canvas');
  base.width = baseSize;
  base.height = baseSize;
  const bctx = base.getContext('2d');
  const img = bctx.createImageData(baseSize, baseSize);
  const noise = makeNoise2D(seed * 613 + 11);
  for (let y = 0; y < baseSize; y++) {
    for (let x = 0; x < baseSize; x++) {
      const idx = (y * baseSize + x) * 4;
      const n = fbm2(noise, (x / baseSize) * 7, (y / baseSize) * 7, 4);
      const t = Math.min(1, Math.max(0, n * 1.95 + 0.5));
      let rgb = t < 0.5
        ? cDark.map((c, i) => c + (cMid[i] - c) * t * 2)
        : cMid.map((c, i) => c + (cLight[i] - c) * (t - 0.5) * 2);
      const patch = fbm2(noise, (x / baseSize) * 3 + 9, (y / baseSize) * 3 + 4, 3);
      if (patch > 0.24) rgb = rgb.map((c, i) => c + (cPale[i] - c) * Math.min(0.55, (patch - 0.24) * 1.5));
      rgb = rgb.map((c, i) => c * 0.58 + cDark[i] * 0.42);
      const grain = fbm2(noise, (x / baseSize) * 40, (y / baseSize) * 40, 2) * 26;
      img.data[idx] = Math.max(0, Math.min(255, rgb[0] + grain));
      img.data[idx + 1] = Math.max(0, Math.min(255, rgb[1] + grain));
      img.data[idx + 2] = Math.max(0, Math.min(255, rgb[2] + grain));
      img.data[idx + 3] = 255;
    }
  }
  bctx.putImageData(img, 0, 0);

  // Layer 2: features at 1024. Everything wraps (drawn again at ±size
  // offsets when near an edge) so the tiled ground never shows a cut
  // crater or a hard seam feature.
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(base, 0, 0, size, size);
  const rng = mulberry32(seed * 1297 + 41);
  const wrapped = (x, y, margin, draw) => {
    for (const ox of [0, -size, size]) {
      for (const oy of [0, -size, size]) {
        if (ox === 0 && oy === 0) { draw(x, y); continue; }
        if (Math.abs(x + ox) < size + margin && Math.abs(y + oy) < size + margin
          && x + ox > -margin && y + oy > -margin) draw(x + ox, y + oy);
      }
    }
  };

  // Maria: broad soft patches, dark basalt and pale dust seas.
  for (let i = 0; i < 26; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = rngRange(rng, 90, 260);
    const tone = rng() < 0.55 ? shade(cDark, 0.8) : mix(cMid, cPale, 0.35);
    wrapped(x, y, r, (dx, dy) => {
      const g = ctx.createRadialGradient(dx, dy, r * 0.1, dx, dy, r);
      g.addColorStop(0, rgba(tone, 0.23));
      g.addColorStop(1, rgba(tone, 0));
      ctx.fillStyle = g;
      ctx.fillRect(dx - r, dy - r, r * 2, r * 2);
    });
  }
  // Hue weather: a few maria tinted rust and slate, so the field is
  // not one monochrome plum — real ground varies in kind, not just in
  // brightness.
  for (const [tint, count] of [[[122, 84, 62], 8], [[84, 96, 122], 8]]) {
    for (let i = 0; i < count; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = rngRange(rng, 70, 190);
      const tone = mix(cMid, tint, 0.38);
      wrapped(x, y, r, (dx, dy) => {
        const g = ctx.createRadialGradient(dx, dy, r * 0.1, dx, dy, r);
        g.addColorStop(0, rgba(tone, 0.13));
        g.addColorStop(1, rgba(tone, 0));
        ctx.fillStyle = g;
        ctx.fillRect(dx - r, dy - r, r * 2, r * 2);
      });
    }
  }
  // Dust drifts: wind-combed pale streaks lying over the dark.
  for (let i = 0; i < 42; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = rngRange(rng, 40, 130);
    const rot = rng() * Math.PI;
    wrapped(x, y, len, (dx, dy) => {
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(rot);
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, len);
      g.addColorStop(0, rgba(mix(cLight, cPale, 0.4), 0.14));
      g.addColorStop(1, rgba(cPale, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, len, len * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }
  // Craters: shadowed bowl, lit rim on the light side, a few with
  // ejecta rays. The single strongest "this is a planet" cue there is.
  for (let i = 0; i < 64; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = rngRange(rng, 7, 54) * (rng() < 0.2 ? 2.1 : 1);
    wrapped(x, y, r * 2, (dx, dy) => {
      // The ejecta blanket: a pale apron of thrown dust around the
      // crater — on dark regolith the blanket is what the eye finds.
      const eg = ctx.createRadialGradient(dx, dy, r * 0.4, dx, dy, r * 2.1);
      eg.addColorStop(0, rgba(mix(cMid, cPale, 0.3), 0.15));
      eg.addColorStop(1, rgba(cPale, 0));
      ctx.fillStyle = eg;
      ctx.fillRect(dx - r * 2.1, dy - r * 2.1, r * 4.2, r * 4.2);
      ctx.fillStyle = rgba(shade(cDark, 0.48), 0.72);
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba(shade(cDark, 0.38), 0.6);
      ctx.beginPath();
      ctx.arc(dx, dy + r * 0.1, r * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgba(mix(cLight, cPale, 0.5), 0.8);
      ctx.lineWidth = Math.max(1.2, r * 0.14);
      ctx.beginPath();
      ctx.arc(dx, dy, r * 0.94, Math.PI * 1.05, Math.PI * 1.75);
      ctx.stroke();
      ctx.strokeStyle = rgba(shade(cDark, 0.5), 0.55);
      ctx.beginPath();
      ctx.arc(dx, dy, r * 0.94, Math.PI * 0.08, Math.PI * 0.62);
      ctx.stroke();
      if (r > 20 && rng() < 0.6) {
        ctx.fillStyle = rgba(shade(cDark, 0.6), 0.5);
        ctx.beginPath();
        ctx.arc(dx, dy, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
      if (r > 26 && rng() < 0.5) {
        ctx.strokeStyle = rgba(mix(cMid, cPale, 0.3), 0.16);
        ctx.lineWidth = 2;
        for (let ray = 0; ray < 7; ray++) {
          const a = rng() * Math.PI * 2;
          const rl = r * rngRange(rng, 1.3, 2.3);
          ctx.beginPath();
          ctx.moveTo(dx + Math.cos(a) * r, dy + Math.sin(a) * r);
          ctx.lineTo(dx + Math.cos(a) * rl, dy + Math.sin(a) * rl);
          ctx.stroke();
        }
      }
      // Satellite craters: small later impacts clustered on the rim,
      // the way real crater fields age.
      if (r > 15 && rng() < 0.55) {
        const sats = 2 + Math.floor(rng() * 3);
        for (let sIdx = 0; sIdx < sats; sIdx++) {
          const sa = rng() * Math.PI * 2;
          const sd = r * rngRange(rng, 0.85, 1.35);
          const sr = r * rngRange(rng, 0.13, 0.3);
          const sx = dx + Math.cos(sa) * sd;
          const sy = dy + Math.sin(sa) * sd;
          ctx.fillStyle = rgba(shade(cDark, 0.5), 0.55);
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = rgba(mix(cLight, cPale, 0.5), 0.55);
          ctx.lineWidth = Math.max(1, sr * 0.16);
          ctx.beginPath();
          ctx.arc(sx, sy, sr * 0.92, Math.PI * 1.05, Math.PI * 1.75);
          ctx.stroke();
        }
      }
    });
  }
  // Hairline fractures in the dirt itself — dark, unglowing, distinct
  // from the ley network that shines through them.
  ctx.strokeStyle = rgba(shade(cDark, 0.45), 0.5);
  for (let i = 0; i < 26; i++) {
    let x = rng() * size;
    let y = rng() * size;
    let a = rng() * Math.PI * 2;
    ctx.lineWidth = rngRange(rng, 0.7, 1.4);
    ctx.beginPath();
    ctx.moveTo(x, y);
    const steps = 4 + Math.floor(rng() * 6);
    for (let s = 0; s < steps; s++) {
      a += rngRange(rng, -0.5, 0.5);
      x += Math.cos(a) * rngRange(rng, 8, 22);
      y += Math.sin(a) * rngRange(rng, 8, 22);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Gravel fields: patches where the ground changes KIND — a darkened
  // bed packed with small stones — set against the smoother dust
  // between them. Uniform texture reads as noise; a field of distinct
  // ground types reads as a place.
  for (let i = 0; i < 34; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = rngRange(rng, 24, 70);
    wrapped(x, y, r, (dx, dy) => {
      const g = ctx.createRadialGradient(dx, dy, r * 0.15, dx, dy, r);
      g.addColorStop(0, rgba(shade(cDark, 0.7), 0.34));
      g.addColorStop(1, rgba(cDark, 0));
      ctx.fillStyle = g;
      ctx.fillRect(dx - r, dy - r, r * 2, r * 2);
    });
    const stones = 40 + Math.floor(rng() * 50);
    for (let sIdx = 0; sIdx < stones; sIdx++) {
      const a = rng() * Math.PI * 2;
      const d = Math.pow(rng(), 0.6) * r;
      const sx = x + Math.cos(a) * d;
      const sy = y + Math.sin(a) * d * 0.85;
      const sr = rngRange(rng, 1.5, 4.2);
      const pale = rng() < 0.45;
      ctx.fillStyle = pale ? rgba(mix(cLight, cPale, 0.4), rngRange(rng, 0.5, 0.9)) : rgba(shade(cDark, 0.45), rngRange(rng, 0.5, 0.9));
      ctx.beginPath();
      ctx.ellipse(sx, sy, sr, sr * 0.74, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Stones at the scale the camera actually resolves — half a unit to
  // two and a half — drawn as jittered rock polygons with a contact
  // shadow and one lit facet, clustered into rocky fields the way
  // ejecta and scree actually gather. (An earlier pass drew them at
  // 1–3 px: at this tiling that is dust, and dust is invisible.)
  const drawStone = (x, y, r) => {
    ctx.fillStyle = rgba(shade(cDark, 0.5), 0.4);
    ctx.beginPath();
    ctx.ellipse(x + r * 0.14, y + r * 0.3, r * 1.05, r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Full value separation: a stone is either basalt-dark or
    // dust-pale — mid-tone stones on mid-tone dirt are invisible.
    const darkStone = rng() < 0.55;
    const tone = darkStone ? shade(cDark, rngRange(rng, 0.8, 1.15)) : mix(cLight, cPale, rngRange(rng, 0.25, 0.6));
    const pts = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const rr = r * rngRange(rng, 0.72, 1.08);
      pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.78]);
    }
    ctx.fillStyle = rgba(tone, 0.95);
    ctx.beginPath();
    pts.forEach(([px, py], k) => (k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba(darkStone ? mix(tone, cPale, 0.55) : shade(tone, 0.55), 0.75);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(pts[4][0], pts[4][1]);
    ctx.lineTo(pts[5][0], pts[5][1]);
    ctx.closePath();
    ctx.fill();
  };
  for (let c = 0; c < 26; c++) {
    const cxp = rng() * size;
    const cyp = rng() * size;
    const spread = rngRange(rng, 18, 52);
    const count = 6 + Math.floor(rng() * 12);
    for (let i = 0; i < count; i++) {
      drawStone(cxp + rngRange(rng, -spread, spread), cyp + rngRange(rng, -spread, spread) * 0.8, rngRange(rng, 4, 20));
    }
  }
  for (let i = 0; i < 240; i++) {
    drawStone(rng() * size, rng() * size, rngRange(rng, 3, 14));
  }
  // Heavy grit over everything: tens of thousands of hard specks at
  // full value separation — the micro-contrast that keeps the ground
  // from melting into smooth shade under the lamps. Soft speckle at
  // low alpha was tried; the renderer eats it. This does not ask
  // permission.
  const drawSpeck = (x, y) => {
    const light = rng() < 0.5;
    ctx.fillStyle = light ? rgba(cPale, rngRange(rng, 0.25, 0.6)) : rgba(shade(cDark, 0.4), rngRange(rng, 0.25, 0.62));
    const s = rng() < 0.16 ? 2 : 1;
    ctx.fillRect(x, y, s, s);
  };
  // Most grit gathers in drifts and spills; the rest falls evenly.
  // Evenly sprinkled grit reads as decoration — gathered grit reads
  // as ground that has been somewhere.
  for (let c = 0; c < 110; c++) {
    const cxp = rng() * size;
    const cyp = rng() * size;
    const spread = rngRange(rng, 6, 30);
    const count = 60 + Math.floor(rng() * 130);
    for (let i = 0; i < count; i++) {
      drawSpeck(cxp + rngRange(rng, -spread, spread), cyp + rngRange(rng, -spread, spread));
    }
  }
  for (let i = 0; i < (rich ? 34000 : 20000); i++) {
    drawSpeck(rng() * size, rng() * size);
  }
  // Calm dust veils: a few soft pale washes laid OVER the grit, so
  // some ground stays smooth — the contrast between worked ground and
  // calm ground is what makes either of them read.
  for (let i = 0; i < 10; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = rngRange(rng, 60, 150);
    wrapped(x, y, r, (dx, dy) => {
      const g = ctx.createRadialGradient(dx, dy, r * 0.1, dx, dy, r);
      g.addColorStop(0, rgba(mix(cMid, cLight, 0.4), 0.11));
      g.addColorStop(1, rgba(cLight, 0));
      ctx.fillStyle = g;
      ctx.fillRect(dx - r, dy - r, r * 2, r * 2);
    });
  }
  // Scratches and drag marks: short hard strokes, same two values.
  for (let i = 0; i < 2400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const a = rng() * Math.PI * 2;
    const len = rngRange(rng, 3, 9);
    ctx.strokeStyle = rng() < 0.5 ? rgba(cPale, rngRange(rng, 0.15, 0.4)) : rgba(shade(cDark, 0.4), rngRange(rng, 0.18, 0.45));
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.anisotropy = 4;
  return tex;
}

// The ley cracks: branching random-walk fractures drawn white on black,
// used as the ground's emissive map — the dead world's power lines,
// glowing up through the dirt. Earth has no such thing; that is the
// point.
function paintCrackTexture(seed) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);
  const rng = mulberry32(seed * 887 + 19);
  ctx.strokeStyle = '#ffffff';
  ctx.shadowColor = '#ffffff';
  const walk = (x, y, angle, steps, width) => {
    ctx.lineWidth = width;
    ctx.shadowBlur = width * 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < steps; s++) {
      angle += rngRange(rng, -0.55, 0.55);
      const len = rngRange(rng, 7, 15);
      x += Math.cos(angle) * len;
      y += Math.sin(angle) * len;
      ctx.lineTo(x, y);
      if (rng() < 0.16 && width > 0.8) walk(x, y, angle + rngRange(rng, -1.1, 1.1), Math.floor(steps * 0.45), width * 0.55);
    }
    ctx.stroke();
  };
  for (let c = 0; c < 7; c++) {
    walk(rng() * size, rng() * size, rng() * Math.PI * 2, 26, 2.2);
  }
  for (let c = 0; c < 12; c++) {
    walk(rng() * size, rng() * size, rng() * Math.PI * 2, 12, 1.1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

// A greyscale stone skin — value noise, pits and hairline cracks —
// multiplied under every stone material's colour tint. Flat colour is
// what makes a mesh read as plastic; grain is what makes it read as rock.
function paintStoneTexture(seed) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const noise = makeNoise2D(seed * 449 + 23);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n = fbm2(noise, (x / size) * 6, (y / size) * 6, 4);
      const fine = fbm2(noise, (x / size) * 34, (y / size) * 34, 2);
      let v = 148 + n * 74 + fine * 26;
      const pit = fbm2(noise, (x / size) * 52 + 17, (y / size) * 52 + 3, 1);
      if (pit > 0.42) v *= 0.62;
      img.data[idx] = v;
      img.data[idx + 1] = v;
      img.data[idx + 2] = v * 1.04;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = 'rgba(20,20,26,0.5)';
  ctx.lineWidth = 1.4;
  const rng = mulberry32(seed * 977 + 41);
  for (let c = 0; c < 7; c++) {
    ctx.beginPath();
    let cx = rng() * size;
    let cy = rng() * size;
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += rngRange(rng, -26, 26);
      cy += rngRange(rng, 8, 30);
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// A glyph skin for the beacon monolith: rows of carved marks that glow
// cyan in the dark — writing, not decoration.
function paintGlyphTexture(seedText) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 128, 256);
  const rng = mulberry32(seedText.length * 977 + 31);
  ctx.strokeStyle = '#8ef7ff';
  ctx.fillStyle = '#8ef7ff';
  ctx.lineWidth = 3;
  for (let row = 0; row < 8; row++) {
    const y = 22 + row * 29;
    let x = 14;
    while (x < 100) {
      const w = 8 + rng() * 16;
      const kind = Math.floor(rng() * 3);
      if (kind === 0) ctx.fillRect(x, y - 6, w, 4);
      else if (kind === 1) {
        ctx.beginPath();
        ctx.arc(x + 5, y - 4, 4.5, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + w * 0.5, y - 12);
        ctx.lineTo(x + w, y);
        ctx.stroke();
      }
      x += w + 9;
    }
  }
  return canvas;
}

// The sister world's rings: concentric bands of dust and ice, drawn as
// circles so the ring geometry's planar UVs carry them radially.
function paintRingTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  const rng = mulberry32(4242);
  for (let r = 66; r < 126; r += 1.6) {
    const a = 0.12 + rng() * 0.5 * (1 - Math.abs(r - 96) / 34);
    ctx.strokeStyle = `rgba(232,215,225,${a.toFixed(2)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  return new THREE.CanvasTexture(canvas);
}

// Mesa strata: horizontal rock bands, so the horizon silhouettes read
// as layered stone, not cardboard cut-outs.
function paintStrataTexture(palette, seed) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed * 719 + 13);
  const bands = [palette[0], palette[1], palette[0], palette[2], palette[1], palette[0]];
  let y = 0;
  for (let i = 0; i < bands.length; i++) {
    const h = 14 + rng() * 16;
    ctx.fillStyle = bands[i];
    ctx.fillRect(0, y, 128, h + 2);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(0, y + h - 2, 128, 2);
    y += h;
  }
  ctx.fillStyle = palette[0];
  ctx.fillRect(0, y, 128, 128 - y);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function buildSiteStructure(kind, palette, rng, grand = false) {
  const group = new THREE.Group();
  const stoneTex = paintStoneTexture(kind.length * 31 + 7);
  // Obsidian masonry: near-black violet stone. In daylight it would
  // read flat; at night the lamps and glyphs carve it out of the dark.
  const stone = new THREE.MeshStandardMaterial({ color: 0x241a2e, roughness: 0.92, map: stoneTex, bumpMap: stoneTex, bumpScale: 1.8 });
  const darkStone = new THREE.MeshStandardMaterial({ color: 0x171021, roughness: 0.9, map: stoneTex });
  const glow = new THREE.MeshBasicMaterial({ color: 0x8ef7ff });
  // Every site stands on a paved plaza disc, so it reads as built ground
  // the rover has driven onto, not furniture dropped on dirt.
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(kind.includes('beacon plinth') ? 16 : 12, kind.includes('beacon plinth') ? 17 : 13, 0.5, 28), darkStone);
  plaza.position.y = 0.25;
  group.add(plaza);
  if (kind.includes('beacon plinth')) {
    // The beacon shrine: a round stepped dais, a glyph-carved monolith
    // at its heart, the beacon core floating above it, a pillar of
    // light, and four corner obelisks with gold caps — symmetrical,
    // monumental, unmistakably the objective of the whole voyage.
    const dais1 = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 11.5, 1.1, 28), stone);
    dais1.position.y = 1.0;
    group.add(dais1);
    const dais2 = new THREE.Mesh(new THREE.CylinderGeometry(7, 8, 1.1, 28), stone);
    dais2.position.y = 2.1;
    group.add(dais2);
    const dais3 = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.2, 1.1, 28), stone);
    dais3.position.y = 3.2;
    group.add(dais3);
    const glyphTex = new THREE.CanvasTexture(paintGlyphTexture(kind));
    const monolith = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 8.6, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x141a26, roughness: 0.6, emissive: 0xffffff, emissiveMap: glyphTex, emissiveIntensity: grand ? 2.3 : 1.6 })
    );
    monolith.position.y = 3.7 + 4.3;
    group.add(monolith);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(2.6), glow);
    core.position.y = 13.6;
    group.add(core);
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 2.6, 60, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x7ae8ff, transparent: true, opacity: grand ? 0.85 : 0.42, side: THREE.DoubleSide, depthWrite: false })
    );
    pillar.position.y = 38;
    group.add(pillar);
    for (const [ox, oz] of [[-8.6, -8.6], [8.6, -8.6], [-8.6, 8.6], [8.6, 8.6]]) {
      const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.0, 5.6, 4), stone);
      obelisk.position.set(ox, 3.3, oz);
      obelisk.rotation.y = Math.PI / 4;
      group.add(obelisk);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.6, 0.8, 4), new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.5, roughness: 0.4, emissive: 0x664d00, emissiveIntensity: 0.6 }));
      cap.position.set(ox, 6.5, oz);
      cap.rotation.y = Math.PI / 4;
      group.add(cap);
    }
    return group;
  }
  if (kind.includes('tower') || kind.includes('temple') || kind.includes('gate') || kind.includes('observatory') || kind.includes('mast')) {
    // Tapered obelisks with lit window slits — towers, not blocks. The
    // third one is broken and leaning, because these places are ruins.
    for (let i = 0; i < 3; i++) {
      const h = rngRange(rng, 6, 15);
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.3, h, 6), stone);
      tower.position.set((i - 1) * 5.6, h / 2 + 0.4, (i % 2) * 2.5);
      tower.rotation.y = i * 0.4;
      if (i === 2) {
        tower.rotation.z = 0.16;
        tower.position.y = h / 2 - 0.6;
      }
      group.add(tower);
      for (let wnd = 0; wnd < 3; wnd++) {
        const slit = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 0.12), glow);
        const wy = 2.2 + wnd * (h / 3.4);
        if (wy > h - 1) continue;
        slit.position.set((i - 1) * 5.6 + Math.sin(i * 0.4) * (1.9 - wy * 0.07), wy + 0.4, (i % 2) * 2.5 + Math.cos(i * 0.4) * (1.9 - wy * 0.07));
        slit.rotation.y = i * 0.4;
        group.add(slit);
      }
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), glow);
      lamp.position.set((i - 1) * 5.6, h + 1.1, (i % 2) * 2.5);
      group.add(lamp);
    }
    // A fallen column in the rubble, and its broken capital beside it.
    const fallen = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 7.5, 10), stone);
    fallen.rotation.z = Math.PI / 2;
    fallen.rotation.y = 0.5;
    fallen.position.set(3.5, 1.1, 6.5);
    group.add(fallen);
    const capital = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 2.6), stone);
    capital.position.set(8.2, 0.7, 8.6);
    capital.rotation.set(0.3, 0.8, 0.2);
    group.add(capital);
  } else if (kind.includes('crystal') || kind.includes('orchard') || kind.includes('reef')) {
    for (let i = 0; i < 9; i++) {
      const h = rngRange(rng, 2, 7);
      const crystal = new THREE.Mesh(new THREE.ConeGeometry(1.1, h, 5), new THREE.MeshStandardMaterial({ color: new THREE.Color(palette[3]), emissive: new THREE.Color(palette[2]), emissiveIntensity: 0.55, roughness: 0.3 }));
      crystal.position.set(rngRange(rng, -9, 9), h / 2, rngRange(rng, -9, 9));
      crystal.rotation.z = rngRange(rng, -0.25, 0.25);
      group.add(crystal);
    }
  } else {
    // Vaults, archives, chambers, wrecks: a great door in a broken wall,
    // flanked by pillars, one of them snapped at half height.
    const wall = new THREE.Mesh(new THREE.BoxGeometry(15, 8, 1.6), stone);
    wall.position.y = 4;
    group.add(wall);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(16.5, 1.3, 2.0), stone);
    lintel.position.y = 8.6;
    group.add(lintel);
    const door = new THREE.Mesh(new THREE.BoxGeometry(4.4, 6.4, 0.5), new THREE.MeshStandardMaterial({ color: 0x10131c, emissive: 0x1d4a5a, emissiveIntensity: 0.8 }));
    door.position.set(0, 3.2, 1);
    group.add(door);
    for (const x of [-6.4, 6.4]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), glow);
      lamp.position.set(x, 7.6, 1);
      group.add(lamp);
    }
    for (const [x, h] of [[-9.5, 9.5], [9.5, 4.6]]) {
      const pillarCol = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, h, 10), stone);
      pillarCol.position.set(x, h / 2, 0.8);
      group.add(pillarCol);
      const capBlock = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.8, 2.7), stone);
      capBlock.position.set(x, h + 0.4, 0.8);
      group.add(capBlock);
    }
  }
  return group;
}

// The sky dome: a painted gradient shell — near-black zenith, a dusky
// band at the horizon, star speckle — whose only job is to give the
// land a line to meet. An earlier dome failed by lifting the horizon
// toward lavender; this one keeps every stop in the night register and
// lets the silhouettes (mesas, the far plain, the sister world) draw
// the horizon, not the paint.
function paintSkyDomeTexture(palette, inUmbra) {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const hex = (hh) => {
    const n = parseInt(hh.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const css = (rgb) => `rgb(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0})`;
  const mix = (a, b, t) => a.map((c, i) => c + (b[i] - c) * t);
  const horizon = inUmbra ? [19, 11, 34] : mix(hex(palette[1]), [16, 10, 28], 0.55);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#020109');
  g.addColorStop(0.34, '#060313');
  g.addColorStop(0.485, css(horizon));
  g.addColorStop(0.53, '#0a0616');
  g.addColorStop(1, '#030209');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const rng = mulberry32(4242);
  // Nebula smudges high in the sky, kept faint.
  for (const [hue, a] of [['106,79,208', 0.05], ['176,74,122', 0.04], ['29,138,150', 0.04]]) {
    for (let i = 0; i < 3; i++) {
      const nx = rng() * w;
      const ny = rng() * h * 0.34;
      const nr = 90 + rng() * 170;
      const neb = ctx.createRadialGradient(nx, ny, 4, nx, ny, nr);
      neb.addColorStop(0, `rgba(${hue},${a})`);
      neb.addColorStop(1, `rgba(${hue},0)`);
      ctx.fillStyle = neb;
      ctx.fillRect(nx - nr, ny - nr, nr * 2, nr * 2);
    }
  }
  // Stars: dense overhead, thinning into the horizon murk.
  for (let i = 0; i < 850; i++) {
    const sx = rng() * w;
    const sy = Math.pow(rng(), 1.35) * h * 0.52;
    const fade = 1 - sy / (h * 0.55);
    ctx.fillStyle = `rgba(225,235,255,${(0.14 + rng() * 0.6) * fade})`;
    const s = rng() < 0.06 ? 2 : 1;
    ctx.fillRect(sx, sy, s, s);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  // SRGB, or the renderer gamma-lifts the whole dome into exactly the
  // lavender wash this painter exists to avoid.
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildSurfaceScene(planet, planetClass, inUmbra, style = 'A') {
  // Surface style variants, compared as stills before one ships:
  // 1 = the rover lit and framed as the hero, 2 = the way and the
  // shrine burning brighter, 3 = a richer ground, 4 = a grander sky.
  // 5 = the shipped combination of 1 + 2 (Akmal's pick, 2026-12-07).
  const V1 = style === '1' || style === '5';
  const V2 = style === '2' || style === '5' || style === '6';
  const V3 = style === '3';
  const V4 = style === '4';
  const scene = new THREE.Scene();
  const pal = planetClass.palette;
  scene.background = new THREE.Color(inUmbra ? '#05030d' : pal[0]);
  // Fog reaches the true horizon now (1,250), tinted to the dome's
  // horizon band, so the far plain and the mesa skyline melt into the
  // sky the way distance does — aerial perspective, not a fog wall.
  scene.fog = new THREE.Fog(new THREE.Color(inUmbra ? '#140b22' : pal[0]), inUmbra ? 55 : 85, 1250);
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(1600, 32, 16),
    new THREE.MeshBasicMaterial({ map: paintSkyDomeTexture(pal, inUmbra), side: THREE.BackSide, fog: false, depthWrite: false })
  );
  skyDome.renderOrder = -1;
  scene.add(skyDome);
  // The sky is dressed with stars (in the dome), nebula wisps and the
  // sky furniture below.
  if (inUmbra) {
    const wispTex = new THREE.CanvasTexture(paintGlowSprite('rgba(178,132,255,1)'));
    const roseTex = new THREE.CanvasTexture(paintGlowSprite('rgba(232,150,190,1)'));
    for (const [tex, bearing, dist, y, s, o] of [
      [wispTex, 0.6, 700, 260, 620, 0.16],
      [roseTex, 2.4, 720, 200, 520, 0.12],
      [wispTex, 4.4, 700, 300, 700, 0.13],
      [roseTex, 5.6, 720, 170, 430, 0.1],
    ]) {
      const wisp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: o, depthWrite: false, fog: false }));
      wisp.position.set(Math.cos(bearing) * dist, y, Math.sin(bearing) * dist);
      wisp.scale.set(s, s * 0.45, 1);
      scene.add(wisp);
    }
  }

  const rng = mulberry32(planet.seed);
  // Ground: a Perlin-displaced plane wearing a painted skin of the same
  // field the planet shows from orbit. Flat only inside the landing
  // apron; beyond it the land rolls, rises and dips like a real place.
  const groundNoise = makeNoise2D(planet.seed * 389 + 3);
  // Impact craters as real geometry, not just paint: a gaussian bowl
  // with a raised rim, in plane coords, kept clear of the landing
  // apron. Paint can go dark-on-dark and vanish at night; a depression
  // still catches the headlight and shades itself. The same field is
  // folded into groundLiftAt below, so the rover drives INTO them.
  const craterRng = mulberry32(planet.seed * 733 + 29);
  const craters = [];
  for (let i = 0; i < 18; i++) {
    const a = craterRng() * Math.PI * 2;
    const r = rngRange(craterRng, 62, 330);
    const radius = rngRange(craterRng, 13, 30);
    craters.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, radius, depth: Math.min(2.4, radius * 0.11) });
  }
  const craterLiftAt = (x, y) => {
    let lift = 0;
    for (const c of craters) {
      const d = Math.hypot(x - c.x, y - c.y);
      if (d > c.radius * 2.2) continue;
      const bowl = Math.exp(-(((d / c.radius) ** 2) * 1.6));
      const rimD = (d - c.radius) / (c.radius * 0.38);
      lift += -c.depth * bowl + c.depth * 0.38 * Math.exp(-(rimD * rimD));
    }
    return lift;
  };
  const groundGeo = new THREE.PlaneGeometry(760, 760, 128, 128);
  const posAttr = groundGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const d = Math.hypot(x, y);
    const apron = Math.min(1, Math.max(0, (d - 16) / 40));
    // Rolling fbm dunes PLUS a ridged crest field PLUS a mid-frequency
    // bump term at the rover's own scale: the ridge term breaks the
    // molded-plastic smoothness, and the mid term is what stops the
    // near ground reading as a billiard table — real ground has sharp
    // backs, broken slopes and metre-scale rubble, not soap bubbles.
    const ridge = 1 - Math.abs(fbm2(groundNoise, x * 0.03 + 21, y * 0.03 + 13, 3));
    // Relief is distance-graded: gentle in the worked inner field
    // (the landing, the way, the sites — where machines drive and
    // cameras compose), full-strength in the wild beyond it.
    const relief = 0.35 + 0.65 * Math.min(1, Math.max(0, (d - 40) / 100));
    const lift = apron * relief * (fbm2(groundNoise, x * 0.016 + 7, y * 0.016 + 2, 3) * 15 + fbm2(groundNoise, x * 0.09, y * 0.09, 2) * 1.4 + fbm2(groundNoise, x * 0.045 + 31, y * 0.045 + 17, 2) * 3.4 + ridge * ridge * 5.2) + apron * craterLiftAt(x, y);
    posAttr.setZ(i, lift);
  }
  groundGeo.computeVertexNormals();
  // Vertex shading by height: hollows sit dark, high ground catches the
  // pale tone — the land gains a second layer of relief over its skin.
  {
    const colors = new Float32Array(posAttr.count * 3);
    for (let i = 0; i < posAttr.count; i++) {
      const lift = posAttr.getZ(i);
      const patch = fbm2(groundNoise, posAttr.getX(i) * 0.006 + 3, posAttr.getY(i) * 0.006 + 9, 2);
      const shade = Math.max(0.3, Math.min(0.8, (0.68 + lift * 0.045) * (0.84 + patch * 0.34)));
      colors[i * 3] = shade;
      colors[i * 3 + 1] = shade;
      colors[i * 3 + 2] = shade * (lift > 2 ? 1.04 : 0.97);
    }
    groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  // The same lift the vertices got, callable per point (the plane's local
  // y is the world's -z), so sites, rocks and crystals sit ON the land.
  const groundLiftAt = (wx, wz) => {
    const d = Math.hypot(wx, wz);
    const apron = Math.min(1, Math.max(0, (d - 16) / 40));
    const ridge = 1 - Math.abs(fbm2(groundNoise, wx * 0.03 + 21, -wz * 0.03 + 13, 3));
    const relief = 0.35 + 0.65 * Math.min(1, Math.max(0, (d - 40) / 100));
    return apron * relief * (fbm2(groundNoise, wx * 0.016 + 7, -wz * 0.016 + 2, 3) * 15 + fbm2(groundNoise, wx * 0.09, -wz * 0.09, 2) * 1.4 + fbm2(groundNoise, wx * 0.045 + 31, -wz * 0.045 + 17, 2) * 3.4 + ridge * ridge * 5.2) + apron * craterLiftAt(wx, -wz);
  };
  const groundTex = paintGroundTexture(pal, planet.seed, V3);
  const crackTex = paintCrackTexture(planet.seed);
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    bumpMap: groundTex,
    bumpScale: V3 ? 4.6 : 3.6,
    vertexColors: true,
    roughness: 1,
    // The ley network: emissive cracks glowing up through the dirt.
    emissiveMap: crackTex,
    emissive: new THREE.Color(0x2fb9d8),
    emissiveIntensity: inUmbra ? (V3 ? 1.2 : 0.85) : 0.25,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  // The far plain: an outer ring of the same fbm land running out to
  // the horizon (1,500), rising gently as it goes. Without it the
  // detailed ground simply ends at 380 and the eye reads a stage floor;
  // with it the land runs to the skyline and the place has extent.
  const ringLiftAt = (x, y) => {
    const d = Math.hypot(x, y);
    const ridge = 1 - Math.abs(fbm2(groundNoise, x * 0.03 + 21, y * 0.03 + 13, 3));
    const base = fbm2(groundNoise, x * 0.016 + 7, y * 0.016 + 2, 3) * 13 + fbm2(groundNoise, x * 0.09, y * 0.09, 2) * 1.4 + ridge * ridge * 4.2;
    return base * (1 + d / 1600) + Math.max(0, (d - 700) / 90);
  };
  {
    const ringTex = groundTex.clone();
    ringTex.repeat.set(20, 20);
    ringTex.needsUpdate = true;
    const ringCrack = crackTex.clone();
    ringCrack.repeat.set(20, 20);
    ringCrack.needsUpdate = true;
    const ringGeo = new THREE.RingGeometry(350, 1500, 96, 6);
    const ringPos = ringGeo.attributes.position;
    for (let i = 0; i < ringPos.count; i++) {
      ringPos.setZ(i, ringLiftAt(ringPos.getX(i), ringPos.getY(i)));
    }
    ringGeo.computeVertexNormals();
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshStandardMaterial({
      map: ringTex,
      bumpMap: ringTex,
      bumpScale: 3.0,
      roughness: 1,
      color: 0x8f869c,
      emissiveMap: ringCrack,
      emissive: new THREE.Color(0x2fb9d8),
      emissiveIntensity: inUmbra ? 0.5 : 0.15,
    }));
    ring.rotation.x = -Math.PI / 2;
    scene.add(ring);
  }
  // Obsidian shards in three shared shapes — black glass rock, not
  // gravel — and glow crystals pushing out of the ground in clusters.
  const rockGeos = [new THREE.IcosahedronGeometry(1.4, 0), new THREE.IcosahedronGeometry(1, 1), new THREE.DodecahedronGeometry(1.2, 0)];
  const rockTex = paintStoneTexture(planet.seed + 3);
  const rockMats = [0, 1, 2].map((i) => new THREE.MeshStandardMaterial({ color: new THREE.Color(pal[i]).lerp(new THREE.Color(0x0c0912), 0.45), roughness: 0.72, metalness: 0.15, map: rockTex, bumpMap: rockTex, bumpScale: 1.2 }));
  for (let i = 0; i < 150; i++) {
    const rock = new THREE.Mesh(rockGeos[i % 3], rockMats[i % 3]);
    const a = rng() * Math.PI * 2;
    const r = rngRange(rng, 28, 330);
    const s = rngRange(rng, 0.7, 3.8);
    const rx = Math.cos(a) * r;
    const rz = Math.sin(a) * r;
    rock.position.set(rx, groundLiftAt(rx, rz) + 0.3, rz);
    rock.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    rock.scale.set(s, s * rngRange(rng, 0.6, 1), s);
    scene.add(rock);
  }
  // Landmark boulders: a handful of house-sized rocks the eye can steer
  // by, so the mid-ground has anchors between the rover and the horizon.
  for (let i = 0; i < 6; i++) {
    const boulder = new THREE.Mesh(rockGeos[i % 3], rockMats[(i + 1) % 3]);
    const a = rng() * Math.PI * 2;
    const r = rngRange(rng, 45, 150);
    const s = rngRange(rng, 5, 8.5);
    const bx = Math.cos(a) * r;
    const bz = Math.sin(a) * r;
    boulder.position.set(bx, groundLiftAt(bx, bz) + s * 0.25, bz);
    boulder.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    boulder.scale.set(s, s * 0.75, s);
    scene.add(boulder);
  }
  // Crystal spires — this world's trees. Clusters of violet-teal shards
  // that catch the dark and glow from inside; three giants stand as
  // landmarks on the ring road.
  const haloTex = new THREE.CanvasTexture(paintGlowSprite('rgba(160,225,255,1)'));
  const spireMats = [
    new THREE.MeshStandardMaterial({ color: 0x8a5fd0, emissive: 0x5a2ea6, emissiveIntensity: inUmbra ? (V2 ? 1.5 : 1.15) : 0.5, roughness: 0.25 }),
    new THREE.MeshStandardMaterial({ color: 0x4fd8c8, emissive: 0x1d8a7a, emissiveIntensity: inUmbra ? (V2 ? 1.5 : 1.15) : 0.5, roughness: 0.25 }),
  ];
  const spireGeo = new THREE.OctahedronGeometry(1);
  const growCluster = (cx, cz, baseScale) => {
    const n = 3 + Math.floor(rng() * 3);
    for (let k = 0; k < n; k++) {
      const spire = new THREE.Mesh(spireGeo, spireMats[k % 2]);
      const s = baseScale * rngRange(rng, 0.5, 1.35);
      const jx = cx + rngRange(rng, -3.5, 3.5) * (baseScale / 1.6);
      const jz = cz + rngRange(rng, -3.5, 3.5) * (baseScale / 1.6);
      spire.position.set(jx, groundLiftAt(jx, jz) + s * 1.15, jz);
      spire.scale.set(s * rngRange(rng, 0.3, 0.55), s * rngRange(rng, 1.2, 2.1), s * rngRange(rng, 0.3, 0.55));
      spire.rotation.set(rngRange(rng, -0.24, 0.24), rng() * 3, rngRange(rng, -0.24, 0.24));
      scene.add(spire);
    }
    if (inUmbra) {
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, transparent: true, opacity: 0.22, depthWrite: false }));
      halo.position.set(cx, groundLiftAt(cx, cz) + 3.2, cz);
      halo.scale.set(15, 15, 1);
      scene.add(halo);
    }
  };
  for (let c = 0; c < 12; c++) {
    const a = rng() * Math.PI * 2;
    const r = rngRange(rng, 20, 170);
    growCluster(Math.cos(a) * r, Math.sin(a) * r, rngRange(rng, 1.1, 2.2));
  }
  for (let c = 0; c < 3; c++) {
    const a = rng() * Math.PI * 2;
    const r = rngRange(rng, 120, 210);
    growCluster(Math.cos(a) * r, Math.sin(a) * r, rngRange(rng, 6, 9));
  }
  // Mesas on the horizon: flat-topped silhouettes that give the surface
  // a skyline instead of a fog wall.
  const mesaMat = new THREE.MeshStandardMaterial({ map: paintStrataTexture(pal, planet.seed), roughness: 1, color: 0x8a7f92 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rngRange(rng, -0.3, 0.3);
    const r = rngRange(rng, 250, 335);
    const h = rngRange(rng, 20, 44);
    const mesa = new THREE.Mesh(new THREE.CylinderGeometry(rngRange(rng, 16, 30), rngRange(rng, 30, 48), h, 7), mesaMat);
    const mx = Math.cos(a) * r;
    const mz = Math.sin(a) * r;
    mesa.position.set(mx, groundLiftAt(mx, mz) * 0.6 + h / 2 - 3, mz);
    scene.add(mesa);
  }
  // The far skyline: a ring of true mountains at 480–980, big enough
  // and dark enough to draw a horizon line against the dome through
  // the haze. This is the ring that makes the frame read as a planet
  // surface rather than a diorama — extent, silhouette, distance.
  {
    const farRng = mulberry32(planet.seed * 911 + 7);
    const farMesaMat = new THREE.MeshStandardMaterial({ map: paintStrataTexture(pal, planet.seed + 5), roughness: 1, color: 0x4c425c });
    const farCount = V4 ? 16 : 12;
    for (let i = 0; i < farCount; i++) {
      const a = (i / farCount) * Math.PI * 2 + rngRange(farRng, -0.22, 0.22);
      const r = rngRange(farRng, 480, 980);
      const h = rngRange(farRng, 45, 115);
      const mesa = new THREE.Mesh(new THREE.CylinderGeometry(rngRange(farRng, 42, 95), rngRange(farRng, 80, 150), h, 7), farMesaMat);
      const mx = Math.cos(a) * r;
      const mz = Math.sin(a) * r;
      mesa.position.set(mx, ringLiftAt(mx, -mz) * 0.55 + h / 2 - 6, mz);
      mesa.rotation.y = farRng() * Math.PI;
      scene.add(mesa);
    }
  }
  if (inUmbra) {
    for (let i = 0; i < 60; i++) {
      const mote = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), new THREE.MeshBasicMaterial({ color: 0x8ef7ff }));
      const a = rng() * Math.PI * 2;
      const r = rngRange(rng, 12, 200);
      mote.position.set(Math.cos(a) * r, rngRange(rng, 0.5, 3.4), Math.sin(a) * r);
      scene.add(mote);
    }
    // Stars come out in the umbra.
    const starGeo = new THREE.BufferGeometry();
    const starCount = V4 ? 640 : 420;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const v = new THREE.Vector3().randomDirection();
      v.y = Math.abs(v.y) * 0.9 + 0.08;
      v.multiplyScalar(640);
      starPos.set([v.x, v.y, v.z], i * 3);
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xcfe0ff, size: V4 ? 2.6 : 2.2, sizeAttenuation: true, fog: false })));
  }
  // A ringed sister world ruling this sky — huge, low, banded, wearing
  // a cloud deck, an atmosphere rim and a dust ring system. Its face is
  // lit by a no-falloff shine light placed off-axis, so it carries a
  // real terminator; an unlit ball in a black sky is what read as fake
  // before. Bearings are set once the sites are placed, so the world
  // shares the frame with the shrine.
  const skyClasses = ['ocean', 'garden', 'storm'];
  const skyClass = planetClassById(skyClasses[planet.seed % skyClasses.length]);
  const skySkin = paintPlanetTexture(skyClass, planet.seed + 41, 512);
  const skyPlanet = new THREE.Mesh(
    new THREE.SphereGeometry(V4 ? 145 : 88, 40, 26),
    new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(skySkin.map), roughness: 0.85, metalness: 0, fog: false })
  );
  skyPlanet.position.set(V4 ? -200 : -235, V4 ? 74 : 60, V4 ? -425 : -475);
  skyPlanet.rotation.set(0, 2.1, 0.16);
  skyPlanet.layers.set(1);
  scene.add(skyPlanet);
  // The shine lives on its own layer with the sister world and its
  // clouds: a no-falloff light would otherwise wash the whole landing
  // site in rose daylight, which is exactly what flattened the night.
  const skyShine = new THREE.PointLight(0xd8c2e8, 1.7, 0, 0);
  skyShine.layers.set(1);
  scene.add(skyShine);
  const skyClouds = new THREE.Mesh(
    new THREE.SphereGeometry(88 * 1.025, 40, 26),
    new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(paintCloudTexture(planet.seed + 99)), transparent: true, opacity: 0.85, depthWrite: false, roughness: 1, fog: false })
  );
  skyClouds.position.copy(skyPlanet.position);
  skyClouds.rotation.y = 2.7;
  skyClouds.layers.set(1);
  scene.add(skyClouds);
  const skyRing = new THREE.Mesh(
    new THREE.RingGeometry(112, 168, 64),
    new THREE.MeshBasicMaterial({ map: paintRingTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false })
  );
  skyRing.position.copy(skyPlanet.position);
  skyRing.rotation.set(1.85, 0.3, 0.15);
  scene.add(skyRing);
  // The atmosphere rim: a fresnel shell that burns at the limb.
  const skyRim = new THREE.Mesh(
    new THREE.SphereGeometry(88 * 1.09, 40, 26),
    new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(skyClass.atmosphere) } },
      vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uColor; varying vec3 vN; void main(){ float i = pow(0.68 - dot(vN, vec3(0.0, 0.0, 1.0)), 3.0); gl_FragColor = vec4(uColor, 1.0) * i * 1.5; }',
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    })
  );
  skyRim.position.copy(skyPlanet.position);
  scene.add(skyRim);
  const skyHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(paintGlowSprite('rgba(190,160,255,1)')), transparent: true, opacity: 0.07, depthWrite: false, fog: false }));
  skyHalo.position.copy(skyPlanet.position);
  skyHalo.scale.set(300, 300, 1);
  scene.add(skyHalo);
  // A small hard moon, cratered and bright — a second light-mark in the
  // sky, placed opposite the sister world once bearings are set.
  const moonSkin = paintPlanetTexture(planetClassById('frozen'), planet.seed + 7, 256);
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(17, 24, 16),
    new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(moonSkin.map), roughness: 1, fog: false })
  );
  moon.position.set(320, 150, -380);
  scene.add(moon);

  // Sky furniture: the parent star — a granulated fireball with a real
  // corona — and, in shadow, the Eclipser's disc parked across it, wide
  // enough to swallow the star's face and leave the corona burning
  // around it: an eclipse, readable from the ground.
  const sun = new THREE.Mesh(new THREE.SphereGeometry(16, 20, 14), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(paintStarTexture(planet.seed + 7)), fog: false }));
  sun.position.set(300, 42, -430);
  scene.add(sun);
  const corona = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(paintGlowSprite('rgba(255,170,70,1)')), transparent: true, opacity: inUmbra ? 0.85 : 0.6, depthWrite: false, fog: false }));
  corona.position.copy(sun.position);
  corona.scale.set(95, 95, 1);
  scene.add(corona);
  let eclipseDisc = null;
  if (inUmbra) {
    eclipseDisc = new THREE.Mesh(new THREE.SphereGeometry(15, 20, 14), new THREE.MeshBasicMaterial({ color: 0x01020a, fog: false }));
    eclipseDisc.position.set(285, 40, -408);
    scene.add(eclipseDisc);
  }
  // The key light. In the umbra it is a cold violet rake at a fraction
  // of daylight — the lamps, the headlight and the shrine carry the
  // frame; that contrast is what makes it night on another world.
  const light = new THREE.DirectionalLight(inUmbra ? 0x9a86d8 : 0xffe9bb, inUmbra ? 0.34 : 1.6);
  light.position.set(150, 62, -95);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.camera.left = -190;
  light.shadow.camera.right = 190;
  light.shadow.camera.top = 190;
  light.shadow.camera.bottom = -190;
  light.shadow.camera.near = 10;
  light.shadow.camera.far = 620;
  light.shadow.bias = -0.0004;
  light.shadow.normalBias = 1.6;
  scene.add(light);
  scene.add(new THREE.AmbientLight(inUmbra ? 0x352a52 : 0x66707f, inUmbra ? 0.09 : 0.9));
  scene.add(new THREE.HemisphereLight(new THREE.Color(0x4a3a6e), new THREE.Color(0x120a1c), inUmbra ? 0.07 : 0.65));

  // The sites themselves, placed on a ring the rover can drive.
  const siteObjects = [];
  planet.sites.forEach((site, i) => {
    const a = (i / Math.max(1, planet.sites.length)) * Math.PI * 2 + 0.7;
    const r = 62 + (i % 3) * 30;
    const holder = new THREE.Group();
    const hx = Math.cos(a) * r;
    const hz = Math.sin(a) * r;
    holder.position.set(hx, groundLiftAt(hx, hz) - 0.55, hz);
    holder.add(buildSiteStructure(site.name, pal, mulberry32(planet.seed + i * 77 + site.name.length), V2));
    // The beacon shrine is monumental; scaled down a touch so the whole
    // monument — dais, monolith, core — fits a screenshot frame.
    if (site.name.includes('beacon plinth')) holder.scale.setScalar(0.7);
    const label = makeTextSprite(site.found ? `${site.name} — FOUND` : site.name.toUpperCase(), { size: 38, color: site.found ? '#9fe8a8' : '#cfe8ff' });
    // Surface labels are read from tens of units away, not hundreds:
    // shrink the flight-scale sprite to ground scale.
    label.scale.multiplyScalar(0.22);
    label.position.y = site.name.includes('beacon plinth') ? 17 : 13;
    holder.add(label);
    scene.add(holder);
    siteObjects.push({ site, holder });
  });

  // Rubble around every site: broken shards of the same black stone, so
  // the structures read as ruins in a debris field, not exhibits.
  const shardGeo = new THREE.TetrahedronGeometry(1);
  const shardMat = new THREE.MeshStandardMaterial({ color: 0x1c1428, roughness: 1, map: rockTex });
  for (const { holder } of siteObjects) {
    for (let i = 0; i < 8; i++) {
      const shard = new THREE.Mesh(shardGeo, shardMat);
      const a = rng() * Math.PI * 2;
      const r = rngRange(rng, 9, 17);
      const sx = holder.position.x + Math.cos(a) * r;
      const sz = holder.position.z + Math.sin(a) * r;
      const s = rngRange(rng, 0.5, 1.7);
      shard.position.set(sx, groundLiftAt(sx, sz) + s * 0.3, sz);
      shard.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      shard.scale.set(s, s * 0.7, s);
      scene.add(shard);
    }
  }

  // The beacon core throws real light: a cyan point light at the
  // shrine, so its glow spills across the plaza and the last stretch
  // of the way — the objective lights the ground around it.
  const beaconLightEntry = siteObjects.find((o) => o.site.name.includes('beacon plinth'));
  if (beaconLightEntry) {
    const coreLight = new THREE.PointLight(0x7ae8ff, V2 ? 130 : 60, 120, 1.8);
    coreLight.position.set(beaconLightEntry.holder.position.x, beaconLightEntry.holder.position.y + 10, beaconLightEntry.holder.position.z);
    scene.add(coreLight);
  }

  // The Processional Way: from the landing apron to the beacon shrine,
  // a double row of black slabs topped with floating lamp orbs — the
  // route the rover drives, drawn on the land itself. In the dark the
  // orbs make two dotted lines of light that lead the eye (and the
  // player) straight to the objective.
  const beaconEntry = siteObjects.find((o) => o.site.name.includes('beacon plinth'));
  if (beaconEntry) {
    const target = beaconEntry.holder.position;
    const wayLen = Math.hypot(target.x - 0, target.z - 16);
    const wdir = { x: (target.x - 0) / wayLen, z: (target.z - 16) / wayLen };
    const wperp = { x: -wdir.z, z: wdir.x };
    const wayStone = new THREE.MeshStandardMaterial({ color: 0x4a3860, roughness: 0.92, map: rockTex, bumpMap: rockTex, bumpScale: 2.0, emissive: 0x120a20 });
    const wayGlow = new THREE.MeshBasicMaterial({ color: 0x8ef7ff });
    const runeStone = new THREE.MeshStandardMaterial({ color: 0x27333d, roughness: 0.85, emissive: 0x2fb9d8, emissiveIntensity: V2 ? 0.95 : 0.55 });
    const slabGeo = new THREE.BoxGeometry(1.6, 1, 1.6);
    const steps = Math.floor((wayLen - 22) / 9.5);
    for (let s = 0; s <= steps; s++) {
      const d = 9 + s * 9.5;
      if (d > wayLen - 13) break;
      const cxp = wdir.x * d;
      const czp = 16 + wdir.z * d;
      for (const sideSign of [-1, 1]) {
        const px = cxp + wperp.x * 8.5 * sideSign;
        const pz = czp + wperp.z * 8.5 * sideSign;
        const broken = rng() < 0.22;
        const h = rngRange(rng, 1.8, 3.0) * (broken ? 0.45 : 1);
        const slab = new THREE.Mesh(slabGeo, wayStone);
        slab.scale.y = h;
        slab.position.set(px, groundLiftAt(px, pz) + h / 2, pz);
        slab.rotation.y = rng() * 0.6;
        if (broken) slab.rotation.z = 0.3 * sideSign;
        scene.add(slab);
        // The lamp orb floats above its slab — no stem, no stick:
        // a point of light with a halo, hanging in the alien dark.
        if (!broken) {
          const orb = new THREE.Mesh(new THREE.SphereGeometry(V2 ? 0.45 : 0.3, 10, 10), wayGlow);
          orb.position.set(px, groundLiftAt(px, pz) + h + 1.5, pz);
          scene.add(orb);
          const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: 0x9fe8ff, transparent: true, opacity: V2 ? 0.6 : 0.34, depthWrite: false }));
          halo.position.copy(orb.position);
          halo.scale.set(V2 ? 4.2 : 2.6, V2 ? 4.2 : 2.6, 1);
          scene.add(halo);
        }
      }
      // A rune stone flat in the path's centre, glowing up. It is a
      // shaded stone with an emissive heart, NOT a flat basic-material
      // disc: seen from a chase camera a few units away, an unlit
      // bright cylinder reads as a giant pale coin filling the frame.
      const rune = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.78, 0.22, 8), runeStone);
      rune.position.set(cxp, groundLiftAt(cxp, czp) + 0.14, czp);
      scene.add(rune);
    }
  }

  // Now the sky furniture takes its bearings from the shrine: the
  // ringed sister world hangs to one side of the way's line of sight,
  // the eclipsed star to the other, the moon high behind the sister —
  // so one low camera behind the rover frames rover, way, shrine,
  // ringed world and eclipse together.
  const shrineBearing = beaconEntry
    ? Math.atan2(beaconEntry.holder.position.z - 16, beaconEntry.holder.position.x - 0)
    : Math.atan2(-475, -235);
  const placeSky = (obj, bearing, dist, y) => obj.position.set(Math.cos(bearing) * dist, y, Math.sin(bearing) * dist);
  placeSky(skyPlanet, shrineBearing + 0.42, 460, 58);
  skyClouds.position.copy(skyPlanet.position);
  skyRing.position.copy(skyPlanet.position);
  skyRim.position.copy(skyPlanet.position);
  skyHalo.position.copy(skyPlanet.position);
  // The shine sits between the landing site and the sister, high, so
  // the face turned toward the rover is the lit face — raked from
  // above, with its terminator falling away at the lower limb.
  skyShine.position.set(skyPlanet.position.x * 0.4, 150, skyPlanet.position.z * 0.4);
  placeSky(moon, shrineBearing + 1.15, 520, 210);
  placeSky(sun, shrineBearing - 0.62, 480, 46);
  corona.position.copy(sun.position);
  if (eclipseDisc) placeSky(eclipseDisc, shrineBearing - 0.62, 462, 44);

  // Hero landforms, composed on the shot's own sight line: two giant
  // strata mesas standing beyond the shrine so the frame has a
  // monumental natural wall behind the monument, and a pair of house-
  // sized boulders flanking the way at mid-distance for foreground
  // weight. Distant scenery alone reads as backdrop; landforms on the
  // sight line read as the planet itself.
  {
    const heroRng = mulberry32(planet.seed * 517 + 13);
    const heroMat = new THREE.MeshStandardMaterial({ map: paintStrataTexture(pal, planet.seed + 9), roughness: 1, color: 0x5d526e });
    for (const [off, dist, h, rTop, rBase] of [[-0.34, 400, 92, 62, 105], [0.3, 330, 64, 44, 78]]) {
      const a = shrineBearing + off;
      const mx = Math.cos(a) * dist;
      const mz = Math.sin(a) * dist;
      const mesa = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBase, h, 7), heroMat);
      mesa.position.set(mx, ringLiftAt(mx, -mz) * 0.5 + h / 2 - 8, mz);
      mesa.rotation.y = heroRng() * Math.PI;
      scene.add(mesa);
    }
    if (beaconEntry) {
      // A crystal cluster on the sight line itself, just past the
      // shrine — the alien flora is part of the composition, not a
      // scatter lottery the frame can lose.
      const bp0 = beaconEntry.holder.position;
      const cd = Math.hypot(bp0.x, bp0.z) + 42;
      const ca = shrineBearing - 0.24;
      growCluster(Math.cos(ca) * cd, Math.sin(ca) * cd, 5.2);
      const bp = beaconEntry.holder.position;
      for (const [along, side, s] of [[0.42, -24, 6.4], [0.5, 27, 8.2], [0.78, -30, 5.2]]) {
        const bx = bp.x * along + Math.cos(shrineBearing + Math.PI / 2) * side;
        const bz = bp.z * along + Math.sin(shrineBearing + Math.PI / 2) * side;
        const boulder = new THREE.Mesh(rockGeos[1], rockMats[1]);
        boulder.position.set(bx, groundLiftAt(bx, bz) + s * 0.18, bz);
        boulder.rotation.set(heroRng() * 3, heroRng() * 3, heroRng() * 3);
        boulder.scale.set(s, s * 0.78, s);
        scene.add(boulder);
      }
    }
  }

  const rover = buildRover();
  rover.position.set(0, 0, 16);
  scene.add(rover);
  const headlight = new THREE.SpotLight(0xfff2b0, inUmbra ? (V1 ? 430 : 300) : 90, 150, 0.5, 0.45, 1.2);
  headlight.position.set(0, 4.4, 14);
  scene.add(headlight);
  scene.add(headlight.target);
  // A warm fill that rides behind the rover, so the machine the player
  // is driving reads as a machine — painted deck, gold hubs, lit eyes —
  // and not as a black cut-out against its own headlight pool.
  const roverFill = new THREE.PointLight(0xffd9a0, V1 ? 27 : 14, V1 ? 42 : 30, 1.4);
  roverFill.position.set(0, 8, 26);
  scene.add(roverFill);

  // Every solid mesh casts and receives: structures sit IN the land,
  // the rover sits ON it, rocks stop hovering. Glow, glass and sky
  // materials (anything not MeshStandardMaterial) stay out of it.
  scene.traverse((obj) => {
    if (obj.isMesh && obj.material && obj.material.isMeshStandardMaterial) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  ground.castShadow = false;

  return { scene, rover, siteObjects, headlight, roverFill, groundLiftAt };
}
