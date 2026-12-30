import { useMemo, useState } from "react";
import { TEAM, STATUS, type ChanceStatus, type HubChance, type HubCompany, type HubData } from "../lib/hub/types";
import { CompanyForm } from "./CompanyForm";
import { iconFor, ICONS } from "./iconset";
import type { DeskActions } from "./Studio";
import { chanceNote, chanceTodo, day, daysTo, inDays, iso, PART, web, type Offer } from "./work";
import "./studio.css";
import "./chances.css";

const LOOK = {
  esemeny: { title: "Események", empty: "Most nincs olyan budapesti esemény a listán, ahová érdemes lenne elmenni." },
  palyazat: { title: "Pályázatok", empty: "Most nincs olyan kiírás, ahol referencia nélkül is lenne esély." },
};
/** A bútorkiállításnál kanapé, az utazásinál bőrönd áll; ami nem ilyen, annál mikrofon, laptop vagy aktatáska. */
const iconOf = (c: HubChance) => {
  if (c.kind === "palyazat") return c.type === "verseny" ? "laptop" : "aktataska";
  const icon = iconFor(c.name);
  return icon === "bolt" ? "mikrofon" : icon;
};
const monthOf = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("hu-HU", { month: "long" });
const weekday = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("hu-HU", { weekday: "long" });
/** Többnapos eseménynél az utolsó nap, egynaposnál ugyanaz. */
const lastDay = (c: HubChance) => c.endsOn ?? c.startsOn!;

/** Kitöltött naptárbejegyzés a Google Naptárban; menteni ott kell. */
function calendarLink(c: HubChance) {
  const from = c.startsOn ?? c.dueOn!;
  const after = new Date(`${c.kind === "esemeny" ? lastDay(c) : from}T12:00:00Z`);
  after.setUTCDate(after.getUTCDate() + 1);
  const plain = (s: string) => s.replace(/-/g, "");
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: c.kind === "esemeny" ? c.name : `Beadás: ${c.name}`,
    dates: `${plain(from)}/${plain(after.toISOString().slice(0, 10))}`,
    details: [c.why, c.plan, c.url].filter(Boolean).join("\n\n"),
    location: c.place ?? "",
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}

/** Események, ahol vevőkkel lehet beszélni, és kiírások, amelyeken van esély. A csapat dönt, magától semmire nem jelentkezünk. */
export function Chances({
  data,
  actions,
  notice,
  onOpen,
}: {
  data: HubData;
  actions: DeskActions;
  notice: string;
  onOpen: (id: string, offer: Offer) => void;
}) {
  const today = iso(new Date());
  const [past, setPast] = useState(false);
  const { open, done } = useMemo(() => {
    const urgent = new Map(chanceTodo(data.chances, today).map((t, i) => [t.id, i]));
    const when = (c: HubChance) => c.startsOn ?? c.dueOn ?? "";
    const alive = (c: HubChance) =>
      c.kind === "esemeny"
        ? c.status === "megyunk" || (c.status === "uj" && c.startsOn! > today)
        : c.status === "beadva" || (["uj", "megyunk"].includes(c.status) && c.dueOn! >= today);
    const sorted = [...data.chances].sort(
      (a, b) => (urgent.get(a.id) ?? 99) - (urgent.get(b.id) ?? 99) || when(a).localeCompare(when(b)),
    );
    return { open: sorted.filter(alive), done: sorted.filter((c) => !alive(c)).reverse() };
  }, [data.chances, today]);
  return (
    <section className="hub-wrap co ch">
      <h1>Ahol érdemes ott lenni</h1>
      {notice && (
        <p className="hub-notice" role="alert">
          {notice}
        </p>
      )}
      {(["esemeny", "palyazat"] as const).map((kind) => {
        const list = open.filter((c) => c.kind === kind);
        const run = chanceNote(data.runs, kind);
        return (
          <section key={kind} className="ch-kind">
            <h2>{LOOK[kind].title}</h2>
            <p className={run.bad ? "co-run bad" : "co-run"}>{run.text}</p>
            {list.map((c) => (
              <Row key={c.id} c={c} today={today} data={data} actions={actions} onOpen={onOpen} />
            ))}
            {!list.length && <p className="hub-empty">{LOOK[kind].empty}</p>}
          </section>
        );
      })}
      {done.length > 0 && (
        <section className="ch-kind">
          <button className="hub-btn" aria-expanded={past} onClick={() => setPast(!past)}>
            {past ? "Lezártak elrejtése" : `Lezártak (${done.length})`}
          </button>
          {past && (
            <ul className="hub-list">
              {done.map((c) => (
                <li key={c.id}>
                  <div>
                    <b>{c.name}</b>
                    <span>{ending(c, data.companies)}</span>
                  </div>
                  {(c.startsOn ?? c.dueOn)! > today && c.status === "kihagyjuk" ? (
                    <button className="hub-btn" onClick={() => void actions.chance(c.id, "uj", [], "")}>
                      Mégis nézzük meg
                    </button>
                  ) : (
                    <em>{day((c.startsOn ?? c.dueOn)!)}</em>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </section>
  );
}

function ending(c: HubChance, companies: HubCompany[]) {
  if (c.status === "nyert") return "Nyertünk.";
  if (c.status === "nem_nyert") return "Most nem nyertünk.";
  if (c.status === "kesz") {
    const met = companies.filter((x) => x.metAt === c.id);
    const talks = met.filter((x) => ["megbeszeles", "ajanlat", "ugyfel"].includes(x.status)).length;
    return met.length ? `${met.length} emberrel beszéltünk, ebből ${talks} megbeszélés lett.` : "Voltunk, új kapcsolat nem lett belőle.";
  }
  return c.status === "kihagyjuk" ? "Kihagytuk." : "Lejárt, mielőtt döntöttünk volna.";
}

function Row({
  c,
  today,
  data,
  actions,
  onOpen,
}: {
  c: HubChance;
  today: string;
  data: HubData;
  actions: DeskActions;
  onOpen: (id: string, offer: Offer) => void;
}) {
  const event = c.kind === "esemeny";
  const icon = iconOf(c);
  const date = event ? c.startsOn! : c.dueOn!;
  const left = daysTo(date, today);
  const long = event && lastDay(c) !== c.startsOn;
  const cheap = event && c.dueOn && c.dueOn >= today && c.status === "uj" ? c.dueOn : null;
  return (
    <article className="ch-row">
      <div className="ch-when" style={{ background: ICONS[icon]!.bg }}>
        <img src={`hub/ikon/${icon}.webp`} alt="" loading="lazy" width={400} height={400} />
        <p>
          {!event && <small>Beadás</small>}
          <b>{Number(date.slice(8))}</b>
          <span>
            {monthOf(date)}, {long ? `${Number(lastDay(c).slice(8))}-ig` : weekday(date)}
          </span>
          <small>{inDays(left)}</small>
        </p>
      </div>
      <div className="ch-body">
        <h3>
          <a href={c.url} target="_blank" rel="noreferrer">
            {c.name}
          </a>
        </h3>
        <p className="ch-meta">
          {[c.type === "verseny" ? "Filmverseny" : c.type === "megbizas" ? "Fizetett munka" : null, c.place ?? c.organizer, c.price]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {cheap && <p className="ch-cheap">A kedvezményes jegy {inDays(daysTo(cheap, today))} jár le ({day(cheap)}).</p>}
        <p>{c.why}</p>
        {c.plan && (
          <>
            <h4>{event ? "Így készüljetek" : "Ezzel induljunk"}</h4>
            <p>{c.plan}</p>
          </>
        )}
        {c.firms.length > 0 && (
          <>
            <h4>Akiket érdemes megkeresni ott</h4>
            <ul className="ch-firms">
              {c.firms.map((f) => (
                <li key={f.name}>
                  <b>{f.name}</b>
                  {f.why && <span>{f.why}</span>}
                </li>
              ))}
            </ul>
          </>
        )}
        {c.needs.length > 0 && (
          <>
            <h4>Amit be kell adni</h4>
            <ul className="ch-needs">
              {c.needs.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </>
        )}
        <details>
          <summary>{c.score} pont, miért?</summary>
          <ul className="ch-parts">
            {c.parts.map((p) => (
              <li key={p.key}>
                <b>
                  {p.points}
                  <small>/{p.max}</small>
                </b>
                <span>
                  {PART[p.key] ?? p.key}
                  {p.why && <em>{p.why}</em>}
                </span>
              </li>
            ))}
          </ul>
        </details>
      </div>
      <Decide c={c} today={today} data={data} actions={actions} onOpen={onOpen} />
    </article>
  );
}

/** A sor jobb oldalán a papír: ki megy, és mi következik. */
function Decide({
  c,
  today,
  data,
  actions,
  onOpen,
}: {
  c: HubChance;
  today: string;
  data: HubData;
  actions: DeskActions;
  onOpen: (id: string, offer: Offer) => void;
}) {
  const [who, setWho] = useState<string[]>(c.who);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const event = c.kind === "esemeny";
  const there = event && c.status === "megyunk" && c.startsOn! <= today;
  const met = data.companies.filter((x) => x.metAt === c.id);
  const set = async (status: ChanceStatus, people = who) => {
    setBusy(true);
    await actions.chance(c.id, status, people, c.note ?? "");
    setBusy(false);
  };
  const toggle = (name: string) => {
    const next = who.includes(name) ? who.filter((x) => x !== name) : TEAM.filter((x) => x === name || who.includes(x));
    setWho(next);
    // Ha már eldőlt, hogy megyünk, a névsor magától mentődik.
    if (c.status === "megyunk" && next.length) void set("megyunk", next);
  };
  const button = (status: ChanceStatus, label: string, main = false, off = false) => (
    <button className={main ? "main" : undefined} disabled={busy || off} onClick={() => void set(status)}>
      {label}
    </button>
  );
  const people = (
    <div className="ch-who" role="group" aria-label={event ? "Ki megy" : "Ki viszi"}>
      {TEAM.map((name) => (
        <button key={name} aria-pressed={who.includes(name)} disabled={busy} onClick={() => toggle(name)}>
          {name}
        </button>
      ))}
    </div>
  );
  const links = (
    <p className="ch-links">
      <a href={c.url} target="_blank" rel="noreferrer">
        {web(c.url).split("/")[0]}
      </a>
      <a href={calendarLink(c)} target="_blank" rel="noreferrer">
        Naptárba teszem
      </a>
    </p>
  );
  if (there)
    return (
      <div className="ch-paper">
        <p className="ch-ask">Kivel beszéltetek?</p>
        {met.length > 0 && (
          <ul className="ch-met">
            {met.map((x) => (
              <li key={x.id}>
                <button onClick={() => onOpen(x.id, x.offer)}>{x.name}</button>
                <span>{x.status === "uj" ? "kész a levél" : (STATUS[x.status] ?? x.status)}</span>
              </li>
            ))}
          </ul>
        )}
        {adding ? (
          <CompanyForm
            via={{ text: `Itt találkoztatok: ${c.name}`, metAt: c.id }}
            save={actions.save}
            close={() => setAdding(false)}
          />
        ) : (
          <>
            <p>Akit felvesztek, annak rögtön kész a levél. 48 órán belül érdemes elküldeni.</p>
            <div className="st-btns">
              <button className="main" onClick={() => setAdding(true)}>
                Felveszek valakit
              </button>
              {button("kesz", met.length ? "Mindenki fent van" : "Nem lett kapcsolat")}
            </div>
          </>
        )}
      </div>
    );
  if (c.status === "beadva")
    return (
      <div className="ch-paper">
        <p className="ch-ask">Beadtuk, várjuk az eredményt.</p>
        <div className="st-btns">
          {button("nyert", "Nyertünk", true)}
          {button("nem_nyert", "Most nem nyertünk")}
        </div>
      </div>
    );
  const going = c.status === "megyunk";
  return (
    <div className="ch-paper">
      <p className="ch-ask">{going ? (event ? "Megyünk" : "Elindulunk") : event ? "Ki megy el?" : "Ki viszi?"}</p>
      {people}
      {going && links}
      <div className="st-btns">
        {going ? (
          <>
            {!event && button("beadva", "Beadtuk", true)}
            {button("kihagyjuk", event ? "Mégsem megyünk" : "Mégsem indulunk")}
          </>
        ) : (
          <>
            {button("megyunk", event ? "Megyünk" : "Elindulunk", true, !who.length)}
            {button("kihagyjuk", "Kihagyjuk")}
          </>
        )}
      </div>
    </div>
  );
}
