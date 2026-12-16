import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fonts } from "@/lib/fonts";
import { getDictionary, isLocale, locales } from "@/lib/i18n";
import { getProfile } from "@/lib/profile";
import { alternates, openGraphBase, siteUrl } from "@/lib/seo";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ParallaxScroll from "@/components/ParallaxScroll";
import JsFlag from "@/components/JsFlag";
import { jsFlagScript } from "@/lib/js-flag";

export const dynamicParams = false;

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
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
        <Footer name={profile.name} t={t.footer} />
      </body>
    </html>
  );
}
