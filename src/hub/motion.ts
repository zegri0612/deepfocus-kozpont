import * as T from "three";

/**
 * A tárgyak saját, lassú mozgása: a nagyító pásztáz, a csengő szól, a mappák előbújnak.
 * Minden mozgás az eredeti helyzethez képest számolódik, ezért másolaton is működik.
 */
class Part {
  private p: T.Vector3;
  private r: T.Euler;
  private s: T.Vector3;
  constructor(private o: T.Object3D) {
    this.p = o.position.clone();
    this.r = o.rotation.clone();
    this.s = o.scale.clone();
  }
  move(x: number, y = 0, z = 0) {
    this.o.position.set(this.p.x + x, this.p.y + y, this.p.z + z);
    return this;
  }
  turn(x: number, y = 0, z = 0) {
    this.o.rotation.set(this.r.x + x, this.r.y + y, this.r.z + z);
    return this;
  }
  size(x: number, y = x, z = x) {
    this.o.scale.set(this.s.x * x, this.s.y * y, this.s.z * z);
    return this;
  }
  /** magasság változtatása úgy, hogy az alja a helyén maradjon */
  grow(k: number) {
    return this.size(1, k, 1).move(0, this.p.y * (k - 1));
  }
}

type At = (...path: number[]) => Part;
type Move = (at: At, t: number) => void;

const TAU = Math.PI * 2;
/** lassú hullám, `s` másodperc alatt ér körbe */
const wave = (t: number, s: number, shift = 0) => Math.sin((t / s + shift) * TAU);
/** 0 és 1 közti hullám */
const swell = (t: number, s: number, shift = 0) => 0.5 - 0.5 * Math.cos((t / s + shift) * TAU);
const part = (t: number, s: number, shift = 0) => (((t / s + shift) % 1) + 1) % 1;
/** `s` másodpercenként egy `d` ideig tartó felugrás, közben nyugalom */
const hop = (t: number, s: number, d: number, shift = 0) => {
  const x = (part(t, s, shift) * s) / d;
  return x < 1 ? Math.sin(x * Math.PI) ** 2 : 0;
};
/** lecsengő rezgés minden ütés után */
const shake = (t: number, s: number, shift = 0) => {
  const x = part(t, s, shift) * s;
  return Math.sin(x * 26) * Math.exp(-x * 2.6);
};
const each = (n: number, f: (i: number) => void) => {
  for (let i = 0; i < n; i++) f(i);
};

const MOVES: Record<string, Move> = {
  // ---- állomások
  kutato: (at, t) => {
    at(4)
      .move(wave(t, 7) * 0.34, 0.06 + wave(t, 3.5) * 0.07, wave(t, 7, 0.25) * 0.16)
      .turn(0, wave(t, 7, 0.1) * 0.22, wave(t, 7) * -0.14);
    each(4, (i) => at(i).turn(0, 0, wave(t, 7, i * 0.12) * 0.035));
  },
  stratega: (at, t) => {
    const k = hop(t, 6.4, 1.5);
    at(0)
      .move(0, k * 0.28)
      .turn(0, wave(t, 12.8) * 0.4, k * -0.1);
    at(1).move(0, hop(t, 6.4, 0.9, 0.62) * 0.24);
    at(2).move(0, hop(t, 6.4, 0.9, 0.5) * 0.24);
  },
  kreativ: (at, t) => {
    const o = swell(t, 6.5);
    at(0)
      .move(-0.16 * o, 0.03 * o)
      .turn(0, 0.12 * o, 0.05 * o);
    at(1)
      .move(0.16 * o, 0.03 * o)
      .turn(0, -0.12 * o, -0.05 * o);
    at(2)
      .move(0, 0.05 + wave(t, 6.5, 0.2) * 0.05)
      .turn(0, wave(t, 13) * 0.2);
    at(2, 2).size(1 + 0.16 * swell(t, 2.6));
  },
  kozonseg: (at, t) => {
    at(0)
      .move(0, wave(t, 5) * 0.07)
      .turn(0, wave(t, 10) * 0.12);
    at(1)
      .move(0, wave(t, 5, 0.35) * 0.05)
      .turn(0, wave(t, 10, 0.4) * 0.12);
    each(3, (i) => at(1, i + 2).move(0, hop(t, 2.4, 0.8, 1 - i * 0.08) * 0.14));
  },
  megkereses: (at, t) => {
    at(0).move(0, wave(t, 8) * 0.03);
    at(1)
      .move(wave(t, 8) * 0.24, 0.08 + wave(t, 4) * 0.11, wave(t, 8, 0.25) * 0.2)
      .turn(wave(t, 8, 0.25) * 0.2, wave(t, 8, 0.12) * 0.24, wave(t, 4, 0.2) * 0.13);
  },
  partner: (at, t) => {
    at(0)
      .move(0.05 * wave(t, 7), 0.03 + 0.03 * wave(t, 3.5))
      .turn(0, wave(t, 7) * 0.32, t * 0.2);
    at(1)
      .move(-0.05 * wave(t, 7), 0.03 - 0.03 * wave(t, 3.5))
      .turn(0, wave(t, 7) * -0.32, 0);
  },
  fizetett: (at, t) => {
    const b = hop(t, 4.2, 0.36) + hop(t, 4.2, 0.36, -0.11);
    at(0)
      .turn(0, wave(t, 8.4) * 0.38, 0.05 * wave(t, 4.2) + b * 0.05)
      .size(1 + b * 0.05);
  },
  fogadas: (at, t) => {
    const press = hop(t, 3.6, 0.36) * 0.12;
    const r = shake(t, 3.6, -0.05);
    at(3).move(0, -press);
    at(2).move(0, -press);
    at(1)
      .move(0, 0.05 * swell(t, 3.6))
      .turn(r * 0.07 + wave(t, 7.2) * 0.03, 0, r * 0.1 + wave(t, 7.2, 0.25) * 0.045);
  },
  memoria: (at, t) =>
    each(9, (i) => {
      const y = hop(t, 6.3, 2, 1 - i * 0.085) * 0.34;
      at(5 + i * 2).move(0, y);
      at(6 + i * 2).move(0, y);
    }),
  // ---- kutató
  niche: (at, t) => {
    const d = hop(t, 4.8, 1.7) * 0.7;
    at(0).turn(0, wave(t, 9.6) * 0.16);
    for (const i of [4, 5]) at(0, i).move(0.43 * d, 0.33 * d, 0.84 * d);
  },
  verseny: (at, t) => at(0).turn(wave(t, 5) * 0.06, wave(t, 9) * 0.42),
  jel: (at, t) => at(0).turn(wave(t, 5) * 0.12, wave(t, 10) * 0.6),
  ceg: (at, t) => {
    each(12, (i) => at(1 + i).size(1, 1, 1 + 3 * hop(t, 5, 0.9, 1 - ((i * 5) % 12) / 12)));
    each(6, (i) => at(14 + i).size(1, 1, 1 + 3 * hop(t, 5, 0.9, 1 - ((i * 5) % 6) / 6)));
  },
  nyelv: (at, t) => {
    at(0)
      .move(0, wave(t, 5) * 0.05)
      .turn(0, wave(t, 9) * 0.22);
    each(4, (i) => at(0, i + 2).move(0, hop(t, 3, 0.8, i > 1 ? -0.1 : 0) * 0.1));
  },
  adatellen: (at, t) => {
    at(0)
      .move(0, 0.03 + wave(t, 5) * 0.04)
      .turn(0, wave(t, 8) * 0.42);
    at(0, 1).size(1 + 0.18 * hop(t, 4, 0.8));
  },
  // ---- stratéga
  profil: (at, t) => {
    at(0)
      .move(0, 0.04 + wave(t, 5) * 0.04)
      .turn(0, wave(t, 9) * 0.3);
    each(3, (i) => at(0, i + 3).size(0.72 + 0.28 * swell(t, 4.5, i * 0.2), 1, 1));
  },
  ajanlat: (at, t) => {
    at(0).turn(0, wave(t, 7) * 0.15, wave(t, 4.6) * 0.09);
    at(1).turn(0, wave(t, 7, 0.4) * 0.18, wave(t, 4.6, 0.35) * 0.09);
  },
  utvalaszto: (at, t) => each(3, (i) => at(i + 2).turn(0, wave(t, 8 + i, i * 0.31) * 0.42)),
  kiserlet: (at, t) => {
    at(1).turn(wave(t, 4) * 0.05, 0, wave(t, 4, 0.25) * 0.07);
    each(3, (i) => {
      const x = part(t, 3.6, i / 3);
      at(3 + i)
        .move(wave(t, 2.2, i * 0.4) * 0.05, 0.5 + x * 1.3 - [0.72, 0.92, 1.12][i]!)
        .size([1.2, 1.7, 2.3][i]! * Math.sin(x * Math.PI) ** 0.5 + 0.05);
    });
  },
  hetiterv: (at, t) => {
    at(0).turn(0, wave(t, 9) * 0.2);
    each(12, (i) => at(0, i + 4).size(1, 1, 1 + 2.4 * hop(t, 5.4, 1, 1 - i * 0.065)));
  },
  // ---- kreatív
  kepkocka: (at, t) => {
    at(0).turn(0, wave(t, 9) * 0.26);
    at(0, 2).move(wave(t, 9, 0.2) * 0.05, 0, 0.02);
    at(0, 3).move(-0.45 + wave(t, 9) * 0.42, wave(t, 9, 0.2) * -0.07);
  },
  szoveg: (at, t) => {
    at(0).turn(0, wave(t, 10) * 0.06);
    at(1)
      .move(-0.12 + wave(t, 3.4) * 0.2, wave(t, 0.85) * 0.03, 0)
      .turn(0, 0, wave(t, 3.4, 0.2) * 0.1);
  },
  video: (at, t) =>
    each(2, (i) => {
      at(i)
        .move(0, 0.05 + wave(t, 5.6, i * 0.5) * 0.05)
        .turn(0, wave(t, 9, i * 0.3) * 0.16);
      each(3, (n) => at(i, n + 2).size(1 + 0.07 * hop(t, 3.6, 0.9, 1 - n * 0.12 - i * 0.3)));
    }),
  hirdkreativ: (at, t) =>
    each(3, (i) => {
      const y = hop(t, 6, 1.8, 1 - i * 0.24);
      at(i)
        .move(0, y * 0.22)
        .turn(0, y * 0.3);
    }),
  minosegor: (at, t) => {
    const y = hop(t, 4.4, 1.6) * 0.44;
    at(1).move(0, y);
    at(2).move(0, y);
  },
  // ---- közönség
  insta: (at, t) => {
    at(0)
      .move(0, 0.04 + wave(t, 5) * 0.04)
      .turn(0, wave(t, 9) * 0.26);
    at(0, 2).size(1 + 0.2 * (hop(t, 2.8, 0.34) + hop(t, 2.8, 0.34, -0.13)));
  },
  linkedinposzt: (at, t) =>
    at(0)
      .move(0, 0.05 + wave(t, 4.6) * 0.05)
      .turn(0, wave(t, 9) * 0.36, wave(t, 4.6, 0.2) * 0.04),
  kommentrutin: (at, t) =>
    each(3, (i) =>
      at(i)
        .size(1 + 0.08 * hop(t, 4.8, 1.1, 1 - i * 0.2))
        .turn(0, wave(t, 9, i * 0.3) * 0.16),
    ),
  kulcsszo: (at, t) =>
    at(0)
      .move(0, 0.05 + wave(t, 5) * 0.05)
      .turn(0, wave(t, 9) * 0.4, wave(t, 5, 0.2) * 0.12),
  reagalok: (at, t) => {
    each(4, (i) => at(2 + i).move(0, hop(t, 3.8, 1.2, 1 - i * 0.21) * 0.26));
    const x = part(t, 1.9);
    at(6)
      .move(0, 0.2 * (1 - x) ** 2)
      .size(Math.min(1, x * 6, (1 - x) * 9));
  },
  keresok: (at, t) => {
    each(5, (i) => at(i + 1).turn(0, t * 0.22));
    at(8).move(wave(t, 7) * 0.3, wave(t, 7, 0.25) * 0.18);
  },
  // ---- megkeresés
  melegkor: (at, t) => {
    const c = hop(t, 5.4, 1.5);
    at(0)
      .move(c * 0.03, c * 0.24)
      .turn(0, 0, c * -0.2);
    at(1)
      .move(c * -0.03, c * 0.24)
      .turn(0, 0, c * 0.2);
  },
  hivas: (at, t) => {
    const x = part(t, 4.4) * 4.4;
    const r = x < 1.5 ? Math.sin(x * 34) * Math.sin((x / 1.5) * Math.PI) : 0;
    at(2)
      .move(0, 0.06 * hop(t, 4.4, 1.5))
      .turn(0, 0, r * 0.05);
  },
  linkedin: (at, t) =>
    each(3, (i) =>
      at(i)
        .move(0, hop(t, 4.8, 1.1, 1 - [0.2, 0.4, 0][i]!) * 0.16)
        .turn(0, wave(t, 9, i * 0.3) * 0.2),
    ),
  email: (at, t) => {
    at(0).move(0, hop(t, 5.6, 3.4) * 0.3);
    at(1).turn(0, wave(t, 11.2) * 0.06);
  },
  utankoveto: (at, t) => {
    const x = part(t, 9);
    const k = Math.min(1, (1 - x) * 14, 1);
    at(1).size(1, 1 - 0.45 * (1 - x) * k, 1);
    at(2).size(1 - 0.5 * x * k, 1, 1 - 0.5 * x * k);
    at(3).size(0.8 + 0.4 * swell(t, 0.7), 1, 0.8 + 0.4 * swell(t, 0.7));
  },
  ujra: (at, t) => at(0).turn(0, wave(t, 9) * 0.16, t * -0.34),
  // ---- partner
  ajanlas: (at, t) => {
    at(0).move(0, hop(t, 5, 1, 0.5) * 0.08);
    at(1)
      .move(0, 0.05 + wave(t, 5) * 0.08)
      .turn(0, wave(t, 8) * 0.5, wave(t, 5) * 0.1);
  },
  ugynokseg: (at, t) => {
    at(0).turn(0, 0, t * 0.24);
    at(1).turn(0, 0, t * -0.3);
  },
  esemeny: (at, t) => {
    at(3).move(wave(t, 5) * 0.03, wave(t, 2.5) * 0.02);
    at(2).turn(0, wave(t, 5) * 0.05);
    at(1).move(0, 0.02 * swell(t, 5));
  },
  konyvtar: (at, t) =>
    each(4, (i) =>
      at(i)
        .move(0, i * 0.055 * swell(t, 6))
        .turn(0, wave(t, 9, i * 0.17) * 0.2),
    ),
  palyazat: (at, t) => {
    const y = hop(t, 5.4, 2.2) * 0.18;
    for (const i of [0, 1, 3, 4]) at(i).move(0, y);
  },
  // ---- fizetett
  meresor: (at, t) => {
    at(0).turn(0, wave(t, 10) * 0.18);
    at(0, 9).turn(0, 0, 0.55 + wave(t, 5.2) * 0.75 + wave(t, 0.9) * 0.05);
  },
  nyertes: (at, t) => {
    at(0).turn(0, 0, wave(t, 4.6) * 0.05);
    at(1).turn(0, 0, wave(t, 4.6, 0.2) * 0.05);
    at(2).turn(0, wave(t, 7) * 0.48);
  },
  metahird: (at, t) => {
    at(0).turn(0, wave(t, 10) * 0.18);
    at(0, 2).size(1 + 0.2 * swell(t, 2.6));
  },
  visszahozas: (at, t) => {
    const c = hop(t, 5, 2.4);
    at(0)
      .move(0, wave(t, 5) * 0.03)
      .turn(0, 0, c * -0.12);
    each(3, (i) =>
      at(i + 1).move(-0.18 * hop(t, 5, 2.4, -i * 0.03), 0.34 * hop(t, 5, 2.4, -i * 0.03), -0.2 * c),
    );
  },
  googlehird: (at, t) => {
    const x = swell(t, 6);
    at(0).turn(0, wave(t, 12) * 0.06);
    at(3)
      .move(0.45 * x, 0.16 * x)
      .size(1 - 0.14 * hop(t, 6, 0.4, 0.52));
  },
  koltsegor: (at, t) => {
    for (const [i, s] of [
      [9, 0],
      [15, 0.66],
      [18, 0.33],
    ] as const) {
      const y = hop(t, 4.8, 1.1, s);
      at(i)
        .move(0, y * 0.36)
        .turn(y * 0.5, 0, y * 0.3);
    }
  },
  // ---- fogadás
  urlap: (at, t) => {
    at(0).turn(0, wave(t, 9) * 0.2);
    each(3, (i) => at(0, 3 + i * 2).size(1 + 0.3 * hop(t, 4.2, 0.8, 1 - i * 0.18)));
  },
  lumi: (at, t) => {
    at(0).turn(0, t * 0.26);
    at(1)
      .size(1 + 0.1 * swell(t, 3.6))
      .move(0, 0);
  },
  foglalas: (at, t) => {
    at(0).turn(0, wave(t, 9) * 0.22);
    at(0, 4).size(1 + 0.2 * hop(t, 3.8, 0.8));
  },
  minosito: (at, t) => {
    each(3, (i) => at(0, i).grow(1 - 0.12 * swell(t, 5, i * 0.2)));
    at(0, 3)
      .move(0, 0.06 + hop(t, 5, 1.6) * 0.16)
      .turn(0, wave(t, 5) * 0.7);
  },
  gyorsvalasz: (at, t) => {
    const b = hop(t, 3.4, 0.3) + hop(t, 3.4, 0.3, -0.11);
    at(0)
      .move(0, 0.04 + wave(t, 5) * 0.04)
      .turn(0, wave(t, 8) * 0.36)
      .size(1 + b * 0.09);
  },
  felkeszito: (at, t) => {
    const o = swell(t, 6.4);
    at(0, 2).move(0, 0.26 * o);
    at(0, 3).move(0, 0.13 * o);
    at(0, 4).turn(0.16 * o);
    at(0).turn(0, wave(t, 12.8) * 0.12);
  },
  ajanlatado: (at, t) => {
    const o = swell(t, 6.4);
    at(0)
      .move(0.1 * o, 0.03 * o)
      .turn(0, 0, -0.06 * o);
    at(1).turn(0, wave(t, 9) * 0.14);
  },
  // ---- memória
  naplo: (at, t) =>
    at(0)
      .move(0, 0.05 + wave(t, 5) * 0.05)
      .turn(0, wave(t, 9) * 0.36),
  pontozo: (at, t) => each(5, (i) => at(i).grow(1 - 0.3 * swell(t, 4.4 + i * 0.4, i * 0.21))),
  vizsga: (at, t) =>
    at(3)
      .move(0, wave(t, 4.6) * 0.09)
      .turn(0, 0, wave(t, 9.2) * 0.06),
  szabalytar: (at, t) => {
    const x = part(t, 4.2) * 4.2;
    const up = x < 1.1 ? Math.sin((x / 1.1) * (Math.PI / 2)) : x < 1.35 ? 1 - (x - 1.1) / 0.25 : 0;
    at(2)
      .move(0.04 * up, 0.16 * up)
      .turn(0, 0, -0.42 * up);
  },
  merlegd: (at, t) => {
    const a = 0.12 + wave(t, 5.6) * 0.17;
    at(3).turn(0, wave(t, 11.2) * 0.12, a);
    at(3, 1).turn(0, 0, -a);
    at(3, 2).turn(0, 0, -a);
  },
  rendszeror: (at, t) => {
    at(0).turn(0, 0, t * 0.2);
    at(1, 1).size(1 + 0.18 * hop(t, 4, 0.8));
  },
};

/** Egy tárgy mozgatója. Másodpercben kapja az időt. */
export function motionOf(id: string, root: T.Object3D): (t: number) => void {
  const parts = new Map<string, Part>();
  const at: At = (...path) => {
    const key = path.join(".");
    let p = parts.get(key);
    if (!p) {
      const o = path.reduce<T.Object3D | undefined>((q, i) => q?.children[i], root);
      p = new Part(o ?? new T.Object3D());
      parts.set(key, p);
    }
    return p;
  };
  return (t) => MOVES[id]?.(at, t);
}

/** Az egész tárgy nyugodt ringása a talapzaton. */
export const sway = (t: number, seed: number) => wave(t, 11, seed * 0.37) * 0.17;
