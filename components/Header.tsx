"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import Logo from "@/components/Logo";
import { useActiveSection } from "@/components/useActiveSection";
import type { Dictionary, Locale } from "@/lib/i18n";

type Props = { locale: Locale; name: string; t: Dictionary["nav"] };

export default function Header({ locale, name, t }: Props) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  // Open: move focus to the first link. Esc: close and hand focus back to the toggle.
  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const home = `/${locale}/`;
  const links = [
    { href: `${home}#about`, label: t.about, section: "about" },
    { href: `${home}#services`, label: t.services, section: "services" },
    { href: `${home}projects/`, label: t.projects, section: "projects" },
    { href: `${home}#contact`, label: t.contact, section: "contact" },
  ];

  // Highlight the section in view on the home page, and "Projects" on any projects page.
  const path = (usePathname() ?? "").replace(/\/?$/, "/");
  const onHome = path === home;
  const onProjects = path.startsWith(`${home}projects/`);
  const inView = useActiveSection(onHome ? links.map((l) => l.section) : []);
  const current = (section: string): "page" | "true" | undefined =>
    onProjects && section === "projects" ? "page" : onHome && inView === section ? "true" : undefined;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-concrete/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-5 sm:px-8">
        <Link href={home} aria-label={name} className="-my-1 block text-graphite transition-colors hover:text-blueprint">
          <Logo className="h-10 w-auto sm:h-11" />
        </Link>
        <div className="hidden items-center gap-8 md:flex">
          <nav aria-label={t.menu} data-section-nav>
            <ul className="flex gap-7 text-sm text-steel">
              {links.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={current(l.section)}
                    className={`relative transition-colors hover:text-graphite after:absolute after:inset-x-0 after:-bottom-1.5 after:h-px after:origin-left after:bg-blueprint after:transition-transform after:duration-300 ${
                      current(l.section) ? "text-graphite after:scale-x-100" : "after:scale-x-0"
                    }`}
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <LanguageSwitcher locale={locale} label={t.language} />
        </div>
        <button
          ref={toggle}
          type="button"
          className="-mr-2 p-2 text-sm font-medium md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? t.close : t.menu}
        </button>
      </div>
      {open && (
        <div ref={menu} id="mobile-menu" className="border-t border-line px-5 pb-6 pt-2 md:hidden">
          <nav aria-label={t.menu} data-section-nav>
            <ul className="divide-y divide-line">
              {links.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={current(l.section)}
                    onClick={() => setOpen(false)}
                    className={`block py-3 font-display text-lg ${current(l.section) ? "text-blueprint" : ""}`}
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-4">
            <LanguageSwitcher locale={locale} label={t.language} />
          </div>
        </div>
      )}
    </header>
  );
}
