// Twelve anomalies scattered through the deep sectors. An anomaly is a
// place the chart draws honestly and the rules treat specially: a wormhole
// that moves the ship, a vault that only opens in the dark, a derelict that
// pays salvage and tells a story into the log. They are placed by the same
// seed as the sector, so they are findable, learnable and speedrunnable.

import { mulberry32, rngRange } from '../core/seededRandom.js';

export const ANOMALY_KINDS = [
  { id: 'wormhole', name: 'Wormhole', glyph: '◎', effect: 'One-way ride to a paired exit star. Free, instant, terrifying.' },
  { id: 'dark-vault', name: 'Dark Vault', glyph: '▣', effect: 'Opens only inside the umbra. Holds 20–40 data.' },
  { id: 'derelict', name: 'Derelict', glyph: '✚', effect: 'A dead ship. Salvage 6–14 and one log story.' },
  { id: 'fuel-star', name: 'Fuel Star', glyph: '☀', effect: 'A captive flare: harvest at triple rate within 200 units.' },
  { id: 'silent-zone', name: 'Silent Zone', glyph: '∅', effect: 'No signals in or out. What is found here is found alone.' },
  { id: 'choir-echo', name: 'Choir Echo', glyph: '♫', effect: 'The 41 Hz tone, loud. Follow it to the nearest relic world.' },
];

export function placeAnomalies(seed, stars) {
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const deepStars = stars.filter((s) => s.sector >= 3);
  const anomalies = [];
  for (let i = 0; i < 12; i++) {
    const star = deepStars[Math.floor(rng() * deepStars.length)] || stars[stars.length - 1];
    const kind = ANOMALY_KINDS[i % ANOMALY_KINDS.length];
    anomalies.push({
      id: `anomaly-${i}`,
      kindId: kind.id,
      name: `${kind.name} ${String.fromCharCode(65 + i)}`,
      starId: star.id,
      x: star.x + rngRange(rng, -320, 320),
      z: star.z + rngRange(rng, -320, 320),
      y: rngRange(rng, -120, 120),
      visited: false,
    });
  }
  // Pair the wormholes: each one's exit is the next wormhole's star.
  const holes = anomalies.filter((a) => a.kindId === 'wormhole');
  holes.forEach((h, i) => {
    h.exitStarId = holes[(i + 1) % holes.length].starId;
  });
  return anomalies;
}
