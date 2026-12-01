/* The floating header: its hover light, the active section, the terminal chip and the full menu. */

export function initNav() {
  const bar = document.querySelector("#topnav .bar");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // A flashlight follows the pointer across the bar, one style write per frame at most.
  if (!reduced) {
    let px = 0;
    let py = 0;
    let queued = false;
    const apply = () => {
      queued = false;
      bar.style.setProperty("--mx", `${px.toFixed(1)}px`);
      bar.style.setProperty("--my", `${py.toFixed(1)}px`);
    };
    bar.addEventListener(
      "pointermove",
      (e) => {
        const r = bar.getBoundingClientRect();
        px = e.clientX - r.left;
        py = e.clientY - r.top;
        if (!queued) {
          queued = true;
          requestAnimationFrame(apply);
        }
      },
      { passive: true }
    );
    bar.addEventListener("pointerenter", () => bar.style.setProperty("--lit", "1"));
    bar.addEventListener("pointerleave", () => bar.style.setProperty("--lit", "0"));
  }

  // Light the link for the section under the reading line.
  const links = [...document.querySelectorAll("#topnav [data-nav]")];
  const sections = links.map((a) => document.getElementById(a.dataset.nav)).filter(Boolean);
  let current = null;
  const update = () => {
    const line = innerHeight * 0.4;
    let id = "top";
    if (scrollY > innerHeight * 0.6) {
      for (const s of sections) if (s.getBoundingClientRect().top < line) id = s.id;
    }
    if (id === current) return;
    current = id;
    for (const a of links) a.classList.toggle("active", a.dataset.nav === id);
  };
  let queued = false;
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; update(); }); } }, { passive: true });
  addEventListener("resize", update, { passive: true });
  update();
}

const STATUS = ["online", "brewing espresso", "auditing ops", "idle", "3 agents running", "online"];

/** The `agent@bolt ~ $` chip: types out a status every few seconds and opens the machine view. */
export function initTerminalStatus({ onToggle }) {
  const term = document.getElementById("term");
  const txt = term.querySelector(".txt");
  let index = 0;
  let typing = null;
  let machine = false;

  const type = (str) => {
    clearInterval(typing);
    let k = 0;
    typing = setInterval(() => {
      txt.textContent = str.slice(0, ++k);
      if (k >= str.length) clearInterval(typing);
    }, 28);
  };

  setInterval(() => {
    if (machine || document.hidden) return;
    index = (index + 1) % STATUS.length;
    type(STATUS[index]);
  }, 4200);

  term.addEventListener("click", () => onToggle(!machine));

  return {
    /** Reflect whether the machine view is open. */
    mode(on) {
      machine = on;
      type(on ? "machine view · esc" : STATUS[index]);
    },
  };
}

export function initMenu() {
  const burger = document.querySelector("#topnav .burger");
  const menu = document.getElementById("menu");
  const tilt = menu.querySelector(".menu-tilt");
  const close = menu.querySelector(".menu-close");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let hideTimer = 0;

  const focusables = () => [...menu.querySelectorAll("a[href], button")];

  const set = (open) => {
    clearTimeout(hideTimer);
    if (open) {
      menu.hidden = false;
      requestAnimationFrame(() => menu.classList.add("open"));
      focusables()[1]?.focus({ preventScroll: true });
    } else {
      menu.classList.remove("open");
      hideTimer = setTimeout(() => (menu.hidden = true), 450);
    }
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Close the menu" : "Open the menu");
    document.body.classList.toggle("menu-open", open);
  };

  burger.addEventListener("click", () => set(burger.getAttribute("aria-expanded") !== "true"));
  close.addEventListener("click", () => {
    set(false);
    burger.focus();
  });
  menu.addEventListener("click", (e) => {
    if (e.target.closest("a")) set(false);
  });
  document.addEventListener("keydown", (e) => {
    if (menu.hidden || !menu.classList.contains("open")) return;
    if (e.key === "Escape") {
      set(false);
      burger.focus();
    } else if (e.key === "Tab") {
      // keep focus inside the open menu
      const f = focusables();
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // The card leans toward the pointer and catches a glare where it points.
  if (!reduced) {
    menu.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const nx = e.clientX / innerWidth - 0.5;
      const ny = e.clientY / innerHeight - 0.5;
      menu.classList.add("tracking");
      tilt.style.setProperty("--ry", `${(nx * 10).toFixed(2)}deg`);
      tilt.style.setProperty("--rx", `${(-ny * 8).toFixed(2)}deg`);
      tilt.style.setProperty("--gx", `${(50 + nx * 120).toFixed(1)}%`);
      tilt.style.setProperty("--gy", `${(30 + ny * 120).toFixed(1)}%`);
    });
    menu.addEventListener("pointerleave", () => {
      menu.classList.remove("tracking");
      tilt.style.setProperty("--rx", "0deg");
      tilt.style.setProperty("--ry", "0deg");
    });
  }
}
