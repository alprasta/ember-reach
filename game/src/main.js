// EMBER REACH — boot and the one loop.
// Input is read every frame, the world advances in fixed 1/60 s steps, and the
// renderer paints what is there. Four screens: title, play, paused, and the two
// end screens. ?seed=N fixes the system. ?shot=start|play|survey|complete (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_CACHE, EVENT_COMPLETE, EVENT_DISCOVERY, EVENT_DOCKED, EVENT_HIT, EVENT_OVER,
  createWorld, resetWorld, stepWorld,
} from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createAudio } from './audio.js';
import {
  SCREEN_COMPLETE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE,
  createRenderer,
} from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, onAction);
  let screen = SCREEN_TITLE;
  let best = readBest();
  // Test hook (also handy for debugging): the live world, screen and renderer.
  window.__ember = {
    world,
    renderer,
    get screen() { return screen; },
    get best() { return best; },
  };
  let accumulator = 0;
  let last = performance.now();
  let dockSoundAt = 0;
  let scanTickAt = 0;

  function announce(message) {
    status.textContent = message;
  }

  function onAction(action) {
    audio.unlock();
    if (action === ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
      return;
    }
    if (action === ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (action === ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_OVER || screen === SCREEN_COMPLETE) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      return;
    }
    if (action === ACTION_SCAN && screen === SCREEN_PLAY) {
      // A tap on the SCAN button counts as a scan pulse for one step.
      audio.scanTick();
    }
  }

  function startGame() {
    resetWorld(world, seed);
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.click();
    announce('Playing. Chart all seven sites before the window closes.');
  }

  function endGame() {
    if (world.status === 'complete') {
      screen = SCREEN_COMPLETE;
      audio.complete();
      announce(`Survey complete. Score ${world.score}.`);
    } else {
      screen = SCREEN_OVER;
      audio.fail();
      announce(`Mission failed. ${world.failReason} Score ${world.score}.`);
    }
    if (world.score > best) {
      best = world.score;
      saveBest(best);
    }
  }

  function handleEvents(events) {
    if (events & EVENT_DISCOVERY) audio.discovery();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_CACHE) audio.cache();
    if (events & EVENT_COMPLETE) audio.complete();
    if (events & (EVENT_OVER | EVENT_COMPLETE)) endGame();
    if (events & EVENT_DOCKED && world.time - dockSoundAt > 1.2) {
      dockSoundAt = world.time;
      audio.dock();
    }
    if (world.scanSite && world.time - scanTickAt > 0.45) {
      scanTickAt = world.time;
      audio.scanTick();
    }
  }

  canvas.addEventListener('click', (event) => {
    audio.unlock();
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    if (screen === SCREEN_TITLE) {
      const launch = renderer.launchButtonRect();
      if (x >= launch.x && x <= launch.x + launch.w && y >= launch.y && y <= launch.y + launch.h) {
        startGame();
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const scan = renderer.scanButtonRect();
    if (x >= scan.x && x <= scan.x + scan.w && y >= scan.y && y <= scan.y + scan.h) return;
    const site = renderer.siteAt(world, x, y);
    if (site) {
      world.navTarget = site.charted ? null : site.id;
      audio.click();
      announce(site.charted
        ? `${site.name} already charted.`
        : `Course set: ${site.name}. ${site.blurb}`);
    }
  });

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    if (screen === SCREEN_PLAY) {
      const inputState = input.read();
      input.setScanButton(renderer.scanButtonRect());
      audio.setThrust(inputState.tx !== 0 || inputState.ty !== 0 ? 1 : 0);
      accumulator += elapsed;
      while (accumulator >= STEP) {
        const events = stepWorld(world, STEP, inputState);
        handleEvents(events);
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else {
      audio.setThrust(0);
      accumulator = 0;
    }
    renderer.draw(world, screen, best);
  }

  announce('Ember Reach. Press Enter or click Launch to fly.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
