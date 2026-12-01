// The game's rules and state, with no drawing and no browser in it: the salvage drone,
// its bullets, the wisp waves, the cores they drop, the near-miss gamble and the score.
// step() advances one fixed step and returns what happened as bit flags, so the caller
// can react without the world knowing about screens or sound. Nothing here allocates
// after createWorld returns.
//
// The one rule: shoot the wisps, bank their cores, and never let one touch you —
// a wisp that brushes past without touching pays a near-miss bonus, so the brave
// pilot who threads the storm scores more than the cautious one.
import { FIELD, LIVES, PLAYER, POOL, SCORE, WAVE, WISP } from './config.js';

export const KIND_EMBER = 'ember';
export const KIND_DART = 'dart';
export const KIND_BULWARK = 'bulwark';

export const EVENT_HIT = 1;
export const EVENT_KILL = 2;
export const EVENT_PICKUP = 4;
export const EVENT_NEARMISS = 8;
export const EVENT_WAVE = 16;
export const EVENT_OVER = 32;

const KIND_NAMES = { ember: 'an Ember Wisp', dart: 'a Dart Wisp', bulwark: 'a Bulwark Wisp' };

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2,
    y: FIELD.height / 2,
    angle: -Math.PI / 2,
    invulnerable: 0,
    fireTimer: 0,
  };
  const bullets = [];
  const enemies = [];
  const cores = [];
  const particles = [];
  const popups = [];
  for (let i = 0; i < POOL.bullets; i += 1) bullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0 });
  for (let i = 0; i < POOL.enemies; i += 1) {
    enemies.push({ active: false, kind: KIND_EMBER, x: 0, y: 0, vx: 0, vy: 0, hp: 1, radius: 16, speed: 95, wobble: 0, wobbleSpeed: 0, grazed: false, grazePending: false });
  }
  for (let i = 0; i < POOL.cores; i += 1) cores.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  for (let i = 0; i < POOL.particles; i += 1) particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, color: '#fff', size: 3 });
  for (let i = 0; i < POOL.popups; i += 1) popups.push({ active: false, x: 0, y: 0, text: '', color: '#fff', life: 0 });

  const state = {
    player, bullets, enemies, cores, particles, popups,
    score: 0, lives: LIVES, wave: 1, multiplier: 1, kills: 0,
    elapsed: 0, bannerTimer: 0, bannerText: '', lastDeathCause: '',
    waveQueue: [], spawnTimer: 0,
  };

  function free(pool) {
    for (let i = 0; i < pool.length; i += 1) if (!pool[i].active) return pool[i];
    return null;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const p = free(particles);
      if (p === null) return;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v;
      p.life = 0.5 + random() * 0.4;
      p.color = color;
      p.size = 2 + random() * 3;
    }
  }

  function popup(x, y, text, color) {
    const p = free(popups);
    if (p === null) return;
    p.active = true;
    p.x = x;
    p.y = y;
    p.text = text;
    p.color = color;
    p.life = 1.1;
  }

  function buildWaveQueue(wave) {
    const count = WAVE.baseCount + WAVE.perWave * (wave - 1);
    const queue = [];
    for (let i = 0; i < count; i += 1) {
      const roll = random();
      if (wave >= WAVE.bulwarkFromWave && roll < 0.15) queue.push(KIND_BULWARK);
      else if (wave >= WAVE.dartFromWave && roll < 0.45) queue.push(KIND_DART);
      else queue.push(KIND_EMBER);
    }
    // Shuffle so the wave never arrives in a predictable order.
    for (let i = queue.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      const tmp = queue[i];
      queue[i] = queue[j];
      queue[j] = tmp;
    }
    return queue;
  }

  function spawnInterval() {
    return Math.max(WAVE.minSpawnInterval, WAVE.spawnInterval * WAVE.spawnIntervalScale ** (state.wave - 1));
  }

  function spawnWisp(kind) {
    const e = free(enemies);
    if (e === null) return;
    const spec = WISP[kind];
    // Enter from a random edge, outside the field, so nothing pops in on top of the player.
    const edge = Math.floor(random() * 4);
    if (edge === 0) { e.x = random() * FIELD.width; e.y = -spec.radius - 4; }
    else if (edge === 1) { e.x = FIELD.width + spec.radius + 4; e.y = random() * FIELD.height; }
    else if (edge === 2) { e.x = random() * FIELD.width; e.y = FIELD.height + spec.radius + 4; }
    else { e.x = -spec.radius - 4; e.y = random() * FIELD.height; }
    e.active = true;
    e.kind = kind;
    e.hp = spec.hp;
    e.radius = spec.radius;
    e.speed = spec.speed + WAVE.speedPerWave * (state.wave - 1) + random() * 20;
    e.vx = 0;
    e.vy = 0;
    e.wobble = random() * Math.PI * 2;
    e.wobbleSpeed = kind === KIND_DART ? 3.2 + random() * 1.5 : 1.1 + random() * 0.8;
    e.grazed = false;
    e.grazePending = false;
  }

  function dropCore(x, y) {
    const c = free(cores);
    if (c === null) return;
    c.active = true;
    c.x = x;
    c.y = y;
    c.vx = (random() - 0.5) * 60;
    c.vy = (random() - 0.5) * 60;
    c.life = 9;
  }

  function fireBullet() {
    const b = free(bullets);
    if (b === null) return;
    const nose = PLAYER.radius + 6;
    b.active = true;
    b.x = player.x + Math.cos(player.angle) * nose;
    b.y = player.y + Math.sin(player.angle) * nose;
    b.vx = Math.cos(player.angle) * PLAYER.bulletSpeed;
    b.vy = Math.sin(player.angle) * PLAYER.bulletSpeed;
  }

  function killWisp(e, events) {
    e.active = false;
    const spec = WISP[e.kind];
    state.kills += 1;
    const gained = spec.points * state.multiplier;
    state.score += gained;
    state.multiplier = Math.min(SCORE.maxMultiplier, state.multiplier + 1);
    burst(e.x, e.y, spec.color, e.kind === KIND_BULWARK ? 22 : 12, 220);
    popup(e.x, e.y - 10, `+${gained}`, '#ffe66d');
    if (random() < 0.55) dropCore(e.x, e.y);
    return events | EVENT_KILL;
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2;
    player.angle = -Math.PI / 2;
    player.invulnerable = 0;
    player.fireTimer = 0;
    for (const b of bullets) b.active = false;
    for (const e of enemies) e.active = false;
    for (const c of cores) c.active = false;
    for (const p of particles) p.active = false;
    for (const p of popups) p.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.multiplier = 1;
    state.kills = 0;
    state.elapsed = 0;
    state.lastDeathCause = '';
    state.waveQueue = buildWaveQueue(1);
    state.spawnTimer = 0.4;
    state.bannerTimer = WAVE.bannerSeconds;
    state.bannerText = 'WAVE 1';
  }

  /**
   * One fixed step. `input` is {moveX, moveY, firing, mouseX, mouseY}. With `harmless`
   * set (the title screen's backdrop) wisps drift but nothing touches the player and
   * nothing scores.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.elapsed += dt;

    if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);

    // --- the drone: move, aim at the mouse, fire while held ---
    const len = Math.hypot(input.moveX, input.moveY) || 1;
    player.x = Math.min(FIELD.width - PLAYER.radius, Math.max(PLAYER.radius, player.x + (input.moveX / len) * PLAYER.speed * dt));
    player.y = Math.min(FIELD.height - PLAYER.radius, Math.max(PLAYER.radius, player.y + (input.moveY / len) * PLAYER.speed * dt));
    player.angle = Math.atan2(input.mouseY - player.y, input.mouseX - player.x);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    player.fireTimer -= dt;
    if (input.firing && player.fireTimer <= 0 && !harmless) {
      fireBullet();
      player.fireTimer = PLAYER.fireInterval;
    }

    // --- waves: feed the queue, then open the next wave when the field is clear ---
    if (!harmless) {
      if (state.waveQueue.length > 0) {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0) {
          spawnWisp(state.waveQueue.shift());
          state.spawnTimer += spawnInterval();
        }
      } else if (!enemies.some((e) => e.active)) {
        state.wave += 1;
        state.waveQueue = buildWaveQueue(state.wave);
        state.spawnTimer = 0.6;
        state.bannerTimer = WAVE.bannerSeconds;
        state.bannerText = `WAVE ${state.wave}`;
        events |= EVENT_WAVE;
      }
    } else if (state.waveQueue.length === 0 && !enemies.some((e) => e.active)) {
      state.waveQueue = buildWaveQueue(1);
    }

    // --- bullets ---
    for (const b of bullets) {
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) b.active = false;
    }

    // --- wisps: steer at the drone with a wobble, graze, collide, die to bullets ---
    for (const e of enemies) {
      if (!e.active) continue;
      e.wobble += e.wobbleSpeed * dt;
      const dx = player.x - e.x;
      const dy = player.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      const wobbleAmp = e.kind === KIND_DART ? 0.9 : 0.35;
      const wx = (-dy / d) * Math.sin(e.wobble) * wobbleAmp;
      const wy = (dx / d) * Math.sin(e.wobble) * wobbleAmp;
      e.x += ((dx / d) + wx) * e.speed * dt;
      e.y += ((dy / d) + wy) * e.speed * dt;
      if (e.x < -80 || e.x > FIELD.width + 80 || e.y < -80 || e.y > FIELD.height + 80) {
        // A wisp that wandered off the field is gone; it never scores.
        e.active = false;
        continue;
      }

      if (!harmless) {
        // Near miss: brushed past close enough to feel, then cleared away.
        if (!e.grazed && d < SCORE.nearMissRadius + e.radius) {
          e.grazed = true;
          e.grazePending = true;
        } else if (e.grazePending && d > SCORE.nearMissClearRadius) {
          e.grazePending = false;
          const gained = SCORE.nearMissPoints * state.multiplier;
          state.score += gained;
          popup(player.x, player.y - 34, `NEAR MISS +${gained}`, '#37f2e2');
          events |= EVENT_NEARMISS;
        }

        // Bullets kill first, so a shot landing the same frame as a touch still counts.
        for (const b of bullets) {
          if (!b.active) continue;
          if (dist2(b.x, b.y, e.x, e.y) < (e.radius + PLAYER.bulletRadius) ** 2) {
            b.active = false;
            e.hp -= 1;
            burst(b.x, b.y, '#ffe66d', 3, 120);
            if (e.hp <= 0) {
              events = killWisp(e, events);
              break;
            }
          }
        }
        if (!e.active) continue;

        // A touch costs a life and resets the multiplier — and says exactly what did it.
        if (player.invulnerable === 0 && dist2(e.x, e.y, player.x, player.y) < (e.radius + PLAYER.radius - 4) ** 2) {
          e.active = false;
          burst(player.x, player.y, WISP[e.kind].color, 26, 300);
          state.lives -= 1;
          state.multiplier = 1;
          state.lastDeathCause = KIND_NAMES[e.kind];
          player.invulnerable = PLAYER.invulnerable;
          events |= EVENT_HIT;
          if (state.lives === 0) {
            events |= EVENT_OVER;
            return events;
          }
        }
      }
    }

    // --- cores: drift, drift toward a near drone, bank on touch ---
    for (const c of cores) {
      if (!c.active) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.active = false;
        continue;
      }
      const dx = player.x - c.x;
      const dy = player.y - c.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 140) {
        c.vx += (dx / d) * 520 * dt;
        c.vy += (dy / d) * 520 * dt;
      }
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vx *= 0.98;
      c.vy *= 0.98;
      if (!harmless && d < PLAYER.radius + 16) {
        c.active = false;
        const gained = SCORE.corePoints * state.multiplier;
        state.score += gained;
        popup(c.x, c.y - 8, `CORE +${gained}`, '#ffc93c');
        burst(c.x, c.y, '#ffc93c', 6, 140);
        events |= EVENT_PICKUP;
      }
    }

    // --- particles and popups fade on their own ---
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
    }
    for (const p of popups) {
      if (!p.active) continue;
      p.life -= dt;
      p.y -= 28 * dt;
      if (p.life <= 0) p.active = false;
    }

    return events;
  }

  reset();
  return { state, reset, step };
}
