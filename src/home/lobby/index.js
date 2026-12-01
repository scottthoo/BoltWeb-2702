/*
 * The Bolt lobby, Kuala Lumpur, after hours. A fixed three.js stage the page
 * scrolls up over: an espresso bar under swinging pendants, the voxel bolt on
 * its plinth under a spot, six CRTs (one per initiative) under the neon, an
 * arcade cabinet and a golden-angle lamp for the things made after hours,
 * and the city through the glazing. Played back through a VHS pass.
 *
 * createLobby() resolves once the first frame is on screen. The page drives
 * it through setMode / step / setVisible / pause and hears back through
 * onHover and onMode.
 */
import {
  ACESFilmicToneMapping,
  AmbientLight,
  BoxGeometry,
  FogExp2,
  HalfFloatType,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PMREMGenerator,
  PointLight,
  Raycaster,
  Scene,
  SpotLight,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

import { INITIATIVES } from "../content.js";
import { VoxelBolt } from "./bolt.js";
import { VHSShader } from "./post.js";
import {
  ArcadeScreen,
  buildArcade,
  buildBar,
  buildCRTs,
  buildPendants,
  buildPlinth,
  buildRoom,
  buildSeedLamp,
  buildSigns,
  dust,
  lightCone,
  materials,
} from "./props.js";
import { Screen } from "./screens.js";
import { Ticker } from "./textures.js";

const TICKER =
  "AI SYSTEMS THAT ACCELERATE EXECUTIVE DECISION-MAKING  ///  GRAB A COFFEE WITH SCOTT  ///  KUALA LUMPUR  ///  AUDIT · ARCHITECT · SCALE  ///  ";

const clamp = MathUtils.clamp;
const lerp = MathUtils.lerp;
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

export async function createLobby(canvas, { reducedMotion = false, touch = false, onHover = () => {}, onMode = () => {} } = {}) {
  // canvas-painted text needs the real fonts before anything is drawn
  await Promise.all([
    document.fonts?.load('600 64px "Geist Variable"'),
    document.fonts?.load('600 16px "Geist Mono Variable"'),
  ]).catch(() => undefined);

  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  let dpr = Math.min(devicePixelRatio || 1, touch ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr);

  const scene = new Scene();
  scene.fog = new FogExp2("#0b0807", 0.028);

  const camera = new PerspectiveCamera(50, 1.6, 0.1, 80);

  /* --------------------------------------------------------- the room */
  const M = materials();
  const room = buildRoom(M);
  scene.add(room.group);

  const screens = INITIATIVES.map((item, i) => new Screen(item.screen, i, item.title));
  const crts = buildCRTs(M, screens);
  scene.add(crts.group);

  const bar = buildBar(M);
  scene.add(bar.group);

  const pendants = buildPendants(M, [
    [-5.65, -2.75, 1.95],
    [-4.6, -2.75, 1.75],
    [-3.55, -2.75, 1.95],
  ]);
  scene.add(pendants.group);

  const arcadeScreen = new ArcadeScreen();
  const arcade = buildArcade(M, arcadeScreen);
  scene.add(arcade.group);

  const seed = buildSeedLamp(M);
  scene.add(seed.group);

  const plinth = buildPlinth(M);
  scene.add(plinth.group);

  const bolt = new VoxelBolt({ scale: 0.1, reducedMotion });
  bolt.group.position.copy(plinth.top);
  scene.add(bolt.group);
  const boltHit = new Mesh(new BoxGeometry(1.45, 2.25, 0.8), new MeshBasicMaterial({ visible: false }));
  boltHit.position.copy(plinth.top).add(new Vector3(0, 1.12, 0));
  scene.add(boltHit);

  const ticker = new Ticker(TICKER);
  const signs = buildSigns(M, ticker.texture);
  scene.add(signs.group);

  /* ------------------------------------------------------------ light */
  scene.add(new AmbientLight("#3a302a", 0.5));
  scene.add(new HemisphereLight("#4a5878", "#1b120c", 0.6));

  const key = new SpotLight("#ffe2c2", 55, 10, 0.5, 0.6, 1.5);
  key.position.set(0.55, 4.45, -0.55);
  key.target.position.copy(plinth.top).add(new Vector3(0, 0.6, 0));
  key.castShadow = true;
  key.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 10;
  scene.add(key, key.target);
  const cone = lightCone(3.5, 1.35);
  cone.position.copy(key.position);
  cone.lookAt(key.target.position);
  cone.rotateX(-Math.PI / 2);
  scene.add(cone);
  const fixture = new Mesh(new BoxGeometry(0.16, 0.22, 0.16), M.blackMetal);
  fixture.position.copy(key.position).add(new Vector3(0, 0.08, 0));
  fixture.lookAt(key.target.position);
  scene.add(fixture);

  const fill = new PointLight("#ffcfa0", 9, 14, 2);
  fill.position.set(1.2, 3.2, 3.6);
  scene.add(fill);

  const motes = dust(220, { x: 0.35, w: 2.2, z: -1.2, d: 2.2, y0: 0.9, y1: 4.2 });
  scene.add(motes.points);

  // Reflections come from the room itself: one cube capture of the lit lobby,
  // so the floor and the chrome pick up the neon, the pendants and the screens.
  const pmrem = new PMREMGenerator(renderer);
  renderer.shadowMap.needsUpdate = true;
  screens.forEach((s) => s.draw(0));
  ticker.draw(0);
  const env = pmrem.fromScene(scene, 0.02, 0.1, 40, { position: new Vector3(0.2, 1.4, 0.5) }).texture;
  pmrem.dispose();
  scene.environment = env;
  scene.environmentIntensity = 0.9;

  /* --------------------------------------------------------- post */
  const target = new WebGLRenderTarget(2, 2, { type: HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new Vector2(256, 256), 0.48, 0.5, 0.8);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const vhs = new ShaderPass(VHSShader);
  composer.addPass(vhs);

  /* --------------------------------------------------------- picking */
  const targets = [
    ...crts.sets.map((s, i) => [s.hit, { kind: "screen", index: i }]),
    [bar.hit, { kind: "coffee" }],
    [boltHit, { kind: "bolt" }],
    [arcade.hit, { kind: "lab", id: "kids" }],
    [seed.hit, { kind: "lab", id: "math" }],
  ];
  const hitMeshes = targets.map(([m]) => m);
  const hitInfo = new Map(targets);
  const pendantHits = pendants.pendants.map((p) => p.hit);
  const ray = new Raycaster();
  const ndc = new Vector2();
  const boltPlane = new Plane(new Vector3(0, 0, 1), -plinth.top.z);
  const hitPoint = new Vector3();

  /* --------------------------------------------------------- camera */
  const state = {
    mode: "home",
    detail: null,
    from: { pos: new Vector3(), look: new Vector3() },
    look: new Vector3(),
    t: 1,
    hover: null,
    visible: true,
    paused: false,
    pan: 0,
    panTarget: 0,
  };
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  let aspect = 1.6;

  const wideness = () => clamp((aspect - 0.55) / (1.5 - 0.55), 0, 1);

  function homePose() {
    const w = wideness();
    camera.fov = lerp(58, 46, w);
    const panRange = lerp(3.0, 0.6, w);
    const pan = state.pan * panRange;
    const pos = new Vector3(lerp(1.2, 0.45, w) + pan + mouse.x * 0.35, lerp(1.7, 1.62, w) - mouse.y * 0.12, lerp(7.6, 6.5, w));
    const look = new Vector3(lerp(1.35, 0.55, w) + pan + mouse.x * 0.12, lerp(2.15, 1.9, w) - mouse.y * 0.05, -3);
    return { pos, look };
  }

  function focusPose(center, normal, dist) {
    const w = wideness();
    const pos = center.clone().addScaledVector(normal, dist);
    const look = center.clone();
    // leave room for the caption: to the left on wide screens, below on tall ones
    const side = new Vector3().crossVectors(normal, new Vector3(0, 1, 0)).normalize();
    const shiftX = dist * 0.3 * w;
    const shiftY = -dist * 0.2 * (1 - w);
    pos.addScaledVector(side, shiftX).y += shiftY;
    look.addScaledVector(side, shiftX).y += shiftY;
    pos.x += mouse.x * 0.05;
    pos.y -= mouse.y * 0.03;
    return { pos, look };
  }

  function targetPose() {
    if (state.mode === "screen") {
      const v = crts.view(state.detail.index, aspect);
      return focusPose(v.center, v.normal, v.dist);
    }
    if (state.mode === "coffee") {
      return focusPose(bar.focus, new Vector3(0.18, 0.32, 1).normalize(), Math.max(1.9, 1.35 / Math.max(0.5, aspect)));
    }
    if (state.mode === "lab" && state.detail.id === "kids") {
      const v = arcade.view(aspect);
      return focusPose(v.center, v.normal, v.dist);
    }
    if (state.mode === "lab") {
      return focusPose(seed.focus, new Vector3(0.25, 0.1, 1).normalize(), Math.max(1.25, 0.95 / Math.max(0.5, aspect)));
    }
    return homePose();
  }

  function setMode(mode, arg) {
    const detail = mode === "screen" ? { index: ((arg ?? 0) + screens.length) % screens.length } : mode === "lab" ? { id: arg } : null;
    if (mode === state.mode && JSON.stringify(detail) === JSON.stringify(state.detail)) return;
    state.from.pos.copy(camera.position);
    state.from.look.copy(state.look);
    state.t = reducedMotion ? 1 : 0;
    state.mode = mode;
    state.detail = detail;
    renderer.shadowMap.needsUpdate = true;
    canvas.style.cursor = "";
    onMode(mode, detail);
  }

  /* ---------------------------------------------------------- input */
  const pick = (e) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(hitMeshes, false)[0];
    return hit ? hitInfo.get(hit.object) : null;
  };

  let down = null;
  let lastPendant = 0;
  const onMove = (e) => {
    mouse.tx = (e.clientX / innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / innerHeight) * 2 - 1;
    if (down && e.pointerType !== "mouse" && state.mode === "home") {
      const dx = e.clientX - down.x;
      state.panTarget = clamp(down.pan - dx / (innerWidth * 0.6), -1, 1);
      if (Math.abs(dx) > 8) down.dragged = true;
      return;
    }
    if (e.pointerType !== "mouse") return;
    const target = pick(e);
    const same = JSON.stringify(target) === JSON.stringify(state.hover);
    if (!same) {
      state.hover = target;
      onHover(state.mode === "home" ? target : null);
    }
    canvas.style.cursor = target && !(target.kind === "screen" && state.mode === "screen" && state.detail.index === target.index) ? "pointer" : "";
    // a pendant brushed by the pointer starts to swing
    const now = performance.now();
    if (now - lastPendant > 60) {
      const ph = ray.intersectObjects(pendantHits, false)[0];
      if (ph) {
        lastPendant = now;
        const p = pendants.pendants.find((q) => q.hit === ph.object);
        pendants.push(p, clamp(e.movementX * 0.004, -0.25, 0.25), clamp(e.movementY * 0.003, -0.2, 0.2));
      }
    }
    // the bolt feels the pointer near it
    bolt.pointer = state.mode === "home" && ray.ray.intersectPlane(boltPlane, hitPoint) && hitPoint.distanceTo(boltHit.position) < 1.6 ? bolt.toLocal(hitPoint) : null;
  };
  const onDown = (e) => {
    down = { x: e.clientX, y: e.clientY, pan: state.panTarget, dragged: false };
  };
  const onUp = (e) => {
    const d = down;
    down = null;
    if (!d || d.dragged || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return;
    const target = pick(e);
    if (!target) return;
    if (target.kind === "bolt") {
      if (ray.ray.intersectPlane(boltPlane, hitPoint)) bolt.pulse(bolt.toLocal(hitPoint));
      return;
    }
    if (target.kind === "screen") setMode("screen", target.index);
    else if (target.kind === "coffee") setMode("coffee");
    else if (target.kind === "lab") setMode("lab", target.id);
    onHover(null);
  };
  const onLeave = () => {
    down = null;
    bolt.pointer = null;
    mouse.tx = mouse.ty = 0;
    if (state.hover) {
      state.hover = null;
      onHover(null);
    }
  };
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("pointercancel", () => (down = null));

  // swipe between screens while one is open
  let swipe = null;
  canvas.addEventListener("touchstart", (e) => (swipe = state.mode === "screen" ? e.touches[0].clientX : null), { passive: true });
  canvas.addEventListener("touchend", (e) => {
    if (swipe === null) return;
    const dx = e.changedTouches[0].clientX - swipe;
    if (Math.abs(dx) > 50) setMode("screen", state.detail.index + (dx < 0 ? 1 : -1));
    swipe = null;
  });

  /* ---------------------------------------------------------- sizing */
  let W = 0;
  let H = 0;
  function resize() {
    const w = Math.max(1, canvas.clientWidth || innerWidth);
    const h = Math.max(1, canvas.clientHeight || innerHeight);
    if (w === W && h === H && renderer.getPixelRatio() === dpr) return;
    W = w;
    H = h;
    aspect = w / h;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    bloom.resolution.set(w * dpr * 0.5, h * dpr * 0.5);
    vhs.uniforms.uRes.value.set(w * dpr, h * dpr);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  /* ------------------------------------------------------------ loop */
  const t0 = performance.now();
  let last = t0;
  let frame = 0;
  let slow = 0;
  let raf = 0;
  let neonOff = 0;

  function render(now) {
    resize();
    const t = (now - t0) / 1000;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const motion = reducedMotion ? 0 : 1;

    mouse.x += (mouse.tx - mouse.x) * 0.06 * motion;
    mouse.y += (mouse.ty - mouse.y) * 0.06 * motion;
    state.pan += (state.panTarget - state.pan) * Math.min(1, dt * 6);
    const pose = targetPose();
    camera.updateProjectionMatrix();
    state.t = Math.min(1, state.t + dt / 1.2);
    const e = easeInOut(state.t);
    camera.position.lerpVectors(state.from.pos, pose.pos, e);
    state.look.lerpVectors(state.from.look, pose.look, e);
    camera.lookAt(state.look);

    bolt.update(dt);
    pendants.update(dt, t);
    bar.update(dt, t, state.mode === "coffee" ? 1 : 0);
    seed.update(dt, t, camera);
    room.update(t);
    if (motion) motes.update(dt, t);

    // the neon buzzes, and once in a while drops out for a beat
    if (neonOff > 0) neonOff--;
    else if (motion && Math.random() < 0.004) neonOff = 3 + ((Math.random() * 8) | 0);
    const buzz = 0.94 + 0.06 * Math.sin(t * 60) * Math.sin(t * 7.3);
    const level = neonOff ? 0.25 : buzz;
    signs.neon.material.opacity = level;
    signs.neonLight.intensity = 4.5 * level;
    arcade.light.intensity = 2.2 + Math.sin(t * 5) * 0.4 * motion;

    if (frame % 2 === 0) ticker.draw(dt * 2 * motion);
    if (frame % 2 === 1) arcadeScreen.draw(t, dt * 2 * motion);
    screens.forEach((s, i) => {
      const focused = state.mode === "screen" && state.detail.index === i;
      const want = state.mode === "screen" ? (focused ? 0.03 : 0.5) : 0.42;
      s.snow += (want - s.snow) * 0.1;
      if (focused || (frame + i) % 4 === 0) s.draw(t * motion);
    });
    crts.glow.intensity = 2.6 + (state.mode === "screen" ? 0.8 : 0);

    vhs.uniforms.uTime.value = t;
    vhs.uniforms.uFade.value = clamp((t - 0.15) / 1.2, 0, 1);
    vhs.uniforms.uAmount.value = motion ? 1 : 0.4;
    if (!bolt.assembled || frame < 3) renderer.shadowMap.needsUpdate = true;
    else if (frame % 3 === 0 && (bolt.pointer || bolt.flash)) renderer.shadowMap.needsUpdate = true;
    if (bolt.flash) bolt.flash = Math.max(0, bolt.flash - dt);
    composer.render(dt);
    frame++;
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (!state.visible || state.paused || document.hidden) {
      last = now;
      return;
    }
    const a = performance.now();
    render(now);
    // step the resolution down if frames keep running long
    if (performance.now() - a > 24) {
      if (++slow > 45 && dpr > 1) {
        dpr = Math.max(1, dpr - 0.25);
        slow = 0;
      }
    } else slow = Math.max(0, slow - 1);
  }

  state.from.pos.copy(homePose().pos);
  state.from.look.copy(homePose().look);
  camera.position.copy(state.from.pos);
  state.look.copy(state.from.look);
  resize();
  renderer.compile(scene, camera);
  render(performance.now());
  raf = requestAnimationFrame(loop);

  return {
    setMode,
    step(dir) {
      if (state.mode === "screen") setMode("screen", state.detail.index + dir);
    },
    setVisible(v) {
      state.visible = v || state.mode !== "home";
    },
    pause(on) {
      state.paused = on;
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      composer.dispose();
      renderer.dispose();
    },
  };
}
