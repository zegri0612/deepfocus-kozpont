declare module "gifenc/dist/gifenc.esm.js" {
  type Palette = number[][];
  export function GIFEncoder(): {
    writeFrame(index: Uint8Array, w: number, h: number, opts: object): void;
    finish(): void;
    bytes(): Uint8Array;
  };
  export function quantize(rgba: Uint8Array, max: number, opts?: object): Palette;
  export function applyPalette(rgba: Uint8Array, palette: Palette, format?: string): Uint8Array;
  export function snapColorsToPalette(palette: Palette, known: Palette, threshold?: number): void;
}
