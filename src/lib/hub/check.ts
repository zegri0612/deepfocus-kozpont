/**
 * Minőségőr: minden levelet átnéz, mielőtt jóváhagyható. Ugyanez a fájl fut a zárt részben és a felületen
 * (lib/hub/check.ts), ezért a hiba gépelés közben látszik, és a szerver sem engedi át.
 * stop: így nem mehet ki; look: érdemes ránézni, de a csapat dönt.
 */
export type Flaw = { level: "stop" | "look"; text: string };
export type Letterlike = {
  channel: string;
  variant: string;
  subject: string;
  body: string;
  company: string | null;
  /** amit a cégről tudunk: a levélben szereplő számokat ehhez mérjük */
  known: string;
};

const MAIL = ["email", "ajanlas", "koszonet"];
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function check(a: Letterlike): Flaw[] {
  const out: Flaw[] = [];
  const stop = (text: string) => out.push({ level: "stop", text });
  const look = (text: string) => out.push({ level: "look", text });
  const { body, subject } = a;
  const all = `${subject}\n${body}`;
  const mail = MAIL.includes(a.channel);
  const cold = a.channel === "email" && !/^esemeny/.test(a.variant);

  const hole = all.match(/\{[^}\n]{0,40}\}|\[[^\]\n]{2,60}\]|\bXY\b|undefined|null\b/);
  if (hole) stop(`Kitöltetlen hely maradt benne: ${hole[0]}`);
  if (mail && !subject.trim()) stop("Nincs tárgya.");
  const brand = all.replace(/\S*@\S+|(?:https?:\/\/)?(?:www\.)?deepfocus\.hu\S*|@stayin\.deepfocus|stay in deepfocus/gi, "");
  const wrong = brand.match(/deep\s?focus/gi)?.find((w) => w !== "DEEPFOCUS");
  if (wrong) stop(`A nevünk egybe, nagybetűvel írandó: DEEPFOCUS (most: ${wrong}).`);
  if (cold && !/nem szeretn\S+ tőlünk több levelet/i.test(body))
    stop("Hiányzik a végéről a mondat, hogyan kérhetik, hogy ne írjunk többet.");
  const claim = all.match(/\+\s?50\s?%|(?<!\d)(?:1200|400)\+?\s?videó|(?<!\d)40\+\s?év/i);
  if (claim) stop(`Ezt nem tudjuk bizonyítani: „${claim[0]}”.`);

  const vow = all.match(/garantál\S*|garanciá\S*|biztosan több (?:vevő|vendég|ügyfél)/i);
  if (vow) look(`Ígéretnek hangzik: „${vow[0]}”.`);
  const big = all.match(/forradalmi|egyedülálló|tökéletes|ne maradj(?:on)? le|páratlan|lenyűgöző|innovatív|következő szint/i);
  if (big) look(`Reklámszó: „${big[0]}”. Írd helyette, amit látni fognak.`);
  if (/(?:^|[.!?]\s|\n)[^.!?\n]{0,60}\bnem (?:csak |csupán )?[^.!?\n]{2,60}, hanem\b/i.test(body)) look("„Nem ez, hanem az” fordulat van benne, gépiesnek hat.");
  if (/\p{Extended_Pictographic}/u.test(all)) look("Emoji van benne.");
  if (/ügyfeleink|referenciáink|korábbi munkáink/i.test(all)) look("Ügyfelekre vagy referenciára hivatkozik. Most csak akkor maradhat, ha tényleg van mögötte valami.");
  const link = all.match(/https?:\/\/(?!(?:www\.)?deepfocus\.hu)\S+/i);
  if (link) look(`Idegen link van benne: ${link[0].slice(0, 60)}`);
  if (/\d[\d\s.]*(?:Ft|forint|€|euró)/i.test(body)) look("Ár van benne. Első levélben még ne beszéljünk pénzről.");
  const words = body.trim().split(/\s+/).length;
  if (words > 230) look(`Hosszú: ${words} szó. 200 alatt többen végigolvassák.`);
  if (mail && subject.trim().length > 60) look("Hosszú a tárgy, telefonon levágja a levelező.");
  const te = /(?<!\p{L})(?:nektek|veletek|titeket|sziasztok|szia)(?!\p{L})/iu.test(body);
  const on = /(?<!\p{L})Ön(?:ök|nek|öknek|öket|t)?(?!\p{L})/u.test(body);
  if (te && on) look("Hol tegez, hol magáz.");
  if (cold && a.company) {
    const first = norm(a.company).split(/\s+/)[0]!;
    if (first.length > 2 && !norm(all).includes(first)) look(`Nem szerepel benne a nevük (${a.company}).`);
  }
  // Szám, amelyet a cégről nem tudunk: lehet jó, de a gép nem találja a forrását.
  if (a.channel === "email" && a.known) {
    const about = body.split(/A DEEPFOCUS budapesti stúdió/)[0]!;
    const odd = [...about.matchAll(/\d{2,}(?:[ .]\d{3})*/g)].map((m) => m[0]).filter((n) => !a.known.includes(n) && n !== "30");
    if (odd.length) look(`Ennek a számnak nem látom a forrását: ${[...new Set(odd)].join(", ")}.`);
  }
  return out;
}
