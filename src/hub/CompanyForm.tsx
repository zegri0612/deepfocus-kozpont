import { useState } from "react";
import { TEAM, type HubCompany, type HubCompanyForm } from "../lib/hub/types";
import { iconFor, ICONS } from "./iconset";
import { central, OFFER, OFFERS, type Offer } from "./work";

export const formOf = (offer: Offer, c?: HubCompany): HubCompanyForm => ({
  ...(c ? { id: c.id } : {}),
  name: c?.name ?? "",
  website: c?.website ?? "",
  industry: c?.industry ?? "",
  email: c?.email ?? "",
  phone: c?.phone ?? "",
  contactName: c?.contactName ?? "",
  owner: c?.owner ?? "",
  nextStep: c?.nextStep ?? "",
  nextAt: c?.nextAt ?? "",
  known: c?.warmth === "ismeros",
  icon: c?.icon ?? "",
  offer: c?.offer ?? offer,
});

/** Cég vagy ismerős felvétele, és a meglévők adatainak javítása. */
export function CompanyForm({
  company,
  offer = "video",
  via,
  save,
  close,
}: {
  company?: HubCompany;
  /** új cégnél az a lista, amelyikről felveszik */
  offer?: Offer;
  /** új cégnél: ki ajánlotta, vagy melyik eseményen találkoztunk; ilyenkor rögtön levél is készül */
  via?: { text: string; referrerId?: string; metAt?: string };
  save: (form: HubCompanyForm) => Promise<boolean>;
  close: () => void;
}) {
  const [f, setF] = useState<HubCompanyForm>(() => ({
    ...formOf(offer, company),
    ...(via ? { topic: "", ...(via.referrerId ? { referrerId: via.referrerId } : { metAt: via.metAt! }) } : {}),
  }));
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const auto = iconFor(`${f.industry} ${f.name}`);
  const icon = f.icon || auto;
  const choose = (value: string) => {
    setF({ ...f, icon: value });
    setOpen(false);
  };
  const field = (key: keyof HubCompanyForm, label: string, type = "text") => (
    <label>
      {label}
      <input
        type={type}
        value={String(f[key] ?? "")}
        maxLength={200}
        required={key === "name"}
        placeholder={type === "url" ? "https://" : undefined}
        onChange={(e) => setF({ ...f, [key]: e.target.value })}
      />
    </label>
  );
  return (
    <form
      className="hub-co-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const ok = await save(f);
        setBusy(false);
        if (ok) close();
      }}
    >
      {via && <p className="co-via">{via.text}</p>}
      {field("name", "Cég neve")}
      {field("contactName", "Kivel beszélünk")}
      {field("industry", "Mivel foglalkozik")}
      {field("website", "Weboldal", "url")}
      {field("email", "E-mail", "email")}
      {field("phone", "Telefon", "tel")}
      {via && field("topic", via.referrerId ? "Mire lenne szükségük" : "Miről beszéltetek")}
      <label>
        Melyik listára
        <select value={f.offer} onChange={(e) => setF({ ...f, offer: e.target.value as Offer })}>
          {OFFERS.map((o) => (
            <option key={o} value={o}>
              {OFFER[o]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Kié a feladat
        <select value={f.owner} onChange={(e) => setF({ ...f, owner: e.target.value })}>
          <option value="">Még senkié</option>
          {TEAM.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </label>
      {!via && field("nextStep", "Következő teendő")}
      {!via && field("nextAt", "Mikor", "date")}
      <div className="ic">
        <span>Tárgy a képen</span>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          <img src={`hub/ikon/${icon}.webp`} alt="" width={400} height={400} />
          {ICONS[icon]!.name}
          <small>{open ? "Bezárom" : "Csere"}</small>
        </button>
        {open && (
          <ul>
            {[auto, ...Object.keys(ICONS).filter((k) => k !== auto)].map((k) => (
              <li key={k}>
                <button
                  type="button"
                  title={k === auto ? `${ICONS[k]!.name} (az oldal ezt választaná)` : ICONS[k]!.name}
                  aria-label={ICONS[k]!.name}
                  aria-pressed={k === icon}
                  style={{ background: ICONS[k]!.bg }}
                  onClick={() => choose(k === auto ? "" : k)}
                >
                  <img src={`hub/ikon/${k}.webp`} alt="" loading="lazy" width={400} height={400} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {f.email.trim() && !central(f.email) && <Consent on={Boolean(f.consent)} set={(consent) => setF({ ...f, consent })} />}
      {!company && !via && (
        <label className="hub-check">
          <input
            type="checkbox"
            checked={f.known}
            onChange={(e) => setF({ ...f, known: e.target.checked })}
          />
          Ismerjük személyesen
        </label>
      )}
      <div className="st-btns">
        <button className="main" disabled={busy || !f.name.trim()}>
          {via ? "Mentés, és kész a levél" : "Mentés"}
        </button>
        <button type="button" onClick={close}>
          Mégse
        </button>
      </div>
    </form>
  );
}

/** Névre szóló címnél jelöljük, hogy az illető hozzájárult-e a levélhez. Enélkül a levél nem jelölhető elküldöttnek. */
export function Consent({ on, set }: { on: boolean; set: (v: boolean) => void }) {
  return (
    <label className="hub-check">
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} />
      Névre szóló cím, és hozzájárult, hogy írjunk neki
    </label>
  );
}
