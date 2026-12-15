"use client";

import { useEffect } from "react";
import { prefersReducedMotion } from "@/lib/motion";

/** Moves every [data-parallax="<factor>"] element against the scroll, e.g. the hero grid. */
export default function ParallaxScroll() {
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-parallax]"));
    if (els.length === 0) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      for (const el of els) {
        const f = Number(el.dataset.parallax) || 0;
        el.style.transform = `translate3d(0, ${(y * f).toFixed(1)}px, 0)`;
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return null;
}
