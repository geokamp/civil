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

/** Adds per-pixel grain to what is on the canvas: `grain(rand)` returns the brightness shift for one pixel. */
function grain(g: CanvasRenderingContext2D, size: number, grainAt: () => number) {
  const img = g.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const k = grainAt();
    d[i] += k;
    d[i + 1] += k;
    d[i + 2] += k;
  }
  g.putImageData(img, 0, 0);
}

/** Fine trowelled render: base colour with soft speckle. */
export function renderSurface(base: string, seed: number, size = 512): Surface {
  const { c, g } = canvas(size);
  const r = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  // Mostly a faint grain, with the odd lighter or darker speck of sand.
  grain(g, size, () => {
    const n = r();
    return n < 0.06 ? 14 + r() * 10 : n > 0.94 ? -12 - r() * 10 : (r() - 0.5) * 6;
  });
  return surface(c);
}

/**
 * Clay roof tiles: courses run down the texture's x axis (the roof's slope), each tile
 * shaded so it reads as overlapping the one below, with a little colour variation.
 */
export function tileSurface(seed: number, size = 256): Surface {
  const { c, g } = canvas(size);
  const r = rng(seed);
  const courses = 8;
  const rows = 6;
  const cw = size / courses;
  const th = size / rows;
  g.fillStyle = "#7a3a24";
  g.fillRect(0, 0, size, size);
  for (let k = 0; k < courses; k++) {
    const x0 = k * cw;
    const shift = k % 2 ? th / 2 : 0;
    for (let j = -1; j <= rows; j++) {
      const y0 = j * th + shift;
      const tone = Math.floor(r() * 26) - 13;
      const grad = g.createLinearGradient(x0, 0, x0 + cw, 0);
      grad.addColorStop(0, `rgb(${196 + tone},${110 + tone * 0.6},${74 + tone * 0.4})`);
      grad.addColorStop(0.8, `rgb(${170 + tone},${88 + tone * 0.6},${58 + tone * 0.4})`);
      grad.addColorStop(1, `rgb(${120 + tone},${58 + tone * 0.5},${38 + tone * 0.3})`);
      g.fillStyle = grad;
      g.fillRect(x0 + 1, y0 + 1, cw - 2, th - 2);
    }
  }
  return surface(c);
}

/** Road asphalt: dark grey with light and dark aggregate. */
export function asphaltSurface(seed: number, size = 256): Surface {
  const { c, g } = canvas(size);
  const r = rng(seed);
  g.fillStyle = "#7d8083";
  g.fillRect(0, 0, size, size);
  grain(g, size, () => (r() - 0.5) * 34);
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
  const img = g.getImageData(0, 0, size, size);
  const d = img.data;
  // Short vertical blades: each shift carries on into the pixel below.
  for (let x = 0; x < size; x++) {
    let k = 0;
    for (let y = 0; y < size; y++) {
      if (r() < 0.5) k = (r() - 0.5) * 34;
      const i = (y * size + x) * 4;
      d[i] += k;
      d[i + 1] += k;
      d[i + 2] += k * 0.8;
    }
  }
  g.putImageData(img, 0, 0);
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
