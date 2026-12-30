export type HubStation = { id: string; name: string; lead: string };
export type HubNode = {
  id: string;
  station: string;
  name: string;
  steps: string[];
  input: string[];
  output: string[];
  gate: "auto" | "human";
  metric: string;
  status: "live" | "buildable" | "account" | "legal";
};
export type HubNetwork = {
  /** a levél képének zárt kockáihoz tartozó kulcs */
  film?: string;
  stations: HubStation[];
  nodes: HubNode[];
  /** adattípusok olvasható neve */
  tokens: Record<string, string>;
  /** jóváhagyással vagy külső adattal létrejövő kapcsolatok: cél ← források */
  bridges: Record<string, string[]>;
};

export type HubAsset = {
  id: string;
  company: string | null;
  companyId: string | null;
  email: string | null;
  code: string | null;
  channel: string;
  /** „-on” végű: magázó, „-te” végű: tegező változat */
  variant: string;
  subject: string | null;
  body: string;
  hypothesis: string | null;
  /** a levél saját nyitóképe, ha más ötletből indul, mint a cégé */
  frame: HubFrame | null;
  approval: "var" | "jovahagyva" | "elutasitva";
  /** a kiküldés ideje, ha már elment */
  sentAt: string | null;
  companyStatus: string | null;
};
export type HubCompany = {
  id: string;
  name: string;
  website: string | null;
  industry: string | null;
  status: string;
  /** mit ajánlunk nekik: videót vagy weboldalt; ettől függ a pontozás is */
  offer: "video" | "web" | "partner";
  observation: string | null;
  createdAt: string;
  email: string | null;
  phone: string | null;
  contactName: string | null;
  owner: string | null;
  nextStep: string | null;
  /** ÉÉÉÉ-HH-NN */
  nextAt: string | null;
  warmth: string;
  /** honnan ismerjük: ki ajánlotta, vagy melyik eseményen találkoztunk */
  via: string | null;
  metAt: string | null;
  /** hol tart az ajánláskérés: atadva, kerjuk, kert, kapott, nem */
  referral: string | null;
  lostReason: string | null;
  advertiserId: string | null;
  /** az Instagram-oldal címe, ha a kereső megtalálta */
  instagram: string | null;
  score: number | null;
  parts: HubScorePart[];
  /** a csapat által választott tárgy; null, ha az oldal dönt */
  icon: string | null;
  /** miért látja a csapat máshogy, ha odaírta */
  ownNote: string | null;
  /** miért nem jöhet szóba, ha a kereső kizárta */
  exclude: string | null;
  sources: string[];
  /** a filmötlet nyitóképe leírva; ebből rajzolódik az első képkocka */
  frame: HubFrame | null;
  /** hány levél ment ki eddig, és mikor az utolsó */
  mails: number;
  lastMail: string | null;
};
export type HubFrame = { scene: string; sound?: string; why?: string };
/** Friss jel: miért éppen most érdemes írni nekik. */
export type HubSignal = {
  id: string;
  companyId: string | null;
  name: string;
  kind: "nyitas" | "termek" | "esemeny" | "hirdetes" | "marketinges" | "szakma" | "egyeb";
  strength: number;
  text: string;
  url: string;
  seenOn: string;
};
export type HubKnowledge = {
  kind: "iparag" | "profil" | "kerdes" | "verseny";
  key: string;
  title: string;
  body: Record<string, unknown>;
  sources: string[];
  score: number | null;
  picked: boolean;
  updatedAt: string;
};
export type HubWeek = {
  from: string;
  companies: number;
  sent: number;
  replies: number;
  meetings: number;
  offers: number;
  noes: number;
};
/** Egy szempont pontja; known: false, ha az adatot még nem ismerjük. */
export type HubScorePart = {
  key: string;
  points: number;
  max: number;
  known: boolean;
  /** a csapat írta át */
  own?: boolean;
  /** átírt pontnál, hogy a kereső mennyit adott; null, ha nem tudta */
  auto?: number | null;
  /** miből jött a gépi pont */
  why?: string;
};
export type HubCompanyForm = {
  id?: string;
  name: string;
  website: string;
  industry: string;
  email: string;
  phone: string;
  contactName: string;
  owner: string;
  nextStep: string;
  nextAt: string;
  known: boolean;
  /** melyik listán van: videó vagy weboldal kell neki */
  offer: "video" | "web" | "partner";
  /** névre szóló címnél: hozzájárult, hogy írjunk neki */
  consent?: boolean;
  /** üres, ha az oldal válasszon */
  icon: string;
  /** csak új cégnél: ki ajánlotta, melyik eseményen találkoztunk, és miről volt szó */
  referrerId?: string;
  metAt?: string;
  topic?: string;
};
/** Egy esemény, ahol vevőkkel lehet beszélni, vagy egy kiírás, amelyen elindulhatunk. */
export type HubChance = {
  id: string;
  kind: "esemeny" | "palyazat";
  name: string;
  organizer: string | null;
  url: string;
  place: string | null;
  /** ÉÉÉÉ-HH-NN */
  startsOn: string | null;
  endsOn: string | null;
  /** pályázatnál a beadás, eseménynél a kedvezményes jegy utolsó napja */
  dueOn: string | null;
  price: string | null;
  why: string;
  plan: string | null;
  /** pályázatnál: megbízás vagy verseny */
  type: string | null;
  /** eseménynél: akiket érdemes megkeresni ott */
  firms: { name: string; why: string }[];
  /** pályázatnál: amit be kell adni */
  needs: string[];
  score: number;
  parts: HubScorePart[];
  status: ChanceStatus;
  who: string[];
  note: string | null;
};
export const CHANCE_STATUS = ["uj", "megyunk", "beadva", "kesz", "nyert", "nem_nyert", "kihagyjuk"] as const;
export type ChanceStatus = (typeof CHANCE_STATUS)[number];
export const TEAM = ["Zoli", "Tamás", "Adrián"] as const;
export const STATUS: Record<string, string> = {
  uj: "új",
  folyamatban: "megkeresve",
  valaszolt: "válaszolt",
  megbeszeles: "megbeszélés",
  ajanlat: "ajánlat kint",
  ugyfel: "ügyfél",
  kesobb: "később",
  elveszett: "lezárva",
  csend: "nem válaszolt",
};
export const COMPANY_EVENTS = [
  "megkerestuk",
  "valasz",
  "megbeszeles",
  "ajanlat",
  "ugyfel",
  "most_nem",
  "nem_erdekli",
  "atadas",
  "halaszt",
  "ajanlast_kerunk",
  "nem_ajanlott",
] as const;
export type CompanyEvent = (typeof COMPANY_EVENTS)[number];
export type HubRun = { key: string; status: string; detail: string | null; startedAt: string };
export type HubData = {
  network: HubNetwork;
  counts: {
    companies: number;
    waiting: number;
    sent: number;
    meetings: number;
    /** az ajánlatkérések a weboldalnál vannak; amíg nincs bekötve, ismeretlen */
    leads: number | null;
    rules: number;
    events: number;
  };
  assets: HubAsset[];
  companies: HubCompany[];
  chances: HubChance[];
  runs: HubRun[];
  signals: HubSignal[];
  knowledge: HubKnowledge[];
  /** ez a hét és az előző */
  weeks: HubWeek[];
};

export type HubResult<T> =
  ({ ok: true } & T) | { ok: false; reason: "locked" | "error"; message?: string };
