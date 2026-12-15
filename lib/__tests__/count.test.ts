import { expect, test } from "vitest";
import { parseCount } from "@/lib/count";

test("parses a number with a suffix", () => {
  expect(parseCount("60+")).toEqual({ value: 60, prefix: "", suffix: "+" });
});

test("parses a plain number", () => {
  expect(parseCount("15")).toEqual({ value: 15, prefix: "", suffix: "" });
});

test("parses a prefix", () => {
  expect(parseCount("~200")).toEqual({ value: 200, prefix: "~", suffix: "" });
});

test("returns null for text without a number", () => {
  expect(parseCount("TEE")).toBeNull();
  expect(parseCount("КИИП")).toBeNull();
});
