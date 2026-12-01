/*
 * Everything the shelf draws on canvas: each book's cover, spine, back and
 * pages, and the shared wood, cloth, page-edge and shadow textures.
 *
 * A cover is painted twice from the same drawing code: once in colour, and
 * once as a small "surface" map that three.js reads for roughness (green) and
 * metalness (blue), so the foil catches the light and the cloth does not.
 */
import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace } from "three";
import { pad } from "../games.js";
import { MOTIFS } from "./motifs.js";
import { SANS, SERIF } from "./type.js";

const BOLT = new Path2D(
  "M349.4 44.6c5.9-13.7 1.5-29.7-10.6-38.5s-28.6-8-39.9 1.8l-256 224c-10 8.8-13.6 22.9-8.9 35.3S50.7 288 64 288H175.5L98.6 467.4c-5.9 13.7-1.5 29.7 10.6 38.5s28.6 8 39.9-1.8l256-224c10-8.8 13.6-22.9 8.9-35.3s-16.6-20.7-30-20.7H272.5L349.4 44.6z"
);

const PAPER = "#f6f0e4";
const PAPER_INK = "#2b231c";

let anisotropy = 4;

/** The renderer's anisotropy, for every texture made after this. */
export function setAnisotropy(value) {
  anisotropy = value;
}

function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  return c;
}

function texture(source, { color = true, mirror = false, repeat = null } = {}) {
  let image = source;
  if (mirror) {
    // A page seen from its back has its hinge on the right: flip the painting
    // itself (not the UVs), so nothing wraps round at the hinge.
    image = canvas(source.width, source.height);
    const ctx = image.getContext("2d");
    ctx.translate(source.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(source, 0, 0);
  }
  const t = new CanvasTexture(image);
  t.colorSpace = color ? SRGBColorSpace : NoColorSpace;
  t.anisotropy = anisotropy;
  if (repeat) {
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/* ------------------------------------------------------------------ */
/* Colour helpers                                                       */
/* ------------------------------------------------------------------ */

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mix(a, b, t) {
  const x = rgb(a);
  const y = rgb(b);
  const c = x.map((v, i) => Math.round(v + (y[i] - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

function luminance(hex) {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/* ------------------------------------------------------------------ */
/* Shared tiles                                                         */
/* ------------------------------------------------------------------ */

let noiseTile = null;

/** Monochrome grain, laid over cloth and paper at a low alpha. */
function noise() {
  if (noiseTile) return noiseTile;
  const c = canvas(192, 192);
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(c.width, c.height);
  const random = seeded(7);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.round(random() * 255);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  noiseTile = c;
  return c;
}

function grain(ctx, w, h, alpha, scale = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = "overlay";
  const pattern = ctx.createPattern(noise(), "repeat");
  pattern.setTransform(new DOMMatrix().scale(scale));
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Book cloth: a fine woven bump, tiled over every binding. */
export function weaveTexture() {
  const size = 128;
  const c = canvas(size, size);
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(size, size);
  const random = seeded(31);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const warp = Math.sin((x / size) * Math.PI * 2 * 32);
      const weft = Math.sin((y / size) * Math.PI * 2 * 32);
      const over = (Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? warp : weft;
      const v = 128 + over * 46 + (random() - 0.5) * 40;
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.max(0, Math.min(255, v));
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return texture(c, { color: false, repeat: [14, 20] });
}

/** Walnut for the shelf: long grain along x. */
export function woodTexture() {
  const c = canvas(2048, 256);
  const ctx = c.getContext("2d");
  const random = seeded(2026);
  const base = ctx.createLinearGradient(0, 0, 0, c.height);
  base.addColorStop(0, "#6a4330");
  base.addColorStop(0.5, "#5a3726");
  base.addColorStop(1, "#4a2c1f");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 180; i += 1) {
    const y = random() * c.height;
    const amp = 1 + random() * 6;
    const freq = 0.002 + random() * 0.006;
    const phase = random() * 10;
    const dark = random() > 0.35;
    ctx.strokeStyle = dark ? `rgba(28, 14, 8, ${0.08 + random() * 0.22})` : `rgba(255, 214, 170, ${0.04 + random() * 0.08})`;
    ctx.lineWidth = 0.6 + random() * 2.6;
    ctx.beginPath();
    for (let x = -10; x <= c.width + 10; x += 16) {
      const yy = y + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 3.1 + phase) * amp * 0.3;
      if (x < 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  grain(ctx, c.width, c.height, 0.16);
  return texture(c, { repeat: [3, 1] });
}

/** The cut edges of the page block: thin lines, one per leaf. */
export function edgeTextures() {
  const make = (vertical) => {
    const c = canvas(vertical ? 256 : 16, vertical ? 16 : 256);
    const ctx = c.getContext("2d");
    const random = seeded(vertical ? 5 : 9);
    ctx.fillStyle = "#efe7d7";
    ctx.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 256; i += 1) {
      const shade = 200 + Math.round(random() * 40);
      ctx.fillStyle = `rgba(${shade - 16}, ${shade - 26}, ${shade - 44}, ${0.25 + random() * 0.45})`;
      if (vertical) ctx.fillRect(i, 0, 1, c.height);
      else ctx.fillRect(0, i, c.width, 1);
    }
    return texture(c);
  };
  return { fore: make(true), top: make(false) };
}

/** A soft round shadow, for where a book meets the shelf. */
export function blobTexture() {
  const c = canvas(128, 128);
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(0,0,0,0.85)");
  g.addColorStop(0.45, "rgba(0,0,0,0.45)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return texture(c);
}

/** Light on the wall: a grey multiplier, brightest where the lamp is. */
export function wallLightTexture() {
  const c = canvas(1024, 512);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "rgb(226, 226, 226)";
  ctx.fillRect(0, 0, c.width, c.height);
  const pool = ctx.createRadialGradient(470, 300, 20, 470, 300, 640);
  pool.addColorStop(0, "rgba(255,255,255,1)");
  pool.addColorStop(0.55, "rgba(255,255,255,0.55)");
  pool.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, c.width, c.height);
  // A soft shaft from a window high on the right.
  ctx.save();
  ctx.translate(800, -40);
  ctx.rotate(0.5);
  const shaft = ctx.createLinearGradient(-120, 0, 120, 0);
  shaft.addColorStop(0, "rgba(255,255,255,0)");
  shaft.addColorStop(0.5, "rgba(255,255,255,0.22)");
  shaft.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = shaft;
  ctx.fillRect(-120, 0, 240, 900);
  ctx.restore();
  grain(ctx, c.width, c.height, 0.05, 2);
  return texture(c);
}

/* ------------------------------------------------------------------ */
/* Text helpers                                                         */
/* ------------------------------------------------------------------ */

/** Uppercase with tracking, which canvas cannot do everywhere yet. */
function tracked(ctx, text, x, y, size, { weight = 600, tracking = 0.16, align = "left", family = SANS } = {}) {
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  const chars = [...text.toUpperCase()];
  const gap = size * tracking;
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, w) => a + w, 0) + gap * (chars.length - 1);
  let cx = align === "center" ? x - total / 2 : align === "right" ? x - total : x;
  chars.forEach((ch, i) => {
    ctx.fillText(ch, cx, y);
    cx += widths[i] + gap;
  });
  return total;
}

function wrap(ctx, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** The largest size (down to `min`) at which `text` wraps into `maxLines` within `maxWidth`. */
/** Two lines as even as the words allow, so a title never leaves one word hanging. */
function balance(ctx, lines) {
  if (lines.length !== 2) return lines;
  const words = lines.join(" ").split(" ");
  let best = lines;
  let bestWidth = Infinity;
  for (let i = 1; i < words.length; i += 1) {
    const pair = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const width = Math.max(...pair.map((l) => ctx.measureText(l).width));
    if (width < bestWidth) {
      best = pair;
      bestWidth = width;
    }
  }
  return best;
}

function fitLines(ctx, text, { size, min, maxWidth, maxLines, weight = 500, family = SERIF }) {
  for (let s = size; s >= min; s -= 2) {
    ctx.font = `${weight} ${s}px ${family}`;
    const lines = wrap(ctx, text, maxWidth);
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxWidth)) return { size: s, lines: balance(ctx, lines) };
  }
  ctx.font = `${weight} ${min}px ${family}`;
  return { size: min, lines: wrap(ctx, text, maxWidth) };
}

function bolt(ctx, x, y, height) {
  const s = height / 512;
  ctx.save();
  ctx.translate(x - 224 * s, y - 256 * s);
  ctx.scale(s, s);
  ctx.fill(BOLT);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* The brush: one drawing, two passes                                   */
/* ------------------------------------------------------------------ */

const FINISH = {
  cloth: "rgb(0, 236, 0)",
  paper: "rgb(0, 214, 0)",
  foil: "rgb(0, 104, 128)",
  gloss: "rgb(0, 120, 0)",
};

function makeBrush(ctx, game, mode, px = 1) {
  const pal = game.palette;
  // A dark "foil" is printed ink, not metal.
  const foilFinish = luminance(pal.foil) < 0.18 ? FINISH.gloss : FINISH.foil;
  const pick = (kind) => {
    if (mode === "surface") return kind === "foil" ? foilFinish : kind === "cloth" ? FINISH.cloth : FINISH.paper;
    if (kind === "cloth") return pal.cloth;
    if (kind === "foil") return pal.foil;
    if (typeof kind === "number") return pal.art[kind];
    return kind;
  };
  return {
    fill(kind) {
      ctx.fillStyle = pick(kind);
    },
    stroke(kind) {
      ctx.strokeStyle = pick(kind);
    },
    /** Lift the next layers off the page: a drop shadow, in colour only. */
    lift(level = 1) {
      if (mode !== "color") return;
      ctx.shadowColor = `rgba(20, 10, 5, ${0.18 + level * 0.07})`;
      ctx.shadowBlur = (6 + level * 7) * px;
      ctx.shadowOffsetX = 1.5 * level * px;
      ctx.shadowOffsetY = (2 + level * 3) * px;
    },
    flat() {
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
    },
  };
}

/** Draw a game's motif centred at (cx, cy), `unit` pixels to one motif unit. */
function drawMotif(ctx, game, brush, cx, cy, unit) {
  const motif = MOTIFS[game.motif];
  if (!motif) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(unit, unit);
  motif(ctx, brush);
  ctx.restore();
  brush.flat();
}

/* ------------------------------------------------------------------ */
/* The cover                                                            */
/* ------------------------------------------------------------------ */

function drawCover(ctx, game, index, W, H, mode) {
  const s = W / 1024;
  const brush = makeBrush(ctx, game, mode, s);

  brush.fill("cloth");
  ctx.fillRect(0, 0, W, H);

  if (mode === "color") {
    grain(ctx, W, H, 0.22, s * 1.5);
    const light = ctx.createLinearGradient(0, 0, W, H);
    light.addColorStop(0, "rgba(255,255,255,0.07)");
    light.addColorStop(0.6, "rgba(255,255,255,0)");
    light.addColorStop(1, "rgba(0,0,0,0.12)");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, W, H);
    // The joint where the cover folds at the spine.
    ctx.fillStyle = "rgba(0,0,0,0.2)";
    ctx.fillRect(40 * s, 0, 7 * s, H);
    ctx.fillStyle = "rgba(255,255,255,0.09)";
    ctx.fillRect(47 * s, 0, 3 * s, H);
  }

  const left = 100 * s;
  const right = W - 64 * s;

  brush.fill("foil");
  ctx.globalAlpha = mode === "color" ? 0.86 : 1;
  tracked(ctx, `Kid Games · No. ${pad(index + 1)}`, left, 96 * s, 21 * s, { tracking: 0.2 });
  ctx.globalAlpha = 1;

  // Bottom block, laid out upwards from the ages line.
  const agesY = H - 92 * s;
  const subY = game.sub ? agesY - 64 * s : agesY;
  // Dark ink on a light cloth reads thinner than light foil on a dark one.
  const weight = luminance(game.palette.foil) < 0.18 ? 620 : 500;
  const fit = fitLines(ctx, game.title, { size: 112 * s, min: 70 * s, maxWidth: right - left, maxLines: 2, weight });
  const lineHeight = fit.size * 0.98;
  const lastBaseline = subY - (game.sub ? 64 : 66) * s;
  const firstBaseline = lastBaseline - (fit.lines.length - 1) * lineHeight;
  const titleTop = firstBaseline - fit.size * 0.8;

  // The picture fills what is left between the top line and the title.
  const artTop = 140 * s;
  const artBottom = titleTop - 44 * s;
  const unit = Math.min((right - left) / 104, (artBottom - artTop) / 118);
  drawMotif(ctx, game, brush, (left + right) / 2 + 4 * s, (artTop + artBottom) / 2, unit);

  brush.fill("foil");
  ctx.font = `${weight} ${fit.size}px ${SERIF}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  fit.lines.forEach((line, i) => ctx.fillText(line, left - 4 * s, firstBaseline + i * lineHeight));
  if (game.sub) {
    ctx.font = `500 ${40 * s}px ${SANS}`;
    ctx.fillText(game.sub, left, subY);
  }
  ctx.globalAlpha = mode === "color" ? 0.86 : 1;
  tracked(ctx, `Ages ${game.ages}`, left, agesY, 21 * s, { tracking: 0.2 });
  ctx.globalAlpha = 1;
  bolt(ctx, right - 6 * s, agesY - 9 * s, 30 * s);

  if (mode === "color") {
    // Wear: the corners and edges rub lighter.
    const edge = ctx.createLinearGradient(0, 0, 0, H);
    edge.addColorStop(0, "rgba(255,255,255,0.08)");
    edge.addColorStop(0.03, "rgba(255,255,255,0)");
    edge.addColorStop(0.97, "rgba(255,255,255,0)");
    edge.addColorStop(1, "rgba(255,255,255,0.07)");
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, W, H);
  }
}

/** The front cover: colour map plus its roughness/metalness map. */
export function paintCover(game, index, width = 1024) {
  const { w, h } = game.size;
  const W = width;
  const H = Math.round((width * h) / w);
  const color = canvas(W, H);
  drawCover(color.getContext("2d"), game, index, W, H, "color");
  const surface = canvas(W / 4, H / 4);
  const sctx = surface.getContext("2d");
  sctx.scale(surface.width / W, surface.height / H);
  drawCover(sctx, game, index, W, H, "surface");
  return { map: texture(color), surface: texture(surface, { color: false }) };
}

/** The spine, wrapped from the back board round to the front. */
export function paintSpine(game, index) {
  const { h, d } = game.size;
  const W = 256;
  const H = Math.round((W * h) / (d * 1.14));
  const c = canvas(W, H);
  const ctx = c.getContext("2d");
  const pal = game.palette;
  ctx.fillStyle = pal.cloth;
  ctx.fillRect(0, 0, W, H);
  grain(ctx, W, H, 0.22, 1.5);

  ctx.fillStyle = pal.foil;
  // Bands across the round of the spine only, not where it turns into the boards.
  for (const y of [74, 86, H - 86, H - 74]) ctx.fillRect(70, y, W - 140, 3);
  tracked(ctx, `No. ${pad(index + 1)}`, W / 2, 150, 22, { align: "center", tracking: 0.18 });
  bolt(ctx, W / 2, H - 150, 34);

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(Math.PI / 2);
  const room = H - 420;
  let size = 84;
  ctx.font = `500 ${size}px ${SERIF}`;
  while (ctx.measureText(game.title).width > room && size > 40) {
    size -= 2;
    ctx.font = `500 ${size}px ${SERIF}`;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(game.title, 0, 4);
  ctx.restore();
  return texture(c);
}

/** The back board: the game's blurb and the maker's mark. */
export function paintBack(game) {
  const { w, h } = game.size;
  const W = 512;
  const H = Math.round((W * h) / w);
  const c = canvas(W, H);
  const ctx = c.getContext("2d");
  const pal = game.palette;
  ctx.fillStyle = pal.cloth;
  ctx.fillRect(0, 0, W, H);
  grain(ctx, W, H, 0.22, 0.75);
  ctx.fillStyle = pal.foil;
  ctx.font = `400 25px ${SERIF}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const lines = wrap(ctx, game.blurb, W - 150);
  const top = H * 0.42 - (lines.length * 36) / 2;
  lines.forEach((line, i) => ctx.fillText(line, W / 2, top + i * 36));
  bolt(ctx, W / 2, H - 150, 34);
  tracked(ctx, "Bolt Interactive", W / 2, H - 96, 13, { align: "center", tracking: 0.24 });
  return texture(c);
}

/* ------------------------------------------------------------------ */
/* Pages                                                                */
/* ------------------------------------------------------------------ */

function paper(ctx, W, H, gutter, tint = PAPER) {
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, W, H);
  grain(ctx, W, H, 0.1, 1);
  // Pages darken into the gutter, where they curve into the binding.
  const g = gutter === "left" ? ctx.createLinearGradient(0, 0, W * 0.16, 0) : ctx.createLinearGradient(W, 0, W * 0.84, 0);
  g.addColorStop(0, "rgba(70, 50, 30, 0.2)");
  g.addColorStop(1, "rgba(70, 50, 30, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function folio(ctx, W, H, n, side) {
  ctx.fillStyle = "rgba(43, 35, 28, 0.55)";
  tracked(ctx, String(n), side === "left" ? W * 0.1 : W * 0.9, H - W * 0.07, W * 0.024, { align: side === "left" ? "left" : "right" });
}

function plate(ctx, image, x, y, w, h, tint) {
  ctx.save();
  ctx.shadowColor = "rgba(40, 25, 10, 0.25)";
  ctx.shadowBlur = w * 0.03;
  ctx.shadowOffsetY = w * 0.012;
  ctx.fillStyle = "#fffdf8";
  ctx.fillRect(x - w * 0.025, y - w * 0.025, w * 1.05, h + w * 0.05);
  ctx.restore();
  if (image) {
    const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
    const sw = w / scale;
    const sh = h / scale;
    ctx.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
  } else {
    ctx.fillStyle = tint;
    ctx.fillRect(x, y, w, h);
  }
  ctx.strokeStyle = "rgba(43, 35, 28, 0.35)";
  ctx.lineWidth = Math.max(1, w * 0.002);
  ctx.strokeRect(x, y, w, h);
}

/**
 * The inside of one book, made when it is first opened:
 *   endpaper   inside the front cover (left of the first spread)
 *   title      first leaf, front       how    first leaf, back
 *   practise   second leaf, front      ready  second leaf, back
 *   play       the last page, under both leaves
 * `image` is the game's screenshot, or null until it has loaded.
 */
export function paintPages(game, index, image, { width = 768, turnIn = { outer: 0, edge: 0 } } = {}) {
  const { w, h } = game.size;
  const W = width;
  const H = Math.round((W * h) / w);
  const pal = game.palette;
  const brush = (ctx) => makeBrush(ctx, game, "color", W / 1024);
  const margin = W * 0.12;
  const inner = W * 0.1;

  const page = (gutter, draw) => {
    const c = canvas(W, H);
    const ctx = c.getContext("2d");
    paper(ctx, W, H, gutter);
    draw(ctx, gutter === "left" ? margin + inner * 0.2 : margin, gutter === "left" ? W - margin : W - margin - inner * 0.2);
    return c;
  };

  const kicker = (ctx, x, y, text, align = "left") => {
    ctx.fillStyle = pal.cloth;
    tracked(ctx, text, x, y, W * 0.022, { align, tracking: 0.2 });
  };

  const endpaper = (() => {
    const c = canvas(W, H);
    const ctx = c.getContext("2d");
    paper(ctx, W, H, "right", mix(pal.cloth, "#fbf6ec", 0.86));
    // Endpapers: the motif's colours as a scatter of dots and stars.
    const random = seeded(hashSeed(game.slug));
    const step = W / 7;
    for (let y = step / 2; y < H; y += step) {
      for (let x = step / 2; x < W; x += step) {
        const jx = x + (random() - 0.5) * step * 0.5 + ((y / step) % 2 ? step / 2 : 0);
        const jy = y + (random() - 0.5) * step * 0.5;
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = random() > 0.5 ? pal.cloth : pal.art[1 + Math.floor(random() * 3)];
        ctx.beginPath();
        if (random() > 0.6) {
          const r = step * 0.09;
          for (let i = 0; i < 8; i += 1) {
            const a = -Math.PI / 2 + (i * Math.PI) / 4;
            const rr = i % 2 ? r * 0.35 : r;
            if (i) ctx.lineTo(jx + Math.cos(a) * rr, jy + Math.sin(a) * rr);
            else ctx.moveTo(jx + Math.cos(a) * rr, jy + Math.sin(a) * rr);
          }
        } else ctx.arc(jx, jy, step * (0.03 + random() * 0.04), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // A bookplate for a name.
    const bw = W * 0.62;
    const bh = H * 0.27;
    const bx = (W - bw) / 2 - W * 0.02;
    const by = H * 0.38;
    ctx.save();
    ctx.shadowColor = "rgba(40,25,10,0.18)";
    ctx.shadowBlur = W * 0.02;
    ctx.shadowOffsetY = W * 0.008;
    ctx.fillStyle = "#fffaf1";
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, W * 0.02);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = pal.cloth;
    ctx.lineWidth = W * 0.004;
    ctx.beginPath();
    ctx.roundRect(bx + W * 0.018, by + W * 0.018, bw - W * 0.036, bh - W * 0.036, W * 0.012);
    ctx.stroke();
    kicker(ctx, bx + bw / 2, by + bh * 0.3, "This game belongs to", "center");
    ctx.strokeStyle = "rgba(43,35,28,0.4)";
    ctx.lineWidth = Math.max(1, W * 0.002);
    ctx.beginPath();
    ctx.moveTo(bx + bw * 0.16, by + bh * 0.68);
    ctx.lineTo(bx + bw * 0.84, by + bh * 0.68);
    ctx.stroke();
    ctx.fillStyle = pal.cloth;
    bolt(ctx, bx + bw / 2, by + bh * 0.84, W * 0.03);
    // The cloth turned over the board's three outer edges, most of it under the first leaf.
    const outer = Math.round(turnIn.outer * W * 0.8);
    const edge = Math.round(turnIn.edge * H * 0.8);
    ctx.fillStyle = pal.cloth;
    ctx.fillRect(0, 0, outer, H);
    ctx.fillRect(0, 0, W, edge);
    ctx.fillRect(0, H - edge, W, edge);
    grain(ctx, W, H, 0.12, 1);
    ctx.fillStyle = "rgba(0,0,0,0.12)";
    ctx.fillRect(outer, edge, 2, H - edge * 2);
    ctx.fillRect(outer, edge, W - outer, 2);
    ctx.fillRect(outer, H - edge - 2, W - outer, 2);
    return c;
  })();

  const title = page("left", (ctx, x0, x1) => {
    kicker(ctx, x0, H * 0.1, `Kid Games · No. ${pad(index + 1)}`);
    ctx.fillStyle = "rgba(43,35,28,0.25)";
    ctx.fillRect(x0, H * 0.12, x1 - x0, Math.max(1, W * 0.002));
    const fit = fitLines(ctx, game.title, { size: W * 0.11, min: W * 0.07, maxWidth: x1 - x0, maxLines: 2 });
    ctx.fillStyle = PAPER_INK;
    ctx.font = `500 ${fit.size}px ${SERIF}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    let y = H * 0.2 + fit.size * 0.6;
    fit.lines.forEach((line) => {
      ctx.fillText(line, x0 - W * 0.004, y);
      y += fit.size;
    });
    if (game.sub) {
      ctx.font = `500 ${W * 0.042}px ${SANS}`;
      ctx.fillStyle = "rgba(43,35,28,0.7)";
      ctx.fillText(game.sub, x0, y - fit.size * 0.2 + W * 0.02);
      y += W * 0.05;
    }
    const pw = x1 - x0;
    const ph = (pw * 10) / 16;
    const py = Math.max(y + W * 0.02, H * 0.44);
    plate(ctx, image, x0, py, pw, ph, mix(pal.cloth, PAPER, 0.7));
    ctx.fillStyle = "rgba(43,35,28,0.6)";
    tracked(ctx, "Plate · in play", x0, py + ph + W * 0.07, W * 0.019, { tracking: 0.18 });
    kicker(ctx, x0, H - W * 0.16, `Ages ${game.ages}`);
    ctx.fillStyle = "rgba(43,35,28,0.55)";
    tracked(ctx, "Bolt Interactive · Kuala Lumpur", x0, H - W * 0.1, W * 0.018, { tracking: 0.18 });
  });

  const how = page("right", (ctx, x0, x1) => {
    kicker(ctx, x0, H * 0.1, `No. ${pad(index + 1)} · ${game.title}`);
    ctx.fillStyle = PAPER_INK;
    ctx.font = `500 ${W * 0.095}px ${SERIF}`;
    ctx.textAlign = "left";
    ctx.fillText("How to play", x0 - W * 0.004, H * 0.21);
    let y = H * 0.32;
    game.steps.forEach((step, i) => {
      ctx.fillStyle = pal.cloth;
      ctx.font = `500 ${W * 0.1}px ${SERIF}`;
      ctx.fillText(String(i + 1), x0, y + W * 0.06);
      ctx.fillStyle = PAPER_INK;
      ctx.font = `450 ${W * 0.038}px ${SANS}`;
      const lines = wrap(ctx, step, x1 - x0 - W * 0.14);
      lines.forEach((line, j) => ctx.fillText(line, x0 + W * 0.14, y + W * 0.02 + j * W * 0.052));
      y += Math.max(W * 0.17, lines.length * W * 0.052 + W * 0.09);
    });
    kicker(ctx, x0, H - W * 0.24, "Play with");
    ctx.fillStyle = PAPER_INK;
    ctx.font = `500 ${W * 0.05}px ${SERIF}`;
    ctx.fillText(game.controls, x0, H - W * 0.16);
    folio(ctx, W, H, 2, "left");
  });

  const practise = page("left", (ctx, x0, x1) => {
    ctx.fillStyle = PAPER_INK;
    ctx.font = `500 ${W * 0.095}px ${SERIF}`;
    ctx.textAlign = "left";
    ctx.fillText("You will", x0 - W * 0.004, H * 0.17);
    ctx.fillText("practise", x0 - W * 0.004, H * 0.17 + W * 0.1);
    let y = H * 0.17 + W * 0.24;
    for (const item of game.learns) {
      ctx.fillStyle = pal.cloth;
      ctx.beginPath();
      ctx.arc(x0 + W * 0.018, y - W * 0.016, W * 0.014, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PAPER_INK;
      ctx.font = `450 ${W * 0.056}px ${SERIF}`;
      ctx.fillText(item, x0 + W * 0.06, y);
      y += W * 0.085;
    }
    const top = y + W * 0.02;
    const bottom = H - W * 0.14;
    const unit = Math.min((x1 - x0) / 108, (bottom - top) / 120);
    if (unit > 0) drawMotif(ctx, game, brush(ctx), (x0 + x1) / 2, (top + bottom) / 2, unit);
    folio(ctx, W, H, 3, "right");
  });

  const ready = page("right", (ctx, x0) => {
    ctx.fillStyle = pal.cloth;
    ctx.font = `500 ${W * 0.2}px ${SERIF}`;
    ctx.textAlign = "left";
    ctx.fillText("Ready,", x0 - W * 0.01, H * 0.36);
    ctx.fillText("set,", x0 - W * 0.01, H * 0.36 + W * 0.2);
    ctx.fillStyle = "rgba(43,35,28,0.62)";
    tracked(ctx, "Free to play", x0, H * 0.72, W * 0.022, { tracking: 0.2 });
    tracked(ctx, "No sign-up · No ads", x0, H * 0.72 + W * 0.05, W * 0.022, { tracking: 0.2 });
    folio(ctx, W, H, 4, "left");
  });

  const play = page("left", (ctx, x0, x1) => {
    ctx.fillStyle = pal.cloth;
    ctx.font = `500 ${W * 0.2}px ${SERIF}`;
    ctx.textAlign = "left";
    ctx.fillText("play!", x0 - W * 0.01, H * 0.36);
    const cx = (x0 + x1) / 2;
    const cy = H * 0.6;
    const r = W * 0.2;
    ctx.save();
    ctx.shadowColor = "rgba(40,25,10,0.3)";
    ctx.shadowBlur = W * 0.04;
    ctx.shadowOffsetY = W * 0.015;
    ctx.fillStyle = pal.cloth;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = pal.foil;
    ctx.lineWidth = W * 0.006;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = pal.foil;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.3, cy - r * 0.42);
    ctx.lineTo(cx + r * 0.46, cy);
    ctx.lineTo(cx - r * 0.3, cy + r * 0.42);
    ctx.closePath();
    ctx.lineJoin = "round";
    ctx.lineWidth = W * 0.02;
    ctx.strokeStyle = pal.foil;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PAPER_INK;
    tracked(ctx, "Tap to start", cx, cy + r + W * 0.1, W * 0.026, { align: "center", tracking: 0.22 });
    folio(ctx, W, H, 5, "right");
  });

  return {
    endpaper: texture(endpaper),
    title: texture(title),
    how: texture(how, { mirror: true }),
    practise: texture(practise),
    ready: texture(ready, { mirror: true }),
    play: texture(play),
  };
}

/** The game's screenshot, for the plate on its title page. */
export function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
