import { getDictionary, isLocale, locales } from "@/lib/i18n";
import { ogCard } from "@/lib/og";
import { getProfile } from "@/lib/profile";

// Link-preview image for the projects list: /<locale>/projects/og.png
export const dynamic = "force-static";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function GET(_: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = isLocale(raw) ? raw : "el";
  const p = getProfile(locale);
  return ogCard({ name: p.name, heading: getDictionary(locale).projects.title, detail: `${p.title}, ${p.location}` });
}
