/** Halk visszajelző hangok a Műteremhez. A böngésző csak kattintás után enged hangot. */
let ctx: AudioContext | null = null;
const KEY = "df-hang";
export const muted = () => {
  try {
    return localStorage.getItem(KEY) === "ki";
  } catch {
    return false;
  }
};
export const setMuted = (off: boolean) => {
  try {
    localStorage.setItem(KEY, off ? "ki" : "be");
  } catch {
    // privát ablakban nem jegyezzük meg
  }
};
function tone(from: number, length: number, volume: number, delay = 0, to = from) {
  if (muted()) return;
  ctx ??= new AudioContext();
  void ctx.resume();
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const v = ctx.createGain();
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + length);
  v.gain.setValueAtTime(0, t);
  v.gain.linearRampToValueAtTime(volume, t + 0.008);
  v.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(v).connect(ctx.destination);
  o.start(t);
  o.stop(t + length + 0.02);
}
export const sound = {
  move: () => {
    tone(1900, 0.03, 0.03);
    tone(1300, 0.04, 0.03, 0.07);
  },
  done: () => [523, 784, 1175].forEach((f, i) => tone(f, 0.7, 0.045, i * 0.09)),
  drop: () => tone(330, 0.4, 0.045, 0, 165),
};
