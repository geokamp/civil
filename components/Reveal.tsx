"use client";

import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/motion";

type Variant = "rise" | "line" | "blueprint";
type Props = {
  as?: "div" | "span" | "li" | "p" | "h2" | "h3" | "section" | "dl";
  variant?: Variant;
  /** Stagger delay in milliseconds. */
  delay?: number;
  className?: string;
  children: React.ReactNode;
};

/**
 * Plays its entrance every time it scrolls into view: it reveals once it is 15% in view,
 * and resets only after it has left the screen completely, so the reset is never seen.
 * Hidden styles apply only under html.js, which JsFlag removes if the app fails to start,
 * so the content never stays hidden.
 */
export default function Reveal({ as = "div", variant = "rise", delay = 0, className = "", children }: Props) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const show = () => el.setAttribute("data-revealed", "");
    if (prefersReducedMotion() || typeof IntersectionObserver === "undefined") return show();
    const enter = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && show(), {
      threshold: 0.15,
      rootMargin: "0px 0px -5% 0px",
    });
    const leave = new IntersectionObserver((entries) => {
      if (entries.every((e) => !e.isIntersecting)) el.removeAttribute("data-revealed");
    });
    enter.observe(el);
    leave.observe(el);
    return () => {
      enter.disconnect();
      leave.disconnect();
    };
  }, []);

  const Tag = as as "div";
  return (
    <Tag
      ref={ref as React.RefObject<HTMLDivElement>}
      className={`reveal-${variant} ${className}`}
      style={{ "--d": `${delay}ms` } as React.CSSProperties}
    >
      {children}
    </Tag>
  );
}
