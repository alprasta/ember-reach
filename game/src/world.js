// EMBER REACH — the world: system generation, flight physics, scanning,
// collisions, fuel and hull, and the survey log. No drawing here; the renderer
// reads this state, and the autopilot drives it through the same step a player
// uses, so a staged screenshot is a real game played forward.
import {
  ASTEROID_COUNT, BELT_COUNT, CACHE_FUEL, CACHE_RADIUS, CACHES, RESOURCES,
  SCAN_SECONDS, SHIP, SITES, STATION, STRANDED_SECONDS, TIME_LIMIT,
  WORLD_RADIUS,
} from './config.js';
import { clamp, createRandom, dist, range } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_DISCOVERY = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_COMPLETE = 8;
export const EVENT_REFUEL = 16;
export const EVENT_CACHE = 32;
export const EVENT_DOCKED = 64;

const STAR_NAMES = ['Ember'];

/** Build a fresh world from a seed. Sites start spread around their orbits. */
export function createWorld(random) {
  const sites = SITES.map((site, index) => {
    const angle = (index / SITES.length) * Math.PI * 2 + range(random, -0.3, 0.3);
    return {
      ...site,
      angle,
      charted: false,
      scanProgress: 0,
      x: Math.cos(angle) * site.orbitR,
      y: Math.sin(angle) * site.orbitR,
    };
  });
  const asteroids = [];
  for (let i = 0; i < ASTEROID_COUNT; i += 1) {
    const angle = random() * Math.PI * 2;
    const radius = range(random, 260, WORLD_RADIUS - 90);
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (dist(x, y, STATION.x, STATION.y) < 190) continue;
    if (sites.some((s) => dist(x, y, s.x, s.y) < s.radius + 90)) continue;
    asteroids.push(makeAsteroid(random, x, y));
  }
  const belt = sites.find((s) => s.id === 'kessler');
  for (let i = 0; i < BELT_COUNT; i += 1) {
    const a = range(random, 0, Math.PI * 2);
    const r = range(random, 40, 170);
    asteroids.push(makeAsteroid(random, belt.x + Math.cos(a) * r, belt.y + Math.sin(a) * r));
  }
  const stars = [];
  for (let i = 0; i < 340; i += 1) {
    stars.push({
      x: range(random, -WORLD_RADIUS, WORLD_RADIUS),
      y: range(random, -WORLD_RADIUS, WORLD_RADIUS),
      size: range(random, 0.6, 2.2),
      depth: range(random, 0.25, 1),
      twinkle: range(random, 0, Math.PI * 2),
    });
  }
  return {
    random,
    time: 0,
    status: 'playing',
    failReason: '',
    ship: {
      x: STATION.x + 90, y: STATION.y + 40, vx: 0, vy: 0, angle: -0.6,
      fuel: SHIP.fuelMax, hull: SHIP.hullMax, invuln: 0, thrusting: false,
    },
    sites,
    station: { ...STATION },
    asteroids,
    caches: CACHES.map((c) => ({ ...c, taken: false })),
    stars,
    cargo: { titanium: 0, obsidian: 0, ice: 0, helium: 0, salvage: 0, xeno: 0 },
    credits: 0,
    chartedCount: 0,
    score: 0,
    log: [],
    discoveries: [],
    particles: [],
    toasts: [],
    scanSite: null,
    navTarget: null,
    docked: false,
    strandedTimer: 0,
    starName: STAR_NAMES[0],
  };
}

function makeAsteroid(random, x, y) {
  const verts = [];
  const count = 7 + Math.floor(random() * 4);
  for (let i = 0; i < count; i += 1) verts.push(range(random, 0.62, 1.15));
  return {
    x, y,
    vx: range(random, -6, 6), vy: range(random, -6, 6),
    r: range(random, 9, 26), rot: range(random, 0, Math.PI * 2),
    vr: range(random, -0.25, 0.25), verts,
  };
}

/** Fresh state for a new run from the same seed (the world is rebuilt). */
export function resetWorld(world, seed) {
  const fresh = createWorld(createRandom(seed));
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
}

function log(world, text) {
  const entry = { t: world.time, text };
  world.log.unshift(entry);
  if (world.log.length > 40) world.log.length = 40;
}

function toast(world, text, color) {
  world.toasts.push({ text, color: color ?? '#ffd97a', life: 3.2 });
  if (world.toasts.length > 4) world.toasts.shift();
}

function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    world.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.5 + Math.random() * 0.7, max: 1.2, size: 1.5 + Math.random() * 2.5, color,
    });
  }
  if (world.particles.length > 320) world.particles.splice(0, world.particles.length - 320);
}

/** The nearest chartable site to the ship, or null when all are charted. */
export function nearestUncharted(world) {
  let best = null;
  let bestDist = Infinity;
  for (const site of world.sites) {
    if (site.charted) continue;
    const d = dist(world.ship.x, world.ship.y, site.x, site.y);
    if (d < bestDist) { bestDist = d; best = site; }
  }
  return best;
}

/** The site whose scan ring the ship is inside, or null. */
export function siteInRange(world) {
  for (const site of world.sites) {
    if (site.charted) continue;
    if (dist(world.ship.x, world.ship.y, site.x, site.y) < site.radius + SHIP.scanRangeExtra) return site;
  }
  return null;
}

/**
 * Advance the world one fixed step. `input` is { tx, ty, scan } — a thrust
 * vector in [-1, 1] each way and whether the scan key (or SCAN button) is held.
 * Returns a bitmask of EVENT_* flags for sounds and announcements.
 */
export function stepWorld(world, dt, input) {
  if (world.status !== 'playing') return EVENT_NONE;
  let events = EVENT_NONE;
  const ship = world.ship;
  world.time += dt;

  for (const site of world.sites) {
    site.angle += site.orbitSpeed * dt;
    site.x = Math.cos(site.angle) * site.orbitR;
    site.y = Math.sin(site.angle) * site.orbitR;
  }
  for (const a of world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.vr * dt;
    const r = Math.hypot(a.x, a.y);
    if (r > WORLD_RADIUS + 60) { a.x *= -0.96; a.y *= -0.96; }
  }

  // --- flight ---
  const mag = Math.hypot(input.tx, input.ty);
  const thrusting = mag > 0.12 && ship.fuel > 0;
  ship.thrusting = thrusting;
  if (thrusting) {
    const nx = input.tx / Math.max(1, mag);
    const ny = input.ty / Math.max(1, mag);
    const power = Math.min(1, mag);
    ship.vx += nx * SHIP.accel * power * dt;
    ship.vy += ny * SHIP.accel * power * dt;
    ship.angle = Math.atan2(ny, nx);
    ship.fuel = Math.max(0, ship.fuel - SHIP.thrustDrain * power * dt);
    if (Math.random() < 0.6) {
      world.particles.push({
        x: ship.x - Math.cos(ship.angle) * 16, y: ship.y - Math.sin(ship.angle) * 16,
        vx: -Math.cos(ship.angle) * 90 + range(Math.random, -14, 14),
        vy: -Math.sin(ship.angle) * 90 + range(Math.random, -14, 14),
        life: 0.35, max: 0.35, size: 2.5, color: '#ffb347',
      });
    }
  }
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  const fromStar = Math.hypot(ship.x, ship.y);
  if (fromStar > WORLD_RADIUS) {
    ship.x = (ship.x / fromStar) * WORLD_RADIUS;
    ship.y = (ship.y / fromStar) * WORLD_RADIUS;
    ship.vx *= -0.4;
    ship.vy *= -0.4;
    toast(world, 'Survey boundary — turn back toward Ember', '#ff9a7a');
  }
  if (ship.invuln > 0) ship.invuln -= dt;

  // --- docking: refuel and repair at Hearthgate ---
  const dockDist = dist(ship.x, ship.y, world.station.x, world.station.y);
  world.docked = dockDist < SHIP.dockRange;
  if (world.docked) {
    if (ship.fuel < SHIP.fuelMax || ship.hull < SHIP.hullMax) events |= EVENT_DOCKED;
    ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + SHIP.refuelRate * dt);
    ship.hull = Math.min(SHIP.hullMax, ship.hull + SHIP.repairRate * dt);
    if (ship.fuel >= SHIP.fuelMax - 0.5 && ship.hull >= SHIP.hullMax - 0.5) events |= EVENT_REFUEL;
  }

  // --- fuel caches ---
  for (const cache of world.caches) {
    if (cache.taken) continue;
    if (dist(ship.x, ship.y, cache.x, cache.y) < CACHE_RADIUS + SHIP.radius) {
      cache.taken = true;
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + CACHE_FUEL);
      events |= EVENT_CACHE;
      log(world, `Fuel cache recovered (+${CACHE_FUEL} fuel)`);
      toast(world, `Fuel cache +${CACHE_FUEL}`, '#7fd4ff');
      burst(world, cache.x, cache.y, '#7fd4ff', 14, 90);
    }
  }

  // --- scanning ---
  const inRange = siteInRange(world);
  if (input.scan && inRange && ship.fuel > 0) {
    world.scanSite = inRange;
    inRange.scanProgress += dt / SCAN_SECONDS;
    ship.fuel = Math.max(0, ship.fuel - SHIP.scanDrain * dt);
    if (Math.random() < 0.5) {
      const a = Math.random() * Math.PI * 2;
      world.particles.push({
        x: inRange.x + Math.cos(a) * inRange.radius, y: inRange.y + Math.sin(a) * inRange.radius,
        vx: Math.cos(a) * 24, vy: Math.sin(a) * 24,
        life: 0.4, max: 0.4, size: 2, color: inRange.color,
      });
    }
    if (inRange.scanProgress >= 1) events |= completeScan(world, inRange);
  } else {
    world.scanSite = null;
    for (const site of world.sites) {
      if (!site.charted && site !== inRange) site.scanProgress = Math.max(0, site.scanProgress - dt * 0.4);
    }
  }

  // --- collisions ---
  if (ship.invuln <= 0) {
    for (const a of world.asteroids) {
      if (dist(ship.x, ship.y, a.x, a.y) < a.r + SHIP.radius - 2) {
        ship.hull -= SHIP.hitDamage;
        ship.invuln = SHIP.invulnSeconds;
        const push = Math.atan2(ship.y - a.y, ship.x - a.x);
        ship.vx += Math.cos(push) * 190;
        ship.vy += Math.sin(push) * 190;
        events |= EVENT_HIT;
        log(world, `Hull strike — asteroid impact (-${SHIP.hitDamage} hull)`);
        toast(world, `HULL -${SHIP.hitDamage}`, '#ff7a6a');
        burst(world, ship.x, ship.y, '#ff8a6a', 18, 160);
        break;
      }
    }
    if (ship.invuln <= 0) {
      for (const site of world.sites) {
        if (dist(ship.x, ship.y, site.x, site.y) < site.radius + SHIP.radius - 4) {
          ship.hull -= SHIP.planetBumpDamage;
          ship.invuln = SHIP.invulnSeconds;
          const push = Math.atan2(ship.y - site.y, ship.x - site.x);
          ship.vx += Math.cos(push) * 150;
          ship.vy += Math.sin(push) * 150;
          events |= EVENT_HIT;
          log(world, `Grazed ${site.name} (-${SHIP.planetBumpDamage} hull)`);
          break;
        }
      }
    }
  }
  if (fromStar < 96) {
    ship.hull -= 30 * dt;
    if (Math.random() < 0.1) toast(world, 'Too close to Ember — heat damage!', '#ff7a6a');
  }

  // --- particles and toasts age ---
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.toasts.length - 1; i >= 0; i -= 1) {
    world.toasts[i].life -= dt;
    if (world.toasts[i].life <= 0) world.toasts.splice(i, 1);
  }

  // --- end states ---
  if (ship.hull <= 0) {
    ship.hull = 0;
    return finish(world, 'failed', 'Hull destroyed — the Kestrel is lost.', events | EVENT_OVER);
  }
  if (world.time >= TIME_LIMIT) {
    return finish(world, 'failed', 'Mission clock expired — the survey window closed.', events | EVENT_OVER);
  }
  if (ship.fuel <= 0 && !world.docked) {
    world.strandedTimer += dt;
    if (world.strandedTimer >= STRANDED_SECONDS) {
      return finish(world, 'failed', 'Out of fuel, adrift in the dark.', events | EVENT_OVER);
    }
  } else {
    world.strandedTimer = 0;
  }
  return events;
}

function completeScan(world, site) {
  let events = EVENT_DISCOVERY;
  site.charted = true;
  site.scanProgress = 0;
  world.chartedCount += 1;
  const res = RESOURCES[site.resource];
  world.cargo[site.resource] += site.amount;
  world.credits += site.credits;
  const entry = `${site.name} charted — ${site.amount}${res.unit} ${res.label} (+${site.credits} cr)`;
  world.discoveries.push({ t: world.time, text: entry, site: site.id });
  log(world, entry);
  toast(world, `${site.name} CHARTED  +${site.credits} cr`, '#ffd97a');
  burst(world, site.x, site.y, site.color, 26, 130);
  if (site.refuels) {
    world.ship.fuel = Math.min(SHIP.fuelMax, world.ship.fuel + 45);
    log(world, 'Helium-3 scoop topped off the tanks (+45 fuel)');
  }
  if (world.chartedCount >= SITES.length) {
    const timeBonus = Math.round((TIME_LIMIT - world.time) * 2);
    const hullBonus = Math.round(world.ship.hull * 2);
    world.score = world.credits + timeBonus + hullBonus;
    events |= finish(world, 'complete', 'All seven sites charted. The Ember Reach is mapped.', EVENT_COMPLETE);
  }
  return events;
}

function finish(world, status, reason, events) {
  world.status = status;
  world.failReason = reason;
  if (status === 'failed') {
    world.score = world.credits + world.chartedCount * 40;
  }
  log(world, reason);
  return events;
}

/** Score shown on the HUD while flying: credits plus a chart bonus. */
export function liveScore(world) {
  return world.credits + world.chartedCount * 40;
}
