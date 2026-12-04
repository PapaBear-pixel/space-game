// Starlight Cartographer — the game loop and the mission itself.
// One job: glue. It owns the state machine (title, playing, paused, stranded,
// results), the mission clock, the waypoint, and the moment a discovery, a
// docking or a stranding changes the run. The flying, scanning and drawing
// live in their own files.

import {
  VIEW_WIDTH, VIEW_HEIGHT, STATION, FUEL_SCAN_COST,
  MISSION_TIME_BONUS_SECONDS, TIME_BONUS_PER_SECOND, LOG_LINES,
} from './config.js';
import { buildWorld, countScanned } from './world.js';
import { makeShip, stepShip, isDocked, refuelShip, shipSpeed } from './ship.js';
import { makeScanner, stepScan, makeLog, addLogEntry, timeBonus } from './scan.js';
import { makeInput, attachInput, readFlightControls, takeClick } from './input.js';
import {
  makeAudio, ensureAudio, setThrustSound, playScanPing, playDiscoveryChime,
  playDockBlip, playWarningBeep, playClick, toggleMute,
} from './audio.js';
import { makeCamera, updateCamera, drawGame } from './render.js';
import { stageShot } from './shots.js';

const SEED = 7;

function newGame() {
  const world = buildWorld(SEED);
  const ship = makeShip(STATION.x + 110, STATION.y + 20, -0.25);
  return {
    state: 'title',
    world,
    ship,
    scanner: makeScanner(),
    log: makeLog(5),
    camera: makeCamera(),
    input: makeInput(),
    audio: makeAudio(),
    missionSeconds: 0,
    data: 0,
    banner: null,
    waypoint: null,
    docked: false,
    wasDocked: false,
    results: null,
    frozen: false,
    strandedTimer: 0,
    lastPingAt: 0,
    lastWarningAt: 0,
    allScannedAnnounced: false,
  };
}

function launch(game) {
  // Keep the input and audio objects the page's listeners already hold:
  // replacing them would orphan every key and pointer handler.
  const fresh = newGame();
  const input = game.input;
  const audio = game.audio;
  Object.assign(game, fresh, { state: 'playing', input, audio });
  addLogEntry(game.log, LOG_LINES.launch, 0);
  updateStatus(game);
}

function finishRun(game, won, reason) {
  const bonus = won ? timeBonus(game.missionSeconds, MISSION_TIME_BONUS_SECONDS, TIME_BONUS_PER_SECOND) : 0;
  const scanned = countScanned(game.world);
  game.results = {
    won,
    reason,
    data: game.data,
    scanned,
    total: game.world.sites.length,
    seconds: game.missionSeconds,
    fuel: game.ship.fuel,
    timeBonus: bonus,
    totalScore: game.data + bonus,
    rating: won
      ? game.missionSeconds < 240 ? 'Master Cartographer'
        : game.missionSeconds < 300 ? 'Expert Surveyor' : 'Certified Cartographer'
      : null,
  };
  game.state = 'results';
  setThrustSound(game.audio, false);
  updateStatus(game);
}

function onDiscovered(game, site, entry) {
  game.data += site.value;
  addLogEntry(game.log, entry.text, game.missionSeconds);
  game.banner = {
    title: `DISCOVERED — ${site.name}`,
    sub: `${site.blurb} (+${site.value} data)`,
    until: performance.now() + 2600,
  };
  playDiscoveryChime(game.audio);
  const scanned = countScanned(game.world);
  if (scanned === game.world.sites.length && !game.allScannedAnnounced) {
    game.allScannedAnnounced = true;
    addLogEntry(game.log, LOG_LINES.allScanned, game.missionSeconds);
  }
  updateStatus(game);
}

function updateStatus(game) {
  const status = document.getElementById('status');
  if (!status) return;
  const scanned = countScanned(game.world);
  status.textContent =
    `Starlight Cartographer: ${game.state}. Data ${game.data}, sites ${scanned} of 8, ` +
    `fuel ${Math.ceil(game.ship.fuel)}, time ${Math.floor(game.missionSeconds)} seconds.`;
}

function screenToWorld(game, sx, sy) {
  return {
    x: (sx - VIEW_WIDTH / 2) / game.camera.zoom + game.camera.x,
    y: (sy - VIEW_HEIGHT / 2) / game.camera.zoom + game.camera.y,
  };
}

function handleClick(game) {
  const click = takeClick(game.input);
  if (!click || game.state !== 'playing') return;
  const worldPoint = screenToWorld(game, click.x, click.y);
  // Clicking a site waypoints that site; anywhere else waypoints the point.
  let target = worldPoint;
  for (const site of game.world.sites) {
    if (Math.hypot(site.x - worldPoint.x, site.y - worldPoint.y) < site.radius + 24) {
      target = { x: site.x, y: site.y };
      break;
    }
  }
  game.waypoint = target;
  playClick(game.audio);
}

function handleKey(game, key) {
  ensureAudio(game.audio);
  if (key === 'enter') {
    if (game.state === 'title') launch(game);
    else if (game.state === 'results') {
      const fresh = newGame();
      const input = game.input;
      const audio = game.audio;
      Object.assign(game, fresh, { state: 'title', input, audio });
      updateStatus(game);
    }
  } else if (key === 'p') {
    if (game.state === 'playing') game.state = 'paused';
    else if (game.state === 'paused') game.state = 'playing';
    updateStatus(game);
  } else if (key === 'm') {
    const muted = toggleMute(game.audio);
    addLogEntry(game.log, muted ? 'Audio muted.' : 'Audio on.', game.missionSeconds);
  }
}

function stepGame(game, dt, now) {
  if (game.state === 'stranded') {
    game.strandedTimer -= dt;
    stepShip(game.ship, { thrust: false, brake: false, turn: 0 }, dt);
    if (game.strandedTimer <= 0) finishRun(game, false, LOG_LINES.stranded);
    return;
  }
  if (game.state !== 'playing') return;

  game.missionSeconds += dt;
  const controls = readFlightControls(game.input);
  stepShip(game.ship, controls, dt);
  setThrustSound(game.audio, game.ship.thrusting);
  updateCamera(game.camera, game.ship, dt);
  handleClick(game);

  // Scanning: a ping that climbs as the ring closes.
  if (game.scanner.site && now - game.lastPingAt > 260) {
    game.lastPingAt = now;
    playScanPing(game.audio, game.scanner.progress);
  }
  stepScan(game.scanner, game.world, game.ship, controls.scan, dt, (site, entry) => onDiscovered(game, site, entry));

  // Low fuel warning, at most once every two seconds.
  if (game.ship.fuel < 25 && now - game.lastWarningAt > 2000) {
    game.lastWarningAt = now;
    playWarningBeep(game.audio);
  }

  // Docking refuels; a stranded ship rescued at the dock flies again.
  game.docked = isDocked(game.ship, game.world.station);
  if (game.docked) {
    const gained = refuelShip(game.ship, game.world.station, dt);
    if (gained > 0 && !game.wasDocked) {
      playDockBlip(game.audio);
      addLogEntry(game.log, LOG_LINES.docked, game.missionSeconds);
    }
    if (game.ship.stranded && game.ship.fuel > 0) {
      game.ship.stranded = false;
      addLogEntry(game.log, 'Rescued at Meridian Station. Tanks refuelled.', game.missionSeconds);
    }
    // Bringing the full chart home ends the mission.
    if (countScanned(game.world) === game.world.sites.length) {
      addLogEntry(game.log, LOG_LINES.returned, game.missionSeconds);
      finishRun(game, true, null);
      return;
    }
  }
  game.wasDocked = game.docked;

  // Stranded: out of fuel and barely moving, far from help.
  if (game.ship.stranded) {
    game.state = 'stranded';
    game.strandedTimer = 3;
    setThrustSound(game.audio, false);
    updateStatus(game);
  }
}

function main() {
  const canvas = document.getElementById('game');
  canvas.width = VIEW_WIDTH;
  canvas.height = VIEW_HEIGHT;
  const ctx = canvas.getContext('2d');

  const game = newGame();
  attachInput(game.input, canvas, (key) => handleKey(game, key));

  // Staged screenshots: ?shot=start|play|scan|end freezes a composed moment.
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) stageShot(game, shot);

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!game.frozen) stepGame(game, dt, now);
    drawGame(ctx, game, now);
    requestAnimationFrame(frame);
  }
  updateStatus(game);
  requestAnimationFrame(frame);
}

main();
