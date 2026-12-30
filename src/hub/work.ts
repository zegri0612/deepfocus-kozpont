import type { CompanyEvent, HubAsset, HubCompany, HubData, HubRun, HubScorePart } from "../lib/hub/types";
import { HOPEFUL, TRIAL_END, WEB_GOOD, WEB_HOPEFUL } from "../lib/finder/limits";
import { iconFor, ICONS, TRADES } from "./iconset";

/** A napi munka logikája: mi kerül a Műterembe, milyen sorrendben, és mi következhet utána. */
export const GOOD = 70;
const RESERVE = 50;
const open = (c: HubCompany, key: string) =>
  c.status === "uj" && !c.exclude && c.parts.some((p) => p.key === key && !p.known);
/** Amit a gép nem lát, arra egy kattintással az ember felel: videónál az Instagram, weboldalnál a kinézet. */
export const openSocial = (c: HubCompany) => open(c, "keves_video");
export const openLook = (c: HubCompany) => open(c, "kinezet");
export const OFFER = { video: "Videó", web: "Weboldal" } as const;
export type Offer = keyof typeof OFFER;
export const OFFERS = ["video", "web"] as const;

export const PART: Record<string, string> = {
  arszint: "Árszint",
  meret: "Cég mérete",
  keves_video: "Kevés videó a social oldalán",
  web_video: "Nincs videó a főoldalon",
  latvany: "Van mit filmezni",
  mozdul: "Most mozdul valami",
  kinezet: "Elavult a kinézete",
  mobil: "Nincs telefonos nézete",
  kora: "Régi technika",
  lepes: "Nem lehet rajta továbblépni",
};
/** Üres pontozólap annak, akiről a kereső nem tud semmit, például egy kézzel felvett ismerősnek. */
const blank = (list: [string, number][]): HubScorePart[] =>
  list.map(([key, max]) => ({ key, max, points: 0, known: false }));
export const BLANK = {
  video: blank([
    ["arszint", 20],
    ["meret", 15],
    ["keves_video", 25],
    ["web_video", 10],
    ["latvany", 15],
    ["mozdul", 15],
  ]),
  web: blank([
    ["kinezet", 40],
    ["mobil", 20],
    ["lepes", 10],
    ["kora", 5],
    ["arszint", 15],
    ["meret", 10],
  ]),
};
export const CHANNEL: Record<string, string> = {
  email: "E-mail",
  linkedin: "LinkedIn-üzenet",
  ismeros: "Üzenet ismerősnek",
  partner: "Üzenet partnernek",
  poszt: "Poszt",
  hirdetes: "Hirdetés",
};
/** Ami az adott állapotban következhet. Az első a fő gomb. */
export const STEPS: Record<string, [CompanyEvent, string][]> = {
  uj: [
    ["megkerestuk", "Megkerestük"],
    ["most_nem", "Most nem"],
    ["nem_erdekli", "Nem hozzánk való"],
  ],
  folyamatban: [
    ["valasz", "Válaszolt"],
    ["megbeszeles", "Megbeszélés lett"],
    ["most_nem", "Most nem"],
    ["nem_erdekli", "Nem érdekli"],
  ],
  valaszolt: [
    ["megbeszeles", "Megbeszélés lett"],
    ["most_nem", "Most nem"],
    ["nem_erdekli", "Nem érdekli"],
  ],
  megbeszeles: [
    ["ajanlat", "Ajánlat elküldve"],
    ["ugyfel", "Ügyfél lett"],
    ["most_nem", "Most nem"],
    ["nem_erdekli", "Nem érdekli"],
  ],
  ajanlat: [
    ["ugyfel", "Ügyfél lett"],
    ["most_nem", "Most nem"],
    ["nem_erdekli", "Nem érdekli"],
  ],
  kesobb: [
    ["megkerestuk", "Megkerestük"],
    ["nem_erdekli", "Nem érdekli"],
  ],
};
STEPS["csend"] = STEPS["folyamatban"]!;

export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const day = (v: string) =>
  new Date(v.length > 10 ? v : `${v}T12:00:00`).toLocaleDateString("hu-HU", {
    month: "long",
    day: "numeric",
  });
/** Általános céges cím, nem egy ember neve. Ugyanez a szabály él a zárt részben is. */
export const central = (mail: string) =>
  /^(info|iroda|hello|kapcsolat|contact|marketing|sales|office|ugyfelszolgalat|recepcio|reception|reservations?|booking|titkarsag|ertekesites|rendeles|szerviz|bolt|shop|store|webshop|showroom|studio|hotel|foglalas)[0-9]*@/i.test(
    mail.trim(),
  );
export const web = (v: string) => v.replace(/^https?:\/\/(www\.)?|\/$/g, "");
export const iconOf = (c: HubCompany | null, channel?: string) =>
  c ? (c.icon && ICONS[c.icon] ? c.icon : iconFor(`${c.industry ?? ""} ${c.name}`)) : channel === "hirdetes" ? "mikrofon" : "laptop";

const TRADE = new Map(TRADES.flatMap(([name, icons]) => icons.map((i) => [i, name] as const)));
export const tradeOf = (c: HubCompany) => TRADE.get(iconOf(c)) ?? "Egyéb üzlet";
/** Szakmánként csoportosít, a szakmák rögzített sorrendjében. Üres szakma nem jelenik meg. */
export const byTrade = <T,>(list: T[], of: (item: T) => HubCompany | null): [string, T[]][] =>
  TRADES.map(([name]): [string, T[]] => [
    name,
    list.filter((item) => {
      const c = of(item);
      return c && tradeOf(c) === name;
    }),
  ]).filter(([, items]) => items.length);

export type Tab = "jo" | "tartalek" | "folyamatban" | "ismeros" | "tobbi";
export const TABS: [Tab, string][] = [
  ["jo", "Keressük meg"],
  ["folyamatban", "Folyamatban"],
  ["ismeros", "Ismerősök"],
  ["tartalek", "Tartalék"],
  ["tobbi", "A többi"],
];
export const ALL = "mind";
/** Akinek jól néz ki az oldala, annak nem ajánlunk újat. */
const pretty = (c: HubCompany) =>
  c.offer === "web" && c.parts.some((p) => p.key === "kinezet" && p.known && p.points === 0);
export function tabOf(c: HubCompany): Tab {
  if (["folyamatban", "valaszolt", "megbeszeles", "ajanlat", "kesobb", "csend"].includes(c.status))
    return "folyamatban";
  if (c.status !== "uj") return "tobbi";
  if (c.warmth === "ismeros") return "ismeros";
  if (pretty(c)) return "tobbi";
  if (c.offer === "web") {
    const score = c.score ?? 0;
    return score >= (openLook(c) ? WEB_HOPEFUL : WEB_GOOD) ? "jo" : score >= WEB_HOPEFUL ? "tartalek" : "tobbi";
  }
  if ((c.score ?? 0) >= GOOD || (openSocial(c) && c.score! >= HOPEFUL)) return "jo";
  return c.score === null || c.score >= RESERVE ? "tartalek" : "tobbi";
}

export type Task = {
  key: string;
  icon: string;
  title: string;
  /** egy mondat a sorban: mit kell vele csinálni */
  todo: string;
  company: HubCompany | null;
  /** a cég döntésre váró vagy kiküldhető szövegei; ha több van, közülük lehet választani */
  assets: HubAsset[];
};

const waits = (a: HubAsset) =>
  a.channel !== "telefon" &&
  (a.approval === "var" || (a.approval === "jovahagyva" && !a.sentAt && a.companyId !== null));

/** A mai sor egy listára, videóra vagy weboldalra: előbb ami esedékes, aztán a kész vázlatok, végül a legjobb új cégek. */
export function buildQueue(data: HubData, today: string, focus: string | null, offer: Offer): Task[] {
  const companies = data.companies.filter((c) => c.offer === offer);
  const byId = new Map(data.companies.map((c) => [c.id, c]));
  const early = (s: string | null | undefined) => !s || s === "uj" || s === "folyamatban";
  // Ami nem céghez készült, az a videós sorban van.
  const drafts = data.assets.filter(
    (a) => {
      const c = a.companyId ? byId.get(a.companyId) : undefined;
      return waits(a) && early(a.companyStatus) && (c?.offer ?? "video") === offer && !(c && pretty(c));
    },
  );
  const task = (c: HubCompany | null, assets: HubAsset[]): Task => {
    const a = assets[0];
    const late = c?.nextAt && c.nextAt < today;
    return {
      key: c?.id ?? a!.id,
      icon: iconOf(c, a?.channel),
      title: c?.name ?? a?.company ?? CHANNEL[a!.channel] ?? "Vázlat",
      todo: a
        ? assets.length > 1
          ? `${assets.length} vázlat közül választhatsz`
          : a.approval === "jovahagyva"
            ? "Jóváhagyva, küldheted"
            : c && !c.email && a.channel === "email"
              ? "Cím kell hozzá"
              : "Kész a szöveg, nézd át"
        : c!.nextAt && c!.nextAt <= today
          ? `${c!.nextStep || "Teendő"}${late ? `, ${day(c!.nextAt)} óta vár` : ""}`
          : c!.nextStep || (c!.status === "uj" ? "Új cég, még nincs szöveg" : "Nincs mai teendő"),
      company: c,
      assets,
    };
  };
  const seen = new Set<string>();
  const list: Task[] = [];
  const add = (c: HubCompany | null, assets: HubAsset[]) => {
    const key = c?.id ?? assets[0]!.id;
    if (seen.has(key)) return;
    seen.add(key);
    list.push(task(c, assets));
  };
  const draftsOf = (id: string) => drafts.filter((a) => a.companyId === id);
  const picked = focus ? byId.get(focus) : undefined;
  if (picked?.offer === offer) add(picked, draftsOf(picked.id));
  companies
    .filter((c) => c.nextAt && c.nextAt <= today && !["elveszett", "ugyfel"].includes(c.status))
    .sort((a, b) => a.nextAt!.localeCompare(b.nextAt!))
    .forEach((c) => add(c, draftsOf(c.id)));
  drafts
    .map((a) => [a.companyId ? (byId.get(a.companyId) ?? null) : null, a] as const)
    // Akit már megkerestünk, annak a másik vázlata a következő teendő napjáig pihen.
    .filter(([c]) => !c?.nextAt || c.nextAt <= today)
    .sort((a, b) => (b[0]?.score ?? 0) - (a[0]?.score ?? 0))
    .forEach(([c, a]) => add(c, c ? draftsOf(c.id) : [a]));
  companies
    .filter((c) => tabOf(c) === "jo" && !c.nextAt)
    .slice(0, 5)
    .forEach((c) => add(c, []));
  return list;
}

/** A legutóbbi munkanap, amikorra keresésnek kellett futnia (a mait délelőtt 9-től számítjuk). */
function expected(now: Date, kind: string): string {
  const d = new Date(now);
  if (d.getHours() < 9) d.setDate(d.getDate() - 1);
  while (d.getDay() % 6 === 0) d.setDate(d.getDate() - 1);
  return `${kind}-${iso(d)}`;
}

type Note = { text: string; bad: boolean; missed?: boolean };
/** A lista napi keresésének állapota egy mondatban. */
export function runNote(runs: HubRun[], offer: Offer): Note {
  const [kind, name] = offer === "web" ? ["webkereso", "weboldalas"] : ["cegkereso", "videós"];
  const last = runs
    .filter((r) => r.key.startsWith(`${kind}-`))
    .reduce<HubRun | null>((a, r) => (!a || r.key > a.key ? r : a), null);
  if (!last) return { text: `A ${name} keresés még nem indult el.`, bad: false };
  const date = day(last.key.slice(10));
  if (iso(new Date()) > TRIAL_END && last.key.slice(10) >= TRIAL_END)
    return { text: `A ${name} keresés próbahete ${day(TRIAL_END)} véget ért.`, bad: false };
  if (last.key < expected(new Date(), kind))
    return { text: `Kimaradt a ${name} keresés. Utoljára ${date} futott.`, bad: true, missed: true };
  if (last.status === "fut") {
    const stuck = Date.now() - new Date(last.startedAt).getTime() > 3 * 3600_000;
    return stuck
      ? { text: `A ${name} keresés (${date}) elakadt.`, bad: true, missed: true }
      : { text: `Most fut a ${name} keresés.`, bad: false };
  }
  return last.status === "hiba"
    ? { text: `A legutóbbi ${name} keresés (${date}) nem lett teljes. ${last.detail ?? ""}`, bad: true }
    : { text: `Legutóbbi ${name} keresés: ${date} ${last.detail ?? ""}`, bad: false };
}
