import { expect, test } from "vitest";
import { resolveSiteUrl } from "@/lib/site-url";

test("uses NEXT_PUBLIC_SITE_URL without a trailing slash", () => {
  expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://www.example.gr/" })).toEqual({ url: "https://www.example.gr", warning: null });
});

test("falls back to example.com and explains how to fix it", () => {
  const r = resolveSiteUrl({});
  expect(r.url).toBe("https://example.com");
  expect(r.warning).toMatch(/NEXT_PUBLIC_SITE_URL/);
});
