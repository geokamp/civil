import type { Dictionary } from "@/lib/i18n";
import type { Profile } from "@/lib/profile";

export type ContactLink = { label: string; value: string; href: string; external?: boolean };

const digits = (s: string) => s.replace(/[^\d+]/g, "");

/** Secondary contact channels (everything but email), in display order. */
export function contactLinks(p: Profile, t: Dictionary["contact"]): ContactLink[] {
  const links: ContactLink[] = [
    { label: t.phone, value: p.phone, href: `tel:${digits(p.phone)}` },
    { label: t.linkedin, value: p.linkedin.replace(/^https?:\/\/(www\.)?/, ""), href: p.linkedin, external: true },
  ];
  if (p.whatsapp) links.push({ label: t.whatsapp, value: p.whatsapp, href: `https://wa.me/${digits(p.whatsapp).replace("+", "")}`, external: true });
  if (p.viber) links.push({ label: t.viber, value: p.viber, href: `viber://chat?number=${encodeURIComponent(digits(p.viber))}` });
  return links;
}
