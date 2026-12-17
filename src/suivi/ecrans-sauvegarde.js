/* Suivi d'un logement : accord pour la sauvegarde dans le compte, et son réglage. */
import { go } from "../navigation/routeur.js";
import { $ } from "../utils/dom.js";
import { dire } from "./commun.js";
import { activerSauvegarde, arreterSauvegarde, sauvegarde } from "./sauvegarde.js";

const COCHE = (coche) =>
  `<label style="flex-direction:row;align-items:flex-start;gap:10px;font-weight:500"><input type="checkbox" id="sv-photos" ${coche ? "checked" : ""} style="width:22px;min-height:22px;margin-top:2px"><span>Sauvegarder aussi les photos des défauts et le PDF</span></label>`;

/** Dans le suivi : l'invitation, ou une ligne qui dit où en est la sauvegarde. */
export function blocSauvegarde() {
  const s = sauvegarde();
  if (!s.dispo) return "";
  if (s.actif)
    return `<p class="hint" id="sv-etat">${s.panne ? "La dernière sauvegarde n'a pas marché. On réessaie à la prochaine ouverture." : s.photos ? "Sauvegardé dans ton compte, avec les photos." : "Sauvegardé dans ton compte, sans les photos."} <button type="button" class="lienbtn" data-go="compte">Gérer</button></p>`;
  return `<div class="card invite" id="sv-bloc"><h2>Ne perds pas ton dossier</h2><p>Sans sauvegarde, il existe seulement sur ce téléphone.</p>${COCHE(false)}
<button type="button" class="btn" id="sv-oui">Sauvegarder dans mon compte</button>
<p class="hint" id="sv-info" role="status">Tes réponses, tes dates, l'adresse et les défauts sont gardés à Montréal. Toi seul peux les lire dans l'app. Tu peux tout effacer dans Mon compte.</p></div>`;
}

/** Dans « Mon compte ». */
export function reglageSauvegarde() {
  const s = sauvegarde();
  if (!s.dispo) return "";
  return `<div class="card" id="sv-bloc"><h2>Sauvegarde du suivi de logement</h2>${
    s.actif
      ? `<p class="soft">Activée. Tu retrouves ton dossier sur un autre téléphone en te connectant.</p>${COCHE(s.photos)}<button type="button" class="lienbtn danger-txt" id="sv-non">Arrêter et effacer du compte</button>`
      : `<p class="soft">Désactivée. Ton dossier existe seulement sur ce téléphone.</p>${COCHE(false)}<button type="button" class="btn ghost" id="sv-oui">Sauvegarder dans mon compte</button>`
  }<p class="hint" id="sv-info" role="status">${s.actif ? "Arrêter n'efface pas la copie de ce téléphone." : "Tu peux arrêter et tout effacer quand tu veux."}</p></div>`;
}

export function lierSauvegarde(vue) {
  const faire = (sel, evenement, travail, attente) => {
    const e = $(sel);
    if (e)
      e[evenement] = async () => {
        e.disabled = true;
        dire("#sv-info", attente);
        try {
          await travail();
          if ($("#sv-bloc")) go(vue);
        } catch (x) {
          e.disabled = false;
          if (evenement === "onchange") e.checked = sauvegarde().photos;
          dire("#sv-info", "Ça n'a pas marché. Vérifie ta connexion, puis réessaie.");
        }
      };
  };
  const coche = () => $("#sv-photos").checked;
  faire("#sv-oui", "onclick", () => activerSauvegarde(coche()), "Sauvegarde en cours…");
  faire("#sv-non", "onclick", arreterSauvegarde, "Effacement en cours…");
  if (sauvegarde().actif) faire("#sv-photos", "onchange", () => activerSauvegarde(coche()), "Mise à jour en cours…");
}
