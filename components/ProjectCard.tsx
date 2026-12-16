/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import Reveal from "@/components/Reveal";
import type { Locale } from "@/lib/i18n";
import type { ProjectMeta } from "@/lib/projects";

type Props = {
  project: ProjectMeta;
  locale: Locale;
  delay?: number;
  className?: string;
  headingLevel?: 2 | 3;
};

export default function ProjectCard({
  project: p,
  locale,
  delay = 0,
  className = "",
  headingLevel = 3,
}: Props) {
  const Heading = `h${headingLevel}` as const;
  return (
    <article className={`group ${className}`} data-project-card>
      <Link href={`/${locale}/projects/${p.slug}/`} className="block">
        <Reveal
          variant="blueprint"
          delay={delay}
          className="aspect-[4/3] bg-blueprint-soft overflow-hidden rounded-4xl"
        >
          <img
            src={p.cover}
            alt={p.title}
            width={1200}
            height={800}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
        </Reveal>
        <Reveal delay={delay + 120} className="mt-5">
          <div className="flex items-baseline justify-between gap-4 text-sm text-steel">
            <span>{p.category}</span>
            <span className="tabular-nums">{p.year}</span>
          </div>
          <Heading className="mt-2 font-display text-xl font-medium leading-snug tracking-tight decoration-blueprint decoration-2 underline-offset-4 group-hover:underline sm:text-2xl">
            {p.title}
          </Heading>
          <p className="mt-2 text-steel">{p.location}</p>
        </Reveal>
      </Link>
    </article>
  );
}
