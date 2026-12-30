import { useEffect, useRef, useState } from "react";

/** A kártya élő képe. Amíg a 3D betölt, vagy ha nem elérhető, az álló kép látszik. */
export function LivePic({ ids, seed }: { ids: [string, string, string]; seed: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [main, near, far] = ids;

  useEffect(() => {
    let live = true;
    let remove: (() => void) | undefined;
    import("./cards")
      .then(({ cards }) => {
        if (live && canvas.current)
          remove = cards().add(canvas.current, [main, near, far], seed, () => setReady(true));
      })
      .catch((err) => console.error("[kozpont] 3D", err));
    return () => {
      live = false;
      remove?.();
    };
  }, [main, near, far, seed]);

  return (
    <span className={ready ? "hub-pic ready" : "hub-pic"}>
      <img src={`hub/${main}.webp`} alt="" width={200} height={200} />
      <canvas ref={canvas} aria-hidden="true" />
    </span>
  );
}
