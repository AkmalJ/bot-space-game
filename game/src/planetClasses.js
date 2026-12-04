// The eight planet classes. Each one is a place, not a colour swap: it has
// its own surface palette for the procedural texture painter, its own yields
// for the scanner, its own surface sites, and its own danger on landing.
// The scanner and the surface generator both read only this table.

export const PLANET_CLASSES = [
  {
    id: 'ember',
    name: 'Ember World',
    palette: ['#3a1408', '#7a2a0e', '#c85a1e', '#f59e4c', '#ffd9a0'],
    atmosphere: '#ff9a3c',
    yield: { starlight: 0, data: 2, salvage: 3 },
    hazard: 'Lava vents — hull ticks down on the surface',
    sites: ['obsidian ruin', 'slag crystal field', 'buried furnace'],
    blurb: 'Still cooling. The ruins here are made of glass the lava poured.',
  },
  {
    id: 'ocean',
    name: 'Ocean World',
    palette: ['#041e33', '#0a4a6e', '#1283a8', '#45c4d8', '#c8f2f2'],
    atmosphere: '#5ad2e8',
    yield: { starlight: 1, data: 3, salvage: 1 },
    hazard: 'Pressure storms — oxygen drains fast outside',
    sites: ['drowned tower', 'reef beacon', 'tide vault'],
    blurb: 'One sea, no shore. Things were built here to be flooded.',
  },
  {
    id: 'frozen',
    name: 'Frozen World',
    palette: ['#0c1a2e', '#274a6e', '#5a8ab5', '#a8cdea', '#ffffff'],
    atmosphere: '#a8cdea',
    yield: { starlight: 0, data: 4, salvage: 2 },
    hazard: 'Whiteout — the rover light reaches half as far',
    sites: ['ice-locked vault', 'frozen crew pod', 'glacier signal mast'],
    blurb: 'The dark keeps everything here exactly as it was left.',
  },
  {
    id: 'verdant',
    name: 'Verdant World',
    palette: ['#0a2410', '#1e5a2a', '#3f9e4d', '#8fd45a', '#e8f7b0'],
    atmosphere: '#8fd45a',
    yield: { starlight: 2, data: 3, salvage: 0 },
    hazard: 'Spore air — filters clog, oxygen costs double',
    sites: ['root temple', 'canopy derelict', 'seed archive'],
    blurb: 'The forest grew through the cities, then over them.',
  },
  {
    id: 'desert',
    name: 'Desert World',
    palette: ['#2e1a06', '#7a4a16', '#c89040', '#eebd78', '#fdf0cd'],
    atmosphere: '#eebd78',
    yield: { starlight: 3, data: 1, salvage: 2 },
    hazard: 'Glass storms — hull scratches on every drive',
    sites: ['sand-buried gate', 'dune observatory', 'salt caravan wreck'],
    blurb: 'Best starlight harvest in the sector, and the worst landings.',
  },
  {
    id: 'storm',
    name: 'Storm Giant',
    palette: ['#160b2e', '#3c206e', '#7040b8', '#a678e8', '#e8dcff'],
    atmosphere: '#a678e8',
    yield: { starlight: 2, data: 5, salvage: 0 },
    hazard: 'No landing — scan from orbit only',
    sites: [],
    blurb: 'No surface to stand on. Its bands hide wrecks in orbit.',
  },
  {
    id: 'relic',
    name: 'Relic World',
    palette: ['#141018', '#33262e', '#6e4256', '#b87a8a', '#f2d8de'],
    atmosphere: '#e8a8b8',
    yield: { starlight: 0, data: 6, salvage: 4 },
    hazard: 'Dead ground — nothing harvests here, everything is found',
    sites: ['ancient beacon plinth', 'choir ruin', 'star-map chamber'],
    blurb: 'Built, not born. These are the worlds the dark was hiding.',
  },
  {
    id: 'garden',
    name: 'Garden Moon',
    palette: ['#101f16', '#2a5a3a', '#57a86b', '#a3dba8', '#f4ffe0'],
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
