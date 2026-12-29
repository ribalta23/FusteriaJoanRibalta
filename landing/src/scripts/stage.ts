/*
 * The piece of furniture in the hero. Every part (sides, shelves, doors...) is a unit
 * box that eases towards a target position and size, so changing the measures or
 * scrolling only has to change the targets.
 */
import {
  BoxGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, LatheGeometry,
  MathUtils, Mesh, MeshStandardMaterial, Object3D, PCFShadowMap, PerspectiveCamera, Plane, PlaneGeometry,
  Raycaster, Scene, ShadowMaterial, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

const { clamp, lerp, smoothstep } = MathUtils;
type V3 = [number, number, number];

const T = 0.028; // board thickness, in metres
const DEPTH = 0.45;
const BASE = 0.08;
const MAX_COLS = 5;
const MAX_ROWS = 7;

/* One entry per scroll state: hero, drawing, taken apart, assembled */
const STATES = {
  wood: [1, 0, 1, 1],
  apart: [0, 0, 1, 0],
  open: [0, 0, 0, 1],
  dims: [1, 1, 0, 0],
  props: [1, 0, 0, 1],
  orange: [0, 1, 0, 0],
  yaw: [-0.5, 0, -0.62, 0.42],
  pitch: [0.13, 0, 0.24, 0.1],
  zoom: [1, 1, 1.42, 1.12],
};

const PAPER = new Color('#f4f3f0');
const BRAND = new Color('#f5822a');
const INK = new Color('#16130f');
const WHITE = new Color('#ffffff');

/* Oak grain computed from the real size of each board, so it never stretches */
function woodMaterial(axis: 0 | 1 | 2, seed: number, clip: Plane, sweep: { value: number }) {
  const mat = new MeshStandardMaterial({ roughness: 0.62, clippingPlanes: [clip], side: DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSeed = { value: seed };
    shader.uniforms.uAxis = { value: axis };
    shader.uniforms.uSweep = sweep;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBoard;\nvarying float vWorldY;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBoard = position * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
        vWorldY = (modelMatrix * vec4(position, 1.0)).y;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBoard;
        varying float vWorldY;
        uniform float uSeed;
        uniform float uSweep;
        uniform int uAxis;
        float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 b = uAxis == 0 ? vBoard.xyz : (uAxis == 1 ? vBoard.yxz : vBoard.zxy);
        float along = b.x + uSeed * 7.3;
        float across = b.y + (vnoise(vec2(along * 1.3, uSeed)) - 0.5) * 0.16;
        float rings = length(vec2(across + 0.05 * sin(uSeed * 9.0), b.z * 0.6 + 0.12 + 0.05 * vnoise(vec2(along * 0.9, uSeed + 4.0))));
        rings += 0.012 * vnoise(vec2(along * 3.0, b.y * 18.0 + uSeed));
        float ring = fract(rings * 34.0);
        float late = smoothstep(0.15, 0.85, ring) * (1.0 - smoothstep(0.88, 1.0, ring));
        float fibre = vnoise(vec2(along * 5.0, (b.y + b.z) * 420.0));
        float pores = smoothstep(0.72, 0.95, vnoise(vec2(along * 16.0, (b.y + b.z) * 260.0 + 9.0)));
        vec3 wood = mix(vec3(0.71, 0.49, 0.285), vec3(0.50, 0.295, 0.135), late * 0.5);
        wood *= 0.92 + 0.13 * fibre;
        wood *= 1.0 - 0.2 * pores;
        wood *= 0.95 + 0.1 * fract(uSeed * 3.77);
        diffuseColor.rgb = wood;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
        float edge = 1.0 - smoothstep(0.0, 0.035, uSweep - vWorldY);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.91, 0.223, 0.023), edge);`,
      );
  };
  return mat;
}

interface Part {
  pivot: Group;
  mesh: Mesh;
  line: LineSegments2;
  pos: Vector3;
  size: Vector3;
  apart: Vector3;
  hinge: boolean;
  handle?: Mesh;
  hover: number;
  open: number;
}

export interface Stage {
  setSize(width: number, height: number): void;
}

export function createStage(root: HTMLElement, reduced: boolean, size: { width: number; height: number }): Stage {
  const view = root.querySelector<HTMLElement>('[data-stage-view]')!;
  const canvas = root.querySelector<HTMLCanvasElement>('[data-stage-canvas]')!;
  const region = root.querySelector<HTMLElement>('[data-stage-region]')!;
  const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-stage-panel]'));
  const texts = panels.map((p) => p.querySelector<HTMLElement>('[data-stage-text]')!);
  const labels = {
    width: root.querySelector<HTMLElement>('[data-dim="width"]')!,
    height: root.querySelector<HTMLElement>('[data-dim="height"]')!,
  };

  // Throws when WebGL is not available: the caller keeps the flat drawing
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.localClippingEnabled = true;

  const scene = new Scene();
  const camera = new PerspectiveCamera(26, 1, 0.1, 80);
  const rig = new Group();
  scene.add(rig);

  scene.add(new HemisphereLight('#ffffff', '#d9c7b2', 2.1));
  const sun = new DirectionalLight('#fff3e2', 3);
  sun.position.set(-3.4, 5.2, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.012;
  Object.assign(sun.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 0.5, far: 16 });
  scene.add(sun);

  const floorMat = new ShadowMaterial({ color: '#3a2412', opacity: 0.2, depthWrite: false });
  const floor = new Mesh(new PlaneGeometry(14, 14), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  /* Below the sweep height everything is wood, above it is a drawing */
  const sweep = { value: -1 };
  const below = new Plane(new Vector3(0, -1, 0), 0);
  const above = new Plane(new Vector3(0, 1, 0), 0);
  const lineMat = new LineMaterial({ color: 0x16130f, linewidth: 1.5, clippingPlanes: [above] });
  const dimMat = new LineMaterial({ color: 0x16130f, linewidth: 1.5, transparent: true });

  const box = new BoxGeometry(1, 1, 1);
  const h = 0.5;
  const c: V3[] = [[-h, -h, -h], [h, -h, -h], [h, h, -h], [-h, h, -h], [-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h]];
  const boxEdges = new LineSegmentsGeometry().setPositions(
    [0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7].flatMap((i) => c[i]),
  );

  const inkMat = new MeshStandardMaterial({ color: '#1c1814', roughness: 0.5, clippingPlanes: [below] });
  const whiteMat = new MeshStandardMaterial({ color: '#f3efe8', roughness: 0.8, clippingPlanes: [below], side: DoubleSide });
  const orangeMat = new MeshStandardMaterial({ color: '#f07a20', roughness: 0.45, clippingPlanes: [below] });

  let seed = 0;
  const parts: Part[] = [];
  function part(axis: 0 | 1 | 2 | 'orange', hinge = false): Part {
    const material = axis === 'orange' ? orangeMat : woodMaterial(axis, ++seed * 0.731, below, sweep);
    const pivot = new Group();
    const mesh = new Mesh(box, material);
    mesh.castShadow = mesh.receiveShadow = true;
    const line = new LineSegments2(boxEdges, lineMat);
    pivot.add(mesh, line);
    rig.add(pivot);
    const p: Part = { pivot, mesh, line, pos: new Vector3(), size: new Vector3(), apart: new Vector3(), hinge, hover: 0, open: 0 };
    if (hinge) {
      p.handle = new Mesh(box, inkMat);
      p.handle.castShadow = true;
      p.handle.scale.set(0.012, 0.13, 0.018);
      pivot.add(p.handle);
    }
    parts.push(p);
    return p;
  }

  const sideL = part(1), sideR = part(1), top = part(0), bottom = part(0), back = part(1), plinth = part(0);
  const dividers = Array.from({ length: MAX_COLS - 1 }, () => part(1));
  const shelves = Array.from({ length: MAX_COLS }, () => Array.from({ length: MAX_ROWS - 1 }, () => part(0)));
  const doors = Array.from({ length: MAX_COLS }, () => part(1, true));
  const accent = part('orange', true);
  const hinged = [...doors, accent];

  /* A few objects on the shelves: [column, row] of the compartment they live in */
  const props: { cell: [number, number]; group: Group; s: number }[] = [];
  const prop = (cell: [number, number], build: (g: Group) => void) => {
    const group = new Group();
    build(group);
    group.traverse((o) => (o.castShadow = o.receiveShadow = true));
    rig.add(group);
    props.push({ cell, group, s: 0 });
  };
  const book = (g: Group, m: MeshStandardMaterial, w: number, hgt: number, x: number, tilt = 0) => {
    const b = new Mesh(box, m);
    b.scale.set(w, hgt, 0.17);
    b.position.set(x, hgt / 2 + Math.abs(Math.sin(tilt)) * w * 0.5, 0.05);
    b.rotation.z = tilt;
    g.add(b);
  };
  const lathe = (g: Group, m: MeshStandardMaterial, pts: [number, number][]) =>
    g.add(new Mesh(new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), 40), m));
  prop([0, 2], (g) => {
    lathe(g, whiteMat, [[0, 0], [0.06, 0], [0.1, 0.07], [0.105, 0.14], [0.07, 0.22], [0.032, 0.27], [0.03, 0.33], [0.042, 0.35]]);
    [[-0.05, 0.13], [0.06, -0.16], [0.01, 0.03]].forEach(([x, tilt], i) => {
      const stem = new Mesh(new CylinderGeometry(0.003, 0.004, 0.26, 6), inkMat);
      stem.position.set(x * 0.45, 0.43 - i * 0.02, 0);
      stem.rotation.z = -Math.sign(x) * Math.abs(tilt);
      g.add(stem);
    });
  });
  prop([1, 2], (g) => {
    book(g, inkMat, 0.035, 0.25, -0.17);
    book(g, whiteMat, 0.05, 0.22, -0.125);
    book(g, orangeMat, 0.028, 0.24, -0.084);
    book(g, whiteMat, 0.034, 0.26, -0.05);
    book(g, inkMat, 0.045, 0.2, 0.012, 0.2);
  });
  prop([2, 2], (g) => lathe(g, inkMat, [[0, 0.004], [0.05, 0], [0.11, 0.045], [0.145, 0.11], [0.138, 0.11], [0.1, 0.05], [0, 0.02]]));
  prop([3, 3], (g) => {
    book(g, whiteMat, 0.045, 0.24, 0.02);
    book(g, inkMat, 0.03, 0.26, 0.06);
    book(g, whiteMat, 0.036, 0.21, 0.095);
    book(g, orangeMat, 0.03, 0.23, 0.13);
  });
  prop([4, 2], (g) => lathe(g, whiteMat, [[0, 0], [0.08, 0], [0.085, 0.02], [0.085, 0.19], [0.08, 0.19], [0.078, 0.03], [0, 0.02]]));

  /* Dimension lines */
  const unitLine = new LineSegmentsGeometry().setPositions([-0.5, 0, 0, 0.5, 0, 0]);
  const dim = () => {
    const l = new LineSegments2(unitLine, dimMat);
    rig.add(l);
    return l;
  };
  const dimW = [dim(), dim(), dim()];
  const dimH = [dim(), dim(), dim()];
  const place = (o: Object3D, x: number, y: number, z: number, len: number, vertical = false) => {
    o.position.set(x, y, z);
    o.scale.set(len, 1, 1);
    o.rotation.z = vertical ? Math.PI / 2 : 0;
  };

  /* ---------- Layout ---------- */
  const target = { w: size.width / 100, h: size.height / 100 };
  const cur = { ...target };
  let cells = { cols: 0, rows: 0, cw: 0, rh: 0 };

  const set = (p: Part, pos: V3, sz: V3 | null, apart: V3) => {
    p.pos.set(...pos);
    if (sz) p.size.set(...sz);
    else p.size.set(p.hinge ? 0 : p.size.x * 0, 0, 0);
    p.apart.set(...apart);
  };
  // Shelves left out on purpose, so the grid has some taller compartments
  const skipped = new Set(['0,3', '2,3', '3,5', '1,5', '4,4']);

  function layout() {
    const { w, h: H } = target;
    const cols = clamp(Math.round(w / 0.6), 2, MAX_COLS);
    const rows = clamp(Math.round((H - BASE) / 0.38), 3, MAX_ROWS);
    const cw = (w - T) / cols;
    const rh = (H - BASE - T) / rows;
    cells = { cols, rows, cw, rh };
    const midY = BASE + (H - BASE) / 2;
    const colX = (i: number) => -w / 2 + T / 2 + cw * i;
    const rowY = (r: number) => BASE + T / 2 + rh * r;

    set(sideL, [-w / 2 + T / 2, midY, 0], [T, H - BASE, DEPTH], [-0.62, 0, 0]);
    set(sideR, [w / 2 - T / 2, midY, 0], [T, H - BASE, DEPTH], [0.62, 0, 0]);
    set(top, [0, H - T / 2, 0], [w - T * 2, T, DEPTH], [0, 0.5, 0]);
    set(bottom, [0, rowY(0), 0], [w - T * 2, T, DEPTH], [0, -0.16, 0]);
    set(back, [0, midY, -DEPTH / 2 + 0.006], [w - T * 2, H - BASE - T * 2, 0.01], [0, 0, -0.95]);
    set(plinth, [0, BASE / 2, -0.03], [w - 0.08, BASE, DEPTH - 0.08], [0, -0.42, 0]);
    dividers.forEach((d, i) => {
      const on = i < cols - 1;
      set(d, [on ? colX(i + 1) : w / 2 - T, midY, -0.005], on ? [T, H - BASE - T * 2, DEPTH - 0.02] : null, [((i + 1) / cols - 0.5) * 0.75, 0, 0]);
    });
    shelves.forEach((col, ci) =>
      col.forEach((s, ri) => {
        const r = ri + 1;
        const on = ci < cols && r < rows && !skipped.has(`${ci},${r}`);
        set(
          s,
          [colX(Math.min(ci, cols - 1)) + cw / 2, rowY(Math.min(r, rows)), -0.005],
          on ? [cw - T, T, DEPTH - 0.03] : null,
          [((ci + 0.5) / cols - 0.5) * 0.75, (r / rows - 0.5) * 0.3, 0.5],
        );
      }),
    );
    const gap = 0.004;
    const z = DEPTH / 2 + 0.012;
    doors.forEach((d, ci) => {
      const on = ci < cols;
      set(d, [colX(Math.min(ci, cols - 1)) + gap, BASE + rh, z], on ? [cw - gap * 2, rh * 2 - gap, 0.022] : null, [((ci + 0.5) / cols - 0.5) * 0.95, -0.12, 1.25]);
    });
    const ac = Math.min(cols - 1, 2);
    const showAccent = rows > 3;
    set(accent, [colX(ac) + gap, rowY(3) + rh / 2, z], showAccent ? [cw - gap * 2, rh - gap * 2, 0.022] : null, [((ac + 0.5) / cols - 0.5) * 0.95, 0.2, 1.25]);
    // The accent door needs the shelf under it
    set(shelves[ac][2], [colX(ac) + cw / 2, rowY(3), -0.005], showAccent ? [cw - T, T, DEPTH - 0.03] : null, shelves[ac][2].apart.toArray() as V3);
    dirty = true;
  }

  /* ---------- Size and scroll ---------- */
  let vw = 0, vh = 0, dist = 10, narrow = false;
  let dirty = true;

  function resize() {
    vw = view.clientWidth;
    vh = view.clientHeight;
    narrow = !matchMedia('(min-width: 1024px)').matches; // same breakpoint as the CSS
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(vw, vh, false);
    if (narrow) {
      // On phones: the exact gap the hero leaves between its text and the sliders
      const box = texts[0].getBoundingClientRect();
      const [copy, controls] = Array.from(texts[0].children, (el) => el.getBoundingClientRect());
      const top = copy.bottom - box.top + 14;
      region.style.top = `${top}px`;
      region.style.height = `${Math.max(90, controls.top - box.top - top - 14)}px`;
    } else {
      region.style.top = region.style.height = '';
    }
    const r = region.getBoundingClientRect();
    const v = view.getBoundingClientRect();
    const pxPerM = Math.min(r.width / (narrow ? 2.75 : 3.05), r.height / (narrow ? 2.8 : 2.45));
    dist = vh / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)) * pxPerM);
    camera.aspect = vw / vh;
    camera.far = dist * 3;
    camera.setViewOffset(vw, vh, vw / 2 - (r.left - v.left + r.width / 2), vh / 2 - (r.top - v.top + r.height / 2), vw, vh);
    dirty = true;
  }

  /* 0 at the hero, 1..3 at each step. Whole numbers while a panel is held, fractions in between */
  function progress() {
    const y = -root.getBoundingClientRect().top;
    let p = 0;
    panels.forEach((panel, i) => {
      if (i === 0) return;
      const start = panel.getBoundingClientRect().top + y;
      p += clamp((y - (start - vh)) / vh, 0, 1);
    });
    return p;
  }

  const at = (values: number[], p: number, from = 0, to = 1) => {
    const i = Math.min(Math.floor(p), values.length - 2);
    return lerp(values[i], values[i + 1], smoothstep(p - i, from, to));
  };

  /* ---------- Pointer ---------- */
  const pointer = new Vector2(9, 9);
  const tilt = new Vector2();
  const tiltTo = new Vector2();
  const ray = new Raycaster();
  let hot: Part | null = null;
  const pick = () => {
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(hinged.filter((d) => d.size.x > 0).map((d) => d.mesh), false)[0];
    return hit ? hinged.find((d) => d.mesh === hit.object)! : null;
  };
  const track = (e: PointerEvent) => {
    const r = view.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / vw) * 2 - 1, -((e.clientY - r.top) / vh) * 2 + 1);
  };
  window.addEventListener('pointermove', (e) => {
    if (!visible || e.pointerType !== 'mouse') return;
    track(e);
    hot = pick();
    if (!reduced) tiltTo.copy(pointer);
    dirty = true;
  }, { passive: true });
  root.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a, input, label')) return;
    if (matchMedia('(hover: hover)').matches) return;
    const r = view.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / vw) * 2 - 1, -((e.clientY - r.top) / vh) * 2 + 1);
    const next = pick();
    hot = next === hot ? null : next;
    dirty = true;
  });

  /* ---------- Frame ---------- */
  const tmp = new Vector3();
  const label = (el: HTMLElement, x: number, y: number, z: number, text: string, opacity: number) => {
    tmp.set(x, y, z).applyMatrix4(rig.matrixWorld).project(camera);
    const px = clamp((tmp.x * 0.5 + 0.5) * vw, 40, vw - 40);
    const py = (-tmp.y * 0.5 + 0.5) * vh;
    el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -50%)`;
    el.style.opacity = String(opacity);
    if (el.textContent !== text) el.textContent = text;
  };

  let visible = true;
  let last = performance.now();
  let intro = reduced ? 1 : 0;
  let p = progress();
  const bg = new Color();

  function frame(now: number) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    if (!visible) return;

    const raw = progress();
    const goal = reduced ? Math.round(raw) : raw;
    const before = p;
    p = reduced ? goal : lerp(p, goal, 1 - Math.exp(-dt * 9));
    if (Math.abs(p - goal) < 0.0005) p = goal;
    if (p !== before) dirty = true;
    if (intro < 1) {
      intro = Math.min(1, intro + dt / 2.2);
      dirty = true;
    }
    if (!dirty) return;

    // Eases everything; keeps drawing while anything is still moving
    const k = reduced ? 1 : 1 - Math.exp(-dt * 9);
    let moving = 0;
    const ease = (from: number, to: number) => {
      const next = lerp(from, to, k);
      if (Math.abs(to - next) < 0.0004) return to;
      moving++;
      return next;
    };

    cur.w = ease(cur.w, target.w);
    cur.h = ease(cur.h, target.h);
    tilt.set(ease(tilt.x, tiltTo.x), ease(tilt.y, tiltTo.y));

    const wood = Math.min(at(STATES.wood, p, 0.1, p > 1 && p < 2 ? 0.6 : 0.8), smoothstep(intro, 0.3, 1));
    const apart = at(STATES.apart, p, p < 2 ? 0.4 : 0.05, p < 2 ? 1 : 0.7);
    const open = at(STATES.open, p, 0.6, 1);
    const orange = at(STATES.orange, p, 0.15, 0.7);
    const dims = at(STATES.dims, p, 0, 0.4) * smoothstep(intro, 0.1, 0.4);
    const propsOn = at(STATES.props, p, p < 1 ? 0 : 0.6, p < 1 ? 0.3 : 0.9) * smoothstep(intro, 0.8, 1);

    parts.forEach((part) => {
      const { pivot, mesh, line, pos, size, handle } = part;
      const s = mesh.scale;
      const first = !mesh.userData.ready;
      mesh.userData.ready = true;
      const base: Vector3 = (pivot.userData.base ??= pos.clone());
      if (first) s.copy(size).max(tmp.setScalar(1e-5));
      else s.set(ease(s.x, Math.max(size.x, 1e-5)), ease(s.y, Math.max(size.y, 1e-5)), ease(s.z, Math.max(size.z, 1e-5)));
      base.set(ease(base.x, pos.x), ease(base.y, pos.y), ease(base.z, pos.z));
      pivot.position.copy(base).addScaledVector(part.apart, apart);
      pivot.visible = s.x > 0.002 && s.y > 0.002;
      if (part.hinge) {
        const i = hinged.indexOf(part);
        part.hover = ease(part.hover, hot === part && apart < 0.1 && wood > 0.9 ? 1 : 0);
        const scrollOpen = smoothstep(open, i * 0.1, i * 0.1 + 0.5) * (i % 2 === 0 ? 1 : 0.35);
        pivot.rotation.y = -Math.max(scrollOpen * 1.75, part.hover * 0.95);
        mesh.position.x = s.x / 2;
        handle!.position.set(s.x - 0.04, part === accent ? 0 : s.y / 2 - 0.14, 0.02);
      }
      line.position.copy(mesh.position);
      line.scale.copy(s);
    });

    props.forEach((o) => {
      const [ci, r] = o.cell;
      const fits = ci < cells.cols && r < cells.rows;
      o.s = ease(o.s, fits ? 1 : 0);
      const s = o.s * propsOn;
      o.group.visible = s > 0.01;
      o.group.scale.setScalar(Math.max(s, 0.001));
      o.group.position.set(-cur.w / 2 + T / 2 + cells.cw * (ci + 0.5), BASE + T + cells.rh * r, 0);
    });

    const z = DEPTH / 2 + 0.02;
    const dx = -cur.w / 2 - 0.16;
    const dy = -0.14;
    place(dimW[0], 0, dy, z, cur.w);
    place(dimW[1], -cur.w / 2, dy, z, 0.1, true);
    place(dimW[2], cur.w / 2, dy, z, 0.1, true);
    place(dimH[0], dx, cur.h / 2, z, cur.h, true);
    place(dimH[1], dx, 0, z, 0.1);
    place(dimH[2], dx, cur.h, z, 0.1);
    [...dimW, ...dimH].forEach((l) => (l.visible = dims > 0.01));
    dimMat.opacity = dims;

    const reach = apart > 0 ? 4.5 : 3.1;
    sweep.value = wood >= 1 ? 50 : lerp(-0.6, reach, wood);
    below.constant = sweep.value;
    above.constant = wood >= 1 ? -50 : -sweep.value;
    lineMat.color.copy(INK).lerp(WHITE, orange);
    dimMat.color.copy(lineMat.color);
    floor.visible = wood > 0.05;
    floorMat.opacity = 0.2 * (1 - apart) * wood;
    bg.copy(PAPER).lerp(BRAND, orange);
    view.style.backgroundColor = `#${bg.getHexString()}`;

    rig.rotation.y = at(STATES.yaw, p) + tilt.x * 0.1 * (1 - orange);
    const pitch = at(STATES.pitch, p) - tilt.y * 0.035 * (1 - orange);
    // Phones have empty space around the furniture, so the camera pulls back less
    const zoom = lerp(1, at(STATES.zoom, p), narrow ? 0.75 : 1);
    const d = dist * zoom;
    const cy = 1.12;
    camera.position.set(0, cy + Math.sin(pitch) * d, Math.cos(pitch) * d);
    camera.lookAt(0, cy, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    rig.updateMatrixWorld();

    label(labels.width, 0, dy, z, `${Math.round(cur.w * 100)} cm`, dims);
    label(labels.height, dx, cur.h / 2, z, `${Math.round(cur.h * 100)} cm`, dims);

    // Each text is only readable while its panel is held
    texts.forEach((t, i) => {
      const o = 1 - smoothstep(Math.abs(p - i), 0.08, 0.34);
      t.style.opacity = String(o);
      t.style.visibility = o < 0.01 ? 'hidden' : '';
    });

    renderer.render(scene, camera);
    dirty = moving > 0;
  }

  layout();
  resize();
  const sizes = new ResizeObserver(resize);
  [view, ...texts[0].children].forEach((el) => sizes.observe(el));
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    dirty = true;
  }).observe(root);
  root.querySelector('[data-stage-fallback]')?.remove();
  requestAnimationFrame(frame);

  return {
    setSize(width, height) {
      target.w = width / 100;
      target.h = height / 100;
      layout();
    },
  };
}
