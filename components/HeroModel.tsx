"use client";

import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/lib/motion";
import { BlueprintSheet, ColourHouse } from "@/components/HeroHouse";
import type { SceneHandle } from "@/components/hero3d/scene";

type Props = { alt: string };
type Mode = "loading" | "3d" | "fallback";

/** True when this browser can create a WebGL context. Releases the test context at once. */
/** Resolves once the page's load event has fired and the browser has a quiet moment (at most 1.5 s later). */
function afterLoadAndIdle(): Promise<void> {
  return new Promise((resolve) => {
    const idle = () =>
      "requestIdleCallback" in window ? requestIdleCallback(() => resolve(), { timeout: 1500 }) : setTimeout(resolve, 200);
    if (document.readyState === "complete") idle();
    else addEventListener("load", idle, { once: true });
  });
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/*
 * The hero's live 3D model: the blueprint sheet shows while three.js loads (after first
 * paint, via dynamic import), then the house builds itself. Without WebGL, or if loading
 * fails, the flat colour house shows instead.
 */
export default function HeroModel({ alt }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<SceneHandle | null>(null);
  const [mode, setMode] = useState<Mode>("loading");
  const [build, setBuild] = useState<"playing" | "done">("playing");
  const [interactive, setInteractive] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const host = hostRef.current;
    const fail = () => {
      if (cancelled) return;
      handleRef.current?.dispose();
      handleRef.current = null;
      setMode("fallback");
      setBuild("done");
    };
    (async () => {
      try {
        if (!host || !hasWebGL()) throw new Error("WebGL unavailable");
        // The 3D code is the heaviest part of the page: start it once the page has loaded and the browser is idle.
        await afterLoadAndIdle();
        if (cancelled) return;
        const { mountScene } = await import("@/components/hero3d/scene");
        if (cancelled) return;
        const isReduced = prefersReducedMotion();
        const fine = window.matchMedia("(pointer: fine)").matches;
        handleRef.current = mountScene(host, {
          reduced: isReduced,
          interactive: fine,
          onDone: () => !cancelled && setBuild("done"),
          onRestart: () => !cancelled && setBuild("playing"),
          onFail: fail,
        });
        setInteractive(fine);
        setMode("3d");
      } catch {
        fail();
      }
    })();
    return () => {
      cancelled = true;
      handleRef.current?.dispose();
      handleRef.current = null;
    };
  }, []);

  return (
    <figure className="relative">
      <div
        role="img"
        aria-label={alt}
        data-hero-model={mode}
        data-build={build}
        data-interactive={interactive ? "true" : "false"}
        className="relative aspect-[4/3] w-full overflow-hidden rounded-[3px] bg-paper shadow-[0_30px_60px_-30px_rgba(31,35,40,0.45)] ring-1 ring-graphite/10"
      >
        <div ref={hostRef} className="absolute inset-0" />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${mode === "loading" ? "opacity-100" : "opacity-0"}`}
        >
          {mode !== "fallback" && <BlueprintSheet />}
        </div>
        {mode === "fallback" && <ColourHouse />}
      </div>
    </figure>
  );
}
