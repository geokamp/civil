/**
 * Inline script in <head>: turns on the scroll-reveal styles (html.js) before first paint,
 * and turns them off again if the app has not started within 4 s, so content is never stuck hidden.
 *
 * Keep this in a plain (non-"use client") module. Exported from a client module, the string
 * reaches the server layout as a client reference: the RSC payload then carries a pointer to a
 * JS chunk instead of the text, <head> suspends during hydration until that chunk loads, and
 * on a slow load React's replay of <head> loses its place in <body> → React error #418.
 */
export const jsFlagScript =
  "document.documentElement.classList.add('js');" +
  "setTimeout(function(){if(!window.__revealReady){window.__revealTimedOut=true;document.documentElement.classList.remove('js')}},4000)";
