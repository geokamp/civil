import { isLocale, locales } from "@/lib/i18n";
import { ogCard } from "@/lib/og";
import { getProfile } from "@/lib/profile";
import { getProject, getProjectSlugs } from "@/lib/projects";

// Link-preview image for one project: /<locale>/projects/<slug>/og.png
export const dynamic = "force-static";

export function generateStaticParams() {
  return locales.flatMap((locale) => getProjectSlugs().map((slug) => ({ locale, slug })));
}

export async function GET(_: Request, { params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: raw, slug } = await params;
  const locale = isLocale(raw) ? raw : "el";
  const p = await getProject(locale, slug);
  return ogCard({ name: getProfile(locale).name, heading: p.title, detail: `${p.location}, ${p.year}` });
}
