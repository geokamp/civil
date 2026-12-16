"use client";

import { useState } from "react";
import ProjectCard from "@/components/ProjectCard";
import type { Locale } from "@/lib/i18n";
import type { ProjectMeta } from "@/lib/projects";

type Props = { projects: ProjectMeta[]; categories: string[]; allLabel: string; filterLabel: string; locale: Locale };

export default function ProjectGrid({ projects, categories, allLabel, filterLabel, locale }: Props) {
  const [active, setActive] = useState<string | null>(null);
  const shown = active ? projects.filter((p) => p.category === active) : projects;
  const options: { label: string; value: string | null }[] = [{ label: allLabel, value: null }, ...categories.map((c) => ({ label: c, value: c }))];

  return (
    <>
      <div role="group" aria-label={filterLabel} className="flex flex-wrap gap-2">
        {options.map((o) => {
          const pressed = o.value === active;
          return (
            <button
              key={o.label}
              type="button"
              aria-pressed={pressed}
              onClick={() => setActive(o.value)}
              className={`rounded-full border px-4 py-2 text-sm transition-colors ${
                pressed ? "border-graphite bg-graphite text-paper" : "border-line text-steel hover:border-graphite hover:text-graphite"
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
      <div className="mt-14 grid gap-x-10 gap-y-16 md:grid-cols-2">
        {shown.map((p, i) => (
          <ProjectCard key={p.slug} project={p} locale={locale} delay={(i % 2) * 120} headingLevel={2} />
        ))}
      </div>
    </>
  );
}
