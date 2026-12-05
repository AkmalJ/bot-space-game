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
import { mulberry32, rngRange, makeNoise2D, fbm2 } from './seededRandom.js';
import { buildRover } from './shipModel.js';
import { makeTextSprite } from './flightScene.js';
import { paintPlanetTexture, paintGlowSprite, paintStarTexture, paintCloudTexture } from './planetTextures.js';
import { planetClassById } from './planetClasses.js';

// The ground skin: the class palette run through the same Perlin field
// the planet wears from orbit — mottled, speckled, patched with maria.
// Night landings keep the palette's own dark register; nothing here
// lifts it toward daylight.
function paintGroundTexture(palette, seed) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const noise = makeNoise2D(seed * 613 + 11);
  const hex = (h) => {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const cDark = hex(palette[0]);
  const cMid = hex(palette[1]);
  const cLight = hex(palette[2]);
  const cPale = hex(palette[3]);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const n = fbm2(noise, (x / size) * 7, (y / size) * 7, 4);
      const t = Math.min(1, Math.max(0, n * 1.6 + 0.5));
      let rgb = t < 0.5
        ? cDark.map((c, i) => c + (cMid[i] - c) * t * 2)
        : cMid.map((c, i) => c + (cLight[i] - c) * (t - 0.5) * 2);
      const patch = fbm2(noise, (x / size) * 3 + 9, (y / size) * 3 + 4, 3);
      if (patch > 0.3) rgb = rgb.map((c, i) => c + (cPale[i] - c) * Math.min(0.5, (patch - 0.3) * 1.4));
      // Night register: every tone pulled a third of the way back
      // toward the palette's own black, so lamplight — not albedo —
      // decides what reads bright.
      rgb = rgb.map((c, i) => c * 0.66 + cDark[i] * 0.34);
      const grain = fbm2(noise, (x / size) * 40, (y / size) * 40, 2) * 26;
      // Pebble speckle: single dark and light stones across the dirt,
      // so the ground has grain at the rover's own scale.
      const speck = fbm2(noise, (x / size) * 90 + 31, (y / size) * 90 + 7, 1);
      if (speck > 0.34) rgb = rgb.map((c) => c * 0.66);
      else if (speck < -0.34) rgb = rgb.map((c) => Math.min(255, c * 1.35));
      img.data[idx] = Math.max(0, Math.min(255, rgb[0] + grain));
      img.data[idx + 1] = Math.max(0, Math.min(255, rgb[1] + grain));
      img.data[idx + 2] = Math.max(0, Math.min(255, rgb[2] + grain));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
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
  tex.repeat.set(7, 7);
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

function buildSiteStructure(kind, palette, rng) {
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
      new THREE.MeshStandardMaterial({ color: 0x141a26, roughness: 0.6, emissive: 0xffffff, emissiveMap: glyphTex, emissiveIntensity: 1.6 })
    );
    monolith.position.y = 3.7 + 4.3;
    group.add(monolith);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(2.6), glow);
    core.position.y = 13.6;
    group.add(core);
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 2.6, 60, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x7ae8ff, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })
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

export function buildSurfaceScene(planet, planetClass, inUmbra) {
  const scene = new THREE.Scene();
  const pal = planetClass.palette;
  scene.background = new THREE.Color(inUmbra ? '#05030d' : pal[0]);
  scene.fog = new THREE.Fog(new THREE.Color(inUmbra ? '#0a0616' : pal[0]), inUmbra ? 55 : 85, inUmbra ? 310 : 430);
  // The sky is a flat deep violet-black, dressed with stars, nebula
  // wisps and the sky furniture below. A painted dome kept lifting the
  // horizon toward lavender no matter how dark its stops were painted;
  // a single honest colour cannot betray the night that way.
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
  const groundGeo = new THREE.PlaneGeometry(760, 760, 64, 64);
  const posAttr = groundGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const d = Math.hypot(x, y);
    const apron = Math.min(1, Math.max(0, (d - 24) / 60));
    // Rolling fbm dunes PLUS a ridged crest field: the ridge term is
    // what breaks the molded-plastic smoothness — real ground has
    // sharp backs and broken slopes, not soap bubbles.
    const ridge = 1 - Math.abs(fbm2(groundNoise, x * 0.03 + 21, y * 0.03 + 13, 3));
    const lift = apron * (fbm2(groundNoise, x * 0.016 + 7, y * 0.016 + 2, 3) * 13 + fbm2(groundNoise, x * 0.09, y * 0.09, 2) * 1.4 + ridge * ridge * 4.2);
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
    const apron = Math.min(1, Math.max(0, (d - 24) / 60));
    const ridge = 1 - Math.abs(fbm2(groundNoise, wx * 0.03 + 21, -wz * 0.03 + 13, 3));
    return apron * (fbm2(groundNoise, wx * 0.016 + 7, -wz * 0.016 + 2, 3) * 13 + fbm2(groundNoise, wx * 0.09, -wz * 0.09, 2) * 1.4 + ridge * ridge * 4.2);
  };
  const groundTex = paintGroundTexture(pal, planet.seed);
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    bumpMap: groundTex,
    bumpScale: 4.2,
    vertexColors: true,
    roughness: 1,
    // The ley network: emissive cracks glowing up through the dirt.
    emissiveMap: paintCrackTexture(planet.seed),
    emissive: new THREE.Color(0x2fb9d8),
    emissiveIntensity: inUmbra ? 0.85 : 0.25,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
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
    new THREE.MeshStandardMaterial({ color: 0x8a5fd0, emissive: 0x5a2ea6, emissiveIntensity: inUmbra ? 1.15 : 0.5, roughness: 0.25 }),
    new THREE.MeshStandardMaterial({ color: 0x4fd8c8, emissive: 0x1d8a7a, emissiveIntensity: inUmbra ? 1.15 : 0.5, roughness: 0.25 }),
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
      spire.scale.set(s * 0.42, s * 1.6, s * 0.42);
      spire.rotation.set(rngRange(rng, -0.14, 0.14), rng() * 3, rngRange(rng, -0.14, 0.14));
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
    const starPos = new Float32Array(420 * 3);
    for (let i = 0; i < 420; i++) {
      const v = new THREE.Vector3().randomDirection();
      v.y = Math.abs(v.y) * 0.9 + 0.08;
      v.multiplyScalar(640);
      starPos.set([v.x, v.y, v.z], i * 3);
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xcfe0ff, size: 2.2, sizeAttenuation: true, fog: false })));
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
    new THREE.SphereGeometry(88, 40, 26),
    new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(skySkin.map), roughness: 0.85, metalness: 0, fog: false })
  );
  skyPlanet.position.set(-235, 60, -475);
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
  const light = new THREE.DirectionalLight(inUmbra ? 0x9a86d8 : 0xffe9bb, inUmbra ? 0.18 : 1.6);
  light.position.set(120, 160, -80);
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
  scene.add(new THREE.AmbientLight(inUmbra ? 0x352a52 : 0x66707f, inUmbra ? 0.16 : 0.9));
  scene.add(new THREE.HemisphereLight(new THREE.Color(0x4a3a6e), new THREE.Color(0x120a1c), inUmbra ? 0.12 : 0.65));

  // The sites themselves, placed on a ring the rover can drive.
  const siteObjects = [];
  planet.sites.forEach((site, i) => {
    const a = (i / Math.max(1, planet.sites.length)) * Math.PI * 2 + 0.7;
    const r = 62 + (i % 3) * 30;
    const holder = new THREE.Group();
    const hx = Math.cos(a) * r;
    const hz = Math.sin(a) * r;
    holder.position.set(hx, groundLiftAt(hx, hz) - 0.15, hz);
    holder.add(buildSiteStructure(site.name, pal, mulberry32(planet.seed + i * 77 + site.name.length)));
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
    const coreLight = new THREE.PointLight(0x7ae8ff, 60, 120, 1.8);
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
    const wayStone = new THREE.MeshStandardMaterial({ color: 0x241a2e, roughness: 0.92, map: rockTex, bumpMap: rockTex, bumpScale: 2.0 });
    const wayGlow = new THREE.MeshBasicMaterial({ color: 0x8ef7ff });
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
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 10), wayGlow);
          orb.position.set(px, groundLiftAt(px, pz) + h + 1.5, pz);
          scene.add(orb);
          const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, transparent: true, opacity: 0.5, depthWrite: false }));
          halo.position.copy(orb.position);
          halo.scale.set(4.2, 4.2, 1);
          scene.add(halo);
        }
      }
      // A rune stone flat in the path's centre, glowing up.
      const rune = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.3, 8), wayGlow);
      rune.position.set(cxp, groundLiftAt(cxp, czp) + 0.2, czp);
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
  placeSky(skyPlanet, shrineBearing + 0.42, 460, 30);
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

  const rover = buildRover();
  rover.position.set(0, 0, 16);
  scene.add(rover);
  const headlight = new THREE.SpotLight(0xfff2b0, inUmbra ? 300 : 90, 150, 0.5, 0.45, 1.2);
  headlight.position.set(0, 4.4, 14);
  scene.add(headlight);
  scene.add(headlight.target);
  // A warm fill that rides behind the rover, so the machine the player
  // is driving reads as a machine — painted deck, gold hubs, lit eyes —
  // and not as a black cut-out against its own headlight pool.
  const roverFill = new THREE.PointLight(0xffd9a0, 14, 30, 1.4);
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
