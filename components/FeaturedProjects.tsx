import Link from "next/link";
import ProjectCard from "@/components/ProjectCard";
import Reveal from "@/components/Reveal";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { ProjectMeta } from "@/lib/projects";

type Props = { projects: ProjectMeta[]; locale: Locale; t: Dictionary["projects"] };

/** Home page selection: a staggered two-column grid, the right column set lower. */
export default function FeaturedProjects({ projects, locale, t }: Props) {
  return (
    <section id="projects" className="border-t border-line">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <Reveal as="h2" className="font-display text-2xl font-medium tracking-tight">
            {t.featured}
          </Reveal>
          <Link
            href={`/${locale}/projects/`}
            className="font-medium underline decoration-line decoration-2 underline-offset-[6px] transition-colors hover:decoration-blueprint"
          >
            {t.viewAll}
          </Link>
        </div>
        <div className="mt-14 grid gap-x-10 gap-y-16 md:grid-cols-2">
          {projects.map((p, i) => (
            <ProjectCard key={p.slug} project={p} locale={locale} delay={(i % 2) * 120} className={i % 2 === 1 ? "md:mt-28" : ""} />
          ))}
        </div>
      </div>
    </section>
  );
}
