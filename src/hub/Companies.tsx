import { useMemo, useState } from "react";
import { STATUS, type HubCompany, type HubData } from "../lib/hub/types";
import { CompanyForm } from "./CompanyForm";
import { ICONS } from "./iconset";
import type { DeskActions } from "./Studio";
import { ALL, byTrade, day, iconOf, iso, runNote, TABS, tabOf, type Offer, type Tab } from "./work";
import "./studio.css";

const TITLE = { video: "Akinek videó kell", web: "Akinek weboldal kell", partner: "Ügynökségek, akiknek gyárthatunk" };

/** Egy lista cégei szakmák szerint. A kártyán az a tárgy áll, amit árulnak; kattintásra a Műteremben nyílik meg. */
export function Companies({
  offer,
  data,
  actions,
  notice,
  onOpen,
}: {
  offer: Offer;
  data: HubData;
  actions: DeskActions;
  notice: string;
  onOpen: (id: string) => void;
}) {
  const today = iso(new Date());
  const [tab, setTab] = useState<Tab | typeof ALL | null>(null);
  const [trade, setTrade] = useState("");
  const [adding, setAdding] = useState(false);
  const { all, groups } = useMemo(() => {
    const all = data.companies.filter((c) => c.offer === offer);
    const groups = new Map<Tab, HubCompany[]>(TABS.map(([t]) => [t, []]));
    for (const c of all) groups.get(tabOf(c))!.push(c);
    return { all, groups };
  }, [data.companies, offer]);
  const current = tab ?? TABS.find(([t]) => groups.get(t)!.length)?.[0] ?? "jo";
  const list = current === ALL ? all : groups.get(current)!;
  const trades = byTrade(list, (c) => c);
  const picked = trades.some(([name]) => name === trade) ? trade : "";
  const run = runNote(data.runs, offer);
  return (
    <section className="hub-wrap co">
      <div className="co-top">
        <h1>{TITLE[offer]}</h1>
        {!adding && (
          <button className="hub-btn main" onClick={() => setAdding(true)}>
            Cég vagy ismerős felvétele
          </button>
        )}
      </div>
      <p className={run.bad ? "co-run bad" : "co-run"}>{run.text}</p>
      {notice && (
        <p className="hub-notice" role="alert">
          {notice}
        </p>
      )}
      {adding && (
        <div className="co-new">
          <CompanyForm offer={offer} save={actions.save} close={() => setAdding(false)} />
        </div>
      )}
      <div className="co-tabs">
        {[...TABS.map(([t, label]) => [t, label, groups.get(t)!.length] as const), [ALL, "Összes", all.length] as const].map(
          ([t, label, n]) => (
            <button key={t} aria-pressed={t === current} onClick={() => setTab(t)}>
              {label} <i>{n}</i>
            </button>
          ),
        )}
      </div>
      {trades.length > 1 && (
        <div className="co-trades" role="group" aria-label="Szakma">
          <button aria-pressed={!picked} onClick={() => setTrade("")}>
            Minden szakma
          </button>
          {trades.map(([name, items]) => (
            <button key={name} aria-pressed={name === picked} onClick={() => setTrade(name)}>
              {name} <i>{items.length}</i>
            </button>
          ))}
        </div>
      )}
      {trades
        .filter(([name]) => !picked || name === picked)
        .map(([name, items]) => (
          <section key={name} className="co-row">
            <div>
              <h2>{name}</h2>
              <p>{items.length} cég</p>
            </div>
            <ul className="co-grid">
              {items.map((c) => (
                <Card key={c.id} c={c} today={today} open={() => onOpen(c.id)} />
              ))}
            </ul>
          </section>
        ))}
      {!list.length && <p className="hub-empty">Ebben a csoportban még nincs cég.</p>}
    </section>
  );
}

function Card({ c, today, open }: { c: HubCompany; today: string; open: () => void }) {
  const icon = iconOf(c);
  const late = c.nextAt && c.nextAt <= today && c.status !== "elveszett";
  return (
    <li>
      <button style={{ background: ICONS[icon]!.bg }} onClick={open}>
        <img src={`hub/ikon/${icon}.webp`} alt="" loading="lazy" width={400} height={400} />
        {c.score !== null && <strong>{c.score}</strong>}
        <b>{c.name}</b>
        <span className={late ? "late" : undefined}>
          {c.nextAt && c.status !== "elveszett"
            ? `${c.nextStep || "Teendő"}, ${c.nextAt === today ? "ma" : day(c.nextAt)}`
            : (c.via ?? c.industry ?? STATUS[c.status] ?? c.status)}
        </span>
      </button>
    </li>
  );
}
