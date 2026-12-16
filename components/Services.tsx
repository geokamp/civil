import Reveal from "@/components/Reveal";
import Section from "@/components/Section";
import type { Dictionary } from "@/lib/i18n";
import type { Profile } from "@/lib/profile";

type Props = { profile: Profile; t: Dictionary["services"]; word: string };

export default function Services({ profile, t, word }: Props) {
  return (
    <Section id="services" title={t.title} className="bg-paper" word={word}>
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
