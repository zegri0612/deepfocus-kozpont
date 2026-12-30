import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { goHash, useHash } from "../lib/hash";
import { unlockFilm } from "../poster/poster";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import logo from "../deepfocus-logo.svg";
import {
  hubChance,
  hubCompanyEvent,
  hubDecide,
  hubLoad,
  hubMarkSent,
  hubPick,
  hubSaveCompany,
  hubSignOut,
  hubScore,
  hubSiteLook,
  hubSocial,
} from "../lib/hub/functions";
import type { HubData, HubNetwork, HubNode, HubResult } from "../lib/hub/types";
import { NetGrid, type Edge } from "./NetGrid";
import { StageView } from "./StageView";
import { Gate, GateFrame } from "./Gate";
import { Hero } from "./Hero";
import { LivePic } from "./LivePic";
import { Chances } from "./Chances";
import { Knowledge } from "./Knowledge";
import { Companies } from "./Companies";
import { muted, setMuted } from "./sound";
import { Studio, type DeskActions } from "./Studio";
import { chanceTodo, day, health, iso, OFFER, OFFERS, runName, type Offer } from "./work";
import "./hub.css";

const ORDER = [
  "kutato",
  "stratega",
  "kreativ",
  "kozonseg",
  "megkereses",
  "partner",
  "fizetett",
  "memoria",
  "fogadas",
];
const FLOW: Edge[] = [
  ["kutato", "stratega"],
  ["stratega", "kreativ"],
  ["kreativ", "kozonseg"],
  ["kreativ", "megkereses"],
  ["kreativ", "partner"],
  ["kreativ", "fizetett"],
  ["kozonseg", "fogadas"],
  ["megkereses", "fogadas"],
  ["partner", "fogadas"],
  ["fizetett", "fogadas"],
  ["fogadas", "memoria"],
  ["memoria", "kutato"],
];
/** A nézetek: a napi munka, a három külön lista, az események és pályázatok, és a rendszer térképe. */
const VIEWS: [string, string][] = [
  ["", "Ma"],
  ["videok", OFFER.video],
  ["weboldalak", OFFER.web],
  ["ugynoksegek", OFFER.partner],
  ["lehetosegek", "Lehetőség"],
  ["tudas", "Tudás"],
  ["halozat", "Hálózat"],
];
/** A listák címe. A „video” és az „ugynokseg” a hálózat egy-egy alállomása, ezért más nevet kaptak. */
const LISTS: Record<string, Offer> = { videok: "video", weboldalak: "web", ugynoksegek: "partner" };
const listOf = (o: Offer) => Object.keys(LISTS).find((k) => LISTS[k] === o)!;
const LANE = "df_lista";
const savedLane = (): Offer => {
  try {
    const o = localStorage.getItem(LANE);
    return OFFERS.find((x) => x === o) ?? "video";
  } catch {
    return "video";
  }
};
const STATUS: Record<HubNode["status"], string> = {
  live: "Már működik",
  buildable: "Megépítésre vár",
  account: "Fiók vagy bekötés kell hozzá",
  legal: "Jogi ellenőrzés után indul",
};

/** A kártya szereplői: elöl a saját tárgya, életlenül előtte és mögötte két társa. */
const trio = (id: string, list: string[]): [string, string, string] => {
  const i = list.indexOf(id);
  const n = list.length;
  const near = list[(i + 1) % n]!;
  // A papírrepülő közelről csak egy fehér csík, helyette a csengő kerül előtérbe.
  return [id, near === "megkereses" ? "fogadas" : near, list[(i + n - 1) % n]!];
};

type View =
  | { phase: "checking" }
  | { phase: "locked" }
  | { phase: "error" }
  | { phase: "ready"; data: HubData };

export function Hub() {
  const [view, setView] = useState<View>({ phase: "checking" });
  const [notice, setNotice] = useState("");
  const load = hubLoad;
  const leave = hubSignOut;
  const decide = hubDecide;
  const markSent = hubMarkSent;
  const event = hubCompanyEvent;
  const save = hubSaveCompany;
  const social = hubSocial;
  const score = hubScore;
  const siteLook = hubSiteLook;

  const refresh = useCallback(
    async (hold?: Promise<void>) => {
      try {
        const r = await load();
        await hold;
        setView(
          r.ok
            ? { phase: "ready", data: r.data }
            : { phase: r.reason === "locked" ? "locked" : "error" },
        );
      } catch {
        setView({ phase: "error" });
      }
    },
    [load],
  );
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const actions = useMemo<DeskActions>(() => {
    const run = async (call: () => Promise<HubResult<object>>) => {
      setNotice("");
      try {
        const r = await call();
        if (!r.ok && r.reason === "error")
          setNotice(r.message ?? "Nem sikerült menteni. Próbáld újra.");
        await refresh();
        return r.ok;
      } catch {
        setNotice("Nem sikerült menteni. Próbáld újra.");
        return false;
      }
    };
    return {
      decide: (id, approve, body, subject) =>
        run(() => decide({ data: { id, approve, body, subject } })),
      sent: (id) => run(() => markSent({ data: { id } })),
      event: (id, kind, note) => run(() => event({ data: { id, kind, note } })),
      save: (form) => run(() => save({ data: form })),
      social: (id, videos) => run(() => social({ data: { id, videos } })),
      siteLook: (id, look) => run(() => siteLook({ data: { id, look } })),
      score: (id, points, note) => run(() => score({ data: { id, points, note } })),
      chance: (id, status, who, note) => run(() => hubChance({ data: { id, status, who, note } })),
      pick: (kind, key, picked, answer) =>
        run(() => hubPick({ data: { kind, key, picked, ...(answer ? { answer } : {}) } })),
    };
  }, [refresh, decide, markSent, event, save, social, score, siteLook]);

  if (view.phase === "ready")
    return (
      <Board
        data={view.data}
        actions={actions}
        notice={notice}
        onLeave={async () => {
          await leave();
          setView({ phase: "locked" });
        }}
      />
    );
  if (view.phase === "locked") return <Gate onOpen={refresh} />;
  if (view.phase === "error")
    return (
      <GateFrame>
        <div className="hub-form">
          <p role="alert">Most nem érem el a memóriát.</p>
          <button className="hub-btn main" onClick={() => void refresh()}>
            Újrapróbálom
          </button>
        </div>
      </GateFrame>
    );
  return (
    <div className="hub hub-wait">
      <Loader2 className="hub-spin" aria-label="Betöltés" />
    </div>
  );
}

function stationEdges(net: HubNetwork, nodes: HubNode[]): Edge[] {
  const out: Edge[] = [];
  for (const a of nodes)
    for (const z of nodes)
      if (
        a !== z &&
        a.output.some(
          (t) =>
            z.input.includes(t) ||
            z.input.some((i) => net.bridges[i]?.includes(t) && !a.output.includes(i)),
        )
      )
        out.push([a.id, z.id]);
  return out;
}

/** Oszlopok a munka sorrendje szerint: ami mástól kap anyagot, jobbra kerül. */
function columns(nodes: HubNode[], edges: Edge[]): HubNode[][] {
  const at = new Map(nodes.map((n, i) => [n.id, i]));
  const level = new Map(nodes.map((n) => [n.id, 0]));
  for (let k = 0; k < 3; k++)
    for (const [a, z] of edges)
      if (at.get(a)! < at.get(z)!) level.set(z, Math.max(level.get(z)!, level.get(a)! + 1));
  const cols: HubNode[][] = [];
  for (const n of nodes) (cols[level.get(n.id)!] ??= []).push(n);
  const filled = cols.filter(Boolean);
  if (filled.length > 1) return filled;
  const h = Math.ceil(nodes.length / 3);
  return [nodes.slice(0, h), nodes.slice(h, 2 * h), nodes.slice(2 * h)].filter((c) => c.length);
}

function live(id: string, data: HubData, size: number): { text: string; waiting?: boolean } {
  const c = data.counts;
  switch (id) {
    case "kutato":
      return { text: `${c.companies} cég a memóriában` };
    case "kreativ":
      return c.waiting
        ? { text: `${c.waiting} anyag rád vár`, waiting: true }
        : { text: "Nincs döntésre váró anyag" };
    case "megkereses":
      return { text: `${c.sent} megkeresés kiküldve` };
    case "fogadas":
      return { text: c.leads === null ? `${size} alállomás` : `${c.leads} ajánlatkérés eddig` };
    case "memoria":
      return { text: `${c.events} esemény, ${c.rules} szabály` };
    default:
      return { text: `${size} alállomás` };
  }
}

function Board({
  data,
  actions,
  notice,
  onLeave,
}: {
  data: HubData;
  actions: DeskActions;
  notice: string;
  onLeave: () => Promise<void>;
}) {
  const net = data.network;
  useEffect(() => unlockFilm(net.film), [net.film]);
  const [focus, setFocus] = useState<string | null>(null);
  const [silent, setSilent] = useState(muted);
  /** Videó, weboldal vagy ügynökség: a listák mindenhol külön látszanak, és a választást megjegyezzük. */
  const [lane, setLane] = useState<Offer>(savedLane);
  const choose = useCallback((o: Offer) => {
    setLane(o);
    try {
      localStorage.setItem(LANE, o);
    } catch {
      // privát ablakban csak erre a megnyitásra szól
    }
  }, []);
  const due = useMemo(() => chanceTodo(data.chances, iso(new Date())), [data.chances]);
  const broken = useMemo(() => health(data.runs, new Date()).filter((j) => j.bad), [data.runs]);
  const raw = useHash();
  const hash = raw === "cegek" ? listOf(lane) : raw;
  const go = useCallback(
    (to: string) => {
      goHash(to);
      window.scrollTo({ top: 0 });
    },
    [],
  );

  const menu = useRef<HTMLElement>(null);
  const node = net.nodes.find((n) => n.id === hash && n.station !== hash);
  const station = net.stations.find((s) => s.id === (node?.station ?? hash)) ?? null;
  const view = station ? "halozat" : (VIEWS.find(([id]) => id === hash)?.[0] ?? "");
  const nodes = useMemo(
    () => (station ? net.nodes.filter((n) => n.station === station.id) : []),
    [net, station],
  );
  const inner = useMemo(() => stationEdges(net, nodes), [net, nodes]);
  // Ahol az alállomások párhuzamosan dolgoznak, a háló magából az állomásból indul.
  const parallel = nodes.length > 0 && inner.length === 0;
  const edges = useMemo<Edge[]>(
    () => (parallel ? nodes.map((n) => [nodes[0]!.station, n.id]) : inner),
    [parallel, nodes, inner],
  );
  const cols = useMemo(
    () => (parallel ? [nodes] : columns(nodes, inner)),
    [parallel, nodes, inner],
  );
  const nodeIds = useMemo(() => nodes.map((n) => n.id), [nodes]);
  // Telefonon a menü sora húzható: a kiválasztott nézet mindig látszik benne.
  useEffect(() => {
    const el = menu.current;
    const on = el?.querySelector<HTMLElement>("[aria-current]");
    if (el && on) el.scrollTo({ left: on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2 });
  }, [view]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === "Escape" && station) go(node ? station.id : "halozat");
      if (!station || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
      const list = node ? nodeIds : ORDER;
      const i = list.indexOf(node?.id ?? station.id);
      go(list[(i + (e.key === "ArrowRight" ? 1 : list.length - 1)) % list.length]!);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [station, node, nodeIds, go]);

  return (
    <div className="hub">
      <header className="hub-top">
        <button onClick={() => go("")} aria-label="Mai teendők">
          <img src={logo} alt="DEEPFOCUS" />
        </button>
        <nav ref={menu}>
          {VIEWS.map(([id, label]) => (
            <button
              key={id}
              aria-current={id === view || undefined}
              onClick={() => {
                setFocus(null);
                if (LISTS[id]) choose(LISTS[id]);
                go(id);
              }}
            >
              {label}
              {id === "lehetosegek" && due.length > 0 && <i aria-label={`${due.length} teendő`}>{due.length}</i>}
              {id === "tudas" && broken.length > 0 && <i aria-label={`${broken.length} munka nincs rendben`}>{broken.length}</i>}
            </button>
          ))}
          <span className="hub-own">
            <button
              onClick={() => {
                setMuted(!silent);
                setSilent(!silent);
              }}
            >
              {silent ? "Hang be" : "Hang ki"}
            </button>
            <button onClick={() => void onLeave()}>Kilépés</button>
          </span>
        </nav>
      </header>

      {view === "" ? (
        <Studio
          data={data}
          actions={actions}
          focus={focus}
          notice={notice}
          lane={lane}
          onLane={choose}
          onCompanies={() => go(listOf(lane))}
          onDone={() => setFocus(null)}
          tip={due[0] ? { text: due[0].text, go: () => go("lehetosegek") } : null}
        />
      ) : view === "lehetosegek" ? (
        <Chances
          data={data}
          actions={actions}
          notice={notice}
          onOpen={(id, offer) => {
            setFocus(id);
            choose(offer);
            go("");
          }}
        />
      ) : view === "tudas" ? (
        <Knowledge
          data={data}
          actions={actions}
          notice={notice}
          go={go}
          onOpen={(id, offer) => {
            setFocus(id);
            choose(offer);
            go("");
          }}
        />
      ) : LISTS[view] ? (
        <Companies
          key={view}
          offer={LISTS[view]}
          data={data}
          actions={actions}
          notice={notice}
          onOpen={(id) => {
            setFocus(id);
            choose(LISTS[view]!);
            go("");
          }}
        />
      ) : station ? (
        <>
          <section className="hub-stage">
            <StageView
              ids={node ? nodeIds : ORDER}
              index={node ? nodeIds.indexOf(node.id) : ORDER.indexOf(station.id)}
            />
            <button className="hub-btn hub-back" onClick={() => go(node ? station.id : "halozat")}>
              <ArrowLeft size={17} />
              {node ? station.name : "Teljes hálózat"}
            </button>
            <div className="hub-panel" key={node?.id ?? station.id} aria-live="polite">
              {node ? (
                <>
                  <h1>{node.name}</h1>
                  <ol>
                    {node.steps.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                  <dl>
                    <div>
                      <dt>Kapja</dt>
                      <dd>{names(net, node.input)}</dd>
                    </div>
                    <div>
                      <dt>Továbbadja</dt>
                      <dd>{names(net, node.output)}</dd>
                    </div>
                    <div>
                      <dt>Indítja</dt>
                      <dd>{node.gate === "human" ? "Te hagyod jóvá" : "Magától fut"}</dd>
                    </div>
                    <div>
                      <dt>Mérjük</dt>
                      <dd>{node.metric}</dd>
                    </div>
                    <div>
                      <dt>Állapot</dt>
                      <dd>{STATUS[node.status]}</dd>
                    </div>
                  </dl>
                </>
              ) : (
                <>
                  <h1>{station.name}</h1>
                  <p>{station.lead}</p>
                  <p className="hub-live">{live(station.id, data, nodes.length).text}</p>
                </>
              )}
              <Pager
                list={node ? nodeIds : ORDER}
                current={node?.id ?? station.id}
                name={(id) =>
                  (net.nodes.find((n) => node && n.id === id) ??
                    net.stations.find((s) => s.id === id))!.name
                }
                go={go}
              />
            </div>
          </section>
          <section className="hub-wrap hub-subnet">
            <h2>{node ? `${station.name}: a hálózata` : "Ami mögötte fut"}</h2>
            <NetGrid edges={edges} layout="station" active={node?.id ?? null} className="hub-cols">
              {parallel && (
                <div>
                  <button
                    data-net={station.id}
                    className={node ? "hub-card" : "hub-card on"}
                    onClick={() => go(station.id)}
                  >
                    <LivePic ids={trio(station.id, ORDER)} seed={ORDER.indexOf(station.id)} />
                    <b>{station.name}</b>
                    <span>{station.lead}</span>
                  </button>
                </div>
              )}
              {cols.map((c) => (
                <div key={c[0]!.id}>
                  {c.map((n) => (
                    <button
                      key={n.id}
                      data-net={n.id}
                      className={n.id === node?.id ? "hub-card small on" : "hub-card small"}
                      aria-pressed={n.id === node?.id}
                      onClick={() => go(n.id)}
                    >
                      <LivePic ids={trio(n.id, nodeIds)} seed={nodeIds.indexOf(n.id)} />
                      <b>{n.name}</b>
                      <span>{n.steps[0]}</span>
                    </button>
                  ))}
                </div>
              ))}
            </NetGrid>
          </section>
        </>
      ) : (
        <>
          <Hero
            order={ORDER}
            stations={net.stations}
            text={(id) => live(id, data, net.nodes.filter((n) => n.station === id).length).text}
            waiting={data.counts.waiting}
            go={go}
            onWaiting={() => go("")}
          />
          <section className="hub-wrap hub-map">
            <NetGrid edges={FLOW} layout="overview" className="hub-grid">
              {ORDER.map((id) => {
                const s = net.stations.find((x) => x.id === id)!;
                const l = live(id, data, net.nodes.filter((n) => n.station === id).length);
                return (
                  <button
                    key={id}
                    data-net={id}
                    className={`hub-card at-${id}`}
                    onClick={() => go(id)}
                  >
                    <LivePic ids={trio(id, ORDER)} seed={ORDER.indexOf(id)} />
                    <b>{s.name}</b>
                    <span>{s.lead}</span>
                    <i className={l.waiting ? "wait" : undefined}>{l.text}</i>
                  </button>
                );
              })}
            </NetGrid>
            <Progress net={net} go={go} />
            {data.runs.length > 0 && (
              <>
                <h2 className="hub-runs">Legutóbbi munkák</h2>
                <ul className="hub-list">
                  {data.runs.map((r) => (
                    <li key={r.key}>
                      <div>
                        <b>{runName(r.key)}</b>
                        <span>{r.detail ?? ""}</span>
                      </div>
                      <em>
                        {day(r.startedAt)},{" "}
                        {r.status === "kesz" ? "kész" : r.status === "hiba" ? "hiba" : "fut"}
                      </em>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}

/** A térkép alatt: mi működik már, és a többi mire vár. A nevek a részhez visznek. */
function Progress({ net, go }: { net: HubNetwork; go: (id: string) => void }) {
  const at = (id: string) => ORDER.indexOf(id);
  const nodes = [...net.nodes].sort((a, b) => at(a.station) - at(b.station));
  const station = (id: string) => net.stations.find((s) => s.id === id)!.name;
  const of = (s: HubNode["status"]) => nodes.filter((n) => n.status === s);
  return (
    <section className="hub-progress">
      <h2>
        {nodes.length} részből {of("live").length} már működik
      </h2>
      <div className="hub-strip" aria-hidden="true">
        {nodes.map((n, i) => (
          <i
            key={n.id}
            className={nodes[i - 1] && nodes[i - 1]!.station !== n.station ? "first" : undefined}
            data-s={n.status}
          />
        ))}
      </div>
      <div className="hub-states">
        {(Object.keys(STATUS) as HubNode["status"][]).map((s) => (
          <div key={s}>
            <h3>
              <i data-s={s} />
              {STATUS[s]}
              <em>{of(s).length}</em>
            </h3>
            <ul>
              {s === "buildable"
                ? ORDER.map((id) => [id, of(s).filter((n) => n.station === id).length] as const)
                    .filter(([, n]) => n > 0)
                    .map(([id, n]) => (
                      <li key={id}>
                        <button onClick={() => go(id)}>{station(id)}</button>
                        <span>{n} rész</span>
                      </li>
                    ))
                : of(s).map((n) => (
                    <li key={n.id}>
                      <button onClick={() => go(n.id)}>{n.name}</button>
                      <span>{station(n.station)}</span>
                    </li>
                  ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

const names = (net: HubNetwork, tokens: string[]) => {
  const s = tokens.map((t) => net.tokens[t] ?? t).join(", ");
  return s.charAt(0).toUpperCase() + s.slice(1);
};

function Pager({
  list,
  current,
  name,
  go,
}: {
  list: string[];
  current: string;
  name: (id: string) => string;
  go: (id: string) => void;
}) {
  const i = list.indexOf(current);
  const prev = list[(i + list.length - 1) % list.length]!;
  const next = list[(i + 1) % list.length]!;
  return (
    <div className="hub-pager">
      <button className="hub-btn" onClick={() => go(prev)}>
        <ArrowLeft size={16} />
        {name(prev)}
      </button>
      <button className="hub-btn" onClick={() => go(next)}>
        {name(next)}
        <ArrowRight size={16} />
      </button>
    </div>
  );
}
