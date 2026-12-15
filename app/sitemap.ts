import type { MetadataRoute } from "next";
import { locales } from "@/lib/i18n";
import { getProjectSlugs } from "@/lib/projects";
import { alternates } from "@/lib/seo";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["/", "/projects/", ...getProjectSlugs().map((s) => `/projects/${s}/`)];
  return paths.flatMap((path) =>
    locales.map((l) => {
      const a = alternates(l, path);
      return { url: a.canonical as string, alternates: { languages: a.languages as Record<string, string> } };
    }),
  );
}
