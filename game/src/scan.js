// Starlight Cartographer — scanning and the discovery log.
// One job: turn a fly-by into a discovery. A scan is a channel: hold position
// inside range and the ring closes; drift away and it pauses. A finished scan
// pays data, writes a log line, and can change the next move.

import { SCAN_RANGE, SCAN_SECONDS, FUEL_SCAN_COST } from './config.js';
import { countScanned } from './world.js';

// The scan's state: which site is being read, and how far the channel has got.
export function makeScanner() {
  return { site: null, progress: 0, justDiscovered: null };
}

// Step the scan one frame. `wantScan` is true while the pilot holds the scan
// key or button. Returns 'discovered' on the frame a scan completes, else null.
// A completed scan costs fuel; an empty tank cannot start one.
export function stepScan(scanner, world, ship, wantScan, dt, onDiscovered) {
  scanner.justDiscovered = null;
  if (!wantScan || ship.fuel < FUEL_SCAN_COST) {
    scanner.site = null;
    scanner.progress = 0;
    return null;
  }

  // The nearest unscanned site inside range is the scan target.
  let target = null;
  let targetDistance = Infinity;
  for (const site of world.sites) {
    if (site.scanned) continue;
    const distance = Math.hypot(site.x - ship.x, site.y - ship.y) - site.radius;
    if (distance < SCAN_RANGE && distance < targetDistance) {
      targetDistance = distance;
      target = site;
    }
  }

  if (target === null) {
    scanner.site = null;
    scanner.progress = 0;
    return null;
  }

  // Drifting out of range pauses the channel; it does not reset it.
  if (scanner.site !== target) {
    scanner.site = target;
    scanner.progress = 0;
  }
  scanner.progress += dt / SCAN_SECONDS;
  if (scanner.progress < 1) return null;

  // Discovery: the site is charted, the data is banked, the log gains a line.
  target.scanned = true;
  target.scanProgress = 0;
  ship.fuel = Math.max(0, ship.fuel - FUEL_SCAN_COST);
  scanner.site = null;
  scanner.progress = 0;
  scanner.justDiscovered = target;
  const entry = {
    time: null, // main.js stamps the mission clock
    text: `Surveyed ${target.name} — ${target.kind}. +${target.value} data.`,
    value: target.value,
    siteId: target.id,
  };
  if (onDiscovered) onDiscovered(target, entry);
  return 'discovered';
}

// The survey's score: data banked from discoveries, plus a time bonus when the
// pilot brings the full chart home quickly.
export function surveyScore(world, missionSeconds) {
  const data = world.sites.reduce((sum, site) => sum + (site.scanned ? site.value : 0), 0);
  return { data, scanned: countScanned(world), total: world.sites.length };
}

export function timeBonus(missionSeconds, bonusWindow, perSecond) {
  return Math.max(0, Math.round((bonusWindow - missionSeconds) * perSecond));
}

// A short log: newest first, capped so the panel never overflows the frame.
export function makeLog(maxEntries) {
  return { entries: [], maxEntries };
}

export function addLogEntry(log, text, missionSeconds) {
  log.entries.unshift({ text, time: missionSeconds });
  if (log.entries.length > log.maxEntries) log.entries.length = log.maxEntries;
}
