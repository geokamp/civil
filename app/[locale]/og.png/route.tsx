import { isLocale, locales } from "@/lib/i18n";
import { ogCard } from "@/lib/og";
import { getProfile } from "@/lib/profile";

// Link-preview image for the home page: /<locale>/og.png
export const dynamic = "force-static";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function GET(_: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const p = getProfile(isLocale(locale) ? locale : "el");
  return ogCard({ name: p.name, heading: p.name, detail: `${p.title}, ${p.location}` });
}
