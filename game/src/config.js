// EMBER REACH — tuning, sites, resources and fiction.
// One clear job: every number and name the world, renderer and shots share.
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const STEP = 1 / 60;
export const WORLD_RADIUS = 1700;
export const MISSION_MINUTES = 12;
export const TIME_LIMIT = MISSION_MINUTES * 60;

export const SHIP = {
  radius: 13,
  accel: 250,
  maxSpeed: 285,
  drag: 0.22,
  fuelMax: 100,
  thrustDrain: 4.5,
  scanDrain: 0.8,
  hullMax: 100,
  hitDamage: 14,
  planetBumpDamage: 6,
  invulnSeconds: 1.0,
  scanRangeExtra: 78,
  dockRange: 110,
  refuelRate: 26,
  repairRate: 9,
};

export const SCAN_SECONDS = 3.5;
export const CACHE_FUEL = 30;
export const CACHE_RADIUS = 26;
export const STRANDED_SECONDS = 6;

export const RESOURCES = {
  titanium: { label: 'Titanium', unit: 't', color: '#d8b28a' },
  obsidian: { label: 'Obsidian Glass', unit: 't', color: '#c98a5a' },
  ice: { label: 'Water Ice', unit: 't', color: '#7fd4ff' },
  helium: { label: 'Helium-3', unit: 'u', color: '#ffe08a' },
  salvage: { label: 'Salvage', unit: 't', color: '#b8c4d4' },
  xeno: { label: 'Xenocrystal', unit: 'kg', color: '#e08aff' },
};

// The seven chartable sites of the Ember Reach. Orbit radii in world units from
// the star Ember; each site drifts slowly along its orbit so a scan is a chase.
export const SITES = [
  {
    id: 'vesta', name: 'VESTA PRIME', kind: 'Rocky world',
    orbitR: 430, orbitSpeed: 0.021, radius: 34, color: '#c96f3f', dark: '#7a3a1e',
    resource: 'titanium', amount: 42, credits: 120,
    blurb: 'Rust-red highlands, rich titanium veins under the dust.',
  },
  {
    id: 'caldera', name: 'CALDERA-9', kind: 'Volcanic world',
    orbitR: 580, orbitSpeed: -0.016, radius: 30, color: '#e8542f', dark: '#5e1a08',
    resource: 'obsidian', amount: 36, credits: 150,
    blurb: 'Glass rivers cooling on a world that never stopped burning.',
  },
  {
    id: 'thalassa', name: 'THALASSA', kind: 'Ocean world',
    orbitR: 770, orbitSpeed: 0.013, radius: 40, color: '#3f8fd2', dark: '#123c63',
    resource: 'ice', amount: 55, credits: 110,
    blurb: 'One endless sea under thin ice; water for a hundred ships.',
  },
  {
    id: 'nyx', name: 'NYX DERELICT', kind: 'Dead station',
    orbitR: 920, orbitSpeed: -0.010, radius: 26, color: '#9aa7b8', dark: '#3d4654',
    resource: 'salvage', amount: 48, credits: 170,
    blurb: 'A silent ring station, cold for forty years. Her holds are full.',
  },
  {
    id: 'zephyrus', name: 'ZEPHYRUS', kind: 'Gas giant',
    orbitR: 1060, orbitSpeed: 0.009, radius: 64, color: '#e8c87a', dark: '#8a6a2a',
    resource: 'helium', amount: 60, credits: 140, refuels: true,
    blurb: 'Band of gold cloud. Scoop helium-3 here — and top off the tanks.',
  },
  {
    id: 'kessler', name: 'KESSLER BELT', kind: 'Asteroid field',
    orbitR: 1260, orbitSpeed: 0.007, radius: 46, color: '#8d97a5', dark: '#4a525e',
    resource: 'salvage', amount: 38, credits: 130,
    blurb: 'A shattered moon, still falling. Salvage drifts between the rocks.',
  },
  {
    id: 'hollow', name: 'THE HOLLOW SIGNAL', kind: 'Anomaly',
    orbitR: 1460, orbitSpeed: -0.006, radius: 22, color: '#c07fff', dark: '#4a1e73',
    resource: 'xeno', amount: 12, credits: 260,
    blurb: 'Something out here is broadcasting in prime numbers. It is not us.',
  },
];

export const STATION = {
  name: 'HEARTHGATE STATION', x: -560, y: 380, radius: 30,
  blurb: 'Home berth. Dock to refuel and patch the hull.',
};

export const CACHES = [
  { x: -180, y: -620 },
  { x: 620, y: 240 },
  { x: -1020, y: -240 },
];

export const ASTEROID_COUNT = 46;
export const BELT_COUNT = 18;

export const BEST_KEY = 'ember-reach-best';
