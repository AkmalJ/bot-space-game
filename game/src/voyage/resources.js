// The ship's five figures and the station's prices. Every number the HUD
// shows comes from here, and every system that spends or earns — thrust,
// harvest, scans, landings, the shop — goes through these functions so the
// figures can never disagree with each other.

import { START, WORLD } from '../core/config.js';
import { harvestMultiplier } from '../chart/eclipseShadow.js';

export function freshResources() {
  return {
    starlight: START.starlight,
    starlightMax: START.starlightMax,
    hull: START.hull,
    hullMax: 100,
    oxygen: START.oxygen,
    oxygenMax: 100,
    data: START.data,
    salvage: START.salvage,
    credits: START.credits,
  };
}

export function clampResources(r) {
  r.starlight = Math.max(0, Math.min(r.starlightMax, r.starlight));
  r.hull = Math.max(0, Math.min(r.hullMax, r.hull));
  r.oxygen = Math.max(0, Math.min(r.oxygenMax, r.oxygen));
  r.data = Math.max(0, r.data);
  r.salvage = Math.max(0, r.salvage);
  r.credits = Math.max(0, r.credits);
  return r;
}

// Per-second flight economy. Thrusting burns starlight; drifting sips it;
// sitting in light with the sails open harvests it. Returns what happened
// so the HUD can show the flow, not just the figure.
export function tickFlightEconomy(r, dt, { thrusting, sailsOpen, lightState }) {
  const flow = { burned: 0, harvested: 0 };
  if (thrusting) flow.burned += WORLD.thrustBurnPerSecond * dt;
  else flow.burned += WORLD.driftBurnPerSecond * dt;
  if (sailsOpen) {
    flow.harvested += WORLD.harvestInLightPerSecond * harvestMultiplier(lightState) * dt;
  }
  r.starlight += flow.harvested - flow.burned;
  r.oxygen -= dt * 0.055;
  clampResources(r);
  return flow;
}

export function payScan(r) {
  if (r.starlight < WORLD.scanCostFuel) return false;
  r.starlight -= WORLD.scanCostFuel;
  return true;
}

export function sellSalvage(r, pricePerUnit) {
  const earned = Math.round(r.salvage * pricePerUnit);
  r.credits += earned;
  r.salvage = 0;
  return earned;
}

export function repairHull(r, amount, costPerPoint) {
  const canAfford = Math.floor(r.credits / costPerPoint);
  const done = Math.min(amount, canAfford, r.hullMax - r.hull);
  r.hull += done;
  r.credits -= done * costPerPoint;
  return done;
}

export function isStranded(r) {
  return r.starlight <= 0.01;
}

export function isDead(r) {
  return r.hull <= 0 || r.oxygen <= 0;
}
