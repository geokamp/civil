# Hero: live 3D structural model — Design

## Intent
Replace the hero's flat illustrated house with a live 3D model of the kind a civil engineer delivers: a clean building model with its concrete frame visible. The first impression should be "this person produces professional engineering designs", not a pleasant drawing. (User request, 2026-12-15; the user chose a live structural model over a photorealistic render.)

## What the visitor sees
In the hero's right-hand panel (same place, same caption, same Replay button), the model plays once on load, in about 6 s:
1. **Plan:** blueprint lines (column grid, footprint, axis letters) draw on the ground.
2. **Frame:** the foundation appears, then columns grow and beams and slabs form, floor by floor, in concrete grey.
3. **Cladding:** walls, glass and the roof complete the building.
4. **Finished:** a soft, clean "model render" look with shadows; the model turns slowly back and forth around its front view.

Afterwards:
- On desktop (fine pointer), the visitor can drag to rotate (no zoom or pan).
- Replay plays the build again.
- On touch devices there's no drag and no auto-rotate, so page scrolling is never captured.

## Rules
- **Reduced motion:** show the finished model, still and fully shaded, with no build and no rotation.
- **No WebGL, or 3D fails to load:** show the existing flat illustration (the current colour house), finished.
- **Loading:** the blueprint sheet shows while the 3D code loads; the 3D code loads after first paint and never blocks the page.
- **Performance:** the render loop runs only while the panel is on screen and the tab is visible; pixel ratio is capped at 2.
- **Accessibility:** the panel keeps a localized text description (role="img").

## Model (builder's call within these)
A two-storey house about 12 m × 9 m, floor height about 3.2 m, a pitched roof and a front balcony slab. The structural grid uses axes A–C and 1–3, echoing the hero background grid. Palette: concrete #b9bcb7, walls #f3f1ec, glass blue-grey semi-transparent, roof muted terracotta #8d4b36, ground paper #f7f7f5 with faint grid lines, blueprint lines #1e3a8a.

## Approaches considered
- **Live 3D with three.js (chosen):** truly 3D, interactive, tells the engineer's build story. Costs an extra ~150 KB of JavaScript, loaded lazily.
- **Photorealistic still render with a sweep reveal:** most realistic, but not 3D, and needs a real or generated image. Better suited to project photos on the project pages.
- **react-three-fiber:** more React-like, but more dependencies for one component. Plain three.js is simpler here.

## Non-goals
Photoreal materials, an interior model, zoom/pan, a full BIM viewer.
