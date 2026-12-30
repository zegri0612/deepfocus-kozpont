/**
 * Rossz kód: pixeles, régi számítógépes halálfej nevet, közeledik, elnyeli a képernyőt,
 * aztán visszaszámláló jár le. Kis felbontású vásznon készül, ezért minden pixel vaskos.
 */
export type Scare = { dispose: () => void };

/** Bal fél, kívülről befelé; a jobb oldal a tükörképe. O: körvonal, K: üreg. */
const HEAD = [
  ".........OOOOOO",
  "......OOOGLWWWW",
  "....OOGLLWWWWWW",
  "...OGGLWWWWWWWW",
  "..OGGLWWWWWWWWW",
  ".OGGLWWWWWWWWWW",
  ".OGGLWWWWWWWWWW",
  "OGGLLWWWWWWWWWW",
  "OGGLLWWWWWWWWWW",
  "OGGLLLWWWWLLWWW",
  "OGGLLGGGGGGLLWW",
  "OGGLGKKKKKKGLLW",
  "OGGLKKKKKKKKGLL",
  ".OGLKKKKKKKKGLL",
  ".OGLKKKKKKKKGLK",
  ".OGLKKKKKKKKLGK",
  ".OGLGKKKKKKGLKK",
  "..OGLGGGGGGLLKK",
  "..OGGLWWWWWWGKK",
  "...OGGLWWWWWLGG",
  "...ODGGLWWWWWLL",
  "....ODGGLLWWLLW",
  "....OWWKWWKWWKW",
  "....OLWKLWKLWKL",
];
const JAW = [
  "....OLWKLWKLWKL",
  "....OWWKWWKWWKW",
  "....OGLLGLLGLLG",
  "....ODGLWWWWWWW",
  "....OODGLWWWWWW",
  ".....OODGLLWWWW",
  ".......OODGGLLL",
  ".........OOOOOO",
];
const HALF = 15;
const WIDTH = HALF * 2;
/** Az oldal 3D-s tárgyainak krémje és szürkéi. */
const TONE: Record<string, string> = {
  W: "#e6e1d9",
  L: "#bdb8b0",
  G: "#8b867f",
  D: "#625e59",
  O: "#3d3b38",
  K: "#1b1b1b",
};
const NIGHT = "#141414";

/** Teljes sor; a jobb szél egy árnyalattal sötétebb, mert a fény balról jön. */
const mirror = (rows: string[]) =>
  rows.map((half) =>
    [...half, ...[...half].reverse()].map((c, x) =>
      x < WIDTH - 9 ? c : ({ W: "L", L: "G", G: "D" }[c] ?? c),
    ),
  );
const HEAD_ROWS = mirror(HEAD);
const JAW_ROWS = mirror(JAW);

const DIGITS: Record<string, string[]> = {
  "0": ["01110", "11011", "11011", "11011", "11011", "11011", "01110"],
  "1": ["00110", "01110", "00110", "00110", "00110", "00110", "01111"],
  "2": ["01110", "11011", "00011", "00110", "01100", "11000", "11111"],
  "3": ["01110", "11011", "00011", "00110", "00011", "11011", "01110"],
  "4": ["00011", "00111", "01111", "11011", "11111", "00011", "00011"],
  "5": ["11111", "11000", "11110", "00011", "00011", "11011", "01110"],
  "6": ["01110", "11000", "11110", "11011", "11011", "11011", "01110"],
  "7": ["11111", "00011", "00110", "00110", "01100", "01100", "01100"],
  "8": ["01110", "11011", "11011", "01110", "11011", "11011", "01110"],
  "9": ["01110", "11011", "11011", "01111", "00011", "00110", "01100"],
  ":": ["0", "0", "1", "0", "0", "1", "0"],
};

/*
 * A kacaj (public/hub/kacaj.mp3) két CC0-s felvételből készült, mélyítve és 5 bitre rontva:
 * freesound.org/s/244526 (smartxxd) és freesound.org/s/263775 (scottemoil).
 */
/** A kacaj hangereje 55 ezredmásodpercenként, 0-tól 9-ig: erre mozog a szája. */
const MOUTH = "0005200000235000046000015800173018101840046926200000558899899732000";
const GULP = 3.65;
/** eddig tart, míg átérünk a fogak között */
const INSIDE = 4.85;
const INTRO = 5.35;
/** A közjáték hossza; a visszaszámlálás ez után indul. */
export const INTRO_MS = INTRO * 1000;
/** A kilépés: összecsapódó, majd rublikákká váló fogak. */
const BITE = 0.26;
const OPEN = 0.55;
const LAND = 1.35;
const EXIT = 1.95;
const TEETH = 9;

export function soundtrack(ctx: AudioContext, laugh: AudioBuffer | null): () => void {
  const out = ctx.createGain();
  out.gain.value = 0.34;
  // durva, kevés bites torzítás a régi hangchip karcosságáért
  const crush = ctx.createWaveShaper();
  crush.curve = Float32Array.from({ length: 1024 }, (_, i) => {
    const x = (i / 1023) * 2 - 1;
    return Math.round(x * 7) / 7;
  });
  crush.connect(out).connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  let held = 0;
  for (let i = 0; i < data.length; i++) {
    if (i % 5 === 0) held = Math.random() * 2 - 1;
    data[i] = held;
  }
  const t0 = ctx.currentTime;
  const voice = ctx.createBufferSource();
  const loud = ctx.createGain();
  loud.gain.value = 0.85;
  if (laugh) {
    voice.buffer = laugh;
    voice.connect(loud).connect(ctx.destination);
    voice.start(t0);
  }

  // elnyelés: zuhanó hang és morajlás
  const g0 = t0 + GULP;
  const drop = ctx.createOscillator();
  drop.type = "square";
  drop.frequency.setValueAtTime(520, g0);
  drop.frequency.exponentialRampToValueAtTime(32, g0 + 1.15);
  const dg = ctx.createGain();
  dg.gain.setValueAtTime(0.55, g0);
  dg.gain.linearRampToValueAtTime(0, g0 + 1.3);
  drop.connect(dg).connect(crush);
  drop.start(g0);
  drop.stop(g0 + 1.35);
  const roar = ctx.createBufferSource();
  roar.buffer = noise;
  const rf = ctx.createBiquadFilter();
  rf.type = "lowpass";
  rf.frequency.setValueAtTime(3200, g0);
  rf.frequency.exponentialRampToValueAtTime(90, g0 + 1.15);
  const rg = ctx.createGain();
  rg.gain.setValueAtTime(0.1, g0);
  rg.gain.linearRampToValueAtTime(0.8, g0 + 0.35);
  rg.gain.linearRampToValueAtTime(0, g0 + 1.3);
  roar.connect(rf).connect(rg).connect(crush);
  roar.loop = true;
  roar.start(g0);
  roar.stop(g0 + 1.35);
  return () => {
    out.gain.value = 0;
    out.disconnect();
    loud.disconnect();
  };
}

export function blip(ctx: AudioContext, hz: number, length = 0.06) {
  const o = ctx.createOscillator();
  o.type = "square";
  o.frequency.value = hz;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.07, ctx.currentTime);
  g.gain.linearRampToValueAtTime(0, ctx.currentTime + length);
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + length);
}

/** A fogak összecsapódása. */
export function crunch(ctx: AudioContext) {
  const t = ctx.currentTime;
  const thump = ctx.createOscillator();
  thump.type = "square";
  thump.frequency.setValueAtTime(150, t);
  thump.frequency.exponentialRampToValueAtTime(38, t + 0.18);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.22, t);
  g.gain.linearRampToValueAtTime(0, t + 0.2);
  thump.connect(g).connect(ctx.destination);
  thump.start(t);
  thump.stop(t + 0.2);
  for (const d of [0, 0.05]) blip(ctx, 1900 - d * 9000, 0.03);
}

export function startScare(
  canvas: HTMLCanvasElement,
  o: {
    /** meddig tart a tiltás, `performance.now()` szerint */
    until: number;
    intro: boolean;
    audio: AudioContext | null;
    laugh: AudioBuffer | null;
    onCount: () => void;
    /** lejárt az idő, a fogak összecsapódnak */
    onBite: () => void;
    /** a fogak nyílni kezdenek, mögöttük már látszik a kódos képernyő */
    onExit: () => void;
    /** a rublikák helye a képernyőn */
    cells: () => DOMRect[];
    onEnd: () => void;
  },
): Scare {
  const pen = canvas.getContext("2d", { alpha: true })!;
  let W = 320;
  let H = 200;
  let px = 4;
  const resize = () => {
    px = Math.max(2, Math.ceil(Math.max(innerWidth / 320, innerHeight / 240)));
    W = canvas.width = Math.ceil(innerWidth / px);
    H = canvas.height = Math.ceil(innerHeight / px);
  };
  resize();
  addEventListener("resize", resize);

  const rows = (map: string[][], x: number, y: number, s: number) => {
    for (let j = 0; j < map.length; j++) {
      const y0 = Math.round(y + j * s);
      const h = Math.round(y + (j + 1) * s) - y0;
      if (!h || y0 > H || y0 + h < 0) continue;
      const row = map[j]!;
      for (let i = 0; i < WIDTH; i++) {
        const c = row[i]!;
        if (c === ".") continue;
        const x0 = Math.round(x + i * s);
        const w = Math.round(x + (i + 1) * s) - x0;
        if (!w || x0 > W || x0 + w < 0) continue;
        pen.fillStyle = TONE[c]!;
        pen.fillRect(x0, y0, w, h);
      }
    }
  };
  /** A torok: egymásba érő, befelé sötétedő gyűrűk, amelyek lassan felénk jönnek. */
  const throat = (cx: number, cy: number, w: number, h: number, t: number) => {
    const shades = ["#33312e", "#2a2826", "#211f1e", "#1a1918", "#161616", "#141414"];
    pen.fillStyle = shades[0]!;
    pen.fillRect(Math.floor(cx - w), Math.floor(cy - h), w * 2, h * 2);
    const flow = (t * 0.55) % 1;
    for (let i = 0; i < shades.length + 1; i++) {
      const k = 1.08 * 0.74 ** (i - flow);
      const a = Math.max(2, Math.round((w / 2) * k));
      const b = Math.max(2, Math.round((h / 2) * k));
      const cut = Math.round(Math.min(a, b) * 0.28);
      pen.fillStyle = shades[Math.min(shades.length - 1, i)]!;
      // lépcsős sarkú, pixeles gyűrű
      for (const [m, n] of [
        [0, cut],
        [Math.round(cut / 2), Math.round(cut / 2)],
        [cut, 0],
      ] as const)
        pen.fillRect(Math.round(cx) - a + m, Math.round(cy) - b + n, (a - m) * 2, (b - n) * 2);
    }
  };
  /** Egy fog: lekerekített sarkú tömb, árnyékos alsó éllel. */
  const tooth = (x: number, y: number, w: number, h: number, down: boolean) => {
    if (w < 3 || h < 3) return;
    const c = Math.max(1, Math.round(w / 9));
    pen.fillStyle = TONE["G"]!;
    pen.fillRect(x, y, w, h);
    pen.fillStyle = TONE["W"]!;
    pen.fillRect(x + c, down ? y : y + c, w - c * 3, h - c);
    pen.fillStyle = TONE["L"]!;
    pen.fillRect(x + w - c * 2, down ? y : y + c, c, h - c);
    // levágott sarkok
    pen.clearRect(x, down ? y + h - c : y, c, c);
    pen.clearRect(x + w - c, down ? y + h - c : y, c, c);
  };
  /** A felső és alsó fogsor belülről, `u` és `d` magasan benyúlva a képbe. */
  const jaws = (u: number, d: number, lower = true) => {
    const w = W / TEETH;
    const long = Math.round(Math.min(H * 0.17, w * 1.25));
    const gum = (y: number, h: number, edge: number) => {
      if (h <= 0) return;
      pen.fillStyle = "#2c2a28";
      pen.fillRect(0, y, W, h);
      pen.fillStyle = TONE["O"]!;
      pen.fillRect(0, edge, W, 2);
    };
    const uy = Math.round(u) - long;
    for (let i = 0; i < TEETH; i++) {
      const x = Math.round(i * w);
      tooth(x, uy, Math.round((i + 1) * w) - x - 1, long, true);
    }
    gum(0, uy, uy - 2);
    const dy = H - Math.round(d);
    if (lower)
      for (let i = 0; i < TEETH; i++) {
        const x = Math.round(i * w);
        tooth(x, dy, Math.round((i + 1) * w) - x - 1, long, false);
      }
    gum(dy + long, H - dy - long, dy + long);
    return { dy, long, w };
  };
  /** A fej a szája közepéhez igazítva; `gap` a száj nyitottsága, `s` a pixelek mérete. */
  const skull = (cx: number, cy: number, s: number, gap: number, depth = 0) => {
    const x = cx - HALF * s;
    const top = cy - (HEAD.length + gap / 2) * s;
    const mouth = [
      Math.round(x + 6 * s),
      Math.round(top + (HEAD.length - 1) * s),
      Math.round((WIDTH - 12) * s),
      Math.ceil((gap + 2) * s),
    ] as const;
    pen.save();
    pen.beginPath();
    pen.rect(...mouth);
    pen.clip();
    throat(cx, cy, mouth[2], mouth[3], depth);
    pen.restore();
    // állkapocsízület: körvonal és árnyék
    for (const [c, i] of [
      ["O", 4],
      ["D", 5],
      ["D", WIDTH - 6],
      ["O", WIDTH - 5],
    ] as const) {
      pen.fillStyle = TONE[c]!;
      pen.fillRect(
        Math.round(x + i * s),
        Math.round(top + (HEAD.length - 2) * s),
        Math.ceil(s),
        Math.ceil((gap + 4) * s),
      );
    }
    rows(JAW_ROWS, x, top + (HEAD.length + gap) * s, s);
    rows(HEAD_ROWS, x, top, s);
  };
  const text = (value: string, cy: number, s: number, slip: number) => {
    const widths = [...value].map((c) => DIGITS[c]![0]!.length);
    let x = Math.round((W - (widths.reduce((a, b) => a + b, 0) + value.length - 1) * s) / 2);
    const y = Math.round(cy - 3.5 * s);
    pen.fillStyle = TONE["W"]!;
    [...value].forEach((c, n) => {
      DIGITS[c]!.forEach((line, j) =>
        [...line].forEach((bit, i) => {
          if (bit === "1") pen.fillRect(x + i * s + (j === slip ? s : 0), y + j * s, s, s);
        }),
      );
      x += (widths[n]! + 1) * s;
    });
  };

  const start = performance.now();
  const mute = o.intro && o.audio ? soundtrack(o.audio, o.laugh) : () => {};
  let raf = 0;
  let step = -1;
  let shown = "";
  let slipAt = 0;
  let counting = false;
  let over = 0;
  let from = 0;
  let bitten = false;
  let leaving = false;
  let cells: [number, number, number, number][] = [];
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    // szándékosan szaggatott, másodpercenként 18 kép
    const n = Math.floor((now - start) / 55);
    if (n === step) return;
    step = n;
    const t = (now - start) / 1000;
    pen.clearRect(0, 0, W, H);

    if (o.intro && t < INTRO) {
      // a háttér csíkokban sötétedik el
      const dark = Math.min(1, t / 0.7);
      pen.fillStyle = NIGHT;
      for (let y = 0; y < H; y += 4) {
        const own = (((y / 4) * 7) % 11) / 11;
        if (dark > own * 0.9) pen.fillRect(0, y, W, 4);
      }
      if (t > 0.25 && t < 1.1 && n % 3 === 0) {
        pen.fillStyle = "#2c2b29";
        for (let i = 0; i < 4; i++) pen.fillRect(0, ((n * 37 + i * 61) * 3) % H, W, 2 + (i % 3));
      }
      const open = Number(MOUTH[Math.floor(t / 0.055)] ?? 0) / 9;
      const full = Math.min(H / 41, W / (WIDTH + 3));
      const near = Math.min(1, t / GULP);
      let s = full * (0.2 + 0.72 * near ** 1.25);
      let gap = Math.round(open * 6);
      let depth = 0;
      let cx = W / 2 + Math.round(Math.sin(t * 5.2) * 5 * (1 - near * 0.5));
      let cy = H * (0.5 + 0.12 * near) - Math.round(open * 3);
      if (t > GULP) {
        // egyenletesen gyorsulva megyünk át a fogak között a torokba
        const g = Math.min(1, (t - GULP) / (INSIDE - GULP));
        gap = Math.round(6 + 15 * Math.min(1, g * 2.6));
        const reach = 1.3 * Math.max(W / ((WIDTH - 12) * s), H / (21 * s));
        s *= reach ** (g * g * (3 - 2 * g));
        cx = W / 2;
        cy = H * (0.62 - 0.12 * Math.min(1, g * 1.6));
        depth = g * 2.4;
      }
      if (t < INSIDE) return skull(cx, cy, s, gap, depth);
      // bent vagyunk: mögöttünk lejjebb ereszkednek a fogak
      const e = (t - INSIDE) / (INTRO - INSIDE);
      throat(W / 2, H / 2, W, H, 2.4 + (t - INSIDE));
      jaws(H * 0.13 * e, H * 0.13 * e);
      return;
    }

    if (!counting) {
      counting = true;
      from = now;
      o.onCount();
    }
    const left = Math.max(0, Math.ceil((o.until - now) / 1000));
    const size = Math.max(2, Math.floor(Math.min(W / 32, H / 20)));
    if (left > 0) {
      const value = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
      if (value !== shown) {
        shown = value;
        slipAt = n;
        if (o.audio && left <= 10) blip(o.audio, left <= 3 ? 880 : 440);
      }
      const fresh = n - slipAt;
      const c = (now - from) / 1000;
      throat(W / 2, H / 2, W, H, 2.4 + INTRO - INSIDE + c);
      // a torok mélyéről bukkan elő, és másodpercenként összerándul körülötte a száj
      const near = o.intro ? Math.min(1, c / 0.8) : 1;
      text(
        value,
        H * 0.5,
        Math.max(1, Math.round(size * near ** 1.5)),
        fresh < 2 ? 1 + ((left * 3) % 5) : -1,
      );
      const beat = fresh < 4 ? [3, 5, 3, 1][fresh]! : 0;
      jaws(H * 0.13 + beat, H * 0.13 + beat);
      return;
    }

    // letelt: a fogak összecsapódnak, szétnyílnak, és a kilenc alsó fogból rublika lesz
    if (!over) {
      over = now;
      o.onBite();
      cells = o.cells().map((c) => [c.left / px, c.top / px, c.width / px, c.height / px]);
    }
    const c = (now - over) / 1000;
    const meet = cells[0] ? cells[0][1] + cells[0][3] * 0.2 : H * 0.6;
    if (c < OPEN) {
      const q = Math.min(1, c / BITE) ** 2;
      const hit = c >= BITE && c < BITE + 0.12 ? (n % 2 ? 2 : -2) : 0;
      pen.fillStyle = NIGHT;
      pen.fillRect(0, 0, W, H);
      if (q < 1) throat(W / 2, H / 2, W, H, 0);
      jaws(H * 0.13 + (meet - H * 0.13) * q + hit, H * 0.13 + (H - meet - H * 0.13) * q - hit);
      if (q >= 1 && !bitten) {
        bitten = true;
        if (o.audio) crunch(o.audio);
      }
      return;
    }
    if (!leaving) {
      leaving = true;
      o.onExit();
    }
    const q = Math.min(1, (c - OPEN) / (LAND - OPEN));
    const e = q * q * (3 - 2 * q);
    const rest = H - meet;
    const { long, w } = jaws(meet * (1 - e * 1.15), rest * (1 - e * 1.4), false);
    const fade = Math.max(0, (c - LAND) / (EXIT - LAND));
    for (let i = 0; i < TEETH; i++) {
      const to = cells[i] ?? [i * w, H + 9, w, long];
      const mix = (a: number, b: number) => Math.round(a + (b - a) * e);
      const [x, y, tw, th] = [
        mix(i * w, to[0]),
        mix(meet, to[1]),
        mix(w - 1, to[2]),
        mix(long, to[3]),
      ];
      if (!fade) {
        tooth(x, y, tw, th, false);
        continue;
      }
      // a fog csíkonként kiürül, csak a rublika kerete marad
      for (let j = 0; j < th; j += 2) {
        if (((j * 7 + i * 5) % 17) / 17 < fade * 1.15) continue;
        pen.fillStyle = (j + i) % 3 ? TONE["W"]! : TONE["L"]!;
        const cut = Math.round(tw * fade * 0.5 * (((j * 5 + i) % 7) / 7));
        pen.fillRect(x + cut, y + j, tw - cut * 2, Math.min(2, th - j));
      }
    }
    if (c >= EXIT) {
      cancelAnimationFrame(raf);
      o.onEnd();
    }
  };
  raf = requestAnimationFrame(frame);
  return {
    dispose() {
      cancelAnimationFrame(raf);
      removeEventListener("resize", resize);
      mute();
    },
  };
}
