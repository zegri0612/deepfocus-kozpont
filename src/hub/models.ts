import * as T from "three";

/** A központ 3D-s tárgyai: krém, fekete és szürke matt anyagok, egyetlen rózsaszín a rád váró kártyának. */
type Mat = T.MeshStandardMaterial;
const material = (color: string, roughness = 0.5, metalness = 0, env = 0.55): Mat =>
  new T.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: env });

export type Kit = ReturnType<typeof createKit>;

export function createKit() {
  const W = material("#e6e1d9", 0.48);
  const D = material("#343434", 0.42);
  const G = material("#77736d", 0.5);
  const S = material("#a9a9a9", 0.24, 0.9, 1);
  const P = material("#ff7fca", 0.5);
  P.emissive = new T.Color("#ff7fca");
  P.emissiveIntensity = 0.42;
  const W2 = W.clone();
  W2.side = T.DoubleSide;
  const GLASS = new T.MeshPhysicalMaterial({
    color: "#fff",
    transparent: true,
    opacity: 0.1,
    roughness: 0.08,
    envMapIntensity: 0.6,
  });

  const add = (
    g: T.Object3D,
    geo: T.BufferGeometry,
    m: T.Material,
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    o.castShadow = o.receiveShadow = m !== GLASS;
    g.add(o);
    return o;
  };
  const group = (g: T.Object3D, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const q = new T.Group();
    q.position.set(x, y, z);
    q.rotation.set(rx, ry, rz);
    g.add(q);
    return q;
  };
  const rounded = (w: number, h: number, r: number) => {
    const s = new T.Shape();
    const x = -w / 2;
    const y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
    s.lineTo(x + w, y + h - r);
    s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
    s.lineTo(x + r, y + h);
    s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(x, y + r);
    s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
    return s;
  };
  const solid = (s: T.Shape, d: number, b = 0.025) => {
    const g = new T.ExtrudeGeometry(s, {
      depth: Math.max(d - 2 * b, 0.001),
      bevelEnabled: true,
      bevelThickness: b,
      bevelSize: b,
      bevelOffset: -b,
      bevelSegments: 4,
      curveSegments: 24,
    });
    g.translate(0, 0, -d / 2 + b);
    return g;
  };
  const slab = (w: number, h: number, d: number, r = 0.07, b?: number) =>
    solid(rounded(w, h, r), d, b);
  const poly = (pts: number[][], d: number, b = 0.025) => {
    const s = new T.Shape();
    pts.forEach(([x, y], i) => (i ? s.lineTo(x!, y!) : s.moveTo(x!, y!)));
    s.closePath();
    return solid(s, d, b);
  };
  const lathe = (p: number[][], n = 90) =>
    new T.LatheGeometry(new T.SplineCurve(p.map(([x, y]) => new T.Vector2(x, y))).getPoints(n), 64);
  const cyl = (a: number, b: number, h: number, n = 48) => new T.CylinderGeometry(a, b, h, n);
  const ball = (r: number) => new T.SphereGeometry(r, 40, 28);
  const ring = (r: number, t: number, arc = Math.PI * 2) => new T.TorusGeometry(r, t, 20, 72, arc);
  const pill = (r: number, l: number) => new T.CapsuleGeometry(r, l, 10, 28);
  const tube = (pts: number[][], r: number) =>
    new T.TubeGeometry(
      new T.CatmullRomCurve3(pts.map(([x, y, z]) => new T.Vector3(x, y, z ?? 0))),
      60,
      r,
      16,
      false,
    );
  const star = (R: number, r: number, d: number, n = 5) =>
    poly(
      Array.from({ length: n * 2 }, (_, i) => {
        const a = (i * Math.PI) / n + Math.PI / 2;
        const q = i % 2 ? r : R;
        return [Math.cos(a) * q, Math.sin(a) * q];
      }),
      d,
      0.04,
    );
  const gear = (R: number, d: number, n = 10) => {
    const pts: number[][] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const q = Math.PI / n;
      for (const [f, k] of [
        [0, 0.8],
        [0.45, 0.8],
        [0.62, 1],
        [1.28, 1],
        [1.45, 0.8],
      ])
        pts.push([Math.cos(a + q * f!) * R * k!, Math.sin(a + q * f!) * R * k!]);
    }
    const s = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)));
    const hole = new T.Path();
    hole.absarc(0, 0, R * 0.32, 0, Math.PI * 2, true);
    s.holes.push(hole);
    return solid(s, d, 0.03);
  };
  const check = (g: T.Object3D, m: T.Material, x: number, y: number, z: number, k = 1) => {
    const q = group(g, x, y, z);
    q.scale.setScalar(k);
    add(q, pill(0.055, 0.2), m, -0.13, -0.04, 0, 0, 0, 0.8);
    add(q, pill(0.055, 0.42), m, 0.1, 0.05, 0, 0, 0, -0.62);
  };
  const lines = (g: T.Object3D, m: T.Material, x: number, y: number, z: number, ws: number[]) =>
    ws.forEach((w, i) => add(g, slab(w, 0.06, 0.03, 0.025, 0.008), m, x + w / 2, y - i * 0.16, z));
  return {
    W,
    D,
    G,
    S,
    P,
    W2,
    GLASS,
    add,
    group,
    rounded,
    solid,
    slab,
    poly,
    lathe,
    cyl,
    ball,
    ring,
    pill,
    tube,
    star,
    gear,
    check,
    lines,
  };
}

type Build = (g: T.Object3D, k: Kit) => void;
const PI = Math.PI;

const phone = (
  g: T.Object3D,
  k: Kit,
  x: number,
  z: number,
  ry: number,
  m: T.Material,
  s: number,
) => {
  const q = k.group(g, x, 0.86 * s, z, -0.08, ry);
  q.scale.setScalar(s);
  k.add(q, k.slab(0.98, 1.72, 0.12, 0.13, 0.035), m);
  return q;
};
const bubble = (
  g: T.Object3D,
  k: Kit,
  w: number,
  h: number,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  ry: number,
  f: number,
) => {
  const q = k.group(g, x, y, z, 0, ry);
  k.add(q, k.solid(k.rounded(w, h, 0.2), 0.2, 0.05), m);
  k.add(
    q,
    k.poly(
      [
        [-0.12 * f, 0.12],
        [0.3 * f, 0.12],
        [-0.16 * f, -0.3],
      ],
      0.18,
      0.03,
    ),
    m,
    -w * 0.24 * f,
    -h / 2,
    0,
  );
  return q;
};
const calendar = (g: T.Object3D, k: Kit) => {
  const q = k.group(g, 0, 0.78, 0, -0.12, -0.18);
  k.add(q, k.slab(1.45, 1.4, 0.16, 0.1), k.W);
  k.add(q, k.slab(1.45, 0.34, 0.18, 0.08), k.D, 0, 0.55, 0.01);
  for (const x of [-0.4, 0.4]) k.add(q, k.pill(0.05, 0.16), k.S, x, 0.76, 0.06);
  return q;
};
const paper = (g: T.Object3D, k: Kit, m: T.Material, x = 0, y = 0.86, z = 0, ry = -0.2) => {
  const q = k.group(g, x, y, z, -0.1, ry);
  k.add(q, k.slab(1.2, 1.6, 0.08, 0.08), m);
  return q;
};
const lens = (g: T.Object3D, k: Kit, x: number, y: number, z: number, s = 1) => {
  const m = k.group(g, x, y, z, -0.12, -0.25, 0.62);
  m.scale.setScalar(s);
  k.add(m, k.ring(0.55, 0.075), k.D);
  k.add(m, k.cyl(0.53, 0.53, 0.03), k.GLASS, 0, 0, 0, PI / 2);
  k.add(m, k.cyl(0.06, 0.06, 0.2), k.S, 0, -0.7, 0);
  k.add(m, k.pill(0.1, 0.55), k.D, 0, -1.06, 0);
};
const megaphone = (g: T.Object3D, k: Kit) => {
  const m = k.group(g, -0.05, 1.05, 0, 0, -0.5, 0.16);
  k.add(
    m,
    k.lathe(
      [
        [0.2, -0.5],
        [0.22, -0.25],
        [0.29, 0.05],
        [0.43, 0.35],
        [0.7, 0.63],
      ],
      48,
    ),
    k.W2,
    0.12,
    0,
    0,
    0,
    0,
    -PI / 2,
  );
  k.add(m, k.pill(0.23, 0.24), k.D, -0.5, 0, 0, 0, 0, PI / 2);
  k.add(m, k.ball(0.15), k.D, 0.3, 0, 0);
  k.add(m, k.slab(0.17, 0.66, 0.17, 0.05), k.D, -0.34, -0.5, 0, 0, 0, -0.18);
  k.add(m, k.ring(0.7, 0.03), k.D, 0.75, 0, 0, 0, PI / 2);
  k.add(g, k.cyl(0.07, 0.07, 0.7), k.S, -0.32, 0.32, 0);
  k.add(g, k.cyl(0.34, 0.36, 0.07), k.D, -0.32, 0.035, 0);
};
const envelope = (g: T.Object3D, k: Kit, x = 0, y = 0.66, z = 0, ry = -0.22, m?: T.Material) => {
  const q = k.group(g, x, y, z, -0.12, ry);
  k.add(q, k.slab(1.75, 1.15, 0.16, 0.08), m ?? k.W);
  k.add(
    q,
    k.poly(
      [
        [-0.82, 0.54],
        [0.82, 0.54],
        [0, -0.14],
      ],
      0.07,
      0.02,
    ),
    k.G,
    0,
    0,
    0.09,
  );
  return q;
};
const person = (g: T.Object3D, k: Kit, m: T.Material, x: number, z: number, s: number) => {
  const q = k.group(g, x, 0, z);
  q.scale.setScalar(s);
  k.add(
    q,
    k.lathe([
      [0, 0],
      [0.42, 0],
      [0.44, 0.1],
      [0.4, 0.42],
      [0.26, 0.66],
      [0, 0.74],
    ]),
    m,
  );
  k.add(q, k.ball(0.27), m, 0, 1, 0);
};
const book = (
  g: T.Object3D,
  k: Kit,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  ry: number,
  w = 1.35,
) => {
  const q = k.group(g, x, y, z, 0, ry);
  k.add(q, k.slab(w, 0.95, 0.26, 0.04), m, 0, 0, 0, -PI / 2);
  k.add(q, k.slab(w - 0.06, 0.9, 0.18, 0.02), m === k.W ? k.G : k.W, 0.06, 0, 0.03, -PI / 2);
};

export const MODELS: Record<string, Build> = {
  // ---- állomások
  kutato: (g, k) => {
    for (let i = 0; i < 4; i++)
      k.add(
        g,
        k.slab(1.25, 0.92, 0.07, 0.05),
        i % 2 ? k.W : k.G,
        -0.08,
        0.04 + i * 0.085,
        0.05,
        -PI / 2,
        0,
        [0.12, -0.1, 0.2, -0.04][i],
      );
    lens(g, k, 0.02, 1.18, 0.12);
  },
  stratega: (g, k) => {
    const q = k.group(g, -0.16, 0, -0.08);
    k.add(
      q,
      k.lathe([
        [0, 0],
        [0.46, 0],
        [0.47, 0.1],
        [0.4, 0.17],
        [0.33, 0.24],
        [0.23, 0.45],
        [0.17, 0.8],
        [0.17, 1.05],
        [0.31, 1.12],
        [0.3, 1.18],
        [0.18, 1.22],
        [0.2, 1.35],
        [0.28, 1.58],
        [0.24, 1.63],
        [0.08, 1.7],
        [0, 1.71],
      ]),
      k.W,
    );
    k.add(q, k.slab(0.09, 0.36, 0.09, 0.015), k.W, 0, 1.87, 0);
    k.add(q, k.slab(0.26, 0.09, 0.09, 0.015), k.W, 0, 1.9, 0);
    for (const [x, z, s] of [
      [0.6, 0.3, 0.62],
      [0.42, -0.55, 0.55],
    ])
      k.add(
        g,
        k.lathe([
          [0, 0],
          [0.36, 0],
          [0.37, 0.09],
          [0.29, 0.2],
          [0.16, 0.42],
          [0.13, 0.66],
          [0.24, 0.72],
          [0.15, 0.78],
          [0.26, 0.95],
          [0.25, 1.13],
          [0.12, 1.26],
          [0, 1.29],
        ]),
        k.D,
        x,
        0,
        z,
      ).scale.setScalar(s!);
  },
  kreativ: (g, k) => {
    phone(g, k, -0.5, -0.4, 0.42, k.G, 0.86);
    phone(g, k, 0.54, -0.42, -0.42, k.G, 0.86);
    const f = phone(g, k, 0, 0.16, 0, k.W, 1);
    k.add(f, k.slab(0.84, 1.56, 0.03, 0.08, 0.01), k.D, 0, 0, 0.065);
    k.add(
      f,
      k.poly(
        [
          [-0.15, -0.22],
          [0.23, 0],
          [-0.15, 0.22],
        ],
        0.09,
        0.02,
      ),
      k.W,
      0,
      0.1,
      0.12,
    );
    k.add(f, k.slab(0.5, 0.05, 0.02, 0.02, 0.006), k.G, -0.1, -0.5, 0.09);
    k.add(f, k.slab(0.34, 0.05, 0.02, 0.02, 0.006), k.G, -0.18, -0.6, 0.09);
  },
  kozonseg: (g, k) => {
    bubble(g, k, 1.05, 0.72, k.G, 0.34, 1.42, -0.34, -0.2, -1);
    const f = bubble(g, k, 1.3, 0.86, k.W, -0.14, 0.8, 0.16, 0.12, 1);
    for (let i = 0; i < 3; i++) k.add(f, k.ball(0.085), k.D, (i - 1) * 0.3, 0, 0.1).scale.z = 0.45;
  },
  megkereses: (g, k) => {
    envelope(g, k, 0.12, 0.62, -0.3, -0.3, k.G);
    const p = k.group(g, -0.05, 1.28, 0.3, 0.35, 0.6, 0.3);
    k.add(
      p,
      k.poly(
        [
          [-0.95, 0.42],
          [0.95, 0],
          [-0.62, 0],
        ],
        0.05,
        0.015,
      ),
      k.W,
      0,
      0,
      0,
      -1.25,
    );
    k.add(
      p,
      k.poly(
        [
          [-0.95, -0.42],
          [0.95, 0],
          [-0.62, 0],
        ],
        0.05,
        0.015,
      ),
      k.W,
      0,
      0,
      0,
      -1.9,
    );
    k.add(
      p,
      k.poly(
        [
          [-0.62, 0],
          [0.95, 0],
          [-0.5, -0.34],
        ],
        0.04,
        0.012,
      ),
      k.D,
      0,
      0,
      0,
    );
  },
  partner: (g, k) => {
    k.add(g, k.ring(0.52, 0.14), k.W, -0.34, 0.66, 0.05, 0.05, 0.35, 0);
    k.add(g, k.ring(0.52, 0.14), k.D, 0.38, 0.66, -0.02, 0.05, -0.75, 0);
  },
  fizetett: megaphone,
  fogadas: (g, k) => {
    k.add(g, k.cyl(0.86, 0.92, 0.16), k.D, 0, 0.08, 0);
    k.add(
      g,
      k.lathe([
        [0.78, 0.2],
        [0.78, 0.28],
        [0.72, 0.6],
        [0.5, 0.88],
        [0.2, 1.0],
        [0, 1.02],
      ]),
      k.W,
    );
    k.add(g, k.cyl(0.05, 0.05, 0.2), k.S, 0, 1.1, 0);
    k.add(g, k.ball(0.13), k.D, 0, 1.24, 0).scale.y = 0.7;
  },
  memoria: (g, k) => {
    const [w, d, h] = [1.9, 1.15, 0.62];
    for (const s of [1, -1]) {
      k.add(g, k.slab(w, h, 0.08, 0.03), k.D, 0, h / 2, (s * d) / 2);
      k.add(g, k.slab(d, h, 0.08, 0.03), k.D, (s * w) / 2, h / 2, 0, 0, PI / 2);
    }
    k.add(g, k.slab(0.5, 0.18, 0.03, 0.03, 0.008), k.W, 0, 0.36, d / 2 + 0.05);
    for (let i = 0; i < 9; i++) {
      const z = -0.44 + i * 0.105;
      const m = i % 3 === 1 ? k.G : k.W;
      k.add(g, k.slab(1.6, 0.8, 0.045, 0.03, 0.012), m, 0, 0.47, z, -0.12);
      k.add(
        g,
        k.slab(0.34, 0.15, 0.045, 0.03, 0.012),
        m,
        -0.55 + (i % 4) * 0.36,
        0.92,
        z - 0.055,
        -0.12,
      );
    }
  },
  // ---- kutató
  niche: (g, k) => {
    const q = k.group(g, -0.05, 0.92, 0, -0.1, -0.45);
    [0.86, 0.6, 0.36, 0.14].forEach((r, i) =>
      k.add(q, k.cyl(r, r, 0.12), i % 2 ? k.D : k.W, 0, 0, i * 0.035, PI / 2),
    );
    k.add(q, k.cyl(0.03, 0.03, 0.9), k.S, 0.22, 0.2, 0.5, 1.2, 0, -0.45);
    k.add(q, k.slab(0.2, 0.24, 0.03, 0.04), k.G, 0.4, 0.36, 0.86, 0.2, 0.5, 0);
    for (const s of [-1, 1])
      k.add(g, k.cyl(0.04, 0.04, 0.6), k.D, s * 0.4, 0.24, -0.25, 0.4, 0, s * 0.25);
  },
  verseny: (g, k) => {
    const q = k.group(g, 0, 0.62, 0, 0.12, -0.55);
    for (const s of [-1, 1]) {
      k.add(q, k.cyl(0.24, 0.36, 1.05), k.D, s * 0.4, 0, 0, -PI / 2);
      k.add(q, k.ring(0.36, 0.05), k.W, s * 0.4, 0, 0.53);
      k.add(q, k.cyl(0.33, 0.33, 0.02), k.S, s * 0.4, 0, 0.52, PI / 2);
      k.add(q, k.cyl(0.25, 0.22, 0.2), k.W, s * 0.4, 0, -0.6, PI / 2);
    }
    k.add(q, k.cyl(0.12, 0.12, 0.5), k.G, 0, 0.05, -0.05, PI / 2);
    k.add(q, k.slab(0.5, 0.14, 0.4, 0.05), k.D, 0, 0.05, -0.05);
    k.add(g, k.slab(1, 0.4, 0.5, 0.08), k.G, 0, 0.13, 0, 0, -0.55);
  },
  jel: (g, k) => {
    const q = k.group(g, 0.05, 1.12, 0, -0.75, 0.45);
    k.add(
      q,
      k.lathe(
        [
          [0, -0.3],
          [0.35, -0.24],
          [0.66, -0.06],
          [0.86, 0.2],
        ],
        40,
      ),
      k.W2,
      0,
      0,
      0,
      PI / 2,
    );
    k.add(q, k.cyl(0.025, 0.025, 0.62), k.S, 0, 0, 0.05, PI / 2);
    k.add(q, k.ball(0.09), k.D, 0, 0, 0.38);
    k.add(g, k.cyl(0.08, 0.12, 0.9), k.D, 0, 0.42, -0.15);
    k.add(g, k.cyl(0.42, 0.46, 0.1), k.D, 0, 0.05, -0.15);
  },
  ceg: (g, k) => {
    const h = (w: number, y: number, x: number, z: number, m: T.Material, n: T.Material) => {
      k.add(g, k.slab(w, y, w, 0.03), m, x, y / 2, z);
      for (let r = 0; r < Math.floor(y / 0.3) - 1; r++)
        for (const c of [-0.24, 0, 0.24])
          k.add(
            g,
            k.slab(0.12 * w * 1.3, 0.15, 0.03, 0.015, 0.006),
            n,
            x + c * w * 1.1,
            0.42 + r * 0.29,
            z + w / 2 + 0.005,
          );
    };
    h(0.8, 1.75, -0.2, -0.1, k.W, k.D);
    h(0.62, 1.05, 0.52, 0.2, k.D, k.G);
  },
  nyelv: (g, k) => {
    const f = bubble(g, k, 1.6, 1.1, k.W, 0, 0.95, 0, -0.2, 1);
    for (const x of [-0.3, 0.22]) {
      k.add(f, k.ball(0.15), k.D, x, -0.06, 0.1).scale.z = 0.5;
      k.add(f, k.ring(0.19, 0.06, PI * 0.55), k.D, x + 0.06, 0, 0.12, 0, 0, PI * 0.52);
    }
  },
  adatellen: (g, k) => {
    const s = new T.Shape();
    s.moveTo(0, 0.86);
    s.bezierCurveTo(0.3, 0.68, 0.5, 0.64, 0.72, 0.62);
    s.bezierCurveTo(0.74, -0.1, 0.5, -0.56, 0, -0.84);
    s.bezierCurveTo(-0.5, -0.56, -0.74, -0.1, -0.72, 0.62);
    s.bezierCurveTo(-0.5, 0.64, -0.3, 0.68, 0, 0.86);
    const q = k.group(g, 0, 0.9, 0, -0.1, -0.3);
    k.add(q, k.solid(s, 0.24, 0.06), k.D);
    k.check(q, k.W, 0, 0, 0.16, 1.5);
  },
  // ---- stratéga
  profil: (g, k) => {
    const q = k.group(g, 0, 0.78, 0, -0.14, -0.28);
    k.add(q, k.slab(1.75, 1.2, 0.1, 0.1), k.W);
    k.add(q, k.ball(0.17), k.D, -0.46, 0.18, 0.08).scale.z = 0.5;
    k.add(q, k.pill(0.17, 0.16), k.D, -0.46, -0.2, 0.06, 0, 0, PI / 2).scale.z = 0.5;
    k.lines(q, k.G, -0.08, 0.2, 0.07, [0.7, 0.55, 0.62]);
  },
  ajanlat: (g, k) => {
    const s = new T.Shape(
      [
        [-0.5, -0.8],
        [0.5, -0.8],
        [0.5, 0.42],
        [0.2, 0.8],
        [-0.2, 0.8],
        [-0.5, 0.42],
      ].map(([x, y]) => new T.Vector2(x, y)),
    );
    const h = new T.Path();
    h.absarc(0, 0.52, 0.1, 0, PI * 2, true);
    s.holes.push(h);
    const b = k.group(g, 0.28, 0.86, -0.25, -0.1, -0.5, -0.32);
    k.add(b, k.solid(s, 0.1), k.G);
    const q = k.group(g, -0.12, 0.86, 0.1, -0.1, -0.2, 0.12);
    k.add(q, k.solid(s, 0.12), k.W);
    k.lines(q, k.D, -0.28, 0.02, 0.075, [0.56, 0.4, 0.5]);
  },
  utvalaszto: (g, k) => {
    k.add(g, k.cyl(0.07, 0.08, 1.95), k.S, 0, 0.97, 0);
    k.add(g, k.cyl(0.36, 0.4, 0.1), k.D, 0, 0.05, 0);
    const a = [
      [-0.7, -0.17],
      [0.55, -0.17],
      [0.78, 0],
      [0.55, 0.17],
      [-0.7, 0.17],
    ];
    k.add(g, k.poly(a, 0.12), k.W, 0.14, 1.6, 0.04, 0, -0.35);
    k.add(
      g,
      k.poly(
        a.map(([x, y]) => [-x!, y!]),
        0.12,
      ),
      k.D,
      -0.16,
      1.17,
      0.04,
      0,
      0.3,
    );
    k.add(g, k.poly(a, 0.12), k.G, 0.12, 0.74, 0.02, 0, 0.35);
  },
  kiserlet: (g, k) => {
    k.add(
      g,
      k.lathe([
        [0, 0],
        [0.62, 0.01],
        [0.72, 0.1],
        [0.62, 0.34],
        [0.24, 0.96],
        [0.2, 1.1],
        [0.2, 1.5],
        [0.27, 1.56],
      ]),
      k.GLASS,
    );
    k.add(
      g,
      k.lathe([
        [0, 0.05],
        [0.6, 0.05],
        [0.67, 0.12],
        [0.58, 0.34],
        [0.44, 0.56],
        [0, 0.56],
      ]),
      k.W,
    );
    k.add(g, k.ring(0.23, 0.045), k.D, 0, 1.55, 0, PI / 2);
    for (const [x, y, r] of [
      [0.06, 0.72, 0.08],
      [-0.08, 0.92, 0.055],
      [0.05, 1.12, 0.04],
    ])
      k.add(g, k.ball(r!), k.G, x, y, 0);
  },
  hetiterv: (g, k) => {
    const q = calendar(g, k);
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 4; c++)
        k.add(
          q,
          k.slab(0.2, 0.17, 0.05, 0.03, 0.01),
          r === 1 && c === 2 ? k.D : k.G,
          -0.46 + c * 0.31,
          0.17 - r * 0.28,
          0.09,
        );
  },
  // ---- kreatív
  kepkocka: (g, k) => {
    const q = k.group(g, 0, 0.86, 0, -0.14, -0.28);
    k.add(q, k.slab(1.85, 1.35, 0.14, 0.05), k.W);
    k.add(q, k.slab(1.6, 1.1, 0.04, 0.03, 0.01), k.D, 0, 0, 0.07);
    k.add(
      q,
      k.poly(
        [
          [-0.72, -0.48],
          [-0.2, 0.24],
          [0.16, -0.18],
          [0.36, 0.04],
          [0.72, -0.48],
        ],
        0.06,
        0.012,
      ),
      k.G,
      0,
      0,
      0.11,
    );
    k.add(q, k.ball(0.13), k.W, 0.44, 0.3, 0.1).scale.z = 0.4;
  },
  szoveg: (g, k) => {
    const q = paper(g, k, k.W, -0.1);
    k.lines(q, k.G, -0.42, 0.5, 0.06, [0.8, 0.66, 0.76, 0.42]);
    const p = k.group(g, 0.42, 0.86, 0.38, -0.2, 0, -0.5);
    k.add(p, k.cyl(0.1, 0.1, 1.15, 8), k.D);
    k.add(p, k.cyl(0.1, 0.012, 0.26, 8), k.W, 0, -0.7, 0);
    k.add(p, k.cyl(0.105, 0.105, 0.12, 8), k.S, 0, 0.62, 0);
  },
  video: (g, k) => {
    for (const [x, z, r, m] of [
      [-0.42, -0.25, 0.4, k.G],
      [0.12, 0.08, 0.16, k.W],
    ] as const) {
      const f = phone(g, k, x, z, r, m, 0.95);
      k.add(f, k.slab(0.82, 1.54, 0.03, 0.08, 0.01), k.D, 0, 0, 0.065);
      for (let i = 0; i < 3; i++)
        k.add(
          f,
          k.slab(0.62, 0.36, 0.04, 0.04, 0.01),
          i === 1 ? k.W : k.G,
          0,
          0.46 - i * 0.46,
          0.1,
        );
    }
  },
  hirdkreativ: (g, k) => {
    [k.G, k.D, k.W].forEach((m, i) => {
      const q = k.group(g, -0.42 + i * 0.4, 0.8, -0.36 + i * 0.32, -0.1, -0.35);
      k.add(q, k.slab(0.95, 1.4, 0.09, 0.08), m);
      k.add(q, k.slab(0.75, 0.62, 0.03, 0.04, 0.01), m === k.W ? k.D : k.W, 0, 0.26, 0.055);
      k.lines(q, m === k.G ? k.W : k.G, -0.36, -0.26, 0.055, [0.7, 0.45]);
    });
  },
  minosegor: (g, k) => {
    k.add(g, k.slab(1.6, 1.1, 0.07, 0.05), k.W, 0, 0.04, 0.1, -PI / 2, 0, 0.15);
    k.add(
      g,
      k.lathe([
        [0, 0],
        [0.46, 0],
        [0.48, 0.16],
        [0.42, 0.26],
        [0.16, 0.42],
        [0.13, 0.76],
        [0.26, 0.98],
        [0.24, 1.2],
        [0, 1.3],
      ]),
      k.D,
      -0.1,
      0.1,
      0,
    );
    k.add(g, k.cyl(0.5, 0.5, 0.09), k.S, -0.1, 0.13, 0);
  },
  // ---- közönség
  insta: (g, k) => {
    const f = phone(g, k, 0, 0, -0.28, k.W, 1.02);
    k.add(f, k.slab(0.84, 1.56, 0.03, 0.08, 0.01), k.D, 0, 0, 0.065);
    const s = new T.Shape();
    s.moveTo(0, -0.3);
    s.bezierCurveTo(-0.5, 0.05, -0.32, 0.38, 0, 0.16);
    s.bezierCurveTo(0.32, 0.38, 0.5, 0.05, 0, -0.3);
    k.add(f, k.solid(s, 0.14, 0.04), k.W, 0, 0.16, 0.15).scale.setScalar(1.15);
    k.lines(f, k.G, -0.3, -0.42, 0.09, [0.6, 0.4]);
  },
  linkedinposzt: (g, k) => {
    const q = k.group(g, 0, 0.62, 0, 0, -0.3);
    k.add(q, k.slab(1.75, 1.1, 0.5, 0.12, 0.05), k.D);
    k.add(q, k.slab(1.78, 0.08, 0.53, 0.03), k.G, 0, 0.05, 0);
    k.add(q, k.slab(0.26, 0.24, 0.08, 0.04), k.W, 0, 0.03, 0.27);
    k.add(
      q,
      k.tube(
        [
          [-0.3, 0.52, 0],
          [-0.28, 0.78, 0],
          [0.28, 0.78, 0],
          [0.3, 0.52, 0],
        ],
        0.055,
      ),
      k.W,
    );
  },
  kommentrutin: (g, k) => {
    bubble(g, k, 1.15, 0.62, k.D, 0.24, 1.55, -0.3, -0.25, -1);
    bubble(g, k, 1.15, 0.62, k.G, -0.2, 1.0, -0.02, 0.15, 1);
    const f = bubble(g, k, 1.15, 0.6, k.W, 0.16, 0.44, 0.3, -0.12, -1);
    k.lines(f, k.D, -0.38, 0.08, 0.11, [0.76, 0.5]);
  },
  kulcsszo: (g, k) => {
    const q = k.group(g, 0, 0.88, 0, 0.1, -0.4, 0.7);
    k.add(q, k.ring(0.4, 0.13), k.W, 0, 0.55, 0);
    k.add(q, k.cyl(0.1, 0.1, 1.25), k.W, 0, -0.42, 0);
    k.add(q, k.slab(0.34, 0.15, 0.14, 0.03), k.W, 0.2, -0.95, 0);
    k.add(q, k.slab(0.26, 0.13, 0.14, 0.03), k.W, 0.17, -0.7, 0);
    k.add(q, k.ring(0.2, 0.035), k.S, -0.02, 1.02, 0, 0, 1.1, 0);
  },
  reagalok: (g, k) => {
    k.add(
      g,
      k.lathe(
        [
          [0.1, 0.24],
          [0.12, 0.62],
          [0.2, 0.74],
          [0.78, 1.28],
          [0.8, 1.36],
        ],
        50,
      ),
      k.W2,
    );
    k.add(g, k.ring(0.8, 0.045), k.D, 0, 1.36, 0, PI / 2);
    for (const [x, z, y, m] of [
      [-0.32, 0.1, 1.48, k.D],
      [0.28, 0.2, 1.5, k.G],
      [0.05, -0.3, 1.52, k.W],
      [0, 0, 1.72, k.D],
    ] as const)
      k.add(g, k.ball(0.17), m, x, y, z);
    k.add(g, k.ball(0.14), k.G, 0, 0.14, 0);
  },
  keresok: (g, k) => {
    k.add(g, k.ball(0.68), k.G, -0.1, 0.8, -0.1);
    for (const r of [0, 0.6, 1.2, 1.8, 2.4])
      k.add(g, k.ring(0.69, 0.018), k.W, -0.1, 0.8, -0.1, 0, r, 0);
    k.add(g, k.ring(0.69, 0.018), k.W, -0.1, 0.8, -0.1, PI / 2);
    k.add(g, k.cyl(0.4, 0.44, 0.1), k.D, -0.1, 0.05, -0.1);
    lens(g, k, 0.42, 0.92, 0.55, 0.62);
  },
  // ---- megkeresés
  melegkor: (g, k) => {
    const mug = (x: number, z: number, m: T.Material, ry: number) => {
      const q = k.group(g, x, 0, z, 0, ry);
      k.add(
        q,
        k.lathe(
          [
            [0, 0.02],
            [0.36, 0.02],
            [0.4, 0.1],
            [0.41, 0.8],
            [0.37, 0.82],
            [0.35, 0.74],
            [0, 0.72],
          ],
          70,
        ),
        m,
      );
      k.add(q, k.cyl(0.35, 0.35, 0.02), k.D, 0, 0.74, 0);
      k.add(q, k.ring(0.22, 0.055, PI), m, 0.4, 0.44, 0, 0, 0, -PI / 2);
    };
    mug(-0.38, 0.14, k.W, 2.6);
    mug(0.46, -0.16, k.G, -0.3);
  },
  hivas: (g, k) => {
    k.add(
      g,
      k.lathe([
        [0, 0],
        [0.8, 0],
        [0.82, 0.12],
        [0.6, 0.42],
        [0.44, 0.56],
        [0, 0.58],
      ]),
      k.D,
    );
    const d = k.group(g, 0, 0.4, 0.42, -0.72);
    k.add(d, k.cyl(0.34, 0.34, 0.06), k.W, 0, 0, 0, PI / 2);
    for (let i = 0; i < 9; i++)
      k.add(
        d,
        k.ball(0.045),
        k.D,
        Math.cos(i * 0.6 + 0.6) * 0.23,
        Math.sin(i * 0.6 + 0.6) * 0.23,
        0.03,
      );
    const h = k.group(g, 0, 0.84, -0.02, 0, 0.12, 0.04);
    k.add(
      h,
      k.tube(
        [
          [-0.72, 0, 0],
          [-0.4, 0.2, 0],
          [0.4, 0.2, 0],
          [0.72, 0, 0],
        ],
        0.12,
      ),
      k.W,
    );
    for (const s of [-1, 1]) k.add(h, k.cyl(0.22, 0.26, 0.24), k.W, s * 0.72, -0.06, 0);
  },
  linkedin: (g, k) => {
    person(g, k, k.G, 0.62, -0.42, 0.95);
    person(g, k, k.D, -0.66, -0.36, 0.95);
    person(g, k, k.W, 0, 0.2, 1.2);
  },
  email: (g, k) => {
    const p = paper(g, k, k.W, 0, 1.08, -0.06, -0.22);
    p.scale.set(1.1, 0.8, 1);
    k.lines(p, k.D, -0.44, 0.56, 0.06, [0.8, 0.6]);
    const q = envelope(g, k, 0, 0.6, 0.08, -0.22, k.G);
    k.add(
      q,
      k.poly(
        [
          [-0.8, -0.52],
          [0.8, -0.52],
          [0, 0.16],
        ],
        0.07,
        0.02,
      ),
      k.W,
      0,
      0,
      0.13,
    );
  },
  utankoveto: (g, k) => {
    k.add(
      g,
      k.lathe(
        [
          [0.5, 0.16],
          [0.5, 0.4],
          [0.3, 0.7],
          [0.08, 0.9],
          [0.3, 1.1],
          [0.5, 1.4],
          [0.5, 1.64],
        ],
        70,
      ),
      k.GLASS,
    );
    k.add(
      g,
      k.lathe([
        [0, 0.14],
        [0.46, 0.14],
        [0.45, 0.3],
        [0.2, 0.52],
        [0, 0.6],
      ]),
      k.W,
    );
    k.add(
      g,
      k.lathe([
        [0.04, 0.9],
        [0.26, 1.12],
        [0.36, 1.26],
        [0, 1.24],
      ]),
      k.W,
    );
    k.add(g, k.cyl(0.02, 0.02, 0.5), k.W, 0, 0.72, 0);
    for (const y of [0.07, 1.73]) k.add(g, k.cyl(0.64, 0.64, 0.14), k.D, 0, y, 0);
    for (const a of [0.5, 2.6, 4.7])
      k.add(g, k.cyl(0.035, 0.035, 1.6), k.S, Math.cos(a) * 0.55, 0.9, Math.sin(a) * 0.55);
  },
  ujra: (g, k) => {
    const q = k.group(g, 0, 0.92, 0, -0.08, -0.35);
    for (const [a, m] of [
      [0.35, k.W],
      [0.35 + PI, k.D],
    ] as const) {
      k.add(q, k.ring(0.64, 0.12, 2.25), m, 0, 0, 0, 0, 0, a);
      const e = a + 2.45;
      k.add(q, k.cyl(0, 0.27, 0.42), m, Math.cos(e) * 0.64, Math.sin(e) * 0.64, 0, 0, 0, e);
    }
  },
  // ---- partner
  ajanlas: (g, k) => {
    person(g, k, k.D, -0.45, -0.25, 1);
    const q = k.group(g, 0.3, 0.92, 0.2, -0.1, -0.3, -0.12);
    k.add(q, k.star(0.72, 0.34, 0.26), k.W);
  },
  ugynokseg: (g, k) => {
    k.add(g, k.gear(0.72, 0.26), k.W, -0.3, 0.78, 0, -0.06, -0.3, 0.1);
    k.add(g, k.gear(0.48, 0.26, 8), k.D, 0.56, 1.38, -0.32, -0.06, -0.3, 0.3);
  },
  esemeny: (g, k) => {
    k.add(
      g,
      k.poly(
        [
          [-0.62, 0],
          [0.62, 0],
          [0.5, 1.05],
          [-0.5, 1.05],
        ],
        0.62,
        0.04,
      ),
      k.D,
      0,
      0,
      -0.05,
      0,
      -0.35,
    );
    k.add(g, k.slab(1.25, 0.8, 0.09, 0.05), k.W, 0, 1.12, 0, -PI / 2 + 0.25, 0, -0.35);
    k.add(
      g,
      k.tube(
        [
          [0.12, 1.1, -0.1],
          [0.1, 1.45, -0.1],
          [-0.02, 1.62, 0.06],
        ],
        0.028,
      ),
      k.S,
    );
    k.add(g, k.pill(0.1, 0.14), k.G, -0.06, 1.68, 0.12, 0.9);
  },
  konyvtar: (g, k) => {
    [k.D, k.W, k.G, k.W].forEach((m, i) =>
      book(
        g,
        k,
        m,
        [0, -0.08, 0.06, -0.02][i]!,
        0.14 + i * 0.28,
        0,
        [0.1, -0.25, 0.2, -0.1][i]!,
        1.4 - i * 0.07,
      ),
    );
  },
  palyazat: (g, k) => {
    k.add(
      g,
      k.lathe(
        [
          [0, 0.62],
          [0.12, 0.64],
          [0.4, 0.84],
          [0.54, 1.2],
          [0.56, 1.66],
          [0.5, 1.68],
          [0.46, 1.3],
          [0, 1.0],
        ],
        80,
      ),
      k.W,
    );
    k.add(
      g,
      k.lathe([
        [0.3, 0.3],
        [0.1, 0.42],
        [0.08, 0.6],
        [0.14, 0.68],
      ]),
      k.W,
    );
    k.add(g, k.slab(0.8, 0.32, 0.8, 0.05), k.D, 0, 0.16, 0);
    for (const s of [-1, 1])
      k.add(g, k.ring(0.25, 0.05, PI), k.W, s * 0.52, 1.34, 0, 0, 0, s > 0 ? -PI / 2 : PI / 2);
  },
  // ---- fizetett
  meresor: (g, k) => {
    const q = k.group(g, 0, 0.88, 0, -0.14, -0.25);
    k.add(q, k.cyl(0.86, 0.86, 0.24), k.D, 0, 0, 0, PI / 2);
    k.add(q, k.cyl(0.74, 0.74, 0.04), k.W, 0, 0, 0.12, PI / 2);
    for (let i = 0; i < 7; i++) {
      const a = PI * 1.15 - (i / 6) * PI * 1.3;
      k.add(
        q,
        k.slab(0.045, 0.15, 0.03, 0.015, 0.006),
        k.D,
        Math.cos(a) * 0.58,
        Math.sin(a) * 0.58,
        0.15,
        0,
        0,
        a - PI / 2,
      );
    }
    k.add(
      q,
      k.poly(
        [
          [-0.05, -0.1],
          [0.05, -0.1],
          [0.01, 0.5],
          [-0.01, 0.5],
        ],
        0.04,
        0.008,
      ),
      k.D,
      0,
      0,
      0.18,
      0,
      0,
      -0.65,
    );
    k.add(q, k.ball(0.09), k.S, 0, 0, 0.18);
  },
  nyertes: (g, k) => {
    for (const s of [-1, 1])
      k.add(
        g,
        k.slab(0.3, 0.95, 0.06, 0.02),
        s > 0 ? k.D : k.G,
        s * 0.2,
        1.42,
        -0.05,
        0,
        0,
        s * -0.32,
      );
    const q = k.group(g, 0, 0.68, 0.06, -0.08, -0.15);
    k.add(q, k.cyl(0.6, 0.6, 0.18, 72), k.W, 0, 0, 0, PI / 2);
    k.add(q, k.ring(0.48, 0.03), k.G, 0, 0, 0.09);
    k.add(q, k.star(0.32, 0.15, 0.1), k.D, 0, 0, 0.12);
  },
  metahird: (g, k) => {
    const q = k.group(g, 0, 1.2, 0, -0.06, -0.3);
    k.add(q, k.slab(1.8, 1.05, 0.14, 0.06), k.W);
    k.add(q, k.slab(1.6, 0.86, 0.03, 0.03, 0.01), k.D, 0, 0, 0.07);
    k.add(
      q,
      k.poly(
        [
          [-0.12, -0.18],
          [0.19, 0],
          [-0.12, 0.18],
        ],
        0.08,
        0.02,
      ),
      k.W,
      -0.42,
      0,
      0.12,
    );
    k.lines(q, k.W, -0.02, 0.12, 0.1, [0.6, 0.42]);
    for (const s of [-1, 1]) k.add(g, k.cyl(0.05, 0.05, 0.75), k.S, s * 0.5, 0.36, s * 0.15 - 0.05);
  },
  visszahozas: (g, k) => {
    const q = k.group(g, 0, 1.0, 0, 0, -0.35, 0.35);
    k.add(q, k.ring(0.52, 0.21, PI), k.W, 0, 0.1, 0);
    for (const s of [-1, 1]) {
      k.add(q, k.cyl(0.21, 0.21, 0.4), k.W, s * 0.52, -0.1, 0);
      k.add(q, k.cyl(0.215, 0.215, 0.26), k.D, s * 0.52, -0.42, 0);
    }
    for (const [x, z] of [
      [0.55, 0.45],
      [0.75, 0.1],
      [0.3, 0.7],
    ])
      k.add(g, k.ball(0.09), k.G, x, 0.09, z);
  },
  googlehird: (g, k) => {
    const q = k.group(g, 0, 0.95, -0.1, -0.12, -0.2);
    k.add(q, k.slab(1.95, 0.56, 0.2, 0.27, 0.05), k.W);
    k.add(q, k.ring(0.11, 0.035), k.D, 0.66, 0.03, 0.12);
    k.add(q, k.pill(0.03, 0.12), k.D, 0.78, -0.11, 0.12, 0, 0, 0.8);
    k.lines(q, k.G, -0.75, 0.0, 0.11, [0.8]);
    k.add(g, k.cyl(0.05, 0.05, 0.7), k.S, 0, 0.35, -0.12);
    k.add(g, k.cyl(0.36, 0.4, 0.08), k.D, 0, 0.04, -0.12);
    k.add(
      g,
      k.poly(
        [
          [0, 0],
          [0, -0.72],
          [0.17, -0.56],
          [0.3, -0.84],
          [0.42, -0.78],
          [0.3, -0.51],
          [0.52, -0.5],
        ],
        0.12,
        0.03,
      ),
      k.D,
      0.12,
      0.86,
      0.35,
      0,
      -0.2,
    );
  },
  koltsegor: (g, k) => {
    const coins = (x: number, z: number, n: number, m: T.Material) => {
      for (let i = 0; i < n; i++)
        k.add(g, k.cyl(0.36, 0.36, 0.1), i % 2 ? k.G : m, x + (i % 3) * 0.015, 0.06 + i * 0.115, z);
    };
    coins(-0.5, 0.05, 10, k.W);
    coins(0.3, -0.34, 6, k.W);
    coins(0.42, 0.44, 3, k.W);
  },
  // ---- fogadás
  urlap: (g, k) => {
    const q = k.group(g, 0, 0.92, 0, -0.14, -0.25);
    k.add(q, k.slab(1.35, 1.75, 0.1, 0.1), k.D);
    k.add(q, k.slab(1.15, 1.48, 0.04, 0.04, 0.01), k.W, 0, -0.06, 0.07);
    k.add(q, k.slab(0.5, 0.2, 0.12, 0.05), k.S, 0, 0.8, 0.06);
    for (let i = 0; i < 3; i++) {
      k.add(
        q,
        k.slab(0.18, 0.18, 0.04, 0.03, 0.01),
        i < 2 ? k.D : k.G,
        -0.36,
        0.36 - i * 0.4,
        0.11,
      );
      k.lines(q, k.G, -0.14, 0.36 - i * 0.4, 0.1, [0.56]);
    }
  },
  lumi: (g, k) => {
    const n = 190;
    const m = new T.InstancedMesh(k.ball(0.045), k.W, n);
    const o = new T.Object3D();
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const a = i * 2.39996;
      o.position.set(Math.cos(a) * r * 0.74, 0.92 + y * 0.74, Math.sin(a) * r * 0.74);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.castShadow = true;
    g.add(m);
    k.add(g, k.ball(0.5), k.D, 0, 0.92, 0);
  },
  foglalas: (g, k) => {
    const q = calendar(g, k);
    k.check(q, k.D, 0, -0.14, 0.12, 1.5);
  },
  minosito: (g, k) => {
    const q = k.group(g, 0, 0, 0, 0, -0.25);
    [k.G, k.D, k.W].forEach((m, i) => {
      const h = 0.55 + i * 0.42;
      k.add(q, k.slab(0.5, h, 0.7, 0.05), m, -0.56 + i * 0.56, h / 2, 0);
    });
    k.add(q, k.star(0.27, 0.12, 0.12), k.W, 0.56, 1.72, 0);
  },
  gyorsvalasz: (g, k) => {
    k.add(
      g,
      k.poly(
        [
          [0.16, 0.98],
          [-0.52, -0.08],
          [-0.06, -0.08],
          [-0.2, -0.92],
          [0.52, 0.2],
          [0.06, 0.2],
        ],
        0.3,
        0.05,
      ),
      k.W,
      0,
      0.98,
      0,
      -0.06,
      -0.4,
    );
  },
  felkeszito: (g, k) => {
    const q = k.group(g, 0, 0.72, 0, -0.16, -0.25);
    k.add(q, k.slab(1.8, 1.25, 0.07, 0.08), k.D, 0, 0.06, -0.14);
    k.add(q, k.slab(0.6, 0.2, 0.07, 0.05), k.D, -0.5, 0.74, -0.14);
    for (let i = 0; i < 2; i++)
      k.add(
        q,
        k.slab(1.55, 1.2, 0.04, 0.04, 0.01),
        i ? k.W : k.G,
        0.04 * i,
        0.16 - i * 0.06,
        -0.05 + i * 0.05,
        0,
        0,
        0.02,
      );
    k.add(q, k.slab(1.8, 1.05, 0.08, 0.08), k.G, 0, -0.1, 0.14, 0.12);
  },
  ajanlatado: (g, k) => {
    paper(g, k, k.G, 0.22, 0.84, -0.22, -0.4);
    const q = paper(g, k, k.W, -0.1, 0.86, 0.08, -0.18);
    k.lines(q, k.G, -0.42, 0.52, 0.06, [0.8, 0.7, 0.76]);
    k.add(
      q,
      k.tube(
        [
          [-0.36, -0.42, 0.06],
          [-0.2, -0.24, 0.06],
          [-0.12, -0.5, 0.06],
          [0.04, -0.28, 0.06],
          [0.14, -0.46, 0.06],
          [0.4, -0.36, 0.06],
        ],
        0.024,
      ),
      k.D,
    );
  },
  // ---- memória
  naplo: (g, k) => {
    const q = k.group(g, 0, 0.88, 0, -0.18, -0.3);
    k.add(q, k.slab(1.3, 1.7, 0.3, 0.08), k.D);
    k.add(q, k.slab(1.24, 1.6, 0.22, 0.03), k.W, 0.06, 0, 0);
    k.add(q, k.slab(1.3, 1.7, 0.05, 0.08), k.D, 0, 0, 0.14);
    k.add(q, k.slab(0.1, 1.72, 0.34, 0.03), k.G, 0.42, 0, 0);
    k.add(q, k.slab(0.62, 0.34, 0.03, 0.04, 0.01), k.W, -0.12, 0.36, 0.17);
  },
  pontozo: (g, k) => {
    [0.45, 0.8, 0.62, 1.3, 1.75].forEach((h, i) =>
      k.add(
        g,
        k.slab(0.25, h, 0.4, 0.05),
        i === 4 ? k.W : i % 2 ? k.D : k.G,
        (i - 2) * 0.34,
        h / 2,
        0,
      ),
    );
  },
  vizsga: (g, k) => {
    k.add(g, k.slab(1.15, 0.8, 0.14, 0.12), k.D, 0, 0.07, 0, -PI / 2);
    k.add(
      g,
      k.tube(
        [
          [-0.3, 0.12, -0.25],
          [-0.52, 0.6, -0.28],
          [-0.4, 1.12, -0.18],
          [-0.08, 1.3, -0.05],
        ],
        0.1,
      ),
      k.W,
    );
    k.add(g, k.slab(0.72, 0.46, 0.07, 0.05), k.G, 0.1, 0.5, 0.05, -PI / 2);
    const q = k.group(g, 0.06, 1.18, 0.02, 0, 0, 0.3);
    k.add(q, k.cyl(0.17, 0.17, 0.75), k.D, 0, 0.1, 0);
    k.add(q, k.cyl(0.13, 0.13, 0.24), k.W, 0, 0.58, 0);
    k.add(q, k.cyl(0.12, 0.07, 0.24), k.S, 0, -0.38, 0);
  },
  szabalytar: (g, k) => {
    book(g, k, k.D, 0, 0.14, 0, 0.12, 1.5);
    book(g, k, k.G, 0.03, 0.42, 0, -0.1, 1.4);
    const q = k.group(g, 0.05, 1.12, 0.05, 0.1, 0.5, 0.62);
    k.add(q, k.cyl(0.24, 0.24, 0.66), k.W, 0, 0.32, 0, 0, 0, PI / 2);
    for (const s of [-1, 1]) k.add(q, k.cyl(0.28, 0.28, 0.1), k.D, s * 0.32, 0.32, 0, 0, 0, PI / 2);
    k.add(q, k.cyl(0.06, 0.08, 1), k.W, 0, -0.35, 0);
  },
  merlegd: (g, k) => {
    k.add(g, k.cyl(0.42, 0.48, 0.12), k.D, 0, 0.06, 0);
    k.add(g, k.cyl(0.05, 0.08, 1.55), k.W, 0, 0.85, 0);
    k.add(g, k.ball(0.1), k.W, 0, 1.68, 0);
    const q = k.group(g, 0, 1.55, 0, 0, -0.3, -0.12);
    k.add(q, k.pill(0.045, 1.6), k.W, 0, 0, 0, 0, 0, PI / 2);
    for (const s of [-1, 1]) {
      const p = k.group(q, s * 0.8, 0, 0, 0, 0, 0.12);
      for (const e of [-1, 1])
        k.add(p, k.cyl(0.012, 0.012, 0.66), k.S, e * 0.15, -0.31, 0, 0, 0, e * 0.47);
      k.add(
        p,
        k.lathe(
          [
            [0, -0.74],
            [0.2, -0.72],
            [0.36, -0.6],
            [0.34, -0.6],
            [0, -0.68],
          ],
          40,
        ),
        s > 0 ? k.D : k.G,
      );
    }
  },
  rendszeror: (g, k) => {
    k.add(g, k.gear(0.86, 0.28, 12), k.D, 0, 0.92, 0, -0.08, -0.35, 0.1);
    const q = k.group(g, 0, 0.92, 0, -0.08, -0.35);
    k.add(q, k.cyl(0.42, 0.42, 0.36), k.W, 0, 0, 0, PI / 2);
    k.check(q, k.D, 0, 0, 0.21, 1.05);
  },
};
