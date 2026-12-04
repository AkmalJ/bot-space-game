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

// The hull skin: pale plating cut into panels, a gold cheatline, dark
// vents and hazard stripes. Painted once, shared by hull and deck.
function paintHullSkin(base = '#ccd4e0', stripe = '#f2c14e') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 256);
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
  const noseCap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 10), goldMat);
  noseCap.rotation.x = -Math.PI / 2;
  noseCap.position.z = -5.25;
  ship.add(noseCap);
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
  const engineGlowMat = new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: 0.9 });
  const engines = [];
  for (const [x, y, z] of [[0, 0, 5.8], [-2.18, -0.5, 4.6], [2.18, -0.5, 4.6]]) {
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

  ship.userData = { ring, sailPivot, engines };
  return ship;
}

// The rover: a six-wheel rocker-bogie machine with a panelled deck, a
// camera mast, a dish and a sample arm — a vehicle, not a box on discs.
export function buildRover() {
  const rover = new THREE.Group();
  const deckTex = paintHullSkin('#d9c08a', '#b3541e');
  const deckMat = new THREE.MeshStandardMaterial({ map: deckTex, metalness: 0.35, roughness: 0.55 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c222e, roughness: 0.85, metalness: 0.3 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.55, roughness: 0.35 });

  // Chassis: a panelled deck on a dark skirt.
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.85, 4.7), deckMat);
  deck.position.y = 1.32;
  rover.add(deck);
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.55, 3.9), darkMat);
  skirt.position.y = 0.82;
  rover.add(skirt);
  // Deck cargo: an instrument box and a sample canister.
  const inst = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 1.9), darkMat);
  inst.position.set(-0.6, 2.0, 0.7);
  rover.add(inst);
  const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.6, 10), goldMat);
  canister.rotation.x = Math.PI / 2;
  canister.position.set(0.85, 1.95, 0.8);
  rover.add(canister);

  // Six treaded wheels on rocker arms, gold hubs out.
  const wheelGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.44, 16);
  const hubGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.5, 10);
  const armMat = darkMat;
  for (const side of [-1, 1]) {
    for (const z of [-1.75, 0, 1.75]) {
      const wheel = new THREE.Mesh(wheelGeo, darkMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * 1.95, 0.68, z);
      rover.add(wheel);
      const hub = new THREE.Mesh(hubGeo, goldMat);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(side * 1.95, 0.68, z);
      rover.add(hub);
      // Tread cleats around the rim.
      for (let c = 0; c < 8; c++) {
        const a = (c / 8) * Math.PI * 2;
        const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.2), darkMat);
        cleat.position.set(side * 1.95, 0.68 + Math.sin(a) * 0.68, z + Math.cos(a) * 0.68);
        cleat.rotation.x = -a;
        rover.add(cleat);
      }
      // Rocker arm from the skirt to the wheel.
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 1.5), armMat);
      arm.position.set(side * 1.6, 1.0, z * 0.62);
      arm.rotation.x = z === 0 ? 0 : (z > 0 ? -0.62 : 0.62);
      rover.add(arm);
    }
  }

  // Camera mast: a two-eyed head that carries the headlight lamp.
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 2.3, 8), darkMat);
  mast.position.set(0, 2.9, -1.75);
  rover.add(mast);
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.48, 0.5), deckMat);
  head.position.set(0, 4.15, -1.75);
  rover.add(head);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x9fe8ff });
  for (const ex of [-0.28, 0.28]) {
    const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 10), eyeMat);
    eye.rotation.x = Math.PI / 2;
    eye.position.set(ex, 4.15, -2.03);
    rover.add(eye);
  }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfff2b0 }));
  lamp.position.set(0, 4.62, -1.75);
  rover.add(lamp);
  // Headlight discs on the nose.
  for (const hx of [-0.8, 0.8]) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.17, 10), new THREE.MeshBasicMaterial({ color: 0xfff6c8 }));
    disc.position.set(hx, 1.45, -2.36);
    disc.rotation.y = Math.PI;
    rover.add(disc);
  }
  // Red tail lights, so the rover reads from astern at night.
  for (const hx of [-1.1, 1.1]) {
    const tail = new THREE.Mesh(new THREE.CircleGeometry(0.13, 10), new THREE.MeshBasicMaterial({ color: 0xff4a3c }));
    tail.position.set(hx, 1.5, 2.36);
    rover.add(tail);
  }
  // Comms dish at the stern, tilted up.
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.9, 14, 7, 0, Math.PI * 2, 0, 0.8), goldMat);
  dish.position.set(0.95, 2.3, 1.95);
  dish.rotation.x = 2.2;
  rover.add(dish);
  // Sample arm, folded at the front-right quarter.
  const armBase = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, 0.3), darkMat);
  armBase.position.set(1.45, 1.1, -2.0);
  rover.add(armBase);
  const armReach = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 2.3), goldMat);
  armReach.position.set(1.45, 1.5, -3.0);
  armReach.rotation.x = 0.42;
  rover.add(armReach);

  rover.userData = { lamp };
  return rover;
}
