import * as THREE from "three";
import { buildState, swayAngle, createClock, BUILD_MS } from "@/lib/build-timeline";
import { createHouse } from "./house";
import { skyTexture } from "./textures";

export type SceneOptions = { reduced: boolean; interactive: boolean; onDone(): void; onRestart(): void; onFail(): void };
export type SceneHandle = { dispose(): void };

// Soft sky in the site's colours: pale blue above, fading to the paper colour at the horizon.
const SKY = "#c7d8ea";
const HORIZON = "#eef1f2";

/**
 * Mounts the 3D hero into `host` and plays the build. Throws when WebGL can't be used.
 * The loop runs only while the host is on screen and the tab is visible; the build plays
 * again each time the host comes back on screen (a hidden tab only pauses it).
 */
export function mountScene(host: HTMLElement, opts: SceneOptions): SceneHandle {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(HORIZON);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.style.display = "block";
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const sky = skyTexture(SKY, HORIZON, 0.32);
  scene.background = sky;
  scene.fog = new THREE.Fog(HORIZON, 70, 300);

  // A high three-quarter view from across the street corner, as in the client's photo.
  const camera = new THREE.PerspectiveCamera(38, 4 / 3, 1, 500);
  camera.position.set(20, 8.6, 23);
  const target = new THREE.Vector3(0.4, 4.3, 0.2);
  camera.lookAt(target);

  // Sky light does the soft fill (no reflection map: it cost too much on phones).
  scene.add(new THREE.HemisphereLight("#eef4fb", "#d6d2c6", 2.1));
  const sun = new THREE.DirectionalLight("#fff6ea", 2.6);
  sun.position.set(2, 26, 26);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -24;
  sun.shadow.camera.right = sun.shadow.camera.top = 24;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 90;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.intensity = 0;
  scene.add(sun);

  const house = createHouse();
  scene.add(house.group);

  const clock = createClock(() => performance.now());
  clock.pause();
  let raf = 0;
  let inView = false;
  let doneSent = false;
  let dragOffset = 0;
  // Touch devices: no sway, so once built the picture is final and the loop can rest.
  let idle = false;

  const render = () => renderer.render(scene, camera);

  const frame = () => {
    raf = requestAnimationFrame(frame);
    const ms = clock.elapsed();
    const s = buildState(ms);
    house.apply(s);
    sun.shadow.intensity += ((s.shadows ? 1 : 0) - sun.shadow.intensity) * 0.06;
    house.group.rotation.y = (opts.interactive ? swayAngle(ms - BUILD_MS) : 0) + dragOffset;
    if (s.done && !opts.interactive) {
      sun.shadow.intensity = 1;
      idle = true;
      cancelAnimationFrame(raf);
      raf = 0;
    }
    render();
    if (s.done && !doneSent) {
      doneSent = true;
      opts.onDone();
    }
  };

  const running = () => raf !== 0;
  const start = () => {
    if (running() || opts.reduced || idle) return;
    clock.resume();
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    if (running()) cancelAnimationFrame(raf);
    raf = 0;
    clock.pause();
  };
  const sync = () => (inView && document.visibilityState === "visible" ? start() : stop());

  const finishedStill = () => {
    house.apply(buildState(BUILD_MS));
    sun.shadow.intensity = 1;
    house.group.rotation.y = 0;
    render();
  };

  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (!running()) (opts.reduced ? finishedStill : render)();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  // Back to an empty site once the hero has left the screen, so the build plays again on return.
  const restart = () => {
    clock.reset();
    idle = false;
    doneSent = false;
    dragOffset = 0;
    sun.shadow.intensity = 0;
    house.apply(buildState(0));
    house.group.rotation.y = 0;
    render();
    opts.onRestart();
  };
  const io = new IntersectionObserver((entries) => {
    const was = inView;
    inView = entries.some((e) => e.isIntersecting);
    if (was && !inView && !opts.reduced) restart();
    sync();
  });
  io.observe(host);
  document.addEventListener("visibilitychange", sync);

  // Drag to rotate: fine pointers only. Touch keeps the default touch-action, so the page scrolls.
  let dragX: number | null = null;
  const onDown = (e: PointerEvent) => {
    dragX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = "grabbing";
  };
  const onMove = (e: PointerEvent) => {
    if (dragX === null) return;
    dragOffset = Math.min(1, Math.max(-1, dragOffset + (e.clientX - dragX) * 0.01));
    dragX = e.clientX;
    if (!running()) {
      house.group.rotation.y = dragOffset;
      render();
    }
  };
  const onUp = (e: PointerEvent) => {
    dragX = null;
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    canvas.style.cursor = "grab";
  };
  if (opts.interactive) {
    canvas.style.cursor = "grab";
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
  }

  const onLost = (e: Event) => {
    e.preventDefault();
    opts.onFail();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  resize();
  if (opts.reduced) {
    finishedStill();
    doneSent = true;
    opts.onDone();
  } else {
    house.apply(buildState(0));
    render();
  }

  return {
    dispose() {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      house.dispose();
      sky.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
