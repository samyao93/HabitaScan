/* Passerelle vers Installo, la marque sœur : petit déménagement à Québec et Lévis, à prix fixe.
   Le lien ne transmet jamais l'adresse, le loyer, le texte de l'annonce, l'annonceur ni aucune donnée personnelle.
   La taille du logement n'est ajoutée au lien que si la personne coche la case (Loi 25 : consentement explicite). */
import { $, esc } from "../utils/dom.js";

export const INSTALLO_URL = "https://installo.ca";

/* Villes où Installo offre le service (zone de codes postaux G1, G2, G3, G6, G7). */
export const VILLES_INSTALLO = ["Québec", "Lévis", "L'Ancienne-Lorette", "Wendake"];

/* Nombre de chambres de HabitaScan (0 = studio, 3 = 3 et plus) vers la taille de logement d'Installo. */
const TAILLES = { 0: "STUDIO", 1: "TROIS_ET_DEMI", 2: "QUATRE_ET_DEMI", 3: "CINQ_ET_DEMI" };

export const villeInstallo = (ville) => VILLES_INSTALLO.includes(String(ville || "").trim());

/* Adresse du lien. Sans consentement : seulement le service et la source. */
export function lienInstallo(F, consentement) {
  const p = new URLSearchParams({ service: "PETIT_DEMENAGEMENT", source: "habitascan" });
  if (consentement) {
    const n = Math.min(3, Math.max(0, parseInt(F?.ch, 10)));
    if (Number.isFinite(n)) p.set("housing", TAILLES[n]);
  }
  return `${INSTALLO_URL}/reserver?${p.toString()}`;
}

/* Carte affichée après une vérification sans signal et dans le budget, seulement dans la zone d'Installo. */
export function blocInstallo(F, titre = "Ton déménagement, réglé d'avance") {
  if (!villeInstallo(F?.ville)) return "";
  return `<div class="card" id="installo"><h2>${esc(titre)}</h2>
<p class="soft">Installo, la marque sœur de HabitaScan, fait les petits déménagements à ${esc(F.ville)} : prix fixe affiché avant de réserver, transporteurs vérifiés et assurés, réservation jusqu'à 6 mois d'avance. Pense au 1<sup>er</sup> juillet : les camions partent vite.</p>
<label style="flex-direction:row;align-items:flex-start;gap:10px;font-weight:500"><input type="checkbox" id="installo-ok" style="width:22px;min-height:22px;margin-top:2px"> Préremplir la taille du logement chez Installo. Rien d'autre n'est transmis : ni l'adresse, ni le loyer, ni l'annonce.</label>
<a class="btn ghost" id="installo-lien" href="${esc(lienInstallo(F, false))}" target="_blank" rel="noopener">Voir le prix de mon déménagement</a></div>`;
}

export function lierInstallo(F) {
  const c = $("#installo-ok"),
    a = $("#installo-lien");
  if (!c || !a) return;
  c.onchange = () => {
    a.href = lienInstallo(F, c.checked);
  };
}
