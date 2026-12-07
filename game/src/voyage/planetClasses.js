// The eight planet classes. Each one is a place, not a colour swap: it has
// its own surface palette for the procedural texture painter, its own yields
// for the scanner, its own surface sites, and its own danger on landing.
// The scanner and the surface generator both read only this table.

export const PLANET_CLASSES = [
  {
    id: 'ember',
    name: 'Ember World',
    palette: ['#1f0d06', '#5f2110', '#a03c17', '#e06a24', '#ffc98a'],
    atmosphere: '#ff9a3c',
    yield: { starlight: 0, data: 2, salvage: 3 },
    hazard: 'Lava vents — hull ticks down on the surface',
    sites: ['obsidian ruin', 'slag crystal field', 'buried furnace'],
    blurb: 'Still cooling. The ruins here are made of glass the lava poured.',
  },
  {
    id: 'ocean',
    name: 'Ocean World',
    palette: ['#03182b', '#073d5e', '#0d6e8f', '#2fa8bf', '#bfeef2'],
    atmosphere: '#5ad2e8',
    yield: { starlight: 1, data: 3, salvage: 1 },
    hazard: 'Pressure storms — oxygen drains fast outside',
    sites: ['drowned tower', 'reef beacon', 'tide vault'],
    blurb: 'One sea, no shore. Things were built here to be flooded.',
  },
  {
    id: 'frozen',
    name: 'Frozen World',
    palette: ['#0a1626', '#1f3d5c', '#4d7396', '#9dbfdd', '#f4faff'],
    atmosphere: '#a8cdea',
    yield: { starlight: 0, data: 4, salvage: 2 },
    hazard: 'Whiteout — the rover light reaches half as far',
    sites: ['ice-locked vault', 'frozen crew pod', 'glacier signal mast'],
    blurb: 'The dark keeps everything here exactly as it was left.',
  },
  {
    id: 'verdant',
    name: 'Verdant World',
    palette: ['#081a0e', '#17401f', '#2c7038', '#6fae4e', '#dcefae'],
    atmosphere: '#8fd45a',
    yield: { starlight: 2, data: 3, salvage: 0 },
    hazard: 'Spore air — filters clog, oxygen costs double',
    sites: ['root temple', 'canopy derelict', 'seed archive'],
    blurb: 'The forest grew through the cities, then over them.',
  },
  {
    id: 'desert',
    name: 'Desert World',
    palette: ['#241304', '#6e4212', '#b57f31', '#e0aa54', '#f7e3b0'],
    atmosphere: '#eebd78',
    yield: { starlight: 3, data: 1, salvage: 2 },
    hazard: 'Glass storms — hull scratches on every drive',
    sites: ['sand-buried gate', 'dune observatory', 'salt caravan wreck'],
    blurb: 'Best starlight harvest in the sector, and the worst landings.',
  },
  {
    id: 'storm',
    name: 'Storm Giant',
    palette: ['#120826', '#2c1854', '#54308f', '#8a63c9', '#e6d9ff'],
    atmosphere: '#a678e8',
    yield: { starlight: 2, data: 5, salvage: 0 },
    hazard: 'No landing — scan from orbit only',
    sites: [],
    blurb: 'No surface to stand on. Its bands hide wrecks in orbit.',
  },
  {
    id: 'relic',
    name: 'Relic World',
    palette: ['#100d14', '#2b2129', '#5c4152', '#a3747f', '#ecd9dc'],
    atmosphere: '#e8a8b8',
    yield: { starlight: 0, data: 6, salvage: 4 },
    hazard: 'Dead ground — nothing harvests here, everything is found',
    sites: ['ancient beacon plinth', 'choir ruin', 'star-map chamber'],
    blurb: 'Built, not born. These are the worlds the dark was hiding.',
  },
  {
    id: 'garden',
    name: 'Garden Moon',
    palette: ['#0d1c12', '#24482e', '#497c52', '#93bd8d', '#eef7dc'],
    atmosphere: '#a3dba8',
    yield: { starlight: 1, data: 2, salvage: 1 },
    hazard: 'None recorded — the safest ground in the sector',
    sites: ['keeper cottage', 'orchard vault', 'moth shrine'],
    blurb: 'Someone tended this place long after everyone left.',
  },
];

export function planetClassById(id) {
  return PLANET_CLASSES.find((c) => c.id === id) || PLANET_CLASSES[0];
}
