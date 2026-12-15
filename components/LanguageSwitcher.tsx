"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { localeLabels, localeNames, locales, switchLocalePath, type Locale } from "@/lib/i18n";

export default function LanguageSwitcher({ locale, label }: { locale: Locale; label: string }) {
  const pathname = usePathname() ?? `/${locale}/`;
  return (
    <nav aria-label={label} className="flex items-center gap-1 text-sm">
      {locales.map((l) => {
        const current = l === locale;
        return (
          <Link
            key={l}
            href={switchLocalePath(pathname, l)}
            hrefLang={l}
            lang={l}
            title={localeNames[l]}
            aria-current={current ? "true" : undefined}
            className={`rounded-sm px-2 py-1 font-medium transition-colors ${
              current ? "bg-graphite text-paper" : "text-steel hover:text-graphite"
            }`}
          >
            <span aria-hidden="true">{localeLabels[l]}</span>
            <span className="sr-only">{localeNames[l]}</span>
          </Link>
        );
      })}
    </nav>
  );
}
