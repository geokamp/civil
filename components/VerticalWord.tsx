/**
 * A section's name set large and pale, reading bottom to top under its heading.
 * It drifts at its own speed while scrolling (data-parallax-local, see ParallaxScroll).
 * Decorative: the heading already says it, so screen readers skip it. Shown from tablet width up.
 */
export default function VerticalWord({ word }: { word: string }) {
  return (
    <div aria-hidden="true" data-vertical-word data-parallax="0.22" data-parallax-local className="mt-12 hidden select-none md:block">
      <span
        data-word-text
        className="block rotate-180 font-display text-[clamp(5.5rem,9vw,8.5rem)] font-medium leading-[0.8] tracking-[-0.04em] text-blueprint-soft [writing-mode:vertical-rl]"
      >
        {word}
      </span>
    </div>
  );
}
