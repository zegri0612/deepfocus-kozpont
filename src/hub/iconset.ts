/** Az ikontár neve és háttérszíne. A tárgyak 3D-ben: icons.ts, képként: public/hub/ikon/. */
export const ICONS: Record<string, { name: string; bg: string }> = {
  kanape: { name: "Kanapé", bg: "#1d5a5c" },
  terasz: { name: "Napernyő", bg: "#2c6b4a" },
  agy: { name: "Ágy", bg: "#4a3f8c" },
  gyuru: { name: "Gyémántgyűrű", bg: "#7c2b4c" },
  kifli: { name: "Croissant", bg: "#9c5a1e" },
  kave: { name: "Kávé", bg: "#5a3a2a" },
  tanyer: { name: "Étterem", bg: "#8c2f2a" },
  pizza: { name: "Pizza", bg: "#2f6b3a" },
  burger: { name: "Burger", bg: "#a3541c" },
  csengo: { name: "Szálloda", bg: "#1f4f7a" },
  wellness: { name: "Wellness", bg: "#2e6f7a" },
  fog: { name: "Fogászat", bg: "#1f7f8c" },
  ruzs: { name: "Kozmetikum", bg: "#a13a6b" },
  hajszarito: { name: "Szépségszalon", bg: "#5b3fa0" },
  kereszt: { name: "Klinika", bg: "#2a6fa8" },
  sulyzo: { name: "Sport", bg: "#25272f" },
  haz: { name: "Ingatlan", bg: "#3b7fb5" },
  sisak: { name: "Építőipar", bg: "#3a4a5c" },
  festek: { name: "Felújítás", bg: "#b5642a" },
  auto: { name: "Autó", bg: "#c98a2b" },
  kerek: { name: "Autószerviz", bg: "#5a5f6b" },
  konyha: { name: "Konyha", bg: "#3f7a52" },
  taska: { name: "Divat", bg: "#c7a03a" },
  polo: { name: "Ruha", bg: "#2f8a8c" },
  cipo: { name: "Cipő", bg: "#d06a8f" },
  parfum: { name: "Parfüm", bg: "#6b4a2f" },
  bor: { name: "Bor", bg: "#5c1f33" },
  bolt: { name: "Webshop", bg: "#6a52c4" },
  kacsa: { name: "Játék", bg: "#3aa0d0" },
  csont: { name: "Kisállat", bg: "#4f8f46" },
  noveny: { name: "Virág, növény", bg: "#b06a4a" },
  borond: { name: "Utazás", bg: "#e07a3a" },
  konyv: { name: "Oktatás", bg: "#2d4f9c" },
  laptop: { name: "Informatika", bg: "#2b8f8a" },
  aktataska: { name: "Üzlet, tanácsadás", bg: "#35506b" },
  lampa: { name: "Világítás", bg: "#3d2f6b" },
  kad: { name: "Fürdőszoba", bg: "#4a9ab5" },
  napelem: { name: "Energia", bg: "#4aa36a" },
  torta: { name: "Cukrászda", bg: "#d97a9c" },
  mikrofon: { name: "Rendezvény", bg: "#7a2f8c" },
  ora: { name: "Óra", bg: "#8c5a2a" },
  szemuveg: { name: "Optika", bg: "#c4562f" },
  fogaskerek: { name: "Gyártás", bg: "#4d5566" },
  ajandek: { name: "Ajándék, élmény", bg: "#1f7a5a" },
  fagyi: { name: "Fagylalt", bg: "#5aa9a0" },
};

/**
 * Melyik tárgy illik hozzá: a cég tevékenységéből és nevéből az oldal magától dönt.
 * Ékezet nélküli, kisbetűs szövegen fut. Az első minta csak szó elején érvényes, hogy a „magyar” ne
 * legyen ágy; a második összetett szó belsejében is, mert ott már egyértelmű.
 */
const RULES: [icon: string, start: string, inside?: string][] = [
  ["csengo", "((butik|wellness|spa|design|boutique)[ -]?)?(hotel|szallod)|panzio|apartman|szallas|vendeghaz", "hotel|szallod"],
  ["polo", "(eskuvoi|menyasszonyi|alkalmi) ruha|ruhazat|ruha(?!z)|ruhak|polo|textil|pulover|varroda|szabo(sag|muhely|\\b)|kalap|oltony", "ruhazat"],
  ["terasz", "tetoterasz|kerti|kertep|medence|pergola|naperny|terasz", "napernyo|teraszbutor"],
  ["agy", "agy(ak|nem|bet|rac|keret|\\b)|matrac|paplan", "matrac|haloszob"],
  ["kad", "furdoszob|kad(ak|\\b)|csempe|szaniter|csaptelep", "furdoszob|szaniter"],
  ["konyha", "konyha|edeny|haztartasi", "konyha"],
  ["lampa", "lampa|vilagit|led\\b|csillar", "vilagitas|lampa"],
  ["kanape", "butor|kanape|lakberend|enterior|dekor|karpitos|asztalos|kalyha|kandallo", "butor|kanape|lakberend"],
  ["ora", "ora(s|bolt|k|\\b)|karora|chrono|watch", "karora|orak\\b"],
  ["gyuru", "ekszer|gyemant|gyuru|arany(\\b|muves|gyuru|lanc)|jewel|otvos|dragako", "ekszer|gyemant|gyuru"],
  ["szemuveg", "szemuveg|optik|latszer", "szemuveg"],
  ["parfum", "parfum|illatszer|illat\\b", "parfum"],
  ["fog", "(esztetikai )?fogasz|fog(asz|sor|ak|feher|\\b)|dental|dent\\b|implant", "fogasz|dental"],
  ["hajszarito", "fodrasz|szepsegszalon|haj(\\b|apol|szalon|vag)|hair|barber|borbely", "fodrasz"],
  ["ruzs", "kozmet|natur ?kozmet|borapol|smink|krem|beauty|testapol", "kozmetik|borapol"],
  ["kereszt", "klinik|orvos|egeszseg|esztetik|plasztik|gyogy|medical|patika|maganrendel", "klinik|orvos"],
  ["wellness", "wellness|spa\\b|masszazs|joga|szauna|furdo"],
  ["borond", "utaz|travel|tours?\\b|nyaral|turizmus", "utazas"],
  ["kifli", "peks|pekar|croissant|kifli"],
  ["torta", "cukrasz|torta|desszert|eskuvo|csokolad|makaron", "cukrasz"],
  ["fagyi", "fagyl|fagyi|gelato"],
  ["pizza", "pizz", "pizzeria"],
  ["burger", "burger|hamburg|gyorsett|street ?food", "burger"],
  ["kave", "kave|coffee|cafe", "kavez"],
  ["tanyer", "etterem|bisztro|vendegl|gasztro|restaurant|catering|fine dining", "etterem|bisztro"],
  ["bor", "borasz|bor(ok|bar|\\b|keresk|kostol)|pince|palink|ital(ok|bolt|\\b)|koktel"],
  ["kerek", "autoszerviz|gumi|szerviz|alkatresz"],
  ["auto", "auto(k|s|\\b|szal|keresk|mos|kolcs|haz|berl|kozm)|gepjarmu|mobilitas", "autoszalon|gepjarmu"],
  ["haz", "ingatlan|lakopark|lakas(ok|\\b|elad|epit)", "ingatlan"],
  ["napelem", "napelem|energi|futes|klima|hoszivattyu", "napelem"],
  ["festek", "felujit|festek|festes|burkol|csempez|nyilaszaro|parketta"],
  ["sisak", "epit|tegla|beton|teto|kivitelez", "epitoipar"],
  ["sulyzo", "edzo|edzes|fitn|sport|gym|uszo|padel|crossfit|tanc"],
  ["cipo", "cipo|cipesz", "cipo"],
  ["taska", "taska|divat|kiegeszitok|fashion|ridikul|bordiszmu|boraru", "divat|taska"],
  ["kacsa", "jatek|gyer(ek|mek)|baba|bolcsode"],
  ["csont", "allat|kutya|macska|pet\\b", "kisallat"],
  ["noveny", "virag|noveny|flor|kertesz"],
];
/**
 * Szakmák a cégek csoportosításához. A tárgyból jönnek, ezért ha valaki tárgyat cserél egy cégnél,
 * a cég a tárgyhoz illő szakmába kerül.
 */
export const TRADES: [name: string, icons: string[]][] = [
  ["Bútor, lakberendezés", ["kanape", "agy", "konyha", "lampa", "kad", "terasz"]],
  ["Ékszer, óra, optika", ["gyuru", "ora", "szemuveg"]],
  ["Divat, cipő", ["polo", "taska", "cipo"]],
  ["Szépségápolás", ["ruzs", "hajszarito", "parfum"]],
  ["Szállás, wellness", ["csengo", "wellness", "borond"]],
  ["Vendéglátás", ["tanyer", "kave", "torta", "kifli", "pizza", "burger", "fagyi", "bor"]],
  ["Egészség, fogászat", ["fog", "kereszt"]],
  ["Sport, mozgás", ["sulyzo"]],
  ["Építés, ingatlan", ["haz", "sisak", "festek", "napelem"]],
  ["Autó", ["auto", "kerek"]],
  ["Növény, kisállat", ["noveny", "csont"]],
  ["Oktatás, gyerek", ["konyv", "kacsa"]],
  ["Rendezvény, ajándék", ["mikrofon", "ajandek"]],
  ["Szolgáltatás, gyártás", ["aktataska", "laptop", "fogaskerek"]],
  ["Egyéb üzlet", ["bolt"]],
];
/** Csak akkor számít, ha a fentiekből egy sem illik rá. */
const LOOSE: typeof RULES = [
  ["mikrofon", "rendezveny|zene|koncert|fesztival|esemeny", "rendezveny"],
  ["konyv", "iskola|kepzes|oktat|kurzus|nyelv|konyv(?!el)", "iskola"],
  ["laptop", "szoftver|informat|it\\b|applik|webfejl|startup|digit", "szoftver"],
  ["aktataska", "ugyved|konyvel|tanacsad|penzugy|biztosit|bank|hitel"],
  ["ajandek", "ajandek|elmeny"],
  ["fogaskerek", "gyar|ipar(i|\\b)|gep(ek|gyar|\\b)|femipar|logiszt"],
];
const build = (rules: typeof RULES) =>
  rules.map(([icon, start, inside]) => ({
    icon,
    re: new RegExp(`\\b(?:${start})${inside ? `|${inside}` : ""}`),
  }));
const TIERS = [build(RULES), build(LOOSE)];
/** Ami a leírásban előbb áll, az a cég fő tevékenysége. Azonos helyen a hosszabb egyezés nyer. */
export function iconFor(text: string): string {
  const plain = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  for (const tier of TIERS) {
    let best: { icon: string; at: number; size: number } | null = null;
    for (const { icon, re } of tier) {
      const m = re.exec(plain);
      if (!m) continue;
      if (!best || m.index < best.at || (m.index === best.at && m[0].length > best.size))
        best = { icon, at: m.index, size: m[0].length };
    }
    if (best) return best.icon;
  }
  return "bolt";
}
