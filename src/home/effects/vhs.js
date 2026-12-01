/*
 * A VHS layer over the whole page: film grain, faint scanlines, a slow
 * mains-hum brightness beat and the head-switching band that chatters along
 * the bottom edge of a tape. Screen-blended, so it only ever adds light.
 */
const VERT = `#version 300 es
layout(location = 0) in vec2 aPos;
out vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform vec2 uRes;
uniform float uTime, uGrain, uScan, uSwitch, uSwitchH, uBeat;
#define PI 3.14159265
float hash(vec2 v) { return fract(sin(dot(v, vec2(12.9898, 78.233))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }
void main() {
  vec2 uv = vUv;
  float t = uTime;
  float g = hash(floor(uv * uRes) + fract(t * 7.13) * vec2(131.7, 271.3)) - 0.5;
  float band = smoothstep(uSwitchH, 0.0, uv.y) * uSwitch;
  float line = fbm(vec2(uv.y * 90.0, t * 9.0));
  float beat = clamp(fbm(vec2(0.0, uv.y * 1.6 + t * 0.21)) * 0.7 - 0.3, 0.0, 0.12) * uBeat;
  vec3 col = vec3(0.5 + g) * uGrain * 1.6 + beat * 0.45;
  col += vec3(0.92, 0.95, 1.0) * band * 6.0 * (0.35 + line * 0.65);
  float a = clamp(uGrain * 0.9 + band * 6.0 + beat * 0.6, 0.0, 1.0);
  col *= 1.0 - uScan * 0.35 * (sin(uv.y * uRes.y * PI) * 0.5);
  o = vec4(col * a, a);
}`;

const CALM = { grain: 0.085, scan: 0.1, switch: 0.05, switchH: 0.02, beat: 1 };
const LOUD = { grain: 0.2, scan: 0.5, switch: 0.09, switchH: 0.035, beat: 1.4 };

export function mountVHS(canvas, { reducedMotion = false } = {}) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return null;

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
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(
    ["uRes", "uTime", "uGrain", "uScan", "uSwitch", "uSwitchH", "uBeat"].map((n) => [n, gl.getUniformLocation(prog, n)])
  );

  let time = 0;
  let last = performance.now();
  let lastDraw = 0;
  let raf = 0;

  const draw = (now) => {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.round(innerWidth * dpr);
    const h = Math.round(innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const c = document.body.classList.contains("machine") ? LOUD : CALM;
    time += Math.min((now - last) / 1000, 1 / 20) * 0.5;
    last = now;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(U.uRes, w, h);
    gl.uniform1f(U.uTime, time);
    gl.uniform1f(U.uGrain, c.grain);
    gl.uniform1f(U.uScan, c.scan);
    gl.uniform1f(U.uSwitch, reducedMotion ? 0 : c.switch);
    gl.uniform1f(U.uSwitchH, c.switchH);
    gl.uniform1f(U.uBeat, reducedMotion ? 0 : c.beat);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  // Grain reads as film at 30 frames a second, and costs half as much.
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    if (now - lastDraw < 32) return;
    lastDraw = now;
    draw(now);
  };

  if (reducedMotion) {
    draw(performance.now());
    addEventListener("resize", () => draw(performance.now()), { passive: true });
  } else {
    raf = requestAnimationFrame(loop);
    document.addEventListener("visibilitychange", () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    });
  }
  return { destroy: () => cancelAnimationFrame(raf) };
}
