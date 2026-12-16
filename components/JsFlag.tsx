"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    __revealReady?: boolean;
    __revealTimedOut?: boolean;
  }
}

/** Marks the app as started and re-adds html.js, which React drops when a language switch re-renders <html>. */
export default function JsFlag() {
  useEffect(() => {
    window.__revealReady = true;
    if (!window.__revealTimedOut) document.documentElement.classList.add("js");
  }, []);
  return null;
}
