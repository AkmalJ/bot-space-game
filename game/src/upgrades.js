// Eight ship upgrades, bought at the station with credits earned from
// salvage. Each one bends a named rule of the voyage — tank size, burn,
// scan reach, rover light — so the shop is a route decision (what will the
// next sector demand?) and not a decoration.

export const UPGRADES = [
  { id: 'tank', name: 'Deep Tanks', cost: 120, blurb: 'Starlight capacity 100 → 150.', apply: (s) => { s.resources.starlightMax = 150; } },
  { id: 'sails', name: 'Wide Sails', cost: 90, blurb: 'Harvest rate +50% in light.', apply: (s) => { s.bonuses.harvest *= 1.5; } },
  { id: 'lens', name: 'Long Lens', cost: 80, blurb: 'Scan range 340 → 520.', apply: (s) => { s.bonuses.scanRange = 520; } },
  { id: 'plating', name: 'Relic Plating', cost: 110, blurb: 'Hull 100 → 140, hazards halved.', apply: (s) => { s.resources.hullMax = 140; s.bonuses.hazardFactor = 0.5; } },
  { id: 'lamp', name: 'Umbra Lamp', cost: 70, blurb: 'Rover light full range, even in whiteout.', apply: (s) => { s.bonuses.roverLight = 2; } },
  { id: 'drive', name: 'Verdant Drive', cost: 130, blurb: 'Thrust burn -25%, top speed +20%.', apply: (s) => { s.bonuses.burnFactor = 0.75; s.bonuses.speedFactor = 1.2; } },
  { id: 'archive', name: 'Archive Mind', cost: 60, blurb: 'Every scan also banks +1 data.', apply: (s) => { s.bonuses.scanDataBonus = 1; } },
  { id: 'anchor', name: 'Beacon Anchor', cost: 100, blurb: 'Beacon bearings always on the compass.', apply: (s) => { s.bonuses.beaconCompass = true; } },
];

export function freshBonuses() {
  return {
    harvest: 1,
    scanRange: 340,
    hazardFactor: 1,
    roverLight: 1,
    burnFactor: 1,
    speedFactor: 1,
    scanDataBonus: 0,
    beaconCompass: false,
  };
}

export function buyUpgrade(state, upgradeId) {
  const up = UPGRADES.find((u) => u.id === upgradeId);
  if (!up || state.ownedUpgrades.includes(upgradeId)) return false;
  if (state.resources.credits < up.cost) return false;
  state.resources.credits -= up.cost;
  state.ownedUpgrades.push(upgradeId);
  up.apply(state);
  return true;
}
