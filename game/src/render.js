// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The starfield and nebula are painted once onto an offscreen canvas at boot, so
// a frame costs no gradients. Canvas shapes and text for the HUD and the panels; text
// that holds a number is rebuilt only when the number changes, so a frame allocates nothing.
import { FIELD, FONT, LIVES, PALETTE, WISP } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 880, top: 150, line: 34, bottom: 76 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas, random) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const multLabel = cachedLabel('x');

  // --- the backdrop, painted once: nebula blobs over deep space, then stars ---
  const backdrop = document.createElement('canvas');
  backdrop.width = FIELD.width;
  backdrop.height = FIELD.height;
  {
    const b = backdrop.getContext('2d');
    const sky = b.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.voidA);
    sky.addColorStop(1, PALETTE.voidB);
    b.fillStyle = sky;
    b.fillRect(0, 0, FIELD.width, FIELD.height);
    const blobs = [
      [300, 180, 260, 'rgba(55, 242, 226, 0.10)'],
      [980, 520, 300, 'rgba(196, 77, 255, 0.10)'],
      [1050, 140, 200, 'rgba(255, 122, 60, 0.08)'],
      [180, 560, 220, 'rgba(255, 77, 109, 0.07)'],
    ];
    for (const [x, y, r, color] of blobs) {
      const g = b.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      b.fillStyle = g;
      b.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 150; i += 1) {
      const x = random() * FIELD.width;
      const y = random() * FIELD.height;
      const size = random() < 0.85 ? 1 : 2;
      b.fillStyle = random() < 0.8 ? PALETTE.star : '#ffe66d';
      b.globalAlpha = 0.35 + random() * 0.6;
      b.fillRect(x, y, size, size);
    }
    b.globalAlpha = 1;
    // A faint grid, so motion across the void reads at a glance.
    b.strokeStyle = PALETTE.grid;
    b.globalAlpha = 0.5;
    b.lineWidth = 1;
    for (let x = 80; x < FIELD.width; x += 80) {
      b.beginPath();
      b.moveTo(x, 0);
      b.lineTo(x, FIELD.height);
      b.stroke();
    }
    for (let y = 80; y < FIELD.height; y += 80) {
      b.beginPath();
      b.moveTo(0, y);
      b.lineTo(FIELD.width, y);
      b.stroke();
    }
    b.globalAlpha = 1;
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function glowCircle(x, y, radius, color, alpha) {
    const g = context.createRadialGradient(x, y, 0, x, y, radius * 2.2);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    context.globalAlpha = alpha;
    context.fillStyle = g;
    context.beginPath();
    context.arc(x, y, radius * 2.2, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
  }

  function drawField(state, elapsed) {
    context.drawImage(backdrop, 0, 0);

    for (const c of state.cores) {
      if (!c.active) continue;
      const blink = 0.65 + 0.35 * Math.sin(elapsed * 6 + c.x);
      context.save();
      context.translate(c.x, c.y);
      context.rotate(elapsed * 2);
      context.globalAlpha = blink;
      context.fillStyle = PALETTE.core;
      context.beginPath();
      context.moveTo(0, -11);
      context.lineTo(8, 0);
      context.lineTo(0, 11);
      context.lineTo(-8, 0);
      context.closePath();
      context.fill();
      context.restore();
      context.globalAlpha = 1;
    }

    for (const e of state.enemies) {
      if (!e.active) continue;
      const spec = WISP[e.kind];
      glowCircle(e.x, e.y, e.radius, spec.color, 0.35);
      context.fillStyle = spec.color;
      if (e.kind === 'dart') {
        context.save();
        context.translate(e.x, e.y);
        context.rotate(e.wobble);
        context.beginPath();
        context.moveTo(0, -e.radius - 4);
        context.lineTo(e.radius, 0);
        context.lineTo(0, e.radius + 4);
        context.lineTo(-e.radius, 0);
        context.closePath();
        context.fill();
        context.restore();
      } else {
        context.beginPath();
        context.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
        context.fill();
        if (e.kind === 'bulwark') {
          context.strokeStyle = '#ffffff';
          context.lineWidth = 2;
          context.beginPath();
          context.arc(e.x, e.y, e.radius - 6, 0, Math.PI * 2);
          context.stroke();
        }
      }
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(e.x, e.y, Math.max(3, e.radius * 0.3), 0, Math.PI * 2);
      context.fill();
      if (e.hp > 1) {
        context.fillStyle = '#ffffff';
        context.fillRect(e.x - 14, e.y - e.radius - 12, 28 * (e.hp / 3), 4);
      }
    }

    for (const b of state.bullets) {
      if (!b.active) continue;
      context.strokeStyle = PALETTE.bullet;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(b.x - b.vx * 0.014, b.y - b.vy * 0.014);
      context.lineTo(b.x, b.y);
      context.stroke();
    }

    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life * 2);
      context.fillStyle = p.color;
      context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    context.globalAlpha = 1;

    const player = state.player;
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      glowCircle(player.x, player.y, PLAYER_RADIUS_GLOW, PALETTE.player, 0.4);
      context.save();
      context.translate(player.x, player.y);
      context.rotate(player.angle);
      context.fillStyle = PALETTE.player;
      context.beginPath();
      context.moveTo(18, 0);
      context.lineTo(-12, -12);
      context.lineTo(-6, 0);
      context.lineTo(-12, 12);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.playerCore;
      context.beginPath();
      context.arc(2, 0, 5, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }

    for (const p of state.popups) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, Math.min(1, p.life));
      text(p.text, p.x, p.y, 20, p.color, 'center');
    }
    context.globalAlpha = 1;
  }

  function drawHeart(x, y, size, filled) {
    context.fillStyle = filled ? '#ff5a7a' : 'rgba(255, 90, 122, 0.25)';
    context.beginPath();
    context.moveTo(x, y + size * 0.35);
    context.bezierCurveTo(x, y, x - size * 0.5, y - size * 0.1, x - size * 0.5, y + size * 0.2);
    context.bezierCurveTo(x - size * 0.5, y + size * 0.55, x, y + size * 0.75, x, y + size * 0.95);
    context.bezierCurveTo(x, y + size * 0.75, x + size * 0.5, y + size * 0.55, x + size * 0.5, y + size * 0.2);
    context.bezierCurveTo(x + size * 0.5, y - size * 0.1, x, y, x, y + size * 0.35);
    context.fill();
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    // Score dead centre at the top; the wave at the left; lives as hearts in the corner.
    text(scoreLabel(state.score), FIELD.width / 2, 16, 30, PALETTE.text, 'center');
    if (state.multiplier > 1) {
      text(`MULTIPLIER ${multLabel(state.multiplier)}`, FIELD.width / 2, 50, 18, '#37f2e2', 'center');
    }
    text(waveLabel(state.wave), 24, 16, 26, PALETTE.text, 'left');
    text('LIVES', FIELD.width - 24 - LIVES * 30, 20, 20, PALETTE.muted, 'right');
    for (let life = 0; life < LIVES; life += 1) {
      drawHeart(FIELD.width - 24 - (LIVES - 1 - life) * 30, 44, 22, life < state.lives);
    }
    if (state.bannerTimer > 0) {
      context.globalAlpha = Math.min(1, state.bannerTimer);
      text(state.bannerText, FIELD.width / 2, 300, 56, '#37f2e2', 'center');
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(5, 6, 15, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.core, 'center');
  }

  const TITLE_LINES = [
    'Shoot the wisps. Bank their cores. Never let one touch you.',
    'A wisp that brushes past pays a NEAR MISS bonus — fly brave, score big.',
    'Move with WASD or arrows · aim with the mouse.',
    'Hold Space or click to fire · P pauses · R restarts · M mutes',
    '',
  ];
  const PAUSED_LINES = ['The storm waits for you.'];
  const OVER_LINES = ['', '', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state, state.elapsed);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('LUMEN DRIFT', TITLE_LINES, 'Press Space or click to launch');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = state.lastDeathCause ? `Taken down by ${state.lastDeathCause}.` : '';
      OVER_LINES[2] = `Reached wave ${state.wave} · ${state.kills} wisps destroyed`;
      OVER_LINES[3] = bestLabel(best);
      drawPanel('GAME OVER', OVER_LINES, 'Press R or click to fly again');
    }
    if (muted) text('MUTED', FIELD.width - 24, FIELD.height - 34, 16, PALETTE.muted, 'right');
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** Convert a point in canvas CSS pixels to playfield coordinates. */
    toField(clientX, clientY) {
      const ratio = window.devicePixelRatio || 1;
      return {
        x: (clientX * ratio - view.x) / view.scale,
        y: (clientY * ratio - view.y) / view.scale,
      };
    },
  };
}

const PLAYER_RADIUS_GLOW = 14;
