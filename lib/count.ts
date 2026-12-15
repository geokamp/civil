export type Count = { value: number; prefix: string; suffix: string };

/** Split "60+" into { value: 60, prefix: "", suffix: "+" }; null when there is no single whole number. */
export function parseCount(s: string): Count | null {
  const m = /^(\D*?)(\d+)(\D*)$/.exec(s.trim());
  if (!m) return null;
  return { prefix: m[1], value: Number(m[2]), suffix: m[3] };
}
