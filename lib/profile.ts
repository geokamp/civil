import common from "@/content/profile/common.json";
import el from "@/content/profile/el.json";
import en from "@/content/profile/en.json";
import bg from "@/content/profile/bg.json";
import type { Locale } from "@/lib/i18n";

export type Profile = {
  name: string;
  title: string;
  tagline: string;
  bio: string[];
  facts: { value: string; label: string }[];
  services: { title: string; description: string }[];
  location: string;
  email: string;
  phone: string;
  linkedin: string;
  whatsapp?: string;
  viber?: string;
  photo: string;
};

const localized: Record<Locale, Omit<Profile, keyof typeof common>> = { el, en, bg };

const required = ["name", "title", "tagline", "bio", "facts", "services", "location", "email", "phone", "linkedin", "photo"] as const;

export function validateProfile(p: Profile, locale: Locale): Profile {
  for (const field of required) {
    const v = p[field];
    if (!v || (Array.isArray(v) && v.length === 0)) {
      throw new Error(`Missing profile field ${field} for ${locale}`);
    }
  }
  return p;
}

export function getProfile(locale: Locale): Profile {
  return validateProfile({ ...localized[locale], ...common }, locale);
}
