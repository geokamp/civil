import { notFound } from "next/navigation";
import Hero from "@/components/Hero";
import About from "@/components/About";
import Services from "@/components/Services";
import Contact from "@/components/Contact";
import FeaturedProjects from "@/components/FeaturedProjects";
import { getDictionary, isLocale } from "@/lib/i18n";
import { getProfile } from "@/lib/profile";
import { getFeaturedProjects } from "@/lib/projects";

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const profile = getProfile(locale);

  return (
    <main>
      <Hero locale={locale} profile={profile} t={t.hero} />
      <About profile={profile} word={t.nav.aboutTitle} />
      <Services profile={profile} word={t.nav.services} />
      <FeaturedProjects
        projects={getFeaturedProjects(locale)}
        locale={locale}
        t={t.projects}
      />
      <Contact profile={profile} t={t.contact} />
    </main>
  );
}
