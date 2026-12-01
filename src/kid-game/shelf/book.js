/*
 * One game, bound as a hardcover: two cloth boards, a rounded spine, a block
 * of pages and two loose leaves that turn (and bend as they turn).
 *
 * The book faces +z with its spine on -x. Its origin is the middle of the
 * book, so the shelf stands it on its bottom edge at y = h / 2.
 *
 * It opens as a row of "elements" turned in order, each with a progress from
 * 0 (closed, on the right) to 1 (turned over to the left):
 *   0  the front cover      1  the first leaf      2  the second leaf
 * The spread on show is the count of elements turned:
 *   0  cover                       1  endpaper | title page
 *   2  how to play | practise      3  ready, set | play!
 */
import {
  BackSide,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
} from "three";
import { paintBack, paintCover, paintSpine } from "./paint.js";

const BOARD = 0.026; // board thickness
const SQUARE = 0.022; // how far the boards stand proud of the pages
const GUTTER = 0.008; // from the spine to the first page
const LEAF_SEGMENTS = 22;
const PAPER = 0xf4eee2;

/** How far past flat each element rests when turned: later leaves ride higher. */
const TURNED_LIFT = [0.02, 0.075, 0.12];

function standard(options) {
  return new MeshStandardMaterial({ metalness: 0, ...options });
}

/** A leaf: a strip hinged at x = 0 whose columns are re-laid every frame it moves. */
function createLeaf(width, height, frontMaterial, backMaterial, lift) {
  const geometry = new PlaneGeometry(width, height, LEAF_SEGMENTS, 1);
  geometry.translate(width / 2, 0, 0);
  const front = new Mesh(geometry, frontMaterial);
  const back = new Mesh(geometry, backMaterial);
  // Pages cast shadows but take none: the shadow map cannot resolve sheets this
  // close together, and its soft edge dots along the gutter.
  front.castShadow = true;
  const pivot = new Group();
  pivot.add(front, back);
  return {
    pivot,
    front,
    back,
    geometry,
    width,
    angle: Math.PI - lift,
    xs: new Float32Array(LEAF_SEGMENTS + 1),
    zs: new Float32Array(LEAF_SEGMENTS + 1),
    lastProgress: -1,
    lastCurl: -1,
  };
}

/**
 * Lay the leaf out along a curve: the hinge turns by `progress` of its full
 * angle and the free edge trails behind it by `curl`, most at mid-turn.
 */
function bendLeaf(leaf, progress, curl) {
  if (Math.abs(progress - leaf.lastProgress) < 1e-5 && Math.abs(curl - leaf.lastCurl) < 1e-5) return;
  leaf.lastProgress = progress;
  leaf.lastCurl = curl;
  const hinge = -leaf.angle * progress;
  const trail = curl * Math.sin(Math.PI * progress);
  const step = leaf.width / LEAF_SEGMENTS;
  let x = 0;
  let z = 0;
  leaf.xs[0] = 0;
  leaf.zs[0] = 0;
  for (let i = 1; i <= LEAF_SEGMENTS; i += 1) {
    const phi = hinge + trail * ((i - 0.5) / LEAF_SEGMENTS) ** 1.3;
    x += step * Math.cos(phi);
    z -= step * Math.sin(phi);
    leaf.xs[i] = x;
    leaf.zs[i] = z;
  }
  const position = leaf.geometry.attributes.position;
  const columns = LEAF_SEGMENTS + 1;
  for (let row = 0; row < 2; row += 1) {
    for (let i = 0; i < columns; i += 1) {
      position.setX(row * columns + i, leaf.xs[i]);
      position.setZ(row * columns + i, leaf.zs[i]);
    }
  }
  position.needsUpdate = true;
  leaf.geometry.computeVertexNormals();
  leaf.geometry.computeBoundingSphere();
}

/**
 * @param game     an entry of GAMES
 * @param index    its place on the shelf
 * @param shared   { box, weave, blob, paper, edges } from the scene
 * @param coverWidth  pixel width of the cover painting
 */
export function createBook(game, index, shared, coverWidth) {
  const { w, h, d } = game.size;
  const pal = game.palette;

  const cover = paintCover(game, index, coverWidth);
  const cloth = standard({ color: pal.cloth, roughness: 0.88, bumpMap: shared.weave, bumpScale: 0.9 });
  const coverMaterial = standard({
    map: cover.map,
    roughnessMap: cover.surface,
    metalnessMap: cover.surface,
    roughness: 1,
    metalness: 1,
    bumpMap: shared.weave,
    bumpScale: 0.9,
  });
  const spineMaterial = standard({ map: paintSpine(game, index), roughness: 0.86, bumpMap: shared.weave, bumpScale: 0.9 });
  const backMaterial = standard({ map: paintBack(game), roughness: 0.88, bumpMap: shared.weave, bumpScale: 0.9 });

  // Page faces start as plain paper; the printed pages arrive with setInterior().
  const paperMaterial = () => standard({ color: PAPER, roughness: 0.94 });
  const endpaper = paperMaterial();
  const titlePage = paperMaterial();
  const howPage = paperMaterial();
  const practisePage = paperMaterial();
  const readyPage = paperMaterial();
  const playPage = paperMaterial();
  for (const m of [titlePage, practisePage]) m.shadowSide = DoubleSide;
  for (const m of [howPage, readyPage]) m.side = BackSide;
  const pageMaterials = [endpaper, titlePage, howPage, practisePage, readyPage, playPage];

  const root = new Group();
  root.name = `book-${game.slug}`;
  const motion = new Group();
  root.add(motion);

  const mesh = (material, name) => {
    const m = new Mesh(shared.box, material);
    m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // Back board: outside is the back cover.
  const backBoard = mesh([cloth, cloth, cloth, cloth, cloth, backMaterial], "back-board");
  backBoard.scale.set(w, h, BOARD);
  backBoard.position.set(0, 0, -d / 2 + BOARD / 2);
  motion.add(backBoard);

  // The spine: half a flattened cylinder from the back board round to the front.
  const spineGeometry = new CylinderGeometry(d / 2, d / 2, h, 24, 1, true, Math.PI, Math.PI);
  const spine = new Mesh(spineGeometry, spineMaterial);
  spine.name = "spine";
  spine.scale.x = 0.42;
  spine.position.x = -w / 2;
  spine.castShadow = true;
  spine.receiveShadow = true;
  motion.add(spine);

  // The block of pages. Its top face is the last page, under both leaves.
  const blockWidth = w - SQUARE - GUTTER;
  const blockHeight = h - SQUARE * 2;
  const blockDepth = d - BOARD * 2 - 0.004;
  const block = mesh([shared.edges.fore, shared.paper, shared.edges.top, shared.edges.top, playPage, shared.paper], "pages");
  block.receiveShadow = false;
  block.scale.set(blockWidth, blockHeight, blockDepth);
  block.position.set(-w / 2 + GUTTER + blockWidth / 2, 0, 0);
  motion.add(block);
  const pageTop = blockDepth / 2;

  // Two leaves on top of the block, hinged at the gutter; the first on top.
  const leafWidth = blockWidth - 0.004;
  const leafHeight = blockHeight - 0.006;
  const leaves = [
    createLeaf(leafWidth, leafHeight, titlePage, howPage, TURNED_LIFT[1]),
    createLeaf(leafWidth, leafHeight, practisePage, readyPage, TURNED_LIFT[2]),
  ];
  // Where the front board's inside face lies, once opened (see coverPivot below).
  const coverInside = d / 2 - BOARD;
  leaves.forEach((leaf, i) => {
    // Closed, the leaves lie on the block, under the board. Turned, each hinges a
    // hair above the board and the one before it, so the pages on the left stack
    // strictly upwards and never cut into each other near the gutter.
    leaf.hinge = {
      x: -w / 2 + GUTTER,
      z: pageTop + 0.001 - i * 0.0005,
      turnedX: -w / 2 + GUTTER - 0.003,
      turnedZ: coverInside + 0.0008 * (i + 1),
    };
    leaf.pivot.position.set(leaf.hinge.x, 0, leaf.hinge.z);
    leaf.front.name = `leaf-${i + 1}-front`;
    leaf.back.name = `leaf-${i + 1}-back`;
    motion.add(leaf.pivot);
    bendLeaf(leaf, 0, 0);
  });

  // Front board, hinged on its inside face so that, opened, it lies under the leaves.
  const coverPivot = new Group();
  coverPivot.position.set(-w / 2, 0, d / 2 - BOARD);
  const frontBoard = mesh([cloth, cloth, cloth, cloth, coverMaterial, endpaper], "front-board");
  frontBoard.scale.set(w, h, BOARD);
  frontBoard.position.set(w / 2, 0, BOARD / 2);
  coverPivot.add(frontBoard);
  motion.add(coverPivot);

  // A ribbon marker, just showing below the pages.
  const ribbon = new Mesh(
    new PlaneGeometry(0.03, 0.16),
    standard({ color: pal.art[1], roughness: 0.6, side: DoubleSide })
  );
  ribbon.position.set(-w / 2 + 0.24, -h / 2 + 0.02 - 0.035, pageTop - 0.012);
  ribbon.rotation.z = 0.06;
  motion.add(ribbon);

  // What the pointer hits on the shelf: the whole book, a little generous.
  const hit = new Mesh(shared.box, shared.invisible);
  hit.scale.set(w + 0.06, h + 0.04, d + 0.06);
  hit.userData.index = index;
  motion.add(hit);

  // Where it meets the shelf.
  const blob = new Mesh(
    shared.plane,
    new MeshBasicMaterial({ map: shared.blob, transparent: true, depthWrite: false, opacity: 0.55, toneMapped: false })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = -h / 2 + 0.003;
  blob.scale.set(w * 1.3, d * 2.8, 1);
  blob.renderOrder = -1;
  root.add(blob);

  const elements = TURNED_LIFT.map(() => ({ progress: 0, target: 0, dragging: false }));
  const coverAngle = Math.PI - TURNED_LIFT[0];

  /** The page a pointer can turn forward, and the one it can turn back, at `spread`. */
  const rightFace = (spread) => [frontBoard, leaves[0].front, leaves[1].front, block][spread];
  const leftFace = (spread) => [null, frontBoard, leaves[0].back, leaves[1].back][spread];

  return {
    game,
    index,
    size: { w, h, d },
    // How much of the inside of the front board shows round a turned leaf, as a
    // fraction of the board: the cloth turned over its edges is painted there.
    turnIn: {
      outer: (SQUARE + GUTTER * 2 + 0.004) / w,
      edge: (SQUARE + 0.003) / h,
    },
    root,
    motion,
    hit,
    blob,
    elements,
    faces: [frontBoard, leaves[0].front, leaves[0].back, leaves[1].front, leaves[1].back, block, backBoard, spine],
    rightFace,
    leftFace,
    hasInterior: false,

    /** Fit the printed pages (from paintPages) into the book. */
    setInterior(textures) {
      const order = [textures.endpaper, textures.title, textures.how, textures.practise, textures.ready, textures.play];
      pageMaterials.forEach((material, i) => {
        material.map?.dispose();
        material.map = order[i];
        material.color.set(0xffffff);
        material.needsUpdate = true;
      });
      this.hasInterior = true;
    },

    /** Back to plain paper, to free the page textures of a book put away. */
    clearInterior() {
      pageMaterials.forEach((material) => {
        material.map?.dispose();
        material.map = null;
        material.color.set(PAPER);
        material.needsUpdate = true;
      });
      this.hasInterior = false;
    },

    /** Pose the cover and leaves. `peek` lifts the closed cover a little (on hover). */
    pose(peek = 0, curl = 0.55) {
      coverPivot.rotation.y = -coverAngle * elements[0].progress - peek * (1 - elements[0].progress);
      leaves.forEach((leaf, i) => {
        const el = elements[i + 1];
        bendLeaf(leaf, el.progress, el.dragging ? curl * 1.25 : curl);
        // Stepping back into the gutter as it turns keeps its hinge edge from
        // rasterising over the edge of the page now facing it.
        const t = Math.min(1, el.progress * 4);
        leaf.pivot.position.x = leaf.hinge.x + (leaf.hinge.turnedX - leaf.hinge.x) * t;
        leaf.pivot.position.z = leaf.hinge.z + (leaf.hinge.turnedZ - leaf.hinge.z) * t;
      });
    },

    dispose() {
      const textures = [cover.map, cover.surface, spineMaterial.map, backMaterial.map];
      for (const material of [cloth, coverMaterial, spineMaterial, backMaterial, ...pageMaterials, ribbon.material, blob.material]) {
        if (pageMaterials.includes(material)) material.map?.dispose();
        material.dispose();
      }
      textures.forEach((t) => t?.dispose());
      spineGeometry.dispose();
      ribbon.geometry.dispose();
      leaves.forEach((leaf) => leaf.geometry.dispose());
    },
  };
}

