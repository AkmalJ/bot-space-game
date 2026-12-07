// Builds the flight scene: the heart-star and its light, the Eclipser
// hanging against it, three parallax starfields, every planet as a lit
// sphere with its name sprite, the asteroid river, the station, and the
// ship. Lighting is honest — one point light at the heart-star — so every
// planet wears a true day/night terminator and the eclipse reads in the
// geometry, not in a caption.

import * as THREE from 'three';
import { paintPlanetTexture, paintCloudTexture, paintRingTexture, paintGlowSprite, paintNebulaTexture, paintGalaxyTexture, paintStarTexture, paintSpaceDomeTexture } from '../surface/planetTextures.js';
import { planetClassById } from '../voyage/planetClasses.js';
import { buildShip } from './shipModel.js';
import { mulberry32, rngRange } from '../core/seededRandom.js';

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
  sprite.scale.set(w * 0.13, canvas.height * 0.13, 1);
  return sprite;
}

export function buildFlightScene(sector) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04060e);
  scene.fog = new THREE.FogExp2(0x04060e, 0.00016);

  // The sky itself: a painted dome (nebulae, the galactic band, four
  // thousand stars) so every heading has weather in it. SRGB colour
  // space is mandatory — without it the texture gamma-lifts into a
  // grey wash. Fog must not touch it: at dome distance the sector fog
  // would paint it back to black.
  {
    const domeTex = new THREE.CanvasTexture(paintSpaceDomeTexture(2027));
    domeTex.colorSpace = THREE.SRGBColorSpace;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(6000, 36, 18),
      new THREE.MeshBasicMaterial({ map: domeTex, side: THREE.BackSide, fog: false, depthWrite: false })
    );
    dome.renderOrder = -1;
    scene.add(dome);
  }

  // The heart-star: the sector's one light source.
  const starLight = new THREE.PointLight(0xffe9bb, 2.6, 0, 0);
  starLight.position.set(0, 0, 0);
  scene.add(starLight);
  scene.add(new THREE.AmbientLight(0x44557a, 1.35));
  const glowTex = new THREE.CanvasTexture(paintGlowSprite('rgba(255,225,160,1)'));
  const starMesh = new THREE.Mesh(new THREE.SphereGeometry(46, 28, 20), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(paintStarTexture(1234)) }));
  scene.add(starMesh);
  const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false }));
  starGlow.scale.set(420, 420, 1);
  scene.add(starGlow);
  // A second, wider corona in burnt orange, so the star burns in layers.
  const corona = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(paintGlowSprite('rgba(255,140,40,1)')), transparent: true, opacity: 0.5, depthWrite: false }));
  corona.scale.set(760, 760, 1);
  scene.add(corona);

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
  // Sizes are in world units under sizeAttenuation: at shell distances
  // of 2,400–5,200 a size under ~5 rasterises to less than a pixel and
  // the whole shell vanishes — the sizes below are picked so every
  // shell actually lands on screen.
  const rng = mulberry32(777);
  for (const [count, radius, size, color] of [[900, 5200, 10, 0xaac4ff], [600, 3800, 7.5, 0xffffff], [300, 2400, 5.5, 0xffe0b0]]) {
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
  // Hero stars: a sparse shell of bright stars with painted glow
  // halos, tinted across the temperature range — the stars a pilot
  // would steer by, not dust.
  {
    const heroGeo = new THREE.BufferGeometry();
    const heroPos = new Float32Array(130 * 3);
    const heroCol = new Float32Array(130 * 3);
    const heroRng = mulberry32(4242);
    const tint = new THREE.Color();
    for (let i = 0; i < 130; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(rngRange(heroRng, 2600, 4200));
      heroPos.set([v.x, v.y, v.z], i * 3);
      const pick = heroRng();
      if (pick < 0.45) tint.setHSL(0.6, 0.5, 0.78);
      else if (pick < 0.75) tint.setHSL(0.12, 0.65, 0.74);
      else tint.setHSL(0.0, 0.0, 0.92);
      heroCol.set([tint.r, tint.g, tint.b], i * 3);
    }
    heroGeo.setAttribute('position', new THREE.BufferAttribute(heroPos, 3));
    heroGeo.setAttribute('color', new THREE.BufferAttribute(heroCol, 3));
    const heroTex = new THREE.CanvasTexture(paintGlowSprite('rgba(255,255,255,1)'));
    const heroes = new THREE.Points(heroGeo, new THREE.PointsMaterial({ size: 34, map: heroTex, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false }));
    scene.add(heroes);
  }

  // The Milky Way band: two thousand faint points swept along a tilted
  // great circle, plus a brighter sparse layer — the sector has a sky,
  // not a void with dots in it.
  const bandNormal = new THREE.Vector3(0.35, 1, 0.25).normalize();
  const bandAxis = new THREE.Vector3(1, 0, 0).cross(bandNormal).normalize();
  const bandAxis2 = bandNormal.clone().cross(bandAxis).normalize();
  const mwRng = mulberry32(2024);
  for (const [count, size, opacity] of [[2400, 4.6, 0.7], [500, 7.5, 0.95]]) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const tint = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const ang = mwRng() * Math.PI * 2;
      const off = (mwRng() + mwRng() + mwRng() - 1.5) * 0.16;
      const p = bandAxis.clone().multiplyScalar(Math.cos(ang))
        .addScaledVector(bandAxis2, Math.sin(ang))
        .addScaledVector(bandNormal, off)
        .normalize()
        .multiplyScalar(rngRange(mwRng, 4300, 4900));
      pos.set([p.x, p.y, p.z], i * 3);
      tint.setHSL(0.6 + mwRng() * 0.1 - 0.05, mwRng() * 0.35, 0.72 + mwRng() * 0.24);
      if (mwRng() < 0.12) tint.setHSL(0.09, 0.7, 0.7);
      col.set([tint.r, tint.g, tint.b], i * 3);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const band = new THREE.Points(geo, new THREE.PointsMaterial({ size, vertexColors: true, transparent: true, opacity, sizeAttenuation: true, fog: false, depthWrite: false }));
    scene.add(band);
  }

  // Nebula weather: painted Perlin cloud skins on huge sprites, in four
  // hue families, so the black between stars has structure and colour.
  const nebulaPairs = [['#3a1c6e', '#7a3a9e'], ['#0c3446', '#1c7a8a'], ['#4e1c34', '#9e3a5c'], ['#1c2c5e', '#3a5c9e'], ['#3a2c10', '#8a6a2a']];
  const nebRng = mulberry32(99);
  const nebTexes = nebulaPairs.map(([a, b], i) => new THREE.CanvasTexture(paintNebulaTexture(500 + i * 7, a, b)));
  for (let i = 0; i < 9; i++) {
    const veil = new THREE.Sprite(new THREE.SpriteMaterial({ map: nebTexes[i % nebTexes.length], transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    const v = new THREE.Vector3().randomDirection().multiplyScalar(rngRange(nebRng, 2800, 4300));
    veil.position.copy(v);
    const s = rngRange(nebRng, 1900, 3400);
    veil.scale.set(s, s * rngRange(nebRng, 0.6, 0.85), 1);
    scene.add(veil);
  }
  // Distant spiral galaxies hanging at the sector's edge.
  const galTex = new THREE.CanvasTexture(paintGalaxyTexture(77));
  const galRng = mulberry32(31);
  for (let i = 0; i < 4; i++) {
    const gal = new THREE.Sprite(new THREE.SpriteMaterial({ map: galTex, transparent: true, opacity: 0.68, depthWrite: false, fog: false }));
    const v = new THREE.Vector3().randomDirection().multiplyScalar(rngRange(galRng, 4400, 5000));
    gal.position.copy(v);
    const s = rngRange(galRng, 500, 950);
    gal.scale.set(s, s, 1);
    scene.add(gal);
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
      bumpScale: 2.4,
      roughness: ROUGHNESS[planet.classId] ?? 0.92,
      metalness: 0.08,
    });
    // A fresnel rim in the atmosphere's colour, patched into the standard
    // shader: the limb of every world glows faintly against the black, so
    // a planet reads as a body with air, not a painted ball.
    const rimColor = new THREE.Color(cls.atmosphere);
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.rimColor = { value: rimColor };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vRimNormal;\nvarying vec3 vRimPos;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvRimNormal = normalize(mat3(modelMatrix) * objectNormal);\nvRimPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 rimColor;\nvarying vec3 vRimNormal;\nvarying vec3 vRimPos;')
        .replace('#include <opaque_fragment>', 'vec3 rimView = normalize(cameraPosition - vRimPos);\nfloat rimF = pow(1.0 - abs(dot(rimView, normalize(vRimNormal))), 3.0);\noutgoingLight += rimColor * rimF * 0.5;\n#include <opaque_fragment>');
    };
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
