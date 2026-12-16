import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProjectGrid from "@/components/ProjectGrid";
import Reveal from "@/components/Reveal";
import { getDictionary, isLocale } from "@/lib/i18n";
import { getAllProjects, getCategories } from "@/lib/projects";
import { getProfile } from "@/lib/profile";
import { alternates, openGraphBase } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).projects;
  return {
    title: t.title,
    description: t.intro,
    alternates: alternates(locale, "/projects/"),
    openGraph: { type: "website", ...openGraphBase(locale, getProfile(locale).name, { path: `${locale}/projects/og.png`, alt: t.title }), title: t.title, description: t.intro },
  };
}

export default async function ProjectsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale).projects;
  const projects = getAllProjects(locale);

  return (
    <main className="mx-auto max-w-6xl px-5 pb-28 pt-20 sm:px-8 sm:pt-28">
      <Reveal>
        <h1 className="font-display text-[clamp(2.5rem,6vw,4.5rem)] font-medium leading-none tracking-[-0.03em]">{t.title}</h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-steel">{t.intro}</p>
        <p className="mt-3 text-sm text-steel">
          {projects.length} {t.count}
        </p>
      </Reveal>
      <div className="mt-12">
        <ProjectGrid projects={projects} categories={getCategories(locale)} allLabel={t.all} filterLabel={t.filter} locale={locale} />
      </div>
    </main>
  );
}
