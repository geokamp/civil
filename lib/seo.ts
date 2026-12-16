import type { Metadata } from "next";
import { defaultLocale, locales, type Locale } from "@/lib/i18n";
import { resolveSiteUrl } from "@/lib/site-url";

/** The public address of the site. Set NEXT_PUBLIC_SITE_URL when deploying. */
export const siteUrl = resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL }).url;

export function absoluteUrl(path: string): string {
  return siteUrl + "/" + path.replace(/^\/+/, "");
}

export const ogLocale = { el: "el_GR", en: "en_US" } as const;

/** Open Graph fields every page repeats: a child page's openGraph replaces its parent's whole. */
export function openGraphBase(locale: Locale, siteName: string, image: { path: string; alt: string }) {
  return { siteName, locale: ogLocale[locale], images: [{ url: absoluteUrl(image.path), width: 1200, height: 630, alt: image.alt, type: "image/png" }] };
}

/** Canonical URL plus one hreflang alternate per language. `path` is relative to the locale, e.g. "/projects/". */
export function alternates(locale: Locale, path: string): NonNullable<Metadata["alternates"]> {
  const url = (l: Locale) => absoluteUrl(`${l}${path === "/" ? "/" : path}`);
  return {
    canonical: url(locale),
    languages: { ...Object.fromEntries(locales.map((l) => [l, url(l)])), "x-default": url(defaultLocale) },
  };
}
