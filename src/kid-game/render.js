/*
 * Build-time renderer for kid-game/index.html. The page carries
 * <!-- render:name --> markers; vite.config.js swaps each one for the block
 * below, so the catalog ships as static HTML (crawlable, and the whole page
 * when WebGL is missing) while the games live once, in games.js.
 */
import { GAMES, gameHref, pad, thumbSrc } from "./games.js";

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const PLAY = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.6v8.8L10.2 6z"/></svg>';

const NUMBER_WORDS = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];

/** The catalog shown without WebGL: one cloth-bound card per game. */
function catalog() {
  return GAMES.map(
    (g, i) => `
          <li>
            <a class="cbook" href="${gameHref(g)}" style="--cloth:${g.palette.cloth};--foil:${g.palette.foil}">
              <img class="cbook__shot" src="${thumbSrc(g)}" alt="${esc(g.thumbAlt)}" width="960" height="600" loading="lazy" />
              <span class="cbook__no">No. ${pad(i + 1)} · Ages ${esc(g.ages)}</span>
              <strong class="cbook__title">${esc(g.title)}${g.sub ? ` <span lang="zh">${esc(g.sub)}</span>` : ""}</strong>
              <span class="cbook__note">${esc(g.blurb)}</span>
              <span class="cbook__meta">${g.learns.map(esc).join(" · ")}</span>
              <span class="cbook__play">Play ${PLAY}</span>
            </a>
          </li>`
  ).join("");
}

const BLOCKS = {
  catalog,
  count: () => NUMBER_WORDS[GAMES.length] ?? String(GAMES.length),
  total: () => pad(GAMES.length),
  year: () => String(new Date().getFullYear()),
};

/** Replace every <!-- render:name --> marker in the page. */
export function renderKidGames(html) {
  return html.replace(/<!--\s*render:([a-z]+)\s*-->/g, (match, name) => {
    const block = BLOCKS[name];
    if (!block) throw new Error(`kid-game/index.html asks for an unknown block: ${name}`);
    return block();
  });
}
