import { useEffect, useRef, useState } from "react";
import { drawFrame, FRAME_H, FRAME_W } from "../poster/poster";
import type { HubFrame } from "../lib/hub/types";

/** Az első képkocka: a film nyitóképe leírva, letölthető képként. */
export function FrameView({ frame, name }: { frame: HubFrame; name: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"var" | "kesz" | "hiba">("var");
  useEffect(() => {
    const file = `${name.toLocaleLowerCase("hu").replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_|_$/g, "")}_01.mov`;
    drawFrame(canvas.current!, { scene: frame.scene, file, ...(frame.sound ? { sound: frame.sound } : {}) }).then(
      () => setState("kesz"),
      () => setState("hiba"),
    );
  }, [frame, name]);
  const save = () =>
    canvas.current!.toBlob((b) => {
      if (!b) return setState("hiba");
      const url = URL.createObjectURL(b);
      const a = document.createElement("a");
      a.href = url;
      a.download = `DEEPFOCUS elso kep ${name}.png`.replace(/[^\p{L}\p{N} ._-]/gu, "");
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    }, "image/png");
  return (
    <div className="st-frame">
      <canvas ref={canvas} width={FRAME_W} height={FRAME_H} role="img" aria-label={`Az első kép: ${frame.scene}`} />
      <div className="st-btns">
        <button disabled={state !== "kesz"} onClick={save}>
          Képkocka letöltése
        </button>
      </div>
      <p className="st-why" role={state === "hiba" ? "alert" : undefined}>
        {state === "hiba" ? "A kép most nem készült el. Frissítsd az oldalt." : (frame.why ?? "A második levél mellé való.")}
      </p>
    </div>
  );
}
