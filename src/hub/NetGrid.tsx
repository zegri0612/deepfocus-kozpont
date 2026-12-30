import { useEffect, useRef, useState, type ReactNode } from "react";

export type Edge = [from: string, to: string];
type Box = { l: number; r: number; t: number; b: number; x: number; y: number };

/** A kártyák közti, folyamatosan futó hálózat. A vonalak a kártyák tényleges helyéből számolódnak. */
export function NetGrid({
  edges,
  layout,
  active,
  className,
  children,
}: {
  edges: Edge[];
  layout: "overview" | "station";
  active?: string | null;
  className: string;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [paths, setPaths] = useState<{ key: string; d: string; on: boolean }[]>([]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const draw = () => {
      const R = el.getBoundingClientRect();
      const box = (id: string): Box | null => {
        const r = el.querySelector(`[data-net="${id}"]`)?.getBoundingClientRect();
        if (!r) return null;
        const l = r.left - R.left;
        const t = r.top - R.top;
        return { l, r: l + r.width, t, b: t + r.height, x: l + r.width / 2, y: t + r.height / 2 };
      };
      setPaths(
        edges.flatMap(([from, to]) => {
          const a = box(from);
          const z = box(to);
          const d = a && z ? route(a, z, layout, from === "memoria") : "";
          return d ? [{ key: `${from}-${to}`, d, on: active === from || active === to }] : [];
        }),
      );
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => ro.disconnect();
  }, [edges, layout, active]);

  return (
    <div ref={root} className="hub-net">
      <svg aria-hidden="true">
        <defs>
          <marker
            id="hub-arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto"
          >
            <path d="M0 0L10 5L0 10z" />
          </marker>
        </defs>
        {paths.map((p) => (
          <g key={p.key} className={p.on ? "on" : undefined}>
            <path d={p.d} markerEnd="url(#hub-arrow)" />
            <path d={p.d} className="flow" />
          </g>
        ))}
      </svg>
      <div className={className}>{children}</div>
    </div>
  );
}

function route(a: Box, z: Box, layout: "overview" | "station", loop: boolean): string {
  const level = Math.abs(a.y - z.y) < 24;
  if (layout === "overview") {
    if (loop) return `M${a.l} ${a.y}H${a.l - 16}V${z.y}H${z.l}`;
    if (level) return a.x < z.x ? `M${a.r} ${a.y}H${z.l}` : `M${a.l} ${a.y}H${z.r}`;
    const h = (a.b + z.t) / 2;
    return `M${a.x} ${a.b}V${h}H${z.x}V${z.t}`;
  }
  if (z.l > a.r) {
    const h = (a.r + z.l) / 2;
    return `M${a.r} ${a.y}C${h} ${a.y} ${h} ${z.y} ${z.l} ${z.y}`;
  }
  if (Math.abs(a.x - z.x) < 20)
    return a.y < z.y ? `M${a.x} ${a.b}V${z.t}` : `M${a.x} ${a.t}V${z.b}`;
  return "";
}
