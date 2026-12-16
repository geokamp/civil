import Reveal from "@/components/Reveal";
import { contactLinks } from "@/lib/contact";
import type { Dictionary } from "@/lib/i18n";
import type { Profile } from "@/lib/profile";

export default function Contact({
  profile,
  t,
}: {
  profile: Profile;
  t: Dictionary["contact"];
}) {
  return (
    <section id="contact" className="bg-blueprint text-paper">
      <div className="mx-auto max-w-6xl px-5 py-24 sm:px-8 sm:py-32">
        <Reveal
          as="h2"
          className="max-w-2xl font-display text-3xl font-medium tracking-tight sm:text-4xl"
        >
          {t.title}
        </Reveal>
        <Reveal
          as="p"
          delay={100}
          className="mt-4 max-w-xl text-lg text-paper/75"
        >
          {t.lead}
        </Reveal>
        <Reveal delay={200}>
          <a
            href={`mailto:${profile.email}`}
            className="mt-12 inline-block font-display text-[clamp(1.125rem,4.6vw,3.25rem)] [overflow-wrap:anywhere] font-medium tracking-tight hover:underline decoration-paper/30 decoration-2 underline-offset-8 transition-colors hover:decoration-paper"
          >
            {profile.email}
          </a>
        </Reveal>
        <ul className="mt-14 grid gap-px border-t border-paper/20 sm:grid-cols-2 lg:grid-cols-4">
          {contactLinks(profile, t).map((l) => (
            <li key={l.label} className="pt-5">
              <span className="block text-sm text-paper/60">{l.label}</span>
              <a
                href={l.href}
                {...(l.external
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
                className="mt-1 inline-block break-all hover:underline hover:underline-offset-4"
              >
                {l.value}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
