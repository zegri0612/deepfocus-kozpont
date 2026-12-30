/**
 * A rublikák átalakulása a logó betűivé. Minden rublika vízszintes sávokra esik szét:
 * a sáv előbb a keretet és a számot mutatja, aztán teli csíkká ugrik, végül a betű
 * ugyanazon sorára húzódik össze. Semmi nem lép ki a saját rublikájából.
 */
export type Letter = readonly [x: number, width: number];

const BANDS = 30;
const LENGTH = 980;
const STAGGER = 58;
export const MORPH_MS = LENGTH + STAGGER * 8;

const LOGO = { w: 920.04, h: 103.9 };
const hash = (a: number, b: number, c: number) => {
  const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return x - Math.floor(x);
};
const easeOut = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 4;

/** A logó képként, rögzített mérettel, hogy minden böngésző élesen rajzolja. */
export async function loadLogo(url: string): Promise<HTMLImageElement> {
  const image = (src: string) =>
    new Promise<HTMLImageElement>((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = no;
      i.src = src;
    });
  try {
    const text = await (await fetch(url)).text();
    const sized = text.replace("<svg ", `<svg width="${LOGO.w * 2}" height="${LOGO.h * 2}" `);
    return await image(`data:image/svg+xml,${encodeURIComponent(sized)}`);
  } catch {
    return image(url);
  }
}

type Cell = {
  x: number;
  box: HTMLCanvasElement;
  glyph: HTMLCanvasElement;
  color: string;
  /** a betű bal és jobb széle sávonként, vagy null, ahol nincs betű */
  spans: ([number, number] | null)[];
};

export function morph(
  canvas: HTMLCanvasElement,
  cells: HTMLElement[],
  letters: readonly Letter[],
  logo: HTMLImageElement,
): Promise<void> {
  const area = canvas.getBoundingClientRect();
  const pr = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(area.width * pr);
  canvas.height = Math.round(area.height * pr);
  const pen = canvas.getContext("2d")!;
  const first = cells[0]!.getBoundingClientRect();
  const W = Math.round(first.width * pr);
  const H = Math.round(first.height * pr);
  const style = getComputedStyle(cells[0]!.querySelector("b")!);
  const font = `600 ${parseFloat(style.fontSize) * pr}px ${style.fontFamily}`;
  const edge = (j: number) => Math.round((j * H) / BANDS);
  const layer = () => {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    return c;
  };

  const list: Cell[] = cells.map((el, i) => {
    const glyph = layer();
    const at = el.getBoundingClientRect();
    const g = el.querySelector(".hub-glyph")!.getBoundingClientRect();
    const unit = (g.width / letters[i]![1]) * pr;
    const gx = (g.left - at.left) * pr;
    const p = glyph.getContext("2d", { willReadFrequently: true })!;
    p.beginPath();
    p.rect(gx - 1, 0, letters[i]![1] * unit + 2, H);
    p.clip();
    p.drawImage(
      logo,
      gx - letters[i]![0] * unit,
      (g.top - at.top) * pr,
      LOGO.w * unit,
      LOGO.h * unit,
    );
    const px = p.getImageData(0, 0, W, H).data;
    let color = "#fff";
    const spans = Array.from({ length: BANDS }, (_, j): [number, number] | null => {
      const y = Math.min(H - 1, Math.round((edge(j) + edge(j + 1)) / 2));
      let l = -1;
      let r = -1;
      for (let x = 0; x < W; x++) {
        const o = (y * W + x) * 4;
        if (px[o + 3]! < 200) continue;
        if (l < 0) color = `rgb(${px[o]} ${px[o + 1]} ${px[o + 2]})`;
        if (l < 0) l = x;
        r = x + 1;
      }
      return l < 0 ? null : [l, r];
    });
    return { x: Math.round((at.left - area.left) * pr), box: layer(), glyph, color, spans };
  });

  const paintBox = (c: Cell, digit: number) => {
    const p = c.box.getContext("2d")!;
    p.clearRect(0, 0, W, H);
    p.fillStyle = "rgb(20 20 20 / 0.72)";
    p.fillRect(0, 0, W, H);
    p.strokeStyle = "#fff";
    p.lineWidth = Math.max(1, pr);
    p.strokeRect(p.lineWidth / 2, p.lineWidth / 2, W - p.lineWidth, H - p.lineWidth);
    p.fillStyle = "#fff";
    p.font = font;
    p.textAlign = "center";
    p.textBaseline = "alphabetic";
    const m = p.measureText("0");
    p.fillText(
      String(digit),
      W / 2,
      H / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
    );
  };

  const draw = (c: Cell, i: number, ms: number) => {
    const t = ms / LENGTH;
    const beat = Math.floor(ms / 48);
    if (t < 0.62) paintBox(c, Math.floor(hash(i, beat, 5) * 10));
    pen.save();
    pen.beginPath();
    pen.rect(c.x, 0, W, H);
    pen.clip();
    // egyszerre több egymás alatti sáv csúszik el, minden ütemben máshol
    const chunk = 2 + Math.floor(hash(i, beat, 1) * 5);
    for (let j = 0; j < BANDS; j++) {
      const y = edge(j);
      const h = edge(j + 1) - y;
      const slip = hash(i, Math.floor(j / chunk), beat);
      const turn = 0.2 + 0.36 * (0.55 * hash(i, Math.floor(j / 3), 9) + 0.45 * hash(i, j, 3));
      if (t < turn) {
        const power = Math.min(1, t / 0.2);
        const off =
          slip > 1 - 0.55 * power ? (hash(i, j - (j % chunk), beat + 7) - 0.5) * W * 0.42 : 0;
        pen.drawImage(c.box, 0, y, W, h, c.x + off * power, y, W, h);
        continue;
      }
      const q = easeOut((t - turn) / 0.3);
      const span = c.spans[j];
      if (q < 0.94) {
        const l = span ? span[0] * q : (W / 2) * q;
        const r = span ? W + (span[1] - W) * q : W - (W / 2) * q;
        pen.fillStyle = c.color;
        pen.fillRect(c.x + l, y, r - l, h);
        continue;
      }
      const settle = Math.max(0, 1 - (t - turn - 0.15) / 0.3);
      const off = slip > 0.8 ? (hash(i, j - (j % chunk), beat + 3) - 0.5) * W * 0.16 * settle : 0;
      pen.drawImage(c.glyph, 0, y, W, h, c.x + off, y, W, h);
    }
    pen.restore();
  };

  return new Promise((done) => {
    const start = performance.now();
    const frame = (now: number) => {
      const t = Math.max(0, now - start);
      pen.clearRect(0, 0, canvas.width, canvas.height);
      list.forEach((c, i) => draw(c, i, Math.min(LENGTH, Math.max(0, t - i * STAGGER))));
      if (t < MORPH_MS) requestAnimationFrame(frame);
      else done();
    };
    frame(start);
  });
}
