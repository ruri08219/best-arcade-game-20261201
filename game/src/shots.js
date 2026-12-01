// The screenshot scenes behind ?shot=start|play|action|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (keep clear of wisps, aim at the nearest one, hold fire, chase cores when
// safe), so the frame is what a short game really looks like and the same seed always
// gives the same frame. The end scene's pilot is deliberately clumsy — it never fires
// and wanders — so a hurried player really does get caught out, as the game over shows.
import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 18;
const ACTION_SECONDS = 34;
const END_LIMIT_SECONDS = 600;

function nearestEnemy(state) {
  const player = state.player;
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    if (!e.active) continue;
    const d = Math.hypot(e.x - player.x, e.y - player.y);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

function dangerAt(state, x, y, margin) {
  for (const e of state.enemies) {
    if (!e.active) continue;
    if (Math.hypot(e.x - x, e.y - y) < e.radius + PLAYER.radius + margin) return true;
  }
  return false;
}

/** Steer away from the nearest threat while aiming at it; returns the input for one step. */
function autopilot(state, cautious, firing = true) {
  const player = state.player;
  const enemy = nearestEnemy(state);
  const move = { moveX: 0, moveY: 0, firing, mouseX: player.x, mouseY: player.y - 100 };
  if (enemy !== null) {
    move.mouseX = enemy.x;
    move.mouseY = enemy.y;
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const d = Math.hypot(dx, dy) || 1;
    // Too close: back away. Far: hold the centre and shoot. Between: strafe sideways.
    if (d < 170) {
      move.moveX = dx / d;
      move.moveY = dy / d;
    } else if (d > 320) {
      move.moveX = (FIELD.width / 2 - player.x) / 200;
      move.moveY = (FIELD.height / 2 - player.y) / 200;
    } else {
      move.moveX = -dy / d;
      move.moveY = dx / d;
    }
    // Never step into another wisp: if the chosen step is dangerous, stand still and shoot.
    const stepX = player.x + move.moveX * PLAYER.speed * 0.2;
    const stepY = player.y + move.moveY * PLAYER.speed * 0.2;
    if (dangerAt(state, stepX, stepY, cautious ? 26 : 8)) {
      move.moveX = 0;
      move.moveY = 0;
    }
  }
  const len = Math.hypot(move.moveX, move.moveY) || 1;
  move.moveX /= len;
  move.moveY /= len;
  return move;
}

/** A clumsy pilot for the end scene: it stops dead and never fires, so the wisps
 *  steering at it are certain to catch it. */
function clumsyPilot(state, t) {
  return {
    moveX: 0,
    moveY: 0,
    firing: false,
    mouseX: state.player.x,
    mouseY: state.player.y - 100,
  };
}

/**
 * Set `world` to the named scene (start, play, action or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'action' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { moveX: 0, moveY: 0, firing: false, mouseX: 640, mouseY: 300 }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    // A real fight first (the pilot shoots for 12 seconds), then it stops dead and
    // never fires again — the storm catches a hurried player, as the game over shows.
    // The loop only ends on a real game over, never on a timer.
    let over = false;
    for (let index = 0; index < END_LIMIT_SECONDS / STEP && !over; index += 1) {
      const t = index * STEP;
      const move = t < 12 ? autopilot(world.state, false) : clumsyPilot(world.state, t);
      if (world.step(STEP, move, false) & EVENT_OVER) over = true;
    }
    while (!over) {
      if (world.step(STEP, clumsyPilot(world.state, 0), false) & EVENT_OVER) over = true;
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  const seconds = name === 'action' ? ACTION_SECONDS : PLAY_SECONDS;
  if (name === 'action') {
    // Fly 20 seconds, then keep going only until the field is crowded: the frame is
    // caught mid-wave, with the storm around the drone, not after it has been cleared.
    for (let index = 0; index < 20 / STEP; index += 1) {
      if (world.step(STEP, autopilot(world.state, true), false) & EVENT_OVER) break;
    }
    for (let index = 0; index < 12 / STEP; index += 1) {
      const active = world.state.enemies.filter((e) => e.active).length;
      if (active >= 6) break;
      // Hold fire while the storm builds, so the frame is caught mid-wave.
      if (world.step(STEP, autopilot(world.state, true, false), false) & EVENT_OVER) break;
    }
  } else {
    for (let index = 0; index < seconds / STEP; index += 1) {
      if (world.step(STEP, autopilot(world.state, true), false) & EVENT_OVER) break;
    }
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
