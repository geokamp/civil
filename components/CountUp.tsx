"use client";

import { useEffect, useRef, useState } from "react";
import { parseCount } from "@/lib/count";
import { prefersReducedMotion } from "@/lib/motion";

/** Counts a number like "60+" up from zero each time it scrolls into view; other text renders as is. */
export default function CountUp({ text, duration = 1400 }: { text: string; duration?: number }) {
  const parsed = parseCount(text);
  const ref = useRef<HTMLSpanElement>(null);
  const [n, setN] = useState<number | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!parsed || !el || prefersReducedMotion() || typeof IntersectionObserver === "undefined") return;
    let raf = 0;
    let counted = false;
    const io = new IntersectionObserver(
      (entries) => {
        const e = entries[entries.length - 1];
        if (e.intersectionRatio >= 0.6 && !counted) {
          counted = true;
          const start = performance.now();
          const tick = (now: number) => {
            const t = Math.min(1, (now - start) / duration);
            setN(Math.round(parsed.value * (1 - Math.pow(1 - t, 3))));
            if (t < 1) raf = requestAnimationFrame(tick);
          };
          raf = requestAnimationFrame(tick);
        } else if (!e.isIntersecting && counted) {
          // Fully off screen: reset to zero so the count plays again on the way back.
          counted = false;
          cancelAnimationFrame(raf);
          setN(0);
        }
      },
      { threshold: [0, 0.6] },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [parsed?.value, duration]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!parsed) return <span>{text}</span>;
  return (
    <span ref={ref} className="tabular-nums">
      {parsed.prefix}
      {n ?? parsed.value}
      {parsed.suffix}
    </span>
  );
}
