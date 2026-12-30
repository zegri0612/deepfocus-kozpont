import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import type { HubStation } from "../lib/hub/types";

/** Nyitókép: a kilenc állomás élő körben, mellette az, amelyik éppen elöl áll. */
export function Hero({
  order,
  stations,
  text,
  waiting,
  go,
  onWaiting,
}: {
  order: string[];
  stations: HubStation[];
  text: (id: string) => string;
  waiting: number;
  go: (id: string) => void;
  onWaiting: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [front, setFront] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    let stop: (() => void) | undefined;
    import("./ring")
      .then(({ createRing }) => {
        const el = canvas.current;
        if (!live || !el) return;
        const ring = createRing(
          el,
          order,
          matchMedia("(prefers-reduced-motion: reduce)").matches,
          (i) => {
            setFront(i);
            setReady(true);
          },
          go,
        );
        const ro = new ResizeObserver(ring.resize);
        ro.observe(el);
        stop = () => {
          ro.disconnect();
          ring.dispose();
        };
      })
      .catch((err) => console.error("[kozpont] 3D", err));
    return () => {
      live = false;
      stop?.();
    };
  }, [order, go]);

  const s = stations.find((x) => x.id === order[front])!;
  return (
    <section className={ready ? "hub-hero ready" : "hub-hero"}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="hub-hero-text">
        <h1>Minden eredményből új indulás lesz</h1>
        <button className="hub-now" key={s.id} onClick={() => go(s.id)}>
          <b>
            {s.name}
            <ArrowRight size={20} />
          </b>
          <span>{s.lead}</span>
          <span className="count">{text(s.id)}</span>
        </button>
        {waiting > 0 && (
          <button className="hub-btn main" onClick={onWaiting}>
            {waiting} anyag jóváhagyása
          </button>
        )}
      </div>
    </section>
  );
}
