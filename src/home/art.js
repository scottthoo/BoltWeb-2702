/*
 * Generative covers for the outcome cards, one instrument per engagement:
 * tangled supply routes pulling straight, onboarding running three times
 * faster with agents on it, and an audit trail stamping every record.
 * Drawn on 2D canvases, and only while they are on screen.
 */
const MONO = '"Geist Mono Variable", "Geist Mono", ui-monospace, monospace';
const INK = "rgba(230,230,230,";
const ORANGE = "#ff4d00";

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dotGrid(ctx, w, h, step, alpha) {
  ctx.fillStyle = `${INK}${alpha})`;
  for (let y = step / 2; y < h; y += step) for (let x = step / 2; x < w; x += step) ctx.fillRect(x, y, 1, 1);
}

function readout(ctx, s, lines, x, y) {
  ctx.font = `600 ${11 * s}px ${MONO}`;
  ctx.textBaseline = "top";
  lines.forEach(([text, color], i) => {
    ctx.fillStyle = color;
    ctx.fillText(text, x, y + i * 16 * s);
  });
}

/* Enterprise logistics: routes between depots straighten out as friction drops. */
function routes() {
  const r = rng(40);
  // depots on a jittered 3 x 4 grid, so they spread over the whole card
  const nodes = [];
  for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 3; gx++) nodes.push([0.18 + gx * 0.32 + (r() - 0.5) * 0.18, 0.14 + gy * 0.2 + (r() - 0.5) * 0.1]);
  const links = [];
  for (let i = 0; i < nodes.length; i++) {
    const j = (i + 1 + Math.floor(r() * 3)) % nodes.length;
    links.push([i, j, r() * 10, r()]);
    if (r() < 0.5) links.push([i, (i + 4) % nodes.length, r() * 10, r()]);
  }
  return (ctx, w, h, t, s) => {
    ctx.fillStyle = "#050505";
    ctx.fillRect(0, 0, w, h);
    dotGrid(ctx, w, h, 14 * s, 0.09);
    const cycle = (t % 9) / 9;
    const calm = Math.min(1, Math.max(0, (cycle - 0.15) / 0.45)); // 0 tangled, 1 straight
    const ease = calm * calm * (3 - 2 * calm);
    const P = (i) => [nodes[i][0] * w, nodes[i][1] * h];
    const path = ([a, b, ph], k) => {
      const [ax, ay] = P(a);
      const [bx, by] = P(b);
      const nx = -(by - ay);
      const ny = bx - ax;
      const len = Math.hypot(nx, ny) || 1;
      const amp = (1 - ease) * 0.22;
      const u = k;
      const wob = Math.sin(u * Math.PI * 3 + ph) * Math.sin(u * Math.PI) * amp;
      return [ax + (bx - ax) * u + (nx / len) * wob * len, ay + (by - ay) * u + (ny / len) * wob * len];
    };
    ctx.lineWidth = 1 * s;
    for (const L of links) {
      ctx.strokeStyle = `${INK}${0.18 + ease * 0.22})`;
      ctx.beginPath();
      for (let k = 0; k <= 1.0001; k += 0.04) {
        const [x, y] = path(L, k);
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      const speed = 0.12 + ease * 0.22;
      const [x, y] = path(L, (t * speed + L[3]) % 1);
      ctx.fillStyle = ORANGE;
      ctx.fillRect(x - 2 * s, y - 2 * s, 4 * s, 4 * s);
    }
    for (let i = 0; i < nodes.length; i++) {
      const [x, y] = P(i);
      ctx.fillStyle = "#050505";
      ctx.fillRect(x - 5 * s, y - 5 * s, 10 * s, 10 * s);
      ctx.strokeStyle = `${INK}0.8)`;
      ctx.strokeRect(x - 5 * s, y - 5 * s, 10 * s, 10 * s);
    }
    const friction = Math.round(100 - 40 * ease);
    readout(ctx, s, [[`FRICTION INDEX  ${friction}`, `${INK}0.85)`], [`ROUTES  ${links.length}`, `${INK}0.45)`]], 16 * s, h - 46 * s);
  };
}

/* FinTech onboarding: the same stages, before and with agents. */
function funnel() {
  const stages = ["APPLY", "KYC", "DOCS", "SCORE", "LIVE"];
  const lanes = [
    { y: 0.36, speed: 0.045, tag: "BEFORE", n: 7 },
    { y: 0.7, speed: 0.135, tag: "WITH AGENTS", n: 7 },
  ];
  return (ctx, w, h, t, s) => {
    ctx.fillStyle = "#050505";
    ctx.fillRect(0, 0, w, h);
    dotGrid(ctx, w, h, 14 * s, 0.07);
    const x0 = 0.12 * w;
    const x1 = 0.9 * w;
    ctx.font = `600 ${9 * s}px ${MONO}`;
    ctx.textBaseline = "middle";
    stages.forEach((name, i) => {
      const x = x0 + ((x1 - x0) * i) / (stages.length - 1);
      ctx.fillStyle = `${INK}0.12)`;
      ctx.fillRect(x, 0.18 * h, 1 * s, 0.68 * h);
      ctx.fillStyle = `${INK}0.5)`;
      ctx.textAlign = "center";
      ctx.fillText(name, x, 0.13 * h);
    });
    ctx.textAlign = "left";
    for (const lane of lanes) {
      const y = lane.y * h;
      ctx.fillStyle = `${INK}0.16)`;
      ctx.fillRect(x0, y, x1 - x0, 1 * s);
      ctx.fillStyle = lane.tag === "BEFORE" ? `${INK}0.55)` : ORANGE;
      ctx.fillText(lane.tag, x0, y - 16 * s);
      for (let k = 0; k < lane.n; k++) {
        const p = (t * lane.speed + k / lane.n) % 1;
        // the slow lane stalls at every gate
        const stalled = lane.tag === "BEFORE" ? Math.floor(p * 4) / 4 + Math.pow((p * 4) % 1, 3) / 4 : p;
        const x = x0 + (x1 - x0) * stalled;
        ctx.fillStyle = lane.tag === "BEFORE" ? `${INK}0.85)` : "#ffd2b8";
        ctx.beginPath();
        ctx.arc(x, y, 4 * s, 0, Math.PI * 2);
        ctx.fill();
        if (lane.tag !== "BEFORE") {
          ctx.strokeStyle = ORANGE;
          ctx.lineWidth = 1 * s;
          ctx.beginPath();
          ctx.arc(x, y, 8 * s, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    readout(ctx, s, [["ONBOARDING SPEED  3×", `${INK}0.85)`]], 16 * s, h - 30 * s);
  };
}

/* Healthcare ops: every record in the trail gets traced and stamped. */
function ledger() {
  const r = rng(77);
  const hex = () => Array.from({ length: 8 }, () => "0123456789abcdef"[(r() * 16) | 0]).join("");
  const rows = Array.from({ length: 40 }, (_, i) => ({ id: hex(), kind: ["LAB", "RX", "CLAIM", "ADMIT", "AUDIT"][i % 5] }));
  return (ctx, w, h, t, s) => {
    ctx.fillStyle = "#050505";
    ctx.fillRect(0, 0, w, h);
    dotGrid(ctx, w, h, 14 * s, 0.07);
    const rowH = 26 * s;
    const off = (t * 18 * s) % rowH;
    const first = Math.floor((t * 18 * s) / rowH);
    ctx.font = `600 ${10 * s}px ${MONO}`;
    ctx.textBaseline = "middle";
    const left = 18 * s;
    const top = 62 * s;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top - 10 * s, w, h - top - 40 * s);
    ctx.clip();
    for (let k = 0; k < Math.ceil(h / rowH) + 1; k++) {
      const row = rows[(first + k) % rows.length];
      const y = top + k * rowH - off;
      const stamped = y < h * 0.62;
      ctx.fillStyle = `${INK}0.14)`;
      ctx.fillRect(left, y + rowH / 2 - 1, w - left * 2, 1 * s);
      ctx.fillStyle = `${INK}0.55)`;
      ctx.fillText(`0x${row.id}`, left, y);
      ctx.fillStyle = `${INK}0.85)`;
      ctx.fillText(row.kind, left + 96 * s, y);
      // the trace line back to the source
      ctx.fillStyle = `${INK}0.25)`;
      ctx.fillRect(left + 150 * s, y, Math.max(0, w - left * 2 - 200 * s), 1 * s);
      ctx.fillStyle = stamped ? ORANGE : `${INK}0.3)`;
      ctx.fillText(stamped ? "✓ FILED" : "…", w - left - 60 * s, y);
    }
    ctx.restore();
    readout(ctx, s, [["COMPLIANCE  100%", `${INK}0.85)`]], 16 * s, h - 30 * s);
  };
}

const ARTS = { routes, funnel, ledger };

export function mountArt(canvas, { reducedMotion = false } = {}) {
  const paint = ARTS[canvas.dataset.art]?.();
  if (!paint) return;
  const ctx = canvas.getContext("2d");
  let visible = false;
  let w = 0;
  let h = 0;
  let s = 1;
  const size = () => {
    const r = canvas.getBoundingClientRect();
    s = Math.min(2, devicePixelRatio || 1);
    const nw = Math.round(r.width * s);
    const nh = Math.round(r.height * s);
    if (nw !== w || nh !== h) {
      w = canvas.width = nw;
      h = canvas.height = nh;
    }
  };
  new IntersectionObserver(([e]) => (visible = e.isIntersecting), { rootMargin: "100px 0px" }).observe(canvas);
  const t0 = performance.now();
  let lastDraw = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (!visible || now - lastDraw < 32) return;
    lastDraw = now;
    size();
    if (w && h) paint(ctx, w, h, reducedMotion ? 6 : (now - t0) / 1000, s);
  };
  size();
  if (w && h) paint(ctx, w, h, 6, s);
  if (!reducedMotion) requestAnimationFrame(frame);
}
