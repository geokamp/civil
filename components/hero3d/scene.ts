import * as THREE from "three";
import { buildState, swayAngle, createClock, BUILD_MS } from "@/lib/build-timeline";
import { createHouse } from "./house";

export type SceneOptions = { reduced: boolean; interactive: boolean; onDone(): void; onFail(): void };
export type SceneHandle = { replay(): void; dispose(): void };

const BG = "#f7f7f5";

/**
 * Mounts the 3D hero into `host` and plays the build. Throws when WebGL can't be used.
 * The loop runs only while the host is on screen and the tab is visible.
 */
export function mountScene(host: HTMLElement, opts: SceneOptions): SceneHandle {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(BG);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.style.display = "block";
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 48, 90);

  const camera = new THREE.PerspectiveCamera(30, 4 / 3, 1, 200);
  camera.position.set(-23, 16.5, 31);
  const target = new THREE.Vector3(0.4, 3.2, 0.6);
  camera.lookAt(target);

  scene.add(new THREE.HemisphereLight("#ffffff", "#d9d6cf", 1.7));
  const sun = new THREE.DirectionalLight("#ffffff", 2.2);
  sun.position.set(12, 22, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -16;
  sun.shadow.camera.right = sun.shadow.camera.top = 16;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 70;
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

  const render = () => renderer.render(scene, camera);

  const frame = () => {
    raf = requestAnimationFrame(frame);
    const ms = clock.elapsed();
    const s = buildState(ms);
    house.apply(s);
    sun.shadow.intensity += ((s.shadows ? 1 : 0) - sun.shadow.intensity) * 0.06;
    house.group.rotation.y = swayAngle(ms - BUILD_MS) + dragOffset;
    render();
    if (s.done && !doneSent) {
      doneSent = true;
      opts.onDone();
    }
  };

  const running = () => raf !== 0;
  const start = () => {
    if (running() || opts.reduced) return;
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
  const io = new IntersectionObserver((entries) => {
    inView = entries.some((e) => e.isIntersecting);
    sync();
  });
  io.observe(host);
  document.addEventListener("visibilitychange", sync);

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
    replay() {
      if (opts.reduced) return;
      clock.reset();
      doneSent = false;
      dragOffset = 0;
      sun.shadow.intensity = 0;
      sync();
    },
    dispose() {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      canvas.removeEventListener("webglcontextlost", onLost);
      house.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
