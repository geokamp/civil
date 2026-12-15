import { expect, test } from "vitest";
import { getProfile, validateProfile } from "@/lib/profile";
import { locales } from "@/lib/i18n";

test("profile name is localized", () => {
  expect(getProfile("bg").name).toBe("Георгиос Пападопулос");
  expect(getProfile("el").name).toBe("Γιώργος Παπαδόπουλος");
  expect(getProfile("en").name).toBe("Georgios Papadopoulos");
});

test("every locale has 4–6 services and the same number of facts", () => {
  const factCount = getProfile("el").facts.length;
  for (const l of locales) {
    const p = getProfile(l);
    expect(p.services.length).toBeGreaterThanOrEqual(4);
    expect(p.services.length).toBeLessThanOrEqual(6);
    expect(p.facts.length).toBe(factCount);
  }
});

test("shared contact details are the same in every locale", () => {
  const email = getProfile("el").email;
  expect(email).toMatch(/@/);
  for (const l of locales) expect(getProfile(l).email).toBe(email);
});

test("an empty required field fails with a clear message", () => {
  expect(() => validateProfile({ ...getProfile("en"), bio: [] }, "en")).toThrow("Missing profile field bio for en");
});
