/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Gallery from "@/components/Gallery";
import Reveal from "@/components/Reveal";
import { getDictionary, isLocale, locales } from "@/lib/i18n";
import { getAllProjects, getProject, getProjectSlugs } from "@/lib/projects";
import { getProfile } from "@/lib/profile";
import { alternates, openGraphBase } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return locales.flatMap((locale) =>
    getProjectSlugs().map((slug) => ({ locale, slug })),
  );
}

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale) || !getProjectSlugs().includes(slug)) return {};
  const p = await getProject(locale, slug);
  return {
    title: p.title,
    description: p.summary,
    alternates: alternates(locale, `/projects/${slug}/`),
    openGraph: {
      type: "article",
      ...openGraphBase(locale, getProfile(locale).name, {
        path: `${locale}/projects/${slug}/og.png`,
        alt: p.title,
      }),
      title: p.title,
      description: p.summary,
    },
  };
}

export default async function ProjectPage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  if (!isLocale(locale) || !getProjectSlugs().includes(slug)) notFound();
  const t = getDictionary(locale);
  const p = await getProject(locale, slug);
  const all = getAllProjects(locale);
  const at = all.findIndex((x) => x.slug === slug);
  const prev = all[(at - 1 + all.length) % all.length];
  const next = all[(at + 1) % all.length];

  // Drawing-sheet title block: the facts a client looks for first.
  const facts = [
    { label: t.project.client, value: p.client },
    { label: t.project.location, value: p.location },
    { label: t.project.year, value: String(p.year) },
    { label: t.project.role, value: p.role },
    { label: t.project.category, value: p.category },
  ];

  return (
    <main>
      <article className="mx-auto max-w-6xl px-5 pb-24 pt-14 sm:px-8 sm:pt-20">
        <Link
          href={`/${locale}/projects/`}
          className="text-sm font-medium text-steel hover:text-graphite"
        >
          ← {t.projects.back}
        </Link>

        <Reveal className="mt-10 max-w-4xl">
          <h1 className="font-display text-[clamp(2.1rem,5vw,4rem)] font-medium leading-[1.02] tracking-[-0.03em]">
            {p.title}
          </h1>
          <p className="mt-6 max-w-2xl text-xl leading-relaxed text-steel">
            {p.summary}
          </p>
        </Reveal>

        <Reveal delay={120} className="mt-12">
          <dl className="grid grid-cols-2 border-l border-t border-graphite/70 text-sm md:grid-cols-5">
            {facts.map((f) => (
              <div
                key={f.label}
                className="border-b border-r border-graphite/70 px-4 py-3"
              >
                <dt className="text-xs text-steel">{f.label}</dt>
                <dd className="mt-1 font-medium">{f.value}</dd>
              </div>
            ))}
          </dl>
        </Reveal>

        <Reveal
          variant="blueprint"
          delay={200}
          className="mt-12 aspect-[3/2] bg-blueprint-soft overflow-hidden rounded-xl"
        >
          <img
            src={p.cover}
            alt={p.title}
            width={1200}
            height={800}
            className="h-full w-full object-cover"
          />
        </Reveal>

        <div className="mt-16 grid gap-12 md:grid-cols-12">
          <div
            className="project-body space-y-5 text-lg leading-relaxed text-graphite md:col-span-7 md:col-start-4"
            dangerouslySetInnerHTML={{ __html: p.html }}
          />
        </div>

        <section className="mt-20" aria-labelledby="gallery-title">
          <h2
            id="gallery-title"
            className="font-display text-2xl font-medium tracking-tight"
          >
            {t.project.gallery}
          </h2>
          <div className="mt-8">
            <Gallery
              images={p.gallery}
              title={p.title}
              labels={{
                open: t.project.openImage,
                close: t.project.closeGallery,
                next: t.project.nextImage,
                prev: t.project.prevImage,
              }}
            />
          </div>
        </section>

        <nav
          className="mt-24 grid gap-px border border-line bg-line sm:grid-cols-2"
          aria-label={t.projects.title}
        >
          <Link
            href={`/${locale}/projects/${prev.slug}/`}
            className="group bg-concrete p-6 transition-colors hover:bg-blueprint-soft"
          >
            <span className="text-sm text-steel">← {t.projects.prev}</span>
            <span className="mt-2 block font-display text-lg font-medium group-hover:text-blueprint">
              {prev.title}
            </span>
          </Link>
          <Link
            href={`/${locale}/projects/${next.slug}/`}
            className="group bg-concrete p-6 text-right transition-colors hover:bg-blueprint-soft"
          >
            <span className="text-sm text-steel">{t.projects.next} →</span>
            <span className="mt-2 block font-display text-lg font-medium group-hover:text-blueprint">
              {next.title}
            </span>
          </Link>
        </nav>
      </article>

      <section className="bg-blueprint text-paper">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-16 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div>
            <h2 className="font-display text-2xl font-medium tracking-tight sm:text-3xl">
              {t.project.ctaTitle}
            </h2>
            <p className="mt-2 text-paper/75">{t.project.ctaText}</p>
          </div>
          <Link
            href={`/${locale}/#contact`}
            className="shrink-0 rounded-sm bg-paper px-6 py-3.5 font-medium text-blueprint transition-colors hover:bg-white"
          >
            {t.hero.ctaContact}
          </Link>
        </div>
      </section>
    </main>
  );
}
