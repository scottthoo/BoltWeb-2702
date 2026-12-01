/*
 * The DOM around the 3D lobby: loading, the hint pill, the caption that
 * opens when the camera flies to something, scroll locking while it is
 * there, and the plain fallback when WebGL is not available.
 */
import { INITIATIVES, LAB } from "./content.js";
import { hasWebGL2 } from "./util.js";

const pad = (n) => String(n).padStart(2, "0");
const touch = window.matchMedia("(hover: none)").matches;

const HOME_HINT = touch
  ? "Tap a <b>screen</b> &middot; drag to look around"
  : "Click a <b>screen</b>, the <b>espresso machine</b> or the <b>bolt</b> &middot; scroll for the brief";

export function initStage({ reducedMotion }) {
  const stage = document.getElementById("stage");
  const canvas = document.getElementById("gl");
  const hint = document.getElementById("hint");
  const cap = document.getElementById("cap");
  const capIdx = cap.querySelector(".idx");
  const capTtl = cap.querySelector(".ttl");
  const capDesc = cap.querySelector(".desc");
  const capGo = cap.querySelector(".cap-go");
  const capNav = cap.querySelector(".cap-nav");

  let lobby = null;
  let mode = "home";
  let hoverHint = null;
  let scrolled = false;
  let pendingScreen = null;

  const setHint = () => {
    let html = HOME_HINT;
    if (mode === "screen") html = touch ? "Swipe or use the arrows &middot; <b>back</b> to leave" : "<b>&larr; &rarr;</b> browse the screens &middot; <b>esc</b> to leave";
    else if (mode !== "home") html = touch ? "Tap <b>back</b> to leave" : "<b>esc</b> to leave";
    else if (hoverHint) html = hoverHint;
    if (hint.innerHTML !== html) hint.innerHTML = html;
    hint.classList.toggle("show", !!lobby && !scrolled && !(mode !== "home" && touch));
  };

  const hoverText = (target) => {
    if (!target) return null;
    if (target.kind === "screen") return `Screen ${pad(target.index + 1)} &middot; ${INITIATIVES[target.index].title} &middot; <b>click to watch</b>`;
    if (target.kind === "coffee") return "The espresso machine &middot; <b>click for the house menu</b>";
    if (target.kind === "bolt") return "The bolt &middot; <b>click to jolt it</b>";
    if (target.kind === "lab") {
      const item = LAB.find((l) => l.id === target.id);
      return `${item.name} &middot; ${item.note} &middot; <b>click to look closer</b>`;
    }
    return null;
  };

  const showCaption = (m, detail) => {
    if (m === "home") {
      cap.hidden = true;
      return;
    }
    capNav.hidden = m !== "screen";
    capGo.removeAttribute("target");
    if (m === "screen") {
      const item = INITIATIVES[detail.index];
      capIdx.textContent = `Screen ${pad(detail.index + 1)} / ${pad(INITIATIVES.length)} · Strategic initiative`;
      capTtl.textContent = item.title;
      capDesc.textContent = item.description;
      capGo.textContent = "Read the brief ↓";
      capGo.href = `#initiative-${pad(detail.index + 1)}`;
    } else if (m === "coffee") {
      capIdx.textContent = "The house menu · Bolt coffee bar";
      capTtl.textContent = "Every good partnership starts over coffee.";
      capDesc.textContent = "Pick a brew and tap send. Your order lands on Scott’s WhatsApp already written.";
      capGo.textContent = "Pick a brew ↓";
      capGo.href = "#coffee";
    } else if (m === "lab") {
      const item = LAB.find((l) => l.id === detail.id);
      capIdx.textContent = "Fig. 02 · made after hours";
      capTtl.textContent = item.name;
      capDesc.textContent = `${item.note[0].toUpperCase()}${item.note.slice(1)}. Something we build for fun, away from the boardroom.`;
      capGo.textContent = `Open ${item.name} →`;
      capGo.href = item.href;
    }
    cap.hidden = false;
  };

  const lockScroll = (on) => {
    document.documentElement.style.overflow = on ? "hidden" : "";
  };

  const onMode = (m, detail) => {
    mode = m;
    stage.classList.toggle("mode", m !== "home");
    lockScroll(m !== "home");
    showCaption(m, detail);
    setHint();
  };

  cap.querySelector(".cap-close").addEventListener("click", () => lobby?.setMode("home"));
  cap.querySelector(".cap-prev").addEventListener("click", () => lobby?.step(-1));
  cap.querySelector(".cap-next").addEventListener("click", () => lobby?.step(1));
  capGo.addEventListener("click", (e) => {
    const href = capGo.getAttribute("href");
    if (!href.startsWith("#")) return; // a real page: let it navigate
    e.preventDefault();
    lobby?.setMode("home");
    requestAnimationFrame(() => document.querySelector(href)?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" }));
  });
  document.addEventListener("keydown", (e) => {
    if (!lobby || mode === "home" || document.body.classList.contains("menu-open") || document.body.classList.contains("machine")) return;
    if (e.key === "Escape") lobby.setMode("home");
    else if (mode === "screen" && e.key === "ArrowRight") lobby.step(1);
    else if (mode === "screen" && e.key === "ArrowLeft") lobby.step(-1);
  });

  // Only draw the lobby while some of it is on screen.
  const syncVisible = () => {
    const y = scrollY;
    const nowScrolled = y > 40;
    if (nowScrolled !== scrolled) {
      scrolled = nowScrolled;
      setHint();
    }
    lobby?.setVisible(y < innerHeight * 1.05);
  };
  addEventListener("scroll", syncVisible, { passive: true });
  addEventListener("resize", syncVisible, { passive: true });

  const fallback = (error) => {
    if (error) console.warn("3D lobby unavailable, showing the plain stage.", error);
    stage.classList.add("fallback");
    document.body.classList.add("no-lobby");
  };

  if (!hasWebGL2()) fallback();
  else {
    import("./lobby/index.js")
      .then(({ createLobby }) =>
        createLobby(canvas, {
          reducedMotion,
          touch,
          onHover: (target) => {
            hoverHint = hoverText(target);
            setHint();
          },
          onMode,
        })
      )
      .then((instance) => {
        lobby = instance;
        stage.classList.add("ready");
        syncVisible();
        setHint();
        if (pendingScreen !== null) api.showScreen(pendingScreen);
      })
      .catch(fallback);
  }

  const api = {
    /** Fly the camera to an initiative's screen, from anywhere on the page. */
    showScreen(index) {
      if (!lobby) {
        pendingScreen = index;
        return;
      }
      pendingScreen = null;
      const go = () => lobby.setMode("screen", index);
      if (scrollY < 4) go();
      else {
        window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
        const wait = () => (scrollY < 4 ? go() : requestAnimationFrame(wait));
        requestAnimationFrame(wait);
      }
    },
    pause(on) {
      lobby?.pause(on);
    },
  };
  return api;
}
