// The ship and the rover, built to be recognised in one frozen frame.
//
// The Kestrel-Verge is a lathe-turned dart hull wearing a painted panel
// skin — panel lines, a gold cheatline, hazard marks at the bells — with
// a glass canopy, swept fin-wings tipped with nav lights, twin engine
// nacelles, a dish, and the gold survey ring amidships that carries the
// scanner. Its sail-wings are real solar-cell membranes: a canvas of
// amber cells in a gold frame, not a flat orange card.
//
// The rover is a proper six-wheel rocker machine: panelled deck, mast
// with a two-eyed camera head, a dish, a sample arm and treaded wheels
// with gold hubs. No model files anywhere; every part is named for its
// job so the build reads in the source outline.

import * as THREE from 'three';
import { paintGlowSprite } from './planetTextures.js';

// The hull skin: pale plating cut into panels, a gold cheatline, dark
// vents and hazard stripes. Painted once, shared by hull and deck.
function paintHullSkin(base = '#ccd4e0', stripe = '#f2c14e') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 256);
  // A three-band livery along the hull's length. On the lathe the
  // canvas top is the nose and the bottom is the tail: a warm gold-tan
  // prow section, pale mid plating, and a gunmetal engine section, so
  // the ship wears its design instead of one flat colour.
  ctx.fillStyle = '#c9a24d';
  ctx.fillRect(0, 0, 512, 52);
  ctx.fillStyle = '#39424f';
  ctx.fillRect(0, 198, 512, 58);
  ctx.fillStyle = '#20262f';
  ctx.fillRect(0, 226, 512, 30);
  // Panel tone variation.
  for (let x = 0; x < 512; x += 64) {
    for (let y = 0; y < 256; y += 64) {
      ctx.fillStyle = `rgba(${Math.random() > 0.5 ? '255,255,255' : '20,30,50'},${0.04 + Math.random() * 0.05})`;
      ctx.fillRect(x, y, 64, 64);
    }
  }
  // Panel lines.
  ctx.strokeStyle = 'rgba(24,34,52,0.55)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  // The gold cheatline and a dark vent band.
  ctx.fillStyle = stripe;
  ctx.fillRect(0, 108, 512, 16);
  // Hull lettering: the ship's name and survey registry, painted on.
  ctx.fillStyle = 'rgba(20,28,44,0.9)';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText('KESTREL-VERGE', 26, 92);
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('UV-1 · DEEP SURVEY', 300, 92);
  ctx.font = '700 44px system-ui, sans-serif';
  ctx.fillText('07', 452, 52);
  ctx.fillStyle = 'rgba(16,22,34,0.85)';
  ctx.fillRect(0, 190, 512, 26);
  for (let x = 8; x < 512; x += 26) ctx.fillRect(x, 196, 12, 14);
  // Hazard ticks.
  ctx.fillStyle = '#20242c';
  for (let x = 0; x < 512; x += 32) {
    ctx.save();
    ctx.translate(x, 232);
    ctx.rotate(0.6);
    ctx.fillRect(0, 0, 10, 26);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// A solar sail membrane: amber photovoltaic cells in a gold grid, with a
// brighter heart where the light lands.
function paintSailSkin() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 256, 128);
  grad.addColorStop(0, '#b35c14');
  grad.addColorStop(0.5, '#f59e4c');
  grad.addColorStop(1, '#8a3f0c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = 'rgba(90,50,8,0.8)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  for (let y = 0; y <= 128; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 6;
  ctx.strokeRect(0, 0, 256, 128);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function buildShip() {
  const ship = new THREE.Group();
  const hullTex = paintHullSkin();
  const hullMat = new THREE.MeshStandardMaterial({ map: hullTex, metalness: 0.45, roughness: 0.42 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.55, roughness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x232a38, metalness: 0.7, roughness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0d2036, metalness: 0.9, roughness: 0.12, emissive: 0x14405e, emissiveIntensity: 0.7 });

  // The dart hull, lathe-turned from a profile: wide tail, long taper,
  // needle nose. The lathe axis is +Y; rotated so the nose points -Z,
  // the ship's forward.
  const profile = [
    [1.05, -3.6], [1.72, -3.2], [2.0, -2.2], [2.08, -0.8], [1.88, 0.8],
    [1.52, 2.3], [1.08, 3.7], [0.6, 4.8], [0.2, 5.5], [0.02, 5.9],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const hull = new THREE.Mesh(new THREE.LatheGeometry(profile, 26), hullMat);
  hull.rotation.x = -Math.PI / 2;
  hull.position.z = 1.0;
  ship.add(hull);
  // Tail plate and nose tip cap.
  const tailPlate = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.62, 0.5, 20), darkMat);
  tailPlate.rotation.x = Math.PI / 2;
  tailPlate.position.z = 4.55;
  ship.add(tailPlate);
  const tailRing = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.13, 8, 24), goldMat);
  tailRing.position.z = 4.82;
  ship.add(tailRing);
  const noseCap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.7, 10), goldMat);
  noseCap.rotation.x = -Math.PI / 2;
  noseCap.position.z = -5.35;
  ship.add(noseCap);
  // A gold spine blade running down the taper to the prow, and its
  // ventral twin — the ship's livery, readable from any quarter.
  const spineBlade = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 3.0), goldMat);
  spineBlade.position.set(0, 1.05, -2.7);
  spineBlade.rotation.x = -0.38;
  ship.add(spineBlade);
  const keelBlade = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 3.0), goldMat);
  keelBlade.position.set(0, -1.05, -2.7);
  keelBlade.rotation.x = 0.38;
  ship.add(keelBlade);
  // The Lantern: the ship's signature. Two prongs fork from the nose
  // and carry a glowing sensor orb suspended between their tips — the
  // light the Kestrel-Verge carries into the dark, visible in every
  // flight frame as a bright eye ahead of the hull.
  for (const side of [-1, 1]) {
    const base = new THREE.Vector3(side * 0.55, 0.55, -3.4);
    const tip = new THREE.Vector3(side * 0.3, 0.1, -7.2);
    const len = base.distanceTo(tip);
    const prongGeo = new THREE.CylinderGeometry(0.07, 0.16, len, 8);
    prongGeo.translate(0, len / 2, 0);
    prongGeo.rotateX(Math.PI / 2);
    const prong = new THREE.Mesh(prongGeo, goldMat);
    prong.position.copy(base);
    prong.lookAt(tip);
    ship.add(prong);
  }
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.72, 18, 14), new THREE.MeshStandardMaterial({ color: 0xbdf3ff, emissive: 0x54c8ee, emissiveIntensity: 2.4, roughness: 0.2 }));
  lantern.position.set(0, 0.1, -7.3);
  ship.add(lantern);
  const lanternRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.09, 8, 24), goldMat);
  lanternRing.position.copy(lantern.position);
  ship.add(lanternRing);
  const lanternGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(paintGlowSprite('rgba(140,220,255,1)')), transparent: true, opacity: 0.5, depthWrite: false }));
  lanternGlow.scale.set(6, 6, 1);
  lanternGlow.position.copy(lantern.position);
  ship.add(lanternGlow);
  ship.userData.lantern = lantern;
  // Glass canopy blister, set into the taper.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.92, 18, 12), glassMat);
  canopy.position.set(0, 1.32, -1.6);
  canopy.scale.set(0.85, 0.55, 1.8);
  ship.add(canopy);
  // Spine fairing behind the canopy.
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 3.4), darkMat);
  spine.position.set(0, 1.35, 0.6);
  ship.add(spine);

  // Swept fin-wings: an extruded swept planform, mirrored, with nav
  // lights at the tips (port red, starboard green).
  const finShape = new THREE.Shape();
  finShape.moveTo(0.2, 1.7);
  finShape.lineTo(3.9, -0.7);
  finShape.lineTo(3.9, -1.6);
  finShape.lineTo(0.2, -2.0);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.16, bevelEnabled: false });
  const finMat = new THREE.MeshStandardMaterial({ map: hullTex, metalness: 0.45, roughness: 0.42, side: THREE.DoubleSide });
  for (const side of [1, -1]) {
    const fin = new THREE.Mesh(finGeo, finMat);
    fin.rotation.x = -Math.PI / 2;
    fin.scale.x = side;
    fin.position.set(side * 1.15, -0.55, 0.6);
    ship.add(fin);
    const light = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 8, 8),
      new THREE.MeshBasicMaterial({ color: side > 0 ? 0x51ff7a : 0xff5151 })
    );
    light.position.set(side * 4.95, -0.5, 1.55);
    ship.add(light);
  }
  // Ventral keel fin.
  const keel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.6, 3.2), darkMat);
  keel.position.set(0, -1.9, 1.2);
  keel.rotation.x = 0.18;
  ship.add(keel);
  // Expedition pods: external tanks slung along the tail quarters, with
  // gold end rings — cargo the ship wears outside its skin.
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 3.6, 14), hullMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(side * 2.05, 0.62, 0.9);
    ship.add(pod);
    for (const pz of [-0.85, 2.65]) {
      const capRing = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.08, 8, 18), goldMat);
      capRing.position.set(side * 2.05, 0.62, pz);
      ship.add(capRing);
    }
  }

  // Twin engine nacelles on the tail quarters: intake ring, body, bell,
  // and a glowing throat disc.
  const throatMat = new THREE.MeshBasicMaterial({ color: 0x8fdcff });
  for (const side of [-1, 1]) {
    const nac = new THREE.Group();
    const bodyN = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 3.1, 14), darkMat);
    bodyN.rotation.x = Math.PI / 2;
    nac.add(bodyN);
    const intake = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.09, 8, 18), goldMat);
    intake.position.z = -1.55;
    nac.add(intake);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.62, 1.0, 14, 1, true), darkMat);
    bell.rotation.x = Math.PI / 2;
    bell.position.z = 1.95;
    nac.add(bell);
    const throat = new THREE.Mesh(new THREE.CircleGeometry(0.34, 14), throatMat);
    throat.position.z = 1.5;
    nac.add(throat);
    nac.position.set(side * 2.18, -0.5, 2.6);
    ship.add(nac);
  }
  // The centre main bell, under the tail plate.
  const mainBell = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.95, 1.3, 14, 1, true), darkMat);
  mainBell.rotation.x = Math.PI / 2;
  mainBell.position.set(0, 0, 5.15);
  ship.add(mainBell);

  // Thrust flames, one per bell — flightPhysics toggles their visibility.
  // Each flame is layered: a wide translucent plume around a bright core.
  const engineGlowMat = new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: 0.9 });
  const plumeMat = new THREE.MeshBasicMaterial({ color: 0x2f7fe0, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false });
  const engines = [];
  for (const [x, y, z] of [[0, 0, 5.8], [-2.18, -0.5, 4.6], [2.18, -0.5, 4.6]]) {
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.85, 5.2, 12), plumeMat);
    plume.rotation.x = Math.PI / 2;
    plume.position.set(x, y, z + 2.4);
    plume.visible = false;
    ship.add(plume);
    engines.push(plume);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.5, 3.4, 10), engineGlowMat);
    flame.rotation.x = Math.PI / 2;
    flame.position.set(x, y, z + 1.6);
    flame.visible = false;
    ship.add(flame);
    engines.push(flame);
  }

  // The survey ring amidships — the ship's signature: a gold torus with
  // scanner lamps and an inner counter-ring.
  const ring = new THREE.Group();
  const torus = new THREE.Mesh(new THREE.TorusGeometry(2.62, 0.27, 12, 44), goldMat);
  ring.add(torus);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(2.14, 0.09, 8, 40), darkMat);
  ring.add(inner);
  const ringLampMat = new THREE.MeshBasicMaterial({ color: 0x7ae8ff });
  for (let i = 0; i < 8; i++) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.21, 8, 8), ringLampMat);
    const a = (i / 8) * Math.PI * 2;
    lamp.position.set(Math.cos(a) * 2.62, Math.sin(a) * 2.62, 0);
    ring.add(lamp);
  }
  ring.position.z = 0.3;
  ship.add(ring);
  // Four diagonal struts bolt the ring to the hull, so it reads as a
  // mounted instrument, not a hoop floating around the ship.
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.2, 0.24), darkMat);
    strut.position.set(sx * 1.82, sy * 1.82, 0.3);
    strut.rotation.z = sx * sy * Math.PI / 4;
    ship.add(strut);
  }
  // Scanner dish on the spine, tilted toward the nose.
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 8, 0, Math.PI * 2, 0, 0.85), goldMat);
  dish.position.set(0, 1.85, -0.7);
  dish.rotation.x = -1.1;
  ship.add(dish);
  // Comms mast and whip antenna at the tail.
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.6, 6), darkMat);
  mast.position.set(0.5, 1.9, 3.4);
  ship.add(mast);
  const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 4), darkMat);
  whip.position.set(-0.6, 2.2, 3.8);
  ship.add(whip);

  // Sail-wings: solar-cell membranes in gold frames, on booms from the
  // tail. They fold out when harvesting (main.js animates sailPivot).
  const sailPivot = new THREE.Group();
  const sailTex = paintSailSkin();
  const sailMat = new THREE.MeshStandardMaterial({ map: sailTex, metalness: 0.25, roughness: 0.5, emissive: 0x542600, emissiveIntensity: 0.9, side: THREE.DoubleSide });
  for (const side of [-1, 1]) {
    const sailGeo = new THREE.PlaneGeometry(7.2, 3.9, 6, 3);
    const sp = sailGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      sp.setZ(i, Math.sin((sp.getX(i) / 7.2 + 0.5) * Math.PI) * 0.35);
    }
    sailGeo.computeVertexNormals();
    const sail = new THREE.Mesh(sailGeo, sailMat);
    sail.position.set(side * 5.6, 0.8, 3.3);
    sail.rotation.y = side * 0.22;
    sail.rotation.x = -0.38;
    // Cross-spars laid over the membrane and lit tips, so the sail reads
    // as a built structure, not a card.
    for (const sy of [-0.98, 0.98]) {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(7.3, 0.1, 0.07), darkMat);
      cross.position.set(0, sy, 0.1);
      sail.add(cross);
    }
    for (const sx of [-3.55, 3.55]) {
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffd98a }));
      tip.position.set(sx, 1.95, 0);
      sail.add(tip);
    }
    sailPivot.add(sail);
    const spar = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 7.6, 6), darkMat);
    spar.rotation.z = Math.PI / 2;
    spar.position.set(side * 5.6, 0.8, 1.65);
    sailPivot.add(spar);
    const tipSpar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 7.6, 6), darkMat);
    tipSpar.rotation.z = Math.PI / 2;
    tipSpar.position.set(side * 5.6, 0.8, 4.95);
    sailPivot.add(tipSpar);
  }
  ship.add(sailPivot);

  ship.userData = { ring, sailPivot, engines, lantern };
  return ship;
}

// The rover: a six-wheel rocker-bogie machine whose body is an extruded,
// bevelled wedge — sloped nose, soft edges, nothing Lego about it — with
// spoked wheels, a camera bar on its mast, a dish and a sample arm.
export function buildRover() {
  const rover = new THREE.Group();
  const deckTex = paintHullSkin('#d9c08a', '#b3541e');
  const deckMat = new THREE.MeshStandardMaterial({ map: deckTex, metalness: 0.35, roughness: 0.55 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c222e, roughness: 0.85, metalness: 0.3 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.55, roughness: 0.35 });

  // The body: a side profile (sloped nose, flat deck, sloped stern)
  // extruded across the width with a bevel, so every edge catches light
  // softly instead of ending in a Lego corner.
  const profile = new THREE.Shape();
  profile.moveTo(-2.55, 0.55);
  profile.lineTo(-2.7, 1.2);
  profile.lineTo(-1.3, 1.78);
  profile.lineTo(1.7, 1.88);
  profile.lineTo(2.55, 1.45);
  profile.lineTo(2.55, 0.6);
  profile.closePath();
  const bodyGeo = new THREE.ExtrudeGeometry(profile, { depth: 2.7, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.16, bevelSegments: 2, steps: 1 });
  bodyGeo.rotateY(-Math.PI / 2);
  bodyGeo.translate(1.35, 0, 0);
  const body = new THREE.Mesh(bodyGeo, deckMat);
  rover.add(body);
  // A dark belly pan under the body.
  const belly = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.4, 4.2), darkMat);
  belly.position.y = 0.62;
  rover.add(belly);
  // Deck cargo: an instrument pack and a sample canister.
  const inst = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 1.9), darkMat);
  inst.position.set(-0.55, 2.15, 0.75);
  rover.add(inst);
  const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.6, 10), goldMat);
  canister.rotation.x = Math.PI / 2;
  canister.position.set(0.85, 2.1, 0.85);
  rover.add(canister);

  // Six spoked wheels on rocker arms. The spokes and cleats are what
  // make a wheel read as a wheel at screenshot distance.
  const wheelGeo = new THREE.CylinderGeometry(0.8, 0.8, 0.5, 18);
  const hubGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.56, 10);
  for (const side of [-1, 1]) {
    for (const z of [-1.8, 0, 1.8]) {
      const wheel = new THREE.Mesh(wheelGeo, darkMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * 2.0, 0.8, z);
      rover.add(wheel);
      const hub = new THREE.Mesh(hubGeo, goldMat);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(side * 2.0, 0.8, z);
      rover.add(hub);
      // Three spokes across the outer face.
      for (let s = 0; s < 3; s++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.35, 0.16), goldMat);
        spoke.position.set(side * 2.27, 0.8, z);
        spoke.rotation.x = (s / 3) * Math.PI;
        rover.add(spoke);
      }
      // Tread cleats around the rim.
      for (let c = 0; c < 9; c++) {
        const a = (c / 9) * Math.PI * 2;
        const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.15, 0.22), darkMat);
        cleat.position.set(side * 2.0, 0.8 + Math.sin(a) * 0.8, z + Math.cos(a) * 0.8);
        cleat.rotation.x = -a;
        rover.add(cleat);
      }
      // Rocker arm from the belly to the wheel.
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 1.6), darkMat);
      arm.position.set(side * 1.62, 1.05, z * 0.62);
      arm.rotation.x = z === 0 ? 0 : (z > 0 ? -0.62 : 0.62);
      rover.add(arm);
    }
  }

  // Camera mast: a bar head with two eyes and the headlight lamp above,
  // wrapped in a soft glow sprite so the rover carries its light visibly.
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 2.2, 8), darkMat);
  mast.position.set(0, 2.95, -1.8);
  rover.add(mast);
  const headBar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 1.5, 10), deckMat);
  headBar.rotation.z = Math.PI / 2;
  headBar.position.set(0, 4.1, -1.8);
  rover.add(headBar);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x9fe8ff });
  for (const ex of [-0.45, 0.45]) {
    const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 10), eyeMat);
    eye.rotation.x = Math.PI / 2;
    eye.position.set(ex, 4.1, -1.98);
    rover.add(eye);
  }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfff2b0 }));
  lamp.position.set(0, 4.55, -1.8);
  rover.add(lamp);
  const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(paintGlowSprite('rgba(255,240,180,1)')), transparent: true, opacity: 0.55, depthWrite: false }));
  lampGlow.scale.set(5.5, 5.5, 1);
  lampGlow.position.copy(lamp.position);
  rover.add(lampGlow);
  // Headlight discs on the nose, and a lit rear panel with tail lights.
  for (const hx of [-0.8, 0.8]) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.17, 10), new THREE.MeshBasicMaterial({ color: 0xfff6c8 }));
    disc.position.set(hx, 1.3, -2.78);
    disc.rotation.y = Math.PI;
    rover.add(disc);
  }
  const rearPanel = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.5, 0.08), new THREE.MeshStandardMaterial({ color: 0x2a1408, emissive: 0xff7a2a, emissiveIntensity: 0.55 }));
  rearPanel.position.set(0, 1.35, 2.62);
  rearPanel.rotation.x = -0.35;
  rover.add(rearPanel);
  for (const hx of [-1.25, 1.25]) {
    const tail = new THREE.Mesh(new THREE.CircleGeometry(0.15, 10), new THREE.MeshBasicMaterial({ color: 0xff4a3c }));
    tail.position.set(hx, 1.42, 2.6);
    tail.rotation.x = -0.35;
    rover.add(tail);
  }
  // Comms dish at the stern, tilted up.
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.9, 14, 7, 0, Math.PI * 2, 0, 0.8), goldMat);
  dish.position.set(0.95, 2.45, 2.0);
  dish.rotation.x = 2.2;
  rover.add(dish);
  // Sample arm, folded at the front-right quarter.
  const armBase = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, 0.3), darkMat);
  armBase.position.set(1.5, 1.15, -2.1);
  rover.add(armBase);
  const armReach = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 2.3), goldMat);
  armReach.position.set(1.5, 1.55, -3.1);
  armReach.rotation.x = 0.42;
  rover.add(armReach);

  rover.userData = { lamp };
  return rover;
}
