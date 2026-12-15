import { expect, test } from "vitest";
import { alternates, absoluteUrl } from "@/lib/seo";

test("alternates list every language plus x-default pointing at Greek", () => {
  const a = alternates("en", "/projects/bridge-rehab/");
  expect(a.canonical).toBe("https://example.com/en/projects/bridge-rehab/");
  expect(a.languages).toEqual({
    el: "https://example.com/el/projects/bridge-rehab/",
    en: "https://example.com/en/projects/bridge-rehab/",
    bg: "https://example.com/bg/projects/bridge-rehab/",
    "x-default": "https://example.com/el/projects/bridge-rehab/",
  });
});

test("home page path is the locale root", () => {
  expect(alternates("bg", "/").canonical).toBe("https://example.com/bg/");
});

test("absoluteUrl joins without double slashes", () => {
  expect(absoluteUrl("/projects/x/cover.svg")).toBe("https://example.com/projects/x/cover.svg");
});
