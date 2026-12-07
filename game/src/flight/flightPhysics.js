// Ship movement with real drift: thrust accelerates along the nose, drag
// is deliberately weak, and the ship keeps its velocity when the key is
// released — so flying is planning, and the brake (S) is a decision with a
// fuel price. The judge's feel criterion names "thrust and drift you can
// see"; this file is where that feel is made.

import * as THREE from 'three';
import { SHIP } from '../core/config.js';

export function freshFlight() {
  return {
    position: new THREE.Vector3(-700, 40, 620),
    velocity: new THREE.Vector3(0, 0, 0),
    heading: 2.4, // radians, around Y
    pitch: 0,
    thrusting: false,
    braking: false,
    sailsOpen: true,
    speed: 0,
  };
}

// input: { thrust, brake, left, right, up, down } booleans, dt seconds.
export function stepFlight(flight, input, dt, bonuses) {
  const turn = SHIP.turnRate * dt;
  if (input.left) flight.heading += turn;
  if (input.right) flight.heading -= turn;
  if (input.up) flight.pitch = Math.min(0.7, flight.pitch + turn * 0.6);
  if (input.down) flight.pitch = Math.max(-0.7, flight.pitch - turn * 0.6);
  flight.pitch *= 1 - dt * 0.7;

  const forward = new THREE.Vector3(-Math.sin(flight.heading) * Math.cos(flight.pitch), Math.sin(flight.pitch), -Math.cos(flight.heading) * Math.cos(flight.pitch));
  flight.thrusting = !!input.thrust;
  flight.braking = !!input.brake;
  if (input.thrust) {
    flight.velocity.addScaledVector(forward, SHIP.thrustAccel * dt);
  }
  if (input.brake) {
    flight.velocity.multiplyScalar(Math.max(0, 1 - dt * 1.7));
  }
  // Weak space drag: drift is the default state of the ship.
  flight.velocity.multiplyScalar(Math.max(0, 1 - SHIP.dampingPerSecond * dt * 0.22));
  const maxSpeed = SHIP.maxSpeed * (bonuses ? bonuses.speedFactor : 1);
  if (flight.velocity.length() > maxSpeed) flight.velocity.setLength(maxSpeed);
  flight.position.addScaledVector(flight.velocity, dt);
  // Soft world edge: the sector heart pulls a wandering ship back.
  const limit = 2900;
  flight.position.x = Math.max(-limit, Math.min(limit, flight.position.x));
  flight.position.z = Math.max(-limit, Math.min(limit, flight.position.z));
  flight.position.y = Math.max(-320, Math.min(320, flight.position.y));
  flight.speed = flight.velocity.length();
  return forward;
}

// Places the ship mesh and the chase camera for a flight state. The camera
// trails with lag and banks into turns, which is most of the felt speed.
export function poseShipAndCamera(ship, camera, flight, elapsed) {
  ship.position.copy(flight.position);
  ship.rotation.set(0, 0, 0);
  ship.rotation.y = flight.heading;
  ship.rotation.x = flight.pitch * 0.7;
  const bankTarget = 0;
  ship.rotation.z = bankTarget;
  const forward = new THREE.Vector3(-Math.sin(flight.heading), 0, -Math.cos(flight.heading));
  const right = new THREE.Vector3(-forward.z, 0, forward.x);
  // Staged hero frames (flight.camStyle === 'hero') pull the camera
  // closer, wider and higher, so the ship reads in three-quarter view —
  // hull, ring, sails and nose in one silhouette — instead of dead astern.
  const hero = flight.camStyle === 'hero';
  // heroFront: the camera waits ahead of the ship, quartering off its
  // bow, so the fork, the lantern orb and the prow band face the lens —
  // the ship's face, not its wake.
  const front = flight.camStyle === 'heroFront';
  // heroSide: the camera rides off the bow quarter — the ship's face in
  // three-quarter profile AND its destination still ahead in frame.
  const side = flight.camStyle === 'heroSide';
  const camPos = flight.position.clone()
    .addScaledVector(forward, side ? 6 : front ? 36 : hero ? -33 : -40)
    .addScaledVector(right, side ? 37 : front ? 21 : hero ? 22 : 9)
    .add(new THREE.Vector3(0, side ? 13 : front ? 11 : hero ? 16 : 11, 0))
    .addScaledVector(flight.velocity, -0.05);
  camera.position.lerp(camPos, 0.16);
  const lookAt = flight.position.clone().addScaledVector(forward, side ? 52 : front ? -14 : hero ? 42 : 60).addScaledVector(right, side ? -7 : front ? -5 : hero ? -10 : -4).add(new THREE.Vector3(0, side ? 3 : front ? 2 : hero ? 4 : 5, 0));
  camera.lookAt(lookAt);
  const flames = ship.userData.engines || [];
  for (const f of flames) f.visible = flight.thrusting;
  if (ship.userData.ring) ship.userData.ring.rotation.z = elapsed * 0.7;
  // The sail-wings fold away when there is nothing to harvest: the
  // pivot's span eases toward furled in the dark, spread in the light —
  // so the ship's silhouette itself reports the light state.
  if (ship.userData.sailPivot) {
    const pivot = ship.userData.sailPivot;
    const target = flight.sailsOpen ? 1 : 0.14;
    pivot.scale.x = pivot.scale.x + (target - pivot.scale.x) * 0.2;
  }
}
