"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/**
 * The current year: `buildYear` in the static HTML and during hydration, the visitor's own year
 * once the page runs. `buildYear` must come from the server (a prop): computed in this client
 * module it would be the visitor's year, and in a new year hydration would not match the HTML.
 */
export default function Year({ buildYear }: { buildYear: number }) {
  return <>{useSyncExternalStore(noop, () => new Date().getFullYear(), () => buildYear)}</>;
}
