/*
 * Build-time renderer for the homepage. index.html carries <!-- render:name -->
 * markers; vite.config.js swaps each one for the block below, so the page
 * ships as plain static HTML (crawlable, readable without JavaScript) while
 * the copy lives once, in content.js.
 */
import { INITIATIVES, LAB, OUTCOMES, READINGS, STEPS } from "./content.js";
import { BREWS, SETTINGS, TIMINGS } from "../lib/coffee.js";

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const pad = (n) => String(n).padStart(2, "0");

export const CORNERS =
  '<i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i>';

const ARROW =
  '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m11.1 14.3 4.3-4.3-4.3-4.3H13l4.3 4.3-4.3 4.3h-1.9ZM2.5 10.8V9.2h13.8v1.6H2.5Z"/></svg>';

function readings() {
  return READINGS.map(
    (r, i) => `
      <div class="cell with-dots" data-reading="${i}">
        <div class="lines with-diagonal-lines" aria-hidden="true"></div>
        <span class="idx">R-${pad(i + 1)}</span>
        <span class="val" data-ps>${esc(r.value)}</span>
        <span class="lbl">${esc(r.label)}</span>
      </div>`
  ).join("");
}

function initiatives() {
  return INITIATIVES.map(
    (item, i) => `
      <article class="cap framed" id="initiative-${pad(i + 1)}">${CORNERS}
        <p class="cap-idx"><span>${pad(i + 1)} / ${pad(INITIATIVES.length)}</span><button class="screen-link" type="button" data-screen="${i}" aria-label="Watch ${esc(item.title)} on lobby screen ${pad(i + 1)}">&#9656; Screen ${pad(i + 1)}</button></p>
        <h3 class="f-h4" data-ps>${esc(item.title)}</h3>
        <p class="f-p cap-desc" data-ps>${esc(item.description)}</p>
        <div class="tags">${item.tags.map((t) => `<span>${esc(t)}</span>`).join("")}</div>
      </article>`
  ).join("");
}

function steps() {
  return STEPS.map(
    (step, i) => `
      <li class="step framed">${CORNERS}
        <p class="cmd"><span class="ps1">$</span> ${esc(step.command)}<span class="caret" aria-hidden="true"></span></p>
        <span class="num" aria-hidden="true">${pad(i + 1)}</span>
        <h3 class="f-h3" data-ps>${esc(step.title)}</h3>
        <p class="f-p step-desc" data-ps>${esc(step.description)}</p>
        <i class="wire" aria-hidden="true"><b></b></i>
      </li>`
  ).join("");
}

function outcomes() {
  return OUTCOMES.map(
    (o) => `
      <article class="card">
        <div class="shot" style="aspect-ratio:${o.ratio}"><canvas data-art="${o.art}" aria-hidden="true"></canvas><span class="shot-tag">${esc(o.sector)}</span></div>
        <div class="meta framed">${CORNERS}
          <p class="cats">${esc(o.kind)}</p>
          <h3 class="f-h2" data-ps>${esc(o.value)}</h3>
          <p class="desc" data-ps>${esc(o.description)}</p>
          <a class="go f-p" href="#coffee"><span class="actionable">Talk about yours</span>${ARROW}</a>
        </div>
      </article>`
  ).join("");
}

function brews() {
  return BREWS.map(
    (b, i) => `
      <label class="brew">
        <input type="radio" name="brew" value="${b.id}"${i === 0 ? " checked" : ""}>
        <span class="brew-mark" aria-hidden="true"></span>
        <span class="brew-body">
          <span class="brew-head"><span class="brew-name">${esc(b.name)}</span><span class="brew-dots" aria-hidden="true"></span><span class="brew-stage">${esc(b.stage)}</span></span>
          <span class="brew-desc">${esc(b.description)}</span>
          <span class="brew-strength"><span class="sr-only">Commitment: ${b.strength} of 4, </span><span class="bars" aria-hidden="true">${[1, 2, 3, 4]
            .map((n) => `<i${n <= b.strength ? ' class="on"' : ""}></i>`)
            .join("")}</span>${esc(b.serving)}</span>
        </span>
      </label>`
  ).join("");
}

const choices = (name, options) =>
  options
    .map(
      (o, i) => `<label class="seg"><input type="radio" name="${name}" value="${o.id}"${i === 0 ? " checked" : ""}><span>${esc(o.label)}</span></label>`
    )
    .join("");

function lab() {
  return LAB.map(
    (item) => `<a class="key ember-sm" href="${item.href}"><span class="lbl">${esc(item.name)}</span><span class="note">${esc(item.note)}</span></a>`
  ).join("");
}

const BLOCKS = {
  readings,
  initiatives,
  steps,
  outcomes,
  brews,
  settings: () => choices("setting", SETTINGS),
  timings: () => choices("timing", TIMINGS),
  lab,
  year: () => String(new Date().getFullYear()),
  corners: () => CORNERS,
};

/** Replace every <!-- render:name --> marker in the page. */
export function renderHome(html) {
  return html.replace(/<!--\s*render:([a-z]+)\s*-->/g, (match, name) => {
    const block = BLOCKS[name];
    if (!block) throw new Error(`index.html asks for an unknown block: ${name}`);
    return block();
  });
}
