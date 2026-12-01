/*
 * Cover pictures, one per game, drawn as layered paper cut-outs with a little
 * foil. Each motif draws in its own unit space: the origin is the middle of the
 * picture, x runs about -50..50 and y about -58..58. The caller scales that to
 * the cover (or a page) and passes a brush, which picks the colour (or, for the
 * surface map, the finish) of each layer: see paint.js.
 *
 * Colours are named by kind: "cloth" and "foil" from the binding, numbers for
 * the game's palette.art, or any CSS colour.
 */
import { SERIF } from "./type.js";

const TAU = Math.PI * 2;

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function ring(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();
}

function oval(ctx, x, y, rx, ry, rotation = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, TAU);
  ctx.fill();
}

function box(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function poly(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** A star with `points` tips; `soft` rounds the tips with a stroke of the same colour. */
function star(ctx, x, y, points, outer, inner, rotation = -Math.PI / 2, soft = 0) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 ? inner : outer;
    const a = rotation + (i * Math.PI) / points;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  if (soft) {
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = soft;
    ctx.lineJoin = "round";
    ctx.shadowColor = "transparent";
    ctx.stroke();
    ctx.restore();
  }
}

function label(ctx, text, x, y, size, weight = 600) {
  ctx.font = `${weight} ${size}px ${SERIF}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const m = ctx.measureText(text);
  // Centre on the ink, not the em box, so digits sit in the middle of their shape.
  const ascent = m.actualBoundingBoxAscent || size * 0.7;
  const descent = m.actualBoundingBoxDescent || 0;
  ctx.fillText(text, x, y + (ascent - descent) / 2);
}

function sparkle(ctx, b, x, y, r) {
  b.fill("foil");
  star(ctx, x, y, 4, r, r * 0.28, -Math.PI / 2);
}

/* ------------------------------------------------------------------ */

function tenframe(ctx, b) {
  // art: cream, marigold, plum, pink
  b.lift(1);
  b.fill(3);
  circle(ctx, 0, -8, 42);
  b.flat();

  // The ten-frame: eight counters plus the two that make ten, in foil.
  b.lift(2);
  b.fill(0);
  box(ctx, -46, 8, 92, 40, 5);
  b.flat();
  const size = 15.4;
  const gap = 2;
  const x0 = -(size * 5 + gap * 4) / 2;
  ctx.lineWidth = 0.7;
  b.stroke(2);
  ctx.globalAlpha = 0.28;
  for (let i = 0; i < 10; i += 1) {
    ctx.beginPath();
    ctx.roundRect(x0 + (i % 5) * (size + gap), 11.5 + Math.floor(i / 5) * (size + gap), size, size, 2.4);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 10; i += 1) {
    b.fill(i < 8 ? 2 : "foil");
    circle(ctx, x0 + (i % 5) * (size + gap) + size / 2, 11.5 + Math.floor(i / 5) * (size + gap) + size / 2, 5.3);
  }

  // The owl, perched on the frame.
  b.lift(2);
  b.fill(2);
  poly(ctx, [[-15, -18], [-5, -22], [-13, -35]]);
  poly(ctx, [[15, -18], [5, -22], [13, -35]]);
  oval(ctx, 0, -9, 15.5, 16.5);
  b.flat();
  b.fill("cloth");
  oval(ctx, -13.6, -5, 4, 9, 0.22);
  oval(ctx, 13.6, -5, 4, 9, -0.22);
  b.fill(0);
  oval(ctx, 0, -2.5, 9.5, 10);
  b.stroke(2);
  ctx.lineWidth = 0.8;
  ctx.lineCap = "round";
  ctx.globalAlpha = 0.5;
  for (const [x, y] of [[-3.5, -4], [3.5, -4], [0, 1], [-4, 3.5], [4, 3.5]]) {
    ctx.beginPath();
    ctx.moveTo(x - 1.6, y - 1);
    ctx.lineTo(x, y + 0.6);
    ctx.lineTo(x + 1.6, y - 1);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const s of [-1, 1]) {
    b.fill(1);
    circle(ctx, s * 6.6, -15, 6.4);
    b.fill(0);
    circle(ctx, s * 6.6, -15, 4.8);
    b.fill(2);
    circle(ctx, s * 6.1, -14.4, 2.5);
    b.fill(0);
    circle(ctx, s * 6.1 + 0.9, -15.4, 0.8);
  }
  b.fill(1);
  poly(ctx, [[-2.4, -10.6], [2.4, -10.6], [0, -6.6]]);
  oval(ctx, -5.2, 7.2, 3.2, 1.6);
  oval(ctx, 5.2, 7.2, 3.2, 1.6);

  sparkle(ctx, b, -37, -38, 4.8);
  sparkle(ctx, b, 37, -30, 3.6);
  sparkle(ctx, b, 29, -48, 2.4);
  sparkle(ctx, b, -27, -52, 2);
}

function duck(ctx, b, x, y, dir) {
  b.lift(1);
  b.fill(0);
  oval(ctx, x, y, 8.6, 5.2);
  circle(ctx, x + 5.6 * dir, y - 5.6, 3.9);
  b.flat();
  b.fill(3);
  poly(ctx, [[x + 8.8 * dir, y - 6.6], [x + 13 * dir, y - 5.2], [x + 8.8 * dir, y - 4.2]]);
  oval(ctx, x - 1.5 * dir, y - 0.4, 4.6, 2.4, 0.2 * dir);
  b.fill(2);
  circle(ctx, x + 6.6 * dir, y - 6.4, 0.75);
  box(ctx, x - 6, y + 4.4, 12, 2.6, 1);
}

function quickdraw(ctx, b) {
  // art: cream, gold, dark, orange
  const cy = 36;
  const r = 58;
  const from = Math.PI + 0.55;
  const to = TAU - 0.55;
  ctx.lineWidth = 1.1;
  b.stroke("foil");
  ctx.beginPath();
  ctx.arc(0, cy, r, from, to);
  ctx.stroke();
  "ABCDEFG".split("").forEach((letter, i) => {
    const a = from + ((to - from) * i) / 6;
    const x = Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    const last = i === 6;
    b.lift(1);
    b.fill(last ? "foil" : 0);
    circle(ctx, x, y, last ? 8.4 : 6.4);
    b.flat();
    b.fill(last ? "cloth" : 2);
    label(ctx, letter, x, y, last ? 10.5 : 7.6, 700);
  });

  // The sheriff's star.
  const sy = 19;
  b.lift(2);
  b.fill("foil");
  star(ctx, 0, sy, 6, 24, 14.4, -Math.PI / 2, 3);
  b.flat();
  for (let i = 0; i < 6; i += 1) {
    const a = -Math.PI / 2 + (i * TAU) / 6;
    circle(ctx, Math.cos(a) * 25.6, sy + Math.sin(a) * 25.6, 3);
  }
  b.fill("cloth");
  circle(ctx, 0, sy, 11);
  ctx.lineWidth = 0.9;
  b.stroke("foil");
  ring(ctx, 0, sy, 9.1);
  b.fill("foil");
  label(ctx, "G", 0, sy + 0.4, 14, 700);

  duck(ctx, b, -30, 52, 1);
  duck(ctx, b, 30, 52, -1);
}

function lantern(ctx, b, x, y, n) {
  ctx.lineWidth = 0.5;
  b.stroke(0);
  line(ctx, x, -15.8, x, y - 10.4);
  b.lift(2);
  b.fill(2);
  oval(ctx, x, y, 8.2, 9.6);
  b.flat();
  ctx.lineWidth = 0.6;
  b.stroke("cloth");
  ctx.globalAlpha = 0.3;
  for (const rx of [3, 6]) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, 9.4, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  b.fill(3);
  box(ctx, x - 4.2, y - 11.4, 8.4, 2.8, 1);
  box(ctx, x - 4.2, y + 8.6, 8.4, 2.8, 1);
  label(ctx, n, x, y + 0.4, 9, 650);
}

function dojo(ctx, b) {
  // art: paper, vermilion, lantern, night
  b.lift(1);
  b.fill(0);
  circle(ctx, 21, -30, 17);
  b.flat();

  b.lift(2);
  b.fill(1);
  box(ctx, -34, -31, 6.4, 86, 1.2);
  box(ctx, 27.6, -31, 6.4, 86, 1.2);
  box(ctx, -41, -20.6, 82, 4.8, 1);
  ctx.beginPath();
  ctx.moveTo(-52, -40);
  ctx.quadraticCurveTo(0, -34, 52, -40);
  ctx.lineTo(49, -32);
  ctx.quadraticCurveTo(0, -27.5, -49, -32);
  ctx.closePath();
  ctx.fill();
  b.flat();
  b.fill(3);
  ctx.beginPath();
  ctx.moveTo(-52.5, -42.2);
  ctx.quadraticCurveTo(0, -36.4, 52.5, -42.2);
  ctx.lineTo(52, -39.6);
  ctx.quadraticCurveTo(0, -33.8, -52, -39.6);
  ctx.closePath();
  ctx.fill();
  box(ctx, -4.4, -29.6, 8.8, 7.6, 1);

  lantern(ctx, b, -16, 4, "3");
  lantern(ctx, b, 0, 9, "5");
  lantern(ctx, b, 16, 4, "7");

  // A ninja star, mid-throw.
  ctx.lineWidth = 0.7;
  ctx.lineCap = "round";
  b.stroke("foil");
  line(ctx, -50, 44, -40, 38.5);
  line(ctx, -48, 49, -38.5, 43.5);
  b.lift(1);
  b.fill("foil");
  star(ctx, -29, 34, 4, 8, 2.7, 0.35);
  b.flat();
  b.fill("cloth");
  circle(ctx, -29, 34, 1.4);
}

function ladybug(ctx, b) {
  // art: cream, poppy, black, leaf
  b.lift(1);
  b.fill(3);
  ctx.beginPath();
  ctx.moveTo(-48, 48);
  ctx.bezierCurveTo(-50, -8, 6, -46, 48, -44);
  ctx.bezierCurveTo(46, 6, 2, 46, -48, 48);
  ctx.fill();
  b.flat();
  ctx.lineWidth = 1;
  ctx.lineCap = "round";
  b.stroke(0);
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(-42, 42);
  ctx.quadraticCurveTo(-4, 10, 42, -38);
  ctx.stroke();
  ctx.globalAlpha = 1;

  b.lift(2);
  b.fill(2);
  circle(ctx, 4, -23, 11.5);
  b.flat();
  ctx.lineWidth = 1.4;
  b.stroke(2);
  ctx.beginPath();
  ctx.moveTo(0, -31);
  ctx.quadraticCurveTo(-5, -43, -12, -45);
  ctx.moveTo(8, -31);
  ctx.quadraticCurveTo(13, -43, 20, -45);
  ctx.stroke();
  b.fill(2);
  circle(ctx, -12, -45, 2.1);
  circle(ctx, 20, -45, 2.1);
  b.fill(0);
  circle(ctx, 0, -27, 1.8);
  circle(ctx, 8, -27, 1.8);

  // Three spots a side: a double.
  b.lift(2);
  b.fill(1);
  circle(ctx, 4, 3, 26);
  b.flat();
  ctx.lineWidth = 1.6;
  b.stroke(2);
  line(ctx, 4, -23, 4, 29);
  b.fill(2);
  for (const [x, y] of [[-9, -9], [-12, 5], [-6, 18]]) {
    circle(ctx, x, y, 4.4);
    circle(ctx, 8 - x, y, 4.4);
  }

  b.lift(1);
  b.fill("foil");
  circle(ctx, 35, -36, 10.5);
  b.flat();
  b.fill("cloth");
  label(ctx, "10", 35, -36, 10, 700);
  sparkle(ctx, b, -36, -36, 4);
  sparkle(ctx, b, -24, -48, 2.4);
}

function cloud(ctx, x, y, s) {
  circle(ctx, x - 7 * s, y + 1 * s, 6.4 * s);
  circle(ctx, x, y - 3 * s, 8.6 * s);
  circle(ctx, x + 8 * s, y + 1.4 * s, 6 * s);
  box(ctx, x - 13 * s, y + 1 * s, 26 * s, 6.4 * s, 3.2 * s);
}

function platformer(ctx, b) {
  // art: cloud, star yellow, navy, sky
  b.lift(1);
  b.fill(0);
  box(ctx, -31, -56, 62, 14, 7);
  cloud(ctx, -31, -26, 1);
  cloud(ctx, 34, -14, 0.8);
  b.flat();
  b.fill(2);
  label(ctx, "5 + ? = 10", 0, -49, 8.6, 650);

  // Stepped platforms.
  b.lift(2);
  b.fill(2);
  box(ctx, -49, 26, 31, 32, 2);
  box(ctx, -14, 12, 29, 46, 2);
  box(ctx, 19, 30, 31, 28, 2);
  b.flat();
  b.fill(3);
  box(ctx, -49, 26, 31, 4.6, 2);
  box(ctx, -14, 12, 29, 4.6, 2);
  box(ctx, 19, 30, 31, 4.6, 2);
  ctx.lineWidth = 0.6;
  b.stroke(3);
  ctx.globalAlpha = 0.35;
  for (const [x, y, w, h] of [[-49, 26, 31, 32], [-14, 12, 29, 46], [19, 30, 31, 28]]) {
    for (let row = y + 12; row < y + h - 2; row += 8) line(ctx, x + 2, row, x + w - 2, row);
  }
  ctx.globalAlpha = 1;

  // The star that finishes the sum, in foil, and two that don't.
  b.lift(2);
  b.fill("foil");
  star(ctx, 1, -10, 5, 16, 7.6, -Math.PI / 2, 2.6);
  b.fill(1);
  star(ctx, -33, 9, 5, 9, 4.3, -Math.PI / 2, 1.8);
  star(ctx, 34, 15, 5, 9, 4.3, -Math.PI / 2, 1.8);
  b.flat();
  b.fill(2);
  label(ctx, "5", 1, -8.6, 11.5, 700);
  label(ctx, "3", -33, 9.8, 7, 700);
  label(ctx, "8", 34, 15.8, 7, 700);
}

function worlds(ctx, b) {
  // art: cream, tangerine, mint, pink
  ctx.lineWidth = 0.8;
  b.stroke("foil");
  for (const rot of [-0.36, 0.36]) {
    ctx.beginPath();
    ctx.ellipse(0, 2, 47, 17, rot, 0, TAU);
    ctx.stroke();
  }
  b.fill(0);
  for (const [x, y, r] of [[-14, -46, 1.3], [12, -50, 1], [46, -6, 1.2], [-48, 8, 1], [6, 50, 1.3], [-40, -40, 0.9], [42, 44, 1]]) {
    circle(ctx, x, y, r);
  }

  b.lift(2);
  b.fill(0);
  circle(ctx, 0, 2, 15.5);
  b.flat();
  b.fill("cloth");
  star(ctx, 0, 2, 4, 10.4, 3.4, 0.3);
  b.fill(0);
  circle(ctx, 0, 2, 1.6);

  // A ringed world.
  b.lift(2);
  b.fill(1);
  circle(ctx, -35, -22, 10);
  b.flat();
  ctx.lineWidth = 1.4;
  b.stroke("foil");
  ctx.beginPath();
  ctx.ellipse(-35, -22, 16, 4.4, -0.3, -0.25, Math.PI + 0.1);
  ctx.stroke();

  // A dino egg.
  b.lift(2);
  b.fill(2);
  oval(ctx, 35, -25, 8, 10.4);
  b.flat();
  b.fill("cloth");
  circle(ctx, 33, -29, 1.7);
  circle(ctx, 38.4, -23, 1.4);
  circle(ctx, 32.4, -19.6, 1.1);

  // A dotted world.
  b.lift(2);
  b.fill(3);
  circle(ctx, 33, 29, 8.4);
  b.flat();
  b.fill(0);
  circle(ctx, 30.6, 26.4, 1.4);
  circle(ctx, 35.8, 31, 1.1);

  // A burger world.
  b.lift(2);
  b.fill(1);
  ctx.beginPath();
  ctx.ellipse(-33, 27.4, 11.4, 8.4, 0, Math.PI, TAU);
  ctx.fill();
  box(ctx, -44, 32.8, 22, 5.4, 2.6);
  b.flat();
  b.fill(2);
  box(ctx, -44.6, 27, 23.2, 2.6, 1.3);
  b.fill("#5b2f17");
  box(ctx, -44, 28.8, 22, 4.4, 2.2);
  b.fill(0);
  for (const [x, y] of [[-37, 22], [-32, 20.4], [-28, 23]]) oval(ctx, x, y, 1.1, 0.6, 0.4);
}

/** A pointing hand, finger up before `angle`: an outline pass under a fill pass reads as one shape. */
function hand(ctx, b, x, y, angle) {
  const fingers = [
    [-6.6, -17, 5.4, 18, 2.7],
    [-1.6, -5.2, 4.6, 7, 2.3],
    [2.6, -4.2, 4.4, 6.6, 2.2],
    [6, -3, 3.8, 5.8, 1.9],
    [-7.4, -2, 17, 14, 5],
  ];
  const shape = () => {
    ctx.beginPath();
    for (const [fx, fy, fw, fh, fr] of fingers) {
      ctx.moveTo(fx + fr, fy);
      ctx.roundRect(fx, fy, fw, fh, fr);
    }
    ctx.moveTo(-8.2 + 2.8, 3.4);
    ctx.ellipse(-8.2, 3.4, 2.8, 5, -0.55, 0, TAU);
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  shape();
  ctx.lineWidth = 2.4;
  b.stroke("foil");
  ctx.stroke();
  b.flat();
  b.fill(0);
  ctx.fill("nonzero");
  b.fill(1);
  box(ctx, -8, 11, 18, 6.4, 2);
  ctx.restore();
}

function colors(ctx, b) {
  // art: cream, red, green, blue
  b.lift(2);
  for (const [x, y, c] of [[-21, -22, 1], [21, -22, 2], [-21, 20, 3], [21, 20, 0]]) {
    b.fill(c);
    circle(ctx, x, y, 18);
  }
  b.flat();

  // Do not touch green!
  ctx.lineWidth = 3.4;
  ctx.lineCap = "round";
  b.stroke("foil");
  ring(ctx, 21, -22, 20.6);
  line(ctx, 21 - 14.4, -22 - 14.4, 21 + 14.4, -22 + 14.4);

  b.lift(2);
  hand(ctx, b, 30, 50, -0.72);
  b.flat();
  sparkle(ctx, b, -44, -46, 3.6);
  sparkle(ctx, b, 44, 4, 2.6);
}

function target(ctx, b) {
  // art: cream, coral, deep teal, sand
  const cx = 6;
  const cy = 8;
  b.lift(2);
  b.fill(0);
  circle(ctx, cx, cy, 37);
  b.flat();
  [[30, 1], [23, 0], [16, 1], [9, 0]].forEach(([r, c]) => {
    b.fill(c);
    circle(ctx, cx, cy, r);
  });
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  b.stroke("cloth");
  line(ctx, cx - 3.6, cy - 3.6, cx + 3.6, cy + 3.6);
  line(ctx, cx + 3.6, cy - 3.6, cx - 3.6, cy + 3.6);

  // A foam dart on its way in.
  const a = Math.atan2(cy + 36, cx + 32);
  ctx.lineWidth = 0.7;
  b.stroke("foil");
  ctx.save();
  ctx.translate(-34, -38);
  ctx.rotate(a);
  line(ctx, -36, -4, -24, -4);
  line(ctx, -40, 2, -26, 2);
  b.lift(1);
  b.fill(2);
  poly(ctx, [[-15, -2], [-23, -9], [-11, -2]]);
  poly(ctx, [[-15, 2], [-23, 9], [-11, 2]]);
  b.fill(0);
  box(ctx, -17, -2.6, 28, 5.2, 2.6);
  b.flat();
  b.fill(1);
  box(ctx, -6, -2.7, 4.4, 5.4, 1);
  oval(ctx, 12.4, 0, 2.6, 4.8);
  ctx.restore();

  b.fill("foil");
  label(ctx, "4 × 4", 30, -48, 9.6, 600);
  sparkle(ctx, b, 46, 40, 3);
}

export const MOTIFS = { tenframe, quickdraw, dojo, ladybug, platformer, worlds, colors, target };
