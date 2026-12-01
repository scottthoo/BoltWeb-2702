/*
 * "Scattered effort, assembled into one system." The Bolt mark as a voxel
 * sculpture on the lobby plinth: graphite blocks with hot orange ones among
 * them fly in from all over the room and strike into place top to bottom.
 * Once built, a current of light runs down it every few seconds, the pointer
 * pushes blocks out of place (friction) and a click sends a shockwave
 * through it.
 */
import {
  Color,
  DynamicDrawUsage,
  Euler,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { rng } from "./textures.js";

// Font Awesome 6 "bolt" silhouette (viewBox 448 x 512, y down), reduced to its six corners.
const POLY = [
  [345, 15],
  [40, 280],
  [176, 288],
  [100, 497],
  [410, 232],
  [272, 224],
];
const CELL = 25;
const DEPTH = 2;
const GRAPHITE = ["#5f5b56", "#6e6a64", "#504c48", "#7c7771"];
const HOT = ["#ff4d00", "#e84600", "#ff6a1f"];
const HOT_SHARE = 0.16;

const INTRO_DELAY = 0.5;
const INTRO_SPREAD = 1.2;
const INTRO_DURATION = 1.35;
const WAVE_PERIOD = 6.5;
const WAVE_DURATION = 1.6;
const PUSH_RADIUS = 3.3;
const PULSE_RADIUS = 7;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
const easeOutBack = (x) => 1 + 2.25 * Math.pow(x - 1, 3) + 1.25 * Math.pow(x - 1, 2);

function inside(x, y) {
  let hit = false;
  for (let i = 0, j = POLY.length - 1; i < POLY.length; j = i++) {
    const [xi, yi] = POLY[i];
    const [xj, yj] = POLY[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

function voxels() {
  const cells = [];
  for (let r = 0; r < Math.ceil(512 / CELL); r++)
    for (let c = 0; c < Math.ceil(448 / CELL); c++) if (inside((c + 0.5) * CELL, (r + 0.5) * CELL)) cells.push([c, r]);
  const cs = cells.map(([c]) => c);
  const rs = cells.map(([, r]) => r);
  const cx = (Math.min(...cs) + Math.max(...cs)) / 2;
  const minR = Math.min(...rs);
  const maxR = Math.max(...rs);
  const out = [];
  // origin at the bottom centre, so the sculpture stands on its plinth
  for (const [c, r] of cells) for (let k = 0; k < DEPTH; k++) out.push(new Vector3(c - cx, maxR - r + 0.5, k - (DEPTH - 1) / 2));
  return { points: out, height: maxR - minR + 1 };
}

export class VoxelBolt {
  /** `scale` is metres per voxel. */
  constructor({ scale = 0.085, reducedMotion = false } = {}) {
    this.reducedMotion = reducedMotion;
    this.group = new Group();
    this.inner = new Group();
    this.inner.scale.setScalar(scale);
    this.group.add(this.inner);
    this.time = reducedMotion ? 1e4 : 0;

    const { points, height } = voxels();
    this.height = height;
    this.target = points;
    const n = points.length;
    this.count = n;
    const r = rng(20260705);

    const geometry = new RoundedBoxGeometry(0.9, 0.9, 0.9, 2, 0.12);
    this.glow = new Float32Array(n);
    this.glowAttr = new InstancedBufferAttribute(this.glow, 1);
    this.glowAttr.setUsage(DynamicDrawUsage);
    geometry.setAttribute("aGlow", this.glowAttr);
    const material = new MeshStandardMaterial({ roughness: 0.5, metalness: 0.15 });
    // per-block emission, so the current and the hot blocks really light up
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aGlow;\nvarying float vGlow;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow = aGlow;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vGlow;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.36, 0.08) * vGlow;");
    };
    const mesh = new InstancedMesh(geometry, material, n);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.mesh = mesh;
    this.inner.add(mesh);

    this.startPos = [];
    this.startQuat = [];
    this.spin = [];
    this.delay = new Float32Array(n);
    this.offset = points.map(() => new Vector3());
    this.kick = points.map(() => new Vector3());
    this.hot = new Uint8Array(n);
    const color = new Color();
    for (let i = 0; i < n; i++) {
      const t = points[i];
      // scattered across the room around the plinth, mostly in front of it
      const a = r() * Math.PI * 2;
      const rad = 14 + r() * 16;
      this.startPos.push(new Vector3(Math.cos(a) * rad * 1.3, 6 + Math.sin(a) * rad * 0.6, 8 + r() * 26));
      this.startQuat.push(new Quaternion().setFromEuler(new Euler(r() * 6.3, r() * 6.3, r() * 6.3)));
      this.spin.push(new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize());
      this.delay[i] = ((height - t.y) / height) * INTRO_SPREAD + r() * 0.35;
      const hot = r() < HOT_SHARE;
      this.hot[i] = hot ? 1 : 0;
      color.set(hot ? HOT[(r() * HOT.length) | 0] : GRAPHITE[(r() * GRAPHITE.length) | 0]);
      mesh.setColorAt(i, color);
    }

    this.pointer = null; // local voxel-space point, or null
    this._m = new Matrix4();
    this._p = new Vector3();
    this._q = new Quaternion();
    this._w = new Quaternion();
    this._s = new Vector3(1, 1, 1);
    this._id = new Quaternion();
    this.update(0);
  }

  /** World point → voxel space, for pointer pushing. */
  toLocal(world) {
    return this.inner.worldToLocal(world.clone());
  }

  pulse(local) {
    for (let i = 0; i < this.count; i++) {
      const t = this.target[i];
      const dx = t.x - local.x;
      const dy = t.y - local.y;
      const d = Math.hypot(dx, dy) || 1e-3;
      const f = Math.pow(clamp01(1 - d / PULSE_RADIUS), 1.5);
      if (f <= 0) continue;
      this.kick[i].x += (dx / d) * f * 2.6;
      this.kick[i].y += (dy / d) * f * 2.6;
      this.kick[i].z += f * 5;
      this.glow[i] = Math.max(this.glow[i], f * 3);
    }
    this.flash = 1;
  }

  get assembled() {
    return this.time > INTRO_DELAY + INTRO_SPREAD + 0.35 + INTRO_DURATION;
  }

  update(dt) {
    if (!this.reducedMotion) this.time += dt;
    const time = this.time;
    const sway = this.reducedMotion ? 0 : 1;
    this.inner.rotation.y = -0.14 + sway * Math.sin(time * 0.3) * 0.26;
    this.inner.position.y = sway * Math.sin(time * 0.7) * 0.025;

    const spring = 1 - Math.exp(-dt * 7);
    const kickDecay = Math.exp(-dt * 2.6);
    const glowDecay = Math.exp(-dt * 3);
    const top = this.height;
    const introEnd = INTRO_DELAY + INTRO_SPREAD + 0.35 + INTRO_DURATION;
    const wave = time - introEnd;
    const waveOn = !this.reducedMotion && wave > 0 && wave % WAVE_PERIOD < WAVE_DURATION;
    const waveY = top + 2 - ((wave % WAVE_PERIOD) / WAVE_DURATION) * (top + 4);
    const p = this.pointer;

    for (let i = 0; i < this.count; i++) {
      const t = this.target[i];
      const off = this.offset[i];
      const kick = this.kick[i];
      const a = clamp01((time - INTRO_DELAY - this.delay[i]) / INTRO_DURATION);
      const ep = easeOutBack(a);
      const er = easeOutCubic(a);
      const pos = this._p.lerpVectors(this.startPos[i], t, ep);
      pos.z += Math.sin(Math.PI * er) * 2.5;

      let gx = 0;
      let gy = 0;
      let gz = 0;
      if (p && a >= 1) {
        const dx = t.x - p.x;
        const dy = t.y - p.y;
        const d = Math.hypot(dx, dy) || 1e-3;
        const f = Math.pow(clamp01(1 - d / PUSH_RADIUS), 2);
        gx = (dx / d) * f * 1.3;
        gy = (dy / d) * f * 1.3;
        gz = f * 2.2;
      }
      off.x += (gx - off.x) * spring;
      off.y += (gy - off.y) * spring;
      off.z += (gz - off.z) * spring;
      kick.multiplyScalar(kickDecay);
      pos.add(off).add(kick);

      const disturbance = off.length() + kick.length();
      const q = this._q.slerpQuaternions(this.startQuat[i], this._id, er);
      if (disturbance > 1e-4) q.multiply(this._w.setFromAxisAngle(this.spin[i], disturbance * 0.5));
      this.mesh.setMatrixAt(i, this._m.compose(pos, q, this._s));

      let g = this.glow[i] * glowDecay;
      if (waveOn) g = Math.max(g, Math.exp(-((t.y - waveY) ** 2) / 2.2) * 1.6);
      const base = this.hot[i] ? 0.55 + 0.25 * Math.sin(time * 2 + i) : 0;
      this.glow[i] = Math.max(g, base * Math.min(1, a));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.glowAttr.needsUpdate = true;
  }
}
