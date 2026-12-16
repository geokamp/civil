import el from "@/messages/el.json";
import en from "@/messages/en.json";

export const locales = ["el", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "el";

export type Dictionary = typeof en;

const dictionaries: Record<Locale, Dictionary> = { el, en };

export const localeLabels: Record<Locale, string> = { el: "ΕΛ", en: "EN" };
export const localeNames: Record<Locale, string> = { el: "Ελληνικά", en: "English" };

export function isLocale(x: string): x is Locale {
  return (locales as readonly string[]).includes(x);
}

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

/** Swap the locale segment of a path, keeping the rest. Always returns a trailing slash. */
export function switchLocalePath(pathname: string, to: Locale): string {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length > 0 && isLocale(parts[0])) parts.shift();
  return "/" + [to, ...parts].join("/") + "/";
}
