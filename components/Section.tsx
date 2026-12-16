import Reveal from "@/components/Reveal";
import VerticalWord from "@/components/VerticalWord";

/** Pass `title` for a plain heading, or `word` for a large vertical title that moves (VerticalWord). */
type Props = {
  id: string;
  title?: string;
  children: React.ReactNode;
  className?: string;
  textColor?: string;
  word?: string;
};

/** Shared two-column section: heading on the left, content on the right. */
export default function Section({
  id,
  title,
  children,
  className = "",
  word,
  textColor,
}: Props) {
  return (
    <section
      id={id}
      className={`border-t border-line ${word ? "overflow-hidden" : ""} ${className}`}
    >
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 sm:py-28 md:grid-cols-12">
        <div className="md:col-span-3">
          {word ? (
            <VerticalWord word={word} textColor={textColor} />
          ) : (
            <Reveal
              as="h2"
              className="font-display text-2xl font-medium tracking-tight"
            >
              {title}
            </Reveal>
          )}
        </div>
        <div className="md:col-span-9">{children}</div>
      </div>
    </section>
  );
}
