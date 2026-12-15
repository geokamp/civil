import el from "@/messages/el.json";
import en from "@/messages/en.json";
import bg from "@/messages/bg.json";

export const locales = ["el", "en", "bg"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "el";

export type Dictionary = typeof en;

const dictionaries: Record<Locale, Dictionary> = { el, en, bg };

export const localeLabels: Record<Locale, string> = { el: "ΕΛ", en: "EN", bg: "БГ" };
export const localeNames: Record<Locale, string> = { el: "Ελληνικά", en: "English", bg: "Български" };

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
