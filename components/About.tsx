/* eslint-disable @next/next/no-img-element */
import CountUp from "@/components/CountUp";
import Reveal from "@/components/Reveal";
import Section from "@/components/Section";
import type { Profile } from "@/lib/profile";

export default function About({
  profile,
  word,
}: {
  profile: Profile;
  word: string;
}) {
  return (
    <Section id="about" word={word} textColor="md:text-blueprint">
      <div className="grid gap-10 lg:grid-cols-9">
        <Reveal
          variant="blueprint"
          className="aspect-[4/5] w-full max-w-xs lg:col-span-3 rounded-lg"
        >
          <img
            src={
              "https://res.cloudinary.com/lk3lzsiy/image/upload/v1797440142/IMG_5742.jpg"
            }
            alt={profile.name}
            width={480}
            height={600}
            className="h-full w-full object-cover"
          />
        </Reveal>
        <div className="space-y-5 text-lg leading-relaxed lg:col-span-6">
          {profile.bio.map((p, i) => (
            <Reveal
              as="p"
              key={i}
              delay={i * 120}
              className={i === 0 ? "text-graphite" : "text-steel"}
            >
              {p}
            </Reveal>
          ))}
        </div>
      </div>
      <dl className="mt-16 grid gap-px overflow-hidden border border-line bg-line sm:grid-cols-2">
        {profile.facts.map((f, i) => (
          <Reveal
            key={f.label}
            delay={i * 100}
            className="flex items-baseline gap-5 bg-concrete p-6"
          >
            <dt className="order-2 text-steel">{f.label}</dt>
            <dd className="order-1 min-w-16 whitespace-nowrap font-display text-3xl font-medium text-blueprint">
              <CountUp text={f.value} />
            </dd>
          </Reveal>
        ))}
      </dl>
    </Section>
  );
}
