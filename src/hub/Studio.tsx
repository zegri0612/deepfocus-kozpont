import { useEffect, useMemo, useRef, useState } from "react";
import { hubShot } from "../lib/hub/functions";
import type { ChanceStatus, CompanyEvent, HubAsset, HubCompany, HubCompanyForm, HubData } from "../lib/hub/types";
import { CompanyForm, Consent, formOf } from "./CompanyForm";
import { FrameView } from "./FrameView";
import { check } from "../lib/hub/check";
import { PosterView } from "./PosterView";
import { applyOwn, ownOf, ScorePaper } from "./ScorePaper";
import { sound } from "./sound";
import type { Studio as Engine } from "./scene";
import { BLANK, buildQueue, CHANNEL, draftName, fresh, isMail, iso, byTrade, central, OFFER, OFFERS, openLook, openSocial, PART, profileOf, runNote, stepsOf, tradeOf, web, type Offer, type Task } from "./work";
import "./studio.css";
import "./knowledge.css";

export type DeskActions = {
  decide: (id: string, approve: boolean, body: string, subject: string) => Promise<boolean>;
  sent: (id: string) => Promise<boolean>;
  event: (id: string, kind: CompanyEvent, note: string) => Promise<boolean>;
  save: (form: HubCompanyForm) => Promise<boolean>;
  social: (id: string, videos: number | null) => Promise<boolean>;
  siteLook: (id: string, look: "elavult" | "kozepes" | "szep") => Promise<boolean>;
  score: (id: string, points: Record<string, number>, note: string) => Promise<boolean>;
  chance: (id: string, status: ChanceStatus, who: string[], note: string) => Promise<boolean>;
  pick: (kind: "iparag" | "kerdes" | "verseny", key: string, picked: boolean, answer?: string) => Promise<boolean>;
};
/** Lefuttat egy műveletet, és siker esetén elbúcsúztatja a tárgyat. */
type Act = (call: () => Promise<boolean>, up?: boolean) => Promise<void>;

function Scene({
  items,
  index,
  onReady,
}: {
  items: Task[];
  index: number;
  onReady: (e: Engine | null) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [engine, setEngine] = useState<Engine | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    let made: Engine | null = null;
    const ro = new ResizeObserver(() => made?.resize());
    const el = canvas.current!;
    // A pontszámot a díszletre rajzoljuk, ezért a betűtípusnak is meg kell érkeznie.
    const font = document.fonts.load("600 100px 'Roboto Mono'").catch(() => null);
    Promise.all([import("./scene"), font])
      .then(([{ createStudio }]) => {
        if (!live) return;
        made = createStudio(el, matchMedia("(prefers-reduced-motion: reduce)").matches);
        ro.observe(el);
        setEngine(made);
        onReady(made);
      })
      .catch((err) => {
        console.error("[kozpont] 3D", err);
        if (live) setFailed(true);
      });
    return () => {
      live = false;
      ro.disconnect();
      made?.dispose();
      onReady(null);
    };
  }, [onReady]);
  useEffect(() => {
    engine?.show(
      items.map((t) => ({ key: t.key, icon: t.icon, score: t.company?.score ?? null })),
      index,
    );
  }, [engine, items, index]);
  return failed ? (
    <img className="st-still" src={`hub/ikon/${items[index]?.icon ?? "ajandek"}.webp`} alt="" />
  ) : (
    <canvas ref={canvas} className={engine ? "on" : undefined} aria-hidden="true" />
  );
}

function Copy({ asset, subject, body }: { asset: HubAsset; subject: string; body: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        const text = isMail(asset) ? `Tárgy: ${subject}\n\n${body}` : body;
        await navigator.clipboard.writeText(text).then(
          () => setCopied(true),
          () => setCopied(false),
        );
        window.setTimeout(() => setCopied(false), 1800);
      }}
    >
      {copied ? "Kimásolva" : "Másolás"}
    </button>
  );
}

/** Ha a kereső nem talált címet, itt lehet beírni, amit ti találtatok. */
function AddMail({ company, save }: { company: HubCompany; save: DeskActions["save"] }) {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const named = email.includes("@") && !central(email);
  return (
    <form
      className="st-mail"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await save({ ...formOf(company.offer, company), email: email.trim(), consent: named && consent });
        setBusy(false);
      }}
    >
      <label className="st-subject">
        Nincs meg az e-mail-címük. Írd be:
        <input type="email" required value={email} maxLength={200} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <button disabled={busy || !email.trim()}>Mentés</button>
      {named && <Consent on={consent} set={setConsent} />}
    </form>
  );
}

/** A weboldaluk, ahogy a kereső látta. */
function SiteShot({ company }: { company: HubCompany }) {
  const [shot, setShot] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    hubShot(company.id).then(
      (s) => live && setShot(s),
      () => live && setShot(null),
    );
    return () => {
      live = false;
    };
  }, [company.id]);
  return (
    <div className="st-site">
      {shot && <img src={shot} alt={`${company.name} weboldala`} />}
      <p className="st-why" role="status">
        {shot === undefined ? "Töltöm a képet." : shot === null ? "Erről az oldalról nem készült kép." : "Így látta a kereső."}{" "}
        {company.website && (
          <a href={company.website} target="_blank" rel="noreferrer">
            Megnyitom az oldalukat
          </a>
        )}
      </p>
    </div>
  );
}

function DraftPaper({
  asset,
  company,
  offer,
  more,
  actions,
  act,
  busy,
}: {
  asset: HubAsset;
  company: HubCompany | null;
  offer: Offer;
  /** van-e a cégnek másik vázlata is */
  more: boolean;
  actions: DeskActions;
  act: Act;
  busy: boolean;
}) {
  const [body, setBody] = useState(asset.body);
  const [subject, setSubject] = useState(asset.subject ?? "");
  const [part, setPart] = useState<LetterPart>("szoveg");
  const approved =
    asset.approval === "jovahagyva" &&
    body.trim() === asset.body.trim() &&
    subject.trim() === (asset.subject ?? "").trim();
  const flaws = useMemo(
    () =>
      asset.companyId
        ? check({
            channel: asset.channel,
            variant: asset.variant,
            subject,
            body,
            company: asset.company,
            known: company
              ? [company.name, company.observation, company.industry, (asset.frame ?? company.frame)?.scene, asset.hypothesis, asset.variant.startsWith("utankovetes") ? asset.subject : ""].join(" ")
              : "",
          })
        : [],
    [asset, company, subject, body],
  );
  const stop = flaws.some((f) => f.level === "stop");
  const approve = () => actions.decide(asset.id, true, body, subject);
  const sent = async () => (approved || (await approve())) && (await actions.sent(asset.id));
  const written = asset.channel === "email" || asset.channel === "linkedin" || !asset.companyId;
  const tabs = asset.channel === "email" && asset.company !== null;
  const site = company?.offer === "web" && company.website !== null;
  const frame = asset.frame ?? company?.frame ?? null;
  if (tabs && part !== "szoveg")
    return (
      <>
        <LetterTabs part={part} site={site} frame={Boolean(frame)} set={setPart} />
        {part === "kep" ? (
          <PosterView title={subject} name={asset.company!} offer={offer} />
        ) : part === "kocka" ? (
          <FrameView frame={frame!} name={asset.company!} />
        ) : (
          <SiteShot company={company!} />
        )}
      </>
    );
  return (
    <>
      {tabs && <LetterTabs part={part} site={site} frame={Boolean(frame)} set={setPart} />}
      {tabs && company && !company.email && <AddMail company={company} save={actions.save} />}
      {asset.hypothesis && <p className="st-why">{asset.hypothesis}</p>}
      {isMail(asset) && (
        <label className="st-subject">
          Tárgy
          <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} />
        </label>
      )}
      <textarea
        aria-label="Szöveg"
        value={body}
        maxLength={8000}
        onChange={(e) => setBody(e.target.value)}
      />
      {flaws.length > 0 ? (
        <ul className="st-flaws" aria-label="Amit a Minőségőr talált" aria-live="polite">
          {flaws.map((f) => (
            <li key={f.text} className={f.level}>
              {f.text}
            </li>
          ))}
        </ul>
      ) : (
        asset.companyId && !asset.sentAt && <p className="st-ok">Átnéztem, nem találtam benne hibát.</p>
      )}
      <div className="st-btns">
        {written && !approved ? (
          <button
            className="main"
            disabled={busy || stop || !body.trim()}
            onClick={() => (asset.companyId ? void approve() : void act(approve))}
          >
            Jóváhagyom
          </button>
        ) : (
          <>
            <button className="main" disabled={busy || stop || !body.trim()} onClick={() => void act(sent)}>
              Elküldtem
            </button>
            <Copy asset={asset} subject={subject} body={body} />
          </>
        )}
        <button
          disabled={busy || !body.trim()}
          onClick={() => {
            const drop = () => actions.decide(asset.id, false, body, subject);
            // Ha marad másik vázlat, a cég is a helyén marad.
            void (more ? drop() : act(drop, false));
          }}
        >
          Elvetem
        </button>
      </div>
    </>
  );
}

type LetterPart = "szoveg" | "kep" | "kocka" | "oldal";
/** A levél szövege és mozgó képe; weboldal-ajánlatnál a cég mostani oldala is. */
function LetterTabs({ part, site, frame, set }: { part: LetterPart; site: boolean; frame: boolean; set: (v: LetterPart) => void }) {
  const tabs: [LetterPart, string][] = [["szoveg", "Szöveg"], ["kep", "Kép"]];
  if (frame) tabs.push(["kocka", "Első kép"]);
  if (site) tabs.push(["oldal", "Az oldaluk"]);
  return (
    <div className="st-pick" role="group" aria-label="A levél részei">
      {tabs.map(([id, label]) => (
        <button key={id} aria-pressed={part === id} onClick={() => set(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}

/** Felkészítő: megbeszélés előtt egy lapon, amit tudunk róluk, és három kérdés. */
function Prep({ company: c, data }: { company: HubCompany; data: HubData }) {
  const profile = profileOf(c, data);
  const texts = (k: string) => (Array.isArray(profile?.body[k]) ? (profile!.body[k] as unknown[]).filter((x): x is string => typeof x === "string") : []);
  const signals = data.signals.filter((s) => s.companyId === c.id);
  const sent = data.assets.find((a) => a.companyId === c.id && a.channel === "email" && a.sentAt);
  return (
    <div className="st-prep">
      {c.observation && (
        <div>
          <h4>Amit tudunk róluk</h4>
          <p>{c.observation}</p>
        </div>
      )}
      {signals.length > 0 && (
        <div>
          <h4>Most ez történik náluk</h4>
          <ul>
            {signals.map((s) => (
              <li key={s.id}>{s.text}</li>
            ))}
          </ul>
        </div>
      )}
      {sent?.subject && (
        <div>
          <h4>Az ötlet, amire válaszoltak</h4>
          <p>{sent.subject}</p>
        </div>
      )}
      {c.frame && <FrameView frame={c.frame} name={c.name} />}
      {texts("questions").length > 0 && (
        <div>
          <h4>Három kérdés, amit tegyetek fel</h4>
          <ol>
            {texts("questions").slice(0, 3).map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ol>
        </div>
      )}
      {texts("fears").length > 0 && (
        <div>
          <h4>Amitől tarthatnak</h4>
          <ul>
            {texts("fears").slice(0, 3).map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function StepPaper({
  data,
  task,
  actions,
  act,
  stay,
  busy,
}: {
  data: HubData;
  task: Task;
  actions: DeskActions;
  act: Act;
  /** olyan lépés, ami után ennél a cégnél maradunk, mert rögtön kész hozzá a levél */
  stay: (call: () => Promise<boolean>) => Promise<void>;
  busy: boolean;
}) {
  const [note, setNote] = useState("");
  const [naming, setNaming] = useState(false);
  const c = task.company!;
  const steps = stepsOf(c);
  const meets = ["valaszolt", "megbeszeles", "ajanlat"].includes(c.status);
  const [prep, setPrep] = useState(false);
  if (naming)
    return (
      <CompanyForm
        via={{ text: `${c.name} ajánlotta`, referrerId: c.id }}
        save={actions.save}
        close={() => setNaming(false)}
      />
    );
  return (
    <>
      {meets && (
        <div className="st-pick" role="group" aria-label="Teendő vagy felkészülés">
          <button aria-pressed={!prep} onClick={() => setPrep(false)}>
            Teendő
          </button>
          <button aria-pressed={prep} onClick={() => setPrep(true)}>
            Felkészülés
          </button>
        </div>
      )}
      {prep && meets && <Prep company={c} data={data} />}
      <p className="st-todo" hidden={prep && meets}>{task.todo}</p>
      {c.lostReason && <p className="st-why">Legutóbb: {c.lostReason}</p>}
      {steps.length > 0 && (
        <label className="st-subject">
          Mit mondtak? (nem kötelező)
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
        </label>
      )}
      <div className="st-btns">
        {steps.map(([kind, label], i) => (
          <button
            key={kind}
            className={i ? undefined : "main"}
            disabled={busy}
            onClick={() => {
              if (kind === "nev") return setNaming(true);
              const call = () => actions.event(c.id, kind, note);
              if (kind === "ajanlast_kerunk") return void stay(call);
              void act(call, !["nem_erdekli", "most_nem", "nem_ajanlott"].includes(kind));
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </>
  );
}

const TICK = 260;

/** A mai sor, mint egy objektív távolságskálája: ami a jelnél áll, arra élesít a kép. */
function Lens({ queue, index, go }: { queue: Task[]; index: number; go: (index: number) => void }) {
  const nav = useRef<HTMLElement>(null);
  const [pull, setPull] = useState<number | null>(null);
  const from = useRef({ x: 0, moved: false });
  const narrow = () => innerWidth < 1000;
  const limit = (i: number) => Math.max(0, Math.min(queue.length - 1, i));

  // Telefonon a sáv maga görgethető: ahol megáll, arra a cégre élesít.
  useEffect(() => {
    if (narrow()) nav.current?.scrollTo({ left: index * TICK, behavior: "smooth" });
  }, [index]);
  const settle = useRef(0);
  return (
    <nav
      ref={nav}
      className={pull === null ? "st-lens" : "st-lens pull"}
      aria-label="Mai teendők"
      onScroll={(e) => {
        if (!narrow()) return;
        const left = e.currentTarget.scrollLeft;
        clearTimeout(settle.current);
        settle.current = window.setTimeout(() => {
          const n = limit(Math.round(left / TICK));
          if (n !== index) go(n);
        }, 140);
      }}
      onPointerDown={(e) => {
        if (narrow() || e.button) return;
        from.current = { x: e.clientX, moved: false };
        setPull(0);
      }}
      onPointerMove={(e) => {
        if (pull === null) return;
        const by = e.clientX - from.current.x;
        if (Math.abs(by) > 6 && !from.current.moved) {
          from.current.moved = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        if (from.current.moved) setPull(by);
      }}
      onPointerUp={() => {
        if (pull === null) return;
        const n = limit(Math.round(index - pull / TICK));
        setPull(null);
        if (from.current.moved && n !== index) go(n);
        // A húzást lezáró kattintás még ne számítson, a következő már igen.
        setTimeout(() => (from.current.moved = false));
      }}
      onPointerCancel={() => {
        from.current.moved = false;
        setPull(null);
      }}
    >
      <div style={{ "--at": index - (pull ?? 0) / TICK } as React.CSSProperties}>
        {queue.map((t, i) => (
          <button
            key={t.key}
            aria-current={i === index}
            onClick={() => {
              if (!from.current.moved) go(i);
            }}
          >
            <em>{t.company?.score ?? "–"}</em>
            <span>
              <b>{t.title}</b>
              <small>{t.todo}</small>
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
}

/** A megfigyelés három sorban, kattintásra teljesen, hogy a tárgy és a pontok is elférjenek. */
function Seen({ text }: { text: string }) {
  const [all, setAll] = useState(false);
  const p = useRef<HTMLParagraphElement>(null);
  const [cut, setCut] = useState(false);
  useEffect(() => {
    const el = p.current!;
    const ro = new ResizeObserver(() => {
      if (el.className) setCut(el.scrollHeight > el.clientHeight + 2);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="st-seen">
      <p ref={p} className={all ? undefined : "cut"}>
        {text}
      </p>
      {(cut || all) && <button onClick={() => setAll(!all)}>{all ? "Kevesebb" : "Tovább"}</button>}
    </div>
  );
}

/** A sávok közepe kerül az adatbázisba, a pont ebből jön. */
const SOCIAL: [string, number | null][] = [
  ["0–2", 1],
  ["3–5", 4],
  ["6–8", 7],
  ["9–12", 11],
  ["Nincs oldaluk", null],
];

const LOOKS: [string, "elavult" | "kozepes" | "szep"][] = [
  ["Elavult", "elavult"],
  ["Közepes", "kozepes"],
  ["Szép", "szep"],
];

const lookOf = (c: HubCompany) => {
  const p = c.parts.find((x) => x.key === "kinezet");
  return p?.known ? (p.points >= p.max ? "elavult" : p.points > 0 ? "kozepes" : "szep") : null;
};

const EMPTY: Task[] = [
  { key: "kesz", icon: "torta", title: "", todo: "", company: null, assets: [] },
];

export function Studio({
  data,
  actions,
  focus,
  notice,
  lane,
  onLane,
  onCompanies,
  onDone,
  tip,
}: {
  data: HubData;
  actions: DeskActions;
  /** a Cégek közül megnyitott cég, ha van */
  focus: string | null;
  notice: string;
  lane: Offer;
  onLane: (lane: Offer) => void;
  onCompanies: () => void;
  onDone: () => void;
  /** a legsürgősebb esemény vagy pályázat, ha van vele dolog */
  tip: { text: string; go: () => void } | null;
}) {
  const lanes = useMemo(() => {
    const today = iso(new Date());
    return Object.fromEntries(OFFERS.map((o) => [o, buildQueue(data, today, focus, o)])) as Record<Offer, Task[]>;
  }, [data, focus]);
  const [trade, setTrade] = useState("");
  const trades = useMemo(() => byTrade(lanes[lane], (t) => t.company), [lanes, lane]);
  // Ha a kiválasztott szakmában elfogyott a teendő, újra minden látszik.
  const live = trades.find(([name]) => name === trade)?.[1] ?? lanes[lane];
  const [key, setKey] = useState<string | null>(null);
  const [at, setAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const answer = async (id: string, videos: number | null) => {
    setBusy(true);
    // A pont változásával a sorrend is változhat, de ennél a cégnél maradunk.
    setKey(id);
    await actions.social(id, videos);
    setBusy(false);
  };
  const stay = async (call: () => Promise<boolean>) => {
    setBusy(true);
    setKey(task!.key);
    await call();
    setBusy(false);
  };
  const [out, setOut] = useState("");
  const [edit, setEdit] = useState(false);
  /** A nyitott pontozólap: melyik szempontnál nyílt, és a még el nem mentett saját pontok. */
  const [scoring, setScoring] = useState<{ at: string; own: Record<string, number> } | null>(null);
  const [pick, setPick] = useState(0);
  /** Amíg a tárgy távozik, a régi sort mutatjuk, különben kiugrana alóla a következő. */
  const [held, setHeld] = useState<{ queue: Task[]; index: number } | null>(null);
  const engine = useRef<Engine | null>(null);
  const [ready] = useState(() => (e: Engine | null) => {
    engine.current = e;
  });

  const found = live.findIndex((t) => t.key === key || t.company?.id === key);
  const queue = held?.queue ?? live;
  const index = held?.index ?? (found >= 0 ? found : Math.min(at, Math.max(0, live.length - 1)));
  const task = queue[index];
  const run = runNote(data.runs, lane);

  const go = (i: number) => {
    if (!live.length || held) return;
    const n = (i + live.length) % live.length;
    if (n !== index) sound.move();
    setAt(n);
    setKey(live[n]!.key);
    setEdit(false);
    setScoring(null);
    setPick(0);
  };
  const filter = (o: Offer, name: string) => {
    if (held) return;
    sound.move();
    onLane(o);
    setTrade(name);
    setAt(0);
    setKey(null);
    setEdit(false);
    setScoring(null);
    setPick(0);
  };
  const act: Act = async (call, up = true) => {
    setBusy(true);
    setHeld({ queue: live, index });
    const ok = await call();
    if (ok) {
      (up ? sound.done : sound.drop)();
      engine.current?.leave(up);
      setOut(up ? "ok" : "no");
      await new Promise((r) => window.setTimeout(r, 750));
      setAt(index);
      setKey(null);
      setPick(0);
      onDone();
    }
    setOut("");
    setHeld(null);
    setBusy(false);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === "ArrowRight") go(index + 1);
      if (e.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Görgetésre a következő cégre élesít. A papíron a szöveg görög, telefonon az oldal.
  const root = useRef<HTMLElement>(null);
  const scroll = useRef((_by: number) => {});
  scroll.current = (by) => {
    const n = index + by;
    if (n >= 0 && n < live.length) go(n);
  };
  useEffect(() => {
    const el = root.current!;
    let sum = 0;
    let rest = 0;
    const onWheel = (e: WheelEvent) => {
      if (innerWidth < 1000 || (e.target as HTMLElement).closest(".st-paper")) return;
      e.preventDefault();
      const now = performance.now();
      // Egy pörgetés egy lépés; a kifutó görgetést kivárjuk.
      if (now < rest) return;
      if (Math.sign(e.deltaY + e.deltaX) !== Math.sign(sum)) sum = 0;
      sum += e.deltaY + e.deltaX;
      if (Math.abs(sum) < 40) return;
      scroll.current(Math.sign(sum));
      sum = 0;
      rest = now + 420;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const c = task?.company ?? null;
  const parts = c ? (c.parts.length ? c.parts : BLANK[c.offer]) : [];
  const shown = scoring ? applyOwn(parts, scoring.own) : parts;
  const openScore = (at: string) => {
    setEdit(false);
    setScoring({ at, own: scoring?.own ?? ownOf(parts) });
  };
  // Pontozás közben a háttérben álló szám is a csúszkát követi.
  const total = scoring && !held ? shown.reduce((sum, p) => sum + p.points, 0) : null;
  const stage = useMemo(
    () =>
      total === null
        ? queue
        : queue.map((t, i) =>
            i === index && t.company ? { ...t, company: { ...t.company, score: total } } : t,
          ),
    [queue, index, total],
  );
  const asset = task?.assets[Math.min(pick, task.assets.length - 1)] ?? null;
  const lists = (
    <>
      {tip && (
        <button className="st-tip" onClick={tip.go}>
          {tip.text}
        </button>
      )}
    <div className="st-lists">
      {OFFERS.map((o) => (
        <button key={o} aria-pressed={o === lane} onClick={() => filter(o, "")}>
          {OFFER[o]} <i>{lanes[o].length}</i>
        </button>
      ))}
      {trades.length > 1 && (
        <select
          aria-label="Szakma"
          value={trades.some(([name]) => name === trade) ? trade : ""}
          onChange={(e) => filter(lane, e.target.value)}
        >
          <option value="">Minden szakma</option>
          {trades.map(([name, list]) => (
            <option key={name} value={name}>
              {name} ({list.length})
            </option>
          ))}
        </select>
      )}
    </div>
    </>
  );
  return (
    <section className="st" id="ma" ref={root}>
      <Scene items={task ? stage : EMPTY} index={task ? index : 0} onReady={ready} />
      {task ? (
        <>
          <div className="st-who">
            {lists}
            <p className="st-count">
              {queue.length === 1 ? "Egy teendő mára" : `${queue.length} teendő mára`}
              {c && <b>{tradeOf(c)}</b>}
              {c?.via && <b>{c.via}</b>}
              {run.missed && <span role="status">{run.text}</span>}
            </p>
            <h1
              style={
                {
                  "--long": Math.max(...task.title.split(/\s+/).map((w) => w.length)),
                } as React.CSSProperties
              }
              className={task.title.length > 14 ? "long" : undefined}
            >
              {task.title}
            </h1>
            {c?.observation && <Seen key={c.id} text={c.observation} />}
            {c &&
              data.signals
                .filter((s) => s.companyId === c.id)
                .slice(0, 1)
                .map((s) => (
                  <p key={s.id} className="st-now">
                    <a href={s.url} target="_blank" rel="noreferrer">
                      Friss jel
                    </a>
                    : {s.text}
                  </p>
                ))}
            {c && (
              <p className="st-links">
                {c.website && (
                  <a href={c.website} target="_blank" rel="noreferrer">
                    {web(c.website)}
                  </a>
                )}
                {c.instagram && (
                  <a href={c.instagram} target="_blank" rel="noreferrer">
                    Instagram
                  </a>
                )}
                {c.advertiserId && (
                  <a
                    href={`https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=HU&view_all_page_id=${c.advertiserId}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Hirdetései
                  </a>
                )}
                {c.email && <a href={`mailto:${c.email}`}>{c.email}</a>}
                <button
                  onClick={() => {
                    setScoring(null);
                    setEdit(!edit);
                  }}
                >
                  Adatok
                </button>
                {!c.parts.length && !scoring && (
                  <button onClick={() => openScore("arszint")}>Pontozom</button>
                )}
              </p>
            )}
            {c && (c.parts.length > 0 || scoring) && (
              <ul className="st-parts" aria-label="Ebből jön össze a pont. Bármelyik átírható.">
                {shown.map((p) => (
                  <li key={p.key} className={p.known ? undefined : "none"}>
                    <button aria-pressed={scoring?.at === p.key} onClick={() => openScore(p.key)}>
                      <b>{p.known ? p.points : "?"}</b>
                      <small>/{p.max}</small>
                      <i style={{ "--v": p.points / p.max } as React.CSSProperties} />
                      <span>
                        {PART[p.key] ?? p.key}
                        {p.own && <em>átírva</em>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {c && c.offer === "web" && c.status === "uj" && !c.exclude && (
              <div className="st-ask" role="group" aria-label="A weboldaluk kinézete">
                <span>
                  {openLook(c) ? "Nézd meg az " : "Az "}
                  <a href={c.website ?? undefined} target="_blank" rel="noreferrer">
                    oldaluk{openLook(c) ? "at" : ""}
                  </a>
                  {openLook(c) ? ". Milyen?" : " szerintünk:"}
                </span>
                {LOOKS.map(([label, look]) => (
                  <button
                    key={look}
                    aria-pressed={look === lookOf(c)}
                    disabled={busy}
                    onClick={() => {
                      setKey(c.id);
                      setBusy(true);
                      void actions.siteLook(c.id, look).then(() => setBusy(false));
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {c && openSocial(c) && (
              <div className="st-ask" role="group" aria-label="Instagram">
                <span>Videó az utolsó 12 posztjukból:</span>
                {SOCIAL.map(([label, n]) => (
                  <button key={label} disabled={busy} onClick={() => void answer(c.id, n)}>
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className={`st-paper ${out}`} key={task.key}>
            <p className="st-kind">
              {scoring ? "Pontok" : edit ? "Adatok" : asset ? (CHANNEL[asset.channel] ?? asset.channel) : "Teendő"}
              {c?.owner && <small>{c.owner} viszi</small>}
            </p>
            {!edit && !scoring && task.assets.length > 1 && (
              <div className="st-pick" role="group" aria-label="Vázlatok">
                {task.assets.map((a, i) => (
                  <button key={a.id} aria-pressed={a === asset} onClick={() => setPick(i)}>
                    {draftName(a, i, task.assets.some(fresh))}
                  </button>
                ))}
              </div>
            )}
            {scoring && c ? (
              <ScorePaper
                key={c.id}
                parts={parts}
                own={scoring.own}
                at={scoring.at}
                note={c.ownNote ?? ""}
                change={(own) => setScoring({ ...scoring, own })}
                close={() => setScoring(null)}
                save={async (note) => {
                  setKey(c.id);
                  const ok = await actions.score(c.id, scoring.own, note);
                  if (ok) {
                    sound.done();
                    setScoring(null);
                  }
                }}
              />
            ) : edit && c ? (
              <CompanyForm company={c} save={actions.save} close={() => setEdit(false)} />
            ) : asset ? (
              <DraftPaper
                key={asset.id}
                asset={asset}
                company={c}
                offer={c?.offer ?? "video"}
                more={task.assets.length > 1}
                actions={actions}
                act={act}
                busy={busy}
              />
            ) : (
              <StepPaper key={task.key} data={data} task={task} actions={actions} act={act} stay={stay} busy={busy} />
            )}
            {notice && (
              <p className="st-notice" role="alert">
                {notice}
              </p>
            )}
          </div>
          <Lens queue={queue} index={index} go={go} />
        </>
      ) : (
        <div className="st-who st-end">
          {lists}
          <h1>
            {!data.companies.length
              ? "Itt indul a napod."
              : { video: "A videókkal mára kész vagy.", web: "A weboldalakkal mára kész vagy.", partner: "Az ügynökségekkel kész vagy." }[lane]}
          </h1>
          <p>
            {data.companies.length
              ? lane === "partner"
                ? "Hétfőnként új ügynökségek várnak."
                : "Holnap reggel új cégek várnak."
              : "A napi keresés hozza az első cégeket. Ismerőst már most is felvehetsz."}
          </p>
          <p>{run.text}</p>
          <button className="hub-btn main" onClick={onCompanies}>
            Cégek megnyitása
          </button>
        </div>
      )}
    </section>
  );
}
