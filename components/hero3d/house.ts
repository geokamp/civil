import * as THREE from "three";
import { FLOORS, type BuildState } from "@/lib/build-timeline";
import { lawnSurface, renderSurface, stoneSurface, timberSurface, type Surface } from "./textures";

/*
 * The hero's house, in metres. Origin: centre of the plan, on the ground. Front faces +Z.
 * Grid: axes A–C along X (2 bays × 6 m), axes 1–3 along Z (2 bays × 4.5 m).
 * A modern two-storey house: charcoal ground floor with a timber garage and front door,
 * a white rendered upper frame around a deep balcony, a stone column, black-framed glazing,
 * a flat roof and a garden. Change sizes and colours here.
 */
const BAY_X = 6;
const BAY_Z = 4.5;
const LEN = BAY_X * 2; // 12 m
const DEP = BAY_Z * 2; // 9 m
const STOREY = 3.2;
const FOUND = 0.4;
const COL = 0.3;
const BEAM_W = 0.3;
const BEAM_D = 0.5;
const SLAB = 0.2;
const WALL = 0.34; // thicker than the columns, so the finished walls hide the frame
const BALCONY = 1.5;

const FRONT = DEP / 2; // front wall plane
const Y1 = FOUND + STOREY; // first floor level
const ROOF = FOUND + FLOORS * STOREY; // top of the roof slab
const STONE_X = [1.6, 2.9]; // the stone column between the balcony frame and the glazed bay

const COLOURS = {
  concrete: "#b9bcb7",
  white: "#ecebe7",
  charcoal: "#3b3e41",
  frame: "#1e2124",
  glass: "#55697a",
  balustrade: "#d6e4ea",
  paving: "#cfcdc6",
  ground: "#f7f7f5",
  grid: "#c9ccc6",
  blueprint: "#1e3a8a",
  edge: "#4b5157",
  trunk: "#6b5846",
  leaves: ["#5d7b4c", "#6c8957", "#7b9762", "#56724a"],
};
const GLASS_OPACITY = 0.9;
const BALUSTRADE_OPACITY = 0.28;
/** Metres of facade covered by one texture tile. */
const TILE = { render: 2.2, stone: 2.6, lawn: 3, paving: 2 };

const xs = [-BAY_X, 0, BAY_X];
const zs = [-BAY_Z, 0, BAY_Z];
const axisX = ["A", "B", "C"];
const axisZ = ["3", "2", "1"]; // axis 1 at the front

/** An opening in a wall, in wall-local metres from its bottom-left corner, and what fills it. */
type Opening = { x: number; y: number; w: number; h: number; fill: "glass" | "door" | "garage"; cols?: number; rows?: number };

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

export function createHouse(): House {
  const group = new THREE.Group();
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);
  const kept = (s: Surface) => (keep(s.map), keep(s.bump), s);

  const surf = {
    white: kept(renderSurface(COLOURS.white, 11)),
    charcoal: kept(renderSurface(COLOURS.charcoal, 12)),
    stone: kept(stoneSurface(13)),
    timber: kept(timberSurface(14, 7)),
    door: kept(timberSurface(15, 4)),
    lawn: kept(lawnSurface(16)),
    paving: kept(renderSurface(COLOURS.paving, 17, 256)),
  };
  surf.door.map.center.set(0.5, 0.5);
  surf.door.map.rotation = Math.PI / 2;
  const textured = (s: Surface, opts: THREE.MeshStandardMaterialParameters & { bumpScale?: number } = {}) =>
    keep(new THREE.MeshStandardMaterial({ map: s.map, bumpMap: s.bump, bumpScale: 1, roughness: 0.92, ...opts }));

  const mat = {
    concrete: keep(new THREE.MeshStandardMaterial({ color: COLOURS.concrete, roughness: 0.92 })),
    white: textured(surf.white),
    charcoal: textured(surf.charcoal, { roughness: 0.88 }),
    stone: textured(surf.stone, { bumpScale: 3, roughness: 0.95 }),
    timber: textured(surf.timber, { bumpScale: 0.6, roughness: 0.7 }),
    door: textured(surf.door, { bumpScale: 0.6, roughness: 0.7 }),
    lawn: textured(surf.lawn, { roughness: 1 }),
    paving: textured(surf.paving, { roughness: 0.95 }),
    frame: keep(new THREE.MeshStandardMaterial({ color: COLOURS.frame, roughness: 0.4, metalness: 0.5 })),
    glass: keep(
      new THREE.MeshStandardMaterial({ color: COLOURS.glass, roughness: 0.18, metalness: 0.1, transparent: true, opacity: 0 }),
    ),
    balustrade: keep(
      new THREE.MeshStandardMaterial({ color: COLOURS.balustrade, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0, depthWrite: false }),
    ),
    trunk: keep(new THREE.MeshStandardMaterial({ color: COLOURS.trunk, roughness: 0.95 })),
    leaves: COLOURS.leaves.map((c) => keep(new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }))),
    edge: keep(new THREE.LineBasicMaterial({ color: COLOURS.edge, transparent: true, opacity: 0.35 })),
    lines: keep(new THREE.LineBasicMaterial({ color: COLOURS.blueprint, transparent: true, opacity: 0, depthWrite: false })),
  };

  /** A mesh that casts and receives shadows. */
  const plain = (geo: THREE.BufferGeometry, m: THREE.Material) => {
    keep(geo);
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  /** A mesh with dark model edges, like an engineer's 3D view; the edges fade once the house is finished. */
  const solid = (geo: THREE.BufferGeometry, m: THREE.Material) => {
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
  const span = (m: THREE.Material, [x1, y1, z1]: number[], [x2, y2, z2]: number[], tile = TILE.render) => {
    const mesh = plain(metricUV(box(x2 - x1, y2 - y1, z2 - z1), tile), m);
    mesh.position.set((x1 + x2) / 2, y1, (z1 + z2) / 2);
    return mesh;
  };

  // --- Ground: paper plane with a faint metre grid -------------------------------
  const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(240, 240)), keep(new THREE.MeshStandardMaterial({ color: COLOURS.ground, roughness: 1 })));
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

  // --- Blueprint plan on the ground: footprint, grid axes, axis bubbles -----------
  const EXT = 1.5;
  const seg: number[] = [];
  const line = (x1: number, z1: number, x2: number, z2: number) => seg.push(x1, 0.02, z1, x2, 0.02, z2);
  for (const x of xs) line(x, -DEP / 2 - EXT, x, DEP / 2 + EXT);
  for (const z of zs) line(-LEN / 2 - EXT, z, LEN / 2 + EXT, z);
  const fx = LEN / 2 + COL / 2;
  const fz = DEP / 2 + COL / 2;
  line(-fx, -fz, fx, -fz);
  line(fx, -fz, fx, fz);
  line(fx, fz, -fx, fz);
  line(-fx, fz, -fx, -fz);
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
  xs.forEach((x, i) => bubble(axisX[i], x, DEP / 2 + EXT + 0.6));
  zs.forEach((z, i) => bubble(axisZ[i], -LEN / 2 - EXT - 0.6, z));

  // --- Foundation ---------------------------------------------------------------
  const foundation = solid(box(LEN + 0.9, FOUND, DEP + 0.9), mat.concrete);
  group.add(foundation);

  // --- Frame, floor by floor ----------------------------------------------------
  const columns: THREE.Object3D[][] = [];
  const beams: THREE.Object3D[][] = [];
  const slabs: THREE.Object3D[][] = [];
  for (let f = 0; f < FLOORS; f++) {
    const base = FOUND + f * STOREY;
    const top = base + STOREY;
    const cs: THREE.Object3D[] = [];
    for (const x of xs)
      for (const z of zs) {
        const c = solid(box(COL, STOREY - SLAB, COL), mat.concrete);
        c.position.set(x, base, z);
        cs.push(c);
      }
    const bs: THREE.Object3D[] = [];
    for (const z of zs) {
      const b = solid(box(LEN + COL, BEAM_D, BEAM_W, "startX"), mat.concrete);
      b.position.set(-LEN / 2 - COL / 2, top - BEAM_D, z);
      bs.push(b);
    }
    for (const x of xs) {
      const b = solid(box(BEAM_W, BEAM_D, DEP + COL, "startZ"), mat.concrete);
      b.position.set(x, top - BEAM_D, -DEP / 2 - COL / 2);
      bs.push(b);
    }
    const ss: THREE.Object3D[] = [];
    const slab = solid(box(LEN + COL, SLAB, DEP + COL, "startX"), mat.concrete);
    slab.position.set(-LEN / 2 - COL / 2, top - SLAB, 0);
    ss.push(slab);
    if (f === 0) {
      // Front balcony, cantilevered from the first-floor slab.
      const bal = solid(box(LEN + COL, SLAB, BALCONY, "startX"), mat.concrete);
      bal.position.set(-LEN / 2 - COL / 2, top - SLAB, DEP / 2 + COL / 2 + BALCONY / 2);
      ss.push(bal);
    }
    [...cs, ...bs, ...ss].forEach((o) => group.add(o));
    columns.push(cs);
    beams.push(bs);
    slabs.push(ss);
  }

  // --- Walls, with black-framed glazing and timber doors in their openings --------
  const H = STOREY - SLAB;
  const wallGeo = (w: number, openings: Opening[]) => {
    const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(w, 0), new THREE.Vector2(w, H), new THREE.Vector2(0, H)]);
    for (const { x, y, w: ow, h: oh } of openings)
      shape.holes.push(new THREE.Path([new THREE.Vector2(x, y), new THREE.Vector2(x, y + oh), new THREE.Vector2(x + ow, y + oh), new THREE.Vector2(x + ow, y)]));
    const g = new THREE.ExtrudeGeometry(shape, { depth: WALL, bevelEnabled: false });
    g.translate(-w / 2, 0, -WALL / 2);
    return metricUV(g, TILE.render);
  };
  /** Glass with a black frame and a grid of mullions, centred at (cx, cy) in the wall. */
  const glazing = (parent: THREE.Object3D, cx: number, cy: number, w: number, h: number, cols: number, rows: number) => {
    const pane = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, 0.03)), mat.glass);
    pane.position.set(cx, cy, 0.02);
    parent.add(pane);
    const bar = (bw: number, bh: number, x: number, y: number) => {
      const b = plain(new THREE.BoxGeometry(bw, bh, 0.12), mat.frame);
      b.position.set(x, y, 0.04);
      parent.add(b);
    };
    const t = 0.07;
    bar(w, t, cx, cy - h / 2 + t / 2);
    bar(w, t, cx, cy + h / 2 - t / 2);
    bar(t, h, cx - w / 2 + t / 2, cy);
    bar(t, h, cx + w / 2 - t / 2, cy);
    for (let i = 1; i < cols; i++) bar(0.05, h, cx - w / 2 + (w * i) / cols, cy);
    for (let j = 1; j < rows; j++) bar(w, 0.05, cx, cy - h / 2 + (h * j) / rows);
  };
  const walls: THREE.Object3D[] = [];
  const addWall = (w: number, openings: Opening[], x: number, y: number, z: number, rotY: number, m: THREE.Material) => {
    const wall = solid(wallGeo(w, openings), m);
    wall.position.set(x, y, z);
    wall.rotation.y = rotY;
    for (const o of openings) {
      const cx = o.x + o.w / 2 - w / 2;
      const cy = o.y + o.h / 2;
      if (o.fill === "glass") glazing(wall, cx, cy, o.w, o.h, o.cols ?? 1, o.rows ?? 1);
      else {
        const leaf = plain(new THREE.BoxGeometry(o.w, o.h, 0.08), o.fill === "garage" ? mat.timber : mat.door);
        leaf.position.set(cx, cy, 0.04);
        wall.add(leaf);
        if (o.fill === "door") {
          const handle = plain(new THREE.BoxGeometry(0.04, 0.5, 0.06), mat.frame);
          handle.position.set(cx + o.w / 2 - 0.15, cy, 0.12);
          wall.add(handle);
        }
      }
    }
    group.add(wall);
    walls.push(wall);
  };
  const FW = LEN + WALL; // front and back walls run past the corner columns
  const SW = DEP - WALL; // side walls fit between them
  const leftW = STONE_X[0] + FW / 2; // front, from the left corner to the stone column
  const rightW = FW / 2 - STONE_X[1]; // front, from the stone column to the right corner
  const leftX = -FW / 2 + leftW / 2;
  const rightX = STONE_X[1] + rightW / 2;
  const at = (worldX: number) => worldX + FW / 2; // world x → local x in the left front walls
  const sideWin = (): Opening[] => [
    { x: 1.0, y: 0.9, w: 2.4, h: 1.5, fill: "glass", cols: 2 },
    { x: 5.3, y: 0.9, w: 2.4, h: 1.5, fill: "glass", cols: 2 },
  ];
  const backWin = (): Opening[] => [
    { x: 1.5, y: 0.9, w: 2.2, h: 1.4, fill: "glass", cols: 2 },
    { x: 8.6, y: 0.9, w: 2.2, h: 1.4, fill: "glass", cols: 2 },
  ];
  // Ground floor: charcoal, with the garage and the front door; a glazed bay on the right.
  addWall(
    leftW,
    [
      { x: at(-5.6), y: 0, w: 4.4, h: 2.5, fill: "garage" },
      { x: at(0.25), y: 0, w: 1.1, h: 2.4, fill: "door" },
    ],
    leftX, FOUND, FRONT, 0, mat.charcoal,
  );
  addWall(rightW, [{ x: 0.12, y: 0.05, w: rightW - 0.35, h: 2.85, fill: "glass", cols: 3, rows: 2 }], rightX, FOUND, FRONT, 0, mat.charcoal);
  addWall(FW, backWin(), 0, FOUND, -FRONT, Math.PI, mat.white);
  addWall(SW, sideWin(), -LEN / 2, FOUND, 0, -Math.PI / 2, mat.charcoal);
  addWall(SW, sideWin(), LEN / 2, FOUND, 0, Math.PI / 2, mat.white);
  // First floor: charcoal back wall of the balcony with two glass doors; a white bay with a big window.
  addWall(
    leftW,
    [
      { x: at(-5.0), y: 0, w: 1.9, h: 2.5, fill: "glass", cols: 2 },
      { x: at(-2.1), y: 0, w: 1.8, h: 2.5, fill: "glass", cols: 2 },
    ],
    leftX, Y1, FRONT, 0, mat.charcoal,
  );
  addWall(rightW, [{ x: 0.2, y: 0.15, w: rightW - 0.5, h: 2.6, fill: "glass", cols: 3, rows: 2 }], rightX, Y1, FRONT, 0, mat.white);
  addWall(FW, backWin(), 0, Y1, -FRONT, Math.PI, mat.white);
  addWall(SW, sideWin(), -LEN / 2, Y1, 0, -Math.PI / 2, mat.white);
  addWall(SW, sideWin(), LEN / 2, Y1, 0, Math.PI / 2, mat.white);

  // Stone column, full height, standing proud of the facade.
  const stone = span(mat.stone, [STONE_X[0], 0, FRONT - 2.05], [STONE_X[1], ROOF + 0.8, FRONT + 1.8], TILE.stone);
  group.add(stone);
  walls.push(stone);

  // Frameless glass balustrade along the balcony, on small steel standoffs.
  const rail = new THREE.Group();
  const railLen = STONE_X[0] + LEN / 2 + 0.05;
  const railPane = new THREE.Mesh(keep(new THREE.BoxGeometry(railLen, 1.0, 0.03)), mat.balustrade);
  railPane.position.set(-LEN / 2 + railLen / 2 - 0.05, Y1 + 0.6, FRONT + BALCONY + 0.02);
  rail.add(railPane);
  for (let x = -LEN / 2 + 0.4; x < STONE_X[0]; x += 1.2) {
    const post = plain(new THREE.CylinderGeometry(0.035, 0.035, 0.14, 10), mat.frame);
    post.position.set(x, Y1 + 0.14, FRONT + BALCONY + 0.02);
    rail.add(post);
  }
  group.add(rail);

  // --- White frame and flat roof (the "roof" stage) -------------------------------
  const cladding = [
    // Flat roof with a thick white edge.
    span(mat.white, [-LEN / 2 - 0.35, ROOF - 0.25, -FRONT - 0.35], [LEN / 2 + 0.35, ROOF + 0.35, FRONT + 0.3]),
    // The upper frame around the balcony: top, left return, and the deep band under it.
    span(mat.white, [-LEN / 2 - 0.45, ROOF - 0.55, FRONT], [STONE_X[0], ROOF + 0.4, FRONT + BALCONY + 0.1]),
    span(mat.white, [-LEN / 2 - 0.45, Y1 - 0.55, FRONT + 0.18], [-LEN / 2 + 0.05, ROOF - 0.55, FRONT + BALCONY + 0.1]),
    span(mat.white, [-LEN / 2 - 0.45, Y1 - 0.55, FRONT], [LEN / 2 + 0.3, Y1 + 0.05, FRONT + BALCONY + 0.1]),
    // Roof overhang over the glazed bay.
    span(mat.white, [STONE_X[1], ROOF - 0.2, FRONT + 0.3], [LEN / 2 + 0.35, ROOF + 0.35, FRONT + 0.9]),
  ];
  cladding.forEach((c) => group.add(c));

  // --- Garden ---------------------------------------------------------------------
  const garden: { o: THREE.Object3D; flat?: boolean }[] = [];
  const flat = (m: THREE.Material, x1: number, z1: number, x2: number, z2: number, y: number, tile: number, radius = 0) => {
    const w = x2 - x1;
    const d = z2 - z1;
    const s = new THREE.Shape();
    const r = Math.min(radius, w / 2, d / 2);
    s.moveTo(-w / 2 + r, -d / 2);
    s.lineTo(w / 2 - r, -d / 2);
    s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
    s.lineTo(w / 2, d / 2 - r);
    s.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
    s.lineTo(-w / 2 + r, d / 2);
    s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
    s.lineTo(-w / 2, -d / 2 + r);
    s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
    const g = new THREE.ShapeGeometry(s, 8);
    g.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(keep(metricUV(g, tile)), m);
    mesh.receiveShadow = true;
    mesh.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
    group.add(mesh);
    garden.push({ o: mesh, flat: true });
  };
  flat(mat.lawn, -18, -12, 18, 16, 0.04, TILE.lawn, 5);
  flat(mat.paving, -5.7, FRONT + 0.45, -1.1, 16, 0.05, TILE.paving);
  flat(mat.paving, 0.15, FRONT + 0.45, 1.45, 16, 0.05, TILE.paving);

  let leafIndex = 0;
  const leaves = () => mat.leaves[leafIndex++ % mat.leaves.length];
  /** A rounded clump of foliage: a few overlapping spheres. */
  const clump = (parent: THREE.Object3D, r: number, y: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const s = r * (0.65 + ((i * 37) % 10) / 30);
      const ball = plain(new THREE.IcosahedronGeometry(s, 2), leaves());
      ball.position.set(Math.cos(a) * r * 0.45, y + ((i % 2) * r) / 3, Math.sin(a) * r * 0.45);
      parent.add(ball);
    }
  };
  const shrub = (x: number, z: number, r: number, y = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    clump(g, r, r * 0.55, 3);
    group.add(g);
    garden.push({ o: g });
  };
  const tree = (x: number, z: number, h: number, r: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const trunk = plain(new THREE.CylinderGeometry(0.12, 0.2, h * 0.6, 8), mat.trunk);
    trunk.position.y = h * 0.3;
    g.add(trunk);
    clump(g, r, h - r * 0.8, 5);
    group.add(g);
    garden.push({ o: g });
  };
  shrub(-6.9, 5.6, 0.75);
  shrub(-0.45, 5.4, 0.45);
  shrub(3.7, 6.9, 0.55);
  shrub(5.5, 7.0, 0.65);
  shrub(7.1, 5.0, 0.8);
  shrub(-7.4, -1.5, 0.9);
  shrub(7.3, -2.5, 0.75);
  shrub(-9.5, 8.5, 0.9);
  shrub(10, 8, 1.0);
  shrub(11.2, 8.6, 0.7);
  // A potted plant on the balcony.
  const pot = span(mat.charcoal, [-5.75, Y1 + 0.05, FRONT + 0.45], [-5.25, Y1 + 0.55, FRONT + 0.95]);
  group.add(pot);
  garden.push({ o: pot });
  shrub(-5.5, FRONT + 0.7, 0.4, Y1 + 0.5);
  tree(-13, -6.5, 7.5, 2.6);
  tree(-8.5, -9.5, 6.5, 2.2);
  tree(10, -8, 8, 2.8);
  tree(13.5, 0.5, 6, 2.1);
  tree(15.5, 5.5, 5.5, 1.9);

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
      gridMat.opacity = 0.45 * s.lines;
      grow(foundation, s.foundation, "y");
      for (let f = 0; f < FLOORS; f++) {
        columns[f].forEach((c) => grow(c, s.columns[f], "y"));
        beams[f].forEach((b, i) => grow(b, s.beams[f], i < zs.length ? "x" : "z"));
        slabs[f].forEach((sl) => grow(sl, s.slabs[f], "x"));
      }
      walls.forEach((w) => grow(w, s.walls, "y"));
      rail.visible = s.glass > 0;
      mat.glass.opacity = GLASS_OPACITY * s.glass;
      mat.balustrade.opacity = BALUSTRADE_OPACITY * s.glass;
      cladding.forEach((c) => grow(c, s.roof, "y"));
      // Plants pop up one after another; the lawn and paving spread out from the house.
      garden.forEach(({ o, flat: isFlat }, i) => {
        const p = clamp01(s.garden * 1.6 - (i / garden.length) * 0.6);
        o.visible = p > 0;
        const k = Math.max(p, 1e-4);
        if (isFlat) o.scale.set(k, 1, k);
        else o.scale.setScalar(k);
      });
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
