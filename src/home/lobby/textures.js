/*
 * Every surface in the lobby is painted here on a 2D canvas: no image files,
 * so the scene costs one JavaScript chunk and nothing else.
 */
import { CanvasTexture, LinearFilter, RepeatWrapping, SRGBColorSpace } from "three";

export const SANS = '"Geist Variable", "Geist", Arial, sans-serif';
export const MONO = '"Geist Mono Variable", "Geist Mono", ui-monospace, monospace';

/** Small deterministic PRNG so the room looks the same on every visit. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")];
}

export function texture(c, { repeat, srgb = true, aniso = 8 } = {}) {
  const t = new CanvasTexture(c);
  if (srgb) t.colorSpace = SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) {
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

/* ---------- smoked oak boards, running away from the camera ---------- */
export function oakFloor() {
  const S = 1024;
  const [c, ctx] = canvas(S, S);
  const r = rng(11);
  const boards = 12;
  const bw = S / boards;
  for (let b = 0; b < boards; b++) {
    const x0 = b * bw;
    // each board is cut into two or three lengths with staggered joints
    let y = -r() * S * 0.6;
    while (y < S) {
      const len = S * (0.45 + r() * 0.55);
      const l = 17 + r() * 9;
      const hue = 24 + r() * 8;
      ctx.fillStyle = `hsl(${hue} ${28 + r() * 10}% ${l}%)`;
      ctx.fillRect(x0, y, bw, len);
      // fine grain: long wavy strokes
      for (let g = 0; g < 26; g++) {
        const gx = x0 + r() * bw;
        const amp = 1 + r() * 3;
        const ph = r() * 6;
        ctx.strokeStyle = r() < 0.5 ? `rgba(0,0,0,${0.08 + r() * 0.12})` : `rgba(255,220,180,${0.03 + r() * 0.05})`;
        ctx.lineWidth = 0.6 + r() * 1.4;
        ctx.beginPath();
        for (let yy = y; yy < y + len; yy += 12) {
          const xx = gx + Math.sin(yy * 0.012 + ph) * amp;
          if (yy === y) ctx.moveTo(xx, yy);
          else ctx.lineTo(xx, yy);
        }
        ctx.stroke();
      }
      // a knot now and then
      if (r() < 0.25) {
        const kx = x0 + bw * (0.25 + r() * 0.5);
        const ky = y + len * r();
        for (let k = 0; k < 5; k++) {
          ctx.strokeStyle = `rgba(20,10,4,${0.25 - k * 0.04})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(kx, ky, 3 + k * 3, 8 + k * 7, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      // joint
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(x0, y + len - 2, bw, 2);
      y += len;
    }
    // bevel: a dark seam and a thin catch-light along each board
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(x0, 0, 2, S);
    ctx.fillStyle = "rgba(255,230,200,0.06)";
    ctx.fillRect(x0 + 2, 0, 1, S);
  }
  // a worn path from the bar to the screens
  const g = ctx.createRadialGradient(S * 0.5, S * 0.55, 20, S * 0.5, S * 0.55, S * 0.6);
  g.addColorStop(0, "rgba(255,230,200,0.06)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return c;
}

/* ---------- warm lime plaster ---------- */
export function plaster(base = [58, 51, 44]) {
  const S = 512;
  const [c, ctx] = canvas(S, S);
  const r = rng(23);
  ctx.fillStyle = `rgb(${base.join(",")})`;
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 1800; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = 6 + r() * 40;
    const light = r() < 0.5;
    ctx.fillStyle = light ? `rgba(255,240,220,${0.012 + r() * 0.02})` : `rgba(0,0,0,${0.015 + r() * 0.03})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rad, rad * (0.3 + r() * 0.5), r() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  const img = ctx.getImageData(0, 0, S, S);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (r() - 0.5) * 10;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/* ---------- Kuala Lumpur after dark, seen through the glazing ---------- */
/**
 * Returns the canvas and the aviation lights painted on it, as [u, v] in
 * texture space, so the scene can put blinking red lamps exactly on them.
 */
export function skyline() {
  const W = 2048;
  const H = 1024;
  const [c, ctx] = canvas(W, H);
  const r = rng(1957);
  const horizon = H * 0.86;

  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, "#03040a");
  sky.addColorStop(0.45, "#0b0b16");
  sky.addColorStop(0.78, "#24161c");
  sky.addColorStop(1, "#4a2a1e");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.45})`;
    const s = r() < 0.9 ? 1 : 2;
    ctx.fillRect(r() * W, r() * H * 0.45, s, s);
  }

  const lights = [];
  const windows = (x, y, w, h, density, warm = 0.75) => {
    const cw = 5;
    const ch = 7;
    for (let yy = y + 4; yy < y + h - 4; yy += ch) {
      for (let xx = x + 3; xx < x + w - 4; xx += cw) {
        if (r() > density) continue;
        const warmLit = r() < warm;
        ctx.fillStyle = warmLit ? `rgba(255,${190 + r() * 40},${120 + r() * 50},${0.35 + r() * 0.5})` : `rgba(${170 + r() * 40},${200 + r() * 30},255,${0.3 + r() * 0.4})`;
        ctx.fillRect(xx, yy, 2, 3);
      }
    }
  };
  const block = (x, w, h, fill, density) => {
    const y = horizon - h;
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h + 2);
    windows(x, y, w, h, density);
    if (h > H * 0.3 && r() < 0.6) lights.push([(x + w / 2) / W, 1 - (y - 4) / H]);
    return y;
  };

  // far haze layer
  for (let x = -20; x < W; ) {
    const w = 30 + r() * 70;
    block(x, w, H * (0.08 + r() * 0.16), "#160f14", 0.08);
    x += w + r() * 6;
  }

  // the twin towers: stacked setbacks, floodlit silver, a bridge between them
  const tower = (cx, top) => {
    const base = horizon;
    const tiers = [
      [64, 0.0, 0.42],
      [56, 0.42, 0.62],
      [48, 0.62, 0.76],
      [38, 0.76, 0.86],
      [26, 0.86, 0.93],
      [14, 0.93, 0.97],
    ];
    const tall = base - top;
    for (const [w, a, b] of tiers) {
      const y1 = base - tall * b;
      const y0 = base - tall * a;
      const g = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
      g.addColorStop(0, "rgba(54,54,60,0.95)");
      g.addColorStop(0.45, "rgba(124,122,130,0.95)");
      g.addColorStop(0.55, "rgba(94,93,102,0.95)");
      g.addColorStop(1, "rgba(32,32,38,0.95)");
      ctx.fillStyle = g;
      ctx.fillRect(cx - w / 2, y1, w, y0 - y1);
      // vertical fins and floor bands
      ctx.fillStyle = "rgba(30,30,40,0.35)";
      for (let fx = cx - w / 2 + 3; fx < cx + w / 2; fx += 4) ctx.fillRect(fx, y1, 1, y0 - y1);
      ctx.fillStyle = "rgba(255,250,235,0.18)";
      for (let fy = y1 + 2; fy < y0; fy += 6) ctx.fillRect(cx - w / 2, fy, w, 1);
    }
    // pinnacle
    const spireBase = base - tall * 0.97;
    ctx.fillStyle = "rgba(230,232,240,0.95)";
    ctx.beginPath();
    ctx.moveTo(cx - 4, spireBase);
    ctx.lineTo(cx + 4, spireBase);
    ctx.lineTo(cx + 1, spireBase - tall * 0.13);
    ctx.lineTo(cx - 1, spireBase - tall * 0.13);
    ctx.fill();
    lights.push([cx / W, 1 - (spireBase - tall * 0.13 - 3) / H]);
    // a cool wash of floodlight around it
    const glow = ctx.createRadialGradient(cx, base - tall * 0.5, 10, cx, base - tall * 0.5, tall * 0.6);
    glow.addColorStop(0, "rgba(210,196,190,0.08)");
    glow.addColorStop(1, "rgba(210,196,190,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(cx - tall * 0.6, base - tall * 1.1, tall * 1.2, tall * 1.2);
  };
  const towersX = W * 0.79;
  const towersTop = H * 0.16;
  tower(towersX - 46, towersTop);
  tower(towersX + 46, towersTop);
  // skybridge
  const bridgeY = horizon - (horizon - towersTop) * 0.45;
  ctx.fillStyle = "rgba(200,204,220,0.9)";
  ctx.fillRect(towersX - 20, bridgeY, 40, 5);
  ctx.strokeStyle = "rgba(200,204,220,0.6)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(towersX - 18, bridgeY + 5);
  ctx.lineTo(towersX, bridgeY + 40);
  ctx.lineTo(towersX + 18, bridgeY + 5);
  ctx.stroke();

  // the telecom tower: a shaft, a lit pod, a mast
  const tx = W * 0.46;
  const podY = H * 0.36;
  ctx.fillStyle = "#1c1820";
  ctx.beginPath();
  ctx.moveTo(tx - 10, horizon);
  ctx.lineTo(tx + 10, horizon);
  ctx.lineTo(tx + 5, podY + 30);
  ctx.lineTo(tx - 5, podY + 30);
  ctx.fill();
  const pod = ctx.createLinearGradient(tx - 34, 0, tx + 34, 0);
  pod.addColorStop(0, "#2a2430");
  pod.addColorStop(0.5, "#6c5a74");
  pod.addColorStop(1, "#2a2430");
  ctx.fillStyle = pod;
  ctx.beginPath();
  ctx.ellipse(tx, podY + 14, 34, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,210,150,0.85)";
  for (let k = -26; k <= 26; k += 5) ctx.fillRect(tx + k, podY + 10, 2, 3);
  ctx.fillStyle = "rgba(190,200,255,0.6)";
  ctx.fillRect(tx - 30, podY + 18, 60, 1);
  ctx.fillStyle = "#3a3440";
  ctx.fillRect(tx - 2, podY - 90, 4, 92);
  ctx.fillRect(tx - 1, podY - 150, 2, 60);
  lights.push([tx / W, 1 - (podY - 152) / H]);

  // mid-rise city in front
  for (let x = -10; x < W; ) {
    const w = 26 + r() * 64;
    const near = Math.abs(x - towersX) < 120 ? 0.5 : 1;
    block(x, w, H * (0.06 + r() * 0.2) * near, "#0c0a0d", 0.22);
    x += w + 2 + r() * 10;
  }
  // a few taller neighbours with crowns
  for (const fx of [0.08, 0.18, 0.52, 0.6, 0.86, 0.94]) {
    const w = 40 + r() * 30;
    const h = H * (0.3 + r() * 0.18);
    const y = block(W * fx, w, h, "#0f0c12", 0.3);
    ctx.fillStyle = "rgba(255,190,120,0.5)";
    ctx.fillRect(W * fx, y, w, 2);
  }
  // street glow along the bottom
  const street = ctx.createLinearGradient(0, horizon - 40, 0, H);
  street.addColorStop(0, "rgba(255,140,60,0)");
  street.addColorStop(0.5, "rgba(255,140,60,0.12)");
  street.addColorStop(1, "rgba(20,10,8,1)");
  ctx.fillStyle = street;
  ctx.fillRect(0, horizon - 40, W, H - horizon + 40);
  return { canvas: c, lights };
}

/* ---------- neon: the wordmark as glass tube ---------- */
export function neonSign() {
  const W = 1024;
  const H = 360;
  const [c, ctx] = canvas(W, H);
  ctx.clearRect(0, 0, W, H);
  ctx.font = `600 232px ${SANS}`;
  ctx.textBaseline = "alphabetic";
  ctx.letterSpacing = "-10px";
  const text = "bolt";
  const tw = ctx.measureText(text).width;
  const x0 = (W - tw - 110) / 2;
  const y0 = 262;
  ctx.lineJoin = ctx.lineCap = "round";
  const tube = (draw, glow, core) => {
    for (const [blur, width, color] of [
      [42, 14, glow],
      [16, 9, glow],
      [0, 5, core],
    ]) {
      ctx.shadowBlur = blur;
      ctx.shadowColor = glow;
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      draw();
    }
  };
  tube(() => ctx.strokeText(text, x0, y0), "rgba(255,190,150,0.9)", "#fff3ea");
  // the full stop: a little lightning bolt in signal orange
  const bx = x0 + tw + 34;
  const by = y0 - 118;
  const s = 0.25;
  const bolt = () => {
    ctx.beginPath();
    const pts = [
      [345, 15],
      [40, 280],
      [176, 288],
      [100, 497],
      [410, 232],
      [272, 224],
    ];
    pts.forEach(([px, py], i) => (i ? ctx.lineTo(bx + px * s, by + py * s) : ctx.moveTo(bx + px * s, by + py * s)));
    ctx.closePath();
    ctx.stroke();
  };
  tube(bolt, "rgba(255,77,0,0.95)", "#ffd0b0");
  return c;
}

/* ---------- LED ticker ---------- */
export class Ticker {
  constructor(message, { cols = 220, rows = 9 } = {}) {
    this.cols = cols;
    this.rows = rows;
    this.pitch = 9;
    const [c, ctx] = canvas(cols * this.pitch, rows * this.pitch);
    this.canvas = c;
    this.ctx = ctx;
    // render the message once at LED resolution and keep its lit cells
    const [m, mctx] = canvas(4096, rows);
    mctx.font = `700 ${rows - 1}px ${MONO}`;
    mctx.textBaseline = "top";
    const width = Math.ceil(mctx.measureText(message).width) + 12;
    m.width = width;
    mctx.font = `700 ${rows - 1}px ${MONO}`;
    mctx.textBaseline = "top";
    mctx.fillStyle = "#fff";
    mctx.fillText(message, 0, 0);
    const data = mctx.getImageData(0, 0, width, rows).data;
    this.len = width;
    this.bits = new Uint8Array(width * rows);
    for (let i = 0; i < width * rows; i++) this.bits[i] = data[i * 4 + 3] > 90 ? 1 : 0;
    this.offset = 0;
    this.texture = texture(c, { aniso: 4 });
    this.texture.minFilter = LinearFilter;
  }

  draw(dt) {
    const { ctx, cols, rows, pitch, bits, len } = this;
    this.offset = (this.offset + dt * 16) % len;
    const off = Math.floor(this.offset);
    ctx.fillStyle = "#070302";
    ctx.fillRect(0, 0, cols * pitch, rows * pitch);
    for (let x = 0; x < cols; x++) {
      const sx = (x + off) % len;
      for (let y = 0; y < rows; y++) {
        const on = bits[y * len + sx];
        ctx.fillStyle = on ? "#ff6a1a" : "#2a0d04";
        ctx.fillRect(x * pitch + 2, y * pitch + 2, pitch - 3, pitch - 3);
      }
    }
    this.texture.needsUpdate = true;
  }
}

/* ---------- small labels and dials ---------- */
export function label(lines, { w = 512, h = 128, bg = null, color = "#e9e2da", font = SANS, weight = 600, align = "center" } = {}) {
  const [c, ctx] = canvas(w, h);
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  const step = h / lines.length;
  lines.forEach(([text, size, col], i) => {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.fillStyle = col || color;
    ctx.fillText(text, align === "center" ? w / 2 : 16, step * (i + 0.5));
  });
  return c;
}

export function gauge() {
  const S = 256;
  const [c, ctx] = canvas(S, S);
  const cx = S / 2;
  ctx.fillStyle = "#f1ebe0";
  ctx.beginPath();
  ctx.arc(cx, cx, cx - 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#1a1a1a";
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI * 0.75 + (i / 20) * Math.PI * 1.5;
    const r0 = cx - 20;
    const r1 = i % 5 === 0 ? cx - 44 : cx - 32;
    ctx.lineWidth = i % 5 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cx + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cx + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.strokeStyle = "#ff4d00";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cx, cx - 24, Math.PI * 1.85, Math.PI * 2.25);
  ctx.stroke();
  ctx.fillStyle = "#1a1a1a";
  ctx.font = `600 22px ${MONO}`;
  ctx.textAlign = "center";
  ctx.fillText("BAR", cx, cx + 58);
  ctx.save();
  ctx.translate(cx, cx);
  ctx.rotate(Math.PI * 0.75 + Math.PI * 1.5 * 0.62);
  ctx.fillStyle = "#c22a00";
  ctx.fillRect(-3, -3, cx - 40, 6);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cx, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#8a8a8a";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cx, cx - 6, 0, Math.PI * 2);
  ctx.stroke();
  return c;
}

/** A soft round sprite for steam, dust and lamps. */
export function softDot(size = 64) {
  const [c, ctx] = canvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.45)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}
