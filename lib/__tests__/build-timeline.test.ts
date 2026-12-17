import { describe, it, expect } from "vitest";
import { buildState, swayAngle, createClock, BUILD_MS, FLOORS } from "@/lib/build-timeline";

describe("buildState", () => {
  it("starts empty", () => {
    const s = buildState(0);
    expect([s.plan, s.foundation, s.walls, s.glass, s.roof, s.garden]).toEqual([0, 0, 0, 0, 0, 0]);
    expect(s.columns).toEqual([0, 0]);
    expect(s.lines).toBe(1);
    expect(s.done).toBe(false);
    expect(s.shadows).toBe(false);
  });
  it("ends complete with faint lines", () => {
    const s = buildState(BUILD_MS);
    expect([s.plan, s.foundation, s.walls, s.glass, s.roof, s.garden]).toEqual([1, 1, 1, 1, 1, 1]);
    expect([...s.columns, ...s.beams, ...s.slabs]).toEqual(Array(FLOORS * 3).fill(1));
    expect(s.lines).toBeCloseTo(0.15);
    expect(s.done && s.shadows).toBe(true);
  });
  it("clamps out-of-range and non-finite time", () => {
    expect(buildState(-500)).toEqual(buildState(0));
    expect(buildState(99999)).toEqual(buildState(BUILD_MS));
    expect(buildState(Number.NaN)).toEqual(buildState(BUILD_MS));
  });
  it("builds floor by floor: upper columns wait for the ground slab", () => {
    for (let t = 0; t <= BUILD_MS; t += 50) {
      const s = buildState(t);
      if (s.columns[1] > 0) expect(s.slabs[0]).toBe(1);
      if (s.walls > 0) expect(s.slabs[1]).toBe(1);
    }
  });
  it("plants the garden only once the walls are up", () => {
    for (let t = 0; t <= BUILD_MS; t += 50) {
      const s = buildState(t);
      if (s.garden > 0) expect(s.walls).toBe(1);
    }
  });
  it("never goes backwards", () => {
    let prev = buildState(0);
    for (let t = 10; t <= BUILD_MS; t += 10) {
      const s = buildState(t);
      for (const k of ["plan", "foundation", "walls", "glass", "roof", "garden"] as const) expect(s[k]).toBeGreaterThanOrEqual(prev[k]);
      s.columns.forEach((v, i) => expect(v).toBeGreaterThanOrEqual(prev.columns[i]));
      prev = s;
    }
  });
});

describe("swayAngle", () => {
  it("is still before the build is done and stays within ±0.3 rad", () => {
    expect(swayAngle(0)).toBe(0);
    expect(swayAngle(-100)).toBe(0);
    for (let t = 0; t < 30000; t += 250) expect(Math.abs(swayAngle(t))).toBeLessThanOrEqual(0.3);
  });
});

describe("createClock", () => {
  it("does not count paused time and resets to zero", () => {
    let now = 1000;
    const c = createClock(() => now);
    now = 1500; expect(c.elapsed()).toBe(500);
    c.pause(); now = 9000; expect(c.elapsed()).toBe(500);
    c.resume(); now = 9200; expect(c.elapsed()).toBe(700);
    c.pause(); c.pause(); c.resume(); c.resume(); now = 9300; expect(c.elapsed()).toBe(800);
    c.reset(); expect(c.elapsed()).toBe(0);
    now = 9400; expect(c.elapsed()).toBe(100);
  });
});
