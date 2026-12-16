import fs from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";
import { getAllProjects, getCategories, getFeaturedProjects, getProject, getProjectSlugs } from "@/lib/projects";
import { locales } from "@/lib/i18n";

const FIX = path.join(__dirname, "fixtures/ok");
const FIX_MISSING = path.join(__dirname, "fixtures/missing");
const FIX_BADFM = path.join(__dirname, "fixtures/badfm");

describe("fixtures", () => {
  test("projects are sorted by year, newest first", () => {
    expect(getAllProjects("en", FIX).map((p) => p.slug)).toEqual(["b-2024", "a-2021"]);
  });
  test("featured projects are only the featured ones", () => {
    const featured = getFeaturedProjects("en", FIX);
    expect(featured.map((p) => p.slug)).toEqual(["b-2024"]);
  });
  test("project body is rendered to HTML", async () => {
    const p = await getProject("el", "a-2021", FIX);
    expect(p.html).toContain("<p>First paragraph for a-2021.</p>");
    expect(p.title).toBe("a-2021 el");
  });
  test("categories are localized and unique", () => {
    expect(getCategories("el", FIX)).toEqual(["Cat-el"]);
  });
  test("a missing translation names the slug and locale", () => {
    expect(() => getAllProjects("el", FIX_MISSING)).toThrow(/a-2021.*en/);
  });
  test("a missing frontmatter field names the field", () => {
    expect(() => getAllProjects("en", FIX_BADFM)).toThrow(/a-2021.*year/);
  });
  test("an unknown slug throws", async () => {
    await expect(getProject("en", "nope", FIX)).rejects.toThrow(/nope/);
  });
});

describe("real content", () => {
  test("there are six projects, each in every language", () => {
    const slugs = getProjectSlugs();
    expect(slugs).toHaveLength(6);
    for (const l of locales) expect(getAllProjects(l)).toHaveLength(6);
  });
  test("every cover and gallery image exists", () => {
    for (const p of getAllProjects("en")) {
      for (const img of [p.cover, ...p.gallery]) {
        if (/^https?:\/\//.test(img)) {
          expect(() => new URL(img)).not.toThrow();
        } else {
          expect(fs.existsSync(path.join(process.cwd(), "public", img)), img).toBe(true);
        }
      }
    }
  });
  test("3 to 4 projects are featured", () => {
    const n = getFeaturedProjects("el").length;
    expect(n).toBeGreaterThanOrEqual(3);
    expect(n).toBeLessThanOrEqual(4);
  });
  test("shared fields agree across languages", () => {
    const by = (l: (typeof locales)[number]) =>
      getAllProjects(l).map(({ slug, year, cover, gallery, featured }) => ({ slug, year, cover, gallery, featured }));
    expect(by("el")).toEqual(by("en"));
  });
});
