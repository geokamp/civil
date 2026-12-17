import * as THREE from "three";

/*
 * Materials drawn on a canvas at start-up, so the hero needs no image downloads.
 * Each function returns a colour map and a bump map (same drawing, read as height).
 * Sizes are in metres of facade per texture tile; see TILE in house.ts.
 */

export type Surface = { map: THREE.CanvasTexture; bump: THREE.CanvasTexture };

/** Small seeded random generator, so the textures look the same on every visit. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(size: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return { c, g: c.getContext("2d")! };
}

function surface(c: HTMLCanvasElement): Surface {
  const make = (srgb: boolean) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: make(true), bump: make(false) };
}

/** Fine trowelled render: base colour with soft speckle. */
export function renderSurface(base: string, seed: number, size = 512): Surface {
  const { c, g } = canvas(size);
  const r = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < size * size * 0.06; i++) {
    const light = r() > 0.5;
    g.fillStyle = light ? `rgba(255,255,255,${0.05 + r() * 0.07})` : `rgba(0,0,0,${0.04 + r() * 0.06})`;
    const s = 1 + r() * 2.2;
    g.fillRect(r() * size, r() * size, s, s);
  }
  return surface(c);
}

/** Dry-stacked stone: irregular, angular grey stones of mixed sizes with dark joints. */
export function stoneSurface(seed: number, size = 512): Surface {
  const { c, g } = canvas(size);
  const r = rng(seed);
  g.fillStyle = "#4a4c4e";
  g.fillRect(0, 0, size, size);
  // Courses of uneven height that add up to the tile, so it repeats without seams.
  const raw = Array.from({ length: 7 }, () => 0.7 + r() * 0.6);
  const sum = raw.reduce((a, b) => a + b, 0);
  let y0 = 0;
  for (const part of raw) {
    const rh = (part / sum) * size;
    let x = -r() * rh;
    while (x < size) {
      const w = rh * (0.7 + r() * 1.5);
      const cx = x + w / 2;
      const cy = y0 + rh / 2;
      const pts: [number, number][] = [];
      const n = 7 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + (r() - 0.5) * 0.5;
        // Push the outline towards the cell's corners so neighbouring stones nearly touch.
        const f = (0.92 + r() * 0.12) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)), 0.75);
        pts.push([cx + Math.cos(a) * (w / 2 - 1.5) * Math.min(f, 1.18), cy + Math.sin(a) * (rh / 2 - 1.5) * Math.min(f, 1.12)]);
      }
      const tone = 98 + Math.floor(r() * 95);
      const warm = Math.floor(r() * 12) - 6;
      const grad = g.createLinearGradient(cx - w / 2, cy - rh / 2, cx + w / 2, cy + rh / 2);
      grad.addColorStop(0, `rgb(${tone + 22 + warm},${tone + 22},${tone + 24 - warm})`);
      grad.addColorStop(1, `rgb(${tone - 18 + warm},${tone - 18},${tone - 15 - warm})`);
      // Draw with wrap-around so the tile repeats without seams.
      for (const dx of [0, -size, size])
        for (const dy of [0, -size, size]) {
          g.save();
          g.translate(dx, dy);
          g.beginPath();
          pts.forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py)));
          g.closePath();
          g.fillStyle = grad;
          g.fill();
          g.strokeStyle = "rgba(20,20,22,0.35)";
          g.lineWidth = 1.5;
          g.stroke();
          g.restore();
        }
      x += w;
    }
    y0 += rh;
  }
  // Fine grit over everything.
  for (let i = 0; i < size * size * 0.05; i++) {
    g.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.1)";
    g.fillRect(r() * size, r() * size, 1.5, 1.5);
  }
  return surface(c);
}

/** Timber boards running along the texture's x axis, with fine grain and board joints. */
export function timberSurface(seed: number, boards = 6, size = 512): Surface {
  const { c, g } = canvas(size);
  const r = rng(seed);
  const bh = size / boards;
  for (let b = 0; b < boards; b++) {
    const tone = r() * 18;
    g.fillStyle = `rgb(${142 + tone},${100 + tone * 0.7},${66 + tone * 0.4})`;
    g.fillRect(0, b * bh, size, bh);
    for (let i = 0; i < 26; i++) {
      const y = b * bh + r() * bh;
      g.strokeStyle = r() > 0.5 ? "rgba(70,40,20,0.16)" : "rgba(255,225,190,0.12)";
      g.lineWidth = 0.6 + r() * 1.4;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= size; x += 32) g.lineTo(x, y + Math.sin(x / 60 + i) * 1.5);
      g.stroke();
    }
    g.fillStyle = "rgba(40,24,12,0.55)";
    g.fillRect(0, b * bh, size, 2);
  }
  return surface(c);
}

/** Mown lawn: muted green with fine blades. */
export function lawnSurface(seed: number, size = 256): Surface {
  const { c, g } = canvas(size);
  const r = rng(seed);
  g.fillStyle = "#8ea56f";
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < size * size * 0.25; i++) {
    const d = r() * 30 - 15;
    g.fillStyle = `rgba(${110 + d},${140 + d},${85 + d},0.5)`;
    g.fillRect(r() * size, r() * size, 1, 2);
  }
  return surface(c);
}

/** Pale sky fading into the site's paper colour at the horizon, for the scene background. */
export function skyTexture(top: string, horizon: string, horizonAt = 0.3): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 2;
  c.height = 256;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, top);
  grad.addColorStop(horizonAt, horizon);
  grad.addColorStop(1, horizon);
  g.fillStyle = grad;
  g.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
