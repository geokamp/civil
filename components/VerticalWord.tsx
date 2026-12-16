import Reveal from "@/components/Reveal";

/**
 * A section's title. On a phone it is an ordinary heading. From tablet width up it is set large,
 * reading bottom to top, and drifts at its own speed while scrolling (data-parallax-local, see
 * ParallaxScroll); the max-md rule cancels that movement on phones.
 */
export default function VerticalWord({
  word,
  textColor,
}: {
  word: string;
  textColor?: string;
}) {
  return (
    <Reveal as="h2">
      <span
        data-vertical-word
        data-parallax="0.22"
        data-parallax-local
        className="block select-none max-md:![transform:none]"
      >
        <span
          data-word-text
          className={`block font-display text-2xl font-medium tracking-tight md:rotate-180 md:text-[clamp(5.5rem,9vw,8.5rem)] ${textColor || "md:text-blueprint-soft"}  md:leading-[0.8] md:tracking-[-0.04em]  md:[writing-mode:vertical-rl]`}
        >
          {word}
        </span>
      </span>
    </Reveal>
  );
}
