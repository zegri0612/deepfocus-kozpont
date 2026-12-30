import { useEffect, useRef, useState } from "react";
import { fileOf, H, makeGif, play, W, type Poster } from "../poster/poster";
import type { Offer } from "./work";

/** A levél képe, ahogy a cég látni fogja. A címe a levél tárgya, ezért ha az változik, a kép is. */
export function PosterView({ title, name, offer }: { title: string; name: string; offer: Offer }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const poster = useRef<Poster>({ title, file: "" });
  poster.current = { title: title.trim() || name, file: fileOf(name, offer), agency: offer === "partner" };
  const [state, setState] = useState<"var" | "kesz" | "dolgozik" | "hiba">("var");
  useEffect(() => {
    let stop = () => {};
    let live = true;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    play(canvas.current!, () => poster.current, still).then(
      (end) => {
        if (!live) return end();
        stop = end;
        setState("kesz");
      },
      () => live && setState("hiba"),
    );
    return () => {
      live = false;
      stop();
    };
  }, []);
  const save = async () => {
    setState("dolgozik");
    try {
      const url = URL.createObjectURL(await makeGif(poster.current));
      const a = document.createElement("a");
      a.href = url;
      a.download = `DEEPFOCUS ${name}.gif`.replace(/[^\p{L}\p{N} ._-]/gu, "");
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setState("kesz");
    } catch {
      setState("hiba");
    }
  };
  return (
    <div className="st-poster">
      <canvas ref={canvas} width={W} height={H} role="img" aria-label={`A levél képe. A cég kockáján ez áll: ${title}`} />
      <div className="st-btns">
        <button className="main" disabled={state !== "kesz"} onClick={() => void save()}>
          {state === "dolgozik" ? "Készül, pár másodperc" : "Kép letöltése"}
        </button>
      </div>
      <p className="st-why" role={state === "hiba" ? "alert" : undefined}>
        {state === "hiba"
          ? "A kép most nem készült el. Frissítsd az oldalt, és próbáld újra."
          : "Húzd be a levélbe, az első bekezdés után. A címe a levél tárgya."}
      </p>
    </div>
  );
}
