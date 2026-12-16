"use client";

import { useEffect } from "react";
import { prefersReducedMotion } from "@/lib/motion";

/**
 * Moves every [data-parallax="<factor>"] element against the scroll.
 * - Plain: offset = scrollY × factor (the hero grid, at the top of the page).
 * - With data-parallax-local: offset grows with the distance between the enclosing section's centre
 *   and the viewport's centre, so an element far down the page sits at rest when its section is centred.
 * Elements are looked up on every frame, so pages reached by client navigation work too.
 */
export default function ParallaxScroll() {
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const mid = window.innerHeight / 2;
      for (const el of document.querySelectorAll<HTMLElement>("[data-parallax]")) {
        const f = Number(el.dataset.parallax) || 0;
        let offset = y * f;
        const anchor = el.dataset.parallaxLocal !== undefined ? (el.closest("section") ?? el.parentElement) : null;
        if (anchor) {
          const r = anchor.getBoundingClientRect();
          offset = -(r.top + r.height / 2 - mid) * f;
        }
        el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return null;
}
