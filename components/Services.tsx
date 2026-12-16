import Reveal from "@/components/Reveal";
import Section from "@/components/Section";
import type { Dictionary } from "@/lib/i18n";
import type { Profile } from "@/lib/profile";

type Props = { profile: Profile; t: Dictionary["services"]; word: string };

export default function Services({ profile, t, word }: Props) {
  // The section's name, set large and reading bottom to top, drifting slower than the list (see ParallaxScroll).
  const aside = (
    <div aria-hidden="true" data-vertical-word data-parallax="0.22" data-parallax-local className="mt-12 hidden select-none md:block">
      <span
        data-word-text
        className="block rotate-180 font-display text-[clamp(5.5rem,9vw,8.5rem)] font-medium leading-[0.8] tracking-[-0.04em] text-blueprint-soft [writing-mode:vertical-rl]"
      >
        {word}
      </span>
    </div>
  );
  return (
    <Section id="services" title={t.title} className="overflow-hidden bg-paper" aside={aside}>
      <ul className="border-b border-line">
        {profile.services.map((s, i) => (
          <Reveal as="li" variant="line" key={s.title} delay={i * 90} className="grid gap-2 py-7 sm:grid-cols-9 sm:gap-8">
            <h3 className="font-display text-xl font-medium tracking-tight sm:col-span-4">{s.title}</h3>
            <p className="leading-relaxed text-steel sm:col-span-5">{s.description}</p>
          </Reveal>
        ))}
      </ul>
    </Section>
  );
}
