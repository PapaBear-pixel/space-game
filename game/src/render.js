// Starlight Cartographer — everything the pilot sees.
// One job: draw. Starfield parallax, planets that read as places, a ship
// silhouette you know, the scan ring, the HUD, the survey log, the minimap,
// and the title and results screens. Canvas 2D only, no images, no network.

import {
  VIEW_WIDTH, VIEW_HEIGHT, CAMERA_ZOOM, WORLD_WIDTH, WORLD_HEIGHT,
  FUEL_MAX, SCAN_RANGE,
} from './config.js';
import { countScanned } from './world.js';
import { shipSpeed } from './ship.js';

const PANEL = 'rgba(7, 13, 26, 0.78)';
const PANEL_EDGE = 'rgba(110, 200, 255, 0.35)';
const TEXT = '#dceefc';
const DIM = '#8fb0c9';
const GOLD = '#f6c453';
const CYAN = '#6ec8ff';

export function makeCamera() {
  return { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2, zoom: CAMERA_ZOOM };
}

// The camera eases after the ship and never shows outside the chart.
export function updateCamera(camera, ship, dt) {
  const targetX = ship.x;
  const targetY = ship.y;
  const ease = 1 - Math.exp(-4 * dt);
  camera.x += (targetX - camera.x) * ease;
  camera.y += (targetY - camera.y) * ease;
  const halfW = VIEW_WIDTH / 2 / camera.zoom;
  const halfH = VIEW_HEIGHT / 2 / camera.zoom;
  camera.x = Math.max(halfW, Math.min(WORLD_WIDTH - halfW, camera.x));
  camera.y = Math.max(halfH, Math.min(WORLD_HEIGHT - halfH, camera.y));
}

export function worldToScreen(camera, x, y) {
  return {
    x: (x - camera.x) * camera.zoom + VIEW_WIDTH / 2,
    y: (y - camera.y) * camera.zoom + VIEW_HEIGHT / 2,
  };
}

// ---- the world ------------------------------------------------------------

function drawStarfield(ctx, world, camera, now) {
  for (const layer of world.starLayers) {
    for (const star of layer.stars) {
      const sx = (star.x - camera.x * layer.parallax) * camera.zoom + VIEW_WIDTH / 2;
      const sy = (star.y - camera.y * layer.parallax) * camera.zoom + VIEW_HEIGHT / 2;
      if (sx < -4 || sx > VIEW_WIDTH + 4 || sy < -4 || sy > VIEW_HEIGHT + 4) continue;
      const twinkle = 0.65 + 0.35 * Math.sin(now * 0.0016 + star.twinkle);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = star.tint;
      ctx.beginPath();
      ctx.arc(sx, sy, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawBackdropNebula(ctx, camera) {
  // Two faint clouds far behind the chart, for depth.
  const clouds = [
    { x: 420, y: 260, radius: 340, color: 'rgba(64, 48, 130, 0.20)' },
    { x: 1850, y: 1150, radius: 380, color: 'rgba(24, 90, 110, 0.16)' },
  ];
  for (const cloud of clouds) {
    const p = worldToScreen(camera, cloud.x, cloud.y);
    const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, cloud.radius * camera.zoom);
    gradient.addColorStop(0, cloud.color);
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(p.x, p.y, cloud.radius * camera.zoom, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStation(ctx, world, camera, now) {
  const station = world.station;
  const p = worldToScreen(camera, station.x, station.y);
  const r = station.radius * camera.zoom;

  // Docking ring and spokes.
  ctx.strokeStyle = '#9fb8cc';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(a) * r * 0.55, p.y + Math.sin(a) * r * 0.55);
    ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
    ctx.stroke();
  }
  // Blinking beacon.
  const blink = 0.5 + 0.5 * Math.sin(now * 0.004);
  ctx.fillStyle = `rgba(110, 200, 255, ${0.4 + blink * 0.6})`;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = CYAN;
  ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MERIDIAN STATION', p.x, p.y + r + 18);
  ctx.fillStyle = DIM;
  ctx.font = '11px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('dock here to refuel', p.x, p.y + r + 33);
}

function drawSite(ctx, site, camera, now) {
  const p = worldToScreen(camera, site.x, site.y);
  const r = site.radius * camera.zoom;
  if (p.x < -r - 80 || p.x > VIEW_WIDTH + r + 80 || p.y < -r - 80 || p.y > VIEW_HEIGHT + r + 80) return;

  if (site.nebula) {
    drawNebulaSite(ctx, site, p, r, now);
  } else if (site.belt) {
    drawBeltSite(ctx, site, p, r, now);
  } else {
    drawPlanet(ctx, site, p, r);
  }

  // Unscanned sites wear a dashed survey ring and a question mark: the map
  // shows what is worth reaching. Scanned sites get a gold tick.
  if (!site.scanned) {
    ctx.save();
    ctx.strokeStyle = 'rgba(220, 238, 252, 0.5)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(220, 238, 252, 0.85)';
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', p.x, p.y - r - 22);
  } else {
    ctx.fillStyle = GOLD;
    ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓', p.x, p.y - r - 22);
  }

  ctx.fillStyle = site.scanned ? GOLD : TEXT;
  ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(site.name, p.x, p.y + r + 18);
  if (!site.scanned) {
    ctx.fillStyle = DIM;
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${site.kind} — fly close and scan`, p.x, p.y + r + 33);
  } else {
    ctx.fillStyle = GOLD;
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`surveyed · +${site.value} data`, p.x, p.y + r + 33);
  }
}

function drawPlanet(ctx, site, p, r) {
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(p.x, p.y, r * 0.7, p.x, p.y, r * 1.35);
  glow.addColorStop(0, site.color + '33');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 1.35, 0, Math.PI * 2);
  ctx.fill();

  // The disc: lit on one side, dark on the other.
  const disc = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
  disc.addColorStop(0, site.accent);
  disc.addColorStop(0.45, site.color);
  disc.addColorStop(1, site.dark);
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();

  // Latitude bands on giants and ocean worlds.
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.clip();
  for (const band of site.bands) {
    ctx.fillStyle = band.light ? 'rgba(255, 255, 255, 0.16)' : 'rgba(0, 0, 0, 0.18)';
    ctx.fillRect(p.x - r, p.y + band.y * (r / site.radius) - band.height / 2, r * 2, band.height);
  }
  // Craters: darker bowls with a lit rim.
  for (const crater of site.craters) {
    const cx = p.x + crater.x * (r / site.radius);
    const cy = p.y + crater.y * (r / site.radius);
    const cr = crater.radius * (r / site.radius);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, cr, Math.PI * 0.9, Math.PI * 1.7);
    ctx.stroke();
  }
  // Night side shading.
  const shade = ctx.createLinearGradient(p.x - r, p.y - r, p.x + r, p.y + r);
  shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  shade.addColorStop(1, 'rgba(0, 0, 10, 0.35)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Rings, tilted, drawn behind and in front of the disc's edge.
  if (site.rings) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-0.32);
    ctx.scale(1, 0.3);
    ctx.strokeStyle = site.accent;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = r * 0.08;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.85, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // Moons on their orbits.
  for (const moon of site.moons) {
    const angle = moon.phase + performance.now() * 0.0001 * moon.speed;
    const mx = p.x + Math.cos(angle) * moon.orbit * (r / site.radius);
    const my = p.y + Math.sin(angle) * moon.orbit * (r / site.radius) * 0.9;
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.arc(mx, my, Math.max(2, moon.radius * (r / site.radius)), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBeltSite(ctx, site, p, r, now) {
  for (const rock of site.asteroids) {
    const rx = p.x + rock.x * (r / site.radius);
    const ry = p.y + rock.y * (r / site.radius);
    const rr = rock.radius * (r / site.radius);
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(rock.spin + now * 0.00008);
    ctx.fillStyle = '#8d867c';
    ctx.beginPath();
    for (let i = 0; i < rock.points; i++) {
      const a = (i / rock.points) * Math.PI * 2;
      const rad = rr * (0.75 + ((i * 37) % 10) / 28);
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}

function drawNebulaSite(ctx, site, p, r, now) {
  // The Veil: layered violet clouds that breathe, with bright stars inside.
  const breathe = 1 + 0.05 * Math.sin(now * 0.0006);
  for (let i = 0; i < 3; i++) {
    const offset = (i - 1) * r * 0.35;
    const gradient = ctx.createRadialGradient(
      p.x + offset, p.y - offset * 0.5, 0,
      p.x + offset, p.y - offset * 0.5, r * 0.85 * breathe,
    );
    gradient.addColorStop(0, i === 1 ? 'rgba(168, 120, 255, 0.5)' : 'rgba(120, 70, 220, 0.35)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(p.x + offset, p.y - offset * 0.5, r * 0.85 * breathe, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e9dcff';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    const d = r * (0.3 + ((i * 53) % 10) / 22);
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- the ship ---------------------------------------------------------------

function drawShip(ctx, ship, camera, now) {
  const p = worldToScreen(camera, ship.x, ship.y);
  const r = ship.radius * camera.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);

  // Engine flame: a flickering tongue behind the ship while it burns.
  if (ship.thrusting) {
    const flicker = 1 + 0.35 * Math.sin(now * 0.05) + 0.15 * Math.sin(now * 0.13);
    const flame = r * 1.7 * flicker;
    const gradient = ctx.createLinearGradient(-r, 0, -r - flame, 0);
    gradient.addColorStop(0, 'rgba(255, 214, 120, 0.95)');
    gradient.addColorStop(0.5, 'rgba(255, 120, 40, 0.8)');
    gradient.addColorStop(1, 'rgba(255, 80, 20, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(-r * 0.8, -r * 0.32);
    ctx.lineTo(-r - flame, 0);
    ctx.lineTo(-r * 0.8, r * 0.32);
    ctx.closePath();
    ctx.fill();
  }

  // The survey ship: a long dart hull, swept wings, a sensor dish on its back.
  ctx.fillStyle = '#e8edf2';
  ctx.strokeStyle = '#3d5a76';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(r * 1.5, 0);
  ctx.lineTo(r * 0.2, -r * 0.42);
  ctx.lineTo(-r * 0.9, -r * 0.85);
  ctx.lineTo(-r * 0.7, -r * 0.25);
  ctx.lineTo(-r * 1.05, 0);
  ctx.lineTo(-r * 0.7, r * 0.25);
  ctx.lineTo(-r * 0.9, r * 0.85);
  ctx.lineTo(r * 0.2, r * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Canopy and the gold survey stripe.
  ctx.fillStyle = '#16324a';
  ctx.beginPath();
  ctx.ellipse(r * 0.55, 0, r * 0.42, r * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(r * 1.1, 0);
  ctx.lineTo(-r * 0.4, 0);
  ctx.stroke();
  // Sensor dish.
  ctx.fillStyle = '#9fb8cc';
  ctx.beginPath();
  ctx.arc(-r * 0.15, -r * 0.5, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---- scanning, waypoint, compass -------------------------------------------

function drawScanRing(ctx, world, ship, scanner, camera, now) {
  if (!scanner.site) return;
  const site = scanner.site;
  const p = worldToScreen(camera, site.x, site.y);
  const r = (site.radius + 26) * camera.zoom;
  const pulse = 0.5 + 0.5 * Math.sin(now * 0.008);

  // The closing ring: a dashed circle plus a gold progress arc.
  ctx.save();
  ctx.strokeStyle = `rgba(246, 196, 83, ${0.5 + pulse * 0.4})`;
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + scanner.progress * Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // A beam from the ship to the site while the scan runs.
  const nose = worldToScreen(camera, ship.x + Math.cos(ship.angle) * ship.radius, ship.y + Math.sin(ship.angle) * ship.radius);
  ctx.strokeStyle = 'rgba(110, 200, 255, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.moveTo(nose.x, nose.y);
  ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = GOLD;
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${site.name}… ${Math.floor(scanner.progress * 100)}%`, p.x, p.y - r - 8);
}

function drawWaypoint(ctx, waypoint, ship, camera) {
  if (!waypoint) return;
  const from = worldToScreen(camera, ship.x, ship.y);
  const to = worldToScreen(camera, waypoint.x, waypoint.y);
  ctx.strokeStyle = 'rgba(110, 200, 255, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = CYAN;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(to.x, to.y, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(to.x, to.y - 14);
  ctx.lineTo(to.x, to.y + 14);
  ctx.moveTo(to.x - 14, to.y);
  ctx.lineTo(to.x + 14, to.y);
  ctx.stroke();
}

// An edge arrow toward the nearest unscanned site when it is off-screen.
function drawCompassArrow(ctx, world, ship, camera) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of world.sites) {
    if (site.scanned) continue;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d < bestDistance) { bestDistance = d; best = site; }
  }
  if (!best) return;
  const screen = worldToScreen(camera, best.x, best.y);
  if (screen.x > 40 && screen.x < VIEW_WIDTH - 40 && screen.y > 40 && screen.y < VIEW_HEIGHT - 40) return;
  const angle = Math.atan2(screen.y - VIEW_HEIGHT / 2, screen.x - VIEW_WIDTH / 2);
  const edgeX = VIEW_WIDTH / 2 + Math.cos(angle) * (VIEW_WIDTH / 2 - 46);
  const edgeY = VIEW_HEIGHT / 2 + Math.sin(angle) * (VIEW_HEIGHT / 2 - 46);
  ctx.save();
  ctx.translate(edgeX, edgeY);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(110, 200, 255, 0.9)';
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-8, -8);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = CYAN;
  ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${best.name} ${Math.round(bestDistance)}`, edgeX, edgeY + 26);
}

// ---- HUD, log, minimap, banner ---------------------------------------------

function drawHud(ctx, view) {
  const { ship, data, missionSeconds, world } = view;
  ctx.fillStyle = PANEL;
  ctx.fillRect(0, 0, VIEW_WIDTH, 52);
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 52.5);
  ctx.lineTo(VIEW_WIDTH, 52.5);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = TEXT;
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('STARLIGHT CARTOGRAPHER', 16, 22);
  ctx.fillStyle = DIM;
  ctx.font = '11px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('survey ship · Meridian registry', 16, 39);

  // Fuel bar.
  const fuelX = 300;
  ctx.fillStyle = DIM;
  ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('FUEL', fuelX, 20);
  const fuelLow = ship.fuel < 25;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(fuelX, 26, 180, 10);
  ctx.fillStyle = fuelLow ? '#ff5c4d' : ship.fuel < 50 ? GOLD : '#5ec98a';
  ctx.fillRect(fuelX, 26, 180 * (ship.fuel / FUEL_MAX), 10);
  ctx.fillStyle = TEXT;
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${Math.ceil(ship.fuel)}`, fuelX + 188, 36);
  if (fuelLow) {
    ctx.fillStyle = '#ff5c4d';
    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('LOW — return to Meridian', fuelX, 50);
  }

  // Data, time, sites.
  const stats = [
    { label: 'DATA', value: `${data}` },
    { label: 'TIME', value: formatTime(missionSeconds) },
    { label: 'SITES', value: `${countScanned(world)}/8` },
  ];
  let x = 560;
  for (const stat of stats) {
    ctx.fillStyle = DIM;
    ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(stat.label, x, 20);
    ctx.fillStyle = TEXT;
    ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(stat.value, x, 40);
    x += stat.label === 'DATA' ? 130 : 110;
  }
}

function drawLogPanel(ctx, log) {
  const width = 296;
  const x = VIEW_WIDTH - width - 14;
  const y = 64;
  const rowHeight = 30;
  const height = 34 + log.entries.length * rowHeight + 10;
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, width, height, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SURVEY LOG', x + 14, y + 22);
  ctx.fillStyle = DIM;
  ctx.font = '11px "Segoe UI", system-ui, sans-serif';
  log.entries.forEach((entry, i) => {
    const ey = y + 44 + i * rowHeight;
    ctx.fillStyle = TEXT;
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(entry.text, x + 14, ey, width - 28);
  });
  if (log.entries.length === 0) {
    ctx.fillStyle = DIM;
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('No discoveries yet. Fly to a site and scan it.', x + 14, y + 44, width - 28);
  }
}

function drawMinimap(ctx, world, ship, camera) {
  const width = 210;
  const height = 134;
  const x = VIEW_WIDTH - width - 14;
  const y = VIEW_HEIGHT - height - 14;
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, width, height, 8);
  ctx.fill();
  ctx.stroke();
  const scaleX = width / WORLD_WIDTH;
  const scaleY = height / WORLD_HEIGHT;
  const toMap = (wx, wy) => ({ x: x + wx * scaleX, y: y + wy * scaleY });

  // Clip everything to the panel: near the chart's edge the viewport
  // rectangle would otherwise spill past the panel's border.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();

  // The viewport rectangle: where the camera is looking.
  const viewHalfW = (VIEW_WIDTH / 2 / camera.zoom) * scaleX;
  const viewHalfH = (VIEW_HEIGHT / 2 / camera.zoom) * scaleY;
  const cam = toMap(camera.x, camera.y);
  ctx.strokeStyle = 'rgba(220, 238, 252, 0.5)';
  ctx.strokeRect(cam.x - viewHalfW, cam.y - viewHalfH, viewHalfW * 2, viewHalfH * 2);

  const station = toMap(world.station.x, world.station.y);
  ctx.fillStyle = CYAN;
  ctx.fillRect(station.x - 3, station.y - 3, 6, 6);
  for (const site of world.sites) {
    const p = toMap(site.x, site.y);
    ctx.fillStyle = site.scanned ? GOLD : 'rgba(220, 238, 252, 0.75)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, site.scanned ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const shipP = toMap(ship.x, ship.y);
  ctx.save();
  ctx.translate(shipP.x, shipP.y);
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = DIM;
  ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CHART', x + 8, y + 13);
  ctx.restore();
}

function drawControlsHint(ctx) {
  ctx.fillStyle = 'rgba(7, 13, 26, 0.6)';
  ctx.fillRect(14, VIEW_HEIGHT - 30, 560, 18);
  ctx.fillStyle = DIM;
  ctx.font = '11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('W / ↑ thrust · A D turn · S brake · E / Space scan · click chart to set waypoint · P pause · M mute', 20, VIEW_HEIGHT - 17);
}

function drawBanner(ctx, banner, now) {
  if (!banner || now > banner.until) return;
  const remaining = (banner.until - now) / 1000;
  const alpha = Math.min(1, remaining / 0.6);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = '700 34px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(banner.title, VIEW_WIDTH / 2, 150);
  ctx.fillStyle = TEXT;
  ctx.font = '15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(banner.sub, VIEW_WIDTH / 2, 176);
  ctx.restore();
}

function drawDockedNote(ctx, docked) {
  if (!docked) return;
  ctx.fillStyle = '#5ec98a';
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DOCKED — refuelling…', VIEW_WIDTH / 2, VIEW_HEIGHT - 52);
}

// ---- screens ----------------------------------------------------------------

function drawTitleScreen(ctx, world, camera, now, ship) {
  drawWorldFrame(ctx, world, camera, now, ship, null);
  ctx.fillStyle = 'rgba(4, 7, 15, 0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('A SURVEY OF THE OUTER CHART', VIEW_WIDTH / 2, 168);
  ctx.fillStyle = TEXT;
  ctx.font = '700 58px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('STARLIGHT', VIEW_WIDTH / 2, 238);
  ctx.fillText('CARTOGRAPHER', VIEW_WIDTH / 2, 300);
  ctx.fillStyle = DIM;
  ctx.font = '16px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Eight uncharted sites. One ship. A tank of fuel and a long way home.', VIEW_WIDTH / 2, 344);
  ctx.fillStyle = TEXT;
  ctx.font = '14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Fly with W A S D or the arrow keys. Scan sites with E or Space. Dock at Meridian Station to refuel.', VIEW_WIDTH / 2, 386);
  ctx.fillText('Further sites pay more data — but every burn spends fuel. Chart them all, then bring the data home.', VIEW_WIDTH / 2, 410);

  const pulse = 0.6 + 0.4 * Math.sin(now * 0.004);
  ctx.fillStyle = `rgba(246, 196, 83, ${pulse})`;
  ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO LAUNCH', VIEW_WIDTH / 2, 480);

  ctx.fillStyle = DIM;
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('P pause · M mute · click the chart to set a waypoint', VIEW_WIDTH / 2, 520);
}

function drawResultsScreen(ctx, results) {
  ctx.fillStyle = 'rgba(4, 7, 15, 0.82)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = results.won ? GOLD : '#ff8a7a';
  ctx.font = '700 44px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(results.won ? 'SURVEY COMPLETE' : 'MISSION FAILED', VIEW_WIDTH / 2, 170);
  ctx.fillStyle = TEXT;
  ctx.font = '16px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(results.won
    ? 'Every site charted. The data is home, and the map is yours.'
    : results.reason, VIEW_WIDTH / 2, 206);

  const rows = [
    ['Survey data', `${results.data} credits`],
    ['Sites surveyed', `${results.scanned} of ${results.total}`],
    ['Mission time', formatTime(results.seconds)],
    ['Fuel remaining', `${Math.ceil(results.fuel)}`],
    ['Time bonus', `+${results.timeBonus} credits`],
    ['TOTAL SCORE', `${results.totalScore} credits`],
  ];
  let y = 268;
  for (const [label, value] of rows) {
    ctx.fillStyle = label === 'TOTAL SCORE' ? GOLD : DIM;
    ctx.font = label === 'TOTAL SCORE' ? '700 18px "Segoe UI", system-ui, sans-serif' : '15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(label, VIEW_WIDTH / 2 - 16, y);
    ctx.fillStyle = label === 'TOTAL SCORE' ? GOLD : TEXT;
    ctx.textAlign = 'left';
    ctx.fillText(value, VIEW_WIDTH / 2 + 16, y);
    y += 40;
  }

  if (results.rating) {
    ctx.fillStyle = GOLD;
    ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Rank: ${results.rating}`, VIEW_WIDTH / 2, y + 12);
  }
  const pulse = 0.6 + 0.4 * Math.sin(performance.now() * 0.004);
  ctx.fillStyle = `rgba(246, 196, 83, ${pulse})`;
  ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO FLY AGAIN', VIEW_WIDTH / 2, y + 64);
}

// ---- the frame ---------------------------------------------------------------

// Draw the world layer only: starfield, nebula, station, sites, ship, scan.
function drawWorldFrame(ctx, world, camera, now, ship, scanner) {
  ctx.fillStyle = '#04060e';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawStarfield(ctx, world, camera, now);
  drawBackdropNebula(ctx, camera);
  drawStation(ctx, world, camera, now);
  for (const site of world.sites) drawSite(ctx, site, camera, now);
  if (ship) drawShip(ctx, ship, camera, now);
  if (ship && scanner) drawScanRing(ctx, world, ship, scanner, camera, now);
}

// The main draw entry: `view` carries everything main.js knows.
export function drawGame(ctx, view, now) {
  const { state, world, camera, ship, scanner, log, data, missionSeconds, banner, waypoint, docked, results } = view;
  if (state === 'title') {
    drawTitleScreen(ctx, world, camera, now, ship);
    return;
  }
  if (state === 'results') {
    drawWorldFrame(ctx, world, camera, now, ship, null);
    drawResultsScreen(ctx, results);
    return;
  }

  drawWorldFrame(ctx, world, camera, now, ship, scanner);
  drawWaypoint(ctx, waypoint, ship, camera);
  drawCompassArrow(ctx, world, ship, camera);
  drawHud(ctx, view);
  drawLogPanel(ctx, log);
  drawMinimap(ctx, world, ship, camera);
  drawControlsHint(ctx);
  drawBanner(ctx, banner, now);
  drawDockedNote(ctx, docked);
  if (state === 'paused') {
    ctx.fillStyle = 'rgba(4, 7, 15, 0.55)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.fillStyle = TEXT;
    ctx.font = '700 40px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW_WIDTH / 2, VIEW_HEIGHT / 2);
    ctx.fillStyle = DIM;
    ctx.font = '15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Press P to resume', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 34);
  }
  if (state === 'stranded') {
    ctx.fillStyle = 'rgba(4, 7, 15, 0.45)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.fillStyle = '#ff8a7a';
    ctx.font = '700 34px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FUEL EXHAUSTED', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 10);
    ctx.fillStyle = TEXT;
    ctx.font = '15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('The ship drifts, silent, among the stars.', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 24);
  }
}

export function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}
