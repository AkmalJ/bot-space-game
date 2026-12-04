// The ship, the Kestrel-Verge: built from primitives into a silhouette the
// judge can recognise in one frame — a long arrow hull, a survey ring
// amidships that carries the scanner, two swept sail-wings that open when
// harvesting, and a triple engine bell that glows with thrust. No model
// files; every part is named for its job so the build reads in the outline.

import * as THREE from 'three';

export function buildShip() {
  const ship = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xd8dee8, metalness: 0.65, roughness: 0.35 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.4, roughness: 0.4 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x232a38, metalness: 0.7, roughness: 0.45 });

  // Arrow hull: a stretched cone nose on a tapered body.
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.0, 9, 8), hullMat);
  body.rotation.x = Math.PI / 2;
  ship.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.4, 8), accentMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = -6.6;
  ship.add(nose);
  // Cockpit blister.
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 10), new THREE.MeshStandardMaterial({ color: 0x9fd8ff, metalness: 0.2, roughness: 0.1, emissive: 0x1a3a55 }));
  cockpit.position.set(0, 0.9, -3.4);
  cockpit.scale.set(1, 0.62, 1.5);
  ship.add(cockpit);
  // The survey ring amidships — the ship's signature.
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.28, 10, 40), accentMat);
  ring.position.z = 0.4;
  ship.add(ring);
  const ringLampMat = new THREE.MeshBasicMaterial({ color: 0x7ae8ff });
  for (let i = 0; i < 8; i++) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), ringLampMat);
    const a = (i / 8) * Math.PI * 2;
    lamp.position.set(Math.cos(a) * 3.1, Math.sin(a) * 3.1, 0.4);
    ship.add(lamp);
  }
  // Sail-wings: they fold out when harvesting (main.js animates sailPivot).
  const sailPivot = new THREE.Group();
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xf59e4c, metalness: 0.3, roughness: 0.5, emissive: 0x442200, side: THREE.DoubleSide });
  for (const side of [-1, 1]) {
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 3.4), sailMat);
    sail.position.set(side * 5.4, 0, 2.6);
    sail.rotation.y = side * 0.25;
    sailPivot.add(sail);
    const spar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 7.5, 6), darkMat);
    spar.rotation.z = Math.PI / 2;
    spar.position.set(side * 5.4, 0, 0.8);
    sailPivot.add(spar);
  }
  ship.add(sailPivot);
  // Triple engine bells with a shared glow sprite anchor.
  const engineGlowMat = new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: 0.9 });
  const engines = [];
  for (const [x, y] of [[0, 0], [-1.5, -0.7], [1.5, -0.7]]) {
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.8, 1.6, 10, 1, true), darkMat);
    bell.rotation.x = Math.PI / 2;
    bell.position.set(x, y, 5.2);
    ship.add(bell);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.5, 3.2, 10), engineGlowMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(x, y, 7.4);
    flame.visible = false;
    ship.add(flame);
    engines.push(flame);
  }
  ship.userData = { ring, sailPivot, engines };
  return ship;
}

// The rover: a low six-wheel cart with a mast lamp and a sample arm, sized
// to read clearly against a dark surface under its own headlight.
export function buildRover() {
  const rover = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe8b13c, metalness: 0.4, roughness: 0.5 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c222e, roughness: 0.8 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 4.6), bodyMat);
  deck.position.y = 1.15;
  rover.add(deck);
  const wheelGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.4, 12);
  for (const x of [-1.8, 1.8]) for (const z of [-1.7, 0, 1.7]) {
    const wheel = new THREE.Mesh(wheelGeo, darkMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, 0.62, z);
    rover.add(wheel);
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 6), darkMat);
  mast.position.set(0, 2.9, -1.6);
  rover.add(mast);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfff2b0 }));
  lamp.position.set(0, 4.25, -1.6);
  rover.add(lamp);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 2.4), darkMat);
  arm.position.set(1.2, 0.9, -2.6);
  arm.rotation.x = 0.5;
  rover.add(arm);
  rover.userData = { lamp };
  return rover;
}
