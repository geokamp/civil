/*
 * Timing of the hero's 3D build: maps elapsed milliseconds to how far each part of
 * the house has been built (0..1). Pure, so the scene just renders what this says.
 */
export const BUILD_MS = 6000;
export const FLOORS = 2;

export type BuildState = {
  plan: number;
  foundation: number;
  /** Per floor, index 0 = ground floor. */
  columns: number[];
  beams: number[];
  slabs: number[];
  walls: number;
  glass: number;
  roof: number;
  /** Lawn, hedges, shrubs and trees around the finished house. */
  garden: number;
  /** Opacity of the blueprint lines on the ground. */
  lines: number;
  shadows: boolean;
  done: boolean;
};

const FLOOR_START = 1400;
const FLOOR_MS = 1200;

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Eased progress of a window [from, to] at time t, clamped to 0..1. */
function span(t: number, from: number, to: number): number {
  if (t <= from) return 0;
  if (t >= to) return 1;
  return ease((t - from) / (to - from));
}

export function buildState(ms: number): BuildState {
  const t = Number.isFinite(ms) ? Math.min(Math.max(ms, 0), BUILD_MS) : BUILD_MS;
  const floors = Array.from({ length: FLOORS }, (_, f) => FLOOR_START + f * FLOOR_MS);
  return {
    plan: span(t, 0, 900),
    foundation: span(t, 900, 1400),
    columns: floors.map((s) => span(t, s, s + 500)),
    beams: floors.map((s) => span(t, s + 400, s + 800)),
    slabs: floors.map((s) => span(t, s + 700, s + FLOOR_MS)),
    walls: span(t, 3800, 4600),
    glass: span(t, 4300, 5000),
    roof: span(t, 4600, 5400),
    garden: span(t, 5000, 5800),
    lines: 1 - 0.85 * span(t, 5200, BUILD_MS),
    shadows: t >= 5400,
    done: t >= BUILD_MS,
  };
}

/** Slow back-and-forth turn around the front view, in radians; still until the build is done. */
export function swayAngle(msSinceDone: number): number {
  if (!(msSinceDone > 0)) return 0;
  return 0.3 * Math.sin((2 * Math.PI * msSinceDone) / 14000);
}

export type BuildClock = { elapsed(): number; pause(): void; resume(): void; reset(): void };

/** A stopwatch that doesn't count time while paused (tab hidden, hero off screen). */
export function createClock(now: () => number): BuildClock {
  let start = now();
  let pausedAt: number | null = null;
  return {
    elapsed: () => (pausedAt ?? now()) - start,
    pause() {
      if (pausedAt === null) pausedAt = now();
    },
    resume() {
      if (pausedAt === null) return;
      start += now() - pausedAt;
      pausedAt = null;
    },
    reset() {
      start = now();
      if (pausedAt !== null) pausedAt = start;
    },
  };
}
