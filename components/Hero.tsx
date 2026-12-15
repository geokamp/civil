import Link from "next/link";
import HeroHouse from "@/components/HeroHouse";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { Profile } from "@/lib/profile";

type Props = { locale: Locale; profile: Profile; t: Dictionary["hero"] };

// Structural grid axes, as on a floor plan: lettered columns, numbered rows.
const columns = [
  { id: "A", x: "0%", className: "" },
  { id: "B", x: "50%", className: "hidden lg:block" },
  { id: "C", x: "100%", className: "" },
];
// Rows frame the content: one above it, one below it.
const rows = [
  { id: "1", style: { top: "6.5rem" } },
  { id: "2", style: { bottom: "3rem" } },
];

export default function Hero({ locale, profile, t }: Props) {
  const [first, ...rest] = profile.name.split(" ");
  return (
    <section id="top" className="relative overflow-hidden">
      <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
        <div
          aria-hidden="true"
          data-parallax="0.12"
          className="pointer-events-none absolute inset-y-0 left-5 right-5 sm:left-8 sm:right-8"
        >
          {columns.map((c, i) => (
            <div
              key={c.id}
              className={`hero-axis-v absolute bottom-0 top-10 w-px bg-line ${c.className}`}
              style={{ left: c.x, animationDelay: `${i * 90}ms` }}
            >
              <span className="axis-bubble -top-8 left-1/2 -translate-x-1/2">{c.id}</span>
            </div>
          ))}
          {rows.map((r, i) => (
            <div
              key={r.id}
              className="hero-axis-h absolute left-0 right-0 h-px bg-line"
              style={{ ...r.style, animationDelay: `${300 + i * 90}ms` }}
            >
              <span className="axis-bubble -left-3 top-1/2 hidden -translate-x-full -translate-y-1/2 xl:flex">{r.id}</span>
            </div>
          ))}
        </div>

        <div className="relative grid items-center gap-14 px-6 pb-24 pt-36 sm:pb-32 sm:pt-44 lg:grid-cols-2 lg:gap-16 lg:px-0 lg:pl-10">
          <div>
            <p className="mb-6 font-medium text-blueprint">{profile.title}</p>
            <h1 className="font-display text-[clamp(2.4rem,5vw,4.25rem)] font-medium leading-[0.95] [overflow-wrap:normal] tracking-[-0.035em]">
              <span className="block">{first}</span>
              <span className="block">{rest.join(" ")}</span>
            </h1>
            <p className="mt-8 max-w-[32rem] text-lg leading-relaxed text-steel">{profile.tagline}</p>
            <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4">
              <Link
                href={`/${locale}/projects/`}
                className="rounded-sm bg-graphite px-6 py-3.5 font-medium text-paper transition-colors hover:bg-blueprint"
              >
                {t.ctaProjects}
              </Link>
              <Link
                href={`/${locale}/#contact`}
                className="font-medium underline decoration-line decoration-2 underline-offset-[6px] transition-colors hover:decoration-blueprint"
              >
                {t.ctaContact}
              </Link>
            </div>
            <p className="mt-14 flex items-center gap-3 text-sm text-steel">
              <span className="h-2 w-2 rounded-full bg-blueprint" aria-hidden="true" />
              {t.available}, {profile.location}
            </p>
          </div>
          <div className="lg:pl-6 lg:pr-8">
            <HeroHouse alt={t.drawingAlt} caption={t.drawingCaption} replayLabel={t.replay} />
          </div>
        </div>
      </div>
    </section>
  );
}
