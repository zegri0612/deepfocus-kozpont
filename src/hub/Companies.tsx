import { useMemo, useState } from "react";
import { STATUS, type HubCompany, type HubData } from "../lib/hub/types";
import { CompanyForm } from "./CompanyForm";
import { ICONS } from "./iconset";
import type { DeskActions } from "./Studio";
import { day, iconOf, iso, OFFER, runNotes, TABS, tabOf, type Tab } from "./work";
import "./studio.css";

/** Minden cég egy színes kártya, azzal a tárggyal, amit árul. Kattintásra a Műteremben nyílik meg. */
export function Companies({
  data,
  actions,
  notice,
  onOpen,
}: {
  data: HubData;
  actions: DeskActions;
  notice: string;
  onOpen: (id: string) => void;
}) {
  const today = iso(new Date());
  const [tab, setTab] = useState<Tab | null>(null);
  const [offer, setOffer] = useState<"video" | "web" | null>(null);
  const [adding, setAdding] = useState(false);
  const groups = useMemo(() => {
    const g = new Map<Tab, HubCompany[]>(TABS.map(([t]) => [t, []]));
    for (const c of data.companies) if (!offer || c.offer === offer) g.get(tabOf(c))!.push(c);
    return g;
  }, [data.companies, offer]);
  const current = tab ?? TABS.find(([t]) => groups.get(t)!.length)?.[0] ?? "jo";
  const list = groups.get(current)!;
  const count = (o: "video" | "web") => data.companies.filter((c) => c.offer === o).length;
  return (
    <section className="hub-wrap co">
      <div className="co-top">
        <h1>Cégek</h1>
        {!adding && (
          <button className="hub-btn main" onClick={() => setAdding(true)}>
            Cég vagy ismerős felvétele
          </button>
        )}
      </div>
      {runNotes(data.runs).map((run) => (
        <p key={run.text} className={run.bad ? "co-run bad" : "co-run"}>
          {run.text}
        </p>
      ))}
      {notice && (
        <p className="hub-notice" role="alert">
          {notice}
        </p>
      )}
      {adding && (
        <div className="co-new">
          <CompanyForm save={actions.save} close={() => setAdding(false)} />
        </div>
      )}
      <div className="co-offer" role="group" aria-label="Mit ajánlunk nekik">
        <button aria-pressed={!offer} onClick={() => setOffer(null)}>
          Mind
        </button>
        {(["video", "web"] as const).map((o) => (
          <button key={o} aria-pressed={offer === o} onClick={() => setOffer(o)}>
            {OFFER[o]} <i>{count(o)}</i>
          </button>
        ))}
      </div>
      <div className="co-tabs">
        {TABS.map(([t, label]) => (
          <button key={t} aria-pressed={t === current} onClick={() => setTab(t)}>
            {label} <i>{groups.get(t)!.length}</i>
          </button>
        ))}
      </div>
      {list.length ? (
        <ul className="co-grid">
          {list.map((c) => {
            const icon = iconOf(c);
            const late = c.nextAt && c.nextAt <= today && c.status !== "elveszett";
            return (
              <li key={c.id}>
                <button style={{ background: ICONS[icon]!.bg }} onClick={() => onOpen(c.id)}>
                  <img
                    src={`hub/ikon/${icon}.webp`}
                    alt=""
                    loading="lazy"
                    width={400}
                    height={400}
                  />
                  {c.score !== null && <strong>{c.score}</strong>}
                  {c.offer === "web" && <em>Weboldal</em>}
                  <b>{c.name}</b>
                  <span className={late ? "late" : undefined}>
                    {c.nextAt && c.status !== "elveszett"
                      ? `${c.nextStep || "Teendő"}, ${c.nextAt === today ? "ma" : day(c.nextAt)}`
                      : (c.industry ?? STATUS[c.status] ?? c.status)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="hub-empty">Ebben a csoportban még nincs cég.</p>
      )}
    </section>
  );
}
