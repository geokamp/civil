"use client";

import { useSyncExternalStore } from "react";

const buildYear = new Date().getFullYear();
const noop = () => () => {};

/** The current year: the build's year in the static HTML, the visitor's own year once the page runs. */
export default function Year() {
  return <>{useSyncExternalStore(noop, () => new Date().getFullYear(), () => buildYear)}</>;
}
