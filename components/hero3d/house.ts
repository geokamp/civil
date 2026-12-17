import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { FLOORS, type BuildState } from "@/lib/build-timeline";
import { asphaltSurface, lawnSurface, renderSurface, tileSurface, timberSurface, type Surface } from "./textures";

/*
 * The hero's house, in metres. Origin: on the ground at the centre of the main block.
 * The street corner of the plot is towards +X / +Z, where the camera stands.
 *
 * An L-shaped two-storey house in sand-coloured render:
 *  - main block A (axes A–C × 1–3) with a tall block on top under a tiled mono-pitch roof
 *    that falls towards the street;
 *  - a back wing B (axes C–D × 2–3), also with a top floor under a tiled roof, this one
 *    falling towards the patio-side street, and a tall white fin at its far end;
 *  - two white rendered frames, cantilevered at first-floor level, around the balconies;
 *  - dark-framed glazing, raised concrete terraces, and a corner plot with a low wall,
 *    railings, lawn, patio, trees, pavement and road.
 * Change sizes and colours here.
 */
const STOREY = 3.2;
const FOUND = 0.4;
const COL = 0.3;
const BEAM_W = 0.3;
const BEAM_D = 0.5;
const SLAB = 0.2;
const WALL = 0.34; // thicker than the columns, so the finished walls hide the frame
const HW = WALL / 2;

const XS = [-5, -1.75, 1.5, 5]; // axes A–D
const ZS = [5, -1, -5]; // axes 1–3 (1 at the street side)
const A = { x1: -5, x2: 1.5, z1: -5, z2: 5 }; // main block
const B = { x1: 1.5, x2: 5, z1: -5, z2: -1 }; // back volume
const TALL = { x1: -3.5, x2: 1.5, z1: -3, z2: 5, low: 2.6, high: 3.8 }; // tall block above the roof; its roof falls towards the street
const B_TOP = { low: 2.3, high: 3.0 }; // the back wing's top floor; its roof falls towards the patio-side street

const Y1 = FOUND + STOREY; // first floor level
const ROOF = FOUND + FLOORS * STOREY; // top of the roof slab
const PLOT = { x1: -10, x2: 10, z1: -10.5, z2: 10.5 };
const GATES = { front: [-8.8, -5.6], side: [-8.4, -5.6], door: [-0.3, 0.7] }; // drive gaps and the garden gate
const ENTRY = [-0.25, 0.65]; // the front door, on the main block's patio side
const PAVE = 2.5; // pavement width
const ROAD = 7;

const COLOURS = {
  concrete: "#b9bcb7",
  sand: "#d8cbb2",
  white: "#efeeea",
  frame: "#2a2c2f",
  glass: "#4f6475",
  terrace: "#cdcac2",
  paving: "#c9c4b8",
  pavement: "#dad7cf",
  ground: "#f7f7f5",
  field: "#93ad6c",
  hills: "#56744a",
  grid: "#c9ccc6",
  blueprint: "#1e3a8a",
  edge: "#4b5157",
  trunk: "#6b5846",
  umbrella: "#3f8a3c",
  flowers: "#b8473b",
  leaves: ["#5d7b4c", "#6c8957", "#7b9762", "#56724a"],
  young: ["#7f9e55", "#8aa95f"],
};
const GLASS_OPACITY = 0.92;
/** Metres covered by one texture tile. */
const TILE = { render: 2.2, lawn: 3, paving: 2, tiles: 2.4, asphalt: 4 };

/** An opening in a wall, in wall-local metres from its bottom-left corner (seen from outside). */
type Opening = { x: number; y: number; w: number; h: number; cols?: number; rows?: number; door?: boolean };
type Pt = [number, number];

export type House = { group: THREE.Group; apply(s: BuildState): void; dispose(): void };

/** UVs in metres (divided by `tile`), taken from the face direction, so textures keep one scale on every box. */
function metricUV(g: THREE.BufferGeometry, tile: number) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const [ax, ay, az] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    const [u, v] = ax >= ay && ax >= az ? [p.getZ(i), p.getY(i)] : ay >= az ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)];
    uv[i * 2] = u / tile;
    uv[i * 2 + 1] = v / tile;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

/** A box between two corners, as geometry in place (for merging). */
function boxBetween([x1, y1, z1]: number[], [x2, y2, z2]: number[]) {
  const g = new THREE.BoxGeometry(x2 - x1, y2 - y1, z2 - z1);
  g.translate((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
  return g;
}

/** A railing of dark posts and horizontal bars along an axis-aligned line, as geometry pieces. */
function railing(out: THREE.BufferGeometry[], [ax, az]: Pt, [bx, bz]: Pt, y: number, h = 1, bars = 5, step = 1.6) {
  const len = Math.hypot(bx - ax, bz - az);
  const n = Math.max(1, Math.round(len / step));
  for (let i = 0; i <= n; i++) {
    const px = ax + ((bx - ax) * i) / n;
    const pz = az + ((bz - az) * i) / n;
    out.push(boxBetween([px - 0.03, y, pz - 0.03], [px + 0.03, y + h, pz + 0.03]));
  }
  const alongX = Math.abs(bx - ax) > Math.abs(bz - az);
  for (let j = 1; j <= bars; j++) {
    const yy = y + (h * j) / bars - 0.02;
    const [x1, x2] = alongX ? [Math.min(ax, bx), Math.max(ax, bx)] : [ax - 0.015, ax + 0.015];
    const [z1, z2] = alongX ? [az - 0.015, az + 0.015] : [Math.min(az, bz), Math.max(az, bz)];
    out.push(boxBetween([x1, yy, z1], [x2, yy + 0.035, z2]));
  }
}

export function createHouse(): House {
  const group = new THREE.Group();
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);
  const kept = (s: Surface) => (keep(s.map), keep(s.bump), s);

  const surf = {
    sand: kept(renderSurface(COLOURS.sand, 11)),
    white: kept(renderSurface(COLOURS.white, 12)),
    terrace: kept(renderSurface(COLOURS.terrace, 13, 256)),
    paving: kept(renderSurface(COLOURS.paving, 14, 256)),
    pavement: kept(renderSurface(COLOURS.pavement, 15, 256)),
    tiles: kept(tileSurface(16)),
    asphalt: kept(asphaltSurface(17)),
    lawn: kept(lawnSurface(18)),
    timber: kept(timberSurface(19, 6)),
  };
  const textured = (s: Surface, opts: THREE.MeshStandardMaterialParameters = {}) =>
    keep(new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bump, bumpScale: 1, roughness: 0.92, ...opts }));
  /** Ground surfaces seen from afar: colour only, no bump (one texture upload instead of two). */
  const ground2d = (s: Surface, opts: THREE.MeshStandardMaterialParameters = {}) =>
    keep(new THREE.MeshStandardMaterial({ map: s.map, roughness: 0.95, ...opts }));

  const mat = {
    concrete: keep(new THREE.MeshStandardMaterial({ color: COLOURS.concrete, roughness: 0.92 })),
    sand: textured(surf.sand),
    white: textured(surf.white),
    terrace: ground2d(surf.terrace),
    paving: ground2d(surf.paving),
    pavement: ground2d(surf.pavement),
    tiles: textured(surf.tiles, { bumpScale: 2, roughness: 0.8 }),
    asphalt: ground2d(surf.asphalt, { roughness: 1 }),
    lawn: ground2d(surf.lawn, { roughness: 1 }),
    timber: textured(surf.timber, { bumpScale: 0.6, roughness: 0.7 }),
    lane: keep(new THREE.MeshStandardMaterial({ color: "#f2f1ec", roughness: 0.9 })),
    frame: keep(new THREE.MeshStandardMaterial({ color: COLOURS.frame, roughness: 0.45, metalness: 0.4 })),
    glass: keep(
      new THREE.MeshStandardMaterial({ color: COLOURS.glass, roughness: 0.15, metalness: 0.15, transparent: true, opacity: 0 }),
    ),
    umbrella: keep(new THREE.MeshStandardMaterial({ color: COLOURS.umbrella, roughness: 0.85, side: THREE.DoubleSide })),
    hills: keep(new THREE.MeshStandardMaterial({ color: COLOURS.hills, roughness: 1 })),
    trunk: keep(new THREE.MeshStandardMaterial({ color: COLOURS.trunk, roughness: 0.95 })),
    flowers: keep(new THREE.MeshStandardMaterial({ color: COLOURS.flowers, roughness: 0.9 })),
    leaves: COLOURS.leaves.map((c) => keep(new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }))),
    young: COLOURS.young.map((c) => keep(new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }))),
    edge: keep(new THREE.LineBasicMaterial({ color: COLOURS.edge, transparent: true, opacity: 0.35 })),
    lines: keep(new THREE.LineBasicMaterial({ color: COLOURS.blueprint, transparent: true, opacity: 0, depthWrite: false })),
  };

  /** A mesh that casts and receives shadows. */
  const plain = (geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[]) => {
    keep(geo);
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  /** A mesh with dark model edges, like an engineer's 3D view; the edges fade once the house is finished. */
  const solid = (geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[]) => {
    const mesh = plain(geo, m);
    mesh.add(new THREE.LineSegments(keep(new THREE.EdgesGeometry(geo, 30)), mat.edge));
    return mesh;
  };
  /** A box whose base sits at y=0 (so scale.y grows it upwards) and whose start is at x=0 / z=0 when asked. */
  const box = (w: number, h: number, d: number, anchor: "base" | "startX" | "startZ" = "base") => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(anchor === "startX" ? w / 2 : 0, h / 2, anchor === "startZ" ? d / 2 : 0);
    return g;
  };
  /** A box between two corners [x1, y1, z1] – [x2, y2, z2], placed with its base at y1, textured in metres. */
  const span = (m: THREE.Material, [x1, y1, z1]: number[], [x2, y2, z2]: number[], tile = TILE.render, edges = true) => {
    const geo = metricUV(box(x2 - x1, y2 - y1, z2 - z1), tile);
    const mesh = edges ? solid(geo, m) : plain(geo, m);
    mesh.position.set((x1 + x2) / 2, y1, (z1 + z2) / 2);
    return mesh;
  };

  /** Collects the pieces of one object by material and merges each set into a single mesh (fewer draw calls). */
  const bunch = () => {
    const sets = new Map<THREE.Material, THREE.BufferGeometry[]>();
    return {
      add(m: THREE.Material, geo: THREE.BufferGeometry, x: number, y: number, z: number) {
        geo.translate(x, y, z);
        if (!sets.has(m)) sets.set(m, []);
        sets.get(m)!.push(geo);
      },
      into(parent: THREE.Object3D, shadows = true) {
        for (const [m, gs] of sets) {
          const mesh = plain(mergeGeometries(gs), m);
          mesh.castShadow = shadows;
          parent.add(mesh);
          gs.forEach((g) => g.dispose());
        }
      },
    };
  };
  type Bunch = ReturnType<typeof bunch>;

  // --- Ground: paper plane with a faint metre grid; it turns into a field with the garden ---
  const groundMat = keep(new THREE.MeshStandardMaterial({ color: COLOURS.ground, roughness: 1 }));
  const paper = new THREE.Color(COLOURS.ground);
  const field = new THREE.Color(COLOURS.field);
  const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(400, 400)), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);
  const grid = new THREE.GridHelper(40, 40, COLOURS.grid, COLOURS.grid);
  const gridMat = grid.material as THREE.Material;
  gridMat.transparent = true;
  gridMat.opacity = 0.45;
  keep(grid.geometry);
  keep(gridMat);
  grid.position.y = 0.005;
  group.add(grid);

  // --- Blueprint plan on the ground: L-shaped footprint, grid axes, axis bubbles ------
  const EXT = 1.5;
  const seg: number[] = [];
  const line = (x1: number, z1: number, x2: number, z2: number) => seg.push(x1, 0.02, z1, x2, 0.02, z2);
  for (const x of XS) line(x, A.z1 - EXT, x, A.z2 + EXT);
  for (const z of ZS) line(A.x1 - EXT, z, B.x2 + EXT, z);
  const outline: Pt[] = [
    [A.x1, A.z2], [A.x2, A.z2], [A.x2, B.z2], [B.x2, B.z2], [B.x2, A.z1], [A.x1, A.z1],
  ].map(([x, z]) => [x + Math.sign(x) * HW, z + Math.sign(z) * HW] as Pt);
  outline.forEach(([x, z], i) => {
    const [nx, nz] = outline[(i + 1) % outline.length];
    line(x, z, nx, nz);
  });
  const planGeo = keep(new THREE.BufferGeometry());
  planGeo.setAttribute("position", new THREE.Float32BufferAttribute(seg, 3));
  const plan = new THREE.LineSegments(planGeo, mat.lines);
  plan.renderOrder = 1;
  group.add(plan);
  const vertexCount = seg.length / 3;

  const bubbleMats: THREE.MeshBasicMaterial[] = [];
  const bubble = (label: string, x: number, z: number) => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    g.strokeStyle = g.fillStyle = COLOURS.blueprint;
    g.lineWidth = 6;
    g.beginPath();
    g.arc(64, 64, 56, 0, Math.PI * 2);
    g.stroke();
    g.font = "600 64px system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(label, 64, 68);
    const tex = keep(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const m = keep(new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false }));
    bubbleMats.push(m);
    const mesh = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.1, 1.1)), m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.03, z);
    group.add(mesh);
  };
  XS.forEach((x, i) => bubble("ABCD"[i], x, A.z2 + EXT + 0.6));
  ZS.forEach((z, i) => bubble(String(i + 1), A.x1 - EXT - 0.6, z));

  // --- Foundation (one slab per volume) --------------------------------------------
  const foundation = [A, B].map(({ x1, x2, z1, z2 }) => {
    const f = solid(box(x2 - x1 + 0.9, FOUND, z2 - z1 + 0.9), mat.concrete);
    f.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    group.add(f);
    return f;
  });

  // --- Frame, floor by floor: columns on the grid, beams along the axes, slabs -----
  const colAt: Pt[] = [];
  for (const x of XS.slice(0, 3)) for (const z of ZS) colAt.push([x, z]);
  colAt.push([B.x2, B.z2], [B.x2, B.z1]);
  const beamsX: [number, number, number][] = [
    [A.z2, A.x1, A.x2],
    [B.z2, A.x1, B.x2],
    [A.z1, A.x1, B.x2],
  ]; // [z, from x, to x]
  const beamsZ: [number, number, number][] = [
    [XS[0], A.z1, A.z2],
    [XS[1], A.z1, A.z2],
    [XS[2], A.z1, A.z2],
    [XS[3], B.z1, B.z2],
  ]; // [x, from z, to z]
  const columns: THREE.Object3D[][] = [];
  const beams: { o: THREE.Object3D; axis: "x" | "z" }[][] = [];
  const slabs: THREE.Object3D[][] = [];
  for (let f = 0; f < FLOORS; f++) {
    const base = FOUND + f * STOREY;
    const top = base + STOREY;
    const cs = colAt.map(([x, z]) => {
      const c = solid(box(COL, STOREY - SLAB, COL), mat.concrete);
      c.position.set(x, base, z);
      return c;
    });
    const bs = [
      ...beamsX.map(([z, x1, x2]) => {
        const b = solid(box(x2 - x1 + COL, BEAM_D, BEAM_W, "startX"), mat.concrete);
        b.position.set(x1 - COL / 2, top - BEAM_D, z);
        return { o: b, axis: "x" as const };
      }),
      ...beamsZ.map(([x, z1, z2]) => {
        const b = solid(box(BEAM_W, BEAM_D, z2 - z1 + COL, "startZ"), mat.concrete);
        b.position.set(x, top - BEAM_D, z1 - COL / 2);
        return { o: b, axis: "z" as const };
      }),
    ];
    const ss = [A, B].map(({ x1, x2, z1, z2 }) => {
      const s = solid(box(x2 - x1 + COL, SLAB, z2 - z1 + COL, "startX"), mat.concrete);
      s.position.set(x1 - COL / 2, top - SLAB, (z1 + z2) / 2);
      return s;
    });
    [...cs, ...bs.map((b) => b.o), ...ss].forEach((o) => group.add(o));
    columns.push(cs);
    beams.push(bs);
    slabs.push(ss);
  }

  // --- Walls, with dark-framed glazing in their openings ---------------------------
  const H = STOREY - SLAB;
  /** A wall `w` long whose top runs from `hl` (left end) to `hr` (right end), with holes. */
  const wallGeo = (w: number, openings: Opening[], hl: number, hr: number) => {
    const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(w, 0), new THREE.Vector2(w, hr), new THREE.Vector2(0, hl)]);
    for (const { x, y, w: ow, h: oh } of openings)
      shape.holes.push(new THREE.Path([new THREE.Vector2(x, y), new THREE.Vector2(x, y + oh), new THREE.Vector2(x + ow, y + oh), new THREE.Vector2(x + ow, y)]));
    const g = new THREE.ExtrudeGeometry(shape, { depth: WALL, bevelEnabled: false });
    g.translate(-w / 2, 0, -HW);
    return metricUV(g, TILE.render);
  };
  /** Glass with a dark frame and a grid of mullions, centred at (cx, cy) in the wall. */
  const glazing = (b: Bunch, cx: number, cy: number, w: number, h: number, cols: number, rows: number) => {
    b.add(mat.glass, new THREE.BoxGeometry(w, h, 0.03), cx, cy, 0.02);
    const bar = (bw: number, bh: number, x: number, y: number) => b.add(mat.frame, new THREE.BoxGeometry(bw, bh, 0.12), x, y, 0.04);
    const t = 0.07;
    bar(w, t, cx, cy - h / 2 + t / 2);
    bar(w, t, cx, cy + h / 2 - t / 2);
    bar(t, h, cx - w / 2 + t / 2, cy);
    bar(t, h, cx + w / 2 - t / 2, cy);
    for (let i = 1; i < cols; i++) bar(0.05, h, cx - w / 2 + (w * i) / cols, cy);
    for (let j = 1; j < rows; j++) bar(w, 0.05, cx, cy - h / 2 + (h * j) / rows);
  };
  const walls: THREE.Object3D[] = [];
  type Side = "+z" | "-z" | "+x" | "-x";
  const ROT: Record<Side, number> = { "+z": 0, "-z": Math.PI, "+x": Math.PI / 2, "-x": -Math.PI / 2 };
  /**
   * A wall on the face `side` of a volume, along its axis line `at`, from `a` to `b` on the other axis.
   * Walls along x run past the corner columns; walls along z fit between them.
   * Openings are given in world metres along the wall (`from`, `to`), converted to wall-local here.
   */
  const addWall = (
    side: Side,
    at: number,
    [a, b]: [number, number],
    y: number,
    openings: { from: number; to: number; y: number; h: number; cols?: number; rows?: number; door?: boolean }[] = [],
    [hl, hr]: [number, number] = [H, H],
  ) => {
    const alongX = side === "+z" || side === "-z";
    const [lo, hi] = alongX ? [Math.min(a, b) - HW, Math.max(a, b) + HW] : [Math.min(a, b) + HW, Math.max(a, b) - HW];
    const w = hi - lo;
    const mid = (lo + hi) / 2;
    // Wall-local x runs left to right as seen from outside the face.
    const local = (v: number) => (side === "+z" || side === "-x" ? v - lo : hi - v);
    const ops: Opening[] = openings.map((o) => {
      const [p, q] = [local(o.from), local(o.to)].sort((m, n) => m - n);
      return { x: p, y: o.y, w: q - p, h: o.h, cols: o.cols, rows: o.rows, door: o.door };
    });
    const wall = solid(wallGeo(w, ops, hl, hr), mat.sand);
    if (alongX) wall.position.set(mid, y, at);
    else wall.position.set(at, y, mid);
    wall.rotation.y = ROT[side];
    const glass = bunch();
    for (const o of ops) {
      const [cx, cy] = [o.x + o.w / 2 - w / 2, o.y + o.h / 2];
      if (o.door) glass.add(mat.frame, new THREE.BoxGeometry(o.w, o.h, 0.08), cx, cy, 0.03);
      else glazing(glass, cx, cy, o.w, o.h, o.cols ?? 1, o.rows ?? 1);
    }
    glass.into(wall, false);
    group.add(wall);
    walls.push(wall);
  };
  const SLIT = { from: 0.2, to: 0.85 }; // the narrow windows stacked up the tall block's side
  for (const [f, y] of [[0, FOUND], [1, Y1]] as const) {
    const gf = f === 0;
    // Main block, street side (+z): big glass doors under the left balcony frame.
    addWall("+z", A.z2, [A.x1, A.x2], y, gf
      ? [{ from: -3.9, to: -0.6, y: 0, h: 2.5, cols: 3 }]
      : [{ from: -4.6, to: -3.8, y: 0.9, h: 1.4 }, { from: -2.9, to: -1.0, y: 0, h: 2.4, cols: 2 }]);
    // Main block, patio side (+x): the front door in the corner, and a narrow window per storey.
    addWall("+x", A.x2, [B.z2, A.z2], y, gf
      ? [{ from: ENTRY[0], to: ENTRY[1], y: 0, h: 2.4, door: true }, { from: 1.2, to: 1.8, y: 0.9, h: 1.2 }]
      : [{ ...SLIT, y: 0.8, h: 1.8 }]);
    // Back volume, patio side (+z) and street side (+x).
    addWall("+z", B.z2, [B.x1, B.x2], y, gf
      ? [{ from: 2.4, to: 4.4, y: 0, h: 2.5, cols: 2 }]
      : [{ from: 2.6, to: 4.2, y: 0.9, h: 1.4, cols: 2 }]);
    addWall("+x", B.x2, [B.z1, B.z2], y, gf
      ? [{ from: -4.2, to: -2.4, y: 0, h: 2.5, cols: 2 }]
      : [
          { from: -2.25, to: -1.65, y: 1.0, h: 0.65 },
          { from: -3.05, to: -2.45, y: 1.0, h: 0.65 },
          { from: -4.55, to: -3.35, y: 0, h: 2.4, cols: 2 },
        ]);
    // Back (-z) and far side (-x), out of the photo's view: plain windows.
    addWall("-z", A.z1, [A.x1, B.x2], y, [
      { from: -4, to: -2.2, y: 0.9, h: 1.4, cols: 2 },
      { from: 1.8, to: 3.6, y: 0.9, h: 1.4, cols: 2 },
    ]);
    addWall("-x", A.x1, [A.z1, A.z2], y, [
      { from: -3.5, to: -1.7, y: 0.9, h: 1.4, cols: 2 },
      { from: 1.5, to: 3.3, y: 0.9, h: 1.4, cols: 2 },
    ]);
  }
  // The tall block: one more storey on the main block's roof, its top following the roof's pitch.
  const { low, high } = TALL;
  addWall("+z", TALL.z2, [TALL.x1, TALL.x2], ROOF, [], [low, low]);
  addWall("-z", TALL.z1, [TALL.x1, TALL.x2], ROOF, [], [high, high]);
  addWall("+x", TALL.x2, [TALL.z1, TALL.z2], ROOF, [{ ...SLIT, y: 0.6, h: 1.7 }], [low, high]);
  addWall("-x", TALL.x1, [TALL.z1, TALL.z2], ROOF, [], [high, low]);
  // The back wing's top floor: low at its street face, high against the tall block.
  const [bLow, bHigh] = [B_TOP.low, B_TOP.high];
  addWall("+x", B.x2, [B.z1, B.z2], ROOF, [{ from: -2.4, to: -1.7, y: 0.7, h: 1.2 }], [bLow, bLow]);
  addWall("-x", B.x1, [B.z1, B.z2], ROOF, [], [bHigh, bHigh]);
  addWall("+z", B.z2, [B.x1, B.x2], ROOF, [], [bHigh, bLow]);
  addWall("-z", B.z1, [B.x1, B.x2], ROOF, [], [bLow, bHigh]);

  // --- Roof stage: the tiled mono-pitch roof, parapets, and the two white frames ----
  const cladding: THREE.Object3D[] = [];
  const clad = (o: THREE.Object3D) => (group.add(o), cladding.push(o), o);

  /**
   * A tiled mono-pitch roof with a white fascia all round, over walls from (x1, z1) to (x2, z2)
   * whose tops run from `high` (back) down to `low` (above the roof slab), falling towards +z or +x.
   */
  const OVER = 0.45;
  const monoPitch = (x1: number, x2: number, z1: number, z2: number, low: number, high: number, falls: "+z" | "+x") => {
    const alongZ = falls === "+z";
    const run = alongZ ? z2 - z1 : x2 - x1;
    const pitch = Math.atan((high - low) / run);
    const slope = (run + 2 * OVER) / Math.cos(pitch);
    const across = (alongZ ? x2 - x1 : z2 - z1) + 2 * OVER;
    const geo = alongZ ? new THREE.BoxGeometry(across, 0.28, slope) : new THREE.BoxGeometry(slope, 0.28, across);
    geo.translate(0, 0.14, 0);
    metricUV(geo, TILE.tiles);
    // The tile courses run across the slope: along x for a roof falling towards +z.
    if (alongZ) {
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i));
    }
    const roof = solid(geo, [mat.white, mat.white, mat.tiles, mat.white, mat.white, mat.white]);
    if (alongZ) roof.rotation.x = pitch;
    else roof.rotation.z = -pitch;
    roof.position.set((x1 + x2) / 2, ROOF + (low + high) / 2, (z1 + z2) / 2);
    clad(roof);
  };
  monoPitch(TALL.x1, TALL.x2, TALL.z1, TALL.z2, low, high, "+z");
  monoPitch(B.x1, B.x2, B.z1, B.z2, bLow, bHigh, "+x");

  // Parapets round the flat roofs.
  const P = 0.5;
  const PT = 0.25;
  const parapet = (x1: number, z1: number, x2: number, z2: number) => clad(span(mat.sand, [x1, ROOF, z1], [x2, ROOF + P, z2]));
  parapet(A.x1 - HW, A.z1 - HW, A.x2, A.z1 - HW + PT);
  parapet(A.x1 - HW, A.z1 - HW, A.x1 - HW + PT, A.z2 + HW);
  parapet(A.x1 - HW, A.z2 + HW - PT, TALL.x1, A.z2 + HW);

  // A white frame round a balcony: floor band, top band, and posts; the railing goes in later.
  const houseRail: THREE.BufferGeometry[] = [];
  const BAND = 0.6;
  const TOPB = 0.85;
  // Left frame, on the street side of the main block, as deep as a balcony.
  {
    const [x1, x2, z1, z2] = [A.x1 - 0.45, A.x2 + HW, A.z2 + HW, A.z2 + 2.1];
    clad(span(mat.white, [x1, Y1 - BAND, z1], [x2, Y1 + 0.05, z2]));
    clad(span(mat.white, [x1, ROOF - TOPB + 0.4, z1 - HW], [x2, ROOF + 0.4, z2]));
    clad(span(mat.white, [x1, Y1 + 0.05, z2 - 0.45], [x1 + 0.45, ROOF - TOPB + 0.4, z2]));
    clad(span(mat.white, [x2 - 0.5, Y1 + 0.05, z2 - 0.45], [x2, ROOF - TOPB + 0.4, z2]));
    railing(houseRail, [x1 + 0.45, z2 - 0.2], [x2 - 0.5, z2 - 0.2], Y1 + 0.05, 1.0, 6, 1.4);
    railing(houseRail, [x1 + 0.2, z1], [x1 + 0.2, z2 - 0.45], Y1 + 0.05, 1.0, 6, 1.4);
  }
  // Right frame, on the back wing's street face: an open balcony, its floor running on past
  // the wing towards the front door.
  {
    const [x1, x2, z1, z2] = [B.x2 + HW, B.x2 + 1.9, B.z1 - 0.35, B.z2 + 0.7];
    const top = ROOF - TOPB + 0.4;
    clad(span(mat.white, [x1, Y1 - BAND, z1], [x2, Y1 + 0.05, z2]));
    clad(span(mat.white, [x1 - HW, top, z1], [x2, ROOF + 0.4, z2]));
    clad(span(mat.white, [x2 - 0.4, Y1 + 0.05, z1], [x2, top, z1 + 0.4]));
    clad(span(mat.white, [x2 - 0.4, Y1 + 0.05, z2 - 0.4], [x2, top, z2]));
    railing(houseRail, [x2 - 0.2, z1 + 0.4], [x2 - 0.2, z2 - 0.4], Y1 + 0.05, 1.0, 6, 1.4);
    railing(houseRail, [x1, z2 - 0.2], [x2 - 0.4, z2 - 0.2], Y1 + 0.05, 1.0, 6, 1.4);
    // A tall white fin standing clear of the wing's far corner.
    clad(span(mat.white, [B.x2 - 0.6, 0, B.z1 - 1.1], [B.x2 + 0.05, ROOF, B.z1 - HW]));
  }
  const houseRailMesh = plain(mergeGeometries(houseRail), mat.frame);
  houseRail.forEach((g) => g.dispose());
  group.add(houseRailMesh);

  // --- Garden and plot --------------------------------------------------------------
  type Kind = "flat" | "rise" | "pop";
  const garden: { o: THREE.Object3D; kind: Kind }[] = [];
  const plant = <T extends THREE.Object3D>(o: T, kind: Kind) => (group.add(o), garden.push({ o, kind }), o);
  /** A thin surface patch at height y, spreading out with the garden. */
  const flat = (m: THREE.Material, x1: number, z1: number, x2: number, z2: number, y: number, tile: number) => {
    const g = new THREE.PlaneGeometry(x2 - x1, z2 - z1);
    g.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(keep(metricUV(g, tile)), m);
    mesh.receiveShadow = true;
    mesh.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
    return plant(mesh, "flat");
  };
  // Street side: road and pavement along both edges of the corner plot.
  const far = 120;
  const PX = PLOT.x2 + PAVE;
  const PZ = PLOT.z2 + PAVE;
  flat(mat.asphalt, -far, PZ, PX + ROAD, PZ + ROAD, 0.02, TILE.asphalt);
  flat(mat.asphalt, PX, -far, PX + ROAD, PZ, 0.02, TILE.asphalt);
  for (const dx of [-0.16, 0.16]) flat(mat.lane, PX + ROAD / 2 + dx - 0.06, -far, PX + ROAD / 2 + dx + 0.06, PZ, 0.03, 1);
  plant(span(mat.pavement, [-far, 0, PLOT.z2], [PX, 0.15, PZ], TILE.paving, false), "flat");
  plant(span(mat.pavement, [PLOT.x2, 0, -far], [PX, 0.15, PLOT.z2], TILE.paving, false), "flat");
  // Inside the plot: lawn, drives, the patio and the raised terraces at the glass doors.
  flat(mat.lawn, PLOT.x1, PLOT.z1, PLOT.x2, PLOT.z2, 0.04, TILE.lawn);
  flat(mat.paving, GATES.front[0], 0.5, GATES.front[1], PLOT.z2, 0.05, TILE.paving);
  flat(mat.paving, B.x2, GATES.side[0], PLOT.x2, GATES.side[1], 0.05, TILE.paving);
  flat(mat.paving, 3.0, 1.0, 8.6, 5.0, 0.05, TILE.paving);
  // The path from the garden gate to the front door.
  flat(mat.paving, A.x2 + HW, GATES.door[0], PLOT.x2, GATES.door[1], 0.06, TILE.paving);
  plant(span(mat.terrace, [-4.7, 0, A.z2 + HW], [0.9, FOUND, A.z2 + 2.6], TILE.paving), "flat");
  plant(span(mat.terrace, [B.x2 + HW, 0, -4.8], [B.x2 + 2.5, FOUND, -1.3], TILE.paving), "flat");

  // The plot wall, with a railing on top and gaps for the two drives.
  const WT = 0.25;
  const WH = 0.6;
  const wallParts: THREE.BufferGeometry[] = [];
  const plotRail: THREE.BufferGeometry[] = [];
  const plotRun = (a: Pt, b: Pt) => {
    const [x1, x2] = [Math.min(a[0], b[0]) - WT / 2, Math.max(a[0], b[0]) + WT / 2];
    const [z1, z2] = [Math.min(a[1], b[1]) - WT / 2, Math.max(a[1], b[1]) + WT / 2];
    wallParts.push(boxBetween([x1, 0, z1], [x2, WH, z2]));
    railing(plotRail, a, b, WH, 1.0, 5, 1.8);
  };
  plotRun([PLOT.x1, PLOT.z2], [GATES.front[0], PLOT.z2]);
  plotRun([GATES.front[1], PLOT.z2], [PLOT.x2, PLOT.z2]);
  plotRun([PLOT.x2, PLOT.z2], [PLOT.x2, GATES.door[1]]);
  plotRun([PLOT.x2, GATES.door[0]], [PLOT.x2, GATES.side[1]]);
  // A sliding railing gate across the side drive.
  railing(plotRail, [PLOT.x2 + 0.15, GATES.side[0]], [PLOT.x2 + 0.15, GATES.side[1]], 0.08, 1.5, 7, 1.4);
  plotRun([PLOT.x2, GATES.side[0]], [PLOT.x2, PLOT.z1]);
  plotRun([PLOT.x2, PLOT.z1], [PLOT.x1, PLOT.z1]);
  plotRun([PLOT.x1, PLOT.z1], [PLOT.x1, PLOT.z2]);
  plant(plain(metricUV(mergeGeometries(wallParts), TILE.render), mat.sand), "rise");
  plant(plain(mergeGeometries(plotRail), mat.frame), "rise");
  [...wallParts, ...plotRail].forEach((g) => g.dispose());
  // A bistro table, two chairs and a potted plant on the back wing's terrace.
  {
    const set = new THREE.Group();
    set.position.set(6.4, FOUND, -3.1);
    const parts: THREE.BufferGeometry[] = [
      boxBetween([-0.3, 0.7, -0.3], [0.3, 0.74, 0.3]),
      boxBetween([-0.03, 0, -0.03], [0.03, 0.7, 0.03]),
    ];
    for (const [cz, back] of [[-0.65, -1], [0.65, 1]]) {
      parts.push(boxBetween([-0.2, 0.43, cz - 0.2], [0.2, 0.47, cz + 0.2]));
      parts.push(boxBetween([-0.2, 0.47, cz + back * 0.18], [0.2, 0.9, cz + back * 0.21]));
      for (const sx of [-0.2, 0.18]) parts.push(boxBetween([sx, 0, cz - 0.2], [sx + 0.02, 0.45, cz + 0.2]));
    }
    set.add(plain(mergeGeometries(parts), mat.frame));
    parts.forEach((g) => g.dispose());
    plant(set, "pop");
    plant(span(mat.sand, [6.95, FOUND, -1.95], [7.35, FOUND + 0.45, -1.55], TILE.render, false), "rise");
  }

  // Distant hills beyond the field.
  for (const [x, z, sx, sy, sz] of [
    [-150, -60, 70, 9, 30],
    [-70, -150, 80, 8, 26],
    [-175, 40, 40, 7, 60],
    [30, -170, 60, 7, 24],
  ]) {
    const g = new THREE.SphereGeometry(1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    g.scale(sx, sy, sz);
    const hill = new THREE.Mesh(keep(g), mat.hills);
    hill.position.set(x, 0, z);
    plant(hill, "rise");
  }

  // Patio table, chairs and a green umbrella.
  {
    const set = new THREE.Group();
    set.position.set(5.9, 0.05, 3.0);
    const table: THREE.BufferGeometry[] = [boxBetween([-0.85, 0.72, -0.45], [0.85, 0.78, 0.45])];
    for (const sx of [-0.7, 0.7]) table.push(boxBetween([sx - 0.04, 0, -0.35], [sx + 0.04, 0.72, 0.35]));
    // Slim dark chairs: seat, back and two side frames each.
    const chairs: THREE.BufferGeometry[] = [];
    for (const [cx, cz, back] of [[-0.45, -0.85, -1], [0.45, -0.85, -1], [-0.45, 0.85, 1], [0.45, 0.85, 1]]) {
      chairs.push(boxBetween([cx - 0.22, 0.43, cz - 0.2], [cx + 0.22, 0.47, cz + 0.2]));
      chairs.push(boxBetween([cx - 0.22, 0.47, cz + back * 0.18], [cx + 0.22, 0.92, cz + back * 0.21]));
      for (const sx of [-0.22, 0.2]) chairs.push(boxBetween([cx + sx, 0, cz - 0.2], [cx + sx + 0.02, 0.45, cz + 0.2]));
    }
    set.add(plain(mergeGeometries(table), mat.timber));
    set.add(plain(mergeGeometries(chairs), mat.frame));
    [...table, ...chairs].forEach((g) => g.dispose());
    const pole = plain(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6), mat.frame);
    pole.position.y = 1.2;
    set.add(pole);
    const canopy = plain(new THREE.ConeGeometry(1.5, 0.5, 8, 1, true), mat.umbrella);
    canopy.position.y = 2.35;
    set.add(canopy);
    plant(set, "pop");
  }

  let leafIndex = 0;
  const leaves = (pool = mat.leaves) => pool[leafIndex++ % pool.length];
  /** A rounded clump of foliage: a few overlapping spheres. */
  const clump = (b: Bunch, r: number, y: number, n: number, spread = 0.45) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const s = r * (0.65 + ((i * 37) % 10) / 30);
      b.add(leaves(), new THREE.IcosahedronGeometry(s, 2), Math.cos(a) * r * spread, y + ((i % 2) * r) / 3, Math.sin(a) * r * spread);
    }
  };
  const shrub = (x: number, z: number, r: number, y = 0, flowers = false) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const b = bunch();
    clump(b, r, r * 0.55, 3);
    if (flowers)
      for (let i = 0; i < 4; i++)
        b.add(mat.flowers, new THREE.IcosahedronGeometry(r * 0.22, 1), Math.cos(i * 1.7) * r * 0.6, r * (0.9 + (i % 2) * 0.2), Math.sin(i * 1.7) * r * 0.6);
    b.into(g);
    plant(g, "pop");
  };
  const tree = (x: number, z: number, h: number, r: number, young = false) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const b = bunch();
    b.add(mat.trunk, new THREE.CylinderGeometry(young ? 0.06 : 0.12, young ? 0.09 : 0.2, h * 0.65, 8), 0, h * 0.325, 0);
    if (young)
      // A young tree: an open, oval crown of small leaf clusters.
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4;
        const t = ((i * 7) % 14) / 13; // 0 at the bottom of the crown, 1 at the top
        const rr = r * (0.35 + 0.6 * Math.sin(Math.PI * (0.15 + 0.7 * t)));
        b.add(leaves(mat.young), new THREE.IcosahedronGeometry(r * (0.26 + (i % 3) * 0.04), 1), Math.cos(a) * rr * 0.8, h - r * 2.2 + t * r * 2.4, Math.sin(a) * rr * 0.8);
      }
    else clump(b, r, h - r * 0.8, 5);
    b.into(g);
    plant(g, "pop");
  };
  shrub(9.3, 6.5, 0.6, 0, true);
  shrub(9.3, 8.6, 0.7);
  shrub(-3.2, 9.7, 0.55, 0, true);
  shrub(2.6, 9.6, 0.5, 0, true);
  shrub(7.15, -1.75, 0.35, FOUND + 0.45);
  shrub(8.3, -1.05, 0.55, 0, true);
  shrub(-9.2, -1, 0.8);
  shrub(-1.5, -8.8, 0.9);
  tree(1.0, 8.4, 5.6, 1.6, true);
  tree(-8.6, 3.2, 7.5, 2.4);
  tree(-6.5, -8.8, 6.0, 2.0);
  tree(8.4, -9.4, 7.0, 2.3);

  // --- Progress → visibility and scale -------------------------------------------
  const grow = (o: THREE.Object3D, p: number, axis: "x" | "y" | "z") => {
    o.visible = p > 0;
    o.scale[axis] = Math.max(p, 1e-4);
  };
  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

  return {
    group,
    apply(s) {
      planGeo.setDrawRange(0, Math.floor((vertexCount * s.plan) / 2) * 2);
      mat.lines.opacity = s.lines * Math.min(1, s.plan * 1.2);
      bubbleMats.forEach((m) => (m.opacity = s.lines * s.plan));
      // Model edges and the ground grid belong to the drawing; they fade as the house is finished.
      mat.edge.opacity = 0.35 * clamp01((s.lines - 0.15) / 0.85);
      mat.edge.visible = mat.edge.opacity > 0;
      gridMat.opacity = 0.45 * s.lines;
      foundation.forEach((f) => grow(f, s.foundation, "y"));
      for (let f = 0; f < FLOORS; f++) {
        columns[f].forEach((c) => grow(c, s.columns[f], "y"));
        beams[f].forEach(({ o, axis }) => grow(o, s.beams[f], axis));
        slabs[f].forEach((sl) => grow(sl, s.slabs[f], "x"));
      }
      walls.forEach((w) => grow(w, s.walls, "y"));
      cladding.forEach((c) => grow(c, s.roof, "y"));
      houseRailMesh.visible = s.glass > 0;
      mat.glass.opacity = GLASS_OPACITY * s.glass;
      // The drawing sheet turns into a field; the plot fills in from the ground up, one thing after another.
      groundMat.color.copy(paper).lerp(field, s.garden);
      garden.forEach(({ o, kind }, i) => {
        const p = clamp01(s.garden * 1.6 - (i / garden.length) * 0.6);
        o.visible = p > 0;
        const k = Math.max(p, 1e-4);
        if (kind === "flat") o.scale.set(k, 1, k);
        else if (kind === "rise") o.scale.y = k;
        else o.scale.setScalar(k);
      });
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
