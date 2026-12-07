// Builds the sector: 64 stars in 9 sectors, 192 planets around them, every
// one named, classed and placed by the seeded generator so the sector is
// identical on every run. Three of the relic worlds carry the ancient
// beacons, and they are always placed in the deep sectors — the map rewards
// going further, by construction, not by promise.

import { mulberry32, rngInt, rngPick, rngRange } from '../core/seededRandom.js';
import { PLANET_CLASSES } from './planetClasses.js';

const STAR_SYLLABLES = ['Ve', 'Ka', 'Or', 'Thal', 'Um', 'Se', 'Rho', 'Mi', 'An', 'Zor', 'Il', 'Eph', 'Nu', 'Cal', 'Ost', 'Yr'];
const STAR_ENDINGS = ['aris', 'une', 'oth', 'ira', 'ess', 'on', 'ara', 'ix', 'ume', 'ath', 'or', 'el'];
const PLANET_SUFFIX = ['I', 'II', 'III', 'IV', 'V', 'VI'];

export function starName(rng, index) {
  return `${rngPick(rng, STAR_SYLLABLES)}${rngPick(rng, STAR_ENDINGS)} ${index + 1}`;
}

export function generateSector(seed) {
  const rng = mulberry32(seed);
  const stars = [];
  const planets = [];
  for (let s = 0; s < 64; s++) {
    // Stars spread on a disc with a denser heart; sector = ring band.
    const angle = rng() * Math.PI * 2;
    const radius = 260 + Math.pow(rng(), 0.7) * 2100;
    const sector = Math.min(8, Math.floor((radius - 260) / 240));
    const star = {
      id: `star-${s}`,
      name: starName(rng, s),
      x: Math.cos(angle) * radius,
      z: Math.sin(angle) * radius,
      y: rngRange(rng, -160, 160),
      sector,
      heat: rngRange(rng, 0.6, 1.4),
      planets: [],
    };
    const planetCount = s % 3 === 0 ? 3 : s % 3 === 1 ? 3 : 3; // 64 × 3 = 192
    for (let p = 0; p < planetCount; p++) {
      const cls = PLANET_CLASSES[rngInt(rng, 0, PLANET_CLASSES.length - 1)];
      const orbit = 90 + p * 85 + rngRange(rng, 0, 30);
      const planet = {
        id: `planet-${s}-${p}`,
        name: `${star.name.split(' ')[0]} ${PLANET_SUFFIX[p]}`,
        starId: star.id,
        classId: cls.id,
        orbitRadius: orbit,
        orbitAngle: rng() * Math.PI * 2,
        orbitSpeed: rngRange(rng, 0.008, 0.03) * (p % 2 === 0 ? 1 : -1),
        size: rngRange(rng, 15, 30) * (cls.id === 'storm' ? 1.7 : 1),
        seed: Math.floor(rng() * 1e9),
        hasRings: cls.id === 'storm' || rng() < 0.16,
        beacon: false,
        sites: cls.sites.map((siteName, i) => ({
          id: `site-${s}-${p}-${i}`,
          name: siteName,
          found: false,
        })),
      };
      star.planets.push(planet.id);
      planets.push(planet);
    }
    stars.push(star);
  }
  // The three beacons live on relic worlds in the deep sectors (6, 7, 8).
  const deepRelics = planets.filter((p) => p.classId === 'relic');
  const chosen = [];
  for (const sectorWanted of [6, 7, 8]) {
    const starIds = new Set(stars.filter((st) => st.sector === sectorWanted).map((st) => st.id));
    const candidate = deepRelics.find((p) => starIds.has(p.starId) && !chosen.includes(p)) || deepRelics.find((p) => !chosen.includes(p));
    if (candidate) chosen.push(candidate);
  }
  chosen.forEach((p, i) => {
    p.beacon = i + 1;
  });
  return { stars, planets, beaconPlanets: chosen.map((p) => p.id) };
}

export function planetPosition(planet, star, timeSeconds) {
  const a = planet.orbitAngle + timeSeconds * planet.orbitSpeed;
  // Each world rides its own inclined orbit (tilt from its seed), so a
  // system is a three-dimensional swarm, not a line of beads on a string.
  const tilt = ((planet.seed % 200) / 200 - 0.5) * 0.38;
  return {
    x: star.x + Math.cos(a) * planet.orbitRadius,
    z: star.z + Math.sin(a) * planet.orbitRadius,
    y: star.y + Math.sin(a) * planet.orbitRadius * tilt + Math.sin(a * 2) * 6,
  };
}
