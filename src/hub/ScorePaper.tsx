import { useEffect, useRef, useState } from "react";
import type { HubScorePart } from "../lib/hub/types";
import { PART } from "./work";

export type Own = Record<string, number>;
/** A már elmentett saját pontok. */
export const ownOf = (parts: HubScorePart[]): Own =>
  Object.fromEntries(parts.filter((p) => p.own).map((p) => [p.key, p.points]));
/** Mennyit adott a kereső. null, ha nem tudta megítélni. */
const autoOf = (p: HubScorePart) => (p.own ? (p.auto ?? null) : p.known ? p.points : null);
/** A pontok úgy, ahogy a nyitott lapon állnak, mentés előtt is. */
export const applyOwn = (parts: HubScorePart[], own: Own): HubScorePart[] =>
  parts.map((p) => {
    const auto = autoOf(p);
    return p.key in own
      ? { ...p, points: own[p.key]!, known: true, own: true, auto }
      : { ...p, points: auto ?? 0, known: auto !== null, own: false };
  });

/** Pontozólap: szempontonként egy skála. A vékony jel mutatja, hol állt a kereső. */
export function ScorePaper({
  parts,
  own,
  at,
  note,
  change,
  save,
  close,
}: {
  parts: HubScorePart[];
  own: Own;
  /** ennél a szempontnál nyílt meg */
  at: string;
  note: string;
  change: (own: Own) => void;
  save: (note: string) => Promise<void>;
  close: () => void;
}) {
  const [text, setText] = useState(note);
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const input = list.current?.querySelector<HTMLInputElement>(`[name="${at}"]`);
    input?.focus({ preventScroll: true });
    input?.closest("fieldset")?.scrollIntoView({ block: "nearest" });
  }, [at]);
  const rows = applyOwn(parts, own);
  const total = rows.reduce((sum, p) => sum + p.points, 0);
  const machine = parts.reduce((sum, p) => sum + (autoOf(p) ?? 0), 0);
  const mine = Object.keys(own).length > 0;
  return (
    <form
      ref={list}
      className="sc"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        await save(text.trim());
        setBusy(false);
      }}
    >
      <p className="sc-sum">
        <b>{total}</b>
        <span>{mine ? `A kereső szerint ${machine}` : "Húzd át, ha máshogy látjátok"}</span>
      </p>
      {rows.map((p) => {
        const auto = autoOf(p);
        const back = () => {
          const next = { ...own };
          delete next[p.key];
          change(next);
        };
        return (
          <fieldset key={p.key}>
            <label>
              <span>{PART[p.key] ?? p.key}</span>
              <b>{p.known ? p.points : "?"}</b>
              <small>/{p.max}</small>
              <input
                type="range"
                name={p.key}
                min={0}
                max={p.max}
                value={p.points}
                style={
                  {
                    "--n": p.max,
                    "--v": p.points / p.max,
                    "--auto": auto === null ? -1 : auto / p.max,
                  } as React.CSSProperties
                }
                aria-valuetext={`${p.points} pont a ${p.max}-ból`}
                onChange={(e) => change({ ...own, [p.key]: Number(e.target.value) })}
              />
            </label>
            <p>
              {auto === null ? "A kereső nem tudta megítélni" : `A kereső: ${auto}`}
              {auto !== null && p.why ? `, ${p.why}` : ""}
              {p.own && (
                <button type="button" onClick={back}>
                  Visszaállítom
                </button>
              )}
            </p>
          </fieldset>
        );
      })}
      {mine && (
        <label className="sc-note">
          Miért látjátok máshogy? (nem kötelező)
          <input value={text} maxLength={300} onChange={(e) => setText(e.target.value)} />
        </label>
      )}
      <div className="st-btns">
        <button className="main" disabled={busy}>
          Mentés
        </button>
        <button type="button" onClick={close}>
          Mégse
        </button>
      </div>
    </form>
  );
}
