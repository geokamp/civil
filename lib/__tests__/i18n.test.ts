import { describe, expect, test } from "vitest";
import { isLocale, locales, switchLocalePath, getDictionary } from "@/lib/i18n";

function flatKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? flatKeys(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe("switchLocalePath", () => {
  test("keeps the project when switching language on a detail page", () => {
    expect(switchLocalePath("/el/projects/bridge-rehab/", "en")).toBe("/en/projects/bridge-rehab/");
  });
  test("switches the home page", () => {
    expect(switchLocalePath("/en/", "el")).toBe("/el/");
  });
  test("handles the root path", () => {
    expect(switchLocalePath("/", "en")).toBe("/en/");
  });
  test("handles a path without trailing slash", () => {
    expect(switchLocalePath("/en/projects", "el")).toBe("/el/projects/");
  });
});

test("isLocale rejects unknown locales", () => {
  expect(isLocale("de")).toBe(false);
  expect(isLocale("bg")).toBe(false);
  expect(locales).toEqual(["el", "en"]);
});

test("all message files have identical, non-empty keys", () => {
  const [base, ...rest] = locales.map((l) => flatKeys(getDictionary(l)).sort());
  for (const keys of rest) expect(keys).toEqual(base);
  for (const l of locales) {
    const d = getDictionary(l) as unknown as Record<string, Record<string, string>>;
    for (const key of base) {
      const [a, b] = key.split(".");
      expect(d[a][b], `${l}:${key}`).toBeTruthy();
    }
  }
});
