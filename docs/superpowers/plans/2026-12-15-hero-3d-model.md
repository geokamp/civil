# Hero 3D Structural Model Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the hero's flat illustrated house with a lazily loaded three.js model of a two-storey house that builds itself (plan → frame → cladding → finished) and then turns slowly back and forth.

**Architecture:** A pure, unit-tested timeline (`lib/build-timeline.ts`) maps elapsed time to per-part build progress. A three.js scene module (`components/hero3d/`) is loaded with dynamic `import()` from a small client component (`components/HeroModel.tsx`). The component shows the blueprint sheet while the module loads. It falls back to the existing flat colour house when WebGL is missing or fails. Nothing from three.js is in the initial bundle.

**Tech Stack:** Next.js 16.5 (static export), React 19, TypeScript, three 0.187 (ships its own types), Vitest, Playwright e2e (`e2e/site.e2e.cjs`).

**Spec:** `docs/superpowers/specs/2026-12-15-hero-3d-model-design.md`

## Global Constraints

- Build sequence about 6 s: plan lines → foundation → columns, beams and slabs floor by floor → walls, glass, roof → finished with shadows, then a slow back-and-forth turn around the front view.
- Drag to rotate on fine pointers only. No zoom and no pan. On touch there's no drag and no auto-rotate, and page scroll is never captured.
- Replay restarts the build. Caption and Replay button stay where they are now.
- Reduced motion: the finished model, still, fully shaded. No build and no rotation.
- No WebGL, or a load/render failure: the existing flat colour house (`ColourHouse`), finished.
- Loading: the blueprint sheet shows while the 3D code loads. three.js loads after first paint, via dynamic import only.
- The render loop runs only while the panel is on screen and the tab is visible. `setPixelRatio(Math.min(devicePixelRatio, 2))`.
- The panel keeps `role="img"` with a localized `aria-label`.
- Model: two storeys, 12 m × 9 m, floor height 3.2 m, pitched roof, front balcony slab, grid axes A–C × 1–3.
- Palette: concrete `#b9bcb7`, walls `#f3f1ec`, glass blue-grey semi-transparent, roof `#8d4b36`, ground `#f7f7f5` with faint grid, blueprint lines `#1e3a8a`.
- Non-goals: photoreal materials, interior, zoom/pan, BIM viewer.
- Before using any Next API, read the matching guide in `node_modules/next/dist/docs/` (AGENTS.md).

## Review Focus

1. **Tab hidden or panel scrolled away mid-build:** the build pauses and resumes where it stopped, without skipping ahead. Tested by the `BuildClock` unit tests (Task 1).
2. **Replay pressed mid-build, or pressed twice quickly:** the build restarts from zero, with one render loop and no errors. e2e in Task 3.
3. **Language switch (client navigation) unmounts the hero:** the renderer is disposed and no "Too many active WebGL contexts" warning appears after repeated switches. e2e in Task 3.
4. **WebGL context lost after the model was shown:** the panel switches to the flat colour house. It doesn't stay blank. e2e in Task 3.
5. **375 px phone:** the canvas fills the 4:3 panel exactly (no overflow, no stretched aspect), and touch scrolling over it still scrolls the page. e2e in Task 3.

---

### Task 1: Build timeline and pausable clock

**Files:**
- Create: `lib/build-timeline.ts`
- Test: `lib/__tests__/build-timeline.test.ts`

**Interfaces:**
- Produces:
  - `export const BUILD_MS = 6000`
  - `export const FLOORS = 2`
  - `export type BuildState = { plan: number; foundation: number; columns: number[]; beams: number[]; slabs: number[]; walls: number; glass: number; roof: number; lines: number; shadows: boolean; done: boolean }`. Every number is 0..1. `columns`, `beams` and `slabs` have length `FLOORS`, and index 0 is the ground floor. `lines` is the opacity of the blueprint lines.
  - `export function buildState(ms: number): BuildState`
  - `export function swayAngle(msSinceDone: number): number`: radians around Y.
  - `export type BuildClock = { elapsed(): number; pause(): void; resume(): void; reset(): void }`
  - `export function createClock(now: () => number): BuildClock`

Phase windows (ms, eased with ease-in-out cubic inside each window and clamped outside):

| Part | Window |
|---|---|
| plan | 0–900 |
| foundation | 900–1400 |
| floor *f* columns / beams / slab (f = 0, 1) | start `1400 + f*1200`: columns 0–500, beams 400–800, slab 700–1200 after start |
| walls | 3800–4600 |
| glass | 4300–5000 |
| roof | 4600–5400 |
| lines | 1 until 5200, then to 0.15 by 6000 |
| shadows | true from 5400 |
| done | `ms >= BUILD_MS` |

`swayAngle(t) = 0.3 * Math.sin((2 * Math.PI * t) / 14000)`, and 0 for `t <= 0`.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, it, expect } from "vitest";
import { buildState, swayAngle, createClock, BUILD_MS, FLOORS } from "@/lib/build-timeline";

describe("buildState", () => {
  it("starts empty", () => {
    const s = buildState(0);
    expect([s.plan, s.foundation, s.walls, s.glass, s.roof]).toEqual([0, 0, 0, 0, 0]);
    expect(s.columns).toEqual([0, 0]);
    expect(s.lines).toBe(1);
    expect(s.done).toBe(false);
    expect(s.shadows).toBe(false);
  });
  it("ends complete with faint lines", () => {
    const s = buildState(BUILD_MS);
    expect([s.plan, s.foundation, s.walls, s.glass, s.roof]).toEqual([1, 1, 1, 1, 1]);
    expect([...s.columns, ...s.beams, ...s.slabs]).toEqual(Array(FLOORS * 3).fill(1));
    expect(s.lines).toBeCloseTo(0.15);
    expect(s.done && s.shadows).toBe(true);
  });
  it("clamps out-of-range and non-finite time", () => {
    expect(buildState(-500)).toEqual(buildState(0));
    expect(buildState(99999)).toEqual(buildState(BUILD_MS));
    expect(buildState(Number.NaN)).toEqual(buildState(BUILD_MS));
  });
  it("builds floor by floor: upper columns wait for the ground slab", () => {
    for (let t = 0; t <= BUILD_MS; t += 50) {
      const s = buildState(t);
      if (s.columns[1] > 0) expect(s.slabs[0]).toBe(1);
      if (s.walls > 0) expect(s.slabs[1]).toBe(1);
    }
  });
  it("never goes backwards", () => {
    let prev = buildState(0);
    for (let t = 10; t <= BUILD_MS; t += 10) {
      const s = buildState(t);
      for (const k of ["plan", "foundation", "walls", "glass", "roof"] as const) expect(s[k]).toBeGreaterThanOrEqual(prev[k]);
      s.columns.forEach((v, i) => expect(v).toBeGreaterThanOrEqual(prev.columns[i]));
      prev = s;
    }
  });
});

describe("swayAngle", () => {
  it("is still before the build is done and stays within ±0.3 rad", () => {
    expect(swayAngle(0)).toBe(0);
    expect(swayAngle(-100)).toBe(0);
    for (let t = 0; t < 30000; t += 250) expect(Math.abs(swayAngle(t))).toBeLessThanOrEqual(0.3);
  });
});

describe("createClock", () => {
  it("does not count paused time and resets to zero", () => {
    let now = 1000;
    const c = createClock(() => now);
    now = 1500; expect(c.elapsed()).toBe(500);
    c.pause(); now = 9000; expect(c.elapsed()).toBe(500);
    c.resume(); now = 9200; expect(c.elapsed()).toBe(700);
    c.pause(); c.pause(); c.resume(); c.resume(); now = 9300; expect(c.elapsed()).toBe(800);
    c.reset(); expect(c.elapsed()).toBe(0);
    now = 9400; expect(c.elapsed()).toBe(100);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run lib/__tests__/build-timeline.test.ts`
Expected: FAIL (cannot resolve `@/lib/build-timeline`).

- [ ] **Step 3: Implement `lib/build-timeline.ts`** using the windows and formulas above. `pause`/`resume` are idempotent. `reset` keeps the current paused/running state.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run lib/__tests__/build-timeline.test.ts && npm test`
Expected: all pass (33 existing + 7 new).

- [ ] **Step 5: Commit**

```bash
git add lib/build-timeline.ts lib/__tests__/build-timeline.test.ts
git commit -m "feat: build timeline and pausable clock for the 3D hero"
```

---

### Task 2: 3D scene, hero component, fallback and reduced motion

**Files:**
- Modify: `package.json` (`npm install three@^0.187.0`)
- Create: `components/hero3d/house.ts`: geometry and materials only
- Create: `components/hero3d/scene.ts`: renderer, camera, lights, loop
- Create: `components/HeroModel.tsx`: client wrapper
- Modify: `components/HeroHouse.tsx`: add `export` to `BlueprintSheet` and `ColourHouse` (no other change)
- Modify: `components/Hero.tsx`: render `<HeroModel>` instead of `<HeroHouse>`
- Modify: `messages/{el,en,bg}.json`: `hero.drawingAlt`
- Test: `e2e/site.e2e.cjs`

**Interfaces:**
- Consumes: `buildState`, `swayAngle`, `createClock`, `BUILD_MS`, `FLOORS` (Task 1).
- Produces:
  - `house.ts`: `export function createHouse(): { group: THREE.Group; apply(s: BuildState): void; dispose(): void }`. All sizes are in metres, and the origin is at the plan centre on the ground.
  - `scene.ts`: `export type SceneOptions = { reduced: boolean; interactive: boolean; onDone(): void; onFail(): void }`, `export type SceneHandle = { replay(): void; dispose(): void }`, `export function mountScene(host: HTMLElement, opts: SceneOptions): SceneHandle`. It throws when a WebGL renderer can't be created.
  - DOM contract for the e2e checks: the `role="img"` panel carries `data-hero-model="loading" | "3d" | "fallback"` and `data-build="playing" | "done"`, and the canvas is its only `<canvas>`.

**Model (house.ts)**: grid 2 bays × 6 m (A–C) by 2 bays × 4.5 m (1–3), so 9 columns of 0.3 m per floor. Concrete `#b9bcb7`: a raft/strip foundation of 0.4 m, columns of height 3.2 m, 0.3 × 0.5 m beams along both grid directions, a 0.2 m slab per floor, and a front balcony slab of 1.5 m depth on the first floor at the front, full width. Walls `#f3f1ec`, set in from the frame by 0.05 m, with openings where the glass panes sit. Glass `MeshStandardMaterial` `#8fa3b3`, opacity 0.55, transparent. Pitched roof: two planes, ridge along X, 30°, overhang 0.4 m, `#8d4b36`. The ground plane is 40 × 40 m, `#f7f7f5`, with a 1 m `GridHelper` at low opacity. Blueprint lines are `LineSegments` in `#1e3a8a`, on y = 0.01: footprint, grid axes extended 1.5 m beyond the footprint, and small circles at the axis ends. `apply(s)` maps progress as follows:
- columns: `scale.y` grows from the bottom (geometry translated so its base is at 0)
- beams and slabs: `scale.x` grows along their length and `visible` when > 0
- foundation, walls and roof: `scale.y` grows
- glass: material opacity × progress
- lines: material opacity = `s.lines * s.plan`, with the drawn length revealed through `geometry.setDrawRange`

**Scene (scene.ts)**: `WebGLRenderer({ antialias: true, alpha: false })`, clear colour `#f7f7f5`, `setPixelRatio(Math.min(devicePixelRatio, 2))`, size from a `ResizeObserver` on host, and `PerspectiveCamera(30)` looking at the front-left corner from about 3/4 elevation, framed so the whole house plus its axis bubbles fits at 4:3. Lighting is a `HemisphereLight` plus a `DirectionalLight` with a 2048 shadow map. `castShadow` is enabled once `s.shadows` is true. The loop is a single `requestAnimationFrame`. It runs only while an `IntersectionObserver` reports the host visible and `document.visibilityState === "visible"`, and it pauses and resumes the `BuildClock` along with it. After `done`, `group.rotation.y = swayAngle(ms - BUILD_MS) + dragOffset`, except that when `reduced` is set it renders `buildState(BUILD_MS)` once, plus on resize, with no loop. Call `onDone()` once when the build first reaches done. `webglcontextlost` on the canvas calls `onFail()`. `dispose()` cancels the frame, disconnects the observers and listeners, disposes the geometries, materials and renderer, calls `renderer.forceContextLoss()`, and removes the canvas.

**HeroModel.tsx** (`"use client"`, props `{ alt: string; caption: string; replayLabel: string }`, the same as HeroHouse): renders the same `<figure>` shell, ring/shadow classes and figcaption as HeroHouse. The panel holds `<BlueprintSheet/>` while loading, a host div for the canvas, and `<ColourHouse/>` on fallback (static, no house-* animation classes). In `useEffect`:
1. Check WebGL with `canvas.getContext("webgl2") || canvas.getContext("webgl")`; if there's none, set fallback.
2. Otherwise `import("./hero3d/scene")` and then `mountScene(host, { reduced: prefersReducedMotion(), interactive: matchMedia("(pointer: fine)").matches, … })`.
3. On a rejected import or a throw, set fallback.

Clean up with `handle.dispose()`. Replay shows only in the `3d` state, and only without reduced motion. It calls `handle.replay()` and sets `data-build="playing"`.

**New `hero.drawingAlt` copy:**
- en: `"3D model of a two-storey house that builds itself: plan, concrete frame floor by floor, walls and roof."`
- el: `"Τρισδιάστατο μοντέλο διώροφης κατοικίας που χτίζεται μόνο του: κάτοψη, φέρων οργανισμός από σκυρόδεμα ανά όροφο, τοιχοποιία και στέγη."`
- bg: `"3D модел на двуетажна къща, която се изгражда сама: план, бетонна конструкция етаж по етаж, стени и покрив."`

- [ ] **Step 1: Write the failing e2e checks.** Replace the two existing checks that read `.house-colour` ("hero drawing ends as the coloured house" and the clip part of "reduced motion…"; keep its reveal assertion). Add the helper and checks below. Launch Chromium unchanged; WebGL 2 is available headless here.

```js
// Distinct colours in an element screenshot, counted in the page (no PNG lib needed).
async function distinctColours(page, locator) {
  const b64 = (await locator.screenshot()).toString("base64");
  return page.evaluate(async (b64) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const c = new OffscreenCanvas(img.width, img.height); const g = c.getContext("2d"); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height).data; const set = new Set();
    for (let i = 0; i < d.length; i += 16) set.add((d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | (d[i + 2] >> 3));
    return set.size;
  }, b64);
}
const panel = (p) => p.locator("[data-hero-model]");
```

Checks (names exact):
- `"hero shows the blueprint sheet before 3D loads"`: fetch `/en/` HTML with `http.get`. The static markup contains `data-hero-model="loading"` and the blueprint sheet `<svg`. It doesn't contain `<canvas`.
- `"hero 3D model renders and finishes building"`: goto `/en/`. Wait for `data-hero-model="3d"`, and `distinctColours(page, panel(page)) > 40`. Within 9 s, `data-build="done"`.
- `"hero model turns after the build"`: after done, two element screenshots 1500 ms apart differ (compare the base64 strings).
- `"reduced motion: hero model finished and still"`: in the existing reduced-motion context, within 3 s `data-hero-model="3d"` and `data-build="done"`. Two screenshots 1000 ms apart are identical, and there's no Replay button.
- `"no WebGL: hero shows the flat house"`: in a new context, `addInitScript` makes `HTMLCanvasElement.prototype.getContext` return `null` for `webgl`/`webgl2`/`experimental-webgl`. Then `data-hero-model="fallback"`, the panel contains the ColourHouse `<svg>` and no `<canvas>`, and the `aria-label` is non-empty.
- `"3D code failing to load shows the flat house"`: in a new context, after the first `goto`, read the chunk URLs from `performance.getEntriesByType("resource")`. Find the one whose body contains `WebGLRenderer`. Then `route` that URL to `abort()`, reload, and expect `data-hero-model="fallback"`.

- [ ] **Step 2: Run to verify they fail**

Run: `npm run build && npm run e2e`
Expected: the six new checks FAIL (no `[data-hero-model]`). The other existing checks pass.

- [ ] **Step 3: Install three and implement `house.ts`, `scene.ts`, `HeroModel.tsx`; wire it into `Hero.tsx`; update the messages.** HeroHouse itself stays in the repo, because its named exports are reused.

- [ ] **Step 4: Run the full verification**

Run: `npm run lint && npm run typecheck && npm test && npm run build && npm run e2e`
Expected: all green, and `e2e` prints all checks PASS, including "no page script errors".

- [ ] **Step 5: Look at it.** Run `E2E_SHOTS=/tmp/claude-0/s/659668766805/scratchpad/shots npm run e2e` and read `home-el-desktop.png` and `home-el-mobile.png`. The house must be centred, fully in frame (balcony and roof included), and lit softly with visible shadows. Adjust the camera and lights if not, then re-run Step 4.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json components/hero3d components/HeroModel.tsx components/HeroHouse.tsx components/Hero.tsx messages e2e/site.e2e.cjs
git commit -m "feat: live 3D structural model in the hero with flat fallback"
```

---

### Task 3: Interaction, replay and robustness

**Files:**
- Modify: `components/hero3d/scene.ts`, `components/HeroModel.tsx`
- Test: `e2e/site.e2e.cjs`

**Interfaces:**
- Consumes: `SceneHandle`, `SceneOptions`, the DOM contract (Task 2).
- Produces: the panel also carries `data-interactive="true" | "false"`. Nothing else is new.

**Behaviour:**
- Drag happens only when `opts.interactive`. It uses `pointerdown`/`pointermove`/`pointerup` with `setPointerCapture`. `dragOffset += dx * 0.01` rad, clamped to ±1.0, and the cursor is `grab`/`grabbing`.
- When not interactive, the canvas has no pointer listeners and keeps the default `touch-action`. There's also no auto-rotate: when `!opts.interactive`, the sway is 0.
- `replay()` calls `clock.reset()`, resets `dragOffset` to 0 and the done flag to false, and doesn't start a second loop if one is running (guard on the stored frame id).
- `webglcontextlost` → `onFail()` → the component disposes the handle and shows the fallback.

- [ ] **Step 1: Write the failing e2e checks** (names exact):
- `"desktop: dragging the model rotates it"`: after done, take screenshot A, then `mouse.down` at the panel centre, move +200 px in 10 steps, `mouse.up`. Screenshot B taken at once differs from A by more than the sway alone would make. To check that, first compare two screenshots 150 ms apart without a drag, then require `distinctPixels(A,B)` to be greater than 3× that. `distinctPixels` is implemented like `distinctColours`, counting differing sampled pixels between two images.
- `"touch: no drag, no auto-rotate, page still scrolls"`: in a context with `hasTouch: true, isMobile: true, viewport 390×844`, after done, `data-interactive="false"`. Two screenshots 1500 ms apart are identical. `touchscreen.tap` doesn't throw, and `window.scrollBy(0, 400)` from a swipe over the panel (dispatch through `page.mouse.wheel(0, 400)` with the pointer over the panel) changes `scrollY`.
- `"replay mid-build restarts once"`: goto `/en/`, wait for `3d`, click Replay at 1 s and again at 1.2 s. `data-build="playing"`; within 9 s `done`; no page errors.
- `"language switches dispose the 3D renderer"`: collect console messages. Switch el → en → bg → el → en → bg via the header switcher, waiting for `3d` each time. No console message matches `/too many active webgl contexts/i`, and `document.querySelectorAll("canvas").length === 1`.
- `"lost WebGL context falls back to the flat house"`: after `3d`, in the page `document.querySelector("[data-hero-model] canvas").getContext("webgl2").getExtension("WEBGL_lose_context").loseContext()`. Then `data-hero-model="fallback"`.
- `"phone: canvas fits the 4:3 panel"`: at 375×812, wait for `3d`. The canvas `getBoundingClientRect()` width and height equal the panel's within 1 px, height/width is within 0.75 ± 0.01, and the existing no-overflow check still passes.

- [ ] **Step 2: Run to verify they fail**

Run: `npm run build && npm run e2e`
Expected: the drag, touch (`data-interactive` missing), replay-mid-build and context-lost checks FAIL. Any check that already passes is a finding about the test: tighten it before going on.

- [ ] **Step 3: Implement the behaviour above.**

- [ ] **Step 4: Run the full verification**

Run: `npm run lint && npm run typecheck && npm test && npm run build && npm run e2e`
Expected: all green.

- [ ] **Step 5: Commit**

```bash
git add components/hero3d/scene.ts components/HeroModel.tsx e2e/site.e2e.cjs
git commit -m "feat: drag to rotate, replay and context-loss fallback for the 3D hero"
```

---

### Finish

- Update `README.md` with one line under the hero/animation notes: the hero is a three.js model in `components/hero3d/house.ts`, and dimensions and colours are set at the top of that file.
- Run: `npm run lint && npm run typecheck && npm test && npm run build && npm run e2e`. Expected: all green.
- Push branch `feat/hero-3d` and ask the user before merging to main.
