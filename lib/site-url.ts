const FALLBACK = "https://example.com";

/** The site's public address from the environment, and a warning when it is missing. No imports: next.config uses it too. */
export function resolveSiteUrl(env: Record<string, string | undefined>): { url: string; warning: string | null } {
  const raw = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) return { url: raw.replace(/\/+$/, ""), warning: null };
  return {
    url: FALLBACK,
    warning:
      `NEXT_PUBLIC_SITE_URL is not set: canonical links, language links and the sitemap will point to ${FALLBACK}. ` +
      "Build with NEXT_PUBLIC_SITE_URL=https://your-domain npm run build.",
  };
}
