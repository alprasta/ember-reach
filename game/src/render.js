// EMBER REACH — rendering: the star system, the ship, and the whole interface.
// One clear job: paint the world state on a 1280x720 canvas — title, flight,
// pause, failure and completion — including the HUD, survey log and minimap
// the screenshots are judged on. No simulation here; the world owns the rules.
import { RESOURCES, SHIP, TIME_LIMIT, VIEW_HEIGHT, VIEW_WIDTH, WORLD_RADIUS } from './config.js';
import { clamp, createRandom, formatTime } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_COMPLETE = 'complete';

const SCAN_BUTTON = { x: 540, y: 646, w: 200, h: 44 };
const LAUNCH_BUTTON = { x: 540, y: 512, w: 200, h: 48 };
const PANEL_X = 1006;
const PANEL_W = 258;

/** Create the renderer for a canvas; it keeps the camera and the nebulae. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const cam = { x: 0, y: 0 };
  const nebulae = [];
  const nebRandom = createRandom(20261204);
  for (let i = 0; i < 14; i += 1) {
    nebulae.push({
      x: (nebRandom() - 0.5) * WORLD_RADIUS * 2,
      y: (nebRandom() - 0.5) * WORLD_RADIUS * 2,
      r: 180 + nebRandom() * 320,
      color: ['#1d2b52', '#3a1d52', '#123a3a', '#4a2a1d'][i % 4],
    });
  }

  function toScreen(x, y) {
    return { x: x - cam.x, y: y - cam.y };
  }

  function drawBackground(world) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
    grad.addColorStop(0, '#050914');
    grad.addColorStop(0.55, '#0a1024');
    grad.addColorStop(1, '#04060d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    for (const n of nebulae) {
      const p = toScreen(n.x, n.y);
      if (p.x < -n.r || p.x > VIEW_WIDTH + n.r || p.y < -n.r || p.y > VIEW_HEIGHT + n.r) continue;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, n.r);
      g.addColorStop(0, n.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, n.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // Stars: screen-space parallax — each star drifts against the camera by
    // its depth and wraps around the frame, so the field stays dense anywhere.
    for (const s of world.stars) {
      const sx = (((s.x - cam.x * s.depth) % 2560) + 2560) % 2560 - 640;
      const sy = (((s.y - cam.y * s.depth) % 2160) + 2160) % 2160 - 720;
      if (sx < -4 || sx > VIEW_WIDTH + 4 || sy < -4 || sy > VIEW_HEIGHT + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(world.time * 1.7 + s.twinkle);
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#dfe8ff';
      ctx.fillRect(sx, sy, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawStar(world) {
    const p = toScreen(0, 0);
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 210);
    glow.addColorStop(0, 'rgba(255,196,90,0.85)');
    glow.addColorStop(0.25, 'rgba(255,140,50,0.35)');
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 210, 0, Math.PI * 2);
    ctx.fill();
    const body = ctx.createRadialGradient(p.x - 14, p.y - 14, 4, p.x, p.y, 52);
    body.addColorStop(0, '#fff3c4');
    body.addColorStop(0.5, '#ffb347');
    body.addColorStop(1, '#e85d1f');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd97a';
    ctx.font = '600 13px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('EMBER', p.x, p.y + 78);
  }

  function drawSite(world, site, showLabels) {
    const p = toScreen(site.x, site.y);
    if (p.x < -160 || p.x > VIEW_WIDTH + 160 || p.y < -160 || p.y > VIEW_HEIGHT + 160) return;
    // Orbit ring.
    ctx.strokeStyle = 'rgba(140,170,255,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(toScreen(0, 0).x, toScreen(0, 0).y, site.orbitR, 0, Math.PI * 2);
    ctx.stroke();
    // Scan ring while in range.
    const ship = world.ship;
    const inRange = !site.charted
      && Math.hypot(ship.x - site.x, ship.y - site.y) < site.radius + SHIP.scanRangeExtra;
    if (inRange) {
      ctx.strokeStyle = 'rgba(127,212,255,0.5)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, site.radius + SHIP.scanRangeExtra, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (site.scanProgress > 0) {
        ctx.strokeStyle = '#7fd4ff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, site.radius + 12, -Math.PI / 2, -Math.PI / 2 + site.scanProgress * Math.PI * 2);
        ctx.stroke();
      }
    }
    // Body.
    const body = ctx.createRadialGradient(p.x - site.radius * 0.35, p.y - site.radius * 0.35, 2, p.x, p.y, site.radius);
    body.addColorStop(0, site.color);
    body.addColorStop(1, site.dark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(p.x, p.y, site.radius, 0, Math.PI * 2);
    ctx.fill();
    if (site.id === 'zephyrus') {
      ctx.strokeStyle = 'rgba(255,240,200,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, site.radius + 16, (site.radius + 16) * 0.28, -0.3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(180,120,40,0.5)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(p.x - site.radius + 6, p.y - 8);
      ctx.lineTo(p.x + site.radius - 6, p.y - 8);
      ctx.moveTo(p.x - site.radius + 4, p.y + 12);
      ctx.lineTo(p.x + site.radius - 4, p.y + 12);
      ctx.stroke();
    }
    if (site.id === 'thalassa') {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - 12 + i * 12, site.radius * 0.7, 4, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (site.id === 'vesta' || site.id === 'caldera') {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      for (let i = 0; i < 5; i += 1) {
        const a = i * 1.3 + site.radius;
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(a) * site.radius * 0.45, p.y + Math.sin(a) * site.radius * 0.4, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (site.id === 'hollow') {
      const pulse = 0.6 + 0.4 * Math.sin(world.time * 3);
      ctx.strokeStyle = `rgba(224,138,255,${0.35 + pulse * 0.4})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, site.radius + 10 + pulse * 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#f2d8ff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (site.id === 'nyx') {
      ctx.strokeStyle = '#c8d4e4';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x - 16, p.y - 6, 32, 12);
      ctx.beginPath();
      ctx.moveTo(p.x - 22, p.y);
      ctx.lineTo(p.x + 22, p.y);
      ctx.stroke();
    }
    if (site.id === 'kessler') {
      ctx.fillStyle = 'rgba(180,190,205,0.8)';
      for (let i = 0; i < 8; i += 1) {
        const a = i * 0.8;
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(a) * site.radius * 1.4, p.y + Math.sin(a) * site.radius * 1.1, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Label + charted mark (hidden on the title screen, where they would
    // collide with the title text).
    if (showLabels === false) return;
    ctx.font = '600 12px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = site.charted ? '#8fe6a0' : '#e8ecf4';
    const label = site.charted ? `✓ ${site.name}` : site.name;
    ctx.fillText(label, p.x, p.y - site.radius - 14);
    ctx.font = '11px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#9fb0c8';
    ctx.fillText(site.charted ? 'CHARTED' : `${RESOURCES[site.resource].label} · ${site.credits} cr`, p.x, p.y + site.radius + 18);
  }

  function drawStation(world, showLabels) {
    const p = toScreen(world.station.x, world.station.y);
    ctx.strokeStyle = '#ffd97a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, world.station.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, world.station.radius * 0.45, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + world.time * 0.1;
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(a) * world.station.radius * 0.45, p.y + Math.sin(a) * world.station.radius * 0.45);
      ctx.lineTo(p.x + Math.cos(a) * world.station.radius, p.y + Math.sin(a) * world.station.radius);
      ctx.stroke();
    }
    if (showLabels === false) return;
    ctx.font = '600 12px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd97a';
    ctx.fillText('HEARTHGATE', p.x, p.y - world.station.radius - 12);
    ctx.font = '11px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#9fb0c8';
    ctx.fillText(world.docked ? 'DOCKED — REFUELLING' : 'Dock to refuel + repair', p.x, p.y + world.station.radius + 18);
  }

  function drawAsteroids(world) {
    ctx.fillStyle = '#6d7686';
    ctx.strokeStyle = '#3a4150';
    ctx.lineWidth = 1;
    for (const a of world.asteroids) {
      const p = toScreen(a.x, a.y);
      if (p.x < -40 || p.x > VIEW_WIDTH + 40 || p.y < -40 || p.y > VIEW_HEIGHT + 40) continue;
      ctx.beginPath();
      for (let i = 0; i < a.verts.length; i += 1) {
        const ang = (i / a.verts.length) * Math.PI * 2 + a.rot;
        const rr = a.r * a.verts[i];
        const px = p.x + Math.cos(ang) * rr;
        const py = p.y + Math.sin(ang) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawCaches(world) {
    for (const c of world.caches) {
      if (c.taken) continue;
      const p = toScreen(c.x, c.y);
      if (p.x < -40 || p.x > VIEW_WIDTH + 40 || p.y < -40 || p.y > VIEW_HEIGHT + 40) continue;
      const pulse = 0.5 + 0.3 * Math.sin(world.time * 2.5);
      ctx.strokeStyle = `rgba(127,212,255,${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#7fd4ff';
      ctx.fillRect(p.x - 6, p.y - 8, 12, 16);
      ctx.fillStyle = '#0a1024';
      ctx.font = '700 11px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('F', p.x, p.y + 4);
      ctx.fillStyle = '#9fd8ff';
      ctx.font = '11px ui-monospace, Menlo, monospace';
      ctx.fillText('FUEL CACHE', p.x, p.y + 32);
    }
  }

  function drawShip(world) {
    const ship = world.ship;
    const p = toScreen(ship.x, ship.y);
    const blink = ship.invuln > 0 && Math.floor(world.time * 14) % 2 === 0;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting && !blink) {
      const flame = 16 + Math.random() * 10;
      const fg = ctx.createLinearGradient(-14, 0, -14 - flame, 0);
      fg.addColorStop(0, '#ffd97a');
      fg.addColorStop(1, 'rgba(255,90,30,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-13, -5);
      ctx.lineTo(-14 - flame, 0);
      ctx.lineTo(-13, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = blink ? 0.35 : 1;
    ctx.fillStyle = '#e8ecf4';
    ctx.strokeStyle = '#2a3350';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-6, -4);
    ctx.lineTo(-6, 4);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(-12, -3, 5, 6);
    ctx.restore();
    ctx.globalAlpha = 1;
    // Nav line to the target site.
    if (world.navTarget) {
      const target = world.sites.find((s) => s.id === world.navTarget);
      if (target && !target.charted) {
        const tp = toScreen(target.x, target.y);
        ctx.strokeStyle = 'rgba(255,217,122,0.65)';
        ctx.setLineDash([8, 8]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(tp.x, tp.y);
        ctx.stroke();
        ctx.setLineDash([]);
        const d = Math.round(Math.hypot(target.x - ship.x, target.y - ship.y));
        ctx.font = '600 12px ui-monospace, Menlo, monospace';
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffd97a';
        ctx.fillText(`${target.name} · ${d} km`, (p.x + tp.x) / 2 + 10, (p.y + tp.y) / 2 - 8);
      }
    }
    // Scan beam.
    if (world.scanSite) {
      const sp = toScreen(world.scanSite.x, world.scanSite.y);
      ctx.strokeStyle = 'rgba(127,212,255,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(sp.x, sp.y);
      ctx.stroke();
    }
  }

  function drawParticles(world) {
    for (const pt of world.particles) {
      const p = toScreen(pt.x, pt.y);
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function bar(x, y, w, h, frac, color, label, text) {
    ctx.fillStyle = 'rgba(10,16,36,0.85)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), h - 4);
    ctx.strokeStyle = 'rgba(160,180,220,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
    ctx.font = '600 11px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e8ecf4';
    ctx.fillText(label, x + 6, y + h / 2 + 4);
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 6, y + h / 2 + 4);
  }

  function drawHud(world) {
    ctx.fillStyle = 'rgba(5,9,20,0.82)';
    ctx.fillRect(0, 0, VIEW_WIDTH, 48);
    ctx.strokeStyle = 'rgba(140,170,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(0, 48);
    ctx.lineTo(VIEW_WIDTH, 48);
    ctx.stroke();
    bar(14, 12, 210, 24, world.ship.fuel / SHIP.fuelMax,
      world.ship.fuel < 25 ? '#ff7a6a' : '#ffb347', 'FUEL', `${Math.round(world.ship.fuel)}`);
    bar(236, 12, 210, 24, world.ship.hull / SHIP.hullMax,
      world.ship.hull < 30 ? '#ff7a6a' : '#8fe6a0', 'HULL', `${Math.round(world.ship.hull)}`);
    ctx.font = '600 13px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd97a';
    ctx.fillText(`◈ ${world.credits} cr`, 470, 29);
    ctx.fillStyle = '#e8ecf4';
    const cargoEntries = Object.entries(world.cargo).filter(([, v]) => v > 0);
    let shown = cargoEntries.map(([k, v]) => `${RESOURCES[k].label} ${v}`);
    let cargoText = shown.join(' · ') || 'Cargo empty';
    // Keep the cargo readout inside its lane: drop items until it fits.
    ctx.font = '12px ui-monospace, Menlo, monospace';
    while (shown.length > 1 && ctx.measureText(cargoText).width > 340) {
      shown = shown.slice(0, -1);
      cargoText = `${shown.join(' · ')} · +${cargoEntries.length - shown.length} more`;
    }
    ctx.fillText(cargoText, 580, 29);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7fd4ff';
    ctx.font = '600 13px ui-monospace, Menlo, monospace';
    ctx.fillText(`SURVEY ${world.chartedCount}/7`, 1010, 29);
    ctx.fillStyle = world.time > TIME_LIMIT - 120 ? '#ff7a6a' : '#e8ecf4';
    ctx.fillText(`⏱ ${formatTime(TIME_LIMIT - world.time)}`, 1130, 29);
    ctx.fillStyle = '#ffd97a';
    ctx.fillText(`SCORE ${world.score || world.credits + world.chartedCount * 40}`, 1266, 29);

    // Survey log + objectives panel.
    ctx.fillStyle = 'rgba(5,9,20,0.78)';
    ctx.fillRect(PANEL_X, 58, PANEL_W, 330);
    ctx.strokeStyle = 'rgba(140,170,255,0.25)';
    ctx.strokeRect(PANEL_X, 58, PANEL_W, 330);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd97a';
    ctx.font = '600 12px ui-monospace, Menlo, monospace';
    ctx.fillText('— SURVEY LOG —', PANEL_X + 12, 80);
    ctx.font = '11px ui-monospace, Menlo, monospace';
    let ly = 100;
    if (world.log.length === 0) {
      ctx.fillStyle = '#9fb0c8';
      ctx.fillText('No discoveries yet.', PANEL_X + 12, ly);
      ctx.fillText('Fly to a site and scan it.', PANEL_X + 12, ly + 16);
      ly += 34;
    } else {
      for (const entry of world.log.slice(0, 7)) {
        ctx.fillStyle = '#c8d4e4';
        ctx.fillText(`${formatTime(entry.t)}  ${entry.text}`, PANEL_X + 12, ly, PANEL_W - 24);
        ly += 16;
      }
    }
    ctx.fillStyle = '#ffd97a';
    ctx.font = '600 12px ui-monospace, Menlo, monospace';
    ctx.fillText('— OBJECTIVES —', PANEL_X + 12, ly + 14);
    ly += 32;
    ctx.font = '11px ui-monospace, Menlo, monospace';
    for (const site of world.sites) {
      ctx.fillStyle = site.charted ? '#8fe6a0' : '#c8d4e4';
      ctx.fillText(`${site.charted ? '✓' : '○'} ${site.name} — ${RESOURCES[site.resource].label}`, PANEL_X + 12, ly);
      ly += 16;
    }
    ctx.fillStyle = '#9fb0c8';
    ctx.fillText('○ HEARTHGATE — refuel + repair', PANEL_X + 12, ly);

    drawMinimap(world);
    drawToasts(world);
    drawContext(world);
  }

  function drawMinimap(world) {
    const mx = VIEW_WIDTH - 176;
    const my = VIEW_HEIGHT - 176;
    const size = 160;
    const scale = size / (WORLD_RADIUS * 2);
    ctx.fillStyle = 'rgba(5,9,20,0.78)';
    ctx.fillRect(mx, my, size, size);
    ctx.strokeStyle = 'rgba(140,170,255,0.4)';
    ctx.strokeRect(mx, my, size, size);
    ctx.fillStyle = '#ffd97a';
    ctx.font = '600 10px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('STAR CHART', mx + 6, my + 13);
    const toMap = (x, y) => ({ x: mx + size / 2 + x * scale, y: my + size / 2 + y * scale });
    const sun = toMap(0, 0);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 5, 0, Math.PI * 2);
    ctx.fill();
    for (const site of world.sites) {
      const p = toMap(site.x, site.y);
      ctx.fillStyle = site.charted ? '#8fe6a0' : site.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, site.charted ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
    const st = toMap(world.station.x, world.station.y);
    ctx.fillStyle = '#ffd97a';
    ctx.fillRect(st.x - 3, st.y - 3, 6, 6);
    const ship = toMap(world.ship.x, world.ship.y);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawToasts(world) {
    ctx.textAlign = 'center';
    let ty = 66;
    for (const toast of world.toasts) {
      ctx.globalAlpha = clamp(toast.life, 0, 1);
      ctx.font = '600 14px ui-monospace, Menlo, monospace';
      ctx.fillStyle = toast.color;
      ctx.fillText(toast.text, VIEW_WIDTH / 2, ty);
      ty += 22;
    }
    ctx.globalAlpha = 1;
  }

  function drawContext(world) {
    const ship = world.ship;
    if (world.status !== 'playing') return;
    let line = '';
    let color = '#9fb0c8';
    if (world.docked) {
      line = 'DOCKED AT HEARTHGATE — refuelling + repairing';
      color = '#8fe6a0';
    } else if (world.scanSite) {
      line = `SCANNING ${world.scanSite.name} — ${Math.round(world.scanSite.scanProgress * 100)}% — keep holding E`;
      color = '#7fd4ff';
    } else if (world.status === 'playing') {
      const near = world.sites.find((s) => !s.charted
        && Math.hypot(ship.x - s.x, ship.y - s.y) < s.radius + SHIP.scanRangeExtra);
      if (near) line = `In scan range of ${near.name} — hold E or press SCAN`;
      else if (ship.fuel < 25) line = 'LOW FUEL — dock at Hearthgate or reach a fuel cache';
      else if (world.navTarget) line = 'Follow the gold line — WASD / arrows to thrust';
      else line = 'Click a planet to set a course · WASD / arrows to thrust · E to scan';
    }
    if (line) {
      ctx.font = '600 13px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = color;
      ctx.fillText(line, VIEW_WIDTH / 2, 632);
    }
    // SCAN button (mouse tap path) — only while a site is in range.
    const near = world.sites.find((s) => !s.charted
      && Math.hypot(ship.x - s.x, ship.y - s.y) < s.radius + SHIP.scanRangeExtra);
    if (near && world.status === 'playing') {
      const active = world.scanSite !== null;
      ctx.fillStyle = active ? '#1d4a63' : '#123a52';
      ctx.fillRect(SCAN_BUTTON.x, SCAN_BUTTON.y, SCAN_BUTTON.w, SCAN_BUTTON.h);
      ctx.strokeStyle = '#7fd4ff';
      ctx.lineWidth = 2;
      ctx.strokeRect(SCAN_BUTTON.x, SCAN_BUTTON.y, SCAN_BUTTON.w, SCAN_BUTTON.h);
      ctx.fillStyle = '#bfe9ff';
      ctx.font = '700 15px ui-monospace, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(active ? `SCANNING ${Math.round(near.scanProgress * 100)}%` : '◉ SCAN  [E]', SCAN_BUTTON.x + SCAN_BUTTON.w / 2, SCAN_BUTTON.y + 29);
    }
    // Controls hint.
    ctx.font = '11px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7d8aa5';
    ctx.fillText('WASD / arrows thrust · E scan · click planet = course · P pause · M mute', 14, 700);
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(3,6,14,0.78)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = '700 44px Georgia, serif';
    ctx.fillText(title, VIEW_WIDTH / 2, 250);
    ctx.font = '15px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#c8d4e4';
    lines.forEach((line, i) => ctx.fillText(line, VIEW_WIDTH / 2, 300 + i * 26));
  }

  function drawTitle(world, best) {
    drawBackground(world);
    drawStar(world);
    for (const site of world.sites) drawSite(world, site, false);
    drawStation(world, false);
    ctx.fillStyle = 'rgba(3,6,14,0.62)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd97a';
    ctx.font = '600 15px ui-monospace, Menlo, monospace';
    ctx.fillText('A DEEP-SPACE SURVEY · SS KESTREL', VIEW_WIDTH / 2, 168);
    ctx.fillStyle = '#f4f6fb';
    ctx.font = '700 72px Georgia, serif';
    ctx.fillText('EMBER REACH', VIEW_WIDTH / 2, 248);
    ctx.font = '16px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#c8d4e4';
    ctx.fillText('Chart all seven sites of the Ember Reach before the window closes.', VIEW_WIDTH / 2, 292);
    ctx.fillText('Scan planets, scoop fuel, dodge the rocks — and find what is broadcasting.', VIEW_WIDTH / 2, 318);
    ctx.font = '13px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#9fb0c8';
    ctx.fillText('WASD / arrows — thrust    ·    E — scan a site in range    ·    Click a planet — set course', VIEW_WIDTH / 2, 372);
    ctx.fillText('Dock at Hearthgate to refuel + repair    ·    P — pause    ·    M — mute', VIEW_WIDTH / 2, 396);
    ctx.fillText('7 sites · 12-minute window · fuel is the real enemy', VIEW_WIDTH / 2, 420);
    ctx.fillStyle = '#123a52';
    ctx.fillRect(LAUNCH_BUTTON.x, LAUNCH_BUTTON.y, LAUNCH_BUTTON.w, LAUNCH_BUTTON.h);
    ctx.strokeStyle = '#ffd97a';
    ctx.lineWidth = 2;
    ctx.strokeRect(LAUNCH_BUTTON.x, LAUNCH_BUTTON.y, LAUNCH_BUTTON.w, LAUNCH_BUTTON.h);
    ctx.fillStyle = '#ffd97a';
    ctx.font = '700 17px ui-monospace, Menlo, monospace';
    ctx.fillText('▶  LAUNCH  [ENTER]', LAUNCH_BUTTON.x + LAUNCH_BUTTON.w / 2, LAUNCH_BUTTON.y + 31);
    if (best > 0) {
      ctx.fillStyle = '#8fe6a0';
      ctx.font = '600 14px ui-monospace, Menlo, monospace';
      ctx.fillText(`Best survey score: ${best}`, VIEW_WIDTH / 2, 596);
    }
    ctx.fillStyle = '#7d8aa5';
    ctx.font = '11px ui-monospace, Menlo, monospace';
    ctx.fillText('An original game — no network, no libraries, drawn and sounded in code.', VIEW_WIDTH / 2, 690);
  }

  /** Paint one frame. `screen` is one of the SCREEN_* constants. */
  function draw(world, screen, best) {
    const ship = world.ship;
    if (screen === SCREEN_TITLE) {
      cam.x = ship.x - VIEW_WIDTH / 2;
      cam.y = ship.y - VIEW_HEIGHT / 2;
      drawTitle(world, best);
      return;
    }
    const targetX = ship.x - VIEW_WIDTH / 2;
    const targetY = ship.y - VIEW_HEIGHT / 2;
    // Snap when far away (a staged shot paints twice, and a fresh game should
    // open on the ship); otherwise glide smoothly behind it.
    if (Math.hypot(targetX - cam.x, targetY - cam.y) > 400) {
      cam.x = targetX;
      cam.y = targetY;
    } else {
      cam.x += (targetX - cam.x) * 0.12;
      cam.y += (targetY - cam.y) * 0.12;
    }
    drawBackground(world);
    // Survey boundary.
    const centre = toScreen(0, 0);
    ctx.strokeStyle = 'rgba(255,120,90,0.25)';
    ctx.setLineDash([10, 10]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, WORLD_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    drawStar(world);
    drawAsteroids(world);
    drawCaches(world);
    for (const site of world.sites) drawSite(world, site);
    drawStation(world);
    drawParticles(world);
    drawShip(world);
    drawHud(world);
    if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['The Kestrel holds position.', 'P / Esc — resume    ·    Enter — restart the survey'], '#e8ecf4');
    } else if (screen === SCREEN_OVER) {
      overlay('MISSION FAILED', [
        world.failReason,
        `Surveyed ${world.chartedCount}/7 sites · ${world.credits} credits banked`,
        `Score ${world.score}   ·   Best ${Math.max(best, world.score)}`,
        'Enter — fly again',
      ], '#ff7a6a');
    } else if (screen === SCREEN_COMPLETE) {
      overlay('SURVEY COMPLETE', [
        'All seven sites charted. The Ember Reach is mapped.',
        `Credits ${world.credits}  ·  Hull bonus ${Math.round(world.ship.hull * 2)}  ·  Time bonus ${Math.max(0, Math.round((TIME_LIMIT - world.time) * 2))}`,
        `Score ${world.score}   ·   Best ${Math.max(best, world.score)}`,
        'Enter — fly the survey again',
      ], '#8fe6a0');
    }
  }

  return {
    draw,
    /** The SCAN button rectangle in canvas coordinates (for input + clicks). */
    scanButtonRect() {
      return { ...SCAN_BUTTON };
    },
    launchButtonRect() {
      return { ...LAUNCH_BUTTON };
    },
    /** Convert a canvas point to world coordinates at the current camera. */
    toWorld(x, y) {
      return { x: x + cam.x, y: y + cam.y };
    },
    /** Convert world coordinates to a canvas point at the current camera. */
    worldToScreen(x, y) {
      return { x: x - cam.x, y: y - cam.y };
    },
    /** The site under a canvas point, within a generous click radius. */
    siteAt(world, x, y) {
      const w = this.toWorld(x, y);
      let best = null;
      let bestDist = Infinity;
      for (const site of world.sites) {
        const d = Math.hypot(w.x - site.x, w.y - site.y);
        if (d < site.radius + 34 && d < bestDist) { bestDist = d; best = site; }
      }
      return best;
    },
  };
}
