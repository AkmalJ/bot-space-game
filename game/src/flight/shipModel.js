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
import { paintGlowSprite } from '../surface/planetTextures.js';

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

export function buildRover() {
  const rover = new THREE.Group();
  const tan = new THREE.MeshStandardMaterial({ color: 0xb9c4ce, roughness: 0.5, metalness: 0.35 });
  const deckSkin = new THREE.CanvasTexture(paintHullSkin('#d8b25a', '#8a6a24', 'ROVER'));
  const deckMat = new THREE.MeshStandardMaterial({ map: deckSkin, roughness: 0.55, metalness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.8, metalness: 0.2 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.6, roughness: 0.35 });
  // Chassis and deck: a low dark belly, the panelled main deck above
  // it, and a sloped nose wedge — three stacked masses, not one box.
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 4.4), dark);
  chassis.position.y = 1.12;
  rover.add(chassis);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.7, 3.7), deckMat);
  deck.position.set(0, 1.78, 0.15);
  rover.add(deck);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.55, 1.3), tan);
  nose.position.set(0, 1.42, -2.35);
  nose.rotation.x = 0.42;
  rover.add(nose);
  // Headlight housings on the nose: two warm lamps in dark sockets.
  for (const sx of [-0.72, 0.72]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.3, 0.18), dark);
    housing.position.set(sx, 1.52, -2.92);
    housing.rotation.x = 0.42;
    rover.add(housing);
    const lampFace = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 10), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
    lampFace.rotation.x = Math.PI / 2 - 0.42;
    lampFace.position.set(sx, 1.55, -3.0);
    rover.add(lampFace);
  }
  // The rear equipment deck — the face the chase camera actually sees:
  // a raised pack, a light bar, sample canisters with coloured caps,
  // and a spare wheel on a gold hub.
  const rearPack = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.62, 1.5), deckMat);
  rearPack.position.set(0, 2.42, 1.15);
  rover.add(rearPack);
  const rearPanel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 0.22), dark);
  rearPanel.position.set(0, 1.95, 2.06);
  rover.add(rearPanel);
  const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.13, 0.08), new THREE.MeshBasicMaterial({ color: 0xff5a3c }));
  lightBar.position.set(0, 2.28, 2.19);
  rover.add(lightBar);
  for (const sx of [-0.95, 0.95]) {
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 10), new THREE.MeshBasicMaterial({ color: 0xff8a5a }));
    tail.rotation.x = Math.PI / 2;
    tail.position.set(sx, 1.78, 2.19);
    rover.add(tail);
  }
  const canCaps = [0x54e0ff, 0xf2c14e, 0xc792ff];
  for (let i = 0; i < 3; i++) {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.72, 12), tan);
    can.position.set(-0.62 + i * 0.62, 3.08, 1.15);
    rover.add(can);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.12, 12), new THREE.MeshStandardMaterial({ color: canCaps[i], emissive: canCaps[i], emissiveIntensity: 0.55, roughness: 0.4 }));
    capTop.position.set(-0.62 + i * 0.62, 3.48, 1.15);
    rover.add(capTop);
  }
  const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.26, 16), new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.95 }));
  spare.rotation.x = Math.PI / 2;
  spare.position.set(0, 1.28, 2.14);
  rover.add(spare);
  const spareHub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10), gold);
  spareHub.rotation.x = Math.PI / 2;
  spareHub.position.set(0, 1.28, 2.14);
  rover.add(spareHub);
  // The roll frame: four raked struts and two top rails over the deck —
  // the silhouette that makes it a machine at fifty paces.
  for (const sx of [-1.18, 1.18]) {
    for (const [sz, tilt] of [[-1.5, 0.3], [1.7, -0.3]]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.7, 6), tan);
      strut.position.set(sx, 2.85, sz);
      strut.rotation.x = tilt;
      rover.add(strut);
    }
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.5, 6), tan);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(sx, 3.62, 0.1);
    rover.add(rail);
  }
  // The mast: taller now, with a wider sensor head — two glowing eyes,
  // a centre dome, a radar bar on top and an amber strobe.
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 2.6, 8), tan);
  mast.position.set(0, 3.3, -1.15);
  rover.add(mast);
  const headBar = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.36, 0.36), deckMat);
  headBar.position.set(0, 4.68, -1.15);
  rover.add(headBar);
  for (const sx of [-0.44, 0.44]) {
    const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.16, 10), new THREE.MeshStandardMaterial({ color: 0x0d1420, roughness: 0.2, metalness: 0.4, emissive: 0x2a6cff, emissiveIntensity: 0.9 }));
    eye.rotation.x = Math.PI / 2;
    eye.position.set(sx, 4.68, -1.38);
    rover.add(eye);
  }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshStandardMaterial({ color: 0x101820, roughness: 0.15, metalness: 0.5, emissive: 0x36e0ff, emissiveIntensity: 0.35 }));
  dome.position.set(0, 4.7, -1.36);
  rover.add(dome);
  const radar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.07, 0.22), dark);
  radar.position.set(0, 4.98, -1.15);
  radar.rotation.y = 0.5;
  rover.add(radar);
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffb347 }));
  strobe.position.set(0, 5.14, -1.15);
  rover.add(strobe);
  // The whip antenna at the rear corner, tipped with a white light.
  const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 2.3, 5), dark);
  whip.position.set(1.15, 3.6, 1.9);
  whip.rotation.z = -0.1;
  rover.add(whip);
  const whipTip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  whipTip.position.set(1.27, 4.76, 1.9);
  rover.add(whipTip);
  const dishPivot = new THREE.Group();
  dishPivot.position.set(1.0, 2.6, 0.35);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.9, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.6), new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.35, metalness: 0.3, side: THREE.DoubleSide }));
  dish.rotation.x = -Math.PI / 2.6;
  dishPivot.add(dish);
  const feedArm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 6), dark);
  feedArm.rotation.x = Math.PI / 3;
  feedArm.position.set(0, 0.32, -0.32);
  dishPivot.add(feedArm);
  rover.add(dishPivot);
  // The sample arm, folded at the front-left shoulder.
  const armBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.5, 8), tan);
  armBase.position.set(-1.15, 2.0, -1.85);
  rover.add(armBase);
  const armSeg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 0.16), tan);
  armSeg.position.set(-1.42, 1.6, -2.45);
  armSeg.rotation.z = 0.5;
  armSeg.rotation.x = -0.5;
  rover.add(armSeg);
  const claw = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 6), dark);
  claw.position.set(-1.62, 0.95, -2.85);
  claw.rotation.x = Math.PI;
  rover.add(claw);
  // Rocker-bogie running gear: angled links from the chassis to each
  // hub, gold pivot discs, and side pods with marker lights between
  // the wheels — the gear reads as engineering, not stilts.
  for (const sz of [-1.35, 0, 1.35]) {
    for (const sx of [-1.45, 1.45]) {
      const link = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.25, 0.13), tan);
      link.position.set(sx * 0.8, 1.28, sz + (sz === 0 ? 0 : sz * 0.08));
      link.rotation.z = sx > 0 ? -0.62 : 0.62;
      link.rotation.x = sz > 0 ? -0.18 : sz < 0 ? 0.18 : 0;
      rover.add(link);
      const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 10), gold);
      pivot.rotation.z = Math.PI / 2;
      pivot.position.set(sx * 0.99, 1.62, sz);
      rover.add(pivot);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 10), gold);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(sx, 0.78, sz);
      rover.add(hub);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.34, 14), new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.95 }));
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx, 0.78, sz);
      rover.add(wheel);
      for (let s = 0; s < 6; s++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.12), tan);
        const a = (s / 6) * Math.PI;
        spoke.position.set(sx + (sx > 0 ? 0.2 : -0.2), 0.78 + Math.sin(a) * 0.42, sz + Math.cos(a) * 0.42);
        spoke.rotation.x = -a;
        rover.add(spoke);
      }
      for (let t = 0; t < 7; t++) {
        const tread = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.2), dark);
        const a = (t / 7) * Math.PI * 2;
        tread.position.set(sx, 0.78 + Math.sin(a) * 0.78, sz + Math.cos(a) * 0.78);
        tread.rotation.x = -a;
        rover.add(tread);
      }
    }
  }
  for (const sx of [-1.32, 1.32]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.5, 1.1), deckMat);
    pod.position.set(sx, 1.3, 0);
    rover.add(pod);
    const marker = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), new THREE.MeshBasicMaterial({ color: 0x54e0ff }));
    marker.position.set(sx * 1.05, 1.52, -0.45);
    rover.add(marker);
  }
  const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(paintGlowSprite('rgba(255,242,176,1)')), transparent: true, opacity: 0.55, depthWrite: false }));
  lampGlow.position.set(0, 1.55, -3.15);
  lampGlow.scale.set(3.4, 3.4, 1);
  rover.add(lampGlow);
  rover.scale.setScalar(1.12);
  return rover;
}
