/*
 * Particle assembly. Copy marked [data-ps] waits below the formation line as
 * nothing; when it scrolls up past the line, its glyphs are rasterised, broken
 * into orange and amber grains scattered beneath it, and flown home row by
 * row. Once the grains have landed the live text sharpens in underneath and
 * the grains burn off. All motion runs in the vertex shader; the CPU only
 * rasterises each block once.
 */
const POINT = 0.88; // the formation line, as a fraction of the viewport height
const MAX_PER_BLOCK = 9000;
const MAX_ACTIVE = 60000;
const DUR = 0.95; // seconds for one grain to fly home
const STAGGER = 0.5; // seconds between the top row and the bottom row leaving
const FADE = 0.45;

const VERT = `#version 300 es
layout(location = 0) in vec2 aHome;
layout(location = 1) in vec2 aFrom;
layout(location = 2) in vec2 aMeta;
uniform vec2 uRes, uScroll;
uniform float uTime, uT0, uDur, uSize, uDpr, uFade;
out float vA;
out vec3 vC;
void main() {
  float local = uTime - uT0;
  float t = clamp((local - aMeta.x) / uDur, 0.0, 1.0);
  float e = 1.0 - pow(1.0 - t, 3.0);
  float rest = 1.0 - e;
  float ang = aMeta.y * 6.2831 + uTime * (1.1 + aMeta.y * 1.4);
  vec2 swirl = vec2(cos(ang), sin(ang)) * 38.0 * rest * rest;
  vec2 p = aHome + aFrom * rest + vec2(aFrom.x * 0.35 * rest * rest, 0.0) + swirl;
  vec2 s = (p - uScroll) / uRes * 2.0 - 1.0;
  gl_Position = vec4(s.x, -s.y, 0.0, 1.0);
  gl_PointSize = uSize * uDpr * (1.0 + rest * 0.9);
  float appear = smoothstep(0.0, 0.22, local);
  vA = appear * uFade * (0.45 + 0.55 * e);
  vec3 ember = mix(vec3(1.0, 0.3, 0.0), vec3(1.0, 0.76, 0.24), aMeta.y);
  vC = mix(ember, vec3(0.93), smoothstep(0.7, 1.0, e));
}`;

const FRAG = `#version 300 es
precision mediump float;
in float vA;
in vec3 vC;
out vec4 o;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = dot(d, d);
  if (r > 0.25) discard;
  float soft = 1.0 - smoothstep(0.12, 0.25, r);
  o = vec4(vC * vA * soft, vA * soft);
}`;

export function mountParticles(canvas, selector) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true });
  const els = [...document.querySelectorAll(selector)];
  if (!gl) return { pause() {} };

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  const U = Object.fromEntries(
    ["uRes", "uScroll", "uTime", "uT0", "uDur", "uSize", "uDpr", "uFade"].map((n) => [n, gl.getUniformLocation(prog, n)])
  );
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const scratch = document.createElement("canvas");
  const sctx = scratch.getContext("2d", { willReadFrequently: true });

  const waiting = new Set();
  const batches = [];
  let active = 0;
  let raf = 0;
  let paused = false;
  const clock = () => performance.now() / 1000;

  const reveal = (el) => {
    waiting.delete(el);
    el.classList.add("ps-in");
    el.classList.remove("ps-wait");
  };

  // Hide everything still below the line; whatever is already above it stays put.
  for (const el of els) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.top < innerHeight * POINT) continue;
    el.classList.add("ps-wait");
    waiting.add(el);
  }

  function rasterise(el) {
    const rect = el.getBoundingClientRect();
    const W = Math.ceil(rect.width);
    const H = Math.ceil(rect.height);
    if (W < 2 || H < 2) return null;
    scratch.width = W;
    scratch.height = H;
    sctx.clearRect(0, 0, W, H);
    sctx.fillStyle = "#fff";
    sctx.textBaseline = "alphabetic";

    const range = document.createRange();
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const style = getComputedStyle(node.parentElement);
      if (style.visibility === "hidden" || style.display === "none") continue;
      sctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      if ("letterSpacing" in sctx) sctx.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
      const upper = style.textTransform === "uppercase";
      for (const m of node.data.matchAll(/\S+/g)) {
        range.setStart(node, m.index);
        range.setEnd(node, m.index + m[0].length);
        const r = range.getClientRects()[0];
        if (!r) continue;
        const text = upper ? m[0].toUpperCase() : m[0];
        const metrics = sctx.measureText(text);
        const asc = metrics.fontBoundingBoxAscent ?? metrics.actualBoundingBoxAscent;
        const desc = metrics.fontBoundingBoxDescent ?? metrics.actualBoundingBoxDescent;
        const y = r.top - rect.top + (r.height - (asc + desc)) / 2 + asc;
        sctx.fillText(text, r.left - rect.left, y);
      }
    }

    const data = sctx.getImageData(0, 0, W, H).data;
    const lit = (step) => {
      let n = 0;
      for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) if (data[(y * W + x) * 4 + 3] > 110) n++;
      return n;
    };
    let step = 2;
    const n2 = lit(2);
    if (n2 > MAX_PER_BLOCK) step = Math.ceil(2 * Math.sqrt(n2 / MAX_PER_BLOCK));

    const out = [];
    const ox = rect.left + scrollX;
    const oy = rect.top + scrollY;
    const rise = Math.min(260, 90 + H * 0.6);
    for (let y = 0; y < H; y += step) {
      for (let x = 0; x < W; x += step) {
        if (data[(y * W + x) * 4 + 3] <= 110) continue;
        const seed = Math.random();
        out.push(
          ox + x + (Math.random() - 0.5) * step,
          oy + y + (Math.random() - 0.5) * step,
          (Math.random() - 0.5) * 220,
          rise * (0.45 + Math.random() * 0.75),
          (y / H) * STAGGER + Math.random() * 0.18,
          seed
        );
      }
    }
    return out.length ? new Float32Array(out) : null;
  }

  function start(el) {
    const data = active < MAX_ACTIVE ? rasterise(el) : null;
    if (!data) return reveal(el);
    waiting.delete(el);
    const vao = gl.createVertexArray();
    const buf = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const stride = 6 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 8);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 16);
    gl.bindVertexArray(null);
    const count = data.length / 6;
    active += count;
    batches.push({ el, vao, buf, count, t0: clock(), landAt: STAGGER + 0.18 + DUR * 0.82, shown: false });
    kick();
  }

  function check() {
    for (const el of [...waiting]) {
      const r = el.getBoundingClientRect();
      if (r.bottom < 0) reveal(el); // jumped past it: just show it
      else if (r.top < innerHeight * POINT && r.width > 0) start(el);
    }
  }

  function frame() {
    raf = 0;
    const now = clock();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(innerWidth * dpr);
    const h = Math.round(innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!batches.length) return;

    gl.useProgram(prog);
    gl.uniform2f(U.uRes, innerWidth, innerHeight);
    gl.uniform2f(U.uScroll, scrollX, scrollY);
    gl.uniform1f(U.uTime, now);
    gl.uniform1f(U.uDur, DUR);
    gl.uniform1f(U.uSize, 1.35);
    gl.uniform1f(U.uDpr, dpr);
    for (let i = batches.length - 1; i >= 0; i--) {
      const b = batches[i];
      const local = now - b.t0;
      if (!b.shown && local >= b.landAt) {
        b.shown = true;
        reveal(b.el);
      }
      const fade = b.shown ? 1 - (local - b.landAt) / FADE : 1;
      if (fade <= 0) {
        gl.deleteVertexArray(b.vao);
        gl.deleteBuffer(b.buf);
        active -= b.count;
        batches.splice(i, 1);
        continue;
      }
      gl.uniform1f(U.uT0, b.t0);
      gl.uniform1f(U.uFade, fade);
      gl.bindVertexArray(b.vao);
      gl.drawArrays(gl.POINTS, 0, b.count);
    }
    gl.bindVertexArray(null);
    kick();
  }

  function kick() {
    if (!raf && !paused) raf = requestAnimationFrame(frame);
  }

  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!paused) check();
      if (batches.length) kick();
    });
  };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll, { passive: true });
  // Rasterising needs the real fonts, or the grains land in the fallback's shapes.
  (document.fonts?.ready ?? Promise.resolve()).then(check);

  return {
    pause(on) {
      paused = on;
      if (!on) onScroll();
    },
  };
}
