import * as T from "three";
import { buildIcon } from "./icons";
import { ICONS } from "./iconset";
import { createWorld, pacer, type Shot } from "./world";

/**
 * A Műterem: minden cég a saját színes díszletében áll azzal, amit árul.
 * Mindig csak a kiválasztott és a szomszédai vannak felépítve, a sor hosszától függetlenül.
 */
export type StudioItem = { key: string; icon: string; score: number | null };
export type Studio = {
  show: (items: StudioItem[], index: number) => void;
  /** a kész tárgy felemelkedik, az elvetett lesüllyed */
  leave: (up: boolean) => void;
  resize: () => void;
  dispose: () => void;
};
type Piece = {
  g: T.Group;
  o: T.Object3D;
  num: T.Mesh | null;
  slot: number;
  seed: number;
  icon: string;
  score: number | null;
};

const GAP = 4.1;

export function createStudio(canvas: HTMLCanvasElement, reduced: boolean): Studio {
  const coarse = matchMedia("(pointer: coarse)").matches;
  const world = createWorld(canvas, { shadow: coarse ? 1024 : 2048, taps: coarse ? 24 : 40 });
  const { R, S, C, key } = world;
  const back = S.background as T.Color;
  const floor = S.children.find(
    (o): o is T.Mesh<T.PlaneGeometry, T.MeshStandardMaterial> =>
      o instanceof T.Mesh && o.geometry instanceof T.PlaneGeometry,
  )!;
  const room = new T.Color();
  const goal = new T.Color("#1d5a5c");

  const pieces = new Map<string, Piece>();
  let items: StudioItem[] = [];
  let index = 0;
  let slot = 0;
  let ghost: string | null = null;
  let going = 0;
  let speed = 0;

  const number = (score: number, bg: string) => {
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = 420;
    const x = c.getContext("2d")!;
    x.font = "600 440px 'Roboto Mono', monospace";
    x.textAlign = "center";
    x.fillStyle = "#fff";
    x.fillText(String(score), 320, 372);
    const map = new T.CanvasTexture(c);
    map.anisotropy = 8;
    const m = new T.Mesh(
      new T.PlaneGeometry(4.6, 3.02),
      new T.MeshBasicMaterial({
        map,
        alphaTest: 0.5,
        fog: false,
        color: new T.Color(bg).lerp(new T.Color(1, 1, 1), 0.3),
      }),
    );
    m.position.set(2.2, 1.85, -2.14);
    m.rotation.y = -0.8;
    return m;
  };
  const wipe = (o: T.Object3D) =>
    o.traverse((c) => {
      if (c instanceof T.Mesh) (c.geometry as T.BufferGeometry).dispose();
    });
  const unnumber = (p: Piece) => {
    if (!p.num) return;
    const m = p.num.material as T.MeshBasicMaterial;
    m.map?.dispose();
    m.dispose();
    p.num.geometry.dispose();
    p.g.remove(p.num);
    p.num = null;
  };
  const drop = (id: string) => {
    const p = pieces.get(id);
    if (!p) return;
    S.remove(p.g);
    unnumber(p);
    wipe(p.g);
    pieces.delete(id);
  };
  /** Ha a csapat átírta a pontot vagy másik tárgyat választott, a díszlet is azt mutatja. */
  const dress = (p: Piece, it: StudioItem) => {
    if (p.icon !== it.icon) {
      p.g.remove(p.o);
      wipe(p.o);
      const o = buildIcon(it.icon);
      o.rotation.copy(p.o.rotation);
      p.g.add(o);
      p.o = o;
    }
    if (p.icon !== it.icon || p.score !== it.score) {
      unnumber(p);
      if (it.score !== null) p.g.add((p.num = number(it.score, ICONS[it.icon]!.bg)));
    }
    p.icon = it.icon;
    p.score = it.score;
  };
  /** A látható környék: egy tárgy előtte, három utána. A távozó helyére csak utána kerül más. */
  const place = () => {
    const keep = new Set<string>(ghost ? [ghost] : []);
    const gone = ghost ? pieces.get(ghost)?.slot : undefined;
    for (let j = -1; j <= 3; j++) {
      const it = items[index + j];
      if (!it || slot + j === gone) continue;
      keep.add(it.key);
      let p = pieces.get(it.key);
      if (!p) {
        const g = new T.Group();
        const o = buildIcon(it.icon);
        const num = it.score === null ? null : number(it.score, ICONS[it.icon]!.bg);
        g.add(o);
        if (num) g.add(num);
        S.add(g);
        p = { g, o, num, slot: 0, seed: pieces.size * 1.7, icon: it.icon, score: it.score };
        pieces.set(it.key, p);
      }
      dress(p, it);
      p.slot = slot + j;
      p.g.position.x = p.slot * GAP;
    }
    for (const id of [...pieces.keys()]) if (!keep.has(id)) drop(id);
  };

  let RT: Shot | null = null;
  let vw = 1;
  let vh = 1;
  let quality = 1;
  let jump = true;
  const wide = () => vw >= 1000;
  const resize = () => {
    vw = canvas.clientWidth || 1;
    vh = canvas.clientHeight || 1;
    const pr = Math.min(devicePixelRatio, vw > 1500 ? 1.25 : 1.6) * quality;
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

  let visible = true;
  const io = new IntersectionObserver((e) => {
    visible = e[0]?.isIntersecting ?? true;
  });
  io.observe(canvas);

  const cp = new T.Vector3();
  const ct = new T.Vector3();
  const gp = new T.Vector3();
  const gt = new T.Vector3();
  let raf = 0;
  let last = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const gap = now - last;
    last = now;
    if (!visible || !RT || !items.length) return;
    adapt(gap);
    const dt = Math.min(0.05, gap / 1000);
    const t = reduced ? 2 : now / 1000;
    const k = jump || reduced ? 1 : 1 - Math.exp(-dt * 2.7);
    room.lerp(goal, k);
    back.copy(room).multiplyScalar(0.62);
    S.fog!.color.copy(back);
    floor.material.color.copy(room).multiplyScalar(1.05);

    const L = wide() ? 11.7 : 11.8;
    gt.set(slot * GAP + 0.1, wide() ? 1.12 : 1.2, 0);
    gp.set(gt.x - 0.717 * L, gt.y + 1.75, 0.697 * L);
    cp.lerp(gp, k);
    ct.lerp(gt, k);
    jump = false;
    if (going) speed += going * dt * 9;
    turned += (turn - turned) * (1 - Math.exp(-dt * 7));
    for (const [id, p] of pieces) {
      const me = p.slot === slot && id !== ghost;
      if (id === ghost) p.o.position.y += speed * dt;
      const sway = reduced ? 0.12 : Math.sin(t * 0.33 + p.seed) * (me ? 0.32 : 0.12) + 0.1;
      p.o.rotation.y += (sway + (me ? turned : 0.2) - p.o.rotation.y) * (1 - Math.exp(-dt * 5));
      if (p.num) p.num.visible = p.slot >= slot;
    }
    if (ghost && ct.distanceTo(gt) < 0.25) {
      // Ha ugyanaz a cég marad elöl új teendővel, a tárgya visszaáll a helyére.
      pieces.get(ghost)?.o.position.setY(0);
      ghost = null;
      going = speed = 0;
      place();
    }

    key.position.set(ct.x - 8, 14, 11);
    key.target.position.set(ct.x + 0.4, 0, 0);
    C.position.copy(cp);
    C.lookAt(ct);
    if (wide()) C.setViewOffset(vw, vh, vw * 0.085, vh * 0.135, vw, vh);
    else C.clearViewOffset();
    C.updateProjectionMatrix();
    world.render(RT, cp.distanceTo(ct), (wide() ? 15 : 9) * R.getPixelRatio(), 0);
  };
  resize();
  raf = requestAnimationFrame(frame);

  return {
    show(next, i) {
      const before = items[index]?.key ?? null;
      const now = next[i]?.key ?? null;
      const from = items.findIndex((x) => x.key === now);
      items = next;
      turn = turned = 0;
      if (now !== before) {
        // Szomszédra egy helyet lépünk, távolabbira átsuhanunk hárommal.
        const stays = next.some((x) => x.key === before);
        const by = !stays ? 1 : from - index;
        if (before) {
          slot += Math.abs(by) === 1 ? by : Math.sign(by || 1) * 3;
          if (Math.abs(by) !== 1 || !stays) ghost = before;
        }
      }
      index = i;
      goal.set(ICONS[next[i]?.icon ?? ""]?.bg ?? "#1d5a5c");
      if (!before) {
        room.copy(goal);
        jump = true;
      }
      place();
    },
    leave(isUp) {
      ghost = items[index]?.key ?? null;
      speed = isUp ? 0.4 : -0.2;
      going = isUp ? 1 : -0.6;
    },
    resize,
    dispose() {
      cancelAnimationFrame(raf);
      io.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      for (const id of [...pieces.keys()]) drop(id);
      world.free(RT);
      world.dispose();
    },
  };
}
