import * as T from "three";
import { MODELS } from "./models";
import { motionOf, sway } from "./motion";
import { createWorld, pacer, type Shot } from "./world";

/**
 * Nagy jelenet: a kiválasztott tárgy éles, az előtte és mögötte állók életlenek.
 * A sor körbeér, ezért az első elem előtt is mindig áll valami az előtérben.
 */
export type Stage = {
  show: (ids: string[], index: number) => void;
  resize: () => void;
  dispose: () => void;
};

const GAP = 2.95;
const WRAP = 3;

export function createStage(canvas: HTMLCanvasElement, reduced: boolean): Stage {
  const coarse = matchMedia("(pointer: coarse)").matches;
  const world = createWorld(canvas, { shadow: 2048, taps: coarse ? 28 : 48 });
  const { R, S, C, kit, key, line, spark, sparkGeo, baseGeo } = world;

  let row = new T.Group();
  S.add(row);
  let sparks: T.Mesh[] = [];
  let moves: { run: (t: number) => void; o: T.Object3D; k: number }[] = [];
  let angle: number[] = [];
  let ids: string[] = [];
  let index = 0;
  /** folytonos pozíció, hogy a körbeérő sorban a rövidebb úton mozogjunk */
  const z = (i: number) => 0.16 * Math.sin(i * 1.3) - 0.1;

  // ---- életlenítés
  let RT: Shot | null = null;

  let vw = 1;
  let vh = 1;
  const narrow = () => vw < 760;
  const cp = new T.Vector3();
  const ct = new T.Vector3();
  const gp = new T.Vector3();
  const gt = new T.Vector3();
  const aim = (jump: boolean) => {
    const L = narrow() ? 12.5 : 10.4;
    const an = -0.8;
    gt.set(index * GAP, narrow() ? 1.0 : 1.12, z(index));
    gp.set(gt.x + Math.sin(an) * L, gt.y + 2.1, gt.z + Math.cos(an) * L);
    if (jump || reduced) {
      cp.copy(gp);
      ct.copy(gt);
    }
  };

  const clearRow = () => {
    S.remove(row);
    row.traverse((o) => {
      if (o instanceof T.Mesh && o.geometry !== baseGeo && o.geometry !== sparkGeo)
        o.geometry.dispose();
    });
    row = new T.Group();
    S.add(row);
    sparks = [];
    moves = [];
  };
  const buildRow = () => {
    clearRow();
    const n = ids.length;
    const originals: T.Group[] = ids.map((id) => {
      const o = new T.Group();
      MODELS[id]?.(o, kit);
      return o;
    });
    angle = ids.map(() => 0);
    const pts: T.Vector3[] = [];
    for (let i = -WRAP; i < n + WRAP; i++) {
      const k = ((i % n) + n) % n;
      const o = i === k ? originals[k]! : originals[k]!.clone();
      const g = world.podium(o);
      g.position.set(i * GAP, 0, z(i));
      row.add(g);
      moves.push({ run: motionOf(ids[k]!, o), o, k });
      pts.push(new T.Vector3(i * GAP, 0.012, z(i) + 1.62));
    }
    const curve = new T.CatmullRomCurve3(pts);
    const t = new T.Mesh(new T.TubeGeometry(curve, 260, 0.022, 8, false), line);
    t.scale.y = 0.4;
    row.add(t);
    for (let i = 0; i < pts.length * 2; i++) {
      const s = new T.Mesh(sparkGeo, spark);
      s.userData["at"] = i / (pts.length * 2);
      s.userData["curve"] = curve;
      row.add(s);
      sparks.push(s);
    }
  };

  /** Gyengébb gépen magától visszavesz a felbontásból, hogy sima maradjon. */
  let quality = 1;
  const adapt = pacer(26, () => {
    if (quality <= 0.5) return;
    quality = Math.max(0.5, quality * 0.8);
    const at = cp.clone();
    const to = ct.clone();
    resize();
    cp.copy(at);
    ct.copy(to);
  });

  const resize = () => {
    vw = canvas.clientWidth || 1;
    vh = canvas.clientHeight || 1;
    const pr = Math.min(devicePixelRatio, vw > 1500 ? 1.25 : 1.6) * quality;
    R.setPixelRatio(pr);
    R.setSize(vw, vh, false);
    world.free(RT);
    RT = world.target(Math.max(1, Math.floor(vw * pr)), Math.max(1, Math.floor(vh * pr)));
    C.aspect = vw / vh;
    aim(true);
  };

  // ---- húzásra forog a tárgy
  let turn = 0;
  let turned = 0;
  let drag: number | null = null;
  const down = (e: PointerEvent) => {
    drag = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (drag === null) return;
    turn += (e.clientX - drag) * 0.009;
    drag = e.clientX;
  };
  const up = () => {
    drag = null;
  };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);

  let raf = 0;
  let last = 0;
  let blur = reduced ? 1 : 0;
  let visible = true;
  const io = new IntersectionObserver((e) => {
    visible = e[0]?.isIntersecting ?? true;
  });
  io.observe(canvas);

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const gap = now - last;
    const dt = Math.min(0.05, gap / 1000);
    last = now;
    if (!visible || !RT || !ids.length) return;
    adapt(gap);
    const k = 1 - Math.exp(-dt * 2.8);
    cp.lerp(gp, k);
    ct.lerp(gt, k);
    blur += (1 - blur) * k;
    turned += (turn - turned) * (1 - Math.exp(-dt * 7));
    const t = reduced ? 1.1 : now / 1000;
    const ease = 1 - Math.exp(-dt * 7);
    angle.forEach((a, i) => (angle[i] = a + ((i === index ? turned : 0) - a) * ease));
    for (const m of moves) {
      m.run(t + m.k * 1.7);
      m.o.rotation.y = angle[m.k]! + (reduced ? 0 : sway(t, m.k));
    }
    if (!reduced)
      for (const s of sparks) {
        const p = ((s.userData["at"] as number) + now * 0.000018) % 1;
        (s.userData["curve"] as T.CatmullRomCurve3).getPointAt(p, s.position);
      }
    key.position.set(ct.x - 9, 15, ct.z + 12);
    key.target.position.set(ct.x + 0.6, 0, ct.z + 0.4);
    C.position.copy(cp);
    C.lookAt(ct);
    if (narrow()) C.setViewOffset(vw, vh, 0, vh * 0.04, vw, vh);
    else C.setViewOffset(vw, vh, vw * 0.15, 0, vw, vh);
    world.render(
      RT,
      cp.distanceTo(ct),
      blur * (narrow() ? 9 : 17) * R.getPixelRatio(),
      narrow() ? 0 : 1,
    );
  };
  resize();
  raf = requestAnimationFrame(frame);

  return {
    show(next, i) {
      const changed = next.join() !== ids.join();
      ids = next;
      index = i;
      turn = 0;
      if (changed) {
        buildRow();
        aim(true);
        // rövid közelítés, hogy érezhető legyen az élességváltás
        if (!reduced) {
          cp.lerp(ct, -0.16);
          blur = 0.35;
        }
      } else aim(false);
    },
    resize,
    dispose() {
      cancelAnimationFrame(raf);
      io.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      clearRow();
      world.free(RT);
      world.dispose();
    },
  };
}
