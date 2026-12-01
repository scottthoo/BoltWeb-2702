/*
 * The shelf: a wall, a walnut shelf and one hardcover per game, in a loop.
 *
 * On the shelf the chosen book stands forward on a plinth in the middle and
 * the rest lean away to either side; scrolling, swiping, the arrows or a click
 * moves the loop. "Open" lifts the chosen book off the shelf (which drops out
 * of view) into the space beside the detail panel, where its cover and pages
 * turn with a click or a drag, and the rest of a drag tilts it in the hand.
 *
 * The page around it (main.js) owns every word on screen; this module only
 * reports what changed through the `on` callbacks.
 */
import {
  BoxGeometry,
  Color,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Raycaster,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { thumbSrc } from "../games.js";
import { createBook } from "./book.js";
import {
  blobTexture,
  edgeTextures,
  loadImage,
  mix,
  paintPages,
  setAnisotropy,
  wallLightTexture,
  weaveTexture,
  woodTexture,
} from "./paint.js";

const SHELF_TOP = 0.5;
const FOV = 30;
const TAN_HALF = Math.tan(MathUtils.degToRad(FOV / 2));
const TRANSITION = 0.95; // seconds to lift a book off the shelf, or put it back
const STAGE_DROP = 3.6; // how far the shelf sinks out of view while a book is open
const SPREADS = 3; // spreads past the cover (see book.js)
const DRAG_THRESHOLD = 6; // px before a press counts as a drag
const KEEP_INTERIORS = 3; // books whose printed pages stay in memory

const mod = (n, m) => ((n % m) + m) % m;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const damp = (current, target, speed, dt) => current + (target - current) * (1 - Math.exp(-speed * dt));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function pose() {
  return { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1 };
}

function lerpPose(out, a, b, t) {
  for (const k of ["x", "y", "z", "rx", "ry", "rz", "s"]) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}

function readPose(root, out) {
  out.x = root.position.x;
  out.y = root.position.y;
  out.z = root.position.z;
  out.rx = root.rotation.x;
  out.ry = root.rotation.y;
  out.rz = root.rotation.z;
  out.s = root.scale.x;
  return out;
}

function writePose(root, p) {
  root.position.set(p.x, p.y, p.z);
  root.rotation.set(p.rx, p.ry, p.rz);
  root.scale.setScalar(p.s);
}

/** Wall, floor and shelf colours for a game, from its palette. */
function themeFor(game) {
  const wall = game.palette.wall;
  return {
    wall: new Color(wall),
    floor: new Color(mix(wall, "#000000", 0.1)),
    sky: new Color(mix("#ffffff", wall, 0.3)),
    wood: new Color(mix("#ffffff", wall, 0.22)),
    rim: new Color(game.palette.foil),
  };
}

/**
 * @param canvas         the <canvas> to draw into
 * @param games          GAMES
 * @param reducedMotion  skip idle motion and ease nothing
 * @param initialIndex   the book chosen at start
 * @param safeArea       () => {left, top, right, bottom}: where an open book may sit, in px
 * @param reserve        () => px at the bottom of the screen the shelf must stay above
 * @param on             { select, hover, mode, spread, play, lost }
 */
export async function createShelf({ canvas, games, reducedMotion, initialIndex = 0, safeArea, reserve = () => 170, on = {} }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  setAnisotropy(Math.min(8, renderer.capabilities.getMaxAnisotropy()));

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.5;
  room.dispose();
  pmrem.dispose();

  const camera = new PerspectiveCamera(FOV, 1, 0.5, 80);
  const N = games.length;

  /* ---------------- shared resources ---------------- */

  const edges = edgeTextures();
  const shared = {
    box: new BoxGeometry(1, 1, 1),
    plane: new PlaneGeometry(1, 1),
    weave: weaveTexture(),
    blob: blobTexture(),
    paper: new MeshStandardMaterial({ color: 0xf1eadc, roughness: 0.95 }),
    edges: {
      fore: new MeshStandardMaterial({ map: edges.fore, roughness: 0.95 }),
      top: new MeshStandardMaterial({ map: edges.top, roughness: 0.95 }),
    },
    invisible: new MeshBasicMaterial({ visible: false }),
  };

  /* ---------------- the room ---------------- */

  const theme = themeFor(games[initialIndex]);
  const themeTarget = themeFor(games[initialIndex]);
  scene.fog = new Fog(theme.wall.clone(), 13, 36);

  // Wall and floor are unlit, so they show the palette exactly; shadows land on catchers.
  const wallMaterial = new MeshBasicMaterial({ color: theme.wall, map: wallLightTexture(), toneMapped: false, fog: false });
  const wall = new Mesh(shared.plane, wallMaterial);
  wall.scale.set(70, 16, 1);
  wall.position.set(0, 8, -3.4);
  const floorMaterial = new MeshBasicMaterial({ color: theme.floor, toneMapped: false });
  const floor = new Mesh(shared.plane, floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.scale.set(70, 16, 1);
  floor.position.set(0, 0, 4.6);
  const catcher = (opacity) => {
    const m = new Mesh(shared.plane, new ShadowMaterial({ opacity, fog: false, depthWrite: false }));
    m.receiveShadow = true;
    return m;
  };
  const wallShadow = catcher(0.14);
  wallShadow.scale.copy(wall.scale);
  wallShadow.position.copy(wall.position).add(new Vector3(0, 0, 0.002));
  const floorShadow = catcher(0.14);
  floorShadow.scale.copy(floor.scale);
  floorShadow.rotation.copy(floor.rotation);
  floorShadow.position.copy(floor.position).add(new Vector3(0, 0.002, 0));
  scene.add(wall, floor, wallShadow, floorShadow);

  // The shelf, the plinth for the chosen book, and everything that sinks with them.
  const stage = new Group();
  scene.add(stage);
  const wood = woodTexture();
  const walnut = new MeshStandardMaterial({ map: wood, color: theme.wood, roughness: 0.6 });
  const walnutDark = new MeshStandardMaterial({ map: wood, color: new Color(0x7a6658), roughness: 0.7 });
  const shelfMesh = (material, sx, sy, sz, x, y, z) => {
    const m = new Mesh(shared.box, material);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    stage.add(m);
    return m;
  };
  shelfMesh(walnut, 80, 0.3, 1.2, 0, SHELF_TOP - 0.15, 0);
  shelfMesh(walnutDark, 80, 0.12, 1.0, 0, SHELF_TOP - 0.36, -0.08);
  shelfMesh(walnutDark, 80, 0.16, 0.1, 0, SHELF_TOP + 0.08, -0.56);
  const plinthGeometry = new RoundedBoxGeometry(1.64, 0.05, 0.8, 3, 0.018);
  const plinth = new Mesh(plinthGeometry, new MeshStandardMaterial({ color: 0x2a1c15, roughness: 0.5, metalness: 0.1 }));
  plinth.position.set(0, SHELF_TOP + 0.025, 0.13);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  stage.add(plinth);

  /* ---------------- light ---------------- */

  const hemi = new HemisphereLight(theme.sky, 0x4a3326, 1.15);
  const key = new DirectionalLight(0xffedd8, 2.5);
  key.position.set(-4.5, 7.5, 7);
  key.target.position.set(0, 1.1, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 6, bottom: -4, near: 1, far: 30 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  const fill = new DirectionalLight(0xdfe8ff, 0.65);
  fill.position.set(6, 3, 5);
  const rim = new DirectionalLight(theme.rim, 0.9);
  rim.position.set(4, 5, -4);
  scene.add(hemi, key, key.target, fill, rim);

  /* ---------------- books ---------------- */

  const wide = () => Math.max(window.innerWidth, window.innerHeight) * Math.min(window.devicePixelRatio || 1, 2) >= 1600;
  const coverWidth = wide() ? 1024 : 768;
  const books = [];
  for (let i = 0; i < N; i += 1) {
    const book = createBook(games[i], i, shared, coverWidth);
    book.current = pose();
    book.target = pose();
    book.lastOffset = null;
    book.peek = 0;
    book.lift = 0;
    scene.add(book.root);
    books.push(book);
    // Hand the main thread back between books, so the loader keeps moving.
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  /* ---------------- state ---------------- */

  let viewW = 1;
  let viewH = 1;
  let visibleHeight = 4.15; // world units visible at z = 0
  let spacing = 1.42;
  let position = initialIndex;
  let targetPosition = initialIndex;
  let selected = initialIndex;
  let hovered = null;
  let mode = "shelf"; // shelf | opening | detail | closing
  let active = null;
  let transition = 0;
  let drop = 0;
  let spread = 0;
  let yaw = 0;
  let pitch = 0;
  let yawTarget = 0;
  let pitchTarget = 0;
  let elapsed = 0;
  const from = pose();
  const scratch = pose();
  const inspect = pose();
  const wheel = { active: false, start: 0, idle: 0 };
  const pointer = { x: 0, y: 0, ndc: new Vector2(), inside: false, touch: false, dirty: false };
  let press = null;
  const raycaster = new Raycaster();
  const images = new Map();
  const interiorOrder = [];

  /* ---------------- layout ---------------- */

  function layout() {
    viewW = canvas.clientWidth || window.innerWidth;
    viewH = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(viewW, viewH, false);
    const aspect = viewW / viewH;
    camera.aspect = aspect;
    // Keep the chosen book about the same size on any screen; on a narrow one,
    // back off until it and a sliver of its neighbours fit across.
    visibleHeight = Math.max(4.15, 2.2 / aspect);
    const distance = visibleHeight / (2 * TAN_HALF);
    // Aim so the bottom of the shelf clears the words laid over the bottom of
    // the screen (`reserve` px of them), within limits that keep the books
    // under the masthead.
    const below = clamp((viewH - reserve()) / viewH - 0.5, 0.12, 0.34);
    const lookY = clamp(below * visibleHeight, 0.85, 1.42);
    camera.position.set(0, lookY + distance * 0.07, distance);
    camera.lookAt(0, lookY, 0);
    camera.updateProjectionMatrix();
    // Space the loop so its seam (where the last book wraps round) stays off screen.
    const halfWidth = (visibleHeight * aspect) / 2;
    spacing = Math.max(1.42, (halfWidth + 0.75) / 3.5);
  }

  /** Where `book` sits on the shelf for the current scroll position. */
  function slotPose(book, out) {
    let offset = book.index - position;
    offset -= Math.round(offset / N) * N;
    const distance = Math.abs(offset);
    const focus = 1 - Math.min(distance, 1);
    const s = 1 + focus * 0.08;
    out.x = offset * spacing;
    out.y = SHELF_TOP + (book.size.h / 2) * s + focus * 0.05 - drop * STAGE_DROP;
    out.z = 0.08 + focus * 0.22 - Math.min(distance, 3) * 0.05;
    out.rx = 0;
    out.ry = -offset * 0.1;
    out.rz = -offset * 0.012;
    out.s = s;
    return offset;
  }

  const ray = new Vector3();
  const forward = new Vector3();

  /** Where the open book sits: centred in the safe area, sized to it, turned toward the reader. */
  function inspectPose(book, out) {
    const area = safeArea();
    const areaW = Math.max(120, area.right - area.left);
    const areaH = Math.max(120, area.bottom - area.top);
    const { w, h } = book.size;
    // Distance at which the closed book is ~80% of the area's height (or fits its width).
    const fitHeight = (h * viewH) / (0.8 * areaH * 2 * TAN_HALF);
    const fitWidth = (w * 1.5 * viewH) / (areaW * 2 * TAN_HALF);
    const distance = clamp(Math.max(fitHeight, fitWidth), 2.4, 9);
    const open = book.elements[0].progress;
    // Opened, the spread is two pages wide: shrink it to fit the area's width.
    const worldPerPx = (2 * distance * TAN_HALF) / viewH;
    const openScale = Math.min(1, (0.92 * areaW * worldPerPx) / (2.1 * w));
    const s = MathUtils.lerp(1, openScale, open);

    const ndcX = ((area.left + area.right) / 2 / viewW) * 2 - 1;
    const ndcY = -(((area.top + area.bottom) / 2 / viewH) * 2 - 1);
    ray.set(ndcX, ndcY, 0.5).unproject(camera).sub(camera.position).normalize();
    camera.getWorldDirection(forward);
    const t = distance / ray.dot(forward);
    out.x = camera.position.x + ray.x * t + (w / 2) * s * open;
    out.y = camera.position.y + ray.y * t;
    out.z = camera.position.z + ray.z * t;
    out.rx = -0.06 + pitch;
    out.ry = MathUtils.lerp(-0.42, -0.06, open) + yaw;
    out.rz = 0;
    out.s = s;
    return out;
  }

  /* ---------------- theme ---------------- */

  function setTheme(index) {
    Object.assign(themeTarget, themeFor(games[index]));
    if (reducedMotion) applyTheme(1);
  }

  function applyTheme(amount) {
    theme.wall.lerp(themeTarget.wall, amount);
    theme.floor.lerp(themeTarget.floor, amount);
    theme.sky.lerp(themeTarget.sky, amount);
    theme.wood.lerp(themeTarget.wood, amount);
    theme.rim.lerp(themeTarget.rim, amount);
    wallMaterial.color.copy(theme.wall);
    floorMaterial.color.copy(theme.floor);
    scene.fog.color.copy(theme.wall);
    hemi.color.copy(theme.sky);
    walnut.color.copy(theme.wood);
    rim.color.copy(theme.rim);
  }

  /* ---------------- selection ---------------- */

  function updateSelection() {
    const nearest = mod(Math.round(position), N);
    if (nearest === selected) return;
    selected = nearest;
    setTheme(selected);
    prefetch(selected);
    on.select?.(selected);
  }

  function prefetch(index) {
    if (!images.has(index)) images.set(index, loadImage(thumbSrc(games[index])));
    return images.get(index);
  }

  /** Paint a book's pages (with its screenshot as soon as that has loaded). */
  function ensureInterior(book) {
    const width = wide() ? 1024 : 768;
    const i = interiorOrder.indexOf(book.index);
    if (i >= 0) interiorOrder.splice(i, 1);
    interiorOrder.push(book.index);
    while (interiorOrder.length > KEEP_INTERIORS) {
      const old = books[interiorOrder.shift()];
      if (old !== active) old.clearInterior();
    }
    if (book.hasInterior && book.paintedWithImage) return;
    const pending = prefetch(book.index);
    let settled = false;
    pending.then((image) => {
      settled = true;
      if (!interiorOrder.includes(book.index)) return;
      book.setInterior(paintPages(book.game, book.index, image, { width, turnIn: book.turnIn }));
      book.paintedWithImage = Boolean(image);
    });
    // Paint plain pages now if the picture is not already here, so the book never opens blank.
    queueMicrotask(() => {
      if (!settled && !book.hasInterior) book.setInterior(paintPages(book.game, book.index, null, { width, turnIn: book.turnIn }));
    });
  }

  /* ---------------- spreads ---------------- */

  function setSpread(next) {
    const value = clamp(next, 0, SPREADS);
    if (value === spread) return;
    spread = value;
    if (active) active.elements.forEach((el, k) => (el.target = k < spread ? 1 : 0));
    on.spread?.(spread);
  }

  /* ---------------- api ---------------- */

  const api = {
    get mode() {
      return mode;
    },
    get selected() {
      return selected;
    },
    get spread() {
      return spread;
    },

    /** Scroll the loop to game `index`, the short way round. */
    select(index) {
      if (mode !== "shelf") return;
      const base = Math.round(targetPosition);
      let diff = index - mod(base, N);
      diff -= Math.round(diff / N) * N;
      targetPosition = base + diff;
      if (reducedMotion) position = targetPosition;
    },

    step(direction) {
      if (mode !== "shelf") return;
      targetPosition = Math.round(targetPosition) + direction;
      if (reducedMotion) position = targetPosition;
    },

    open() {
      if (mode !== "shelf") return;
      active = books[selected];
      targetPosition = Math.round(targetPosition);
      ensureInterior(active);
      readPose(active.root, from);
      transition = 0;
      spread = 0;
      yaw = pitch = yawTarget = pitchTarget = 0;
      active.elements.forEach((el) => {
        el.target = 0;
        el.dragging = false;
      });
      setHovered(null);
      mode = "opening";
      on.mode?.(mode);
      on.spread?.(spread);
    },

    close() {
      if (mode !== "detail" && mode !== "opening") return;
      setSpread(0);
      active.elements.forEach((el) => (el.dragging = false));
      readPose(active.root, from);
      transition = 0;
      yawTarget = pitchTarget = 0;
      mode = "closing";
      on.mode?.(mode);
    },

    /** Turn a page forward (1) or back (-1). On the last spread, forward means play. */
    turn(direction) {
      if (mode !== "detail" && mode !== "opening") return;
      if (direction > 0 && spread === SPREADS) {
        on.play?.(active.index);
        return;
      }
      setSpread(spread + direction);
    },

    resize() {
      layout();
    },

    dispose() {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
      books.forEach((b) => b.dispose());
      renderer.dispose();
    },
  };

  /* ---------------- pointer ---------------- */

  function setPointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.ndc.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    pointer.dirty = true;
  }

  function bookAtPointer() {
    raycaster.setFromCamera(pointer.ndc, camera);
    const hits = raycaster.intersectObjects(
      books.map((b) => b.hit),
      false
    );
    return hits.length ? hits[0].object.userData.index : null;
  }

  function faceAtPointer() {
    if (!active) return null;
    raycaster.setFromCamera(pointer.ndc, camera);
    const hit = raycaster.intersectObjects(active.faces, false)[0];
    if (!hit) return null;
    if (hit.object === active.rightFace(spread)) return "right";
    if (hit.object === active.leftFace(spread)) return "left";
    return "book";
  }

  /** The book under the pointer; `on.hover` also follows the pointer while it stays on one. */
  function setHovered(index) {
    const changed = index !== hovered;
    hovered = index;
    if (changed || index !== null) on.hover?.(index, pointer.x, pointer.y);
  }

  function setCursor(kind) {
    canvas.classList.toggle("is-pointer", kind === "pointer");
    canvas.classList.toggle("is-grabbing", kind === "grabbing");
  }

  /** Pixels on screen per world unit at the open book's depth. */
  function pagePixels() {
    const distance = active.root.position.distanceTo(camera.position);
    return (active.size.w * active.root.scale.x * viewH) / (2 * distance * TAN_HALF);
  }

  function onPointerDown(event) {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    setPointer(event);
    pointer.touch = event.pointerType === "touch";
    canvas.setPointerCapture?.(event.pointerId);
    const base = { id: event.pointerId, x0: event.clientX, y0: event.clientY, moved: false, lastX: event.clientX, lastT: performance.now(), velocity: 0 };
    if (mode === "shelf") {
      press = { ...base, kind: "shelf", startPosition: position, book: bookAtPointer() };
    } else if (mode === "detail") {
      const face = faceAtPointer();
      if (face === "right" && spread < SPREADS) press = { ...base, kind: "forward", element: active.elements[spread] };
      else if (face === "right") press = { ...base, kind: "play" };
      else if (face === "left") press = { ...base, kind: "back", element: active.elements[spread - 1] };
      else press = { ...base, kind: "tilt", yaw0: yawTarget, pitch0: pitchTarget };
    }
  }

  function onPointerMove(event) {
    setPointer(event);
    // Touch has no hover: a finger lifting off a book should not leave it peeking.
    pointer.touch = event.pointerType === "touch";
    pointer.inside = !pointer.touch;
    if (!press || press.id !== event.pointerId) return;
    const dx = event.clientX - press.x0;
    const dy = event.clientY - press.y0;
    const now = performance.now();
    const dt = Math.max(1, now - press.lastT) / 1000;
    press.velocity = MathUtils.lerp(press.velocity, (event.clientX - press.lastX) / dt, 0.4);
    press.lastX = event.clientX;
    press.lastT = now;
    if (!press.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD) {
      press.moved = true;
      if (press.kind === "shelf") setHovered(null);
    }
    if (!press.moved) return;
    setCursor("grabbing");
    if (press.kind === "shelf") {
      const pxPerUnit = viewH / visibleHeight;
      position = press.startPosition - dx / (spacing * pxPerUnit);
      targetPosition = position;
    } else if (press.kind === "forward") {
      press.element.dragging = true;
      press.element.progress = clamp(-dx / pagePixels(), 0, 1);
    } else if (press.kind === "back") {
      press.element.dragging = true;
      press.element.progress = clamp(1 - dx / pagePixels(), 0, 1);
    } else if (press.kind === "tilt") {
      yawTarget = clamp(press.yaw0 + dx * 0.005, -0.9, 0.9);
      pitchTarget = clamp(press.pitch0 + dy * 0.003, -0.35, 0.35);
    }
  }

  function onPointerUp(event) {
    if (!press || press.id !== event.pointerId) return;
    const p = press;
    press = null;
    setCursor(null);
    pointer.dirty = true;
    if (p.kind === "shelf") {
      if (!p.moved) {
        if (p.book === null) return;
        if (p.book === selected) api.open();
        else api.select(p.book);
        return;
      }
      // Fling: carry on in the direction of travel, then settle on a book.
      const pxPerBook = spacing * (viewH / visibleHeight);
      const fling = clamp((-p.velocity / pxPerBook) * 0.22, -3, 3);
      targetPosition = Math.round(position + fling);
      return;
    }
    if (p.kind === "tilt") {
      yawTarget = pitchTarget = 0;
      return;
    }
    if (p.kind === "play") {
      if (!p.moved) on.play?.(active.index);
      return;
    }
    const el = p.element;
    el.dragging = false;
    if (!p.moved) {
      api.turn(p.kind === "forward" ? 1 : -1);
      return;
    }
    const pxPerSecond = p.velocity;
    if (p.kind === "forward") {
      const commit = el.progress > 0.35 || pxPerSecond < -400;
      el.target = commit ? 1 : 0;
      if (commit) setSpread(spread + 1);
    } else {
      const commit = el.progress < 0.65 || pxPerSecond > 400;
      el.target = commit ? 0 : 1;
      if (commit) setSpread(spread - 1);
    }
  }

  function onPointerLeave() {
    pointer.inside = false;
    if (!press) setHovered(null);
  }

  function onWheel(event) {
    event.preventDefault();
    if (mode !== "shelf" || press) return;
    const unit = event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? viewH : 1;
    const delta = (Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY) * unit;
    if (!wheel.active) {
      wheel.active = true;
      wheel.start = Math.round(targetPosition);
    }
    targetPosition = clamp(targetPosition + clamp(delta, -100, 100) / 260, wheel.start - 3, wheel.start + 3);
    wheel.idle = 0.16;
    if (reducedMotion) position = targetPosition;
  }

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("pointerleave", onPointerLeave);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    on.lost?.();
  });

  /* ---------------- frame ---------------- */

  function updateHover() {
    if (!pointer.dirty || press) return;
    pointer.dirty = false;
    if (mode === "shelf" && pointer.inside && !pointer.touch) {
      const index = bookAtPointer();
      setHovered(index);
      setCursor(index === null ? null : "pointer");
    } else if (mode === "detail" && pointer.inside) {
      const face = faceAtPointer();
      setCursor(face === "right" || face === "left" ? "pointer" : null);
    } else setCursor(null);
  }

  function updateShelf(dt) {
    if (wheel.active) {
      wheel.idle -= dt;
      if (wheel.idle <= 0) {
        wheel.active = false;
        const moved = targetPosition - wheel.start;
        targetPosition = Math.abs(moved) < 1 && Math.abs(moved) > 0.02 ? wheel.start + Math.sign(moved) : Math.round(targetPosition);
      }
    }
    if (!(press && press.kind === "shelf" && press.moved)) {
      position = reducedMotion ? targetPosition : damp(position, targetPosition, wheel.active ? 12 : 8, dt);
      if (Math.abs(position - targetPosition) < 1e-4) position = targetPosition;
    }
    updateSelection();

    const speed = reducedMotion ? 1000 : 11;
    for (const book of books) {
      if (book === active) continue;
      const offset = slotPose(book, book.target);
      // Snap a book that wraps across the seam instead of sliding it across the room.
      if (book.lastOffset !== null && Math.abs(offset - book.lastOffset) > N / 2) {
        book.current.x = book.target.x;
      }
      book.lastOffset = offset;
      for (const k of ["x", "y", "z", "rx", "ry", "rz", "s"]) book.current[k] = damp(book.current[k], book.target[k], speed, dt);
      writePose(book.root, book.current);

      const isHovered = hovered === book.index && mode === "shelf";
      const still = reducedMotion ? 0 : 1;
      book.peek = damp(book.peek, isHovered ? 0.16 * still : 0, 12, dt);
      book.lift = damp(book.lift, isHovered ? 0.04 * still : 0, 10, dt);
      const focus = 1 - Math.min(Math.abs(offset), 1);
      const bob = reducedMotion ? 0 : Math.sin(elapsed * 0.8 + book.index) * 0.01 * focus;
      book.motion.position.y = book.lift + bob;
      book.motion.rotation.x = damp(book.motion.rotation.x, isHovered ? -pointer.ndc.y * 0.04 * still : 0, 8, dt);
      book.motion.rotation.y = damp(book.motion.rotation.y, isHovered ? pointer.ndc.x * 0.05 * still : 0, 8, dt);
      book.blob.material.opacity = 0.55;
      book.pose(book.peek);
    }
  }

  function updateActive(dt) {
    if (!active) return;
    const speed = reducedMotion ? 1000 : 5.5;
    for (const el of active.elements) {
      if (el.dragging) continue;
      el.progress = damp(el.progress, el.target, speed, dt);
      if (Math.abs(el.progress - el.target) < 0.0008) el.progress = el.target;
    }
    yaw = damp(yaw, yawTarget, reducedMotion ? 1000 : 7, dt);
    pitch = damp(pitch, pitchTarget, reducedMotion ? 1000 : 7, dt);

    if (mode === "opening" || mode === "closing") {
      transition = Math.min(1, transition + dt / (reducedMotion ? 0.001 : TRANSITION));
      const e = ease(transition);
      drop = mode === "opening" ? e : 1 - e;
      if (mode === "opening") lerpPose(scratch, from, inspectPose(active, inspect), e);
      else {
        slotPose(active, inspect);
        lerpPose(scratch, from, inspect, e);
      }
      writePose(active.root, scratch);
      active.blob.material.opacity = 0.55 * (mode === "opening" ? 1 - e : e);
      if (transition >= 1) {
        if (mode === "opening") mode = "detail";
        else {
          readPose(active.root, active.current);
          active.lastOffset = null;
          active = null;
          mode = "shelf";
          pointer.dirty = true;
        }
        on.mode?.(mode);
      }
    } else if (mode === "detail") {
      writePose(active.root, inspectPose(active, inspect));
      active.blob.material.opacity = 0;
    }
    if (active) {
      active.motion.position.y = damp(active.motion.position.y, 0, 8, dt);
      active.motion.rotation.x = damp(active.motion.rotation.x, 0, 8, dt);
      active.motion.rotation.y = damp(active.motion.rotation.y, 0, 8, dt);
      active.peek = damp(active.peek, 0, 10, dt);
      active.pose(active.peek);
    }
  }

  function updateTheme(dt) {
    applyTheme(reducedMotion ? 1 : 1 - Math.exp(-dt * 4.5));
  }

  let raf = 0;
  let last = performance.now();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    elapsed += dt;
    updateHover();
    updateShelf(dt);
    updateActive(dt);
    stage.position.y = -drop * STAGE_DROP;
    updateTheme(dt);
    renderer.render(scene, camera);
  }

  function onVisibility() {
    cancelAnimationFrame(raf);
    if (document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  const onResize = () => layout();
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onVisibility);

  layout();
  applyTheme(1);
  // Settle every book in its slot before the first frame, then upload it all.
  for (const book of books) {
    book.lastOffset = slotPose(book, book.current);
    writePose(book.root, book.current);
    book.pose(0);
  }
  prefetch(selected);
  renderer.compile(scene, camera);
  renderer.render(scene, camera);
  raf = requestAnimationFrame(frame);
  return api;
}
