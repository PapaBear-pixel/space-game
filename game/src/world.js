// Starlight Cartographer — the survey map itself.
// One job: build the world from the config: sites with their surface marks, the
// starfield layers that give speed its parallax feel, and the faint nebula wash
// behind everything. Nothing here draws; render.js does that.

import { SITES, STATION, WORLD_WIDTH, WORLD_HEIGHT } from './config.js';
import { mulberry32 } from './random.js';

// Build a fresh world. `seed` fixes the starfield and crater placement so a
// staged screenshot is identical every time it is taken.
export function buildWorld(seed) {
  const random = mulberry32(seed);

  // Three starfield layers: far stars barely move with the camera, near stars
  // slide past, so thrust reads as speed.
  const starLayers = [
    makeStarLayer(random, 130, 0.18, 0.5, 1.0),
    makeStarLayer(random, 90, 0.38, 0.8, 1.6),
    makeStarLayer(random, 55, 0.62, 1.2, 2.2),
  ];

  // Each site gets its own surface marks, seeded once so craters and bands
  // never jump around between frames.
  const sites = SITES.map((site) => ({
    ...site,
    scanned: false,
    scanProgress: 0,
    craters: makeCraters(random, site),
    bands: makeBands(random, site),
    asteroids: site.belt ? makeAsteroids(random, site) : [],
    moons: makeMoons(random, site),
  }));

  return {
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    seed,
    starLayers,
    sites,
    station: { ...STATION },
  };
}

function makeStarLayer(random, count, parallax, minSize, maxSize) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: random() * WORLD_WIDTH,
      y: random() * WORLD_HEIGHT,
      size: minSize + random() * (maxSize - minSize),
      // A few stars are warm or cool; most are white.
      tint: random() < 0.14 ? '#ffd9a0' : random() < 0.26 ? '#a8c8ff' : '#ffffff',
      twinkle: random() * Math.PI * 2,
    });
  }
  return { parallax, stars };
}

function makeCraters(random, site) {
  const count = site.craters ?? 0;
  const craters = [];
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const distance = random() * site.radius * 0.62;
    craters.push({
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance,
      radius: site.radius * (0.08 + random() * 0.14),
    });
  }
  return craters;
}

function makeBands(random, site) {
  // Gas giants and ocean worlds get a few painted latitude bands.
  if (site.kind !== 'ringed giant' && site.kind !== 'ocean world') return [];
  const bands = [];
  const count = 3 + Math.floor(random() * 2);
  for (let i = 0; i < count; i++) {
    bands.push({
      y: (random() - 0.5) * site.radius * 1.3,
      height: site.radius * (0.1 + random() * 0.16),
      light: random() < 0.5,
    });
  }
  return bands;
}

function makeAsteroids(random, site) {
  const rocks = [];
  for (let i = 0; i < 26; i++) {
    const angle = random() * Math.PI * 2;
    const distance = random() * site.radius * 1.15;
    rocks.push({
      x: Math.cos(angle) * distance,
      y: Math.sin(angle) * distance,
      radius: 4 + random() * 11,
      spin: random() * Math.PI * 2,
      points: 5 + Math.floor(random() * 3),
    });
  }
  return rocks;
}

function makeMoons(random, site) {
  const moons = [];
  const count = site.moons ?? 0;
  for (let i = 0; i < count; i++) {
    moons.push({
      orbit: site.radius * (1.7 + i * 0.5),
      radius: 5 + random() * 4,
      speed: 0.12 + random() * 0.15,
      phase: random() * Math.PI * 2,
    });
  }
  return moons;
}

// Find the nearest unscanned site to a point, and how far away it is.
export function nearestUnscannedSite(world, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of world.sites) {
    if (site.scanned) continue;
    const distance = Math.hypot(site.x - x, site.y - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = site;
    }
  }
  return best === null ? null : { site: best, distance: bestDistance };
}

export function countScanned(world) {
  return world.sites.filter((site) => site.scanned).length;
}
