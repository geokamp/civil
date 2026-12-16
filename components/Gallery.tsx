"use client";
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useRef, useState } from "react";
import Reveal from "@/components/Reveal";

type Labels = { open: string; close: string; next: string; prev: string };
type Props = { images: string[]; title: string; labels: Labels };

/** Thumbnail grid that opens a full-screen viewer (native <dialog>: focus stays inside, Esc closes). */
export default function Gallery({ images, title, labels }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const [index, setIndex] = useState(0);

  const open = (i: number, button: HTMLButtonElement) => {
    opener.current = button;
    setIndex(i);
    dialog.current?.showModal();
    document.documentElement.classList.add("overflow-hidden");
  };
  const close = useCallback(() => dialog.current?.close(), []);
  const step = useCallback(
    (d: number) => setIndex((i) => (i + d + images.length) % images.length),
    [images.length],
  );

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const onClose = () => {
      document.documentElement.classList.remove("overflow-hidden");
      opener.current?.focus();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    el.addEventListener("close", onClose);
    el.addEventListener("keydown", onKey);
    return () => {
      el.removeEventListener("close", onClose);
      el.removeEventListener("keydown", onKey);
    };
  }, [step]);

  return (
    <>
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {images.map((src, i) => (
          <li key={src}>
            <button
              type="button"
              onClick={(e) => open(i, e.currentTarget)}
              aria-label={`${labels.open} ${i + 1} / ${images.length}`}
              className="group block w-full"
              data-gallery-thumb
            >
              <Reveal
                as="span"
                variant="blueprint"
                delay={i * 100}
                className="block aspect-[4/3] bg-blueprint-soft overflow-hidden rounded-2xl"
              >
                <img
                  src={src}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
              </Reveal>
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        aria-label={title}
        onClick={(e) => e.target === e.currentTarget && close()}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-graphite/95 p-0 text-paper backdrop:bg-graphite/80"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between px-5 py-4 text-sm sm:px-8">
            <span aria-live="polite" className="tabular-nums">
              {index + 1} / {images.length}
            </span>
            <button
              type="button"
              onClick={close}
              className="rounded-sm px-3 py-2 font-medium hover:bg-paper/10"
              data-gallery-close
            >
              {labels.close}
            </button>
          </div>
          <div
            className="relative flex min-h-0 flex-1 items-center justify-center px-5 pb-8 sm:px-20"
            onClick={(e) => e.target === e.currentTarget && close()}
          >
            <img
              src={images[index]}
              alt={`${title} ${index + 1}`}
              className="max-h-full max-w-full object-contain"
              data-gallery-image
            />
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label={labels.prev}
              className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full p-3 text-2xl hover:bg-paper/10 sm:left-5"
            >
              <span aria-hidden="true">‹</span>
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label={labels.next}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-3 text-2xl hover:bg-paper/10 sm:right-5"
            >
              <span aria-hidden="true">›</span>
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
