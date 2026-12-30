import * as T from "three";
import { MODELS } from "./models";
import { motionOf, sway } from "./motion";
import { createWorld, pacer, type Shot } from "./world";

/** A nyitókép: a kilenc állomás körben áll, és lassan körbejár. Mindig az elülső éles. */
export type Ring = { resize: () => void; dispose: () => void };

const RADIUS = 5.4;
const HOLD = 6.5;
/** ide érkezik az éppen éles állomás */
const FRONT = -0.2;

export function createRing(
  canvas: HTMLCanvasElement,
  ids: string[],
  reduced: boolean,
  onFront: (i: number) => void,
  onPick: (id: string) => void,
): Ring {
  const coarse = matchMedia("(pointer: coarse)").matches;
  const world = createWorld(canvas, { shadow: 2048, taps: coarse ? 24 : 40 });
  const { R, S, C, key } = world;
  key.angle = 0.6;
  key.intensity = 1050;
  key.position.set(-5, 15, 15);
  key.target.position.set(1.4, 0, 2);
  (S.fog as T.Fog).near = 13;
  (S.fog as T.Fog).far = 27;

  const ring = new T.Group();
  S.add(ring);
  const step = (Math.PI * 2) / ids.length;
  const cast = ids.map((id, i) => {
    const root = new T.Group();
    MODELS[id]?.(root, world.kit);
    const g = world.podium(root);
    ring.add(g);
    return { id, g, run: motionOf(id, root), root, i };
  });
  const wire = new T.Mesh(new T.TorusGeometry(RADIUS + 1.55, 0.022, 8, 220), world.line);
  wire.rotation.x = Math.PI / 2;
  wire.scale.z = 0.4;
  wire.position.y = 0.012;
  S.add(wire);
  const sparks = Array.from({ length: 36 }, (_, i) => {
    const s = new T.Mesh(world.sparkGeo, world.spark);
    S.add(s);
    return { s, a: (i / 36) * Math.PI * 2 };
  });

  let vw = 1;
  let vh = 1;
  let RT: Shot | null = null;
  let quality = 1;
  const narrow = () => vw < 760;
  const resize = () => {
    vw = canvas.clientWidth || 1;
    vh = canvas.clientHeight || 1;
    const pr = Math.min(devicePixelRatio, vw > 1500 ? 1.25 : 1.5) * quality;
    R.setPixelRatio(pr);
    R.setSize(vw, vh, false);
    world.free(RT);
    RT = world.target(Math.max(1, Math.floor(vw * pr)), Math.max(1, Math.floor(vh * pr)));
    C.aspect = vw / vh;
  };
  const adapt = pacer(27, () => {
    if (quality <= 0.5) return;
    quality = Math.max(0.5, quality * 0.8);
    resize();
  });

  // ---- egér: enyhe elmozdulás, kattintásra az állomás nyílik meg
  const mouse = new T.Vector2();
  const soft = new T.Vector2();
  const ray = new T.Raycaster();
  const ball = new T.Sphere(new T.Vector3(), 1.35);
  const hit = new T.Vector3();
  const pick = () => {
    ray.setFromCamera(mouse, C);
    let best: string | null = null;
    let near = Infinity;
    for (const c of cast) {
      c.g.getWorldPosition(ball.center).setY(1.1);
      if (!ray.ray.intersectSphere(ball, hit)) continue;
      const d = hit.distanceTo(C.position);
      if (d < near) [near, best] = [d, c.id];
    }
    return best;
  };
  const move = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    canvas.style.cursor = pick() ? "pointer" : "default";
  };
  const click = (e: MouseEvent) => {
    move(e as PointerEvent);
    const id = pick();
    if (id) onPick(id);
  };
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("click", click);

  let visible = true;
  const io = new IntersectionObserver((e) => (visible = e[0]?.isIntersecting ?? true));
  io.observe(canvas);

  const focus = new T.Vector3(Math.sin(FRONT) * RADIUS, 1.05, Math.cos(FRONT) * RADIUS);
  const eye = new T.Vector3();
  const look = new T.Vector3();
  let raf = 0;
  let last = 0;
  let clock = 0;
  let front = -1;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const gap = now - last;
    last = now;
    if (!visible || !RT) return;
    const dt = Math.min(0.05, gap / 1000);
    if (!reduced) {
      clock += dt;
      adapt(gap);
    }
    // Lassan végig úszik, és két állomás között gyorsít.
    const p = clock / HOLD;
    const n = Math.floor(p);
    const f = Math.min(1, Math.max(0, (p - n - 0.62) / 0.38));
    const turn = n + 0.1 * (p - n) + 0.9 * (f * f * f * (f * (f * 6 - 15) + 10)) - 0.05;
    const now2 = Math.round(turn) % ids.length;
    if (now2 !== front) onFront((front = now2));
    const t = reduced ? 1.1 : clock;
    for (const c of cast) {
      const a = FRONT + (turn - c.i) * step;
      c.g.position.set(Math.sin(a) * RADIUS, 0, Math.cos(a) * RADIUS);
      c.g.rotation.y = a * 0.55;
      c.run(t + c.i * 1.7);
      c.root.rotation.y = reduced ? 0 : sway(t, c.i);
    }
    for (const s of sparks) {
      const a = s.a + t * 0.05;
      s.s.position.set(Math.sin(a) * (RADIUS + 1.55), 0.014, Math.cos(a) * (RADIUS + 1.55));
    }
    soft.lerp(mouse, 1 - Math.exp(-dt * 2.5));
    const drift = reduced ? 0 : Math.sin(clock * 0.21);
    if (narrow()) {
      eye.set(focus.x - 2.6 + soft.x * 0.3, 3.5, focus.z + 10.6);
      look.set(focus.x, 1.0, focus.z);
      C.clearViewOffset();
    } else {
      eye.set(focus.x + 4.9 + soft.x * 0.6 + drift * 0.35, 3.05 - soft.y * 0.3, focus.z + 7.2);
      look.copy(focus);
      C.setViewOffset(vw, vh, vw * -0.165, 0, vw, vh);
    }
    C.position.copy(eye);
    C.lookAt(look);
    world.render(RT, eye.distanceTo(focus), (vh / 34) * R.getPixelRatio());
  };
  resize();
  raf = requestAnimationFrame(frame);

  return {
    resize,
    dispose() {
      cancelAnimationFrame(raf);
      io.disconnect();
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("click", click);
      world.free(RT);
      world.dispose();
    },
  };
}
