import type { CompanyEvent, HubAsset, HubChance, HubCompany, HubData, HubRun, HubScorePart } from "../lib/hub/types";
import { HOPEFUL, PARTNER_GOOD, PARTNER_RESERVE, TRIAL_END, WEB_GOOD, WEB_HOPEFUL } from "../lib/finder/limits";
import { iconFor, ICONS, TRADES } from "./iconset";

/** A napi munka logikája: mi kerül a Műterembe, milyen sorrendben, és mi következhet utána. */
export const GOOD = 70;
const RESERVE = 50;
const open = (c: HubCompany, key: string) =>
  c.status === "uj" && !c.exclude && c.parts.some((p) => p.key === key && !p.known);
/** Amit a gép nem lát, arra egy kattintással az ember felel: videónál az Instagram, weboldalnál a kinézet. */
export const openSocial = (c: HubCompany) => open(c, "keves_video");
export const openLook = (c: HubCompany) => open(c, "kinezet");
/** A harmadik lista ügynökségekből áll: nekik mi gyártunk, az ügyfél az övék. */
export const OFFER = { video: "Videó", web: "Weboldal", partner: "Ügynökség" } as const;
export type Offer = keyof typeof OFFER;
export const OFFERS = ["video", "web", "partner"] as const;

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
  sajat_video: "Nincs saját videós csapatuk",
  videoigeny: "Van mihez videót adni",
  ugyfelkor: "Jó ügyfeleik vannak",
  elo: "Mostanában is aktívak",
  kozonseg: "A vevőink járnak oda",
  talalkozas: "Könnyű beszélgetni",
  jegyar: "Megfizethető jegy",
  lista: "Tudjuk, kik lesznek ott",
  referencia: "Referencia nélkül is van esély",
  illik: "Ezt csináljuk",
  haszon: "Amit hozhat",
  ido: "Van idő elkészíteni",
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
  partner: blank([
    ["sajat_video", 35],
    ["videoigeny", 25],
    ["ugyfelkor", 20],
    ["elo", 10],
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
  ajanlas: "Ajánláskérés",
  koszonet: "Köszönet",
};
/** Levélben megy, tárggyal: ezeket a csapat a saját postafiókjából küldi el. */
export const isMail = (a: HubAsset) => ["email", "ajanlas", "koszonet"].includes(a.channel);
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
/** Amit a gombok jelentenek: egy esemény, vagy „nev”, amikor az ajánló mondott valakit. */
export type Step = [CompanyEvent | "nev", string];
/** Kinek mutatnának be minket: megbeszélés vagy átadott munka után kérjük, és addig kérdezzük, amíg válasz nincs. */
const referralSteps = (c: HubCompany): Step[] =>
  !["megbeszeles", "ajanlat", "ugyfel", "kesobb"].includes(c.status)
    ? []
    : c.referral === "kert"
      ? [
          ["nev", "Kaptunk egy nevet"],
          ["nem_ajanlott", "Most nem tudnak"],
        ]
      : c.status === "ugyfel" && !c.referral
        ? [
            ["atadas", "Átadtuk a munkát"],
            ["halaszt", "Még dolgozunk rajta"],
          ]
        : [["ajanlast_kerunk", "Ajánlást kérünk"]];
/** Ügynökségnél nem ügyfél lesz valakiből, hanem partner, és hozzá negyedévente visszatérünk. */
export const stepsOf = (c: HubCompany): Step[] =>
  c.offer !== "partner"
    ? c.status === "ugyfel"
      ? c.referral === "kert" || !c.referral
        ? referralSteps(c)
        : [["ugyfel", "Beszéltünk velük"], ...referralSteps(c)]
      : c.referral === "kert" && c.status === "kesobb"
        ? [...referralSteps(c), ...(STEPS[c.status] ?? [])]
        : [...(STEPS[c.status] ?? []), ...referralSteps(c)]
    : c.status === "ugyfel"
      ? [
          ["ugyfel", "Beszéltünk velük"],
          ["nem_erdekli", "Már nem partner"],
        ]
      : (STEPS[c.status] ?? []).map(([kind, label]) => [kind, kind === "ugyfel" ? "Partner lett" : label]);

export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const day = (v: string) =>
  new Date(v.length > 10 ? v : `${v}T12:00:00`).toLocaleDateString("hu-HU", {
    month: "long",
    day: "numeric",
  });
/** Általános céges cím, nem egy ember neve. Ugyanez a szabály él a zárt részben is. */
export const central = (mail: string) =>
  /^(info|iroda|hello|hi|kapcsolat|contact|marketing|sales|office|ugyfelszolgalat|recepcio|reception|reservations?|booking|titkarsag|ertekesites|rendeles|szerviz|bolt|shop|store|webshop|showroom|studio|hotel|foglalas|agency|ugynokseg|ajanlat|team)[0-9]*@/i.test(
    mail.trim(),
  );
export const web = (v: string) => v.replace(/^https?:\/\/(www\.)?|\/$/g, "");
export const iconOf = (c: HubCompany | null, channel?: string) =>
  c
    ? c.icon && ICONS[c.icon]
      ? c.icon
      : c.offer === "partner"
        ? agencyOf(c).icon
        : iconFor(`${c.industry ?? ""} ${c.name}`)
    : channel === "hirdetes"
      ? "mikrofon"
      : "laptop";

/** Az ügynökségek szakmái. Ami a leírásukban előbb áll, az a fő munkájuk. */
const AGENCIES: { name: string; icon: string; re: RegExp }[] = [
  { name: "Hirdetés, social media", icon: "aktataska", re: /ppc|hirdet|social|kozossegi|online ?marketing|digitalis marketing|marketing|media/ },
  { name: "Weboldal", icon: "laptop", re: /web|seo|kereso|fejleszt|ux\b/ },
  { name: "PR, rendezvény", icon: "mikrofon", re: /\bpr\b|pr-|rendezveny|esemeny|sajto|event|kommunikaci/ },
  { name: "Arculat, kreatív", icon: "festek", re: /arculat|brand|design|grafik|kreativ/ },
];
function agencyOf(c: HubCompany) {
  const text = (c.industry ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const hits = AGENCIES.map((a) => ({ a, at: text.search(a.re) })).filter((h) => h.at >= 0);
  return hits.length ? hits.reduce((x, y) => (y.at < x.at ? y : x)).a : AGENCIES[0]!;
}

const TRADE = new Map(TRADES.flatMap(([name, icons]) => icons.map((i) => [i, name] as const)));
export const tradeOf = (c: HubCompany) =>
  c.offer === "partner" ? agencyOf(c).name : (TRADE.get(iconOf(c)) ?? "Egyéb üzlet");
/** Szakmánként csoportosít, a szakmák rögzített sorrendjében. Üres szakma nem jelenik meg. */
export const byTrade = <T,>(list: T[], of: (item: T) => HubCompany | null): [string, T[]][] =>
  [...AGENCIES.map((a) => a.name), ...TRADES.map(([name]) => name)].map((name): [string, T[]] => [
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
  if (c.status === "ugyfel") return "folyamatban";
  if (c.status !== "uj") return "tobbi";
  // Akit bemutattak nekünk, vagy akivel már beszéltünk, az pont nélkül is az első.
  if (c.via) return "jo";
  if (c.warmth === "ismeros") return "ismeros";
  if (pretty(c)) return "tobbi";
  if (c.offer === "web") {
    const score = c.score ?? 0;
    return score >= (openLook(c) ? WEB_HOPEFUL : WEB_GOOD) ? "jo" : score >= WEB_HOPEFUL ? "tartalek" : "tobbi";
  }
  if (c.offer === "partner")
    return c.score === null || (c.score >= PARTNER_RESERVE && c.score < PARTNER_GOOD)
      ? "tartalek"
      : c.score >= PARTNER_GOOD
        ? "jo"
        : "tobbi";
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

/** Ugyanaz a levél magázó és tegező változatban. */
const toned = (a: HubAsset) => /-(on|te)$/.test(a.variant);
/** A vázlatok nevei a papír tetején. */
/** Friss hírre írt változat. */
export const fresh = (a: HubAsset) => /(^|-)hir(-|$)/.test(a.variant);
export const draftName = (a: HubAsset, i: number, news = false) =>
  fresh(a)
    ? "Friss hírrel"
    : a.variant.startsWith("utankovetes-2")
    ? "Második levél"
    : a.variant.startsWith("utankovetes-3")
      ? "Utolsó levél"
      : a.variant.startsWith("ujra")
        ? "Új okkal"
        : a.variant.endsWith("-on")
    ? "Magázó"
    : a.variant.endsWith("-te")
      ? "Tegező"
      : a.variant === "otlettel"
        ? "Ötlettel"
        : news
          ? "Az eredeti"
          : `${i + 1}. vázlat`;

const waits = (a: HubAsset) =>
  a.channel !== "telefon" &&
  (a.approval === "var" || (a.approval === "jovahagyva" && !a.sentAt && a.companyId !== null));

/** A mai sor egy listára, videóra, weboldalra vagy ügynökségre: előbb ami esedékes, aztán a kész vázlatok, végül a legjobb új cégek. */
export function buildQueue(data: HubData, today: string, focus: string | null, offer: Offer): Task[] {
  const companies = data.companies.filter((c) => c.offer === offer);
  const byId = new Map(data.companies.map((c) => [c.id, c]));
  const early = (s: string | null | undefined) => !s || s === "uj" || s === "folyamatban";
  // Ami nem céghez készült, az a videós sorban van.
  const drafts = data.assets.filter(
    (a) => {
      const c = a.companyId ? byId.get(a.companyId) : undefined;
      return waits(a) && (early(a.companyStatus) || a.variant.startsWith("ujra") || a.channel === "ajanlas" || a.channel === "koszonet") && (c?.offer ?? "video") === offer && !(c && pretty(c));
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
        ? a.channel === "ajanlas"
          ? "Kérjetek tőlük egy nevet"
          : a.channel === "koszonet"
            ? "Köszönjétek meg az ajánlást"
            : assets.some(fresh)
              ? "Friss hír van náluk, válasszatok levelet"
            : a.variant.startsWith("utankovetes")
              ? "Ha nem válaszolt, mehet a következő levél"
              : a.variant.startsWith("ujra")
                ? "Új ok van, írjatok nekik újra"
            : assets.length > 1 && !toned(a)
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
    .filter(
      (c) =>
        c.nextAt && c.nextAt <= today && c.status !== "elveszett",
    )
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

/** A legutóbbi nap, amikorra keresésnek kellett futnia: munkanap 9-től, ügynökségnél hétfő 12-től számítjuk. */
function expected(now: Date, kind: string, weekly: boolean): string {
  const d = new Date(now);
  if (d.getHours() < (weekly ? 12 : 9)) d.setDate(d.getDate() - 1);
  while (weekly ? d.getDay() !== 1 : d.getDay() % 6 === 0) d.setDate(d.getDate() - 1);
  return `${kind}-${iso(d)}`;
}

type Note = { text: string; bad: boolean; missed?: boolean };
const RUN = {
  video: { kind: "cegkereso", a: "a videós keresés" },
  web: { kind: "webkereso", a: "a weboldalas keresés" },
  partner: { kind: "ugykereso", a: "az ügynökségkeresés" },
};
const up = (t: string) => t[0]!.toUpperCase() + t.slice(1);
/** A lista keresésének állapota egy mondatban. */
export function runNote(runs: HubRun[], offer: Offer): Note {
  const { kind, a } = RUN[offer];
  const name = a.replace(/^az? /, "");
  const weekly = offer === "partner";
  const last = runs
    .filter((r) => r.key.startsWith(`${kind}-`))
    .reduce<HubRun | null>((x, r) => (!x || r.key > x.key ? r : x), null);
  if (!last)
    return {
      text: weekly ? `${up(a)} hétfőnként fut, legközelebb akkor indul.` : `${up(a)} még nem indult el.`,
      bad: false,
    };
  const date = day(last.key.slice(10));
  if (!weekly && iso(new Date()) > TRIAL_END && last.key.slice(10) >= TRIAL_END)
    return { text: `${up(a)} próbahete ${day(TRIAL_END)} lejárt.`, bad: false };
  if (last.key < expected(new Date(), kind, weekly))
    return { text: `Kimaradt ${a}. Utoljára ${date} futott.`, bad: true, missed: true };
  if (last.status === "fut") {
    const stuck = Date.now() - new Date(last.startedAt).getTime() > 3 * 3600_000;
    return stuck
      ? { text: `Elakadt ${a} (${date}).`, bad: true, missed: true }
      : { text: `Most fut ${a}.`, bad: false };
  }
  return last.status === "hiba"
    ? { text: `A legutóbbi ${name} (${date}) nem lett teljes. ${last.detail ?? ""}`, bad: true }
    : { text: `Legutóbbi ${name}: ${date} ${last.detail ?? ""}`, bad: false };
}

/** Napok két dátum között; a mai nap nulla. */
export const daysTo = (date: string, today: string) =>
  Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000);
export const inDays = (n: number) => (n === 0 ? "ma" : n === 1 ? "holnap" : n > 0 ? `${n} nap múlva` : `${-n} napja`);

/** Ami az eseményeknél és a pályázatoknál most dolgot ad, a legsürgősebb elöl. */
export function chanceTodo(chances: HubChance[], today: string): { id: string; text: string }[] {
  const out: { id: string; text: string; at: number }[] = [];
  for (const c of chances) {
    const start = c.startsOn ? daysTo(c.startsOn, today) : null;
    const due = c.dueOn ? daysTo(c.dueOn, today) : null;
    const add = (at: number, text: string) => out.push({ id: c.id, text: `${c.name}: ${text}`, at });
    if (c.kind === "esemeny") {
      if (c.status === "megyunk" && start !== null && start <= 0) add(-10 + start, "kivel beszéltetek?");
      else if (c.status === "megyunk" && start !== null && start <= 2) add(start, `${inDays(start)} lesz`);
      else if (c.status === "uj" && due !== null && due >= 0 && due <= 5) add(due, `${inDays(due)} lejár a kedvezményes jegy`);
      else if (c.status === "uj" && start !== null && start > 0 && start <= 10) add(start, `${inDays(start)} lesz, menjünk?`);
    } else if (due !== null && due >= 0) {
      if (c.status === "megyunk" && due <= 10) add(due, `${inDays(due)} jár le a beadás`);
      else if (c.status === "uj" && due <= 14) add(due, `${inDays(due)} jár le, induljunk?`);
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

const CHANCE_RUN = {
  esemeny: { kind: "esekereso", a: "az eseménykeresés", when: "minden hónap 20-án fut" },
  palyazat: { kind: "palkereso", a: "a pályázatfigyelés", when: "szerdánként fut" },
};
export function chanceNote(runs: HubRun[], kind: HubChance["kind"]): Note {
  const { kind: key, a, when } = CHANCE_RUN[kind];
  const last = runs.filter((r) => r.key.startsWith(`${key}-`)).reduce<HubRun | null>((x, r) => (!x || r.key > x.key ? r : x), null);
  if (!last) return { text: `${up(a)} ${when}.`, bad: false };
  const date = day(last.key.slice(10));
  if (last.status === "fut") {
    const stuck = Date.now() - new Date(last.startedAt).getTime() > 3 * 3600_000;
    return stuck ? { text: `Elakadt ${a} (${date}).`, bad: true } : { text: `Most fut ${a}.`, bad: false };
  }
  return { text: `${up(a)} ${when}. Legutóbb ${date}: ${last.detail ?? ""}`, bad: last.status === "hiba" };
}
/** A futások neve a térkép alatt. */
export const runName = (key: string) =>
  ({
    cegkereso: "Napi cégkeresés",
    webkereso: "Napi weboldal-keresés",
    ugykereso: "Heti ügynökségkeresés",
    esekereso: "Havi eseménykeresés",
    palkereso: "Heti pályázatfigyelés",
    jelkereso: "Heti jelfigyelés",
    verkereso: "Heti versenytárs-figyelés",
  })[key.split("-")[0]!] ?? key;

/** Rendszerőr: minden munka, ami magától fut, mikor kellett utoljára lefutnia, és mi lett vele. */
const JOBS: { kind: string; name: string; when: string; from: string; until?: string; due: (d: Date) => boolean; hour: number }[] = [
  { kind: "cegkereso", name: "Napi cégkeresés", when: "hétköznap reggel", from: "2026-12-30", until: TRIAL_END, due: (d) => d.getDay() % 6 !== 0, hour: 9 },
  { kind: "webkereso", name: "Napi weboldal-keresés", when: "hétköznap reggel", from: "2026-12-30", until: TRIAL_END, due: (d) => d.getDay() % 6 !== 0, hour: 10 },
  { kind: "ugykereso", name: "Heti ügynökségkeresés", when: "hétfőnként", from: "2027-01-04", due: (d) => d.getDay() === 1, hour: 12 },
  { kind: "jelkereso", name: "Heti jelfigyelés", when: "keddenként", from: "2027-01-05", due: (d) => d.getDay() === 2, hour: 15 },
  { kind: "verkereso", name: "Heti versenytárs-figyelés", when: "keddenként", from: "2027-01-05", due: (d) => d.getDay() === 2, hour: 15 },
  { kind: "palkereso", name: "Heti pályázatfigyelés", when: "szerdánként", from: "2027-01-06", due: (d) => d.getDay() === 3, hour: 15 },
  { kind: "esekereso", name: "Havi eseménykeresés", when: "minden hónap 20-án", from: "2027-01-20", due: (d) => d.getDate() === 20, hour: 15 },
];
/** Ünnepnapon a napi keresés szándékosan nem fut. */
const REST = ["01-01", "03-15", "05-01", "08-20", "10-23", "11-01", "12-24", "12-25", "12-26"];
export type Job = { name: string; text: string; bad: boolean };
export function health(runs: HubRun[], now: Date): Job[] {
  return JOBS.map((j) => {
    const last = runs.filter((r) => r.key.startsWith(`${j.kind}-`)).reduce<HubRun | null>((x, r) => (!x || r.key > x.key ? r : x), null);
    const done = last ? `Legutóbb ${day(last.key.slice(10))} futott.` : "";
    const d = new Date(now);
    if (d.getHours() < j.hour) d.setDate(d.getDate() - 1);
    while (iso(d) >= j.from && (!j.due(d) || (j.until !== undefined && iso(d) > j.until) || (j.when.startsWith("hétköznap") && REST.includes(iso(d).slice(5)))))
      d.setDate(d.getDate() - 1);
    const should = iso(d);
    if (j.until && iso(now) > j.until && (!last || last.key.slice(10) >= should)) return { name: j.name, text: `A próbahét ${day(j.until)} lejárt. Döntsétek el, folytassuk-e.`, bad: false };
    if (should < j.from || (should === j.from && iso(now) < j.from)) return { name: j.name, text: `${up(j.when)} fut, először ${day(j.from)}`, bad: false };
    if (!last || last.key.slice(10) < should) return { name: j.name, text: `Kimaradt: ${day(should)} futnia kellett volna. ${done}`.trim(), bad: true };
    if (last.status === "fut" && now.getTime() - new Date(last.startedAt).getTime() > 3 * 3600_000) return { name: j.name, text: `Elakadt ${day(last.key.slice(10))}.`, bad: true };
    if (last.status === "hiba") return { name: j.name, text: `${day(last.key.slice(10))}: ${last.detail ?? "nem lett teljes"}`, bad: true };
    return { name: j.name, text: `${up(j.when)} fut. ${done}`, bad: false };
  });
}

/** Heti mérleg: legfeljebb három döntés, ami most a legtöbbet számít. */
export function decisions(data: HubData): { text: string; to?: string; company?: HubCompany }[] {
  const today = iso(new Date());
  const out: { text: string; to?: string; company?: HubCompany; rank: number }[] = [];
  const late = data.companies.filter((c) => c.nextAt && c.nextAt < today && c.status !== "elveszett");
  if (late.length)
    out.push({ rank: 0, company: late.sort((a, b) => a.nextAt!.localeCompare(b.nextAt!))[0]!, text: late.length === 1 ? `${late[0]!.name}: ${day(late[0]!.nextAt!)} óta vár a teendő.` : `${late.length} cégnél lejárt a teendő. A legrégebbi: ${late[0]!.name}.` });
  const next = chanceTodo(data.chances, today)[0];
  if (next) out.push({ rank: 1, to: "lehetosegek", text: next.text });
  const replied = data.companies.filter((c) => c.status === "valaszolt");
  if (replied.length) out.push({ rank: 0.5, company: replied[0]!, text: `${replied[0]!.name} válaszolt, időpontot kell egyeztetni.` });
  const drafts = data.assets.filter((a) => a.approval === "var" && a.channel === "email" && a.companyStatus === "uj");
  if (drafts.length) {
    const names = new Set(drafts.map((a) => a.companyId));
    out.push({ rank: 2, to: "", text: `${names.size} cégnek kész a levele, és átnézésre vár.` });
  }
  if (data.knowledge.some((k) => k.kind === "iparag") && !data.knowledge.some((k) => k.kind === "iparag" && k.picked))
    out.push({ rank: 3, to: "iparagak", text: "Melyik három iparágra menjünk rá?" });
  if (today > TRIAL_END) out.push({ rank: 2.5, to: "halozat", text: "Lejárt a próbahét: menjen tovább a napi keresés?" });
  return out.sort((a, b) => a.rank - b.rank).slice(0, 3);
}

/** A céghez illő vevőprofil, a szakmája alapján. */
export const profileOf = (c: HubCompany, data: HubData) =>
  data.knowledge.find((k) => k.kind === "profil" && Array.isArray(k.body["trades"]) && (k.body["trades"] as unknown[]).includes(tradeOf(c))) ??
  data.knowledge.find((k) => k.kind === "profil" && k.key === (c.offer === "partner" ? "ugynokseg" : "altalanos"));
