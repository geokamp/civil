import { notFound } from "next/navigation";
import { fonts } from "@/lib/fonts";
import { getDictionary, isLocale, locales } from "@/lib/i18n";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export const dynamicParams = false;

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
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
  const name = t.meta.siteTitle;

  return (
    <html lang={locale} className={fonts}>
      <body className="min-h-dvh flex flex-col">
        <Header locale={locale} name={name} t={t.nav} />
        <div className="flex-1">{children}</div>
        <Footer name={name} t={t.footer} />
      </body>
    </html>
  );
}
