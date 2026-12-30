import { useEffect, useRef, useState } from "react";
import type { Stage } from "./stage";

/** A 3D-s jelenet React-burka; a three.js csak itt, igény szerint töltődik be. */
export function StageView({ ids, index }: { ids: string[]; index: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    let made: Stage | null = null;
    let ro: ResizeObserver | null = null;
    import("./stage")
      .then(({ createStage }) => {
        const el = canvas.current;
        if (!live || !el) return;
        made = createStage(el, matchMedia("(prefers-reduced-motion: reduce)").matches);
        ro = new ResizeObserver(() => made?.resize());
        ro.observe(el);
        setStage(made);
      })
      .catch((err) => {
        console.error("[kozpont] 3D", err);
        if (live) setFailed(true);
      });
    return () => {
      live = false;
      ro?.disconnect();
      made?.dispose();
    };
  }, []);

  useEffect(() => {
    stage?.show(ids, index);
  }, [stage, ids, index]);

  return failed ? (
    <img className="hub-fallback" src={`hub/${ids[index]}.webp`} alt="" />
  ) : (
    <canvas ref={canvas} aria-hidden="true" />
  );
}
