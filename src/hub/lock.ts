import * as T from "three";
import { MODELS, type Kit } from "./models";
import { motionOf, sway } from "./motion";
import { createWorld, pacer, type Shot } from "./world";

export type LockScene = {
  /** ennyi karakter van a mezőben */
  type: (count: number) => void;
  busy: () => void;
  wrong: () => void;
  /** a lakat kinyílik, a kamera átmegy rajta; a végén teljesül */
  open: () => Promise<void>;
  /** takarásban nem rajzol */
  rest: (on: boolean) => void;
  resize: () => void;
  dispose: () => void;
};

const WHEELS = 9;
const NOTCH = (Math.PI * 2) / 10;
const OPEN_MS = 3050;
const smooth = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * k * (k * (k * 6 - 15) + 10);
};

/** Számok a tárcsa palástjára. A betűtípus betöltése után újrarajzolódik. */
function digits(host: HTMLElement) {
  const c = document.createElement("canvas");
  c.width = 1280;
  c.height = 100;
  const x = c.getContext("2d")!;
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const font = `600 96px ${getComputedStyle(host).getPropertyValue("--font-display") || "monospace"}`;
  const draw = () => {
    x.fillStyle = "#2b2b2b";
    x.fillRect(0, 0, c.width, c.height);
    x.font = font;
    x.textAlign = "center";
    x.textBaseline = "middle";
    for (let i = 0; i < 10; i++) {
      x.fillStyle = "#161616";
      x.fillRect(i * 128 - 2, 0, 4, c.height);
      x.save();
      x.translate(i * 128 + 64, c.height / 2);
      x.rotate(Math.PI / 2);
      x.fillStyle = "#f2eee7";
      x.fillText(String(i), 0, 4);
      x.restore();
    }
    map.needsUpdate = true;
  };
  draw();
  document.fonts?.load(font).then(draw, () => {});
  return map;
}

function padlock(kit: Kit, map: T.Texture) {
  const g = new T.Group();
  kit.add(g, kit.slab(1.95, 1.34, 0.66, 0.24, 0.03), kit.W, 0, 0.69, 0);
  kit.add(g, kit.slab(1.66, 0.56, 0.06, 0.1, 0.02), kit.D, 0, 0.66, 0.325);
  for (const s of [-1, 1]) kit.add(g, kit.cyl(0.19, 0.19, 0.08), kit.D, s * 0.56, 1.37, 0);
  // a kengyel a jobb szára körül fordul el
  const shackle = kit.group(g, 0.56, 1.3, 0);
  kit.add(shackle, kit.cyl(0.125, 0.125, 0.9), kit.S, 0, 0.1, 0);
  kit.add(shackle, kit.cyl(0.125, 0.125, 0.55), kit.S, -1.12, 0.275, 0);
  kit.add(shackle, kit.ring(0.56, 0.125, Math.PI), kit.S, -0.56, 0.55, 0);
  const rim = new T.MeshStandardMaterial({ map, roughness: 0.5, envMapIntensity: 0.6 });
  const wheels = Array.from({ length: WHEELS }, (_, i) => {
    const w = kit.group(g, (i - 4) * 0.178, 0.66, 0.13);
    const m = new T.Mesh(new T.CylinderGeometry(0.33, 0.33, 0.162, 60), [rim, kit.D, kit.D]);
    m.rotation.z = Math.PI / 2;
    m.castShadow = m.receiveShadow = true;
    w.add(m);
    return w;
  });
  return { g, shackle, wheels, rim };
}

export function createLock(canvas: HTMLCanvasElement, reduced: boolean): LockScene {
  const coarse = matchMedia("(pointer: coarse)").matches;
  const world = createWorld(canvas, { shadow: 2048, taps: coarse ? 48 : 72 });
  const { R, S, C, kit, key } = world;
  key.angle = 0.6;
  key.intensity = 1000;
  key.position.set(-7, 14, 13);
  key.target.position.set(0.6, 0, 0);
  (S.fog as T.Fog).near = 13;
  (S.fog as T.Fog).far = 27;

  // ---- szereplők
  const map = digits(canvas);
  const lock = padlock(kit, map);
  lock.g.scale.setScalar(1.25);
  const lockSet = world.podium(lock.g);
  lockSet.scale.setScalar(1.12);
  S.add(lockSet);
  const cast: { root: T.Object3D; run: (t: number) => void; seed: number }[] = [];
  const place = (id: string, x: number, z: number, turn = 0) => {
    const root = new T.Group();
    MODELS[id]?.(root, kit);
    const g = world.podium(root);
    g.position.set(x, 0, z);
    g.rotation.y = turn;
    S.add(g);
    cast.push({ root, run: motionOf(id, root), seed: cast.length });
    return g;
  };
  const near = new T.Vector3(2.75, 1.15, 5.2);
  place("kulcsszo", near.x, near.z, -0.25);
  place("stratega", -4.6, -4.2);
  place("partner", -1.5, -6.4);
  place("fogadas", 2.5, -4.6);
  place("kreativ", 5.9, -6.2, -0.3);

  // a kulcstól a lakatig, majd tovább a sötétbe futó vonal
  const curve = new T.CatmullRomCurve3(
    [
      [6.5, 7],
      [3.2, 5.9],
      [0.2, 4.4],
      [-1.9, 2.2],
      [-2.2, -0.8],
      [-0.4, -3],
      [2.8, -3],
      [7.5, -4.4],
    ].map(([x, z]) => new T.Vector3(x, 0.012, z)),
  );
  const wire = new T.Mesh(new T.TubeGeometry(curve, 220, 0.022, 8, false), world.line);
  wire.scale.y = 0.4;
  S.add(wire);
  const sparks = Array.from({ length: 20 }, () => {
    const s = new T.Mesh(world.sparkGeo, world.spark);
    S.add(s);
    return s;
  });

  // ---- méret
  let vw = 1;
  let vh = 1;
  let shot: Shot | null = null;
  let quality = 1;
  const narrow = () => vw < 860;
  const resize = () => {
    vw = canvas.clientWidth || 1;
    vh = canvas.clientHeight || 1;
    const pr = Math.min(devicePixelRatio, vw > 1500 ? 1.25 : 1.6) * quality;
    R.setPixelRatio(pr);
    R.setSize(vw, vh, false);
    world.free(shot);
    shot = world.target(Math.max(1, Math.floor(vw * pr)), Math.max(1, Math.floor(vh * pr)));
    C.aspect = vw / vh;
    // Telefonon a vonal eleje a kódmező szövegén futna át.
    wire.visible = !narrow();
    for (const s of sparks) s.visible = !narrow();
  };
  const adapt = pacer(27, () => {
    if (quality <= 0.5) return;
    quality = Math.max(0.5, quality * 0.8);
    resize();
  });

  const mouse = new T.Vector2();
  const soft = new T.Vector2();
  const move = (e: PointerEvent) => {
    if (e.pointerType !== "touch")
      mouse.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  };
  addEventListener("pointermove", move);

  // ---- állapot
  const goal = Array.from({ length: WHEELS }, (_, i) => [3, 7, 1, 8, 5, 0, 4, 9, 2][i]! * NOTCH);
  const angle = [...goal];
  let count = 0;
  let pull = canvas.clientWidth < 860 ? 0.72 : 0;
  let rolling = false;
  let resting = false;
  let wrongAt = -1e9;
  let openAt = 0;
  let turnNext = 0;
  const spin = (i: number) => {
    goal[i] = goal[i]! + NOTCH * (2 + Math.floor(Math.random() * 4));
  };

  const eye = new T.Vector3();
  const look = new T.Vector3();
  const lockAt = new T.Vector3(0, 1.45, 0.3);
  const through = new T.Vector3();
  let raf = 0;
  let last = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const gap = now - last;
    last = now;
    if (!shot || resting) return;
    const dt = Math.min(0.05, gap / 1000);
    if (!reduced) adapt(gap);
    const t = reduced ? 1.1 : now / 1000;

    if ((openAt ? now - openAt < 700 && !reduced : rolling) && now > turnNext) {
      for (let i = 0; i < WHEELS; i++) spin(i);
      turnNext = now + 260;
    }
    const k = reduced ? 1 : 1 - Math.exp(-dt * 9);
    lock.wheels.forEach((w, i) => {
      angle[i] = angle[i]! + (goal[i]! - angle[i]!) * k;
      w.rotation.x = angle[i]!;
    });

    const since = (now - wrongAt) / 1000;
    const jolt = since < 1.2 && !reduced ? Math.sin(since * 34) * Math.exp(-since * 5) : 0;
    const o = openAt ? (reduced ? 1 : (now - openAt) / OPEN_MS) : 0;
    const lift = smooth((o - 0.3) / 0.16);
    const swing = smooth((o - 0.4) / 0.2);
    lock.shackle.position.y = 1.3 + lift * 0.42 + Math.abs(jolt) * 0.09;
    lock.shackle.rotation.y = swing * 1.15;
    lock.g.rotation.y = 0.2 + (reduced ? 0 : sway(t, 1) * 0.9) + jolt * 0.11 + soft.x * 0.12;
    lock.g.rotation.z = jolt * 0.035;
    for (const c of cast) {
      c.run(t + c.seed * 1.7);
      c.root.rotation.y = reduced ? 0 : sway(t, c.seed);
    }
    sparks.forEach((s, i) => curve.getPointAt((i / sparks.length + t * 0.014) % 1, s.position));

    // A fókusz a kulcsról a lakatra úszik, ahogy íródik a jelszó. Telefonon a kulcs kilóg a
    // képből, ezért ott eleve a lakat közelében áll, és az első számoknál lesz tűéles.
    const from = narrow() ? 0.72 : 0;
    const typed =
      openAt || rolling ? 1 : smooth(0.12 + Math.min(count, 9) * 0.098) * (count ? 1 : 0);
    const want = from + (1 - from) * typed;
    pull += (want - pull) * (reduced ? 1 : 1 - Math.exp(-dt * 3.2));
    soft.lerp(mouse, 1 - Math.exp(-dt * 2.5));
    const drift = reduced ? 0 : 1;
    eye.set(
      -0.9 + soft.x * 0.6 + drift * Math.sin(t * 0.21) * 0.35,
      2.85 - soft.y * 0.25 + drift * Math.sin(t * 0.17) * 0.1,
      (narrow() ? 21 : 16.4) - pull * 0.9,
    );
    look.set(0, 1.75, 0);
    let shift = narrow() ? 0.13 : 0.16;
    if (openAt && !reduced) {
      const d = smooth((o - 0.55) / 0.45);
      through.set(0, 3.0, 0.9);
      eye.lerp(through, d);
      look.lerp(through.set(0, 2.75, -6), d);
      shift *= 1 - d;
    }
    C.setViewOffset(vw, vh, 0, vh * shift, vw, vh);
    C.position.copy(eye);
    C.lookAt(look);
    C.updateMatrixWorld();
    const depth = (p: T.Vector3) => -p.clone().applyMatrix4(C.matrixWorldInverse).z;
    const a = depth(near);
    world.render(
      shot,
      Math.max(1.4, a + (depth(lockAt) - a) * pull),
      (vh / 30) * R.getPixelRatio() * (narrow() ? 0.7 : 1),
    );
  };
  resize();
  raf = requestAnimationFrame(frame);

  return {
    type(n) {
      if (n > count) spin((n - 1) % WHEELS);
      else if (n < count && n > 0) spin(n % WHEELS);
      count = n;
    },
    busy() {
      rolling = true;
    },
    wrong() {
      rolling = false;
      wrongAt = performance.now();
    },
    open() {
      openAt = performance.now();
      return new Promise((done) => setTimeout(done, reduced ? 0 : OPEN_MS));
    },
    rest(on) {
      resting = on;
    },
    resize,
    dispose() {
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", move);
      world.free(shot);
      map.dispose();
      lock.rim.dispose();
      world.dispose();
    },
  };
}
