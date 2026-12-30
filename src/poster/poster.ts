import logoUrl from "../deepfocus-logo.svg";

/**
 * A levél képe: négy felragasztott munka (reklám, short, AI, weboldal), és mellettük a cég üres kockája.
 * Sablon a négy munka és az elrendezés; cégenként csak a cím és a fájlnév más.
 */
export type Poster = { title: string; file: string; /** ügynökségnek készül: weboldal nélkül, mert azt lehet, hogy ők is árulnak */ agency?: boolean };

/** Fájlnév a cég kockája alá: `brillancy.mov`, weboldal-ajánlatnál `brillancy.html`. */
export function fileOf(name: string, offer: "video" | "web" | "partner"): string {
  const words = name.toLocaleLowerCase("hu").replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ");
  while (words.length > 1 && [...words.join("_")].length > 28) words.pop();
  return `${words.join("_")}.${offer === "web" ? "html" : "mov"}`;
}

export const W = 560;
export const H = 800;
export const FRAMES = 58;
export const DELAY = 125;
const SCALE = 1.15;
const BG = "#141414";
const PAPER = "#f3f1ec";
const PINK = "#ff7fca";

/** Melyik kocka mikor látszik. A short végig megy, a kávés film elölről indul, a weboldal után jön az AI-jelenet. */
const run = (from: number, length: number, rest: number, last = rest) => (n: number) =>
  n < from ? rest : n < from + length ? n - from : last;
const STRIPS = {
  r: run(0, 49, 0, 48),
  s: (n: number) => n,
  w: run(5, 8, 7),
  a: run(15, 36, 17, 35),
};
type Strip = keyof typeof STRIPS;
const COUNT: Record<Strip, number> = { r: 49, s: FRAMES, a: 36, w: 8 };

type Card = { strip: Strip; label: string; x: number; y: number; w: number; h: number; turn: number; tape?: [number, number, number]; note?: string };
const CARDS: Card[] = [
  { strip: "r", label: "reklám.mov", x: 24, y: 30, w: 306, h: 172, turn: -2.2, tape: [6, -8, -36] },
  { strip: "w", label: "weboldal.html", x: 402, y: 302, w: 124, h: 206, turn: -2.4 },
  { strip: "a", label: "ai.mov", x: 44, y: 262, w: 296, h: 195, turn: 1.6, note: "AI-VAL KÉSZÜLT" },
  { strip: "s", label: "short.mov", x: 372, y: 22, w: 142, h: 233, turn: 2.3 },
];
/** Weboldal nélkül a short lesz nagyobb, és középre kerül a jobb oldalon. */
const AGENCY_CARDS: Card[] = CARDS.filter((k) => k.strip !== "w").map((k) =>
  k.strip === "s" ? { ...k, x: 360, y: 92, w: 166, h: 272 } : k,
);

/**
 * A kockák ügyfélanyagok, ez a tároló viszont nyilvános: egyetlen titkosított fájlban vannak, a kulcsot
 * a zárt rész adja belépés után. Kulcs nélkül (privát mintaoldal) a kockák külön fájlokból jönnek.
 */
let filmKey = "";
export const unlockFilm = (key: string | undefined) => void (filmKey = key ?? "");
const single = (k: Strip, i: number) => image(`film/${k}${String(i).padStart(2, "0")}.jpg`);
async function openPack() {
  const bytes = Uint8Array.from(atob(filmKey), (c) => c.charCodeAt(0));
  const [key, pack] = await Promise.all([
    crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["decrypt"]),
    fetch("film.bin").then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("nem töltődött be: film.bin")))),
  ]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: pack.slice(0, 12) }, key, pack.slice(12));
  const size = new DataView(plain).getUint32(0);
  const index: Record<string, [number, number]> = JSON.parse(new TextDecoder().decode(plain.slice(4, 4 + size)));
  return async (k: Strip, i: number) => {
    const [at, length] = index[`${k}${String(i).padStart(2, "0")}`]!;
    const url = URL.createObjectURL(new Blob([plain.slice(4 + size + at, 4 + size + at + length)], { type: "image/jpeg" }));
    return image(url).finally(() => URL.revokeObjectURL(url));
  };
}

const image = (src: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const i = new Image();
    i.onload = () => done(i);
    i.onerror = () => fail(new Error(`nem töltődött be: ${src}`));
    i.src = src;
  });
type Film = { strips: Record<Strip, HTMLImageElement[]>; logo: HTMLImageElement };
let film: Promise<Film> | null = null;
/** A kockák közösek, ezért csak egyszer töltjük be őket. */
const loadFilm = () =>
  (film ??= (async () => {
    const strips = {} as Film["strips"];
    const frame = filmKey ? await openPack() : single;
    const fonts = ["600 20px 'Roboto Mono'", "400 15px Inter", "500 11px Inter"].map((f) => document.fonts.load(f, "aőű"));
    await Promise.all([
      ...fonts,
      ...(Object.keys(COUNT) as Strip[]).map(async (k) => {
        strips[k] = await Promise.all(
          Array.from({ length: COUNT[k] }, (_, i) => frame(k, i)),
        );
      }),
    ]);
    return { strips, logo: await image(logoUrl) };
  })().catch((e) => {
    film = null;
    throw e;
  }));

/** Tépett végű szalag. A magja rögzített, így minden kockán ugyanaz. */
function tape(c: CanvasRenderingContext2D, w: number, h: number, seed: number) {
  let s = seed * 9301 + 7;
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const end = (x: number, dir: number) => {
    const n = Math.round(h / 3.2);
    let d = 0;
    return Array.from({ length: n + 1 }, (_, i): [number, number] => {
      d = Math.max(0, Math.min(7, d + (r() - 0.5) * 6));
      return [x + dir * d, (h * i) / n];
    });
  };
  c.fillStyle = PINK;
  c.beginPath();
  [...end(w - 8, 1), ...end(8, -1).reverse()].forEach(([x, y]) => c.lineTo(x, y));
  c.fill();
}
/** Roboto Mono szűkített betűközzel. Kézzel lépünk, mert nem minden böngésző ismeri a vászon betűközét. */
function mono(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string) {
  c.font = `600 ${size}px "Roboto Mono", monospace`;
  c.fillStyle = color;
  const step = size * 0.555;
  [...text].forEach((ch, i) => c.fillText(ch, x + i * step, y));
  return [...text].length * step;
}
function at(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, turn: number, draw: () => void) {
  c.save();
  c.translate(x + w / 2, y + h / 2);
  c.rotate((turn * Math.PI) / 180);
  c.translate(-w / 2, -h / 2);
  draw();
  c.restore();
}
function paper(c: CanvasRenderingContext2D, w: number, h: number) {
  c.save();
  c.shadowColor = "rgba(0,0,0,.55)";
  c.shadowBlur = 26 * SCALE;
  c.shadowOffsetY = 11 * SCALE;
  c.fillStyle = PAPER;
  c.fillRect(0, 0, w, h);
  c.restore();
}

/** Legfeljebb három sor. Minden tördelést megnéz, és a legszebbet választja: névelő nem marad a sor végén. */
export function breakTitle(title: string, width: number, max: number): { size: number; lines: string[] } {
  const words = title.trim().split(/\s+/);
  const n = words.length;
  let best = { cost: Infinity, size: 20, lines: [title] };
  for (let i = 1; i <= n; i++)
    for (let j = i; j <= n; j++) {
      const lines = [words.slice(0, i), words.slice(i, j), words.slice(j)].filter((l) => l.length).map((l) => l.join(" "));
      const longest = Math.max(...lines.map((l) => [...l].length));
      const size = Math.min(max, Math.floor(width / (longest * 0.555)));
      if (size < 16) continue;
      const loose = lines.slice(0, -1).filter((l) => /(^| )(az?|egy|és|de|ha)$/i.test(l)).length;
      const ragged = lines.reduce((sum, l) => sum + ((longest - [...l].length) / longest) ** 2, 0);
      const comma = lines.filter((l) => /, /.test(l)).length;
      const cost = (max - size) * 1.1 + loose * 9 + comma * 3 + ragged * 2 + (lines.length === 1 ? 1 : 0);
      if (cost < best.cost) best = { cost, size, lines };
    }
  return { size: best.size, lines: best.lines };
}

const PAD = 9;
const FOOT = 32;
function draw(c: CanvasRenderingContext2D, f: Film, p: Poster, n: number) {
  c.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  c.textBaseline = "alphabetic";
  c.imageSmoothingQuality = "high";
  c.fillStyle = BG;
  c.fillRect(0, 0, W, H);
  for (const k of p.agency ? AGENCY_CARDS : CARDS) {
    const w = k.w + 2 * PAD;
    const h = k.h + PAD + FOOT;
    at(c, k.x, k.y, w, h, k.turn, () => {
      paper(c, w, h);
      const img = f.strips[k.strip][STRIPS[k.strip](n)]!;
      // A kép kitölti a keretet, a felesleg oldalt vagy alul marad le.
      const s = Math.max(k.w / img.width, k.h / img.height);
      const sw = k.w / s;
      const sh = k.h / s;
      c.drawImage(img, (img.width - sw) / 2, k.strip === "w" ? 0 : (img.height - sh) / 2, sw, sh, PAD, PAD, k.w, k.h);
      if (k.note) {
        c.font = "500 11.5px Inter, sans-serif";
        const nw = c.measureText(k.note).width + 14;
        c.fillStyle = "rgba(20,20,20,.82)";
        c.fillRect(PAD + k.w - nw - 7, PAD + k.h - 27, nw, 20);
        c.fillStyle = "#fff";
        c.fillText(k.note, PAD + k.w - nw, PAD + k.h - 13);
      }
      mono(c, k.label, PAD + 1, PAD + k.h + 22, 16.5, BG);
      if (k.tape) at(c, k.tape[0] - 26, k.tape[1] - 4, 86, 24, k.tape[2], () => tape(c, 86, 24, 3));
    });
  }
  const w = 370;
  const h = 222;
  at(c, 24, 510, w, h, -1.3, () => {
    paper(c, w, h);
    c.fillStyle = "#1c1c1c";
    c.fillRect(12, 12, w - 24, h - 12 - 36);
    const { size, lines } = breakTitle(p.title, w - 24 - 38, 36);
    lines.forEach((l, i) => mono(c, l, 31, 54 + size * 0.62 + i * size * 1.06, size, "#fff"));
    mono(c, p.file, 13, h - 12, 16.5, BG);
  });
  at(c, 38, 490, 280, 38, -1.8, () => {
    tape(c, 280, 38, 5);
    if (p.agency) mono(c, "Az Önök neve alatt is.", 18, 25.5, 20, BG);
    else mono(c, "A következő az Önöké.", 24, 25.5, 20, BG);
  });
  const lh = 20;
  c.drawImage(f.logo, 26, H - 24 - lh, (f.logo.width / f.logo.height) * lh, lh);
  c.font = "400 15px Inter, sans-serif";
  c.fillStyle = "#d8d8d8";
  c.textAlign = "right";
  c.fillText("deepfocus.hu", W - 26, H - 28);
  c.textAlign = "left";
}

/** Az élő kép a központban. A visszaadott függvény leállítja. */
export async function play(canvas: HTMLCanvasElement, p: () => Poster, still: boolean): Promise<() => void> {
  const f = await loadFilm();
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const c = canvas.getContext("2d")!;
  let n = 0;
  const step = () => draw(c, f, p(), still ? 0 : n++ % FRAMES);
  step();
  const id = window.setInterval(step, DELAY);
  return () => clearInterval(id);
}

/**
 * A letölthető mozgókép. Az első kocka önmagában is kész, mert van levelező, amelyik csak azt mutatja.
 * Minden kocka saját színskálát kap, és csak azokat a képpontokat írja át, amelyek tényleg változtak.
 */
export async function makeGif(p: Poster): Promise<Blob> {
  const [{ GIFEncoder, quantize, applyPalette, snapColorsToPalette }, f] = await Promise.all([
    import("gifenc/dist/gifenc.esm.js"),
    loadFilm(),
  ]);
  const canvas = document.createElement("canvas");
  const w = (canvas.width = W * SCALE);
  const h = (canvas.height = H * SCALE);
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  const gif = GIFEncoder();
  /** az utoljára beírt eredeti szín, és ami belőle a képernyőn látszik */
  const src = new Uint8Array(w * h * 3);
  const seen = new Uint8Array(w * h * 3);
  for (let n = 0; n < FRAMES; n++) {
    draw(c, f, p, n);
    const px = c.getImageData(0, 0, w, h).data;
    const at: number[] = [];
    for (let i = 0, j = 0; i < px.length; i += 4, j += 3) {
      const far = (o: Uint8Array) =>
        Math.max(Math.abs(px[i]! - o[j]!), Math.abs(px[i + 1]! - o[j + 1]!), Math.abs(px[i + 2]! - o[j + 2]!));
      // A második kocka az első színhibáit is kijavítja.
      if (!n || far(src) > KEEP || (n === 1 && far(seen) > 7)) at.push(i);
    }
    const part = new Uint8Array(at.length * 4);
    at.forEach((i, k) => {
      // Finom, álló szemcse: e nélkül a lágy átmenetek csíkosak lennének.
      const j = i / 4;
      const d = GRAIN[(((j / w) | 0) & 3) * 4 + ((j % w) & 3)]!;
      const flat = FIXED.some((v) => v[0] === px[i] && v[1] === px[i + 1] && v[2] === px[i + 2]);
      for (let q = 0; q < 3; q++) part[k * 4 + q] = Math.max(0, Math.min(255, px[i + q]! + (flat ? 0 : d)));
      part[k * 4 + 3] = 255;
    });
    const size = n ? 255 : 256;
    const palette: number[][] = at.length ? quantize(part, size, { format: "rgb565" }) : [[0, 0, 0]];
    if (!n) snapColorsToPalette(palette, FIXED, 6);
    const pick = at.length ? applyPalette(part, palette, "rgb565") : new Uint8Array();
    const clear = palette.length;
    const out = new Uint8Array(w * h).fill(n ? clear : 0);
    at.forEach((i, k) => {
      const j = i / 4;
      out[j] = pick[k]!;
      src.set(px.subarray(i, i + 3), j * 3);
      seen.set(palette[pick[k]!]!, j * 3);
    });
    gif.writeFrame(out, w, h, {
      palette: n ? [...palette, [0, 0, 0]] : palette,
      ...(n ? { transparent: true, transparentIndex: clear } : { repeat: 0 }),
      delay: DELAY,
      dispose: 1,
    });
    // Készítés közben az oldal is éljen.
    await new Promise((r) => setTimeout(r));
  }
  gif.finish();
  return new Blob([gif.bytes() as BlobPart], { type: "image/gif" });
}

/** Ekkora színeltérés alatt a képpont marad, ami volt: a tömörítés zaja így nem hizlalja a fájlt. */
const KEEP = 9;
const GRAIN = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => ((v + 0.5) / 16 - 0.5) * 8);
/** Az arculat színei pontosan maradjanak. */
const FIXED = [
  [20, 20, 20],
  [28, 28, 28],
  [243, 241, 236],
  [255, 127, 202],
  [255, 255, 255],
];

/**
 * Az első képkocka: a filmötlet nyitóképe leírva, egy felragasztott papíron. Kódból rajzoljuk, nincs benne
 * kép a cégről és nincs AI-kép, ezért jelölni sem kell.
 */
export type Frame = { scene: string; sound?: string; file: string };
export const FRAME_W = 1200;
export const FRAME_H = 760;
export async function drawFrame(canvas: HTMLCanvasElement, f: Frame) {
  const [logo] = await Promise.all([
    image(logoUrl),
    document.fonts.load("600 40px 'Roboto Mono'", "aőű"),
    document.fonts.load("400 20px Inter", "aőű"),
  ]);
  canvas.width = FRAME_W;
  canvas.height = FRAME_H;
  const c = canvas.getContext("2d")!;
  c.textBaseline = "alphabetic";
  c.fillStyle = BG;
  c.fillRect(0, 0, FRAME_W, FRAME_H);
  const w = 1072;
  const h = 584;
  at(c, 64, 62, w, h, -0.7, () => {
    paper(c, w, h);
    const inner = { x: 20, y: 20, w: w - 40, h: h - 20 - 66 };
    c.fillStyle = "#1c1c1c";
    c.fillRect(inner.x, inner.y, inner.w, inner.h);
    const room = { w: inner.w - 104, h: inner.h - 96 - (f.sound ? 52 : 0) };
    let size = 50;
    let lines: string[] = [];
    for (; size >= 24; size -= 2) {
      const max = Math.floor(room.w / (size * 0.555));
      lines = [""];
      for (const word of f.scene.trim().split(/\s+/)) {
        const line = lines[lines.length - 1]!;
        if ([...line, ...word].length + 1 > max && line) lines.push(word);
        else lines[lines.length - 1] = line ? `${line} ${word}` : word;
      }
      if (lines.length * size * 1.22 <= room.h) break;
    }
    const top = inner.y + 60 + (room.h - lines.length * size * 1.22) / 2;
    lines.forEach((l, i) => mono(c, l, inner.x + 52, top + size * 0.8 + i * size * 1.22, size, "#fff"));
    if (f.sound) {
      c.font = "400 24px Inter, sans-serif";
      c.fillStyle = "#b4b4b4";
      c.fillText(`Hang: ${f.sound}`, inner.x + 52, inner.y + inner.h - 34, inner.w - 104);
    }
    mono(c, f.file, 22, h - 24, 27, BG);
  });
  at(c, 96, 38, 300, 54, -2.4, () => {
    tape(c, 300, 54, 5);
    mono(c, "Az első kép", 48, 36, 29, BG);
  });
  const lh = 28;
  c.drawImage(logo, 66, FRAME_H - 38 - lh, (logo.width / logo.height) * lh, lh);
  c.font = "400 21px Inter, sans-serif";
  c.fillStyle = "#d8d8d8";
  c.textAlign = "right";
  c.fillText("deepfocus.hu", FRAME_W - 66, FRAME_H - 44);
  c.textAlign = "left";
}
