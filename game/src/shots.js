// Starlight Cartographer — staged screenshot moments.
// One job: compose the four screenshots. Each shot freezes a real game state
// (a real world, a real ship, a real log) at a chosen moment, so the images
// are renders of the game itself, never composites. `game.frozen` stops the
// loop stepping so the composed frame holds still for the camera.

import { addLogEntry } from './scan.js';
import { countScanned } from './world.js';

// Mark a site surveyed and write its log line, as a real scan would.
function surveySite(game, site, missionSeconds) {
  site.scanned = true;
  game.data += site.value;
  addLogEntry(game.log, `Surveyed ${site.name} — ${site.kind}. +${site.value} data.`, missionSeconds);
}

function siteById(game, id) {
  return game.world.sites.find((site) => site.id === id);
}

function setCamera(game, x, y) {
  game.camera.x = x;
  game.camera.y = y;
}

export function stageShot(game, name) {
  game.frozen = true;
  const now = performance.now();

  if (name === 'start') {
    // Title screen over a slow view of the chart: station, Aurelia, Cinder.
    game.state = 'title';
    game.ship.x = 430;
    game.ship.y = 760;
    game.ship.angle = 0.5;
    setCamera(game, 780, 700);
    return;
  }

  if (name === 'play') {
    // Mid-flight cover: three sites charted, the ship crossing open space
    // toward Verdant, fuel and data on the HUD, the log telling the story.
    game.state = 'playing';
    surveySite(game, siteById(game, 'aurelia'), 18);
    surveySite(game, siteById(game, 'cinder'), 41);
    surveySite(game, siteById(game, 'glacia'), 66);
    game.missionSeconds = 72;
    game.ship.x = 700;
    game.ship.y = 640;
    game.ship.angle = 0.35;
    game.ship.vx = 120;
    game.ship.vy = 40;
    game.ship.thrusting = true;
    game.ship.fuel = 78;
    game.waypoint = { x: 1180, y: 980 };
    // A slightly wider view for the cover, so Glacia and the Shard Belt both
    // sit fully inside the frame.
    game.camera.zoom = 0.78;
    setCamera(game, 860, 700);
    return;
  }

  if (name === 'scan') {
    // A scan landing: the ring closing on Nereid while the banner from the
    // Ember discovery still hangs and the log shows five finds.
    game.state = 'playing';
    surveySite(game, siteById(game, 'aurelia'), 18);
    surveySite(game, siteById(game, 'cinder'), 41);
    surveySite(game, siteById(game, 'glacia'), 66);
    surveySite(game, siteById(game, 'verdant'), 102);
    surveySite(game, siteById(game, 'ember'), 148);
    game.missionSeconds = 161;
    game.ship.x = 1870;
    game.ship.y = 420;
    game.ship.angle = -0.5;
    game.ship.vx = 30;
    game.ship.vy = -12;
    game.ship.fuel = 54;
    const nereid = siteById(game, 'nereid');
    game.scanner.site = nereid;
    game.scanner.progress = 0.68;
    game.banner = {
      title: 'DISCOVERED — EMBER',
      sub: 'Rivers of molten rock light the night side orange. (+160 data)',
      until: now + 2500,
    };
    setCamera(game, 1900, 420);
    return;
  }

  if (name === 'end') {
    // The results screen: every site charted, the data home, the rank earned.
    game.state = 'playing';
    for (const site of game.world.sites) surveySite(game, site, 60 + game.data);
    game.missionSeconds = 252;
    game.ship.x = 400;
    game.ship.y = 700;
    game.ship.angle = 0.2;
    game.ship.fuel = 31;
    game.results = {
      won: true,
      reason: null,
      data: game.data,
      scanned: countScanned(game.world),
      total: game.world.sites.length,
      seconds: game.missionSeconds,
      fuel: game.ship.fuel,
      timeBonus: 48,
      totalScore: game.data + 48,
      rating: 'Expert Surveyor',
    };
    game.state = 'results';
    setCamera(game, 500, 700);
    return;
  }

  // Unknown shot name: unfreeze and play normally.
  game.frozen = false;
}
