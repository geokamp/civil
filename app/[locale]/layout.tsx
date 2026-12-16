import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fonts } from "@/lib/fonts";
import { getDictionary, isLocale, locales } from "@/lib/i18n";
import { getProfile } from "@/lib/profile";
import { alternates, openGraphBase, siteUrl } from "@/lib/seo";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ParallaxScroll from "@/components/ParallaxScroll";
import JsFlag, { jsFlagScript } from "@/components/JsFlag";

export const dynamicParams = false;

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale).meta;
  const { name } = getProfile(locale);
  return {
    metadataBase: new URL(siteUrl),
    title: { default: `${name} · ${t.siteTitle}`, template: `%s · ${name}` },
    description: t.siteDescription,
    alternates: alternates(locale, "/"),
    openGraph: {
      type: "website",
      ...openGraphBase(locale, name, { path: `${locale}/og.png`, alt: name }),
      title: `${name} · ${t.siteTitle}`,
      description: t.siteDescription,
    },
    twitter: { card: "summary_large_image" },
    icons: { apple: "/apple-touch-icon.png" },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const profile = getProfile(locale);

  return (
    <html lang={locale} className={fonts} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: jsFlagScript }} />
      </head>
      <body className="min-h-dvh flex flex-col">
        <Header locale={locale} name={profile.name} t={t.nav} />
        <div className="flex-1">{children}</div>
        <ParallaxScroll />
        <JsFlag />
        <Footer name={profile.name} t={t.footer}>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            <li><a href={`mailto:${profile.email}`} className="hover:text-graphite">{profile.email}</a></li>
            <li><a href={`tel:${profile.phone.replace(/[^\d+]/g, "")}`} className="hover:text-graphite">{profile.phone}</a></li>
            <li><a href={profile.linkedin} target="_blank" rel="noopener noreferrer" className="hover:text-graphite">{t.contact.linkedin}</a></li>
          </ul>
        </Footer>
      </body>
    </html>
  );
}
