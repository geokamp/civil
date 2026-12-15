import Reveal from "@/components/Reveal";

type Props = { id: string; title: string; children: React.ReactNode; className?: string };

/** Shared two-column section: heading on the left, content on the right. */
export default function Section({ id, title, children, className = "" }: Props) {
  return (
    <section id={id} className={`border-t border-line ${className}`}>
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 sm:py-28 md:grid-cols-12">
        <Reveal as="h2" className="font-display text-2xl font-medium tracking-tight md:col-span-3">
          {title}
        </Reveal>
        <div className="md:col-span-9">{children}</div>
      </div>
    </section>
  );
}
