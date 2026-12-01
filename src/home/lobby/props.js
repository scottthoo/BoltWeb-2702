/*
 * The furniture of the lobby, built as carpentry rather than imported:
 * the room, the espresso bar, the pile of CRTs, the arcade cabinet, the
 * seed lamp, the pendants and the plinth. Each builder returns its group
 * plus whatever the scene needs to hit-test or animate.
 */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { SANS, MONO, canvas, gauge, label, oakFloor, plaster, rng, skyline, softDot, texture, neonSign } from "./textures.js";

export const ROOM = { x0: -9, x1: 9, z0: -5, z1: 7, h: 4.6, winX1: -1.6, winY0: 0.35, winY1: 4.1 };

const mat = (o) => new MeshStandardMaterial(o);

export function materials() {
  const oakCanvas = oakFloor();
  return {
    floor: mat({ map: texture(oakCanvas, { repeat: [9, 6] }), roughness: 0.38, metalness: 0, envMapIntensity: 0.6 }),
    oak: mat({ map: texture(oakCanvas, { repeat: [1.2, 0.35] }), roughness: 0.5, color: "#c9a07a" }),
    plaster: mat({ map: texture(plaster(), { repeat: [6, 2.5] }), roughness: 0.96 }),
    ceiling: mat({ color: "#100e0d", roughness: 1 }),
    beam: mat({ color: "#1b1715", roughness: 0.9 }),
    blackMetal: mat({ color: "#161616", roughness: 0.42, metalness: 0.6 }),
    mullion: mat({ color: "#070707", roughness: 0.9, metalness: 0.1 }),
    steel: mat({ color: "#e6e6e4", roughness: 0.28, metalness: 0.85 }),
    brass: mat({ color: "#b58c4c", roughness: 0.32, metalness: 1 }),
    concrete: mat({ map: texture(plaster([48, 47, 45]), { repeat: [1, 1] }), roughness: 0.92, color: "#9a9894" }),
    signal: mat({ color: "#ff4d00", roughness: 0.42 }),
    blackPlastic: mat({ color: "#1b1b1b", roughness: 0.55 }),
    cream: mat({ color: "#d8cfbd", roughness: 0.55 }),
    walnut: mat({ color: "#3a281b", roughness: 0.5 }),
    silver: mat({ color: "#8e9096", roughness: 0.35, metalness: 0.7 }),
    ceramic: mat({ color: "#f1ece4", roughness: 0.3 }),
  };
}

/* ------------------------------------------------------------------ room */
export function buildRoom(M) {
  const g = new Group();
  const { x0, x1, z0, z1, h, winX1, winY0, winY1 } = ROOM;
  const W = x1 - x0;
  const D = z1 - z0;

  const floor = new Mesh(new PlaneGeometry(W, D), M.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
  floor.receiveShadow = true;
  g.add(floor);

  const ceiling = new Mesh(new PlaneGeometry(W, D), M.ceiling);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set((x0 + x1) / 2, h, (z0 + z1) / 2);
  g.add(ceiling);
  for (let bx = -7.5; bx <= 7.5; bx += 3) {
    const beam = new Mesh(new BoxGeometry(0.22, 0.32, D), M.beam);
    beam.position.set(bx, h - 0.16, (z0 + z1) / 2);
    g.add(beam);
  }

  // back wall: plaster to the right of the glazing, a sill under it, a header over it
  const wallW = x1 - winX1;
  const wall = new Mesh(new PlaneGeometry(wallW, h), M.plaster);
  wall.position.set(winX1 + wallW / 2, h / 2, z0);
  wall.receiveShadow = true;
  g.add(wall);
  const sill = new Mesh(new BoxGeometry(winX1 - x0, winY0, 0.3), M.plaster);
  sill.position.set((x0 + winX1) / 2, winY0 / 2, z0 + 0.05);
  g.add(sill);
  const header = new Mesh(new BoxGeometry(winX1 - x0, h - winY1, 0.3), M.plaster);
  header.position.set((x0 + winX1) / 2, (h + winY1) / 2, z0 + 0.05);
  g.add(header);
  for (const [x, rot] of [
    [x0, Math.PI / 2],
    [x1, -Math.PI / 2],
  ]) {
    const side = new Mesh(new PlaneGeometry(D, h), M.plaster);
    side.rotation.y = rot;
    side.position.set(x, h / 2, (z0 + z1) / 2);
    g.add(side);
  }
  // skirting along the plaster
  const skirt = new Mesh(new BoxGeometry(wallW, 0.12, 0.03), M.blackMetal);
  skirt.position.set(winX1 + wallW / 2, 0.06, z0 + 0.015);
  g.add(skirt);

  // the glazing: steel mullions and a faint pane, Kuala Lumpur behind it
  const ww = winX1 - x0;
  for (let k = 0; k <= 6; k++) {
    const m = new Mesh(new BoxGeometry(0.07, winY1 - winY0, 0.12), M.mullion);
    m.position.set(x0 + (ww * k) / 6, (winY0 + winY1) / 2, z0 + 0.02);
    g.add(m);
  }
  for (const y of [winY0, 1.55, winY1]) {
    const t = new Mesh(new BoxGeometry(ww, 0.07, 0.12), M.mullion);
    t.position.set((x0 + winX1) / 2, y, z0 + 0.02);
    g.add(t);
  }
  const glass = new Mesh(
    new PlaneGeometry(ww, winY1 - winY0),
    mat({ color: "#0a0d14", roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, envMapIntensity: 1.2 })
  );
  glass.position.set((x0 + winX1) / 2, (winY0 + winY1) / 2, z0 + 0.01);
  g.add(glass);

  const sky = skyline();
  const skyTex = texture(sky.canvas, { aniso: 4 });
  // sized and placed so that, from the lobby camera, the glazing frames the
  // skyline with the horizon at floor level and the spires just inside the head
  const SW = 15;
  const SH = 6.6;
  const city = new Mesh(new PlaneGeometry(SW, SH), new MeshBasicMaterial({ map: skyTex, color: "#a29ea6", fog: false }));
  const cityPos = new Vector3(-8.4, 2.68, z0 - 8.5);
  city.position.copy(cityPos);
  g.add(city);

  // blinking aviation lamps exactly where the painter put the masts
  const dot = new CanvasTexture(softDot());
  const lamps = sky.lights.map(([u, v], i) => {
    const s = new Mesh(
      new PlaneGeometry(0.28, 0.28),
      new MeshBasicMaterial({ map: dot, color: "#ff2a10", transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false })
    );
    s.position.set(cityPos.x + (u - 0.5) * SW, cityPos.y + (v - 0.5) * SH, cityPos.z + 0.05);
    s.userData.phase = i * 0.37;
    g.add(s);
    return s;
  });

  return {
    group: g,
    update(t) {
      for (const s of lamps) s.material.opacity = Math.sin(t * 2.2 + s.userData.phase * 6) > 0.55 ? 1 : 0.08;
    },
  };
}

/* ----------------------------------------------------------- the bar */
export function buildBar(M) {
  const g = new Group();
  const cx = -4.6;
  const cz = -2.75;
  const len = 3.4;
  const depth = 0.66;
  const top = 1.06;

  const body = new Mesh(new BoxGeometry(len, top - 0.06, depth), M.blackPlastic);
  body.position.set(cx, (top - 0.06) / 2, cz);
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  const slab = new Mesh(new BoxGeometry(len + 0.08, 0.06, depth + 0.1), M.oak);
  slab.position.set(cx, top - 0.03, cz + 0.02);
  slab.castShadow = slab.receiveShadow = true;
  g.add(slab);
  // vertical fluting on the front
  const fluteGeo = new BoxGeometry(0.05, top - 0.16, 0.03);
  const flutes = new InstancedMesh(fluteGeo, M.walnut, 54);
  const m4 = new Matrix4();
  for (let i = 0; i < 54; i++) {
    m4.makeTranslation(cx - len / 2 + 0.06 + i * ((len - 0.12) / 53), (top - 0.16) / 2 + 0.04, cz + depth / 2 + 0.015);
    flutes.setMatrixAt(i, m4);
  }
  g.add(flutes);
  const kick = new Mesh(new BoxGeometry(len, 0.06, 0.04), M.signal);
  kick.position.set(cx, 0.03, cz + depth / 2 + 0.02);
  g.add(kick);
  // a warm LED strip tucked under the overhang of the slab
  const strip = new Mesh(new BoxGeometry(len - 0.1, 0.012, 0.012), new MeshBasicMaterial({ color: "#ffb070" }));
  strip.position.set(cx, top - 0.075, cz + depth / 2 + 0.035);
  g.add(strip);
  const wash = new PointLight("#ff9a50", 1.4, 2.4, 2);
  wash.position.set(cx, top - 0.3, cz + depth / 2 + 0.25);
  g.add(wash);

  // the espresso machine
  const em = new Group();
  em.position.set(cx + 0.15, top, cz - 0.05);
  const shell = new Mesh(new RoundedBoxGeometry(0.86, 0.44, 0.52, 3, 0.04), M.steel);
  shell.position.y = 0.42 + 0.22 - 0.02;
  shell.castShadow = true;
  em.add(shell);
  const base = new Mesh(new RoundedBoxGeometry(0.9, 0.12, 0.56, 2, 0.02), M.blackMetal);
  base.position.y = 0.06;
  em.add(base);
  for (const sx of [-0.43, 0.43]) {
    const side = new Mesh(new BoxGeometry(0.02, 0.52, 0.5), M.signal);
    side.position.set(sx, 0.12 + 0.26, 0);
    em.add(side);
  }
  const pillar = new Mesh(new BoxGeometry(0.86, 0.3, 0.38), M.blackMetal);
  pillar.position.set(0, 0.12 + 0.15, -0.08);
  em.add(pillar);
  const tray = new Mesh(new BoxGeometry(0.72, 0.03, 0.22), M.steel);
  tray.position.set(0, 0.135, 0.17);
  em.add(tray);
  // group heads and portafilters
  for (const gx of [-0.2, 0.2]) {
    const head = new Mesh(new CylinderGeometry(0.06, 0.07, 0.08, 24), M.steel);
    head.position.set(gx, 0.38, 0.2);
    em.add(head);
    const basket = new Mesh(new CylinderGeometry(0.05, 0.045, 0.05, 20), M.steel);
    basket.position.set(gx, 0.32, 0.2);
    em.add(basket);
    const handle = new Mesh(new CylinderGeometry(0.018, 0.022, 0.2, 12), M.walnut);
    handle.rotation.x = Math.PI / 2 - 0.25;
    handle.position.set(gx, 0.3, 0.33);
    em.add(handle);
    const cup = new Mesh(new CylinderGeometry(0.034, 0.028, 0.06, 18), M.ceramic);
    cup.position.set(gx, 0.18, 0.2);
    em.add(cup);
  }
  // gauges and badge across the front
  const gaugeTex = texture(gauge());
  for (const gx of [-0.3, 0.3]) {
    const face = new Mesh(new CylinderGeometry(0.055, 0.055, 0.015, 32), [M.steel, mat({ map: gaugeTex, roughness: 0.25 }), M.steel]);
    face.rotation.x = Math.PI / 2;
    face.rotation.y = Math.PI;
    face.position.set(gx, 0.66, 0.265);
    face.rotation.set(Math.PI / 2, 0, 0);
    em.add(face);
  }
  const badge = new Mesh(
    new PlaneGeometry(0.34, 0.085),
    mat({
      map: texture(label([["BOLT · ESPRESSO", 52, "#1a1a1a"]], { w: 512, h: 128, bg: "#ff4d00", font: MONO, weight: 700 })),
      roughness: 0.35,
    })
  );
  badge.position.set(0, 0.66, 0.262);
  em.add(badge);
  // cups warming on top, and the steam wand
  const cupGeo = new CylinderGeometry(0.04, 0.032, 0.07, 18);
  for (let i = 0; i < 6; i++) {
    const c = new Mesh(cupGeo, M.ceramic);
    c.position.set(-0.3 + (i % 3) * 0.12, 0.88 + Math.floor(i / 3) * 0.072, -0.05 + (i % 2) * 0.03);
    em.add(c);
  }
  const wand = new Mesh(
    new TubeGeometry(new CatmullRomCurve3([new Vector3(0.38, 0.5, 0.18), new Vector3(0.46, 0.46, 0.26), new Vector3(0.47, 0.22, 0.27)]), 16, 0.009, 8),
    M.steel
  );
  em.add(wand);
  g.add(em);

  // grinder
  const grinder = new Group();
  grinder.position.set(cx - 0.95, top, cz - 0.08);
  const gb = new Mesh(new RoundedBoxGeometry(0.2, 0.36, 0.26, 2, 0.03), M.blackMetal);
  gb.position.y = 0.18;
  grinder.add(gb);
  const hopper = new Mesh(new CylinderGeometry(0.11, 0.05, 0.22, 24, 1, true), mat({ color: "#6b4a30", transparent: true, opacity: 0.55, roughness: 0.1, side: DoubleSide }));
  hopper.position.y = 0.47;
  grinder.add(hopper);
  const beans = new Mesh(new CylinderGeometry(0.085, 0.05, 0.13, 20), mat({ color: "#2a170c", roughness: 0.7 }));
  beans.position.y = 0.43;
  grinder.add(beans);
  g.add(grinder);

  // stacked cups and a menu board at the other end
  for (let i = 0; i < 4; i++) {
    const c = new Mesh(cupGeo, M.ceramic);
    c.position.set(cx + 1.25, top + 0.035 + i * 0.055, cz + 0.05);
    g.add(c);
  }
  const board = new Mesh(
    new BoxGeometry(0.36, 0.48, 0.02),
    [
      M.walnut,
      M.walnut,
      M.walnut,
      M.walnut,
      mat({
        map: texture(
          label(
            [
              ["HOUSE MENU", 34, "#ff6a1a"],
              ["ESPRESSO", 30],
              ["FLAT WHITE", 30],
              ["POUR-OVER", 30],
              ["COLD BREW", 30],
            ],
            { w: 360, h: 480, bg: "#141110", font: MONO, weight: 600 }
          )
        ),
        roughness: 0.8,
      }),
      M.walnut,
    ]
  );
  board.position.set(cx - 1.45, top + 0.26, cz - 0.12);
  board.rotation.set(-0.12, 0.25, 0);
  g.add(board);

  // two stools in front
  for (const sx of [cx - 0.7, cx + 0.6]) {
    const stool = new Group();
    stool.position.set(sx, 0, cz + 0.85);
    const seat = new Mesh(new CylinderGeometry(0.19, 0.17, 0.05, 28), M.walnut);
    seat.position.y = 0.76;
    seat.castShadow = true;
    stool.add(seat);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.4;
      const leg = new Mesh(new CylinderGeometry(0.012, 0.014, 0.76, 8), M.blackMetal);
      leg.position.set(Math.cos(a) * 0.12, 0.38, Math.sin(a) * 0.12);
      leg.rotation.set(Math.sin(a) * 0.08, 0, -Math.cos(a) * 0.08);
      stool.add(leg);
    }
    const ring = new Mesh(new CylinderGeometry(0.15, 0.15, 0.012, 24, 1, true), M.brass);
    ring.position.y = 0.28;
    stool.add(ring);
    g.add(stool);
  }

  // steam from the group heads
  const N = 70;
  const pos = new Float32Array(N * 3);
  const life = new Float32Array(N);
  const r = rng(5);
  for (let i = 0; i < N; i++) life[i] = r();
  const steamGeo = new BufferGeometry();
  steamGeo.setAttribute("position", new BufferAttribute(pos, 3));
  const steamMat = new PointsMaterial({
    map: new CanvasTexture(softDot()),
    color: "#d9d2c8",
    size: 0.09,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const steam = new Points(steamGeo, steamMat);
  steam.position.copy(em.position);
  g.add(steam);

  // an invisible box to click on
  const hit = new Mesh(new BoxGeometry(1.1, 1.05, 0.8), new MeshBasicMaterial({ visible: false }));
  hit.position.set(em.position.x, top + 0.48, em.position.z);
  g.add(hit);

  return {
    group: g,
    hit,
    focus: new Vector3(em.position.x, top + 0.45, em.position.z),
    update(dt, t, boost = 0) {
      for (let i = 0; i < N; i++) {
        life[i] += dt * (0.32 + (i % 5) * 0.04);
        if (life[i] > 1) life[i] -= 1;
        const L = life[i];
        const side = i % 2 ? 0.2 : -0.2;
        pos[i * 3] = side + Math.sin(L * 7 + i) * 0.04 * L + (i % 3) * 0.01;
        pos[i * 3 + 1] = 0.95 + L * (0.7 + boost * 0.4);
        pos[i * 3 + 2] = 0.1 + Math.cos(L * 5 + i) * 0.03 * L;
      }
      steamGeo.attributes.position.needsUpdate = true;
      steamMat.opacity = 0.16 + boost * 0.12 + Math.sin(t * 0.7) * 0.03;
    },
  };
}

/* -------------------------------------------------------- pendants */
export function buildPendants(M, spots) {
  const g = new Group();
  const shadeGeo = new LatheGeometry(
    [new Vector2(0.03, 0), new Vector2(0.06, -0.02), new Vector2(0.16, -0.12), new Vector2(0.24, -0.26), new Vector2(0.245, -0.27)],
    32
  );
  const inner = mat({ color: "#f2e6d4", emissive: "#ffcf96", emissiveIntensity: 0.9, side: DoubleSide, roughness: 0.6 });
  const pendants = spots.map(([x, z, drop]) => {
    const pivot = new Group();
    pivot.position.set(x, ROOM.h, z);
    const cord = new Mesh(new CylinderGeometry(0.006, 0.006, drop, 6), M.blackMetal);
    cord.position.y = -drop / 2;
    pivot.add(cord);
    const shade = new Mesh(shadeGeo, [M.blackMetal]);
    shade.material = M.blackMetal;
    shade.position.y = -drop;
    pivot.add(shade);
    const lining = new Mesh(shadeGeo, inner);
    lining.scale.setScalar(0.985);
    lining.position.y = -drop - 0.003;
    pivot.add(lining);
    const bulb = new Mesh(new SphereGeometry(0.06, 16, 12), new MeshBasicMaterial({ color: "#fff1d6" }));
    bulb.position.y = -drop - 0.17;
    pivot.add(bulb);
    const light = new PointLight("#ffc98e", 3.2, 6.5, 2);
    light.position.y = -drop - 0.24;
    pivot.add(light);
    const hit = new Mesh(new SphereGeometry(0.28, 8, 6), new MeshBasicMaterial({ visible: false }));
    hit.position.y = -drop - 0.12;
    pivot.add(hit);
    g.add(pivot);
    return { pivot, hit, ax: 0, az: 0, vx: 0, vz: 0, light, drop };
  });
  return {
    group: g,
    pendants,
    /** Damped pendulums: they keep swinging after the pointer has gone. */
    update(dt, t) {
      for (const p of pendants) {
        p.vx += (-2.4 * p.ax - 0.6 * p.vx) * dt;
        p.vz += (-2.4 * p.az - 0.6 * p.vz) * dt;
        p.ax += p.vx * dt;
        p.az += p.vz * dt;
        p.pivot.rotation.z = -p.ax;
        p.pivot.rotation.x = p.az;
        p.light.intensity = 3.2 + Math.sin(t * 13 + p.drop * 9) * 0.05;
      }
    },
    push(p, vx, vz) {
      p.vx += vx;
      p.vz += vz;
    },
  };
}

/* ----------------------------------------------------------- CRTs */
function crt(M, { w, h, d, body, antenna = false, knobs = 2 }, screenTex) {
  const g = new Group();
  const front = new Mesh(new RoundedBoxGeometry(w, h, d * 0.58, 3, Math.min(w, h) * 0.06), body);
  front.position.set(0, h / 2, -d * 0.29);
  front.castShadow = front.receiveShadow = true;
  g.add(front);
  const tail = new Mesh(new CylinderGeometry(0.5 * Math.SQRT2 * 0.5, 0.5 * Math.SQRT2 * 0.92, d * 0.42, 4, 1), body);
  tail.geometry.rotateY(Math.PI / 4);
  tail.geometry.rotateX(Math.PI / 2);
  tail.scale.set(w, h, 1);
  tail.position.set(0, h * 0.52, -d * 0.58 - d * 0.21 + 0.01);
  tail.castShadow = true;
  g.add(tail);

  const sw = w * 0.7;
  const sh = h * 0.72;
  const sx = -w * 0.08;
  const sy = h * 0.53;
  const bezel = new Mesh(new RoundedBoxGeometry(sw + 0.06, sh + 0.06, 0.03, 2, 0.02), M.blackPlastic);
  bezel.position.set(sx, sy, 0.0);
  g.add(bezel);
  const geo = new PlaneGeometry(sw, sh, 12, 10);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / (sw / 2);
    const v = p.getY(i) / (sh / 2);
    p.setZ(i, 0.028 * (1 - u * u * 0.6) * (1 - v * v * 0.6));
  }
  geo.computeVertexNormals();
  const screen = new Mesh(
    geo,
    mat({ color: "#050505", emissive: "#ffffff", emissiveMap: screenTex, emissiveIntensity: 1.35, roughness: 0.3, metalness: 0, envMapIntensity: 0.5 })
  );
  screen.position.set(sx, sy, 0.012);
  g.add(screen);

  // the control column
  const colX = w / 2 - w * 0.1;
  for (let k = 0; k < knobs; k++) {
    const knob = new Mesh(new CylinderGeometry(0.035, 0.04, 0.035, 18), M.silver);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(colX, h * (0.78 - k * 0.2), 0.018);
    g.add(knob);
  }
  const grille = new Group();
  for (let k = 0; k < 6; k++) {
    const slot = new Mesh(new BoxGeometry(w * 0.11, 0.008, 0.004), M.blackPlastic);
    slot.position.set(colX, h * 0.18 + k * 0.025, 0.002);
    grille.add(slot);
  }
  g.add(grille);
  for (const fx of [-w * 0.36, w * 0.36]) {
    const foot = new Mesh(new BoxGeometry(0.08, 0.03, 0.08), M.blackPlastic);
    foot.position.set(fx, -0.015, -d * 0.3);
    g.add(foot);
  }
  if (antenna) {
    for (const s of [-1, 1]) {
      const rod = new Mesh(new CylinderGeometry(0.004, 0.006, 0.6, 6), M.silver);
      rod.position.set(s * 0.12, h + 0.27, -d * 0.4);
      rod.rotation.z = -s * 0.45;
      g.add(rod);
    }
    const knob = new Mesh(new SphereGeometry(0.04, 12, 8), M.blackPlastic);
    knob.position.set(0, h + 0.02, -d * 0.4);
    g.add(knob);
  }
  const hit = new Mesh(new BoxGeometry(w, h, 0.1), new MeshBasicMaterial({ visible: false }));
  hit.position.set(0, h / 2, 0.02);
  g.add(hit);
  return { group: g, hit, screenCenter: new Vector3(sx, sy, 0.02), w, h };
}

export function buildCRTs(M, screens) {
  const g = new Group();
  const base = { x: 3.85, z: -4.25, y: 0.46 };
  const credenza = new Mesh(new BoxGeometry(3.6, base.y, 0.74), M.walnut);
  credenza.position.set(base.x, base.y / 2, base.z - 0.06);
  credenza.castShadow = credenza.receiveShadow = true;
  g.add(credenza);
  const lip = new Mesh(new BoxGeometry(3.64, 0.03, 0.78), M.oak);
  lip.position.set(base.x, base.y - 0.015, base.z - 0.06);
  g.add(lip);

  // reading order: the top row left to right, then the bottom row
  const layout = [
    { x: 2.72, y: 1.25, rot: 0.14, w: 0.86, h: 0.66, d: 0.66, body: M.walnut, knobs: 2 },
    { x: 3.9, y: 1.33, rot: -0.04, w: 0.92, h: 0.7, d: 0.7, body: M.cream, knobs: 2 },
    { x: 4.98, y: 1.21, rot: -0.16, w: 0.8, h: 0.62, d: 0.62, body: M.blackPlastic, antenna: true, knobs: 1 },
    { x: 2.7, y: base.y, rot: 0.08, w: 1.0, h: 0.79, d: 0.8, body: M.cream, knobs: 2 },
    { x: 3.86, y: base.y, rot: 0, w: 1.1, h: 0.87, d: 0.84, body: M.blackPlastic, knobs: 2 },
    { x: 4.98, y: base.y, rot: -0.1, w: 0.96, h: 0.75, d: 0.76, body: M.silver, knobs: 2 },
  ];
  const sets = layout.map((o, i) => {
    const set = crt(M, o, screens[i].texture);
    set.group.position.set(o.x, o.y, base.z + 0.1);
    set.group.rotation.y = o.rot;
    set.hit.userData.screen = i;
    g.add(set.group);
    return set;
  });
  const glow = new PointLight("#ffb08a", 2.6, 6, 2);
  glow.position.set(3.85, 0.7, -2.5);
  g.add(glow);
  return {
    group: g,
    sets,
    glow,
    /** Where to put the camera to look straight into set i. */
    view(i, aspect) {
      const s = sets[i];
      s.group.updateMatrixWorld();
      const center = s.group.localToWorld(s.screenCenter.clone());
      const normal = new Vector3(0, 0, 1).applyQuaternion(s.group.quaternion);
      const fit = Math.max(s.h * 1.9, (s.w * 1.5) / Math.max(0.5, aspect));
      return { center, normal, dist: fit };
    },
  };
}

/* ------------------------------------------------------- arcade */
function marquee() {
  const [c, ctx] = canvas(512, 160);
  const g = ctx.createLinearGradient(0, 0, 512, 0);
  g.addColorStop(0, "#ff4d00");
  g.addColorStop(1, "#ffb000");
  ctx.fillStyle = "#120804";
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = g;
  ctx.font = `800 86px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.letterSpacing = "-3px";
  ctx.fillText("KID GAMES", 256, 76);
  ctx.font = `600 18px ${MONO}`;
  ctx.letterSpacing = "4px";
  ctx.fillStyle = "#ffd9b8";
  ctx.fillText("8 GAMES · SMALL HANDS", 256, 136);
  return c;
}

function sideArt() {
  const [c, ctx] = canvas(512, 1024);
  ctx.fillStyle = "#121212";
  ctx.fillRect(0, 0, 512, 1024);
  const stripes = ["#ff4d00", "#ff7a00", "#ffb000"];
  stripes.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-40, 520 + i * 60);
    ctx.lineTo(560, 300 + i * 60);
    ctx.lineTo(560, 330 + i * 60);
    ctx.lineTo(-40, 550 + i * 60);
    ctx.fill();
  });
  ctx.save();
  ctx.translate(120, 860);
  ctx.rotate(-Math.PI / 2);
  ctx.font = `800 96px ${SANS}`;
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.fillText("1+9=10", 0, 0);
  ctx.restore();
  return c;
}

export class ArcadeScreen {
  constructor() {
    const [c, ctx] = canvas(256, 320);
    this.canvas = c;
    this.ctx = ctx;
    this.texture = texture(c, { aniso: 2 });
    this.blocks = Array.from({ length: 7 }, (_, i) => ({ x: 24 + i * 32, y: -i * 60, v: 30 + (i % 3) * 14, n: 1 + ((i * 7) % 9) }));
  }

  draw(t, dt) {
    const { ctx } = this;
    ctx.fillStyle = "#06040a";
    ctx.fillRect(0, 0, 256, 320);
    ctx.font = `700 22px ${MONO}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const b of this.blocks) {
      b.y += b.v * dt;
      if (b.y > 250) {
        b.y = -30;
        b.n = 1 + ((b.n * 7 + 3) % 9);
      }
      ctx.fillStyle = ["#ff4d00", "#ffb000", "#59d0ff", "#9cff6b"][b.n % 4];
      ctx.fillRect(b.x - 13, b.y - 13, 26, 26);
      ctx.fillStyle = "#06040a";
      ctx.fillText(String(b.n), b.x, b.y + 1);
    }
    ctx.fillStyle = "#ffb000";
    ctx.fillRect(0, 262, 256, 2);
    ctx.font = `700 20px ${MONO}`;
    ctx.fillStyle = "#ffffff";
    ctx.fillText("MAKE TEN!", 128, 284);
    if (Math.floor(t * 2) % 2 === 0) {
      ctx.font = `600 12px ${MONO}`;
      ctx.fillStyle = "#ff8a3d";
      ctx.fillText("PRESS START", 128, 306);
    }
    for (let y = 0; y < 320; y += 3) {
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.fillRect(0, y, 256, 1);
    }
    this.texture.needsUpdate = true;
  }
}

export function buildArcade(M, screen) {
  const g = new Group();
  const W = 0.7;
  const prof = [
    [0, 0],
    [0.78, 0],
    [0.78, 0.86],
    [0.92, 0.94],
    [0.92, 1.0],
    [0.6, 1.08],
    [0.48, 1.58],
    [0.66, 1.62],
    [0.66, 1.88],
    [0, 1.88],
  ];
  const shape = new Shape(prof.map(([x, y]) => new Vector2(x, y)));
  const bodyGeo = new ExtrudeGeometry(shape, { depth: W, bevelEnabled: false });
  bodyGeo.rotateY(-Math.PI / 2);
  bodyGeo.translate(W / 2, 0, -0.46);
  const body = new Mesh(bodyGeo, M.blackPlastic);
  body.castShadow = body.receiveShadow = true;
  g.add(body);

  const artTex = texture(sideArt());
  const artGeo = new ShapeGeometry(shape);
  const uv = artGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 0.92, uv.getY(i) / 1.88);
  for (const s of [1, -1]) {
    const art = new Mesh(artGeo, mat({ map: artTex, roughness: 0.5, side: DoubleSide }));
    art.rotation.y = -Math.PI / 2;
    art.position.set(s * (W / 2 + 0.002), 0, -0.46);
    g.add(art);
  }

  const screenMesh = new Mesh(
    new PlaneGeometry(0.5, 0.48),
    mat({ color: "#000", emissive: "#fff", emissiveMap: screen.texture, emissiveIntensity: 1.25, roughness: 0.1 })
  );
  screenMesh.position.set(0, 1.33, 0.54 - 0.46 + 0.012);
  screenMesh.rotation.x = -Math.atan2(0.12, 0.5);
  g.add(screenMesh);
  const marq = new Mesh(new PlaneGeometry(W - 0.04, 0.22), new MeshBasicMaterial({ map: texture(marquee()), color: "#ffffff" }));
  marq.position.set(0, 1.75, 0.66 - 0.46 + 0.003);
  g.add(marq);
  // control panel: a stick and six buttons
  const panel = new Group();
  panel.position.set(0, 1.04, 0.76 - 0.46);
  panel.rotation.x = Math.atan2(0.08, 0.32);
  const stick = new Mesh(new CylinderGeometry(0.008, 0.008, 0.08, 8), M.silver);
  stick.position.set(-0.17, 0.04, 0);
  panel.add(stick);
  const ball = new Mesh(new SphereGeometry(0.025, 16, 12), M.signal);
  ball.position.set(-0.17, 0.085, 0);
  panel.add(ball);
  const btnColors = ["#ff4d00", "#ffb000", "#59d0ff"];
  for (let k = 0; k < 6; k++) {
    const b = new Mesh(new CylinderGeometry(0.02, 0.02, 0.02, 16), mat({ color: btnColors[k % 3], roughness: 0.3, emissive: btnColors[k % 3], emissiveIntensity: 0.25 }));
    b.position.set(0.02 + (k % 3) * 0.07, 0.01, k < 3 ? -0.03 : 0.04);
    panel.add(b);
  }
  g.add(panel);
  const light = new PointLight("#ff7a2a", 2.2, 3.5, 2);
  light.position.set(0, 1.5, 0.6);
  g.add(light);

  g.position.set(6.55, 0, -3.45);
  g.rotation.y = -0.5;
  const hit = new Mesh(new BoxGeometry(W, 1.9, 0.95), new MeshBasicMaterial({ visible: false }));
  hit.position.set(0, 0.95, 0);
  g.add(hit);
  return {
    group: g,
    hit,
    light,
    view(aspect) {
      g.updateMatrixWorld();
      const center = g.localToWorld(new Vector3(0, 1.42, 0.1));
      const normal = new Vector3(0, 0.12, 1).normalize().applyQuaternion(g.quaternion);
      return { center, normal, dist: Math.max(1.5, 1.1 / Math.max(0.5, aspect)) };
    },
  };
}

/* --------------------------------------------------- seed lamp */
export function buildSeedLamp(M) {
  const g = new Group();
  g.position.set(-1.15, 0, -3.75);
  const foot = new Mesh(new CylinderGeometry(0.18, 0.2, 0.03, 32), M.brass);
  foot.position.y = 0.015;
  g.add(foot);
  const pole = new Mesh(new CylinderGeometry(0.012, 0.012, 1.25, 10), M.brass);
  pole.position.y = 0.64;
  g.add(pole);
  const head = new Group();
  head.position.y = 1.5;
  g.add(head);
  // a golden-angle sphere: every seed is the last one turned by 137.5 degrees
  const N = 360;
  const seeds = new InstancedMesh(
    new SphereGeometry(0.011, 8, 6),
    new MeshBasicMaterial({ color: "#ffd59a" }),
    N
  );
  const m4 = new Matrix4();
  const ga = Math.PI * (3 - Math.sqrt(5));
  const color = new Color();
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const rr = Math.sqrt(1 - y * y);
    const th = ga * i;
    const s = 0.24;
    m4.makeTranslation(Math.cos(th) * rr * s, y * s, Math.sin(th) * rr * s);
    seeds.setMatrixAt(i, m4);
    seeds.setColorAt(i, color.set(i % 21 === 0 ? "#ff6a1a" : "#ffd59a"));
  }
  head.add(seeds);
  const core = new Mesh(new SphereGeometry(0.2, 24, 16), new MeshBasicMaterial({ color: "#ff9a4a", transparent: true, opacity: 0.18, blending: AdditiveBlending, depthWrite: false }));
  head.add(core);
  const halo = new Mesh(
    new PlaneGeometry(0.95, 0.95),
    new MeshBasicMaterial({ map: new CanvasTexture(softDot(128)), color: "#ff9a4a", transparent: true, opacity: 0.18, blending: AdditiveBlending, depthWrite: false })
  );
  head.add(halo);
  const light = new PointLight("#ffb46a", 1.8, 4, 2);
  head.add(light);
  const hit = new Mesh(new SphereGeometry(0.34, 10, 8), new MeshBasicMaterial({ visible: false }));
  hit.position.y = 1.5;
  g.add(hit);
  return {
    group: g,
    hit,
    halo,
    update(dt, t, camera) {
      head.rotation.y += dt * 0.25;
      head.rotation.x = Math.sin(t * 0.3) * 0.2;
      halo.quaternion.copy(camera.quaternion);
      halo.material.opacity = 0.16 + Math.sin(t * 1.3) * 0.03;
    },
    focus: new Vector3(-1.15, 1.5, -3.75),
  };
}

/* ------------------------------------------------------ plinth */
export function buildPlinth(M) {
  const g = new Group();
  g.position.set(0.3, 0, -1.45);
  const block = new Mesh(new BoxGeometry(1.0, 0.86, 1.0), M.concrete);
  block.position.y = 0.43;
  block.castShadow = block.receiveShadow = true;
  g.add(block);
  const capstone = new Mesh(new BoxGeometry(1.06, 0.04, 1.06), M.blackMetal);
  capstone.position.y = 0.88;
  capstone.receiveShadow = true;
  g.add(capstone);
  const plaque = new Mesh(
    new PlaneGeometry(0.62, 0.15),
    mat({
      map: texture(
        label(
          [
            ["FIG. 01", 30, "#3a2a10"],
            ["SCATTERED EFFORT, ONE SYSTEM", 26, "#3a2a10"],
          ],
          { w: 620, h: 150, bg: "#b58c4c", font: MONO, weight: 600 }
        )
      ),
      roughness: 0.3,
      metalness: 0.8,
    })
  );
  plaque.position.set(0, 0.62, 0.502);
  g.add(plaque);
  return { group: g, top: new Vector3(0.3, 0.9, -1.45) };
}

/* ------------------------------------------- neon + ticker mounts */
export function buildSigns(M, tickerTexture) {
  const g = new Group();
  const neonTex = texture(neonSign());
  const neon = new Mesh(
    new PlaneGeometry(2.7, 0.95),
    new MeshBasicMaterial({ map: neonTex, transparent: true, blending: AdditiveBlending, depthWrite: false, color: "#ffffff" })
  );
  neon.position.set(3.85, 3.12, ROOM.z0 + 0.04);
  g.add(neon);
  const neonLight = new PointLight("#ff6a2a", 4.5, 6.5, 2);
  neonLight.position.set(3.85, 3.05, ROOM.z0 + 0.7);
  g.add(neonLight);
  // standoff rods behind the tubes
  for (const sx of [-1.1, -0.35, 0.4, 1.1]) {
    const rod = new Mesh(new CylinderGeometry(0.008, 0.008, 0.06, 6), M.steel);
    rod.rotation.x = Math.PI / 2;
    rod.position.set(3.85 + sx, 3.0, ROOM.z0 + 0.03);
    g.add(rod);
  }

  const housing = new Mesh(new BoxGeometry(10.2, 0.34, 0.16), M.blackMetal);
  housing.position.set(3.8, 4.12, ROOM.z0 + 0.08);
  g.add(housing);
  const led = new Mesh(new PlaneGeometry(10.0, 0.25), new MeshBasicMaterial({ map: tickerTexture, color: "#ffffff" }));
  led.position.set(3.8, 4.12, ROOM.z0 + 0.165);
  g.add(led);
  return { group: g, neon, neonLight };
}

/* --------------------------------------------- the spot and its beam */
export function lightCone(height, radiusBottom) {
  const geo = new CylinderGeometry(0.06, radiusBottom, height, 40, 1, true);
  geo.translate(0, -height / 2, 0);
  const material = new MeshBasicMaterial({ color: "#ffe2bf", transparent: true, opacity: 0.032, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vH;\nvarying vec3 vN;\nvarying vec3 vV;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>\nvH = -position.y / ${height.toFixed(3)};\nvN = normalize(normalMatrix * normal);\nvec4 mvp = modelViewMatrix * vec4(position, 1.0);\nvV = normalize(-mvp.xyz);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vH;\nvarying vec3 vN;\nvarying vec3 vV;")
      .replace(
        "#include <opaque_fragment>",
        "float facing = pow(abs(dot(normalize(vN), normalize(vV))), 2.0);\ndiffuseColor.a *= facing * (1.0 - vH) * (1.0 - vH) * 6.0;\n#include <opaque_fragment>"
      );
  };
  return new Mesh(geo, material);
}

export function dust(count, box) {
  const r = rng(99);
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = box.x + (r() - 0.5) * box.w;
    pos[i * 3 + 1] = box.y0 + r() * (box.y1 - box.y0);
    pos[i * 3 + 2] = box.z + (r() - 0.5) * box.d;
    seed[i] = r();
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  const m = new PointsMaterial({
    map: new CanvasTexture(softDot()),
    color: "#ffe6c8",
    size: 0.022,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const points = new Points(geo, m);
  return {
    points,
    update(dt, t) {
      for (let i = 0; i < count; i++) {
        const s = seed[i];
        pos[i * 3 + 1] += dt * (0.02 + s * 0.03) * (s > 0.5 ? 1 : -1);
        pos[i * 3] += Math.sin(t * 0.3 + s * 20) * dt * 0.02;
        if (pos[i * 3 + 1] > box.y1) pos[i * 3 + 1] = box.y0;
        if (pos[i * 3 + 1] < box.y0) pos[i * 3 + 1] = box.y1;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

