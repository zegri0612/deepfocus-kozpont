import { API } from "../../config";
import type { ChanceStatus, CompanyEvent, HubCompanyForm, HubData, HubResult } from "./types";

/** A zárt rész a Supabase-ben fut. Belépéskor aláírt jegyet ad, azt kell minden kéréshez csatolni. */
const KEY = "df_kozpont";
let ticket = "";
try {
  ticket = localStorage.getItem(KEY) ?? "";
} catch {
  // Tárhely nélkül csak az oldal bezárásáig marad belépve.
}
const keep = (value: string) => {
  ticket = value;
  try {
    if (value) localStorage.setItem(KEY, value);
    else localStorage.removeItem(KEY);
  } catch {
    // lásd fent
  }
};

async function call<T>(fn: string, data: object = {}): Promise<T> {
  const res = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-kozpont": ticket },
    body: JSON.stringify({ fn, data }),
  });
  if (!res.ok) throw new Error(`kozpont ${res.status}`);
  return (await res.json()) as T;
}

type SignIn = { result: "ok" | "wrong" | "blocked" | "unconfigured"; wait: number; ticket?: string };
export const hubSignIn = async ({ data }: { data: { password: string } }) => {
  const r = await call<SignIn>("signIn", data);
  if (r.ticket) keep(r.ticket);
  return r;
};
export const hubGateWait = () => call<{ wait: number }>("gateWait");
export const hubSignOut = async () => {
  keep("");
  return { ok: true as const };
};
export const hubLoad = async (): Promise<HubResult<{ data: HubData }>> =>
  ticket ? call("load") : { ok: false, reason: "locked" };

type Done = Promise<HubResult<object>>;
export const hubDecide = ({
  data,
}: {
  data: { id: string; approve: boolean; body: string; subject: string };
}): Done => call("decide", data);
export const hubMarkSent = ({ data }: { data: { id: string } }): Done => call("markSent", data);
export const hubSocial = ({ data }: { data: { id: string; videos: number | null } }): Done =>
  call("social", data);
export const hubSiteLook = ({ data }: { data: { id: string; look: "elavult" | "kozepes" | "szep" } }): Done =>
  call("siteLook", data);
/** A cég weboldalának képe, ha készült. */
export const hubShot = async (id: string): Promise<string | null> => {
  const r = await call<HubResult<{ shot: string | null }>>("shot", { id });
  if (!r.ok) throw new Error("nincs kép");
  return r.shot;
};
export const hubScore = ({
  data,
}: {
  data: { id: string; points: Record<string, number>; note: string };
}): Done => call("score", data);
export const hubChance = ({
  data,
}: {
  data: { id: string; status: ChanceStatus; who: string[]; note: string };
}): Done => call("chance", data);
export const hubPick = ({
  data,
}: {
  data: { kind: "iparag" | "kerdes" | "verseny"; key: string; picked: boolean; answer?: string };
}): Done => call("pick", data);
export const hubCompanyEvent = ({
  data,
}: {
  data: { id: string; kind: CompanyEvent; note: string };
}): Done => call("event", data);
export const hubSaveCompany = ({ data }: { data: HubCompanyForm }): Done => call("save", data);
