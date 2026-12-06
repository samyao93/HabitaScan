/* Passerelle vers Installo, la marque sœur : petit déménagement à Québec et Lévis, à prix fixe.
   Sans consentement, le lien ne porte que le service et la source.
   Avec consentement (case cochée), on prépare la réservation : taille du logement et date dans le lien,
   adresses jamais dans l'URL. Elles sont déposées chez Installo contre un code à usage unique
   (gardé 30 minutes, lu une fois), puis la page de réservation est ouverte avec ce code (Loi 25). */
import { CFG } from "../admin/parametres.js";
import { $, esc } from "../utils/dom.js";

/* Villes où Installo offre le service (zone de codes postaux G1, G2, G3, G6, G7). */
export const VILLES_INSTALLO = ["Québec", "Lévis", "L'Ancienne-Lorette", "Wendake"];

/* Nombre de chambres de HabitaScan (0 = studio, 3 = 3 et plus) vers la taille de logement d'Installo. */
const TAILLES = { 0: "STUDIO", 1: "TROIS_ET_DEMI", 2: "QUATRE_ET_DEMI", 3: "CINQ_ET_DEMI" };
const DATE_ISO = /^\d{4}-\d{2}-\d{2}$/;

export const villeInstallo = (ville) => VILLES_INSTALLO.includes(String(ville || "").trim());

export function tailleInstallo(ch) {
  const n = Math.min(3, Math.max(0, parseInt(ch, 10)));
  return Number.isFinite(n) ? TAILLES[n] : null;
}

/* Adresse du lien. Sans consentement : seulement le service et la source. */
export function lienInstallo(F, consentement, date = "", code = "") {
  const p = new URLSearchParams({ service: "PETIT_DEMENAGEMENT", source: "habitascan" });
  if (consentement) {
    const t = tailleInstallo(F?.ch);
    if (t) p.set("housing", t);
    if (DATE_ISO.test(date)) p.set("date", date);
    if (/^[A-Za-z0-9_-]{24}$/.test(code)) p.set("handoff", code);
  }
  return `${CFG.installo}/reserver?${p.toString()}`;
}

/* Données déposées chez Installo (jamais dans l'URL). Seulement les champs remplis. */
export function donneesInstallo(F, champs) {
  const d = {};
  const t = tailleInstallo(F?.ch);
  if (t) d.housingSize = t;
  const depart = String(champs.depart || "").trim();
  const cp = String(champs.cp || "").trim();
  const arrivee = String(F?.adr || "").trim();
  if (depart) d.pickupAddress = depart.slice(0, 300);
  if (/^[A-Za-z]\d[A-Za-z]\s?\d[A-Za-z]\d$/.test(cp)) d.pickupPostalCode = cp.toUpperCase();
  if (arrivee) d.dropoffAddress = arrivee.slice(0, 300);
  if (DATE_ISO.test(champs.date || "")) d.date = champs.date;
  return d;
}

/* Carte affichée après une vérification sans signal et dans le budget, seulement dans la zone d'Installo. */
export function blocInstallo(F, titre = "Ton déménagement, réglé d'avance") {
  if (!villeInstallo(F?.ville)) return "";
  const champ = (id, l, type, ph, ac) =>
    `<label>${l}<input id="${id}" type="${type}" autocomplete="${ac}" placeholder="${ph}"></label>`;
  return `<div class="card" id="installo"><h2>${esc(titre)}</h2>
<p class="soft">Installo, la marque sœur de HabitaScan, fait les petits déménagements à ${esc(F.ville)} : prix fixe affiché avant de réserver, transporteurs vérifiés et assurés, estimation du volume par photos. Pense au 1<sup>er</sup> juillet : avec le pack 1<sup>er</sup> juillet, ta date est garantie dès la réservation.</p>
<label style="flex-direction:row;align-items:flex-start;gap:10px;font-weight:500"><input type="checkbox" id="installo-ok" style="width:22px;min-height:22px;margin-top:2px"> Préremplir ma réservation Installo avec ce que j'indique ici. Rien n'est transmis sans cette case, et ni le loyer ni l'annonce ne le sont jamais.</label>
<div id="installo-champs" hidden>
${champ("installo-depart", "Adresse actuelle (départ, facultatif)", "text", "1234, rue Exemple", "street-address")}
${champ("installo-cp", "Code postal actuel (facultatif)", "text", "G1R 4P5", "postal-code")}
${champ("installo-date", "Date du déménagement (début du bail)", "date", "", "off")}
<p class="hint">${F.adr ? "L'adresse du logement vérifié sera l'arrivée. " : ""}Les adresses ne passent jamais dans le lien : elles sont remises à Installo pour 30 minutes, le temps d'ouvrir la réservation.</p>
</div>
<a class="btn ghost" id="installo-lien" href="${esc(lienInstallo(F, false))}" target="_blank" rel="noopener">Voir le prix de mon déménagement</a>
<a class="lienbtn" href="${esc(`${CFG.installo}/reserver?pack=juillet&source=habitascan`)}" target="_blank" rel="noopener">Bail au 1<sup>er</sup> juillet ? Réserver le pack 1<sup>er</sup> juillet</a></div>`;
}

/* Dépose les données chez Installo et renvoie le code, ou "" si Installo ne répond pas. */
export async function deposerInstallo(donnees) {
  try {
    const r = await fetch(`${CFG.installo}/api/v1/public/handoff`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(donnees),
    });
    if (!r.ok) return "";
    const j = await r.json();
    return typeof j.code === "string" ? j.code : "";
  } catch (e) {
    return "";
  }
}

export function lierInstallo(F) {
  const c = $("#installo-ok"),
    a = $("#installo-lien"),
    zone = $("#installo-champs");
  if (!c || !a) return;
  const champs = () => ({
    depart: $("#installo-depart")?.value,
    cp: $("#installo-cp")?.value,
    date: $("#installo-date")?.value,
  });
  const maj = () => {
    a.href = lienInstallo(F, c.checked, champs().date);
  };
  c.onchange = () => {
    if (zone) zone.hidden = !c.checked;
    maj();
  };
  const dt = $("#installo-date");
  if (dt) dt.onchange = maj;
  a.onclick = async (e) => {
    const valeurs = champs();
    const d = donneesInstallo(F, valeurs);
    if (!c.checked || (!d.pickupAddress && !d.dropoffAddress && !d.pickupPostalCode)) return; // le lien suffit
    e.preventDefault();
    const w = window.open("about:blank", "_blank");
    const code = await deposerInstallo(d);
    const url = lienInstallo(F, true, valeurs.date, code);
    if (w) {
      w.opener = null;
      w.location = url;
    } else location.href = url;
  };
}
