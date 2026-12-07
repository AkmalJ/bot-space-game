// The eclipse: a dead, folded star — the Eclipser — hangs between the
// sector's heart-star and the worlds, and its shadow is a slow wedge that
// sweeps the whole chart once every six sols. Inside the wedge (the umbra)
// starlight cannot be harvested, but relic sites glow and can be found.
// This file owns the geometry only: where the wedge points, and whether a
// position is lit, in penumbra, or in true dark.

import { WORLD } from '../core/config.js';

// The wedge's centre angle at a given elapsed time, in radians.
export function umbraAngleAt(elapsedSeconds) {
  const sols = elapsedSeconds / WORLD.solSeconds;
  return (sols / WORLD.umbraSolsPerRevolution) * Math.PI * 2 - Math.PI / 2;
}

// Half-width of the true umbra and of the penumbra fringe around it.
export const UMBRA_HALF_WIDTH = 0.42;
export const PENUMBRA_HALF_WIDTH = 0.78;

function angleDistance(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

// 'umbra' | 'penumbra' | 'lit' for a chart position (x, z) at a time.
export function lightStateAt(x, z, elapsedSeconds) {
  const bearing = Math.atan2(z, x);
  const d = angleDistance(bearing, umbraAngleAt(elapsedSeconds));
  if (d <= UMBRA_HALF_WIDTH) return 'umbra';
  if (d <= PENUMBRA_HALF_WIDTH) return 'penumbra';
  return 'lit';
}

export function isInUmbra(x, z, elapsedSeconds) {
  return lightStateAt(x, z, elapsedSeconds) === 'umbra';
}

// Harvest multiplier by light state: full in light, a trickle in penumbra,
// nothing at all in the true dark — the rule that makes routing a decision.
export function harvestMultiplier(state) {
  if (state === 'lit') return 1;
  if (state === 'penumbra') return 0.35;
  return 0;
}

// How long, in seconds, until the wedge's centre reaches a bearing.
export function secondsUntilUmbra(bearing, elapsedSeconds) {
  const sols = elapsedSeconds / WORLD.solSeconds;
  const current = (sols / WORLD.umbraSolsPerRevolution) * Math.PI * 2;
  let delta = bearing + Math.PI / 2 - current;
  while (delta < 0) delta += Math.PI * 2;
  return (delta / (Math.PI * 2)) * WORLD.umbraSolsPerRevolution * WORLD.solSeconds;
}
