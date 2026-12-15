"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    __revealReady?: boolean;
    __revealTimedOut?: boolean;
  }
}

/**
 * Inline script in <head>: turns on the scroll-reveal styles (html.js) before first paint,
 * and turns them off again if the app has not started within 4 s, so content is never stuck hidden.
 */
export const jsFlagScript =
  "document.documentElement.classList.add('js');" +
  "setTimeout(function(){if(!window.__revealReady){window.__revealTimedOut=true;document.documentElement.classList.remove('js')}},4000)";

/** Marks the app as started and re-adds html.js, which React drops when a language switch re-renders <html>. */
export default function JsFlag() {
  useEffect(() => {
    window.__revealReady = true;
    if (!window.__revealTimedOut) document.documentElement.classList.add("js");
  }, []);
  return null;
}
