// The surface of a landed planet, built fresh from its seed each landing:
// rolling ground in the class palette, a sky the colour of its air, the
// Eclipser's disc in that sky when the site is in shadow, and the planet's
// sites standing as real structures — ruined towers, crystal fields,
// vault doors — that glow in the dark, because in Umbra Verge the dark is
// where the finding happens. The rover drives; its headlight is a real
// spotlight, so searching a ruin at night feels like searching.

import * as THREE from 'three';
import { mulberry32, rngRange, makeNoise2D, fbm2 } from './seededRandom.js';
import { buildRover } from './shipModel.js';
import { makeTextSprite } from './flightScene.js';
import { paintPlanetTexture, paintGlowSprite, paintStarTexture, paintCloudTexture } from './planetTextures.js';
import { planetClassById } from './planetClasses.js';

// The ground skin: the class palette run through the same Perlin field
// the planet wears from orbit, so the dirt under the rover is the world
// the player flew to — mottled, speckled, patched with dark maria.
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
      const grain = fbm2(noise, (x / size) * 40, (y / size) * 40, 2) * 30;
      // Pebble speckle: a hard high-frequency field that throws single
      // dark and light stones across the dirt, so the ground has grain
      // at the rover's own scale, not just weather at the map's scale.
      const speck = fbm2(noise, (x / size) * 90 + 31, (y / size) * 90 + 7, 1);
      if (speck > 0.34) rgb = rgb.map((c) => c * 0.72);
      else if (speck < -0.34) rgb = rgb.map((c) => Math.min(255, c * 1.3));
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

function buildSiteStructure(kind, palette) {
  const group = new THREE.Group();
  const stoneTex = paintStoneTexture(kind.length * 31 + 7);
  const stone = new THREE.MeshStandardMaterial({ color: new THREE.Color(palette[1]).lerp(new THREE.Color(palette[3]), 0.28), roughness: 0.95, map: stoneTex, bumpMap: stoneTex, bumpScale: 1.6 });
  const darkStone = new THREE.MeshStandardMaterial({ color: new THREE.Color(palette[0]), roughness: 0.9, map: stoneTex });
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
      new THREE.CylinderGeometry(1.1, 2.2, 60, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x7ae8ff, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })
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
      const h = rngRange(Math.random, 6, 15) || 10;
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
      const h = rngRange(Math.random, 2, 7) || 4;
      const crystal = new THREE.Mesh(new THREE.ConeGeometry(1.1, h, 5), new THREE.MeshStandardMaterial({ color: new THREE.Color(palette[3]), emissive: new THREE.Color(palette[2]), emissiveIntensity: 0.55, roughness: 0.3 }));
      crystal.position.set(rngRange(Math.random, -9, 9) || 0, h / 2, rngRange(Math.random, -9, 9) || 0);
      crystal.rotation.z = rngRange(Math.random, -0.25, 0.25) || 0;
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

// The sky dome skin: a vertical gradient — deep zenith, the class
// colour at the shoulders, and a horizon glow in the air's own tint —
// with star speckle up high and two soft nebula smudges at the horizon,
// so the surface sky has weather in it too.
function paintSkyTexture(palette, atmosphere, inUmbra, seed = 7) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, inUmbra ? '#01020a' : '#060a18');
  grad.addColorStop(0.45, inUmbra ? '#060b1a' : palette[0]);
  grad.addColorStop(0.7, atmosphere);
  grad.addColorStop(0.78, inUmbra ? '#101a30' : palette[1]);
  grad.addColorStop(1, inUmbra ? '#070c18' : palette[0]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);
  const rng = mulberry32(seed * 331 + 5);
  // Nebula smudges low in the sky, in the air's own colour.
  for (const [nx, nw] of [[110, 190], [390, 150]]) {
    const neb = ctx.createRadialGradient(nx, 168, 4, nx, 168, nw);
    neb.addColorStop(0, atmosphere + '55');
    neb.addColorStop(1, atmosphere + '00');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, 512, 256);
  }
  // Star speckle, denser and brighter toward the zenith.
  for (let i = 0; i < 700; i++) {
    const x = rng() * 512;
    const y = Math.pow(rng(), 1.6) * 150;
    const a = (1 - y / 170) * (inUmbra ? 0.95 : 0.5) * (0.35 + rng() * 0.65);
    ctx.fillStyle = `rgba(230,240,255,${a.toFixed(2)})`;
    const s = rng() < 0.06 ? 2 : 1;
    ctx.fillRect(x, y, s, s);
  }
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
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

export function buildSurfaceScene(planet, planetClass, inUmbra) {
  const scene = new THREE.Scene();
  const pal = planetClass.palette;
  scene.background = new THREE.Color(inUmbra ? '#070a16' : pal[0]);
  scene.fog = new THREE.Fog(new THREE.Color(inUmbra ? '#070a16' : pal[0]), 85, 430);
  // A gradient sky dome overhead, so the horizon has air in it.
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(880, 24, 14),
    new THREE.MeshBasicMaterial({ map: paintSkyTexture(pal, planetClass.atmosphere, inUmbra, planet.seed), side: THREE.BackSide, fog: false, depthWrite: false })
  );
  scene.add(skyDome);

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
      // A low-frequency patch field on top of the height shading: broad
      // dark maria and pale dust sheets, so the ground is a landscape
      // with regions, not one sheet of vinyl.
      const patch = fbm2(groundNoise, posAttr.getX(i) * 0.006 + 3, posAttr.getY(i) * 0.006 + 9, 2);
      const shade = Math.max(0.4, Math.min(1.16, (0.78 + lift * 0.045) * (0.84 + patch * 0.34)));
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
  });
  if (inUmbra) groundMat.color = new THREE.Color(0xa9bcd8);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  // Scattered rocks in three shared shapes, and — in the dark — glow
  // crystals pushing out of the ground all over the site ring.
  const rockGeos = [new THREE.IcosahedronGeometry(1.4, 0), new THREE.IcosahedronGeometry(1, 1), new THREE.DodecahedronGeometry(1.2, 0)];
  const rockTex = paintStoneTexture(planet.seed + 3);
  const rockMats = [0, 1, 2].map((i) => new THREE.MeshStandardMaterial({ color: new THREE.Color(pal[i]), roughness: 1, map: rockTex, bumpMap: rockTex, bumpScale: 1.2 }));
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
  // Glow crystals grow in clusters now, each cluster haloed — in the
  // dark they are the surface's streetlights, points to navigate by.
  const crystalMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(pal[3]), emissive: new THREE.Color(pal[3]), emissiveIntensity: inUmbra ? 1.5 : 0.55, roughness: 0.25 });
  const crystalGeo = new THREE.OctahedronGeometry(1);
  const haloTex = new THREE.CanvasTexture(paintGlowSprite('rgba(160,225,255,1)'));
  for (let c = 0; c < 12; c++) {
    const a = rng() * Math.PI * 2;
    const r = rngRange(rng, 20, 170);
    const cx = Math.cos(a) * r;
    const cz = Math.sin(a) * r;
    for (let k = 0; k < 3; k++) {
      const crystal = new THREE.Mesh(crystalGeo, crystalMat);
      const s = rngRange(rng, 0.6, 2.3);
      const jx = cx + rngRange(rng, -3.5, 3.5);
      const jz = cz + rngRange(rng, -3.5, 3.5);
      crystal.position.set(jx, groundLiftAt(jx, jz) + s * 0.7, jz);
      crystal.scale.set(s * 0.5, s * 1.5, s * 0.5);
      crystal.rotation.y = rng() * 3;
      scene.add(crystal);
    }
    if (inUmbra) {
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, transparent: true, opacity: 0.3, depthWrite: false }));
      halo.position.set(cx, groundLiftAt(cx, cz) + 2.4, cz);
      halo.scale.set(13, 13, 1);
      scene.add(halo);
    }
  }
  // Mesas on the horizon: flat-topped silhouettes that give the surface
  // a skyline instead of a fog wall.
  const mesaMat = new THREE.MeshStandardMaterial({ map: paintStrataTexture(pal, planet.seed), roughness: 1 });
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
  // A sister world looming low in this sky — big, close to the horizon,
  // wearing a high-contrast skin, a cloud deck and an atmosphere rim,
  // lit by the scene's real lights. A small smooth ball reads as a toy;
  // a world that fills the sky and wears weather reads as a planet.
  const skyClasses = ['ocean', 'garden', 'storm'];
  const skyClass = planetClassById(skyClasses[planet.seed % skyClasses.length]);
  const skySkin = paintPlanetTexture(skyClass, planet.seed + 41, 512);
  const skyPlanet = new THREE.Mesh(
    new THREE.SphereGeometry(62, 36, 24),
    new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(skySkin.map), roughness: 0.85, metalness: 0, fog: false })
  );
  skyPlanet.position.set(-235, 36, -475);
  skyPlanet.rotation.set(0, 2.1, 0.16);
  scene.add(skyPlanet);
  // Sky-shine: the scene's one directional light rakes past this world
  // and leaves the face we see in its own night. A soft cool fill from
  // the landing side stands in for the sky's ambient bounce, so the
  // face carries continents and weather instead of a black disc.
  const skyShine = new THREE.PointLight(0xaec6ea, 1.5, 900, 0);
  skyShine.position.set(-30, 110, -110);
  scene.add(skyShine);
  const skyClouds = new THREE.Mesh(
    new THREE.SphereGeometry(62 * 1.025, 36, 24),
    new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(paintCloudTexture(planet.seed + 99)), transparent: true, opacity: 0.85, depthWrite: false, roughness: 1, fog: false })
  );
  skyClouds.position.copy(skyPlanet.position);
  skyClouds.rotation.y = 2.7;
  scene.add(skyClouds);
  // The atmosphere rim: a fresnel shell that burns at the limb.
  const skyRim = new THREE.Mesh(
    new THREE.SphereGeometry(62 * 1.09, 36, 24),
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
  const skyHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(paintGlowSprite('rgba(150,190,255,1)')), transparent: true, opacity: 0.12, depthWrite: false, fog: false }));
  skyHalo.position.copy(skyPlanet.position);
  skyHalo.scale.set(210, 210, 1);
  scene.add(skyHalo);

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
  if (inUmbra) {
    const disc = new THREE.Mesh(new THREE.SphereGeometry(15, 20, 14), new THREE.MeshBasicMaterial({ color: 0x01020a, fog: false }));
    disc.position.set(285, 40, -408);
    scene.add(disc);
  }
  const light = new THREE.DirectionalLight(inUmbra ? 0x7a96cc : 0xffe9bb, inUmbra ? 1.3 : 1.6);
  light.position.set(120, 160, -80);
  // Shadows over the working area: the landing apron, the sites ring
  // and the way between them.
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
  scene.add(new THREE.AmbientLight(inUmbra ? 0x46587e : 0x66707f, inUmbra ? 1.0 : 0.9));
  // Hemisphere fill: sky colour from above, ground colour from below,
  // so slopes shade softly instead of flipping between two flat tones.
  // In the umbra it stays low — night is the point; the lamps, the
  // headlight and the shrine carry the light that matters.
  scene.add(new THREE.HemisphereLight(new THREE.Color(pal[3]), new THREE.Color(pal[0]), inUmbra ? 0.6 : 0.65));

  // The sites themselves, placed on a ring the rover can drive.
  const siteObjects = [];
  planet.sites.forEach((site, i) => {
    const a = (i / Math.max(1, planet.sites.length)) * Math.PI * 2 + 0.7;
    const r = 62 + (i % 3) * 30;
    const holder = new THREE.Group();
    const hx = Math.cos(a) * r;
    const hz = Math.sin(a) * r;
    holder.position.set(hx, groundLiftAt(hx, hz) - 0.15, hz);
    holder.add(buildSiteStructure(site.name, pal));
    // The beacon shrine is monumental; scaled down a touch so the whole
    // monument — dais, monolith, core — fits a screenshot frame.
    if (site.name.includes('beacon plinth')) holder.scale.setScalar(0.7);
    const label = makeTextSprite(site.found ? `${site.name} — FOUND` : site.name.toUpperCase(), { size: 38, color: site.found ? '#9fe8a8' : '#cfe8ff' });
    // Surface labels are read from tens of units away, not hundreds:
    // shrink the flight-scale sprite to ground scale.
    label.scale.multiplyScalar(0.16);
    label.position.y = site.name.includes('beacon plinth') ? 17 : 13;
    holder.add(label);
    scene.add(holder);
    siteObjects.push({ site, holder });
  });

  // Rubble around every site: broken shards of the same stone, so the
  // structures read as ruins in a debris field, not exhibits on a lawn.
  const shardGeo = new THREE.TetrahedronGeometry(1);
  const shardMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(pal[0]).lerp(new THREE.Color(pal[2]), 0.3), roughness: 1 });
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
    const coreLight = new THREE.PointLight(0x7ae8ff, 2.2, 150, 0);
    coreLight.position.set(beaconLightEntry.holder.position.x, beaconLightEntry.holder.position.y + 10, beaconLightEntry.holder.position.z);
    scene.add(coreLight);
  }

  // The Processional Way: from the landing apron to the beacon shrine,
  // a double row of broken pillars with lamp stones between them — the
  // route the rover drives, drawn on the land itself. In the dark the
  // lamps make a dotted line of light that leads the eye (and the
  // player) straight to the objective.
  const beaconEntry = siteObjects.find((o) => o.site.name.includes('beacon plinth'));
  if (beaconEntry) {
    // The way runs from the rover's touchdown point (0, 16) — where
    // every landing begins — not from the map's origin, so the lit
    // route is the road the player actually drives.
    const target = beaconEntry.holder.position;
    const wayLen = Math.hypot(target.x - 0, target.z - 16);
    const wdir = { x: (target.x - 0) / wayLen, z: (target.z - 16) / wayLen };
    const wperp = { x: -wdir.z, z: wdir.x };
    const wayStone = new THREE.MeshStandardMaterial({ color: new THREE.Color(pal[2]).lerp(new THREE.Color(pal[3]), 0.25), roughness: 0.95, map: rockTex, bumpMap: rockTex, bumpScale: 1.4 });
    const wayGlow = new THREE.MeshBasicMaterial({ color: 0x8ef7ff });
    const pillarGeo = new THREE.CylinderGeometry(0.8, 1.2, 1, 8);
    const steps = Math.floor((wayLen - 22) / 9.5);
    for (let s = 0; s <= steps; s++) {
      const d = 9 + s * 9.5;
      if (d > wayLen - 13) break;
      const cxp = wdir.x * d;
      const czp = 16 + wdir.z * d;
      for (const sideSign of [-1, 1]) {
        const px = cxp + wperp.x * 7.5 * sideSign;
        const pz = czp + wperp.z * 7.5 * sideSign;
        const broken = rng() < 0.22;
        const h = rngRange(rng, 5, 8.5) * (broken ? 0.45 : 1);
        const pillar = new THREE.Mesh(pillarGeo, wayStone);
        pillar.scale.y = h;
        pillar.position.set(px, groundLiftAt(px, pz) + h / 2, pz);
        if (broken) pillar.rotation.z = 0.3 * sideSign;
        scene.add(pillar);
        // A lamp on every standing pillar's head: two dotted lines of
        // light running the length of the way.
        if (!broken) {
          const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.52, 8, 8), wayGlow);
          lamp.position.set(px, groundLiftAt(px, pz) + h + 0.6, pz);
          scene.add(lamp);
        }
      }
      // A rune stone flat in the path's centre, glowing up.
      const rune = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.3, 8), wayGlow);
      rune.position.set(cxp, groundLiftAt(cxp, czp) + 0.2, czp);
      scene.add(rune);
    }
  }

  const rover = buildRover();
  rover.position.set(0, 0, 16);
  scene.add(rover);
  const headlight = new THREE.SpotLight(0xfff2b0, inUmbra ? 380 : 90, 150, 0.72, 0.45, 1.2);
  headlight.position.set(0, 4.4, 14);
  scene.add(headlight);
  scene.add(headlight.target);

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

  return { scene, rover, siteObjects, headlight, groundLiftAt };
}
