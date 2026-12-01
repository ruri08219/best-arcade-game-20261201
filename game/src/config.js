// LUMEN DRIFT — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 14,
  speed: 430,
  /** Seconds of mercy after a hit, while the drone blinks. */
  invulnerable: 2,
  fireInterval: 0.16,
  bulletSpeed: 820,
  bulletRadius: 5,
};

export const LIVES = 3;

/** Enemy kinds. Each kind is a wisp of the storm with its own speed, size and value. */
export const WISP = {
  ember: { radius: 16, speed: 95, hp: 1, points: 50, color: '#ff7a3c' },
  dart: { radius: 12, speed: 210, hp: 1, points: 100, color: '#ff4d6d' },
  bulwark: { radius: 26, speed: 55, hp: 3, points: 200, color: '#c44dff' },
};

/** Waves: how many wisps, how fast they arrive, and which kinds may appear. */
export const WAVE = {
  baseCount: 6,
  perWave: 3,
  spawnInterval: 0.9,
  spawnIntervalScale: 0.94,
  minSpawnInterval: 0.28,
  speedPerWave: 8,
  dartFromWave: 2,
  bulwarkFromWave: 3,
  /** Seconds the "WAVE N" banner holds between waves. */
  bannerSeconds: 2.2,
};

/** Scoring: kills pay their kind's points times the multiplier; cores and near misses pay extra. */
export const SCORE = {
  corePoints: 25,
  nearMissPoints: 150,
  /** A wisp passing this close without touching you is a near miss. */
  nearMissRadius: 64,
  nearMissClearRadius: 110,
  maxMultiplier: 8,
};

/** How many of each thing can exist at once; the pools are allocated once, at boot. */
export const POOL = { bullets: 128, enemies: 96, cores: 48, particles: 256, popups: 24 };

export const PALETTE = {
  backdrop: '#05060f',
  voidA: '#0a0d24',
  voidB: '#120a2e',
  star: '#cdd6ff',
  grid: '#1b2350',
  player: '#37f2e2',
  playerCore: '#eafffb',
  bullet: '#ffe66d',
  core: '#ffc93c',
  text: '#f2f4ff',
  muted: '#9aa3c7',
  danger: '#ff5a5a',
  panel: '#12162e',
  panelEdge: '#37f2e2',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lumen-drift.best';
