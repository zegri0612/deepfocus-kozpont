import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/** A színes 3D-s ikontár tárgyai (nevük és színük: iconset.ts). Y = 0 a talaj, kb. 2,4 egység széles és 2 magas. */
type V = [number, number, number];
const PI = Math.PI;
const cache = new Map<string, T.MeshStandardMaterial>();
const m = (c: string, r = 0.42, metal = 0) => {
  const k = c + r + metal;
  if (!cache.has(k))
    cache.set(
      k,
      new T.MeshStandardMaterial({
        color: c,
        roughness: r,
        metalness: metal,
        envMapIntensity: metal ? 1.5 : 0.7,
        side: T.DoubleSide,
      }),
    );
  return cache.get(k)!;
};
const glass = (c: string, o = 0.4) => {
  const k = "g" + c + o;
  if (!cache.has(k))
    cache.set(
      k,
      new T.MeshStandardMaterial({
        color: c,
        roughness: 0.05,
        transparent: true,
        opacity: o,
        envMapIntensity: 2.2,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
  return cache.get(k)!;
};
const gold = () => m("#e2a93f", 0.24, 0.95),
  steel = () => m("#c9d0d8", 0.24, 0.92),
  dark = () => m("#22242a", 0.45);
const cream = "#f4ead9",
  tomato = "#e8503a",
  amber = "#f4a93a",
  teal = "#138f86",
  indigo = "#3d4fc4",
  sky = "#62b5ea",
  pink = "#ff7fca",
  green = "#3c9a57",
  plum = "#8a3f86",
  cognac = "#b7622f",
  wood = "#a86f43",
  white = "#f7f5f1";

function kit(g: T.Object3D) {
  const put = (o: T.Object3D, p: V, r: V = [0, 0, 0], s?: V) => {
    o.position.set(...p);
    o.rotation.set(...r);
    if (s) o.scale.set(...s);
    g.add(o);
    return o;
  };
  const mesh = (geo: T.BufferGeometry, mat: T.Material, p: V, r?: V, s?: V) => {
    const o = new T.Mesh(geo, mat);
    o.castShadow = !(mat as T.MeshStandardMaterial).transparent;
    o.receiveShadow = true;
    put(o, p, r, s);
    return o;
  };
  const curve = (pts: number[][], closed = true) =>
    new T.CatmullRomCurve3(
      pts.map(([x, y]) => new T.Vector3(x, y, 0)),
      closed,
      "centripetal",
    )
      .getPoints(pts.length * 10)
      .map((v) => new T.Vector2(v.x, v.y));
  return {
    group: (p: V = [0, 0, 0], r: V = [0, 0, 0]) => {
      const q = new T.Group();
      put(q, p, r);
      return kit(q);
    },
    box: (w: number, h: number, d: number, r: number, mat: T.Material, p: V, rot?: V) =>
      mesh(
        new RoundedBoxGeometry(w, h, d, 6, Math.min(r, w / 2.01, h / 2.01, d / 2.01)),
        mat,
        p,
        rot,
      ),
    cyl: (
      a: number,
      b: number,
      h: number,
      mat: T.Material,
      p: V,
      rot?: V,
      seg = 48,
      open = false,
    ) => mesh(new T.CylinderGeometry(a, b, h, seg, 1, open), mat, p, rot),
    ball: (r: number, mat: T.Material, p: V, s?: V, rot?: V) =>
      mesh(new T.SphereGeometry(r, 40, 28), mat, p, rot, s),
    dome: (r: number, mat: T.Material, p: V, s?: V, rot?: V) =>
      mesh(new T.SphereGeometry(r, 48, 24, 0, PI * 2, 0, PI / 2), mat, p, rot, s),
    ring: (R: number, r: number, mat: T.Material, p: V, rot?: V, arc = PI * 2, s?: V) =>
      mesh(new T.TorusGeometry(R, r, 20, 72, arc), mat, p, rot, s),
    lathe: (pts: number[][], mat: T.Material, p: V, smooth = true, rot?: V) =>
      mesh(
        new T.LatheGeometry(
          smooth
            ? curve(pts, false).map((v) => new T.Vector2(Math.max(v.x, 0), v.y))
            : pts.map(([x, y]) => new T.Vector2(x, y)),
          64,
        ),
        mat,
        p,
        rot,
      ),
    cut: (
      pts: number[][],
      d: number,
      bevel: number,
      mat: T.Material,
      p: V,
      rot?: V,
      smooth = true,
    ) => {
      const q = new T.ExtrudeGeometry(
        new T.Shape(smooth ? curve(pts) : pts.map(([x, y]) => new T.Vector2(x, y))),
        {
          depth: d,
          bevelEnabled: true,
          bevelSize: bevel,
          bevelThickness: bevel,
          bevelSegments: 8,
          curveSegments: 24,
        },
      );
      q.translate(0, 0, -d / 2);
      return mesh(q, mat, p, rot);
    },
    tube: (pts: V[], r: number, mat: T.Material, p: V = [0, 0, 0], rot?: V) =>
      mesh(
        new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((v) => new T.Vector3(...v))), 60, r, 14),
        mat,
        p,
        rot,
      ),
    raw: mesh,
  };
}
type K = ReturnType<typeof kit>;

const wheel = (k: K, x: number, z: number, r = 0.3) => {
  k.cyl(r, r, 0.24, m("#23252b", 0.75), [x, r, z], [PI / 2, 0, 0]);
  k.cyl(r * 0.55, r * 0.55, 0.27, steel(), [x, r, z], [PI / 2, 0, 0]);
};
const leaf = (k: K, a: number, tilt: number, len: number, y: number, c: string) => {
  const g = k.group([0, y, 0], [0, a, 0]);
  g.tube(
    [
      [0, 0, 0],
      [Math.sin(tilt) * len * 0.5, Math.cos(tilt) * len * 0.6, 0],
      [Math.sin(tilt) * len, Math.cos(tilt) * len * 0.92, 0],
    ],
    0.022,
    m("#2f7a45"),
  );
  g.ball(
    0.34,
    m(c, 0.5),
    [Math.sin(tilt) * len * 1.12, Math.cos(tilt) * len * 0.98, 0],
    [1.15, 0.13, 0.62],
    [0, 0, -tilt * 0.75],
  );
};

const MAKE: Record<string, (k: K) => void> = {
  kanape: (k) => {
    const c = m("#d96a35", 0.55);
    k.box(2.6, 0.32, 1.12, 0.12, c, [0, 0.38, 0]);
    for (const s of [-1, 1]) {
      k.box(1.02, 0.32, 0.9, 0.14, c, [s * 0.515, 0.66, 0.08]);
      k.box(1.02, 0.74, 0.32, 0.15, c, [s * 0.515, 1.04, -0.36], [-0.14, 0, 0]);
      k.box(0.3, 0.72, 1.14, 0.14, c, [s * 1.26, 0.64, 0]);
      for (const z of [-0.4, 0.4]) k.cyl(0.035, 0.025, 0.24, gold(), [s * 1.18, 0.12, z]);
    }
    k.box(0.52, 0.52, 0.2, 0.1, m(cream, 0.7), [-0.8, 1.06, 0.0], [-0.3, 0.35, 0.2]);
    k.box(0.48, 0.48, 0.18, 0.09, m(pink, 0.7), [0.86, 1.04, 0.0], [-0.3, -0.3, -0.25]);
  },
  terasz: (k) => {
    k.cyl(1.25, 1.3, 0.08, m("#c98d57", 0.6), [0, 0.04, 0]);
    k.cyl(0.04, 0.04, 2.2, m(white), [0, 1.15, 0]);
    for (let i = 0; i < 10; i++) {
      const c = m(i % 2 ? white : amber, 0.6),
        t = (i * PI * 2) / 10;
      k.raw(new T.ConeGeometry(1.4, 0.55, 6, 1, true, t, PI / 5), c, [0, 2.2, 0]);
      k.raw(new T.CylinderGeometry(1.4, 1.38, 0.17, 6, 1, true, t, PI / 5), c, [0, 1.84, 0]);
    }
    k.ball(0.07, m(amber), [0, 2.5, 0]);
    k.cyl(0.52, 0.52, 0.06, m(white, 0.3), [0, 0.72, 0]);
    for (const s of [-1, 1]) {
      const g = k.group([s * 0.86, 0.08, 0.1], [0, -s * 1.35, 0]);
      g.box(0.46, 0.08, 0.44, 0.04, m(teal), [0, 0.4, 0]);
      g.box(0.46, 0.5, 0.07, 0.03, m(teal), [0, 0.68, -0.2], [-0.12, 0, 0]);
      for (const x of [-0.18, 0.18])
        for (const z of [-0.17, 0.17]) g.cyl(0.02, 0.02, 0.4, m(white), [x, 0.2, z]);
    }
    for (const [x, z] of [
      [-0.2, 0.15],
      [0.18, 0.18],
    ] as const) {
      k.cyl(0.07, 0.05, 0.17, m(tomato, 0.3), [x, 0.84, z]);
    }
  },
  agy: (k) => {
    k.box(2.1, 1.25, 0.2, 0.1, m(amber, 0.6), [0, 0.72, -1.02]);
    k.box(2.05, 0.28, 2.1, 0.08, m(wood, 0.6), [0, 0.28, 0]);
    k.box(1.95, 0.38, 2.0, 0.16, m(white, 0.8), [0, 0.56, 0.02]);
    k.box(2.04, 0.26, 1.36, 0.12, m(sky, 0.8), [0, 0.7, 0.38]);
    k.box(2.06, 0.12, 0.34, 0.06, m(white, 0.8), [0, 0.83, -0.28]);
    for (const s of [-1, 1])
      k.box(0.82, 0.26, 0.5, 0.13, m(white, 0.85), [s * 0.47, 0.88, -0.68], [0.35, 0, 0]);
    k.box(0.56, 0.24, 0.32, 0.11, m(pink, 0.8), [0, 0.96, -0.42], [0.5, 0.1, 0]);
  },
  gyuru: (k) => {
    k.box(1.5, 0.62, 1.3, 0.12, m("#3a1c52", 0.7), [0, 0.31, 0]);
    k.box(1.28, 0.16, 1.08, 0.07, m("#f0c9dc", 0.9), [0, 0.63, 0]);
    k.ring(0.6, 0.075, gold(), [0, 1.14, 0]);
    k.cyl(0.17, 0.09, 0.18, gold(), [0, 1.76, 0], [0, 0, 0], 8);
    const d = new T.MeshStandardMaterial({
      color: "#d5f1ff",
      roughness: 0.02,
      metalness: 0.35,
      envMapIntensity: 3.6,
      flatShading: true,
    });
    k.raw(new T.CylinderGeometry(0.24, 0.42, 0.17, 8), d, [0, 2.16, 0], [0, 0.2, 0]);
    k.raw(new T.ConeGeometry(0.42, 0.46, 8), d, [0, 1.845, 0], [PI, 0.2, 0]);
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2 + 0.6;
      k.tube(
        [
          [Math.cos(a) * 0.12, 1.72, Math.sin(a) * 0.12],
          [Math.cos(a) * 0.36, 1.95, Math.sin(a) * 0.36],
          [Math.cos(a) * 0.38, 2.12, Math.sin(a) * 0.38],
        ],
        0.025,
        gold(),
      );
    }
  },
  kifli: (k) => {
    k.cyl(1.25, 1.1, 0.09, m(white, 0.3), [0, 0.05, 0]);
    k.cyl(1.0, 1.0, 0.02, m("#dfe9ef", 0.4), [0, 0.1, 0]);
    const n = 170,
      r = 36,
      pos: number[] = [],
      col: number[] = [],
      idx: number[] = [],
      a = new T.Color("#8f4a14"),
      b = new T.Color("#f0b04f"),
      c = new T.Color();
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        th = PI * (1.12 - 1.24 * t),
        e = Math.pow(Math.sin(PI * Math.min(Math.max(t, 0.012), 0.988)), 0.62),
        w = (t * 7.0) % 1,
        R = 0.43 * e * (0.8 + 0.24 * Math.pow(Math.sin(PI * Math.min(1, w * 0.62 + 0.36)), 1));
      for (let j = 0; j <= r; j++) {
        const p = (j / r) * PI * 2,
          q = 0.78 + Math.cos(p) * R;
        pos.push(
          Math.cos(th) * q,
          Math.max(0.02, 0.36 * e + Math.sin(p) * R * 0.92),
          -Math.sin(th) * q * 0.95 + 0.34,
        );
        c.copy(b).lerp(a, Math.pow(w, 2.2) * 0.75 + (Math.sin(p) > 0.4 ? 0.22 : 0));
        col.push(c.r, c.g, c.b);
        if (i < n && j < r) {
          const s = i * (r + 1) + j;
          idx.push(s, s + 1, s + r + 1, s + 1, s + r + 2, s + r + 1);
        }
      }
    }
    const q = new T.BufferGeometry();
    q.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    q.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    q.setIndex(idx);
    q.computeVertexNormals();
    const o = k.raw(
      q,
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.42,
        envMapIntensity: 0.8,
        side: T.DoubleSide,
      }),
      [0, 0.12, 0],
    );
    o.scale.set(1.18, 1.35, 1.18);
  },
  kave: (k) => {
    k.lathe(
      [
        [0, 0],
        [0.7, 0],
        [1.15, 0.14],
        [1.17, 0.18],
        [0.7, 0.08],
        [0, 0.07],
      ],
      m(teal, 0.25),
      [0, 0, 0],
    );
    k.lathe(
      [
        [0, 0.08],
        [0.36, 0.1],
        [0.68, 0.45],
        [0.78, 1.05],
        [0.74, 1.05],
        [0.62, 0.5],
        [0.3, 0.2],
        [0, 0.18],
      ],
      m(teal, 0.25),
      [0, 0, 0],
    );
    k.cyl(0.71, 0.7, 0.03, m("#6b3a1c", 0.3), [0, 0.92, 0]);
    k.ring(0.32, 0.06, m("#e9c79a", 0.5), [0, 0.94, 0], [PI / 2, 0, 0]);
    k.ball(0.14, m("#e9c79a", 0.5), [0, 0.93, 0], [1, 0.12, 1]);
    k.ring(0.27, 0.075, m(teal, 0.25), [0.86, 0.66, 0]);
    k.box(0.4, 0.13, 0.4, 0.05, m(cognac, 0.7), [-0.86, 0.24, 0.42], [0, 0.4, 0]);
  },
  tanyer: (k) => {
    k.lathe(
      [
        [0, 0],
        [0.8, 0],
        [1.35, 0.14],
        [1.36, 0.19],
        [0.8, 0.09],
        [0, 0.08],
      ],
      m(white, 0.25),
      [0, 0, 0],
    );
    k.dome(1.02, m("#dfe5ea", 0.16, 0.95), [0, 0.16, 0], [1, 0.92, 1]);
    k.ring(1.02, 0.05, gold(), [0, 0.17, 0], [PI / 2, 0, 0]);
    k.cyl(0.07, 0.1, 0.12, gold(), [0, 1.13, 0]);
    k.ball(0.15, gold(), [0, 1.28, 0]);
  },
  pizza: (k) => {
    const g = k.group([0, 0.98, 0], [0.62, 0, 0]);
    g.cut(
      [
        [-0.95, 0.85],
        [0.95, 0.85],
        [0.06, -1.1],
        [-0.06, -1.1],
      ],
      0.1,
      0.05,
      m("#f7c65a", 0.5),
      [0, 0, 0],
      [0, 0, 0],
      false,
    );
    g.tube(
      [
        [-1.02, 0.84, 0.05],
        [-0.5, 0.98, 0.07],
        [0, 1.02, 0.07],
        [0.5, 0.98, 0.07],
        [1.02, 0.84, 0.05],
      ],
      0.19,
      m("#d08a3e", 0.65),
    );
    for (const [x, y, r] of [
      [-0.4, 0.45, 0.22],
      [0.38, 0.5, 0.21],
      [0.02, -0.02, 0.21],
      [-0.02, -0.6, 0.13],
    ] as const)
      g.cyl(r, r, 0.07, m("#c8322a", 0.45), [x, y, 0.13], [PI / 2, 0, 0]);
    for (const [x, y, a] of [
      [-0.05, 0.6, 0.5],
      [0.33, 0.08, 2],
      [-0.3, -0.05, 1],
    ] as const)
      g.ball(0.12, m(green, 0.5), [x, y, 0.13], [1, 0.45, 0.25], [0, 0, a]);
  },
  burger: (k) => {
    k.lathe(
      [
        [0, 0],
        [0.8, 0.0],
        [0.98, 0.14],
        [0.95, 0.3],
        [0, 0.3],
      ],
      m("#d98d3f", 0.5),
      [0, 0, 0],
    );
    k.cyl(1.0, 1.0, 0.26, m("#5b2e1c", 0.8), [0, 0.45, 0]);
    k.box(1.5, 0.05, 1.5, 0.02, m("#ffc12e", 0.35), [0, 0.61, 0], [0, 0.5, 0]);
    k.cyl(0.9, 0.9, 0.12, m(tomato, 0.35), [0, 0.7, 0]);
    const lp: V[] = [];
    for (let i = 0; i <= 48; i++) {
      const a = (i * PI) / 24;
      lp.push([Math.cos(a) * 1.0, Math.sin(i * 1.55) * 0.06, Math.sin(a) * 1.0]);
    }
    k.tube(lp, 0.085, m("#7cc04a", 0.55), [0, 0.83, 0]);
    k.cyl(0.98, 0.98, 0.05, m("#7cc04a", 0.55), [0, 0.83, 0]);
    k.dome(1.02, m("#e09a45", 0.4), [0, 0.88, 0], [1, 0.72, 1]);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        p = 0.15 + 0.85 * Math.sqrt(i / 26);
      k.ball(
        0.045,
        m(cream, 0.5),
        [
          Math.sin(p) * Math.cos(a) * 1.02,
          0.88 + Math.cos(p) * 0.735,
          Math.sin(p) * Math.sin(a) * 1.02,
        ],
        [1.3, 0.6, 0.8],
      );
    }
  },
  csengo: (k) => {
    k.cyl(1.1, 1.16, 0.2, m("#5c2e2a", 0.4), [0, 0.1, 0]);
    k.lathe(
      [
        [0, 1.05],
        [0.35, 1.0],
        [0.72, 0.78],
        [0.9, 0.4],
        [1.0, 0.24],
        [0.96, 0.21],
      ],
      gold(),
      [0, 0, 0],
    );
    k.cyl(0.06, 0.06, 0.22, steel(), [0, 1.1, 0]);
    k.ball(0.15, gold(), [0, 1.24, 0], [1, 0.62, 1]);
    const g = k.group([0.98, 0.12, 0.92], [-PI / 2, 0, 0.5]);
    g.box(0.42, 0.84, 0.1, 0.05, m(tomato, 0.35), [0, 0, 0]);
    g.ring(0.13, 0.025, gold(), [0, 0.52, 0]);
    g.ring(0.1, 0.03, steel(), [0.12, 0.74, 0]);
    g.box(0.07, 0.5, 0.05, 0.02, steel(), [0.32, 0.98, 0], [0, 0, -0.9]);
  },
  wellness: (k) => {
    k.box(2.4, 0.12, 1.5, 0.05, m(wood, 0.6), [0, 0.06, 0]);
    k.ball(0.62, m("#4a5560", 0.6), [-0.42, 0.34, 0], [1, 0.4, 0.85]);
    k.ball(0.48, m("#6f7c88", 0.6), [-0.4, 0.74, 0], [1, 0.4, 0.88]);
    k.ball(0.33, m("#98a5b0", 0.6), [-0.44, 1.05, 0], [1, 0.42, 0.9]);
    for (const [x, y, z, c] of [
      [0.62, 0.36, 0.28, white],
      [0.62, 0.36, -0.26, pink],
      [0.62, 0.8, 0.01, amber],
    ] as const) {
      k.cyl(0.25, 0.25, 0.95, m(c, 0.95), [x, y, z], [0, 0, PI / 2]);
      k.ring(0.13, 0.025, m("#d8d2c8", 0.9), [x + 0.48, y, z], [0, PI / 2, 0]);
    }
    for (let i = 0; i < 5; i++)
      k.ball(
        0.17,
        m(white, 0.5),
        [-0.44 + Math.cos(i * 1.257) * 0.17, 1.27, Math.sin(i * 1.257) * 0.17],
        [1, 0.3, 0.62],
        [0, -i * 1.257, 0.35],
      );
    k.ball(0.08, m(amber), [-0.44, 1.3, 0]);
  },
  fog: (k) => {
    k.cut(
      [
        [-0.78, 1.55],
        [-0.45, 1.98],
        [0, 1.82],
        [0.45, 1.98],
        [0.78, 1.55],
        [0.66, 1.0],
        [0.52, 0.3],
        [0.34, 0.12],
        [0.2, 0.62],
        [0, 0.86],
        [-0.2, 0.62],
        [-0.34, 0.12],
        [-0.52, 0.3],
        [-0.66, 1.0],
      ],
      0.34,
      0.24,
      m("#fbfaf6", 0.16),
      [-0.22, 0.12, 0],
    );
    const g = k.group([1.0, 1.05, 0.2], [0, 0, -0.22]);
    g.box(0.17, 1.75, 0.13, 0.06, m(tomato, 0.3), [0, -0.15, 0]);
    g.box(0.2, 0.52, 0.12, 0.05, m(tomato, 0.3), [0, 0.86, 0]);
    for (let i = 0; i < 4; i++)
      g.box(0.17, 0.09, 0.18, 0.02, m(i % 2 ? sky : white, 0.7), [0, 0.68 + i * 0.12, 0.13]);
  },
  ruzs: (k) => {
    k.cyl(0.36, 0.36, 0.8, dark(), [-0.45, 0.4, 0]);
    k.cyl(0.3, 0.3, 0.34, gold(), [-0.45, 0.95, 0]);
    k.cyl(0.24, 0.24, 0.5, m("#d81f4a", 0.3), [-0.45, 1.3, 0]);
    k.ball(0.24, m("#d81f4a", 0.3), [-0.45, 1.55, 0], [1, 1.25, 1]);
    k.cyl(0.62, 0.62, 0.48, m("#ffd3e4", 0.25), [0.62, 0.24, 0.12]);
    k.cyl(0.65, 0.65, 0.26, gold(), [0.62, 0.62, 0.12]);
    k.cyl(0.25, 0.25, 0.02, m(white), [0.62, 0.76, 0.12]);
  },
  hajszarito: (k) => {
    const g = k.group([0, 1.35, 0], [0, 0, 0.12]);
    g.lathe(
      [
        [0, -0.72],
        [0.4, -0.7],
        [0.56, -0.35],
        [0.5, 0.25],
        [0.3, 0.85],
        [0.33, 1.15],
        [0.27, 1.15],
        [0.2, 0.8],
      ],
      m(pink, 0.28),
      [0, 0, 0],
      true,
      [0, 0, -PI / 2],
    );
    g.cyl(0.36, 0.36, 0.06, dark(), [-0.72, 0, 0], [0, 0, PI / 2]);
    for (let i = 0; i < 3; i++)
      g.ring(0.1 + i * 0.1, 0.016, steel(), [-0.76, 0, 0], [0, PI / 2, 0]);
    g.box(0.36, 1.2, 0.34, 0.15, m(pink, 0.28), [-0.28, -0.78, 0], [0, 0, -0.14]);
    g.box(0.1, 0.24, 0.1, 0.04, m(white), [-0.06, -0.62, 0], [0, 0, -0.14]);
    g.ring(0.31, 0.045, gold(), [0.98, 0, 0], [0, PI / 2, 0]);
    const c = k.group([0.72, 0.1, 0.55], [-PI / 2, 0, 0.35]);
    c.box(1.1, 0.16, 0.08, 0.04, m(amber), [0, 0.2, 0]);
    for (let i = 0; i < 12; i++)
      c.box(0.045, 0.32, 0.06, 0.015, m(amber), [-0.49 + i * 0.089, 0, 0]);
  },
  kereszt: (k) => {
    k.box(2.1, 1.45, 0.8, 0.2, m(white, 0.3), [0, 0.76, 0]);
    k.box(0.92, 0.3, 0.12, 0.05, m(tomato, 0.35), [0, 0.76, 0.41]);
    k.box(0.3, 0.92, 0.12, 0.05, m(tomato, 0.35), [0, 0.76, 0.41]);
    k.ring(0.36, 0.07, m(tomato, 0.35), [0, 1.46, 0], [0, 0, 0], PI);
    k.box(2.12, 0.05, 0.82, 0.02, m("#cfd6dc"), [0, 1.12, 0]);
    k.cyl(0.17, 0.17, 0.42, m(amber, 0.25), [1.2, 0.18, 0.6], [0, 0.6, PI / 2]);
    k.ball(0.17, m(white, 0.25), [1.03, 0.18, 0.72]);
    k.ball(0.17, m(amber, 0.25), [1.37, 0.18, 0.48]);
  },
  sulyzo: (k) => {
    const g = k.group([0, 0.72, 0], [0, 0.35, 0]);
    g.cyl(0.09, 0.09, 2.3, steel(), [0, 0, 0], [0, 0, PI / 2]);
    for (const s of [-1, 1]) {
      g.cyl(0.7, 0.7, 0.22, m(tomato, 0.35), [s * 0.66, 0, 0], [0, 0, PI / 2]);
      g.cyl(0.54, 0.54, 0.2, m(amber, 0.35), [s * 0.89, 0, 0], [0, 0, PI / 2]);
      g.cyl(0.38, 0.38, 0.17, m(sky, 0.35), [s * 1.08, 0, 0], [0, 0, PI / 2]);
      g.ring(0.54, 0.05, m("#b93a28", 0.35), [s * 0.55, 0, 0], [0, PI / 2, 0]);
    }
  },
  haz: (k) => {
    k.cyl(1.4, 1.45, 0.12, m("#59a650", 0.8), [0, 0.06, 0]);
    k.box(1.4, 0.9, 1.05, 0.04, m(cream, 0.6), [-0.12, 0.56, 0]);
    k.cut(
      [
        [-0.98, 0],
        [0.98, 0],
        [0, 0.82],
      ],
      1.2,
      0.04,
      m(tomato, 0.5),
      [-0.12, 1.02, 0],
      [0, 0, 0],
      false,
    );
    k.box(0.2, 0.55, 0.2, 0.02, m("#8a4030", 0.7), [0.38, 1.58, -0.2]);
    k.box(0.32, 0.56, 0.06, 0.03, m(teal), [-0.4, 0.4, 0.53]);
    k.box(0.42, 0.36, 0.06, 0.03, m("#ffe08a", 0.2), [0.22, 0.62, 0.53]);
    k.ball(0.03, gold(), [-0.3, 0.4, 0.58]);
    for (const [x, z, s] of [
      [1.02, 0.25, 1],
      [0.92, -0.55, 0.75],
      [-1.12, 0.5, 0.6],
    ] as const) {
      k.cyl(0.05 * s, 0.06 * s, 0.4 * s, m(wood), [x, 0.3 * s, z]);
      k.ball(0.3 * s, m(green, 0.7), [x, 0.72 * s, z], [1, 1.2, 1]);
    }
  },
  sisak: (k) => {
    for (const [x, y, z, r] of [
      [-0.5, 0.17, 0, 0],
      [0.5, 0.17, 0.02, 0.05],
      [0, 0.5, 0, 0.0],
    ] as const)
      k.box(0.94, 0.31, 0.6, 0.04, m("#c9573a", 0.8), [x, y, z], [0, r, 0]);
    const g = k.group([0, 0.7, 0], [0.05, 0.35, 0]);
    g.dome(0.82, m("#ffc21f", 0.25), [0, 0, 0], [0.92, 0.98, 1.08]);
    g.cyl(0.93, 0.95, 0.06, m("#ffc21f", 0.25), [0, 0.02, 0.05]);
    g.ball(0.5, m("#ffc21f", 0.25), [0, 0.03, 0.72], [1.1, 0.09, 0.75]);
    for (const x of [-0.24, 0, 0.24])
      g.ring(
        0.8 - Math.abs(x) * 0.25,
        0.06,
        m("#ffd65c", 0.25),
        [x, 0, 0],
        [0, PI / 2, 0],
        PI,
        [1.08, 1.02, 1],
      );
  },
  festek: (k) => {
    k.cyl(0.8, 0.72, 1.15, m("#dfe4e8", 0.25, 0.75), [-0.28, 0.58, 0]);
    k.ring(0.8, 0.045, steel(), [-0.28, 1.15, 0], [PI / 2, 0, 0]);
    k.cyl(0.77, 0.77, 0.04, m(sky, 0.2), [-0.28, 1.15, 0]);
    for (const [a, h] of [
      [0.5, 0.55],
      [0.85, 0.34],
      [1.3, 0.75],
      [1.75, 0.4],
    ] as const)
      k.box(
        0.17,
        h,
        0.08,
        0.04,
        m(sky, 0.2),
        [-0.28 + Math.cos(a) * 0.79, 1.12 - h / 2, Math.sin(a) * 0.79],
        [0, PI / 2 - a, 0],
      );
    k.ring(0.8, 0.025, steel(), [-0.28, 1.05, 0], [0.5, 0, 0], PI);
    const g = k.group([0.98, 0.95, 0.25], [0.2, 0, -0.35]);
    g.cyl(0.08, 0.1, 0.85, m(tomato, 0.35), [0, -0.45, 0]);
    g.box(0.5, 0.24, 0.15, 0.04, steel(), [0, 0.06, 0]);
    g.box(0.48, 0.42, 0.13, 0.05, m("#4a2f20", 0.9), [0, 0.36, 0]);
    g.box(0.49, 0.2, 0.14, 0.05, m(sky, 0.3), [0, 0.52, 0]);
  },
  auto: (k) => {
    k.box(2.7, 0.46, 1.2, 0.2, m(tomato, 0.18), [0, 0.52, 0]);
    k.cut(
      [
        [-0.86, 0],
        [0.82, 0],
        [0.42, 0.52],
        [-0.55, 0.52],
      ],
      0.86,
      0.08,
      m("#1d2a38", 0.08),
      [-0.1, 0.7, 0],
      [0, 0, 0],
      false,
    );
    k.box(1.06, 0.1, 0.98, 0.05, m(tomato, 0.18), [-0.16, 1.32, 0]);
    k.box(0.09, 0.56, 1.0, 0.03, m(tomato, 0.18), [-0.12, 1.0, 0]);
    for (const x of [-0.82, 0.84]) for (const z of [-0.52, 0.52]) wheel(k, x, z, 0.32);
    for (const z of [-0.36, 0.36]) {
      k.ball(0.12, m("#fff3c4", 0.1), [1.31, 0.58, z], [0.5, 1, 1]);
      k.ball(0.09, m("#a31212", 0.2), [-1.33, 0.58, z], [0.4, 1, 1.4]);
    }
    k.box(0.08, 0.1, 1.1, 0.03, steel(), [1.33, 0.36, 0]);
  },
  kerek: (k) => {
    k.ring(0.78, 0.29, m("#26282e", 0.8), [0, 1.06, 0], [0, 0.4, 0]);
    const g = k.group([0, 1.06, 0], [0, 0.4, 0]);
    g.cyl(0.6, 0.6, 0.3, m("#6d747e", 0.3, 0.8), [0, 0, 0], [PI / 2, 0, 0], 48, true);
    g.cyl(0.18, 0.18, 0.36, m(tomato, 0.3), [0, 0, 0], [PI / 2, 0, 0]);
    for (let i = 0; i < 5; i++) {
      const a = i * PI * 0.4 + PI / 2;
      g.box(
        0.17,
        0.5,
        0.14,
        0.05,
        steel(),
        [Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0.05],
        [0, 0, a - PI / 2],
      );
    }
    const w = k.group([1.02, 0.1, 0.75], [-PI / 2, 0, 0.8]);
    w.box(0.2, 1.2, 0.09, 0.04, m(amber, 0.3), [0, 0, 0]);
    w.ring(0.2, 0.08, m(amber, 0.3), [0, 0.72, 0], [0, 0, PI * 0.75 - 0.05], PI * 1.5);
    w.ring(0.16, 0.07, m(amber, 0.3), [0, -0.68, 0]);
  },
  konyha: (k) => {
    k.lathe(
      [
        [0, 0],
        [0.82, 0],
        [0.98, 0.12],
        [1.0, 0.9],
        [1.05, 0.95],
      ],
      m(tomato, 0.2),
      [0, 0, 0],
      false,
    );
    k.lathe(
      [
        [1.08, 0.95],
        [1.02, 1.0],
        [0.72, 1.2],
        [0.3, 1.31],
        [0, 1.33],
      ],
      m(tomato, 0.2),
      [0, 0, 0],
    );
    k.ring(1.03, 0.045, steel(), [0, 0.96, 0], [PI / 2, 0, 0]);
    k.cyl(0.07, 0.09, 0.12, steel(), [0, 1.38, 0]);
    k.ball(0.17, m("#2a2c32"), [0, 1.52, 0], [1, 0.75, 1]);
    for (const s of [-1, 1]) k.ring(0.2, 0.065, m("#2a2c32"), [s * 1.08, 0.72, 0], [PI / 2, 0, 0]);
  },
  taska: (k) => {
    k.cut(
      [
        [-0.95, 0.1],
        [0.95, 0.1],
        [0.8, 1.2],
        [-0.8, 1.2],
      ],
      0.42,
      0.1,
      m(plum, 0.35),
      [0, 0, 0],
      [0, 0, 0],
      false,
    );
    k.cut(
      [
        [-0.78, 1.22],
        [0.78, 1.22],
        [0.66, 0.72],
        [0, 0.56],
        [-0.66, 0.72],
      ],
      0.05,
      0.04,
      m("#a65aa0", 0.35),
      [0, 0, 0.32],
      [0, 0, 0],
      false,
    );
    k.box(0.24, 0.2, 0.1, 0.04, gold(), [0, 0.64, 0.39]);
    for (const z of [-0.14, 0.14])
      k.ring(0.46, 0.05, m(plum, 0.35), [0, 1.26, z], [0, 0, 0], PI, [1, 1.3, 1]);
    for (const s of [-1, 1]) k.ring(0.08, 0.025, gold(), [s * 0.46, 1.27, 0.14]);
  },
  polo: (k) => {
    k.cut(
      [
        [-0.32, 1.95],
        [-0.62, 1.86],
        [-1.22, 1.42],
        [-0.96, 1.05],
        [-0.62, 1.24],
        [-0.62, 0.14],
        [0.62, 0.14],
        [0.62, 1.24],
        [0.96, 1.05],
        [1.22, 1.42],
        [0.62, 1.86],
        [0.32, 1.95],
        [0.16, 1.78],
        [-0.16, 1.78],
      ],
      0.16,
      0.1,
      m(amber, 0.85),
      [0, 0, 0],
      [0, 0, 0],
      false,
    );
    k.box(0.62, 0.1, 0.05, 0.02, m(white, 0.8), [0, 1.18, 0.18]);
    k.box(0.62, 0.1, 0.05, 0.02, m(tomato, 0.8), [0, 1.02, 0.18]);
    k.box(0.62, 0.1, 0.05, 0.02, m(teal, 0.8), [0, 0.86, 0.18]);
    k.tube(
      [
        [0, 1.95, 0],
        [0, 2.18, 0],
        [0.12, 2.32, 0],
        [0, 2.42, 0],
        [-0.11, 2.33, 0],
      ],
      0.03,
      steel(),
    );
  },
  cipo: (k) => {
    k.cut(
      [
        [-1.18, 0.02],
        [1.15, 0.02],
        [1.36, 0.2],
        [1.2, 0.34],
        [0, 0.3],
        [-1.2, 0.36],
        [-1.3, 0.18],
      ],
      0.6,
      0.09,
      m(white, 0.5),
      [0, 0.08, 0],
    );
    k.cut(
      [
        [-1.12, 0.3],
        [0, 0.3],
        [1.1, 0.32],
        [1.22, 0.5],
        [0.98, 0.7],
        [0.56, 0.84],
        [0.2, 1.08],
        [-0.06, 1.34],
        [-0.3, 1.34],
        [-0.62, 1.2],
        [-0.94, 1.3],
        [-1.16, 1.36],
        [-1.2, 0.95],
      ],
      0.4,
      0.15,
      m(sky, 0.55),
      [0, 0.06, 0],
    );
    k.box(0.5, 0.05, 0.42, 0.02, m("#2b6fa8", 0.8), [-0.62, 1.42, 0], [0, 0, 0.02]);
    k.box(0.1, 0.5, 0.34, 0.04, m(white, 0.6), [-0.16, 1.48, 0], [0, 0, 0.35]);
    k.cut(
      [
        [0.92, 0.36],
        [1.3, 0.38],
        [1.32, 0.52],
        [1.08, 0.7],
        [0.86, 0.72],
      ],
      0.44,
      0.14,
      m(white, 0.5),
      [0.01, 0.06, 0],
    );
    for (const z of [-1, 1]) {
      k.ball(0.24, m(tomato, 0.5), [-0.5, 0.78, z * 0.35], [1, 1, 0.16]);
      k.box(0.3, 0.07, 0.04, 0.02, m(white, 0.6), [-0.5, 0.78, z * 0.39], [0, 0, 0.7]);
    }
    for (let i = 0; i < 4; i++)
      k.box(
        0.08,
        0.07,
        0.46,
        0.03,
        m(white, 0.6),
        [0.56 - i * 0.17, 1.05 + i * 0.145, 0],
        [0, 0, -0.85],
      );
  },
  parfum: (k) => {
    k.box(1.2, 1.25, 0.6, 0.12, glass("#ffb65c", 0.45), [0, 0.64, 0]);
    k.box(1.04, 0.8, 0.44, 0.08, m("#ff9a4a", 0.1), [0, 0.5, 0]);
    k.box(0.62, 0.42, 0.03, 0.01, m(cream, 0.5), [0, 0.64, 0.31]);
    k.cyl(0.17, 0.17, 0.16, gold(), [0, 1.34, 0]);
    k.box(0.52, 0.5, 0.42, 0.08, gold(), [0, 1.65, 0]);
  },
  bor: (k) => {
    k.lathe(
      [
        [0, 0],
        [0.4, 0],
        [0.42, 0.06],
        [0.42, 1.15],
        [0.34, 1.42],
        [0.15, 1.6],
        [0.13, 2.05],
        [0.16, 2.07],
        [0.16, 2.2],
        [0, 2.2],
      ],
      m("#1f4a35", 0.1),
      [-0.5, 0, 0],
      false,
    );
    k.cyl(0.43, 0.43, 0.52, m(cream, 0.8), [-0.5, 0.72, 0], [0, 0, 0], 48, true);
    k.cyl(0.17, 0.165, 0.42, m("#c21f3a", 0.4), [-0.5, 2.02, 0]);
    k.ball(0.09, gold(), [-0.5, 0.78, 0.42], [1, 1, 0.3]);
    k.lathe(
      [
        [0.42, 0.02],
        [0.05, 0.05],
        [0.04, 0.72],
        [0.24, 0.8],
        [0.42, 1.08],
        [0.35, 1.5],
      ],
      glass("#eaf4ff", 0.35),
      [0.62, 0, 0.1],
    );
    k.cyl(0.035, 0.05, 0.76, glass("#dfeaf5", 0.75), [0.62, 0.42, 0.1]);
    k.lathe(
      [
        [0, 0.8],
        [0.22, 0.82],
        [0.39, 1.06],
        [0.39, 1.14],
        [0, 1.14],
      ],
      m("#a3122f", 0.15),
      [0.62, 0, 0.1],
    );
  },
  bolt: (k) => {
    k.box(1.55, 1.5, 0.8, 0.05, m(pink, 0.55), [0, 0.76, 0]);
    k.box(1.4, 0.04, 0.66, 0.01, m("#a03d78"), [0, 1.5, 0]);
    for (const z of [-0.3, 0.3])
      k.ring(0.33, 0.04, m(white), [0, 1.48, z], [0, 0, 0], PI, [1, 1.35, 1]);
    k.ball(0.28, m(white, 0.4), [0, 0.74, 0.38], [1, 1, 0.12]);
    const g = k.group([0, 0.74, 0.43]);
    g.cut(
      [
        [-0.13, -0.05],
        [0.14, 0.02],
        [0.03, 0.05],
        [-0.01, 0.16],
      ],
      0.01,
      0.01,
      m(tomato),
      [0, 0, 0],
      [0, 0, 0.4],
      false,
    );
    k.box(0.5, 0.5, 0.5, 0.04, m("#d6a06a", 0.8), [1.12, 0.25, 0.35], [0, 0.4, 0]);
    k.box(0.12, 0.51, 0.51, 0.01, m(cream, 0.6), [1.12, 0.25, 0.35], [0, 0.4, 0]);
  },
  kacsa: (k) => {
    const y = m("#ffcf2e", 0.25);
    k.ball(0.9, y, [-0.05, 0.62, 0], [1.1, 0.72, 0.85]);
    k.ball(0.35, y, [-0.98, 0.95, 0], [1.1, 0.6, 0.7], [0, 0, -0.7]);
    k.ball(0.56, y, [0.5, 1.48, 0]);
    k.ball(0.26, m("#ff7a2a", 0.3), [1.04, 1.4, 0], [1.1, 0.38, 0.9]);
    for (const z of [-1, 1]) {
      k.ball(0.09, dark(), [0.88, 1.66, z * 0.34]);
      k.ball(0.03, m(white), [0.95, 1.7, z * 0.36]);
      k.ball(0.45, m("#ffbe14", 0.3), [-0.16, 0.76, z * 0.7], [1.15, 0.65, 0.28], [0, 0, 0.25]);
    }
  },
  csont: (k) => {
    k.lathe(
      [
        [0, 0],
        [1.02, 0],
        [1.1, 0.08],
        [0.9, 0.55],
        [0.82, 0.55],
        [0.72, 0.3],
        [0, 0.28],
      ],
      m(tomato, 0.25),
      [0, 0, 0],
      false,
    );
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        r = 0.68 * Math.sqrt(i / 26);
      k.ball(0.13, m(i % 3 ? "#a3622f" : "#c98544", 0.8), [
        Math.cos(a) * r,
        0.46 + (0.7 - r) * 0.28,
        Math.sin(a) * r,
      ]);
    }
    const g = k.group([0.1, 1.02, 0.15], [0.35, 0.3, 0.42]);
    g.cyl(0.15, 0.15, 1.1, m(cream, 0.5), [0, 0, 0], [0, 0, PI / 2]);
    for (const s of [-1, 1])
      for (const t of [-1, 1]) g.ball(0.22, m(cream, 0.5), [s * 0.62, t * 0.16, 0]);
  },
  noveny: (k) => {
    k.lathe(
      [
        [0, 0],
        [0.46, 0],
        [0.64, 0.7],
        [0.72, 0.7],
        [0.72, 0.86],
        [0.6, 0.86],
        [0.56, 0.74],
        [0, 0.72],
      ],
      m("#e2784a", 0.7),
      [0, 0, 0],
      false,
    );
    for (let i = 0; i < 11; i++)
      leaf(
        k,
        i * 2.4,
        0.25 + (i % 4) * 0.24,
        0.72 + ((i * 7) % 5) * 0.13,
        0.72,
        ["#2f9a55", "#4fb562", "#227a48"][i % 3]!,
      );
    for (const [x, h, z] of [
      [0.18, 1.72, 0.2],
      [-0.32, 1.5, 0.32],
    ] as const) {
      k.tube(
        [
          [0, 0.72, 0],
          [x * 0.7, h * 0.7, z * 0.7],
          [x, h, z],
        ],
        0.02,
        m(green),
      );
      for (let i = 0; i < 6; i++)
        k.ball(
          0.12,
          m(pink, 0.5),
          [x + Math.cos(i * 1.047) * 0.13, h + Math.sin(i * 1.047) * 0.13, z],
          [1, 1, 0.4],
        );
      k.ball(0.08, m(amber), [x, h, z + 0.05]);
    }
  },
  borond: (k) => {
    k.box(1.4, 1.75, 0.62, 0.2, m(teal, 0.35), [0, 1.0, 0]);
    for (let i = -2; i <= 2; i++)
      k.box(0.07, 1.5, 0.68, 0.03, m("#0f746d", 0.35), [i * 0.24, 1.0, 0]);
    for (const x of [-0.24, 0.24]) k.cyl(0.03, 0.03, 0.5, steel(), [x, 2.05, 0]);
    k.box(0.62, 0.1, 0.12, 0.05, dark(), [0, 2.3, 0]);
    for (const x of [-0.5, 0.5]) k.cyl(0.1, 0.1, 0.16, dark(), [x, 0.1, 0.1], [PI / 2, 0, 0]);
    k.cyl(0.24, 0.24, 0.03, m(amber), [0.3, 1.3, 0.35], [PI / 2, 0, 0]);
    k.box(0.42, 0.26, 0.03, 0.02, m(tomato), [-0.3, 0.72, 0.35], [0, 0, 0.15]);
  },
  konyv: (k) => {
    [
      [tomato, 0.1, 0.18],
      [amber, -0.16, 0.52],
      [teal, 0.2, 0.84],
    ].forEach(([c, a, y], i) => {
      const g = k.group([0, y as number, 0], [0, a as number, 0]),
        w = 1.75 - i * 0.12,
        h = 0.31;
      g.box(w, 0.05, 1.2, 0.02, m(c as string, 0.5), [0, h / 2 - 0.02, 0]);
      g.box(w, 0.05, 1.2, 0.02, m(c as string, 0.5), [0, -h / 2 + 0.02, 0]);
      g.box(0.08, h, 1.2, 0.03, m(c as string, 0.5), [-w / 2, 0, 0]);
      g.box(w - 0.1, h - 0.1, 1.1, 0.01, m("#fbf4e4", 0.9), [0, 0, 0]);
    });
    k.cyl(0.4, 0.44, 0.28, dark(), [0, 1.16, 0]);
    k.box(1.25, 0.06, 1.25, 0.02, dark(), [0, 1.34, 0], [0, PI / 4, 0]);
    k.ball(0.06, m(pink), [0, 1.39, 0]);
    k.tube(
      [
        [0, 1.38, 0],
        [0.5, 1.4, 0.24],
        [0.66, 1.2, 0.32],
        [0.67, 0.98, 0.33],
      ],
      0.022,
      m(pink),
    );
    k.cyl(0.05, 0.075, 0.2, m(pink), [0.67, 0.9, 0.33]);
  },
  laptop: (k) => {
    k.box(2.3, 0.12, 1.45, 0.05, m("#d5dbe2", 0.3, 0.6), [0, 0.08, 0.3]);
    k.box(1.95, 0.02, 0.72, 0.005, m("#3a4150"), [0, 0.145, 0.12]);
    k.box(0.6, 0.015, 0.36, 0.005, m("#aab3bf"), [0, 0.145, 0.74]);
    const g = k.group([0, 0.13, -0.42], [-0.22, 0, 0]);
    g.box(2.3, 1.5, 0.09, 0.05, m("#d5dbe2", 0.3, 0.6), [0, 0.76, 0]);
    g.box(2.12, 1.32, 0.02, 0.01, m("#1d2450", 0.2), [0, 0.76, 0.05]);
    g.box(0.8, 0.5, 0.03, 0.02, m(pink), [-0.52, 1.06, 0.07]);
    g.box(0.86, 0.12, 0.03, 0.02, m(white), [0.5, 1.24, 0.07]);
    g.box(0.6, 0.1, 0.03, 0.02, m(sky), [0.37, 1.04, 0.07]);
    [0.2, 0.36, 0.28, 0.5].forEach((h, i) =>
      g.box(0.2, h, 0.03, 0.02, m([amber, tomato, teal, amber][i]!), [
        -0.8 + i * 0.3,
        0.2 + h / 2,
        0.07,
      ]),
    );
  },
  aktataska: (k) => {
    k.box(2.1, 1.35, 0.58, 0.14, m(cognac, 0.45), [-0.15, 0.7, 0]);
    k.box(2.13, 0.1, 0.61, 0.03, m("#8d451e", 0.45), [-0.15, 0.92, 0]);
    for (const x of [-0.75, 0.45]) k.box(0.22, 0.26, 0.08, 0.03, gold(), [x, 0.92, 0.31]);
    k.ring(0.3, 0.06, m("#8d451e", 0.45), [-0.15, 1.38, 0], [0, 0, 0], PI);
    for (let i = 0; i < 6; i++)
      k.cyl(0.32, 0.32, 0.09, gold(), [1.15 + Math.sin(i * 2) * 0.03, 0.05 + i * 0.1, 0.45]);
    for (let i = 0; i < 3; i++) k.cyl(0.32, 0.32, 0.09, gold(), [0.52, 0.05 + i * 0.1, 0.75]);
  },
  lampa: (k) => {
    k.cyl(0.55, 0.6, 0.1, m(teal, 0.3), [-0.35, 0.05, 0]);
    k.tube(
      [
        [-0.35, 0.1, 0],
        [-0.75, 0.75, 0],
        [-0.3, 1.45, 0],
        [0.3, 1.85, 0],
      ],
      0.05,
      gold(),
    );
    const g = k.group([0.5, 1.75, 0], [0, 0, 0.55]);
    g.lathe(
      [
        [0.1, 0.32],
        [0.22, 0.28],
        [0.62, -0.32],
        [0.58, -0.32],
        [0.16, 0.24],
      ],
      m(teal, 0.3),
      [0, 0, 0],
    );
    const b = new T.MeshStandardMaterial({
      color: "#fff2c0",
      emissive: "#ffcf6a",
      emissiveIntensity: 2.4,
    });
    g.ball(0.22, b, [0, -0.2, 0]);
  },
  kad: (k) => {
    const g = k.group([0, 0.72, 0]);
    g.raw(
      new T.SphereGeometry(1, 56, 28, 0, PI * 2, PI / 2, PI / 2),
      m(white, 0.15),
      [0, 0.32, 0],
      [0, 0, 0],
      [1.35, 0.82, 0.78],
    );
    g.ring(1, 0.055, m(white, 0.15), [0, 0.32, 0], [PI / 2, 0, 0], PI * 2, [1.35, 0.78, 1]);
    g.cyl(1, 1, 0.02, m("#7fd0ea", 0.1), [0, 0.2, 0]).scale.set(1.26, 1, 0.72);
    for (let i = 0; i < 16; i++)
      g.ball(0.13 + (i % 4) * 0.045, m(white, 0.6), [
        -0.75 + ((i * 0.37) % 1) * 1.1,
        0.27,
        -0.35 + ((i * 0.61) % 1) * 0.7,
      ]);
    for (const x of [-0.7, 0.7]) for (const z of [-0.32, 0.32]) k.ball(0.12, gold(), [x, 0.12, z]);
    k.tube(
      [
        [1.22, 1.02, 0],
        [1.22, 1.55, 0],
        [1.0, 1.68, 0],
        [0.82, 1.5, 0],
      ],
      0.05,
      gold(),
    );
    g.ball(0.2, m("#ffcf2e", 0.25), [0.5, 0.36, 0.12], [1.15, 0.8, 0.9]);
    g.ball(0.13, m("#ffcf2e", 0.25), [0.62, 0.58, 0.12]);
    g.ball(0.06, m("#ff7a2a"), [0.76, 0.56, 0.12], [1.2, 0.5, 1]);
  },
  napelem: (k) => {
    k.cyl(1.3, 1.35, 0.1, m("#7cc04a", 0.8), [0, 0.05, 0]);
    const g = k.group([0.05, 0.86, 0], [-0.75, 0, 0]);
    g.box(2.1, 1.35, 0.08, 0.03, steel(), [0, 0, 0]);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++)
        g.box(0.47, 0.39, 0.03, 0.01, m("#1f3f9c", 0.08, 0.2), [
          -0.75 + i * 0.5,
          -0.43 + j * 0.43,
          0.045,
        ]);
    for (const x of [-0.6, 0.7]) k.cyl(0.04, 0.04, 0.9, steel(), [x, 0.45, -0.25]);
    const s = new T.MeshStandardMaterial({
      color: "#ffd23a",
      emissive: "#ffb21a",
      emissiveIntensity: 0.7,
    });
    k.ball(0.34, s, [-0.85, 1.95, -0.35]);
    for (let i = 0; i < 8; i++)
      k.box(
        0.07,
        0.2,
        0.07,
        0.03,
        s,
        [-0.85 + Math.cos((i * PI) / 4) * 0.54, 1.95 + Math.sin((i * PI) / 4) * 0.54, -0.35],
        [0, 0, (i * PI) / 4 - PI / 2],
      );
  },
  torta: (k) => {
    k.cyl(1.2, 1.2, 0.06, gold(), [0, 0.05, 0]);
    k.cyl(1.0, 1.0, 0.62, m("#fff1e2", 0.6), [0, 0.38, 0]);
    k.cyl(1.03, 1.03, 0.12, m(pink, 0.35), [0, 0.7, 0]);
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8,
        h = 0.16 + ((i * 5) % 4) * 0.07;
      k.box(
        0.2,
        h,
        0.1,
        0.05,
        m(pink, 0.35),
        [Math.cos(a) * 1.0, 0.68 - h / 2, Math.sin(a) * 1.0],
        [0, PI / 2 - a, 0],
      );
    }
    k.cyl(0.62, 0.62, 0.5, m("#7a3f22", 0.5), [0, 1.0, 0]);
    k.cyl(0.65, 0.65, 0.1, m("#fff1e2", 0.4), [0, 1.27, 0]);
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3;
      k.ball(0.12, m("#d81f3a", 0.12), [Math.cos(a) * 0.44, 1.4, Math.sin(a) * 0.44]);
    }
    k.cyl(0.05, 0.05, 0.42, m(sky), [0, 1.52, 0]);
    k.ball(
      0.075,
      new T.MeshStandardMaterial({ color: "#ffd98a", emissive: "#ffae2a", emissiveIntensity: 2 }),
      [0, 1.82, 0],
      [0.8, 1.6, 0.8],
    );
  },
  mikrofon: (k) => {
    k.cyl(0.62, 0.66, 0.1, dark(), [0, 0.05, 0]);
    k.cyl(0.05, 0.05, 0.85, steel(), [0, 0.5, 0]);
    const g = k.group([0, 1.35, 0], [-0.12, 0, -0.35]);
    g.cyl(0.3, 0.17, 0.85, m(indigo, 0.25), [0, -0.38, 0]);
    g.ring(0.37, 0.06, gold(), [0, 0.12, 0], [PI / 2, 0, 0]);
    g.raw(
      new T.IcosahedronGeometry(0.46, 4),
      new T.MeshStandardMaterial({
        color: "#dfe4ea",
        metalness: 0.9,
        roughness: 0.32,
        flatShading: true,
        envMapIntensity: 1.5,
      }),
      [0, 0.45, 0],
    );
    g.ring(0.465, 0.035, gold(), [0, 0.45, 0], [PI / 2, 0, 0]);
    for (const [x, y, z, c] of [
      [-0.95, 0.12, 0.5, pink],
      [0.9, 0.1, 0.55, amber],
      [0.75, 0.12, -0.6, sky],
      [-0.6, 0.1, -0.7, teal],
    ] as const)
      k.box(0.2, 0.04, 0.12, 0.01, m(c), [x, y, z], [0.3, x * 3, 0.2]);
  },
  ora: (k) => {
    const g = k.group([0, 1.1, 0], [-0.12, 0, 0]);
    g.box(0.62, 2.1, 0.12, 0.05, m("#23407a", 0.6), [0, 0, -0.1]);
    g.cyl(0.8, 0.8, 0.24, gold(), [0, 0, 0], [PI / 2, 0, 0]);
    g.cyl(0.68, 0.68, 0.02, m("#f8f3e6", 0.4), [0, 0, 0.125], [PI / 2, 0, 0]);
    for (let i = 0; i < 12; i++)
      g.box(
        0.05,
        i % 3 ? 0.08 : 0.15,
        0.02,
        0.005,
        m("#23407a"),
        [Math.sin((i * PI) / 6) * 0.56, Math.cos((i * PI) / 6) * 0.56, 0.14],
        [0, 0, (-i * PI) / 6],
      );
    g.box(0.06, 0.36, 0.02, 0.01, dark(), [-0.13, 0.11, 0.16], [0, 0, 0.9]);
    g.box(0.045, 0.5, 0.02, 0.01, dark(), [0.2, 0.13, 0.17], [0, 0, -1.0]);
    g.box(0.02, 0.6, 0.02, 0.005, m(tomato), [0.02, -0.18, 0.18], [0, 0, 0.1]);
    g.cyl(0.09, 0.09, 0.14, gold(), [0.88, 0, 0], [0, 0, PI / 2]);
  },
  szemuveg: (k) => {
    const g = k.group([0, 0.78, 0.35], [-0.08, 0, 0]);
    for (const s of [-1, 1]) {
      g.ring(0.56, 0.085, m("#23407a", 0.2), [s * 0.7, 0, 0], [0, 0, 0], PI * 2, [1.08, 0.95, 1]);
      g.cyl(0.54, 0.54, 0.03, glass("#ffb0de", 0.45), [s * 0.7, 0, 0], [PI / 2, 0, 0]).scale.set(
        1.08,
        1,
        0.95,
      );
      g.tube(
        [
          [s * 1.3, 0.2, 0],
          [s * 1.36, 0.2, -0.3],
          [s * 1.3, 0.16, -1.1],
          [s * 1.26, -0.12, -1.5],
        ],
        0.055,
        m("#23407a", 0.2),
      );
    }
    g.tube(
      [
        [-0.16, 0.12, 0],
        [0, 0.24, 0.03],
        [0.16, 0.12, 0],
      ],
      0.06,
      gold(),
    );
    k.box(2.3, 0.2, 1.4, 0.08, m(amber, 0.6), [0, 0.1, -0.1]);
  },
  fogaskerek: (k) => {
    const gear = (n: number, R: number, mat: T.Material, p: V, rot: V) => {
      const pts: number[][] = [];
      for (let i = 0; i < n; i++)
        for (const [o, r] of [
          [0, 0.8],
          [0.22, 0.82],
          [0.3, 1],
          [0.62, 1],
          [0.7, 0.82],
        ] as const) {
          const a = ((i + o) / n) * PI * 2;
          pts.push([Math.cos(a) * R * r, Math.sin(a) * R * r]);
        }
      const s = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)));
      s.holes.push(new T.Path().absarc(0, 0, R * 0.3, 0, PI * 2, true));
      const q = new T.ExtrudeGeometry(s, {
        depth: 0.24,
        bevelEnabled: true,
        bevelSize: 0.03,
        bevelThickness: 0.03,
        bevelSegments: 3,
      });
      k.raw(q, mat, p, rot);
    };
    gear(12, 0.95, m(amber, 0.3, 0.3), [-0.4, 0.98, -0.1], [0, 0.15, 0]);
    gear(9, 0.62, m(teal, 0.3, 0.3), [0.92, 1.42, -0.05], [0, 0.15, 0.2]);
    gear(8, 0.5, m(tomato, 0.3, 0.3), [0.82, 0.52, 0.12], [0, 0.15, 0.1]);
  },
  ajandek: (k) => {
    k.box(1.6, 1.15, 1.6, 0.06, m(tomato, 0.45), [0, 0.58, 0]);
    k.box(1.72, 0.3, 1.72, 0.06, m("#f2644e", 0.45), [0, 1.24, 0]);
    k.box(0.32, 1.42, 1.75, 0.02, m(cream, 0.4), [0, 0.72, 0]);
    k.box(1.75, 1.42, 0.32, 0.02, m(cream, 0.4), [0, 0.72, 0]);
    for (const s of [-1, 1])
      k.ring(
        0.26,
        0.085,
        m(cream, 0.4),
        [s * 0.29, 1.62, 0],
        [0, 0.3 * s, s * 0.5],
        PI * 2,
        [1.15, 0.8, 1.6],
      );
    k.ball(0.14, m(cream, 0.4), [0, 1.52, 0]);
  },
  fagyi: (k) => {
    k.cyl(0.5, 0.62, 0.14, m(white, 0.3), [0, 0.07, 0]);
    k.ring(0.32, 0.05, steel(), [0, 0.55, 0], [PI / 2, 0, 0]);
    for (const s of [-1, 1]) k.cyl(0.025, 0.025, 0.5, steel(), [s * 0.33, 0.32, 0]);
    k.cyl(0.48, 0.05, 1.15, m("#dd9a4e", 0.7), [0, 0.78, 0], [0, 0, 0], 24);
    for (let i = 0; i < 5; i++)
      k.ring(
        0.13 + i * 0.075,
        0.018,
        m("#b87432", 0.7),
        [0, 0.45 + i * 0.19, 0],
        [PI / 2 + 0.25, 0, 0],
      );
    k.ball(0.48, m(pink, 0.55), [-0.22, 1.52, 0.05]);
    k.ball(0.46, m("#8fe0c0", 0.55), [0.3, 1.56, -0.05]);
    k.ball(0.45, m("#fff0cf", 0.55), [0.02, 2.02, 0]);
    k.ball(0.12, m("#d81f3a", 0.12), [0.05, 2.5, 0]);
    k.cyl(0.05, 0.05, 0.8, m(cognac, 0.7), [0.45, 2.2, -0.15], [0, 0, -0.5]);
  },
};

export function buildIcon(id: string) {
  const g = new T.Group();
  MAKE[id]?.(kit(g));
  return g;
}
