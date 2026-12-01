/*
 * The tape the lobby is played back from: a little horizontal wobble and
 * line jitter, head-switching noise along the bottom edge, colour bleed to
 * the right, grain, faint scanlines and a soft vignette. It runs after the
 * output pass, on display-ready colour, and fades the picture in on load.
 */
import { Vector2 } from "three";

export const VHSShader = {
  name: "BoltVHS",
  uniforms: {
    tDiffuse: { value: null },
    uRes: { value: new Vector2(1, 1) },
    uTime: { value: 0 },
    uFade: { value: 0 },
    uAmount: { value: 1 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uRes;
    uniform float uTime, uFade, uAmount;
    varying vec2 vUv;
    float hash(vec2 v) { return fract(sin(dot(v, vec2(12.9898, 78.233))) * 43758.5453); }
    float vnoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    vec3 tap(vec2 p) { return texture2D(tDiffuse, clamp(p, vec2(0.001), vec2(0.999))).rgb; }
    void main() {
      vec2 uv = vUv;
      float t = uTime;
      float line = vnoise(vec2(uv.y * 140.0, t * 11.0));
      uv.x += (vnoise(vec2(uv.y * 2.5, t * 0.7)) - 0.5) * 0.0035 * uAmount;
      uv.x += (line - 0.5) * 0.0014 * uAmount;
      float sw = smoothstep(0.03, 0.0, uv.y) * 0.08 * uAmount;
      uv.x += sw * (line - 0.5) * 2.5;
      uv.y += sw * 0.25;

      float px = 1.0 / uRes.x;
      vec3 col;
      col.r = tap(uv + vec2(px * 1.8, 0.0)).r;
      col.g = tap(uv).g;
      col.b = tap(uv - vec2(px * 1.8, 0.0)).b;
      vec3 smear = (tap(uv - vec2(px * 2.0, 0.0)) + tap(uv - vec2(px * 4.0, 0.0)) + tap(uv - vec2(px * 7.0, 0.0))) / 3.0;
      col = mix(col, max(col, smear), 0.3);
      col = mix(col, col.gbr, clamp(sw * 5.0, 0.0, 1.0));

      float g = hash(vUv * uRes + fract(t * 3.7) * vec2(37.0, 91.0)) - 0.5;
      col += g * 0.06 * uAmount;
      col *= 1.0 - 0.06 * (0.5 + 0.5 * sin(vUv.y * uRes.y * 3.14159));
      vec2 d = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
      col *= 1.0 - smoothstep(0.35, 1.25, length(d)) * 0.55;
      col *= uFade;
      col += (hash(vUv * uRes) - 0.5) / 255.0;
      gl_FragColor = vec4(col, 1.0);
    }`,
};
