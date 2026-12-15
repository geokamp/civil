import { afterEach, expect, test, vi } from "vitest";
import { prefersReducedMotion } from "@/lib/motion";

afterEach(() => vi.unstubAllGlobals());

test("is false on the server", () => {
  expect(prefersReducedMotion()).toBe(false);
});

test("follows the reduced-motion media query", () => {
  vi.stubGlobal("window", { matchMedia: (q: string) => ({ matches: q === "(prefers-reduced-motion: reduce)" }) });
  expect(prefersReducedMotion()).toBe(true);
});
