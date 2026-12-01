/*
 * What the six CRTs in the lobby play: one small animated instrument per
 * strategic initiative, drawn at broadcast resolution so the tube's blur and
 * the VHS pass do the rest. Unfocused sets sit under a layer of snow.
 */
import { LinearFilter } from "three";
import { MONO, canvas, rng, texture } from "./textures.js";

export const SCREEN_W = 320;
export const SCREEN_H = 240;

const ORANGE = "#ff6a1a";
const AMBER = "#ffb070";
const DIM = "rgba(255,180,130,0.28)";
const WHITE = "#f4ece4";
const BG = "#0b0604";

// a few frames of snow, shared by every set
const SNOW = Array.from({ length: 5 }, (_, k) => {
  const [c, ctx] = canvas(SCREEN_W / 2, SCREEN_H / 2);
  const img = ctx.createImageData(c.width, c.height);
  const r = rng(77 + k);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = r() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
});

function frame(ctx, index, title, t) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  ctx.fillStyle = "rgba(255,106,26,0.08)";
  ctx.fillRect(0, 0, SCREEN_W, 22);
  ctx.font = `600 10px ${MONO}`;
  ctx.textBaseline = "middle";
  ctx.fillStyle = ORANGE;
  ctx.fillText(`BOLT/OS  ${String(index + 1).padStart(2, "0")}`, 10, 11);
  ctx.fillStyle = WHITE;
  ctx.textAlign = "right";
  ctx.fillText(title, SCREEN_W - 10, 11);
  ctx.textAlign = "left";
  // a blinking REC dot in the corner
  if (Math.floor(t * 1.5) % 2 === 0) {
    ctx.fillStyle = ORANGE;
    ctx.beginPath();
    ctx.arc(SCREEN_W - 12, SCREEN_H - 12, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function caption(ctx, text) {
  ctx.font = `600 10px ${MONO}`;
  ctx.fillStyle = AMBER;
  ctx.textBaseline = "middle";
  ctx.fillText(text, 10, SCREEN_H - 12);
}

const PAINTERS = {
  /* CEO consultation: a radar sweeping for high-leverage opportunities */
  king(ctx, t) {
    const cx = 160;
    const cy = 128;
    const R = 82;
    ctx.strokeStyle = DIM;
    ctx.lineWidth = 1;
    for (let k = 1; k <= 4; k++) {
      ctx.beginPath();
      ctx.arc(cx, cy, (R * k) / 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx - R, cy);
    ctx.lineTo(cx + R, cy);
    ctx.moveTo(cx, cy - R);
    ctx.lineTo(cx, cy + R);
    ctx.stroke();
    const a = (t * 1.4) % (Math.PI * 2);
    for (let k = 0; k < 24; k++) {
      ctx.strokeStyle = `rgba(255,106,26,${0.5 * (1 - k / 24)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a - k * 0.03) * R, cy + Math.sin(a - k * 0.03) * R);
      ctx.stroke();
    }
    const blips = [
      [0.6, 0.55, "AUTOMATE"],
      [2.3, 0.75, "PRICING"],
      [4.1, 0.4, "SUPPLY"],
      [5.2, 0.85, "SERVICE"],
    ];
    ctx.font = `600 9px ${MONO}`;
    for (const [ba, br, name] of blips) {
      const since = (a - ba + Math.PI * 2) % (Math.PI * 2);
      const glow = Math.max(0, 1 - since / 3);
      const x = cx + Math.cos(ba) * br * R;
      const y = cy + Math.sin(ba) * br * R;
      ctx.fillStyle = `rgba(255,210,170,${0.25 + glow * 0.75})`;
      ctx.fillRect(x - 2, y - 2, 5, 5);
      if (glow > 0.2) ctx.fillText(name, x + 6, y - 4);
    }
    // the king, small, at the centre
    ctx.fillStyle = WHITE;
    ctx.fillRect(cx - 1, cy - 14, 2, 6);
    ctx.fillRect(cx - 3, cy - 12, 6, 2);
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 7);
    ctx.lineTo(cx + 6, cy - 7);
    ctx.lineTo(cx + 4, cy + 6);
    ctx.lineTo(cx + 7, cy + 9);
    ctx.lineTo(cx - 7, cy + 9);
    ctx.lineTo(cx - 4, cy + 6);
    ctx.fill();
    caption(ctx, "HIGH-LEVERAGE OPPORTUNITIES: 4");
  },

  /* Roadmaps: a gantt that fills in as the "today" line walks across */
  roadmap(ctx, t) {
    const x0 = 64;
    const x1 = 304;
    const rows = ["AUDIT", "DATA", "PILOT", "BUILD", "ROLLOUT", "ADOPT"];
    ctx.font = `600 9px ${MONO}`;
    ctx.textBaseline = "middle";
    ["Q1", "Q2", "Q3", "Q4"].forEach((q, i) => {
      const x = x0 + ((x1 - x0) * i) / 4;
      ctx.fillStyle = DIM;
      ctx.fillRect(x, 34, 1, 170);
      ctx.fillStyle = AMBER;
      ctx.fillText(q, x + 4, 40);
    });
    const today = ((t * 0.12) % 1.15) * (x1 - x0) + x0;
    rows.forEach((name, i) => {
      const y = 58 + i * 24;
      const start = x0 + (x1 - x0) * (i * 0.13);
      const end = start + (x1 - x0) * (0.22 + (i % 3) * 0.06);
      ctx.fillStyle = WHITE;
      ctx.fillText(name, 10, y + 5);
      ctx.fillStyle = "rgba(255,106,26,0.18)";
      ctx.fillRect(start, y, end - start, 10);
      ctx.fillStyle = ORANGE;
      ctx.fillRect(start, y, Math.max(0, Math.min(end, today) - start), 10);
      // milestone diamond
      ctx.save();
      ctx.translate(end + 6, y + 5);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = today > end ? WHITE : DIM;
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
    });
    ctx.fillStyle = WHITE;
    ctx.fillRect(Math.min(today, x1), 30, 1, 180);
    caption(ctx, `ROI TRACKED · WEEK ${String(Math.floor(((today - x0) / (x1 - x0)) * 52) % 53).padStart(2, "0")}`);
  },

  /* Operations: work flowing through a process while friction falls */
  flow(ctx, t) {
    const nodes = [
      [40, 70],
      [120, 70],
      [200, 70],
      [280, 70],
      [280, 150],
      [200, 150],
      [120, 150],
      [40, 150],
    ];
    ctx.strokeStyle = DIM;
    ctx.lineWidth = 2;
    ctx.beginPath();
    nodes.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    for (const [x, y] of nodes) {
      ctx.fillStyle = BG;
      ctx.fillRect(x - 14, y - 10, 28, 20);
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 14, y - 10, 28, 20);
    }
    const seg = nodes.length - 1;
    for (let k = 0; k < 9; k++) {
      const p = (t * 0.22 + k / 9) % 1;
      const f = p * seg;
      const i = Math.floor(f);
      const u = f - i;
      const [ax, ay] = nodes[i];
      const [bx, by] = nodes[i + 1];
      ctx.fillStyle = ORANGE;
      ctx.fillRect(ax + (bx - ax) * u - 3, ay + (by - ay) * u - 3, 6, 6);
    }
    const cyc = (t * 0.1) % 1;
    const friction = Math.round(100 - 85 * Math.min(1, cyc * 1.6));
    ctx.font = `600 9px ${MONO}`;
    ctx.fillStyle = WHITE;
    ctx.fillText("FRICTION", 10, 196);
    ctx.fillStyle = "rgba(255,106,26,0.18)";
    ctx.fillRect(70, 190, 200, 10);
    ctx.fillStyle = ORANGE;
    ctx.fillRect(70, 190, 2 * friction, 10);
    ctx.fillStyle = WHITE;
    ctx.fillText(`${friction}%`, 276, 196);
    caption(ctx, "MANUAL STEPS REMOVED: 6 OF 8");
  },

  /* Architectures: a ring of agents passing work between them */
  graph(ctx, t) {
    const cx = 160;
    const cy = 120;
    const n = 9;
    const pts = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + t * 0.15;
      return [cx + Math.cos(a) * 92, cy + Math.sin(a) * 74];
    });
    const edges = [];
    for (let i = 0; i < n; i++) edges.push([i, (i + 1) % n], [i, (i + 3) % n]);
    ctx.lineWidth = 1;
    for (const [a, b] of edges) {
      ctx.strokeStyle = DIM;
      ctx.beginPath();
      ctx.moveTo(...pts[a]);
      ctx.lineTo(...pts[b]);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(...pts[a]);
      ctx.stroke();
    }
    edges.forEach(([a, b], k) => {
      const p = (t * 0.6 + k * 0.137) % 1;
      ctx.fillStyle = k % 3 === 0 ? WHITE : ORANGE;
      ctx.fillRect(pts[a][0] + (pts[b][0] - pts[a][0]) * p - 2, pts[a][1] + (pts[b][1] - pts[a][1]) * p - 2, 4, 4);
    });
    for (const [x, y] of pts) {
      ctx.fillStyle = BG;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = AMBER;
      ctx.stroke();
    }
    ctx.fillStyle = ORANGE;
    ctx.fillRect(cx - 9, cy - 9, 18, 18);
    ctx.fillStyle = BG;
    ctx.font = `700 11px ${MONO}`;
    ctx.textAlign = "center";
    ctx.fillText("AI", cx, cy + 1);
    ctx.textAlign = "left";
    caption(ctx, `AGENTS ONLINE: ${n} · TASKS ${1200 + Math.floor(t * 7) % 800}`);
  },

  /* Dashboards: a live line, bars and a number that will not sit still */
  dash(ctx, t) {
    ctx.strokeStyle = DIM;
    ctx.lineWidth = 1;
    ctx.strokeRect(10, 32, 190, 110);
    ctx.strokeRect(208, 32, 102, 110);
    ctx.strokeRect(10, 150, 300, 64);
    ctx.beginPath();
    for (let x = 0; x <= 186; x += 3) {
      const v = 0.5 + 0.32 * Math.sin((x + t * 40) * 0.04) * Math.cos((x + t * 25) * 0.013) + (x / 186) * 0.25;
      const y = 136 - v * 90;
      if (x === 0) ctx.moveTo(12 + x, y);
      else ctx.lineTo(12 + x, y);
    }
    ctx.strokeStyle = ORANGE;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = `600 9px ${MONO}`;
    ctx.fillStyle = AMBER;
    ctx.fillText("EXECUTION SPEED", 16, 44);
    ctx.fillText("REV / HEAD", 214, 44);
    ctx.font = `700 26px ${MONO}`;
    ctx.fillStyle = WHITE;
    const n = Math.min(4, 1 + Math.floor(((Math.sin(t * 0.4) + 1) / 2) * 4));
    ctx.fillText(`${(1 + (Math.sin(t * 0.4) + 1) * 1.6).toFixed(1)}x`, 214, 84);
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i < n ? ORANGE : "rgba(255,106,26,0.18)";
      ctx.fillRect(214 + i * 23, 104, 18, 28);
    }
    for (let i = 0; i < 18; i++) {
      const h = 10 + 40 * Math.abs(Math.sin(i * 1.3 + t * 0.8));
      ctx.fillStyle = i % 4 === 0 ? WHITE : ORANGE;
      ctx.fillRect(18 + i * 16, 208 - h, 10, h);
    }
    caption(ctx, "LIVE \u00b7 BOARD VIEW");
  },

  /* Governance: a shield, and an audit log that never stops checking */
  shield(ctx, t) {
    const cx = 78;
    const cy = 118;
    ctx.strokeStyle = ORANGE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 60);
    ctx.lineTo(cx + 46, cy - 44);
    ctx.lineTo(cx + 40, cy + 14);
    ctx.quadraticCurveTo(cx + 26, cy + 46, cx, cy + 62);
    ctx.quadraticCurveTo(cx - 26, cy + 46, cx - 40, cy + 14);
    ctx.lineTo(cx - 46, cy - 44);
    ctx.closePath();
    ctx.stroke();
    const pulse = (Math.sin(t * 2) + 1) / 2;
    ctx.strokeStyle = `rgba(244,236,228,${0.6 + pulse * 0.4})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy + 2);
    ctx.lineTo(cx - 5, cy + 18);
    ctx.lineTo(cx + 22, cy - 16);
    ctx.stroke();
    const log = ["POLICY", "PII SCAN", "ACCESS", "MODEL CARD", "BIAS TEST", "AUDIT TRAIL", "RETENTION", "VENDOR"];
    ctx.font = `600 9px ${MONO}`;
    const off = (t * 14) % 18;
    ctx.save();
    ctx.beginPath();
    ctx.rect(144, 30, 170, 180);
    ctx.clip();
    for (let i = 0; i < 12; i++) {
      const y = 40 + i * 18 - off;
      const k = (i + Math.floor(t * 14 / 18)) % log.length;
      ctx.fillStyle = WHITE;
      ctx.fillText(`${log[k].padEnd(12, ".")}`, 150, y);
      ctx.fillStyle = ORANGE;
      ctx.fillText("PASS", 268, y);
    }
    ctx.restore();
    caption(ctx, "COMPLIANCE 100% · AUDITABLE");
  },
};

export class Screen {
  constructor(kind, index, title) {
    this.kind = kind;
    this.index = index;
    this.title = title.toUpperCase().slice(0, 26);
    const [c, ctx] = canvas(SCREEN_W, SCREEN_H);
    this.canvas = c;
    this.ctx = ctx;
    this.texture = texture(c, { aniso: 2 });
    this.texture.minFilter = LinearFilter;
    this.snow = 0.65;
  }

  draw(t) {
    const { ctx } = this;
    frame(ctx, this.index, this.title, t);
    PAINTERS[this.kind](ctx, t);
    // faint raster lines baked into the picture
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    for (let y = 0; y < SCREEN_H; y += 3) ctx.fillRect(0, y, SCREEN_W, 1);
    if (this.snow > 0.02) {
      ctx.globalAlpha = this.snow;
      ctx.globalCompositeOperation = "screen";
      ctx.drawImage(SNOW[(Math.random() * SNOW.length) | 0], 0, 0, SCREEN_W, SCREEN_H);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }
    this.texture.needsUpdate = true;
  }
}
