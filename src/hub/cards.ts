import * as T from "three";
import { MODELS } from "./models";
import { motionOf, sway } from "./motion";
import { createWorld, pacer, type Shot } from "./world";

/**
 * Élő kis jelenetek a kártyákon. Egyetlen megjelenítő rajzolja az összeset,
 * és csak azokat, amelyek éppen látszanak.
 */
type Cast = { root: T.Object3D; run: (t: number) => void; seed: number };
type Card = {
  canvas: HTMLCanvasElement;
  pen: CanvasRenderingContext2D;
  set: T.Group;
  cast: Cast[];
  seed: number;
  side: number;
  seen: boolean;
  fresh: boolean;
  w: number;
  h: number;
  hover: number;
  over: boolean;
  px: number;
  py: number;
  x: number;
  y: number;
  release: () => void;
};
export type Cards = {
  add: (
    canvas: HTMLCanvasElement,
    ids: [string, string, string],
    seed: number,
    onReady: () => void,
  ) => () => void;
};

let shared: Cards | null = null;
export const cards = () => (shared ??= createCards());

const L = 7.6;
const line3 = (x: number) => new T.Vector3(x, 0.012, 1.5 + 0.24 * Math.sin(x * 0.55));

function createCards(): Cards {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const coarse = matchMedia("(pointer: coarse)").matches;
  const sheet = document.createElement("canvas");
  const world = createWorld(sheet, { shadow: 1024, taps: coarse ? 18 : 28, bg: "#191919" });
  const { R, S, C, key } = world;
  key.angle = 0.42;
  key.intensity = 760;
  key.position.set(-7, 12, 9);
  key.target.position.set(0, 0.4, 0);
  (S.fog as T.Fog).near = 9;
  (S.fog as T.Fog).far = 19;

  const curve = new T.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => line3(i * 2 - 14)));
  const wire = new T.Mesh(new T.TubeGeometry(curve, 160, 0.02, 8, false), world.line);
  wire.scale.y = 0.4;
  S.add(wire);
  const sparks = Array.from({ length: 18 }, () => {
    const s = new T.Mesh(world.sparkGeo, world.spark);
    S.add(s);
    return s;
  });

  const originals = new Map<string, T.Group>();
  const model = (id: string) => {
    let o = originals.get(id);
    if (!o) {
      o = new T.Group();
      MODELS[id]?.(o, world.kit);
      originals.set(id, o);
    }
    return o.clone();
  };

  const list = new Set<Card>();
  const targets = new Map<string, Shot>();
  const target = (w: number, h: number) => {
    const k = `${w}x${h}`;
    let rt = targets.get(k);
    if (!rt) {
      if (targets.size > 5) {
        targets.forEach(world.free);
        targets.clear();
      }
      rt = world.target(w, h);
      targets.set(k, rt);
    }
    return rt;
  };

  let quality = 1;
  let split = 2;
  const measure = (c: Card) => {
    const pr = Math.min(devicePixelRatio, 1.5) * quality;
    const w = Math.round((c.canvas.clientWidth * pr) / 4) * 4;
    const h = Math.round((c.canvas.clientHeight * pr) / 4) * 4;
    if (!w || !h || (w === c.w && h === c.h)) return;
    c.w = c.canvas.width = w;
    c.h = c.canvas.height = h;
    c.fresh = true;
  };
  const adapt = pacer(27, () => {
    if (quality > 0.6) {
      quality = Math.max(0.6, quality * 0.82);
      list.forEach(measure);
    } else split = Math.min(4, split + 1);
  });

  const byCanvas = new WeakMap<Element, Card>();
  const io = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        const c = byCanvas.get(e.target);
        if (!c) return;
        c.seen = e.isIntersecting;
        if (c.seen) c.fresh = true;
      }),
    { rootMargin: "60px" },
  );
  const ro = new ResizeObserver((es) =>
    es.forEach((e) => {
      const c = byCanvas.get(e.target);
      if (c) measure(c);
    }),
  );

  const look = new T.Vector3();
  const shoot = (c: Card, t: number, row: number) => {
    list.forEach((o) => (o.set.visible = o === c));
    const time = t + c.seed * 2.3;
    for (const m of c.cast) {
      m.run(t + m.seed * 1.9);
      m.root.rotation.y = reduced ? 0 : sway(t, m.seed) + (m === c.cast[0] ? c.x * 0.5 : 0);
    }
    const drift = reduced ? 0 : 1;
    look.set(-0.12 * c.side, 1.08, 0);
    C.aspect = c.w / c.h;
    C.position.set(
      drift * Math.sin(time * 0.31) * 0.42 + c.x * 0.7,
      3.0 + drift * Math.sin(time * 0.23) * 0.12 - c.y * 0.35,
      L - c.hover * 0.85,
    );
    C.lookAt(look);
    C.updateProjectionMatrix();
    const focus = C.position.distanceTo(look) - 0.15;
    world.render(target(c.w, c.h), focus, c.h * 0.066, 0, [0, row, c.w, c.h]);
  };

  let raf = 0;
  let last = 0;
  let tick = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const gap = now - last;
    last = now;
    const dt = Math.min(0.05, gap / 1000);
    tick++;
    const t = reduced ? 1.1 : now / 1000;
    let n = 0;
    const queue: Card[] = [];
    list.forEach((c) => {
      if (!c.seen || !c.w) return;
      const k = 1 - Math.exp(-dt * 5);
      c.hover += ((c.over ? 1 : 0) - c.hover) * k;
      c.x += (c.px - c.x) * k;
      c.y += (c.py - c.y) * k;
      const turn = !reduced && n++ % split === tick % split;
      if (c.fresh || turn || (c.over && !reduced)) queue.push(c);
    });
    if (!queue.length) return;
    if (!reduced) adapt(gap);
    sparks.forEach((s, i) => curve.getPointAt((i / sparks.length + t * 0.011) % 1, s.position));
    const W = Math.max(...queue.map((c) => c.w));
    const H = queue.reduce((a, c) => a + c.h, 0);
    if (sheet.width < W || sheet.height < H)
      R.setSize(Math.max(sheet.width, W), Math.max(sheet.height, H), false);
    let row = 0;
    const rows = queue.map((c) => {
      const y = row;
      shoot(c, t, y);
      row += c.h;
      return y;
    });
    queue.forEach((c, i) => {
      c.pen.drawImage(sheet, 0, sheet.height - rows[i]! - c.h, c.w, c.h, 0, 0, c.w, c.h);
      if (c.fresh) {
        c.fresh = false;
        c.canvas.dispatchEvent(new Event("shot"));
      }
    });
  };
  raf = requestAnimationFrame(frame);

  let closing = 0;
  const close = () => {
    cancelAnimationFrame(raf);
    io.disconnect();
    ro.disconnect();
    targets.forEach(world.free);
    originals.forEach((o) => S.add(o));
    world.dispose();
    shared = null;
  };

  return {
    add(canvas, [main, near, far], seed, onReady) {
      clearTimeout(closing);
      const side = seed % 2 ? -1 : 1;
      const set = new T.Group();
      const cast: Cast[] = [];
      const place = (id: string, x: number, z: number, i: number) => {
        const root = model(id);
        const g = world.podium(root);
        g.position.set(x, 0, z);
        g.rotation.y = i ? -x * 0.12 : 0;
        set.add(g);
        cast.push({ root, run: motionOf(id, root), seed: seed + i * 3 });
      };
      place(main, 0, 0, 0);
      place(near, -1.95 * side, 3.1, 1);
      place(far, 2.75 * side, -3.6, 2);
      set.visible = false;
      S.add(set);

      const host = canvas.closest("button") ?? canvas;
      const move = (e: Event) => {
        const r = host.getBoundingClientRect();
        const p = e as PointerEvent;
        if (p.pointerType === "touch") return;
        c.over = true;
        c.px = ((p.clientX - r.left) / r.width) * 2 - 1;
        c.py = ((p.clientY - r.top) / r.height) * 2 - 1;
      };
      const leave = () => {
        c.over = false;
        c.px = c.py = 0;
      };
      host.addEventListener("pointermove", move);
      host.addEventListener("pointerleave", leave);
      canvas.addEventListener("shot", onReady, { once: true });
      const c: Card = {
        canvas,
        pen: canvas.getContext("2d", { alpha: false })!,
        set,
        cast,
        seed,
        side,
        seen: false,
        fresh: true,
        w: 0,
        h: 0,
        hover: 0,
        over: false,
        px: 0,
        py: 0,
        x: 0,
        y: 0,
        release: () => {
          host.removeEventListener("pointermove", move);
          host.removeEventListener("pointerleave", leave);
          canvas.removeEventListener("shot", onReady);
        },
      };
      list.add(c);
      byCanvas.set(canvas, c);
      measure(c);
      io.observe(canvas);
      ro.observe(canvas);
      return () => {
        c.release();
        io.unobserve(canvas);
        ro.unobserve(canvas);
        S.remove(set);
        list.delete(c);
        if (!list.size) closing = window.setTimeout(close, 4000);
      };
    },
  };
}
