import { useState } from "react";
import type { HubCompany, HubData, HubKnowledge, HubSignal, HubWeek } from "../lib/hub/types";
import type { DeskActions } from "./Studio";
import { day, decisions, health, OFFER, type Offer } from "./work";
import "./studio.css";
import "./chances.css";
import "./knowledge.css";

const TABS = [
  ["merleg", "Heti mérleg"],
  ["jelek", "Jelek"],
  ["iparagak", "Iparágak"],
  ["profilok", "Vevőprofilok"],
  ["kerdesek", "Google-kérdések"],
  ["verseny", "Versenytársak"],
] as const;
type Tab = (typeof TABS)[number][0];

const str = (v: unknown) => (typeof v === "string" ? v : "");
const list = (v: unknown) => (Array.isArray(v) ? v : []).filter((x): x is string => typeof x === "string");
const host = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").split("/")[0]!;

function Sources({ urls }: { urls: string[] }) {
  if (!urls.length) return null;
  return (
    <p className="kn-src">
      Forrás:{" "}
      {urls.map((u, i) => (
        <span key={u}>
          {i > 0 && ", "}
          <a href={u} target="_blank" rel="noreferrer">
            {host(u)}
          </a>
        </span>
      ))}
    </p>
  );
}

/** Amit a rendszer összegyűjtött: mi történt a héten, kinél mozdul valami, kik a vevők, és mit kérdeznek. */
export function Knowledge({
  data,
  actions,
  notice,
  onOpen,
  go,
}: {
  data: HubData;
  actions: DeskActions;
  notice: string;
  onOpen: (id: string, offer: Offer) => void;
  go: (to: string) => void;
}) {
  const [tab, setTab] = useState<Tab>("merleg");
  const of = (kind: HubKnowledge["kind"]) => data.knowledge.filter((k) => k.kind === kind);
  const count: Partial<Record<Tab, number>> = {
    jelek: data.signals.length,
    iparagak: of("iparag").length,
    profilok: of("profil").length,
    kerdesek: of("kerdes").length,
    verseny: of("verseny").filter((k) => !k.body["suggest"] && !k.body["skip"] && Number(k.body["active"]) > 0).length,
  };
  return (
    <section className="hub-wrap co kn">
      <h1>Amit eddig tudunk</h1>
      {notice && (
        <p className="hub-notice" role="alert">
          {notice}
        </p>
      )}
      <div className="co-tabs">
        {TABS.map(([id, label]) => (
          <button key={id} aria-pressed={id === tab} onClick={() => setTab(id)}>
            {label} {count[id] !== undefined && <i>{count[id]}</i>}
          </button>
        ))}
      </div>
      {tab === "merleg" && <Balance data={data} go={go} onOpen={onOpen} setTab={setTab} />}
      {tab === "jelek" && <Signals signals={data.signals} companies={data.companies} onOpen={onOpen} />}
      {tab === "iparagak" && <Trades items={of("iparag")} actions={actions} />}
      {tab === "profilok" && (
        <p className="kn-lead">
          Cikkekből, értékelésekből és a saját ítéletünkből álltak össze. Az első valódi beszélgetések után pontosítjuk őket.
        </p>
      )}
      {tab === "profilok" && of("profil").map((k) => <Profile key={k.key} k={k} />)}
      {tab === "kerdesek" && <Questions items={of("kerdes")} actions={actions} />}
      {tab === "verseny" && <Rivals items={of("verseny")} actions={actions} />}
      {tab !== "merleg" && count[tab] === 0 && <p className="hub-empty">Itt még nincs semmi. A következő keresés tölti fel.</p>}
    </section>
  );
}

const ROWS: [keyof Omit<HubWeek, "from">, string][] = [
  ["companies", "új cég a listán"],
  ["sent", "levél ment ki"],
  ["replies", "cég válaszolt"],
  ["meetings", "megbeszélés lett"],
  ["offers", "ajánlat ment ki"],
  ["noes", "mondott nemet vagy későbbet"],
];

function Balance({
  data,
  go,
  onOpen,
  setTab,
}: {
  data: HubData;
  go: (to: string) => void;
  onOpen: (id: string, offer: Offer) => void;
  setTab: (t: Tab) => void;
}) {
  const [now, before] = data.weeks;
  const jobs = health(data.runs, new Date());
  const bad = jobs.filter((j) => j.bad);
  const todo = decisions(data);
  return (
    <>
      <section className="ch-kind">
        <h2>Ezen a héten</h2>
        {now && (
          <ul className="kn-week">
            {ROWS.map(([k, label]) => (
              <li key={k}>
                <b>{now[k]}</b>
                <span>{label}</span>
                <small>{before ? `múlt héten ${before[k]}` : ""}</small>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="ch-kind">
        <h2>Amiről dönteni kell</h2>
        {todo.length ? (
          <ol className="kn-todo">
            {todo.map((d) => (
              <li key={d.text}>
                <p>{d.text}</p>
                <button
                  className="hub-btn"
                  onClick={() => (d.company ? onOpen(d.company.id, d.company.offer) : d.to === "iparagak" ? setTab("iparagak") : go(d.to!))}
                >
                  Megnézem
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="hub-empty">Most nincs olyan döntés, amelyik rátok várna.</p>
        )}
      </section>
      <section className="ch-kind">
        <h2>{bad.length ? (bad.length === 1 ? "Egy munka nincs rendben" : `${bad.length} munka nincs rendben`) : "A keresések rendben futnak"}</h2>
        <ul className="hub-list">
          {jobs.map((j) => (
            <li key={j.name}>
              <div>
                <b>{j.name}</b>
                <span>{j.text}</span>
              </div>
              <em className={j.bad ? "kn-bad" : undefined}>{j.bad ? "ránézni" : "rendben"}</em>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

const KIND: Record<HubSignal["kind"], string> = {
  nyitas: "Nyitás",
  termek: "Új termék",
  esemeny: "Esemény",
  hirdetes: "Hirdetni kezdett",
  marketinges: "Marketingest keres",
  szakma: "Szakmai hír",
  egyeb: "Hír",
};

function Signals({ signals, companies, onOpen }: { signals: HubSignal[]; companies: HubCompany[]; onOpen: (id: string, offer: Offer) => void }) {
  return (
    <ul className="kn-cards">
      {signals.map((s) => {
        const c = companies.find((x) => x.id === s.companyId);
        return (
          <li key={s.id}>
            <p className="ch-meta">
              {KIND[s.kind]} · {day(s.seenOn)}
              {s.strength === 3 && " · erős jel"}
            </p>
            <h3>{s.name}</h3>
            <p>{s.text}</p>
            <p className="kn-act">
              {c ? <button onClick={() => onOpen(c.id, c.offer)}>Megnyitom ({OFFER[c.offer]})</button> : <span>{s.kind === "szakma" ? "Több cégnek is szól" : "Még nincs a listán"}</span>}
              <a href={s.url} target="_blank" rel="noreferrer">
                {host(s.url)}
              </a>
            </p>
          </li>
        );
      })}
    </ul>
  );
}

const CRIT: [string, string, number][] = [
  ["penz", "Meg tudja fizetni", 30],
  ["igeny", "Kell neki videó", 30],
  ["elerheto", "Elérjük", 20],
  ["jelek", "Most mozdul", 20],
];

function Trades({ items, actions }: { items: HubKnowledge[]; actions: DeskActions }) {
  const [busy, setBusy] = useState(false);
  const picked = items.filter((k) => k.picked).length;
  return (
    <>
      <p className="kn-lead">
        Válasszatok ki legfeljebb hármat. A napi cégkeresés ezekből hoz többet. A pont saját ítélet, a válaszok igazolják majd.
        {picked === 0 && " Amíg nem választotok, minden iparág egyformán sorra kerül."}
      </p>
      <ul className="kn-cards">
        {items.map((k) => (
          <li key={k.key} className={k.picked ? "on" : undefined}>
            <strong>{k.score}</strong>
            <h3>{k.title}</h3>
            <p>{str(k.body["why"])}</p>
            <ul className="kn-crit">
              {CRIT.map(([id, label, max]) => {
                const v = Number(k.body[id] ?? 0);
                return (
                  <li key={id}>
                    <span>{label}</span>
                    <i style={{ "--v": v / max } as React.CSSProperties} />
                    <small>
                      {v}/{max}
                    </small>
                  </li>
                );
              })}
            </ul>
            <button
              className={k.picked ? "hub-btn main" : "hub-btn"}
              aria-pressed={k.picked}
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await actions.pick("iparag", k.key, !k.picked);
                setBusy(false);
              }}
            >
              {k.picked ? "Ebben keresünk" : "Ebben keressünk többet"}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function Profile({ k }: { k: HubKnowledge }) {
  const block = (title: string, items: string[], quote = false) =>
    items.length > 0 && (
      <div>
        <h4>{title}</h4>
        <ul className={quote ? "kn-words" : undefined}>
          {items.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </div>
    );
  return (
    <article className="kn-profile">
      <h2>{k.title}</h2>
      <p className="kn-lead">
        <b>Ki dönt:</b> {str(k.body["who"])}. {str(k.body["now"])}
      </p>
      <div className="kn-cols">
        {block("Mitől tart", list(k.body["fears"]))}
        {block("Mit szeretne", list(k.body["wants"]))}
        {block("Mit kell látnia, hogy higgyen", list(k.body["proof"]))}
        {block("Így mondják a vevők (olvasott vélemények alapján)", list(k.body["words"]), true)}
        {block("Kérdések a megbeszélésre", list(k.body["questions"]))}
      </div>
      <Sources urls={k.sources} />
    </article>
  );
}

function Questions({ items, actions }: { items: HubKnowledge[]; actions: DeskActions }) {
  return (
    <>
      <p className="kn-lead">
        Ezeket kérdezik a cégek videó előtt. A válaszok a weboldalra készültek, de magától egyik sem kerül ki. Amelyikre azt mondjátok, hogy
        jó, az mehet fel legközelebb.
      </p>
      <div className="kn-qs">
        {items.map((k) => (
          <Question key={k.key} k={k} actions={actions} />
        ))}
      </div>
    </>
  );
}

function Question({ k, actions }: { k: HubKnowledge; actions: DeskActions }) {
  const saved = str(k.body["answer"]);
  const [text, setText] = useState(saved);
  const [busy, setBusy] = useState(false);
  const send = async (picked: boolean) => {
    setBusy(true);
    await actions.pick("kerdes", k.key, picked, text.trim());
    setBusy(false);
  };
  const missing = str(k.body["missing"]);
  const hole = /\[[^\]\n]{2,60}\]/.test(text);
  return (
    <details>
      <summary>
        <span>{k.title}</span>
        <em>{k.picked ? "jóváhagyva" : missing ? "kell még hozzá valami" : "átnézésre vár"}</em>
      </summary>
      <textarea aria-label={`Válasz: ${k.title}`} value={text} maxLength={3000} rows={7} onChange={(e) => setText(e.target.value)} />
      {missing && <p className="kn-miss">{missing}</p>}
      <div className="kn-act">
        <button className="hub-btn main" disabled={busy || hole || !text.trim() || (k.picked && text.trim() === saved)} onClick={() => void send(true)}>
          Jó így
        </button>
        {k.picked && (
          <button className="hub-btn" disabled={busy} onClick={() => void send(false)}>
            Visszavonom
          </button>
        )}
      </div>
      <Sources urls={k.sources} />
    </details>
  );
}

function Rivals({ items, actions }: { items: HubKnowledge[]; actions: DeskActions }) {
  const [busy, setBusy] = useState(false);
  const offered = items.filter((k) => k.body["suggest"]);
  const choose = async (key: string, yes: boolean) => {
    setBusy(true);
    await actions.pick("verseny", key, yes);
    setBusy(false);
  };
  const sum = items.find((k) => k.key === "osszegzes");
  const firms = items.filter((k) => k !== sum && !k.body["suggest"] && !k.body["skip"]).sort((a, b) => Number(b.body["active"] ?? 0) - Number(a.body["active"] ?? 0));
  return (
    <>
      {sum && (
        <div className="kn-lead">
          {list(sum.body["points"]).map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      )}
      {offered.length > 0 && (
        <section className="ch-kind">
          <h2>Figyeljük őket is?</h2>
          <ul className="kn-cards">
            {offered.map((k) => (
              <li key={k.key}>
                <h3>{k.title}</h3>
                <p>{str(k.body["message"])}</p>
                <Sources urls={k.sources} />
                <p className="kn-act">
                  <button className="hub-btn main" disabled={busy} onClick={() => void choose(k.key, true)}>
                    Figyeljük
                  </button>
                  <button className="hub-btn" disabled={busy} onClick={() => void choose(k.key, false)}>
                    Nem kell
                  </button>
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <ul className="hub-list">
        {firms.map((k) => (
          <li key={k.key}>
            <div>
              <b>{k.title}</b>
              <span>{str(k.body["message"]) || "Most nem hirdet."}</span>{" "}
              {k.sources[0] && Number(k.body["active"]) > 0 && (
                <a className="kn-link" href={k.sources[0]} target="_blank" rel="noreferrer">
                  Egy hirdetésük
                </a>
              )}
            </div>
            <em>
              {Number(k.body["active"] ?? 0)} futó
              {Number(k.body["fresh"] ?? 0) > 0 && `, ${k.body["fresh"]} új`}
            </em>
          </li>
        ))}
      </ul>
      <p className="kn-src">
        A futó hirdetések számát a Meta nyilvános Hirdetéstára adja. Hogy melyik működik, azt nem mutatja, erre csak a futási idő utal.
        {firms[0] && ` Frissítve: ${day(firms[0].updatedAt)}`}
      </p>
    </>
  );
}
