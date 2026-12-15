import * as THREE from "three";
import { FLOORS, type BuildState } from "@/lib/build-timeline";

/*
 * The hero's house, in metres. Origin: centre of the plan, on the ground. Front faces +Z.
 * Grid: axes A–C along X (2 bays × 6 m), axes 1–3 along Z (2 bays × 4.5 m).
 * Change sizes and colours here.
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
const WALL = 0.2;
const BALCONY = 1.5;
const ROOF_PITCH = Math.PI / 6; // 30°
const OVERHANG = 0.4;

const COLOURS = {
  concrete: "#b9bcb7",
  wall: "#f3f1ec",
  glass: "#8fa3b3",
  roof: "#8d4b36",
  ground: "#f7f7f5",
  grid: "#c9ccc6",
  blueprint: "#1e3a8a",
  edge: "#4b5157",
};
const GLASS_OPACITY = 0.55;

const xs = [-BAY_X, 0, BAY_X];
const zs = [-BAY_Z, 0, BAY_Z];
const axisX = ["A", "B", "C"];
const axisZ = ["3", "2", "1"]; // axis 1 at the front

/** Openings in a wall, in wall-local metres from its bottom-left corner: [x, y, w, h]. */
type Opening = [number, number, number, number];

export type House = { group: THREE.Group; apply(s: BuildState): void; dispose(): void };

export function createHouse(): House {
  const group = new THREE.Group();
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);

  const mat = {
    concrete: keep(new THREE.MeshStandardMaterial({ color: COLOURS.concrete, roughness: 0.92 })),
    wall: keep(new THREE.MeshStandardMaterial({ color: COLOURS.wall, roughness: 0.95 })),
    roof: keep(new THREE.MeshStandardMaterial({ color: COLOURS.roof, roughness: 0.8 })),
    glass: keep(
      new THREE.MeshStandardMaterial({ color: COLOURS.glass, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0, depthWrite: false }),
    ),
    edge: keep(new THREE.LineBasicMaterial({ color: COLOURS.edge, transparent: true, opacity: 0.35 })),
    lines: keep(new THREE.LineBasicMaterial({ color: COLOURS.blueprint, transparent: true, opacity: 0, depthWrite: false })),
  };

  /** A mesh with dark model edges, like an engineer's 3D view. */
  const solid = (geo: THREE.BufferGeometry, m: THREE.Material) => {
    keep(geo);
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.add(new THREE.LineSegments(keep(new THREE.EdgesGeometry(geo, 30)), mat.edge));
    return mesh;
  };
  /** A box whose base sits at y=0 (so scale.y grows it upwards) and whose start is at x=0 / z=0 when asked. */
  const box = (w: number, h: number, d: number, anchor: "base" | "startX" | "startZ" = "base") => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(anchor === "startX" ? w / 2 : 0, h / 2, anchor === "startZ" ? d / 2 : 0);
    return g;
  };

  // --- Ground: paper plane with a faint metre grid -------------------------------
  const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(80, 80)), keep(new THREE.MeshStandardMaterial({ color: COLOURS.ground, roughness: 1 })));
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

  // --- Walls with glazed openings ------------------------------------------------
  const H = STOREY - SLAB;
  const wallGeo = (w: number, openings: Opening[]) => {
    const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(w, 0), new THREE.Vector2(w, H), new THREE.Vector2(0, H)]);
    for (const [x, y, ow, oh] of openings)
      shape.holes.push(new THREE.Path([new THREE.Vector2(x, y), new THREE.Vector2(x, y + oh), new THREE.Vector2(x + ow, y + oh), new THREE.Vector2(x + ow, y)]));
    const g = new THREE.ExtrudeGeometry(shape, { depth: WALL, bevelEnabled: false });
    g.translate(-w / 2, 0, -WALL / 2);
    return g;
  };
  const walls: THREE.Object3D[] = [];
  const addWall = (w: number, openings: Opening[], x: number, y: number, z: number, rotY: number) => {
    const wall = solid(wallGeo(w, openings), mat.wall);
    wall.position.set(x, y, z);
    wall.rotation.y = rotY;
    for (const [ox, oy, ow, oh] of openings) {
      const pane = new THREE.Mesh(keep(new THREE.BoxGeometry(ow, oh, 0.04)), mat.glass);
      pane.position.set(ox + ow / 2 - w / 2, oy + oh / 2, 0);
      wall.add(pane);
    }
    group.add(wall);
    walls.push(wall);
  };
  const front: Opening[][] = [
    [[1.2, 0.9, 3.6, 1.5], [7.0, 0, 1.2, 2.3], [9.0, 0.9, 2.0, 1.5]],
    [[1.5, 0, 3.0, 2.4], [7.5, 0.9, 3.0, 1.5]],
  ];
  const back: Opening[] = [[1.5, 0.9, 2.0, 1.3], [8.5, 0.9, 2.0, 1.3]];
  const side: Opening[] = [[1.2, 1.0, 2.1, 1.2], [5.7, 1.0, 2.1, 1.2]];
  for (let f = 0; f < FLOORS; f++) {
    const y = FOUND + f * STOREY;
    addWall(LEN, front[f], 0, y, DEP / 2, 0);
    addWall(LEN, back, 0, y, -DEP / 2, Math.PI);
    addWall(DEP, side, LEN / 2, y, 0, Math.PI / 2);
    addWall(DEP, side, -LEN / 2, y, 0, -Math.PI / 2);
  }
  // Balcony railing: a low glass band along the balcony edge.
  const rail = new THREE.Mesh(keep(new THREE.BoxGeometry(LEN + COL, 1.0, 0.04)), mat.glass);
  rail.position.set(0, FOUND + STOREY + 0.5, DEP / 2 + COL / 2 + BALCONY - 0.05);
  group.add(rail);

  // --- Roof: two pitched planes with gable ends, ridge along X --------------------
  const roof = new THREE.Group();
  roof.position.y = FOUND + FLOORS * STOREY;
  const half = DEP / 2 + OVERHANG;
  const slope = half / Math.cos(ROOF_PITCH);
  const rise = (DEP / 2) * Math.tan(ROOF_PITCH);
  for (const dir of [1, -1]) {
    const p = solid(new THREE.BoxGeometry(LEN + 2 * OVERHANG, 0.16, slope), mat.roof);
    p.rotation.x = dir * ROOF_PITCH;
    p.position.set(0, rise / 2 + 0.08 - (OVERHANG * Math.tan(ROOF_PITCH)) / 2, (dir * half) / 2);
    roof.add(p);
  }
  for (const dir of [1, -1]) {
    const tri = new THREE.Shape([new THREE.Vector2(-DEP / 2, 0), new THREE.Vector2(DEP / 2, 0), new THREE.Vector2(0, rise)]);
    const g = new THREE.ExtrudeGeometry(tri, { depth: WALL, bevelEnabled: false });
    g.translate(0, 0, -WALL / 2);
    const gable = solid(g, mat.wall);
    gable.rotation.y = Math.PI / 2;
    gable.position.x = (dir * LEN) / 2;
    roof.add(gable);
  }
  group.add(roof);

  // --- Progress → visibility and scale -------------------------------------------
  const grow = (o: THREE.Object3D, p: number, axis: "x" | "y" | "z") => {
    o.visible = p > 0;
    o.scale[axis] = Math.max(p, 1e-4);
  };

  return {
    group,
    apply(s) {
      planGeo.setDrawRange(0, Math.floor((vertexCount * s.plan) / 2) * 2);
      mat.lines.opacity = s.lines * Math.min(1, s.plan * 1.2);
      bubbleMats.forEach((m) => (m.opacity = s.lines * s.plan));
      grow(foundation, s.foundation, "y");
      for (let f = 0; f < FLOORS; f++) {
        columns[f].forEach((c) => grow(c, s.columns[f], "y"));
        beams[f].forEach((b, i) => grow(b, s.beams[f], i < zs.length ? "x" : "z"));
        slabs[f].forEach((sl) => grow(sl, s.slabs[f], "x"));
      }
      walls.forEach((w) => grow(w, s.walls, "y"));
      rail.visible = s.glass > 0;
      mat.glass.opacity = GLASS_OPACITY * s.glass;
      grow(roof, s.roof, "y");
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
