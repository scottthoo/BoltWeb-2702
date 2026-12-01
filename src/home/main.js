import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./theme.css";

import { initNav, initMenu, initTerminalStatus } from "./nav.js";
import { initOrder } from "./coffee.js";
import { initStage } from "./stage.js";
import { grainDataUrl, whenNear } from "./util.js";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// One tile of film grain, drawn once and shared by every grainy surface.
const grain = grainDataUrl(160);
document.querySelectorAll(".menu-grain, .city-grain").forEach((el) => {
  el.style.backgroundImage = `url(${grain})`;
});

// Links shared before the redesign still land on the right section.
{
  const ALIASES = { services: "initiatives", process: "framework", recognition: "impact" };
  const alias = ALIASES[location.hash.slice(1)];
  if (alias) {
    history.replaceState(null, "", `#${alias}`);
    document.getElementById(alias)?.scrollIntoView();
  }
}

initNav();
initMenu();
const stage = initStage({ reducedMotion });
const terminal = initTerminalStatus({ onToggle: (on) => toggleMachine(on) });
initOrder();

/* Hairlines draw themselves in as they enter; the verticals unroll once the copy is reached. */
{
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        e.target.classList.add("in");
        io.unobserve(e.target);
      }
    },
    { rootMargin: "0px 0px -12% 0px", threshold: 0.01 }
  );
  document.querySelectorAll("[data-line]").forEach((el) => io.observe(el));
  const vr = document.querySelector(".vrules");
  const vio = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    vr.classList.add("in");
    vio.disconnect();
  });
  vio.observe(document.querySelector("main"));
}

/* Each initiative card can send the visitor up to its screen in the lobby. */
document.querySelectorAll(".screen-link").forEach((btn) => {
  btn.addEventListener("click", () => stage.showScreen(Number(btn.dataset.screen)));
});

/* Marginalia drift at their own rate against the copy. */
if (!reducedMotion) {
  const items = [...document.querySelectorAll(".ill")].map((el) => {
    const it = { el, speed: Number(el.dataset.speed || 0.16), last: null, live: false };
    new IntersectionObserver(([e]) => (it.live = e.isIntersecting), { rootMargin: "25% 0px" }).observe(el);
    return it;
  });
  let queued = false;
  const frame = () => {
    queued = false;
    const mid = innerHeight / 2;
    for (const it of items) {
      if (!it.live) continue;
      const r = it.el.getBoundingClientRect();
      const v = Math.round((r.top + r.height / 2 - mid) * it.speed * 10) / 10;
      if (v !== it.last) {
        it.last = v;
        it.el.style.transform = `translate3d(0,${v}px,0)`;
      }
    }
  };
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(frame); } }, { passive: true });
  frame();
}

/* VHS grain and head-switching over the whole page. */
import("./effects/vhs.js").then(({ mountVHS }) => mountVHS(document.getElementById("vhs"), { reducedMotion }));

/* Copy below the formation line dissolves into grains and assembles as it scrolls up. */
let particles = null;
if (!reducedMotion) {
  import("./effects/particles.js").then(({ mountParticles }) => {
    particles = mountParticles(document.getElementById("ps"), "[data-ps]");
  });
}

/* Generative covers for the outcome cards, started as they come near. */
whenNear(document.querySelector(".masonry"), () =>
  import("./art.js").then(({ mountArt }) => document.querySelectorAll("canvas[data-art]").forEach((c) => mountArt(c, { reducedMotion })))
);

/* Kuala Lumpur after dark, behind the footer. */
whenNear(document.querySelector("footer"), () =>
  import("./city.js")
    .then(({ mountCity }) => mountCity(document.getElementById("city"), { reducedMotion }))
    .then(() => document.querySelector("footer .city").classList.add("ready"))
    .catch((error) => console.warn("Footer city unavailable.", error))
);

/* The machine-readable view. */
let machine = null;
async function toggleMachine(on) {
  const root = document.getElementById("machine");
  const term = document.getElementById("term");
  if (on) {
    const { mountMachine } = await import("./effects/machine.js");
    root.hidden = false;
    document.body.classList.add("machine");
    machine = mountMachine(root, { reducedMotion });
    document.getElementById("machine-close").focus();
  } else {
    machine?.destroy();
    machine = null;
    root.hidden = true;
    document.body.classList.remove("machine");
    term.focus();
  }
  term.setAttribute("aria-pressed", String(on));
  terminal.mode(on);
  stage.pause(on);
  particles?.pause(on);
}
document.getElementById("machine-close").addEventListener("click", () => toggleMachine(false));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.body.classList.contains("machine")) toggleMachine(false);
});
