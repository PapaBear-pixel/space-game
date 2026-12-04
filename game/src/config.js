// Starlight Cartographer — configuration and the survey map's fixed data.
// Every number here is a design choice: fuel, scan and time budgets are tuned so a
// careful pilot can survey all eight sites and fly home, while a wasteful one strands.

// The survey chart: a fixed rectangle of space the camera roams over.
export const WORLD_WIDTH = 2200;
export const WORLD_HEIGHT = 1400;
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const CAMERA_ZOOM = 0.85;

// Ship handling: visible thrust and drift, not arcade snap.
export const SHIP_TURN_RATE = 3.1; // radians per second
export const SHIP_THRUST = 230; // px/s^2 while the engine burns
export const SHIP_BRAKE = 150; // px/s^2 of reverse thrust
export const SHIP_DRAG = 0.10; // per second, barely there: drift is real
export const SHIP_MAX_SPEED = 360;
export const SHIP_RADIUS = 14;

// Fuel: the resource every route decision spends.
export const FUEL_MAX = 100;
export const FUEL_START = 100;
export const FUEL_THRUST_PER_SECOND = 1.15;
export const FUEL_BRAKE_PER_SECOND = 0.7;
export const FUEL_SCAN_COST = 3;
export const FUEL_REFUEL_PER_SECOND = 30;
export const FUEL_LOW_WARNING = 25;

// Scanning: how a site becomes a discovery.
export const SCAN_RANGE = 150; // px from a site's centre
export const SCAN_SECONDS = 1.2; // channel time, paused when you drift out of range
export const STATION_DOCK_RANGE = 90;

// The mission: survey every site, then bring the data home.
export const MISSION_TIME_BONUS_SECONDS = 300; // finish inside this for a time bonus
export const TIME_BONUS_PER_SECOND = 1; // one credit per second under the bonus window

// Survey sites, in order of distance from Meridian Station. Further sites pay more:
// the map rewards going further. Each entry is a place, not a point: colour, size,
// rings, moons and surface marks are drawn from these fields.
export const SITES = [
  {
    id: 'aurelia', name: 'AURELIA', kind: 'ringed giant',
    x: 640, y: 480, radius: 64,
    color: '#e8b64c', dark: '#8a5f1d', accent: '#f6d488',
    rings: true, moons: 1,
    value: 60,
    blurb: 'A banded giant wrapped in gold dust rings.',
  },
  {
    id: 'cinder', name: 'CINDER', kind: 'volcanic rock',
    x: 420, y: 1010, radius: 40,
    color: '#c14b2e', dark: '#5f1f10', accent: '#ff9a5c',
    rings: false, moons: 0, craters: 7,
    value: 80,
    blurb: 'A cracked ember world, still cooling from its birth.',
  },
  {
    id: 'glacia', name: 'GLACIA', kind: 'ice world',
    x: 1010, y: 300, radius: 48,
    color: '#bfe3f2', dark: '#5d8ba3', accent: '#ffffff',
    rings: false, moons: 1, craters: 5,
    value: 100,
    blurb: 'Frozen seas under a white sky; something glints below the ice.',
  },
  {
    id: 'verdant', name: 'VERDANT', kind: 'garden world',
    x: 1180, y: 980, radius: 54,
    color: '#4fae62', dark: '#1e5c33', accent: '#8fd6a0',
    rings: false, moons: 2, craters: 0,
    value: 120,
    blurb: 'Green continents, blue seas, and two small moons.',
  },
  {
    id: 'shard-belt', name: 'SHARD BELT', kind: 'asteroid field',
    x: 1560, y: 560, radius: 70,
    color: '#9a938a', dark: '#4d4841', accent: '#d8d2c6',
    rings: false, moons: 0, belt: true,
    value: 140,
    blurb: 'A slow river of broken rock, rich in rare metals.',
  },
  {
    id: 'ember', name: 'EMBER', kind: 'lava world',
    x: 1780, y: 1150, radius: 44,
    color: '#e06a1e', dark: '#7a2408', accent: '#ffc46b',
    rings: false, moons: 0, craters: 4,
    value: 160,
    blurb: 'Rivers of molten rock light the night side orange.',
  },
  {
    id: 'nereid', name: 'NEREID', kind: 'ocean world',
    x: 1990, y: 330, radius: 58,
    color: '#2e6fc4', dark: '#122f5c', accent: '#7fb3ea',
    rings: true, moons: 1,
    value: 200,
    blurb: 'One endless ocean, ringed in ice, hiding deep trenches.',
  },
  {
    id: 'veil', name: 'THE VEIL', kind: 'nebula anomaly',
    x: 2050, y: 820, radius: 78,
    color: '#8b5cf6', dark: '#3b1d7a', accent: '#d3b8ff',
    rings: false, moons: 0, nebula: true,
    value: 300,
    blurb: 'A violet cloud that hums. No probe has ever mapped its heart.',
  },
];

// Home: Meridian Station, where fuel is free and the mission ends.
export const STATION = { x: 300, y: 700, radius: 46, name: 'MERIDIAN STATION' };

// The log's voice: short, plain survey notes.
export const LOG_LINES = {
  launch: 'Launched from Meridian Station. Eight sites on the chart. Fly safe.',
  docked: 'Docked at Meridian Station. Tanks refuelled.',
  stranded: 'Fuel exhausted. The ship drifts, silent, among the stars.',
  allScanned: 'All eight sites surveyed. Bring the data home to Meridian.',
  returned: 'Data delivered to Meridian Station. Survey complete.',
};
