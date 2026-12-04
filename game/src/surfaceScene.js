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
import { paintPlanetTexture } from './planetTextures.js';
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
      const grain = fbm2(noise, (x / size) * 40, (y / size) * 40, 2) * 16;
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

function buildSiteStructure(kind, palette) {
  const group = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: new THREE.Color(palette[1]), roughness: 0.95 });
  const glow = new THREE.MeshBasicMaterial({ color: 0x8ef7ff });
  if (kind.includes('beacon plinth')) {
    // The plinth: a stepped stone base, a floating beacon core, and a
    // pillar of light — the objective of the whole voyage, unmistakable.
    for (let i = 0; i < 3; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(12 - i * 3, 1.6, 12 - i * 3), stone);
      step.position.y = 0.8 + i * 1.6;
      group.add(step);
    }
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(2.6), glow);
    core.position.y = 9;
    group.add(core);
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 2.2, 60, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x7ae8ff, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })
    );
    pillar.position.y = 34;
    group.add(pillar);
    // A ring of standing stones around the plinth, each one leaning a
    // little under its age, with a gold cap catching the dark.
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.4;
      const h = 4.6 + (i % 3) * 1.1;
      const stoneSlab = new THREE.Mesh(new THREE.BoxGeometry(1.5, h, 0.8), stone);
      stoneSlab.position.set(Math.cos(a) * 11.5, h / 2, Math.sin(a) * 11.5);
      stoneSlab.rotation.y = -a;
      stoneSlab.rotation.z = (i % 2 ? 1 : -1) * 0.05;
      group.add(stoneSlab);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 0.9), new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.5, roughness: 0.4, emissive: 0x664d00, emissiveIntensity: 0.5 }));
      cap.position.set(Math.cos(a) * 11.5, h + 0.2, Math.sin(a) * 11.5);
      cap.rotation.y = -a;
      group.add(cap);
    }
    return group;
  }
  if (kind.includes('tower') || kind.includes('temple') || kind.includes('gate') || kind.includes('observatory') || kind.includes('mast')) {
    for (let i = 0; i < 3; i++) {
      const h = rngRange(Math.random, 6, 15) || 10;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(3.4, h, 3.4), stone);
      tower.position.set((i - 1) * 5.2, h / 2, (i % 2) * 2.5);
      tower.rotation.y = i * 0.4;
      group.add(tower);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), glow);
      lamp.position.set((i - 1) * 5.2, h + 0.8, (i % 2) * 2.5);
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

export function buildSurfaceScene(planet, planetClass, inUmbra) {
  const scene = new THREE.Scene();
  const pal = planetClass.palette;
  scene.background = new THREE.Color(inUmbra ? '#070a16' : pal[0]);
  scene.fog = new THREE.Fog(new THREE.Color(inUmbra ? '#070a16' : pal[0]), 60, 420);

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
    const lift = apron * (fbm2(groundNoise, x * 0.016 + 7, y * 0.016 + 2, 3) * 13 + fbm2(groundNoise, x * 0.09, y * 0.09, 2) * 1.4);
    posAttr.setZ(i, lift);
  }
  groundGeo.computeVertexNormals();
  const groundMat = new THREE.MeshStandardMaterial({
    map: paintGroundTexture(pal, planet.seed),
    roughness: 1,
  });
  if (inUmbra) groundMat.color = new THREE.Color(0x93a5c4);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  // Scattered rocks in three shared shapes, and — in the dark — glow
  // crystals pushing out of the ground all over the site ring.
  const rockGeos = [new THREE.IcosahedronGeometry(1.4, 0), new THREE.IcosahedronGeometry(1, 1), new THREE.DodecahedronGeometry(1.2, 0)];
  const rockMats = [0, 1, 2].map((i) => new THREE.MeshStandardMaterial({ color: new THREE.Color(pal[i]), roughness: 1 }));
  for (let i = 0; i < 150; i++) {
    const rock = new THREE.Mesh(rockGeos[i % 3], rockMats[i % 3]);
    const a = rng() * Math.PI * 2;
    const r = rngRange(rng, 28, 330);
    const s = rngRange(rng, 0.4, 2.6);
    rock.position.set(Math.cos(a) * r, 0.4, Math.sin(a) * r);
    rock.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    rock.scale.set(s, s * rngRange(rng, 0.6, 1), s);
    scene.add(rock);
  }
  const crystalMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(pal[3]), emissive: new THREE.Color(pal[3]), emissiveIntensity: inUmbra ? 1.5 : 0.55, roughness: 0.25 });
  const crystalGeo = new THREE.OctahedronGeometry(1);
  for (let i = 0; i < 30; i++) {
    const crystal = new THREE.Mesh(crystalGeo, crystalMat);
    const a = rng() * Math.PI * 2;
    const r = rngRange(rng, 16, 170);
    const s = rngRange(rng, 0.5, 2.1);
    crystal.position.set(Math.cos(a) * r, s * 0.7, Math.sin(a) * r);
    crystal.scale.set(s * 0.5, s * 1.5, s * 0.5);
    crystal.rotation.y = rng() * 3;
    scene.add(crystal);
  }
  // Mesas on the horizon: flat-topped silhouettes that give the surface
  // a skyline instead of a fog wall.
  const mesaMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(inUmbra ? pal[0] : pal[1]), roughness: 1 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rngRange(rng, -0.3, 0.3);
    const r = rngRange(rng, 250, 335);
    const h = rngRange(rng, 20, 44);
    const mesa = new THREE.Mesh(new THREE.CylinderGeometry(rngRange(rng, 16, 30), rngRange(rng, 30, 48), h, 7), mesaMat);
    mesa.position.set(Math.cos(a) * r, h / 2 - 3, Math.sin(a) * r);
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
  // A sister world hanging in this sky, wearing its own painted skin.
  const skyClasses = ['garden', 'ocean', 'desert', 'frozen'];
  const skyClass = planetClassById(skyClasses[planet.seed % skyClasses.length]);
  const skySkin = paintPlanetTexture(skyClass, planet.seed + 41);
  const skyPlanet = new THREE.Mesh(
    new THREE.SphereGeometry(38, 24, 18),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(skySkin.map), fog: false })
  );
  skyPlanet.position.set(-150, 108, -330);
  scene.add(skyPlanet);

  // Sky furniture: the parent star's disc and, in shadow, the Eclipser.
  const sun = new THREE.Mesh(new THREE.SphereGeometry(16, 16, 12), new THREE.MeshBasicMaterial({ color: inUmbra ? 0x2a3348 : 0xffe9bb }));
  sun.position.set(190, 130, -260);
  scene.add(sun);
  if (inUmbra) {
    const disc = new THREE.Mesh(new THREE.SphereGeometry(13, 16, 12), new THREE.MeshBasicMaterial({ color: 0x02030a }));
    disc.position.set(178, 124, -262);
    scene.add(disc);
  }
  const light = new THREE.DirectionalLight(inUmbra ? 0x7a96cc : 0xffe9bb, inUmbra ? 1.1 : 1.6);
  light.position.set(120, 160, -80);
  scene.add(light);
  scene.add(new THREE.AmbientLight(inUmbra ? 0x46587e : 0x66707f, inUmbra ? 1.3 : 0.9));

  // The sites themselves, placed on a ring the rover can drive.
  const siteObjects = [];
  planet.sites.forEach((site, i) => {
    const a = (i / Math.max(1, planet.sites.length)) * Math.PI * 2 + 0.7;
    const r = 62 + (i % 3) * 30;
    const holder = new THREE.Group();
    holder.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    holder.add(buildSiteStructure(site.name, pal));
    const label = makeTextSprite(site.found ? `${site.name} — FOUND` : site.name.toUpperCase(), { size: 38, color: site.found ? '#9fe8a8' : '#cfe8ff' });
    // Surface labels are read from tens of units away, not hundreds:
    // shrink the flight-scale sprite to ground scale.
    label.scale.multiplyScalar(0.16);
    label.position.y = site.name.includes('beacon plinth') ? 13 : 12;
    holder.add(label);
    scene.add(holder);
    siteObjects.push({ site, holder });
  });

  const rover = buildRover();
  rover.position.set(0, 0, 16);
  scene.add(rover);
  const headlight = new THREE.SpotLight(0xfff2b0, inUmbra ? 380 : 90, 150, 0.72, 0.45, 1.2);
  headlight.position.set(0, 4.4, 14);
  scene.add(headlight);
  scene.add(headlight.target);

  return { scene, rover, siteObjects, headlight };
}
