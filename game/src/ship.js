// Starlight Cartographer — the survey ship.
// One job: fly. Thrust, turn, brake and drift live here, with fuel as the price
// of every burn. Pure logic: no canvas, no DOM, so a headless sim can fly it.

import {
  SHIP_TURN_RATE, SHIP_THRUST, SHIP_BRAKE, SHIP_DRAG, SHIP_MAX_SPEED,
  SHIP_RADIUS, FUEL_MAX, FUEL_START, FUEL_THRUST_PER_SECOND,
  FUEL_BRAKE_PER_SECOND, FUEL_REFUEL_PER_SECOND, STATION_DOCK_RANGE,
  WORLD_WIDTH, WORLD_HEIGHT,
} from './config.js';

export function makeShip(x, y, angle) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle,
    radius: SHIP_RADIUS,
    fuel: FUEL_START,
    thrusting: false,
    braking: false,
    stranded: false,
  };
}

// Step the ship one frame. `controls` is { thrust, brake, turn } where turn is
// -1 (left), 0, or 1 (right). Returns nothing; the ship is mutated in place.
export function stepShip(ship, controls, dt) {
  if (ship.stranded) {
    // Out of fuel and adrift: only drag slows the ship now.
    ship.vx *= 1 - SHIP_DRAG * dt;
    ship.vy *= 1 - SHIP_DRAG * dt;
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    clampToWorld(ship);
    return;
  }

  ship.angle += controls.turn * SHIP_TURN_RATE * dt;
  ship.thrusting = false;
  ship.braking = false;

  if (controls.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP_THRUST * dt;
    ship.vy += Math.sin(ship.angle) * SHIP_THRUST * dt;
    ship.fuel = Math.max(0, ship.fuel - FUEL_THRUST_PER_SECOND * dt);
    ship.thrusting = true;
  }
  if (controls.brake && ship.fuel > 0) {
    ship.vx -= Math.cos(ship.angle) * SHIP_BRAKE * dt;
    ship.vy -= Math.sin(ship.angle) * SHIP_BRAKE * dt;
    ship.fuel = Math.max(0, ship.fuel - FUEL_BRAKE_PER_SECOND * dt);
    ship.braking = true;
  }

  // Light drag: the ship keeps most of its drift, so speed is a commitment.
  const drag = 1 - SHIP_DRAG * dt;
  ship.vx *= drag;
  ship.vy *= drag;

  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  clampToWorld(ship);

  if (ship.fuel <= 0 && speed < 4) ship.stranded = true;
}

function clampToWorld(ship) {
  const margin = ship.radius + 4;
  if (ship.x < margin) { ship.x = margin; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > WORLD_WIDTH - margin) { ship.x = WORLD_WIDTH - margin; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < margin) { ship.y = margin; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > WORLD_HEIGHT - margin) { ship.y = WORLD_HEIGHT - margin; ship.vy = -Math.abs(ship.vy) * 0.4; }
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

// Docked at the station means close enough and slow enough to refuel.
export function isDocked(ship, station) {
  const distance = Math.hypot(station.x - ship.x, station.y - ship.y);
  return distance < STATION_DOCK_RANGE + station.radius && shipSpeed(ship) < 60;
}

// Refuel while docked. Returns the fuel gained this frame.
export function refuelShip(ship, station, dt) {
  if (!isDocked(ship, station)) return 0;
  const before = ship.fuel;
  ship.fuel = Math.min(FUEL_MAX, ship.fuel + FUEL_REFUEL_PER_SECOND * dt);
  return ship.fuel - before;
}

// The ship's nose, for the engine flame and the scan origin.
export function shipNose(ship) {
  return {
    x: ship.x + Math.cos(ship.angle) * ship.radius,
    y: ship.y + Math.sin(ship.angle) * ship.radius,
  };
}
