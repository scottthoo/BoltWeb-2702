/*
 * The machine-readable view: the whole site typed out as plain text on an
 * amber CRT. The text is painted onto a 2D canvas and pushed through a WebGL
 * tube: barrel curvature, an aperture grille, scanlines, phosphor halation
 * from the texture's mip chain, a rolling refresh bar and a little flicker.
 * The same index ships as /llms.txt.
 */
import { machineIndex, machineLines } from "../content.js";

const COLORS = {
  p: "#ff5a10",
  d: "#b4531c",
  a: "#ffd2b8",
  h: "#fff1e8",
};

const VERT = `#version 300 es
layout(location = 0) in vec2 aPos;
out vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uTime, uLines;
vec2 curve(vec2 uv) {
  uv = uv * 2.0 - 1.0;
  vec2 off = abs(uv.yx) / vec2(7.5, 6.0);
  uv += uv * off * off;
  return uv * 0.5 + 0.5;
}
void main() {
  vec2 uv = curve(vUv);
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) { o = vec4(0.012, 0.006, 0.003, 1.0); return; }
  vec2 tuv = vec2(uv.x, 1.0 - uv.y);
  float ca = 1.4 / uRes.x;
  vec3 col;
  col.r = texture(uTex, tuv + vec2(ca, 0.0)).r;
  col.g = texture(uTex, tuv).g;
  col.b = texture(uTex, tuv - vec2(ca, 0.0)).b;
  vec3 halo = textureLod(uTex, tuv, 2.5).rgb * 0.55 + textureLod(uTex, tuv, 4.5).rgb * 0.6;
  col = col * 1.15 + halo * 0.55;
  float scan = 0.8 + 0.2 * sin(tuv.y * uLines * 6.2831853);
  col *= scan;
  float m = mod(gl_FragCoord.x, 3.0);
  col *= vec3(m < 1.0 ? 1.0 : 0.82, (m >= 1.0 && m < 2.0) ? 1.0 : 0.82, m >= 2.0 ? 1.0 : 0.82);
  float bar = smoothstep(0.0, 0.15, fract(tuv.y * 0.7 + uTime * 0.07)) * (1.0 - smoothstep(0.15, 0.3, fract(tuv.y * 0.7 + uTime * 0.07)));
  col += col * bar * 0.12;
  float vig = 16.0 * uv.x * uv.y * (1.0 - uv.x) * (1.0 - uv.y);
  col *= pow(vig, 0.28);
  col *= 0.975 + 0.025 * sin(uTime * 113.0);
  col += vec3(0.03, 0.014, 0.006) * vig;
  o = vec4(col, 1.0);
}`;

export function mountMachine(root, { reducedMotion = false } = {}) {
  root.querySelector("#machine-text").textContent = machineIndex();

  // A fresh canvas each time, so closing can release its context for good.
  const old = root.querySelector("#crt");
  const canvas = document.createElement("canvas");
  canvas.id = "crt";
  canvas.setAttribute("aria-hidden", "true");
  old.replaceWith(canvas);

  const gl = canvas.getContext("webgl2", { antialias: false });
  const src = document.createElement("canvas");
  const ctx = src.getContext("2d");
  const raw = machineLines();
  const totalChars = raw.reduce((n, [t]) => n + t.length + 1, 0);

  let W = 0;
  let H = 0;
  let dpr = 1;
  let font = 15;
  let lineH = 22;
  let pad = 40;
  let lines = [];
  let typed = reducedMotion ? totalChars : 0;
  let scroll = 0;
  let follow = true;
  let raf = 0;
  const t0 = performance.now();
  let last = t0;

  const layout = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = Math.round(innerWidth * dpr);
    H = Math.round(innerHeight * dpr);
    canvas.width = W;
    canvas.height = H;
    src.width = W;
    src.height = H;
    const narrow = innerWidth < 700;
    font = Math.round((narrow ? 11 : 15) * dpr);
    lineH = Math.round(font * 1.5);
    pad = Math.round((narrow ? 22 : 64) * dpr);
    ctx.font = `500 ${font}px "Geist Mono Variable", "Geist Mono", ui-monospace, monospace`;
    const charW = ctx.measureText("M").width;
    const cols = Math.max(20, Math.floor((W - pad * 2) / charW));
    // wrap on word boundaries, keeping a line's indent on its continuation
    lines = [];
    for (const [text, role] of raw) {
      if (text.startsWith("\u2500\u2500")) {
        lines.push([text.slice(0, cols), role]); // section rules just stop at the edge
        continue;
      }
      if (text.length <= cols) {
        lines.push([text, role]);
        continue;
      }
      const indent = text.match(/^\s*/)[0] + "  ";
      let rest = text;
      let first = true;
      while (rest.length) {
        const room = first ? cols : cols - indent.length;
        let cut = rest.length <= room ? rest.length : rest.lastIndexOf(" ", room);
        if (cut <= 0) cut = room;
        lines.push([(first ? "" : indent) + rest.slice(0, cut).trimEnd(), role]);
        rest = rest.slice(cut).trimStart();
        first = false;
      }
    }
  };

  const maxScroll = () => Math.max(0, lines.length * lineH + pad * 2 + lineH * 2 - H);

  const paint = (now) => {
    ctx.fillStyle = "#050200";
    ctx.fillRect(0, 0, W, H);
    ctx.font = `500 ${font}px "Geist Mono Variable", "Geist Mono", ui-monospace, monospace`;
    ctx.textBaseline = "top";

    let budget = typed;
    let y = pad + lineH * 1.5 - scroll;
    let cursor = null;
    for (const [text, role] of lines) {
      if (budget <= 0) break;
      const shown = text.slice(0, budget);
      budget -= text.length + 1;
      if (y > -lineH && y < H) {
        ctx.fillStyle = COLORS[role] || COLORS.d;
        ctx.fillText(shown, pad, y);
      }
      cursor = [pad + ctx.measureText(shown).width, y];
      y += lineH;
    }
    if (typed >= totalChars) cursor = [pad, y];
    if (cursor && Math.floor(now / 530) % 2 === 0) {
      ctx.fillStyle = COLORS.p;
      ctx.fillRect(cursor[0] + 2 * dpr, cursor[1], Math.round(font * 0.6), Math.round(font * 1.1));
    }

    // the status line sits on its own strip, so the index scrolls under it
    ctx.fillStyle = "#050200";
    ctx.fillRect(0, 0, W, pad + lineH * 0.6);
    ctx.fillStyle = "rgba(255,90,16,0.35)";
    ctx.fillRect(pad, pad + lineH * 0.3, W - pad * 2, Math.max(1, dpr));
    ctx.fillStyle = COLORS.d;
    const progress = Math.min(100, Math.round((typed / totalChars) * 100));
    ctx.fillText(`agent@bolt ~ $ cat /llms.txt  [${String(progress).padStart(3, " ")}%]`, pad, pad * 0.45);
    return y + scroll;
  };

  // --- GL ---------------------------------------------------------------
  let prog;
  let tex;
  let U;
  if (gl) {
    const compile = (type, s) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, s);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      return sh;
    };
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    U = Object.fromEntries(["uTex", "uRes", "uTime", "uLines"].map((n) => [n, gl.getUniformLocation(prog, n)]));
  }

  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (typed < totalChars) typed = Math.min(totalChars, typed + Math.ceil(dt * 60 * 16));
    const contentBottom = paint(now);
    if (follow) scroll = Math.max(0, Math.min(maxScroll(), contentBottom - H + pad * 1.5));

    if (!gl) return;
    gl.viewport(0, 0, W, H);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(U.uTex, 0);
    gl.uniform2f(U.uRes, W, H);
    gl.uniform1f(U.uTime, (now - t0) / 1000);
    gl.uniform1f(U.uLines, H / (2 * dpr));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  if (!gl) {
    // No WebGL: show the painted canvas itself.
    canvas.replaceWith(src);
    src.id = "crt";
  }

  const scrollBy = (dy) => {
    follow = false;
    scroll = Math.max(0, Math.min(maxScroll(), scroll + dy * dpr));
  };
  const onWheel = (e) => {
    e.preventDefault();
    scrollBy(e.deltaY);
  };
  const onKey = (e) => {
    const step = { ArrowDown: 40, ArrowUp: -40, PageDown: innerHeight * 0.8, PageUp: -innerHeight * 0.8, " ": innerHeight * 0.8 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    typed = totalChars;
    scrollBy(step);
  };
  let touchY = null;
  const onTouchStart = (e) => (touchY = e.touches[0].clientY);
  const onTouchMove = (e) => {
    if (touchY === null) return;
    e.preventDefault();
    scrollBy(touchY - e.touches[0].clientY);
    touchY = e.touches[0].clientY;
  };
  const onClick = () => (typed = totalChars);

  layout();
  root.addEventListener("wheel", onWheel, { passive: false });
  root.addEventListener("touchstart", onTouchStart, { passive: true });
  root.addEventListener("touchmove", onTouchMove, { passive: false });
  root.addEventListener("click", onClick);
  document.addEventListener("keydown", onKey);
  addEventListener("resize", layout);
  raf = requestAnimationFrame(frame);

  return {
    destroy() {
      cancelAnimationFrame(raf);
      root.removeEventListener("wheel", onWheel);
      root.removeEventListener("touchstart", onTouchStart);
      root.removeEventListener("touchmove", onTouchMove);
      root.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      removeEventListener("resize", layout);
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
