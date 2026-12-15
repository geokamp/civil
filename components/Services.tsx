import Section from "@/components/Section";
import type { Dictionary } from "@/lib/i18n";
import type { Profile } from "@/lib/profile";

export default function Services({ profile, t }: { profile: Profile; t: Dictionary["services"] }) {
  return (
    <Section id="services" title={t.title}>
      <ul className="divide-y divide-line border-y border-line">
        {profile.services.map((s) => (
          <li key={s.title} className="grid gap-2 py-7 sm:grid-cols-9 sm:gap-8">
            <h3 className="font-display text-xl font-medium tracking-tight sm:col-span-4">{s.title}</h3>
            <p className="leading-relaxed text-steel sm:col-span-5">{s.description}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
