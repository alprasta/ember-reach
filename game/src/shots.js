// EMBER REACH — screenshot scenes: play the real rules forward from a fresh
// world for a fixed time, steered by a simple autopilot, so each frame is what
// a real game looks like and the same seed always gives the same frame.
// The autopilot flies to a standoff point off a site's shoulder — never at the
// planet itself — brakes into scan range, holds station to scan, docks to
// refuel until the tanks are nearly full, and sidesteps asteroids.
import { SHIP, STEP } from './config.js';
import { nearestUncharted, siteInRange, stepWorld } from './world.js';
import { SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 34;
const SURVEY_SECONDS = 48;
const COMPLETE_LIMIT_SECONDS = 900;
const STANDOFF_EXTRA = 48;
const REFUEL_UNTIL = 90;
const REFUEL_BELOW = 35;

/** A point off a site's shoulder, on the ship's side, at scan standoff. */
function standoffPoint(world, site) {
  const ship = world.ship;
  const dx = ship.x - site.x;
  const dy = ship.y - site.y;
  const d = Math.hypot(dx, dy) || 1;
  const r = site.radius + STANDOFF_EXTRA;
  return { x: site.x + (dx / d) * r, y: site.y + (dy / d) * r };
}

/** Thrust that steers the ship toward (tx, ty) and brakes as it arrives. */
function steerToward(world, tx, ty, cruise) {
  const ship = world.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return brake(world);
  const want = Math.min(cruise ?? SHIP.maxSpeed * 0.85, d * 0.9);
  const dvx = (dx / d) * want - ship.vx;
  const dvy = (dy / d) * want - ship.vy;
  let ax = dvx / (SHIP.accel * STEP);
  let ay = dvy / (SHIP.accel * STEP);
  // Sidestep an asteroid straight ahead.
  for (const a of world.asteroids) {
    const adx = a.x - ship.x;
    const ady = a.y - ship.y;
    const ad = Math.hypot(adx, ady);
    if (ad < 100 && ad > 1) {
      const speed = Math.max(1, Math.hypot(ship.vx, ship.vy));
      const ahead = (adx * ship.vx + ady * ship.vy) / (ad * speed);
      if (ahead > 0.55) {
        ax += (-ady / ad) * 0.9;
        ay += (adx / ad) * 0.9;
      }
    }
  }
  // Never fly into a planet: push away hard inside its guard ring.
  for (const site of world.sites) {
    const sdx = ship.x - site.x;
    const sdy = ship.y - site.y;
    const sd = Math.hypot(sdx, sdy);
    if (sd < site.radius + 22 && sd > 1) {
      ax += (sdx / sd) * 1.6;
      ay += (sdy / sd) * 1.6;
    }
  }
  const mag = Math.hypot(ax, ay);
  if (mag > 1) { ax /= mag; ay /= mag; }
  return { tx: ax, ty: ay, scan: false };
}

/** Full thrust against the velocity: stop the ship. */
function brake(world) {
  const ship = world.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < 4) return { tx: 0, ty: 0, scan: false };
  return { tx: -ship.vx / speed, ty: -ship.vy / speed, scan: false };
}

/** One autopilot decision: where to go, whether to scan, whether to brake. */
function autopilot(world) {
  const ship = world.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  // Refuel: head home when low, and stay docked until the tanks are nearly full.
  const needFuel = ship.fuel < REFUEL_UNTIL && (world.docked || ship.fuel < REFUEL_BELOW);
  if (needFuel) {
    const st = world.station;
    const d = Math.hypot(st.x - ship.x, st.y - ship.y);
    if (d < 46) return brake(world);
    return steerToward(world, st.x, st.y);
  }
  const inRange = siteInRange(world);
  if (inRange) {
    // Hold station off the site's shoulder and scan.
    const point = standoffPoint(world, inRange);
    const pd = Math.hypot(point.x - ship.x, point.y - ship.y);
    if (speed > 30 || pd > 26) return steerToward(world, point.x, point.y, 60);
    return { tx: 0, ty: 0, scan: true };
  }
  const target = nearestUncharted(world);
  if (!target) return brake(world);
  const point = standoffPoint(world, target);
  return steerToward(world, point.x, point.y);
}

/**
 * Set `world` to the named scene (start, play, survey or complete) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  if (name !== 'play' && name !== 'survey' && name !== 'complete') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) stepWorld(world, STEP, autopilot(world));
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'play' ? PLAY_SECONDS : name === 'survey' ? SURVEY_SECONDS : COMPLETE_LIMIT_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    const events = stepWorld(world, STEP, autopilot(world));
    if (world.status !== 'playing') break;
    void events;
  }
  if (world.status === 'complete') return { screen: SCREEN_COMPLETE, best: world.score };
  if (world.status === 'failed') return { screen: SCREEN_OVER, best: world.score };
  return { screen: SCREEN_PLAY, best: world.score };
}
