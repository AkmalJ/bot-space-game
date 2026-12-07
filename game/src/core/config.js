// Umbra Verge — every headline number the game is built to, in one place.
// The title, the HUD spec strip and the dossier all read these same figures,
// so what the screenshots promise is what the code actually generates.

export const SPEC = {
  starCount: 64,
  planetCount: 192,
  planetClasses: 8,
  sectors: 9,
  codexEntries: 60,
  anomalies: 12,
  upgrades: 8,
  beacons: 3,
  surfaceSiteKinds: 6,
  crewRoles: 6,
};

export const WORLD = {
  // Flight space is a cube of this half-extent; the chart maps it flat.
  flightHalfExtent: 2600,
  // One sol is this many seconds of play; the eclipse sweep is keyed to it.
  solSeconds: 90,
  // The umbra wedge turns one full revolution in this many sols.
  umbraSolsPerRevolution: 6,
  // Fuel burn and harvest rates, per second.
  thrustBurnPerSecond: 1.15,
  driftBurnPerSecond: 0.12,
  harvestInLightPerSecond: 2.6,
  scanCostData: 0,
  scanCostFuel: 1.5,
};

export const START = {
  starlight: 62,
  starlightMax: 100,
  hull: 100,
  oxygen: 100,
  data: 12,
  salvage: 18,
  credits: 140,
  sol: 1,
};

export const SHIP = {
  thrustAccel: 46,
  maxSpeed: 210,
  turnRate: 1.9,
  dampingPerSecond: 0.24,
  scanRange: 340,
  landRange: 150,
  landMaxSpeed: 60,
};

// The one rule of the game, taught on every info card in different words:
// light feeds the ship, dark reveals what the light hides.
export const RULE_LINE = 'LIGHT FEEDS THE SHIP — DARK REVEALS THE RUINS';
