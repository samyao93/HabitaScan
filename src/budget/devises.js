/* Budget : devises et conversion en dollars canadiens.
 * Taux du jour : ExchangeRate-API (open.er-api.com, gratuit, sans clé, mis à jour une fois par jour).
 * Gardés 12 h dans le navigateur. Sans réseau : dernier taux gardé, sinon un taux approximatif intégré.
 * Le franc CFA (XOF et XAF) a une parité fixe avec l'euro : 1 € = 655,957 F CFA. */

export const SOURCE_TAUX = { n: "ExchangeRate-API", u: "https://www.exchangerate-api.com" };
const URL_TAUX = "https://open.er-api.com/v6/latest/CAD";
const CLE_TAUX = "hs_taux";
const DUREE_CACHE = 12 * 3600 * 1000;
export const PARITE_CFA = 655.957;

// [code, nom affiché]
export const DEVISES = [
  ["CAD", "Dollar canadien ($ CA)"],
  ["EUR", "Euro (€)"],
  ["XOF", "Franc CFA BCEAO (Afrique de l'Ouest)"],
  ["XAF", "Franc CFA BEAC (Afrique centrale)"],
  ["USD", "Dollar américain ($ US)"],
  ["MAD", "Dirham marocain"],
  ["DZD", "Dinar algérien"],
  ["TND", "Dinar tunisien"],
  ["HTG", "Gourde haïtienne"],
  ["CDF", "Franc congolais (RDC)"],
  ["GNF", "Franc guinéen"],
  ["MGA", "Ariary malgache"],
  ["MUR", "Roupie mauricienne"],
  ["RWF", "Franc rwandais"],
  ["BIF", "Franc burundais"],
  ["NGN", "Naira nigérian"],
  ["GBP", "Livre sterling (£)"],
  ["CHF", "Franc suisse"],
  ["LBP", "Livre libanaise"],
  ["MXN", "Peso mexicain"],
  ["BRL", "Réal brésilien"],
  ["COP", "Peso colombien"],
  ["INR", "Roupie indienne"],
  ["CNY", "Yuan chinois"],
  ["PHP", "Peso philippin"],
  ["VND", "Dong vietnamien"],
];

// Taux de repli approximatifs (dollars canadiens pour 1 unité), utilisés seulement sans réseau ni taux gardé.
export const TAUX_REPLI = {
  CAD: 1,
  EUR: 1.6,
  USD: 1.39,
  MAD: 0.15,
  DZD: 0.0105,
  TND: 0.47,
  HTG: 0.0106,
  CDF: 0.00049,
  GNF: 0.00016,
  MGA: 0.0003,
  MUR: 0.03,
  RWF: 0.00096,
  BIF: 0.00047,
  NGN: 0.00091,
  GBP: 1.85,
  CHF: 1.72,
  LBP: 0.0000155,
  MXN: 0.075,
  BRL: 0.25,
  COP: 0.00035,
  INR: 0.016,
  CNY: 0.19,
  PHP: 0.024,
  VND: 0.000053,
};

const avecCfa = (cad) => {
  if (cad.EUR) cad.XOF = cad.XAF = cad.EUR / PARITE_CFA;
  return cad;
};

let taux = { cad: avecCfa({ ...TAUX_REPLI }), date: null, source: "repli" };

export const tauxActuel = () => taux;

/** Dollars canadiens pour 1 unité de la devise (1 pour CAD ; 0 si la devise est inconnue). */
export const tauxCad = (code) => (!code || code === "CAD" ? 1 : taux.cad[code] || 0);

/** Fixe les taux (tests, ou réponse de l'API déjà convertie). */
export function fixerTaux(cad, date = null, source = "api") {
  taux = { cad: avecCfa({ ...TAUX_REPLI, ...cad, CAD: 1 }), date, source };
  return taux;
}

/** Réponse d'open.er-api.com (unités de chaque devise pour 1 $ CA) → dollars canadiens pour 1 unité. */
export function lireReponseTaux(j) {
  if (!j || j.result !== "success" || j.base_code !== "CAD" || !j.rates) return null;
  const cad = {};
  for (const [code] of DEVISES) {
    const r = +j.rates[code];
    if (r > 0 && isFinite(r)) cad[code] = 1 / r;
  }
  if (!cad.EUR || !cad.USD) return null;
  return { cad, date: j.time_last_update_unix ? j.time_last_update_unix * 1000 : Date.now() };
}

let enCours = null;

/** Charge les taux du jour (cache de 12 h). Ne rejette jamais : garde le dernier taux connu en cas d'échec. */
export function chargerTaux() {
  if (enCours) return enCours;
  let garde = null;
  try {
    garde = JSON.parse(localStorage.getItem(CLE_TAUX) || "null");
  } catch {
    garde = null;
  }
  if (garde && garde.cad && garde.cad.EUR) {
    fixerTaux(garde.cad, garde.date, "api");
    if (Date.now() - (garde.lu || 0) < DUREE_CACHE) return Promise.resolve(taux);
  }
  const ctl = typeof AbortController === "function" ? new AbortController() : null;
  const minuterie = ctl ? setTimeout(() => ctl.abort(), 8000) : null;
  enCours = fetch(URL_TAUX, ctl ? { signal: ctl.signal } : {})
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => {
      const t = lireReponseTaux(j);
      if (!t) return taux;
      fixerTaux(t.cad, t.date, "api");
      try {
        localStorage.setItem(CLE_TAUX, JSON.stringify({ cad: t.cad, date: t.date, lu: Date.now() }));
      } catch {
        /* stockage plein ou bloqué : le taux reste en mémoire */
      }
      return taux;
    })
    .catch(() => taux)
    .finally(() => {
      if (minuterie) clearTimeout(minuterie);
      enCours = null;
    });
  return enCours;
}

/** Montant dans une devise, à la française (ex. « 1 250 000 F CFA », « 2 400 € »). */
export function montantDevise(n, code) {
  if (code === "XOF" || code === "XAF") return Math.round(n).toLocaleString("fr-CA") + " F CFA";
  try {
    return new Intl.NumberFormat("fr-CA", { style: "currency", currency: code, maximumFractionDigits: 0 }).format(
      Math.round(n),
    );
  } catch {
    return Math.round(n).toLocaleString("fr-CA") + " " + code;
  }
}

/** Taux lisible : « 1 EUR = 1,6012 $ CA » ; pour les petites unités, « 1 000 XOF = 2,44 $ CA ». */
export function texteTaux(code) {
  const t = tauxCad(code);
  if (!t) return "";
  const qte = t < 0.01 ? 1000 : 1;
  const v = (t * qte).toLocaleString("fr-CA", { maximumFractionDigits: qte > 1 ? 2 : 4, minimumFractionDigits: 2 });
  return `${qte.toLocaleString("fr-CA")} ${code} = ${v} $ CA`;
}

/** Date du taux : « 28 novembre 2026 ». */
export const dateTaux = (ms) =>
  ms ? new Date(ms).toLocaleDateString("fr-CA", { day: "numeric", month: "long", year: "numeric" }) : "";
