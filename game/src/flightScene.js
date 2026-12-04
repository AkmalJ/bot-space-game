// Builds the flight scene: the heart-star and its light, the Eclipser
// hanging against it, three parallax starfields, every planet as a lit
// sphere with its name sprite, the asteroid river, the station, and the
// ship. Lighting is honest — one point light at the heart-star — so every
// planet wears a true day/night terminator and the eclipse reads in the
// geometry, not in a caption.

import * as THREE from 'three';
import { paintPlanetTexture, paintCloudTexture, paintRingTexture, paintGlowSprite } from './planetTextures.js';
import { planetClassById } from './planetClasses.js';
import { buildShip } from './shipModel.js';
import { mulberry32, rngRange } from './seededRandom.js';

export function makeTextSprite(text, { size = 44, color = '#e8f2ff', weight = 700 } = {}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  const w = Math.ceil(ctx.measureText(text).width) + 24;
  canvas.width = w;
  canvas.height = size + 26;
  const c2 = canvas.getContext('2d');
  c2.font = `${weight} ${size}px system-ui, sans-serif`;
  c2.fillStyle = 'rgba(4,10,20,0.55)';
  c2.fillRect(0, 0, w, canvas.height);
  c2.fillStyle = color;
  c2.textBaseline = 'middle';
  c2.fillText(text, 12, canvas.height / 2);
  const tex = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(w * 0.21, canvas.height * 0.21, 1);
  return sprite;
}

export function buildFlightScene(sector) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04060e);
  scene.fog = new THREE.FogExp2(0x04060e, 0.00016);

  // The heart-star: the sector's one light source.
  const starLight = new THREE.PointLight(0xffe9bb, 2.6, 0, 0);
  starLight.position.set(0, 0, 0);
  scene.add(starLight);
  scene.add(new THREE.AmbientLight(0x44557a, 1.35));
  const glowTex = new THREE.CanvasTexture(paintGlowSprite('rgba(255,225,160,1)'));
  const starMesh = new THREE.Mesh(new THREE.SphereGeometry(46, 24, 18), new THREE.MeshBasicMaterial({ color: 0xffdf9e }));
  scene.add(starMesh);
  const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false }));
  starGlow.scale.set(420, 420, 1);
  scene.add(starGlow);

  // The Eclipser: a dead black sphere parked off the star, so in the hero
  // framing its disc bites the star's disc — the eclipse, in silhouette.
  const eclipser = new THREE.Mesh(
    new THREE.SphereGeometry(30, 24, 18),
    new THREE.MeshBasicMaterial({ color: 0x050505 })
  );
  eclipser.position.set(120, 26, -40);
  scene.add(eclipser);
  const eclipserRim = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(paintGlowSprite('rgba(150,190,255,1)')), transparent: true, opacity: 0.35, depthWrite: false }));
  eclipserRim.scale.set(150, 150, 1);
  eclipserRim.position.copy(eclipser.position);
  scene.add(eclipserRim);

  // Three starfield shells at different depths for parallax drift.
  const rng = mulberry32(777);
  for (const [count, radius, size, color] of [[900, 5200, 5.5, 0xaac4ff], [600, 3800, 4, 0xffffff], [300, 2400, 3, 0xffe0b0]]) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(radius * rngRange(rng, 0.7, 1));
      pos.set([v.x, v.y, v.z], i * 3);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, sizeAttenuation: true, fog: false }));
    scene.add(points);
  }

  // Nebula veils: huge soft glow sprites in deep violet and teal, so the
  // black between stars has weather in it and the hero framing is never
  // an empty void. They sit far out and never intersect a route.
  const nebulaColors = ['rgba(90,50,160,1)', 'rgba(20,90,110,1)', 'rgba(140,60,90,1)', 'rgba(40,60,140,1)'];
  const nebRng = mulberry32(99);
  for (let i = 0; i < 16; i++) {
    const tex = new THREE.CanvasTexture(paintGlowSprite(nebulaColors[i % nebulaColors.length]));
    const veil = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.09, depthWrite: false, fog: false }));
    const v = new THREE.Vector3().randomDirection().multiplyScalar(rngRange(nebRng, 2600, 4200));
    veil.position.copy(v);
    const s = rngRange(nebRng, 1500, 3000);
    veil.scale.set(s, s, 1);
    scene.add(veil);
  }

  // Planets: per-pixel painted spheres with bump relief, an emissive
  // layer where the class glows, cloud skins on the water classes, icy
  // banded rings, name sprites and beacon pillars.
  const planetMeshes = new Map();
  const cloudTexByClass = new Map();
  const EMISSIVE_TINTS = { ember: 0xff5a1a, storm: 0x9a6aff, relic: 0x57e8ff };
  for (const planet of sector.planets) {
    const cls = planetClassById(planet.classId);
    const group = new THREE.Group();
    const skin = paintPlanetTexture(cls, planet.seed);
    // Wet and icy worlds catch a sun glint; dry rock stays matte.
    const ROUGHNESS = { ocean: 0.42, frozen: 0.55, garden: 0.68, verdant: 0.74, storm: 0.6 };
    const mat = new THREE.MeshStandardMaterial({
      map: new THREE.CanvasTexture(skin.map),
      bumpMap: new THREE.CanvasTexture(skin.bump),
      bumpScale: 0.9,
      roughness: ROUGHNESS[planet.classId] ?? 0.92,
      metalness: 0.08,
    });
    if (skin.emissive) {
      mat.emissiveMap = new THREE.CanvasTexture(skin.emissive);
      mat.emissive = new THREE.Color(EMISSIVE_TINTS[planet.classId] || 0xffffff);
      mat.emissiveIntensity = 1.35;
    }
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(planet.size, 48, 32), mat);
    group.add(mesh);
    // Cloud layer on the water classes, shared skin per class.
    if (['ocean', 'verdant', 'garden'].includes(planet.classId)) {
      if (!cloudTexByClass.has(planet.classId)) {
        cloudTexByClass.set(planet.classId, new THREE.CanvasTexture(paintCloudTexture(planet.seed)));
      }
      const clouds = new THREE.Mesh(
        new THREE.SphereGeometry(planet.size * 1.035, 28, 18),
        new THREE.MeshStandardMaterial({ map: cloudTexByClass.get(planet.classId), transparent: true, opacity: 0.9, depthWrite: false, roughness: 1 })
      );
      clouds.rotation.y = planet.seed % 6;
      group.add(clouds);
    }
    // Atmosphere rim.
    const atmo = new THREE.Mesh(
      new THREE.SphereGeometry(planet.size * 1.14, 24, 16),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(cls.atmosphere), transparent: true, opacity: 0.16, side: THREE.BackSide })
    );
    group.add(atmo);
    if (planet.hasRings) {
      const ringGeo = new THREE.RingGeometry(planet.size * 1.45, planet.size * 2.35, 64, 1);
      // Remap the ring's UVs: u around the ring, v across it, so the
      // painted band profile reads as concentric icy bands.
      const rp = ringGeo.attributes.position;
      const ruv = ringGeo.attributes.uv;
      for (let i = 0; i < rp.count; i++) {
        const vx = rp.getX(i);
        const vy = rp.getY(i);
        const len = Math.hypot(vx, vy);
        ruv.setXY(i, (Math.atan2(vy, vx) + Math.PI) / (Math.PI * 2), (len - planet.size * 1.45) / (planet.size * 0.9));
      }
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(paintRingTexture(planet.seed)), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = Math.PI / 2.4;
      group.add(ring);
    }
    if (planet.beacon) {
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(1.6, 3.2, 190, 8, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x7ae8ff, transparent: true, opacity: 0.33, side: THREE.DoubleSide, depthWrite: false })
      );
      pillar.position.y = 95;
      group.add(pillar);
      const beaconCore = new THREE.Mesh(new THREE.OctahedronGeometry(4.5), new THREE.MeshBasicMaterial({ color: 0xaef4ff }));
      beaconCore.position.y = 12 + planet.size;
      group.add(beaconCore);
      group.userData.beaconCore = beaconCore;
    }
    const label = makeTextSprite(planet.beacon ? `${planet.name} — BEACON ${['I', 'II', 'III'][planet.beacon - 1]}` : planet.name, { size: 40, color: planet.beacon ? '#aef4ff' : '#dfe9f7' });
    label.position.y = planet.size + 26;
    group.add(label);
    group.userData.label = label;
    scene.add(group);
    planetMeshes.set(planet.id, group);
  }

  // The asteroid river: instanced rocks on a tilted torus path.
  const rockGeo = new THREE.IcosahedronGeometry(3.2, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a7a66, roughness: 1 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 240);
  const dummy = new THREE.Object3D();
  const rockRng = mulberry32(4242);
  for (let i = 0; i < 240; i++) {
    const a = (i / 240) * Math.PI * 2 + rngRange(rockRng, -0.05, 0.05);
    const r = 1150 + rngRange(rockRng, -90, 90);
    dummy.position.set(Math.cos(a) * r, rngRange(rockRng, -40, 40), Math.sin(a) * r);
    dummy.rotation.set(rockRng() * 3, rockRng() * 3, rockRng() * 3);
    const s = rngRange(rockRng, 0.4, 1.9);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
  }
  scene.add(rocks);

  // The station: a ring dock with lit windows, where salvage becomes money.
  const station = new THREE.Group();
  const dockRing = new THREE.Mesh(new THREE.TorusGeometry(34, 4.5, 10, 40), new THREE.MeshStandardMaterial({ color: 0x9aa7ba, metalness: 0.7, roughness: 0.4 }));
  station.add(dockRing);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 30, 12), new THREE.MeshStandardMaterial({ color: 0xc8d2e0, metalness: 0.6, roughness: 0.4 }));
  station.add(hub);
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd98a });
  for (let i = 0; i < 16; i++) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.1, 6, 6), lampMat);
    const a = (i / 16) * Math.PI * 2;
    lamp.position.set(Math.cos(a) * 34, Math.sin(a) * 34, 0);
    station.add(lamp);
  }
  const stationLabel = makeTextSprite('VERGE STATION — SELL · REPAIR · UPGRADE', { size: 40, color: '#ffd98a' });
  stationLabel.position.y = 58;
  station.add(stationLabel);
  station.position.set(-420, 60, -520);
  scene.add(station);

  const ship = buildShip();
  // A soft lamp on the ship itself, so the hero of every flight frame is
  // lit even when its back is to the heart-star.
  const shipLamp = new THREE.PointLight(0xbfd8ff, 2.4, 170, 0);
  shipLamp.position.set(0, 6, 4);
  ship.add(shipLamp);
  scene.add(ship);

  return { scene, planetMeshes, ship, station, starMesh, eclipser };
}
