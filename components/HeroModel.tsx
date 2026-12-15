"use client";

import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/lib/motion";
import { BlueprintSheet, ColourHouse } from "@/components/HeroHouse";
import type { SceneHandle } from "@/components/hero3d/scene";

type Props = { alt: string; caption: string; replayLabel: string };
type Mode = "loading" | "3d" | "fallback";

/** True when this browser can create a WebGL context. Releases the test context at once. */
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
export default function HeroModel({ alt, caption, replayLabel }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<SceneHandle | null>(null);
  const [mode, setMode] = useState<Mode>("loading");
  const [build, setBuild] = useState<"playing" | "done">("playing");
  const [reduced, setReduced] = useState(false);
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
        const { mountScene } = await import("@/components/hero3d/scene");
        if (cancelled) return;
        const isReduced = prefersReducedMotion();
        const fine = window.matchMedia("(pointer: fine)").matches;
        handleRef.current = mountScene(host, {
          reduced: isReduced,
          interactive: fine,
          onDone: () => !cancelled && setBuild("done"),
          onFail: fail,
        });
        setReduced(isReduced);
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

  const replay = () => {
    setBuild("playing");
    handleRef.current?.replay();
  };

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
      <figcaption className="mt-3 flex items-center justify-between gap-4 text-sm text-steel">
        <span>{caption}</span>
        {mode === "3d" && !reduced && (
          <button
            type="button"
            onClick={replay}
            className="rounded-sm px-2 py-1 font-medium text-graphite underline decoration-line underline-offset-4 hover:decoration-blueprint"
          >
            {replayLabel}
          </button>
        )}
      </figcaption>
    </figure>
  );
}
