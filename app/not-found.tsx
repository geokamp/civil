import { fonts } from "@/lib/fonts";
import { getDictionary, locales } from "@/lib/i18n";

// Global 404 (out/404.html): the language is unknown here, so show both.
export default function NotFound() {
  return (
    <html lang="el" className={fonts}>
      <head>
        <title>{locales.map((l) => getDictionary(l).notFound.title).join(" / ")}</title>
      </head>
      <body className="min-h-dvh grid place-items-center px-6">
        <main className="max-w-md space-y-8 py-24">
          <p className="font-display text-7xl font-semibold text-blueprint">404</p>
          {locales.map((l) => {
            const t = getDictionary(l).notFound;
            return (
              <div key={l} lang={l} className="border-t border-line pt-4">
                <h1 className="font-display text-xl font-medium">{t.title}</h1>
                <p className="text-steel">{t.text}</p>
                <a href={`/${l}/`} className="mt-1 inline-block text-blueprint underline underline-offset-4">
                  {t.home}
                </a>
              </div>
            );
          })}
        </main>
      </body>
    </html>
  );
}
