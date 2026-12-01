/*
 * Kuala Lumpur after dark, behind the footer: an engraved, hidden-line city
 * the camera drives into forever along a lit avenue, the twin towers and the
 * telecom tower standing on the horizon it never reaches. Every block is one
 * instanced box; its edges, floor lines and lit windows are drawn in the
 * fragment shader from the box's own dimensions, so the whole city is three
 * draw calls.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from "three";

const TILE = 180; // depth of one repeating stretch of city
const SPEED = 9; // metres a second
const FOG = new Color("#060606");

const blockVert = /* glsl */ `
  attribute float aSeed;
  varying vec3 vLocal;
  varying vec3 vHalf;
  varying vec3 vN;
  varying float vDepth;
  varying float vSeed;
  void main() {
    vec3 s = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    vHalf = s * 0.5;
    vLocal = (position - vec3(0.0, 0.5, 0.0)) * s; // the unit box stands on its base
    vN = normal;
    vSeed = aSeed;
    vec4 mv = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;

const blockFrag = /* glsl */ `
  uniform vec3 uLine, uFill, uFog;
  uniform float uNear, uFar, uTime, uLit;
  varying vec3 vLocal;
  varying vec3 vHalf;
  varying vec3 vN;
  varying float vDepth;
  varying float vSeed;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec3 n = abs(vN);
    vec2 q;
    vec2 h;
    if (n.x > 0.5) { q = vLocal.zy; h = vHalf.zy; }
    else if (n.y > 0.5) { q = vLocal.xz; h = vHalf.xz; }
    else { q = vLocal.xy; h = vHalf.xy; }
    vec2 d2 = h - abs(q);
    float d = min(d2.x, d2.y);
    float edge = 1.0 - smoothstep(0.0, fwidth(d) * 1.4, d);
    vec3 col = uFill;
    float glow = 0.0;
    vec3 win = vec3(0.0);
    if (n.y < 0.5) {
      float fy = q.y + h.y;
      float fu = (fy / 3.4);
      float floorLine = abs(fract(fu + 0.5) - 0.5) * 3.4;
      float fl = (1.0 - smoothstep(0.0, fwidth(fy) * 1.2, floorLine)) * 0.22;
      col = mix(col, uLine, fl);
      vec2 cell = floor(vec2((q.x + h.x) / 1.7, fu));
      float r = hash(cell + vSeed * 91.7 + n.x * 13.0);
      vec2 f = fract(vec2((q.x + h.x) / 1.7, fu));
      float inWin = step(0.3, f.x) * step(f.x, 0.7) * step(0.42, f.y) * step(f.y, 0.72);
      float flick = step(0.995, hash(cell + floor(uTime * 0.5) + vSeed));
      float lit = step(1.0 - uLit, r) * (1.0 - flick) * step(fy, h.y * 2.0 - 1.0);
      win = mix(vec3(1.0, 0.64, 0.34), vec3(1.0, 0.32, 0.05), step(0.93, hash(cell * 1.7 + vSeed))) * lit * inWin;
    }
    col = mix(col, uLine, edge * 0.9);
    col += win * 0.8;
    float fog = smoothstep(uNear, uFar, vDepth);
    gl_FragColor = vec4(mix(col, uFog, fog), 1.0);
  }`;

const groundVert = /* glsl */ `
  varying vec3 vW;
  varying float vDepth;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    vec4 mv = viewMatrix * w;
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;

const groundFrag = /* glsl */ `
  uniform vec3 uFog;
  uniform float uScroll, uNear, uFar;
  varying vec3 vW;
  varying float vDepth;
  float line(float x, float period) {
    float d = abs(fract(x / period + 0.5) - 0.5) * period;
    return 1.0 - smoothstep(0.0, fwidth(x) * 1.2, d);
  }
  void main() {
    float z = vW.z - uScroll;
    vec3 col = vec3(0.012);
    float grid = max(line(vW.x, 14.0), line(z, 14.0)) * 0.16;
    float avenue = step(abs(vW.x), 7.0);
    grid *= 1.0 - avenue;
    float edges = (1.0 - smoothstep(0.0, fwidth(vW.x) * 1.5, abs(abs(vW.x) - 7.0))) * 0.6;
    float dash = (1.0 - smoothstep(0.0, fwidth(vW.x) * 1.5, abs(vW.x))) * step(0.5, fract(z / 6.0)) * 0.55;
    float lanes = (1.0 - smoothstep(0.0, fwidth(vW.x) * 1.2, abs(abs(vW.x) - 3.5))) * step(0.7, fract(z / 4.0)) * 0.25;
    col += vec3(0.86, 0.8, 0.74) * (grid + edges + lanes);
    col += vec3(1.0, 0.55, 0.2) * dash;
    col += vec3(1.0, 0.45, 0.15) * avenue * 0.025;
    float fog = smoothstep(uNear, uFar, vDepth);
    gl_FragColor = vec4(mix(col, uFog, fog), 1.0);
  }`;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sky() {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 512;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, "#030303");
  g.addColorStop(0.5, "#08070a");
  g.addColorStop(0.7, "#1c0f0a");
  g.addColorStop(0.78, "#3a1a0c");
  g.addColorStop(0.84, "#120a07");
  g.addColorStop(1, "#060606");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 512);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function blockMaterial(lit) {
  return new ShaderMaterial({
    vertexShader: blockVert,
    fragmentShader: blockFrag,
    uniforms: {
      uLine: { value: new Color("#9d958c") },
      uFill: { value: new Color("#070707") },
      uFog: { value: FOG },
      uNear: { value: 20 },
      uFar: { value: 190 },
      uTime: { value: 0 },
      uLit: { value: lit },
    },
  });
}

export async function mountCity(canvas, { reducedMotion = false } = {}) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  renderer.outputColorSpace = SRGBColorSpace;
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(dpr);

  const scene = new Scene();
  scene.background = sky();
  const camera = new PerspectiveCamera(42, 1, 0.5, 900);
  camera.position.set(0, 26, 12);
  camera.lookAt(0, 8, -150);

  /* the city: two identical stretches leapfrogging each other */
  const r = rng(3101);
  const lots = [];
  for (let z = -6; z > -TILE; z -= 14) {
    for (let x = -84; x <= 84; x += 14) {
      if (Math.abs(x) < 14) continue; // the avenue
      if (r() < 0.12) continue; // a gap: a square, a car park
      const near = Math.abs(x) < 30 ? 1 : 0.8;
      const tall = r() < 0.12;
      const h = (tall ? 34 + r() * 46 : 5 + Math.pow(r(), 1.7) * 26) * near;
      const w = 7 + r() * 5;
      const d = 7 + r() * 5;
      lots.push([x + (r() - 0.5) * 2, h, z - (r() - 0.5) * 2, w, d, r()]);
      if (tall && r() < 0.6) lots.push([x, h + 6, z, w * 0.6, d * 0.6, r()]); // a setback crown
    }
  }
  const box = new BoxGeometry(1, 1, 1);
  box.translate(0, 0.5, 0);
  const tiles = [0, 1].map(() => {
    const mesh = new InstancedMesh(box, blockMaterial(0.16), lots.length);
    const seeds = new Float32Array(lots.length);
    const m = new Matrix4();
    lots.forEach(([x, h, z, w, d, s], i) => {
      m.makeScale(w, h, d).setPosition(x, 0, z);
      mesh.setMatrixAt(i, m);
      seeds[i] = s;
    });
    mesh.geometry = box.clone();
    mesh.geometry.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 1));
    mesh.frustumCulled = false;
    const group = new Group();
    group.add(mesh);
    scene.add(group);
    return { group, mesh };
  });
  tiles[1].group.position.z = -TILE;

  /* landmarks on the horizon: twin towers with a bridge, and the telecom tower */
  const marks = [];
  const tower = (cx) => {
    const tiers = [
      [16, 0, 70],
      [14, 70, 98],
      [12, 98, 116],
      [9.5, 116, 128],
      [7, 128, 137],
      [4.5, 137, 143],
      [1, 143, 175],
    ];
    for (const [w, y0, y1] of tiers) marks.push([cx, y0, y1, w, w, 0.5]);
  };
  // set wide of the avenue, so they stand clear of the card in the middle
  tower(-150);
  tower(-118);
  marks.push([-134, 66, 69, 30, 3, 0.2]); // skybridge
  marks.push([150, 0, 92, 4, 4, 0.1]); // telecom shaft
  marks.push([150, 92, 104, 16, 16, 0.9]); // the pod
  marks.push([150, 104, 140, 1, 1, 0.1]); // mast
  const landmark = new InstancedMesh(box, blockMaterial(0.35), marks.length);
  {
    const m = new Matrix4();
    const seeds = new Float32Array(marks.length);
    marks.forEach(([x, y0, y1, w, d, s], i) => {
      m.makeScale(w, y1 - y0, d).setPosition(x, y0, 0);
      landmark.setMatrixAt(i, m);
      seeds[i] = s;
    });
    landmark.geometry = box.clone();
    landmark.geometry.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 1));
    landmark.material.uniforms.uNear.value = 200;
    landmark.material.uniforms.uFar.value = 900;
    landmark.material.uniforms.uLine.value = new Color("#e6ddd2");
  }
  landmark.position.set(0, 0, -360);
  landmark.frustumCulled = false;
  scene.add(landmark);

  const ground = new Mesh(
    new PlaneGeometry(400, 900),
    new ShaderMaterial({
      vertexShader: groundVert,
      fragmentShader: groundFrag,
      uniforms: { uFog: { value: FOG }, uScroll: { value: 0 }, uNear: { value: 30 }, uFar: { value: 260 } },
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = -400;
  scene.add(ground);

  /* traffic: headlights coming, tail lights going */
  const CARS = 90;
  const carPos = new Float32Array(CARS * 3);
  const carCol = new Float32Array(CARS * 3);
  const carSpeed = new Float32Array(CARS);
  const cr = rng(8);
  for (let i = 0; i < CARS; i++) {
    const coming = i % 2 === 0;
    // Malaysia drives on the left: our side of the avenue pulls away, the far side comes at us
    carPos[i * 3] = (coming ? 1 : -1) * (i % 4 < 2 ? 1.75 : 5.25);
    carPos[i * 3 + 1] = 0.6;
    carPos[i * 3 + 2] = -cr() * 300;
    carSpeed[i] = (coming ? 1 : -1) * (10 + cr() * 9);
    const c = coming ? [1, 0.93, 0.8] : [1, 0.22, 0.06];
    carCol.set(c, i * 3);
  }
  const carGeo = new BufferGeometry();
  carGeo.setAttribute("position", new BufferAttribute(carPos, 3));
  carGeo.setAttribute("color", new BufferAttribute(carCol, 3));
  const carMat = new ShaderMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uDpr: { value: dpr } },
    vertexShader: /* glsl */ `
      uniform float uDpr;
      varying vec3 vC;
      varying float vF;
      void main() {
        vC = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vF = 1.0 - smoothstep(20.0, 260.0, -mv.z);
        gl_PointSize = clamp(260.0 / -mv.z, 1.5, 9.0) * uDpr;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC;
      varying float vF;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vC * a * vF, a * vF);
      }`,
  });
  scene.add(new Points(carGeo, carMat));

  /* stars */
  {
    const n = 260;
    const p = new Float32Array(n * 3);
    const sr = rng(4);
    for (let i = 0; i < n; i++) {
      const a = (sr() - 0.5) * 2.2;
      const e = 0.12 + sr() * 0.6;
      p.set([Math.sin(a) * 700, Math.sin(e) * 700, -Math.cos(a) * 700], i * 3);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(p, 3));
    const m = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: "void main(){ gl_PointSize = 1.6; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "void main(){ gl_FragColor = vec4(vec3(0.8), 0.55); }",
    });
    scene.add(new Points(g, m));
  }

  /* sizing, visibility, loop */
  let W = 0;
  let H = 0;
  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    W = w;
    H = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the horizon low on tall cards, so the towers clear the signup card
    camera.fov = w / h < 1 ? 58 : 42;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(canvas);

  let visible = false;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(canvas);

  let travelled = 0;
  let last = performance.now();
  let lastDraw = 0;
  const look = new Vector3(0, 8, -150);
  const frame = (now) => {
    requestAnimationFrame(frame);
    if (!visible || document.hidden) {
      last = now;
      return;
    }
    if (now - lastDraw < 32) return; // thirty frames a second is plenty for a drive
    lastDraw = now;
    resize();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const step = reducedMotion ? 0 : dt * SPEED;
    travelled += step;
    for (const t of tiles) {
      t.group.position.z += step;
      if (t.group.position.z > TILE) t.group.position.z -= TILE * 2;
      t.mesh.material.uniforms.uTime.value = now / 1000;
    }
    ground.material.uniforms.uScroll.value = travelled;
    for (let i = 0; i < CARS; i++) {
      carPos[i * 3 + 2] += (carSpeed[i] + SPEED) * (reducedMotion ? 0 : dt);
      if (carPos[i * 3 + 2] > 10) carPos[i * 3 + 2] -= 310;
      if (carPos[i * 3 + 2] < -300) carPos[i * 3 + 2] += 310;
    }
    carGeo.attributes.position.needsUpdate = true;
    const sway = reducedMotion ? 0 : Math.sin(now / 5200) * 2.2;
    camera.position.x = sway;
    look.x = sway * 0.4;
    camera.lookAt(look);
    renderer.render(scene, camera);
  };
  resize();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
