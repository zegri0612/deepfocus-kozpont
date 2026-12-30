import { useState } from "react";
import type { HubCompany, HubCompanyForm } from "../lib/hub/types";

const OWNERS = ["Zoli", "Tamás", "Adrián"];
const formOf = (c?: HubCompany): HubCompanyForm => ({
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
});

/** Cég vagy ismerős felvétele, és a meglévők adatainak javítása. */
export function CompanyForm({
  company,
  save,
  close,
}: {
  company?: HubCompany;
  save: (form: HubCompanyForm) => Promise<boolean>;
  close: () => void;
}) {
  const [f, setF] = useState(() => formOf(company));
  const [busy, setBusy] = useState(false);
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
      {field("name", "Cég neve")}
      {field("contactName", "Kivel beszélünk")}
      {field("industry", "Mivel foglalkozik")}
      {field("website", "Weboldal", "url")}
      {field("email", "E-mail", "email")}
      {field("phone", "Telefon", "tel")}
      <label>
        Kié a feladat
        <select value={f.owner} onChange={(e) => setF({ ...f, owner: e.target.value })}>
          <option value="">Még senkié</option>
          {OWNERS.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </label>
      {field("nextStep", "Következő teendő")}
      {field("nextAt", "Mikor", "date")}
      {!company && (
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
          Mentés
        </button>
        <button type="button" onClick={close}>
          Mégse
        </button>
      </div>
    </form>
  );
}
