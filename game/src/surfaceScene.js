// The surface of a landed planet, built fresh from its seed each landing:
// rolling ground in the class palette, a sky the colour of its air, the
// Eclipser's disc in that sky when the site is in shadow, and the planet's
// sites standing as real structures — ruined towers, crystal fields,
// vault doors — that glow in the dark, because in Umbra Verge the dark is
// where the finding happens. The rover drives; its headlight is a real
// spotlight, so searching a ruin at night feels like searching.

import * as THREE from 'three';
import { mulberry32, rngRange } from './seededRandom.js';
import { buildRover } from './shipModel.js';
import { makeTextSprite } from './flightScene.js';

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
  } else if (kind.includes('crystal') || kind.includes('orchard') || kind.includes('reef')) {
    for (let i = 0; i < 9; i++) {
      const h = rngRange(Math.random, 2, 7) || 4;
      const crystal = new THREE.Mesh(new THREE.ConeGeometry(1.1, h, 5), new THREE.MeshStandardMaterial({ color: new THREE.Color(palette[3]), emissive: new THREE.Color(palette[2]), emissiveIntensity: 0.55, roughness: 0.3 }));
      crystal.position.set(rngRange(Math.random, -9, 9) || 0, h / 2, rngRange(Math.random, -9, 9) || 0);
      crystal.rotation.z = rngRange(Math.random, -0.25, 0.25) || 0;
      group.add(crystal);
    }
  } else {
    // Vaults, archives, chambers, wrecks: a great door in a broken wall.
    const wall = new THREE.Mesh(new THREE.BoxGeometry(15, 8, 1.6), stone);
    wall.position.y = 4;
    group.add(wall);
    const door = new THREE.Mesh(new THREE.BoxGeometry(4.4, 6.4, 0.5), new THREE.MeshStandardMaterial({ color: 0x10131c, emissive: 0x1d4a5a, emissiveIntensity: 0.8 }));
    door.position.set(0, 3.2, 1);
    group.add(door);
    for (const x of [-6.4, 6.4]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), glow);
      lamp.position.set(x, 7.6, 1);
      group.add(lamp);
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
  // Ground: a displaced plane in the mid palette, darker in the dark.
  const groundGeo = new THREE.PlaneGeometry(700, 700, 48, 48);
  const posAttr = groundGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const d = Math.hypot(x, y);
    const lift = d < 26 ? 0 : (Math.sin(x * 0.05 + planet.seed % 7) + Math.cos(y * 0.045)) * 2.6 + rngRange(rng, 0, 1.6);
    posAttr.setZ(i, lift);
  }
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ color: new THREE.Color(inUmbra ? pal[2] : pal[1]), roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  // Scattered rocks and glow-moss in the accent tones.
  for (let i = 0; i < 90; i++) {
    const rock = new THREE.Mesh(
      new THREE.IcosahedronGeometry(rngRange(rng, 0.5, 2.4), 0),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(pal[rngRange(rng, 0, 2) | 0]), roughness: 1 })
    );
    const a = rng() * Math.PI * 2;
    const r = rngRange(rng, 30, 320);
    rock.position.set(Math.cos(a) * r, 0.6, Math.sin(a) * r);
    scene.add(rock);
  }
  if (inUmbra) {
    for (let i = 0; i < 60; i++) {
      const mote = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), new THREE.MeshBasicMaterial({ color: 0x8ef7ff }));
      const a = rng() * Math.PI * 2;
      const r = rngRange(rng, 12, 200);
      mote.position.set(Math.cos(a) * r, rngRange(rng, 0.5, 3.4), Math.sin(a) * r);
      scene.add(mote);
    }
  }

  // Sky furniture: the parent star's disc and, in shadow, the Eclipser.
  const sun = new THREE.Mesh(new THREE.SphereGeometry(16, 16, 12), new THREE.MeshBasicMaterial({ color: inUmbra ? 0x2a3348 : 0xffe9bb }));
  sun.position.set(190, 130, -260);
  scene.add(sun);
  if (inUmbra) {
    const disc = new THREE.Mesh(new THREE.SphereGeometry(13, 16, 12), new THREE.MeshBasicMaterial({ color: 0x02030a }));
    disc.position.set(178, 124, -262);
    scene.add(disc);
  }
  const light = new THREE.DirectionalLight(inUmbra ? 0x7a96cc : 0xffe9bb, inUmbra ? 0.95 : 1.6);
  light.position.set(120, 160, -80);
  scene.add(light);
  scene.add(new THREE.AmbientLight(inUmbra ? 0x46587e : 0x66707f, inUmbra ? 1.05 : 0.9));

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
  const headlight = new THREE.SpotLight(0xfff2b0, inUmbra ? 260 : 90, 130, 0.62, 0.45, 1.2);
  headlight.position.set(0, 4.4, 14);
  scene.add(headlight);
  scene.add(headlight.target);

  return { scene, rover, siteObjects, headlight };
}
