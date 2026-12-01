/*
 * /kid-game/: the games as a shelf of hardcovers. This module owns the words
 * on screen (masthead, the chosen game, the open-book panel), the keyboard and
 * the address (#slug), and drives the three.js shelf in ./shelf/scene.js.
 * Without WebGL the page falls back to the static catalog rendered into
 * kid-game/index.html at build time (see render.js).
 */
import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/inter";
import "./style.css";

import { GAMES, gameHref, pad } from "./games.js";
import { loadFonts } from "./shelf/type.js";

const SPREADS = [
  { label: "Cover", hint: { pointer: "Click the book to open it", touch: "Tap the book to open it" } },
  { label: "Title page" },
  { label: "How to play" },
  { label: "Ready, set, play!" },
];

const root = document.documentElement;
const $ = (id) => document.getElementById(id);
const el = {
  experience: $("experience"),
  canvas: $("scene"),
  browse: $("browse"),
  counter: $("counter"),
  copy: document.querySelector(".selection__copy"),
  title: $("selection-title"),
  ages: $("selection-ages"),
  note: $("selection-note"),
  previous: $("previous"),
  next: $("next"),
  inspect: $("inspect"),
  play: $("play"),
  markers: $("markers"),
  live: $("live-region"),
  detail: $("detail"),
  close: $("close-detail"),
  eyebrow: $("detail-eyebrow"),
  detailTitle: $("detail-title"),
  sub: $("detail-sub"),
  deck: $("detail-deck"),
  learns: $("detail-learns"),
  controls: $("detail-controls"),
  detailPlay: $("detail-play"),
  detailPlayLabel: $("detail-play-label"),
  previousPage: $("previous-page"),
  nextPage: $("next-page"),
  pageLabel: $("page-label"),
  pageCounter: $("page-counter"),
  pointerLabel: $("pointer-label"),
  pointerNo: $("pointer-no"),
  pointerTitle: $("pointer-title"),
};

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// The open-book panel is a bottom sheet on narrow or tall screens (style.css uses the same query).
const SHEET_QUERY = window.matchMedia("(max-width: 819px), (max-aspect-ratio: 4/5)");
const canHover = window.matchMedia("(hover: hover)").matches;
const themeMeta = document.querySelector('meta[name="theme-color"]');

let shelf = null;
let selected = indexFromHash() ?? 0;
let openedFrom = null;
let pendingSelect = null;

function indexFromHash() {
  const slug = decodeURIComponent(location.hash.slice(1));
  const i = GAMES.findIndex((g) => g.slug === slug);
  return i >= 0 ? i : null;
}

/* ---------------- the chosen game ---------------- */

function applyTheme(game) {
  root.style.setProperty("--wall", game.palette.wall);
  root.style.setProperty("--ink", game.palette.ink);
  root.style.setProperty("--cloth", game.palette.cloth);
  themeMeta?.setAttribute("content", game.palette.wall);
}

/** Keep the chosen game's name on one line: shrink it (never below 26px) to fit its column. */
function fitTitle() {
  const title = el.title;
  title.style.fontSize = "";
  const room = el.copy.clientWidth;
  const need = title.scrollWidth;
  if (room > 0 && need > room) {
    const size = parseFloat(getComputedStyle(title).fontSize);
    title.style.fontSize = `${Math.max(26, Math.floor((size * room) / need))}px`;
  }
}

function restart(node) {
  node.classList.remove("is-swapping");
  void node.offsetWidth;
  node.classList.add("is-swapping");
}

let announceTimer = 0;

function showSelection(index, { announce = false, animate = false } = {}) {
  selected = index;
  const game = GAMES[index];
  applyTheme(game);
  el.counter.textContent = `${pad(index + 1)} / ${pad(GAMES.length)}`;
  el.title.textContent = game.title;
  el.ages.textContent = `Ages ${game.ages}`;
  el.note.textContent = game.note;
  fitTitle();
  el.play.href = gameHref(game);
  el.play.setAttribute("aria-label", `Play ${game.title}`);
  el.inspect.setAttribute("aria-label", `Open ${game.title}`);
  [...el.markers.children].forEach((marker, i) => marker.setAttribute("aria-current", String(i === index)));
  if (animate && !reducedMotion) {
    restart(el.copy);
    restart(el.counter);
  }
  history.replaceState(null, "", `#${game.slug}`);
  if (announce) {
    clearTimeout(announceTimer);
    announceTimer = setTimeout(() => {
      el.live.textContent = `Game ${index + 1} of ${GAMES.length}: ${game.title}. Ages ${game.ages}. ${game.note}`;
    }, 300);
  }
}

function buildMarkers() {
  GAMES.forEach((game, i) => {
    const marker = document.createElement("button");
    marker.type = "button";
    marker.className = "marker";
    marker.setAttribute("aria-label", `${game.title}, game ${i + 1} of ${GAMES.length}`);
    marker.addEventListener("click", () => shelf?.select(i));
    el.markers.append(marker);
  });
}

/* ---------------- the open book ---------------- */

function fillDetail(index) {
  const game = GAMES[index];
  el.eyebrow.textContent = `No. ${pad(index + 1)} · Ages ${game.ages}`;
  el.detailTitle.textContent = game.title;
  el.sub.textContent = game.sub || "";
  el.deck.textContent = game.blurb;
  el.learns.textContent = game.learns.join(" · ");
  el.controls.textContent = game.controls;
  el.detailPlay.href = gameHref(game);
  el.detailPlayLabel.textContent = `Play ${game.title}`;
  showSpread(0);
}

function showSpread(spread) {
  const info = SPREADS[spread];
  el.pageLabel.textContent = info.label;
  el.pageCounter.textContent = info.hint ? info.hint[canHover ? "pointer" : "touch"] : `${pad(spread)} / ${pad(SPREADS.length - 1)}`;
  el.previousPage.disabled = spread === 0;
  el.nextPage.disabled = spread === SPREADS.length - 1;
  el.nextPage.setAttribute("aria-label", spread === 0 ? "Open the book" : "Next page");
  el.previousPage.setAttribute("aria-label", spread === 1 ? "Close the book" : "Previous page");
}

function showMode(mode) {
  el.experience.dataset.mode = mode;
  const open = mode === "detail" || mode === "opening";
  el.detail.inert = !open;
  el.detail.setAttribute("aria-hidden", String(!open));
  el.browse.inert = mode !== "shelf";
  if (mode === "opening") {
    fillDetail(selected);
    hidePointerLabel();
  }
  if (mode === "detail" && el.detail.contains(document.activeElement) === false) {
    el.close.focus({ preventScroll: true });
  }
  if (mode === "shelf" && openedFrom) {
    openedFrom.focus({ preventScroll: true });
    openedFrom = null;
  }
  if (mode === "shelf" && pendingSelect !== null) {
    shelf.select(pendingSelect);
    pendingSelect = null;
  }
}

/** Where the open book may sit: beside the panel, or above the sheet on a narrow screen. */
function safeArea() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const panel = el.detail.getBoundingClientRect();
  if (!SHEET_QUERY.matches) {
    const gutter = Math.max(32, w * 0.03);
    return { left: gutter, right: panel.left - gutter, top: 88, bottom: h - 56 };
  }
  return { left: 14, right: w - 14, top: 72, bottom: Math.max(200, panel.top - 14) };
}

/** Room the bottom bar needs under the shelf, with a line to spare for a longer note. */
function bottomReserve() {
  return window.innerHeight - el.browse.getBoundingClientRect().top + 28;
}

/* ---------------- the pointer label ---------------- */

function showPointerLabel(index, x, y) {
  if (!canHover || index === null) {
    hidePointerLabel();
    return;
  }
  const game = GAMES[index];
  el.pointerNo.textContent = index === selected ? `No. ${pad(index + 1)} · Open` : `No. ${pad(index + 1)}`;
  el.pointerTitle.textContent = game.title;
  const box = el.pointerLabel.getBoundingClientRect();
  const lx = Math.min(x + 18, window.innerWidth - box.width - 12);
  const ly = Math.min(y + 20, window.innerHeight - box.height - 12);
  el.pointerLabel.style.transform = `translate3d(${lx}px, ${ly}px, 0)`;
  el.pointerLabel.classList.add("is-visible");
}

function hidePointerLabel() {
  el.pointerLabel.classList.remove("is-visible");
}

/* ---------------- input ---------------- */

function onKeyDown(event) {
  if (!shelf || event.metaKey || event.ctrlKey || event.altKey) return;
  const mode = shelf.mode;
  const onControl = event.target.closest?.("button, a, input, textarea, select");
  if (mode === "shelf") {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      shelf.step(event.key === "ArrowRight" ? 1 : -1);
    } else if ((event.key === "Enter" || event.key === " ") && !onControl) {
      event.preventDefault();
      openedFrom = el.inspect;
      shelf.open();
    }
    return;
  }
  if (event.key === "Escape") {
    event.preventDefault();
    shelf.close();
  } else if ((event.key === "ArrowRight" || event.key === "ArrowLeft") && !onControl) {
    event.preventDefault();
    shelf.turn(event.key === "ArrowRight" ? 1 : -1);
  }
}

function wire() {
  el.previous.addEventListener("click", () => shelf.step(-1));
  el.next.addEventListener("click", () => shelf.step(1));
  el.inspect.addEventListener("click", () => {
    openedFrom = el.inspect;
    shelf.open();
  });
  el.close.addEventListener("click", () => shelf.close());
  el.previousPage.addEventListener("click", () => shelf.turn(-1));
  el.nextPage.addEventListener("click", () => shelf.turn(1));
  window.addEventListener("keydown", onKeyDown);
  let fitting = 0;
  window.addEventListener("resize", () => {
    cancelAnimationFrame(fitting);
    fitting = requestAnimationFrame(fitTitle);
  });
  // An edited address picks that game; with a book open, it goes back on the shelf first.
  window.addEventListener("hashchange", () => {
    const i = indexFromHash();
    if (i === null || i === selected) return;
    if (shelf.mode === "shelf") shelf.select(i);
    else {
      pendingSelect = i;
      shelf.close();
    }
  });
}

/* ---------------- start ---------------- */

function fallBack(error) {
  if (error) console.error(error);
  root.classList.remove("gl");
}

async function start() {
  buildMarkers();
  showSelection(selected);
  el.experience.dataset.mode = "shelf";
  await loadFonts();
  fitTitle();
  const { createShelf } = await import("./shelf/scene.js");
  shelf = await createShelf({
    canvas: el.canvas,
    games: GAMES,
    reducedMotion,
    initialIndex: selected,
    safeArea,
    reserve: bottomReserve,
    on: {
      select: (i) => showSelection(i, { announce: true, animate: true }),
      hover: showPointerLabel,
      mode: showMode,
      spread: showSpread,
      play: (i) => location.assign(gameHref(GAMES[i])),
      lost: () => fallBack(new Error("The WebGL context was lost.")),
    },
  });
  wire();
  el.experience.classList.add("is-ready");
}

if (root.classList.contains("gl")) start().catch(fallBack);
