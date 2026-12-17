/* Suivi d'un logement : envoyer l'état des lieux au propriétaire, et répondre si on est accusé d'un dégât. */
import { etat } from "../etat.js";
import { esc, pli, top } from "../utils/dom.js";
import { lien } from "../utils/liens.js";
import { aujourdhui, dateLongue, jourLocal } from "../utils/texte.js";
import { formConstat, jourCles, piece, suiviCourant } from "./ecrans.js";
import { blocLoi } from "./loi.js";
import { PAGE_PREUVE, sceauValide } from "./sceau.js";
import { messageEnvoi, messageReponse } from "./messages.js";

const langue = () => document.documentElement.dataset.langue;

const absent = () =>
  `${top("accueil", "Mon logement")}<div class="card vide"><p><b>Aucun état des lieux sur cet appareil.</b></p><button class="btn" data-go="accueil">Retour à l'accueil</button></div>`;

/** Date de l'état des lieux, en toutes lettres. */
export const jourFait = (s) => jourCles(jourLocal(s.filmeLe || s.valideLe));

/** Dans le dossier : la date que le serveur a donnée au PDF. */
export const blocSceau = (s) =>
  sceauValide(s)
    ? `<div class="card"><h2>PDF daté par HabitaScan</h2><p class="lu">Enregistré le ${esc(dateLongue(s.sceau.le))}</p><p class="hint">Cette date vient de notre serveur, pas de ton téléphone. Le propriétaire ou le tribunal peut vérifier que le PDF n'a pas changé depuis : ${lien(PAGE_PREUVE, "page de vérification")}. Garde ce fichier tel quel : un PDF modifié ou imprimé ne peut plus être vérifié.</p></div>`
    : "";

/** Dans le dossier : l'invitation à envoyer, ou la date de l'envoi. */
export const blocEnvoi = (s) =>
  s.envoyeLe
    ? `<div class="card"><p class="lu">Envoyé au propriétaire le ${esc(jourCles(s.envoyeLe))}</p><p class="hint">Garde ton message et sa réponse. La date est celle que tu as notée ici : c'est le courriel lui-même qui sert de preuve.</p>${s.reponduLe ? `<p class="lu">Il t'a répondu le ${esc(jourCles(s.reponduLe))}</p>` : `<button type="button" class="btn ghost" id="s-repondu">Il m'a répondu<small>Garde sa réponse : c'est une preuve de plus</small></button>`}<button type="button" class="lienbtn" id="s-envoyer">Envoyer de nouveau</button></div>`
    : `<div class="card invite"><h2>Envoie-le à ton propriétaire</h2><p class="soft">Il n'a pas besoin de signer. Un envoi daté, dès ton arrivée, aide à prouver que ces défauts étaient là avant toi.</p><button type="button" class="btn" id="s-envoyer">Envoyer à mon propriétaire</button></div>`;

export const texteEnvoi = (s) =>
  messageEnvoi(
    {
      adresse: s.adresse,
      cles: s.cles && s.cles <= aujourdhui() ? jourCles(s.cles) : "",
      fait: jourFait(s),
      constats: (s.constats || []).filter((c) => !c.faux),
      enregistre: sceauValide(s) ? dateLongue(s.sceau.le) : "",
      page: PAGE_PREUVE,
    },
    langue(),
  );

export function vueEnvoyer() {
  const s = suiviCourant();
  if (!s.valideLe) return absent();
  return `${top("monLogement", "Envoyer")}
<h2>Envoie ton état des lieux</h2><p class="soft">Par courriel de préférence, le jour des clés si possible.</p>
<div class="card"><label>Ton message (tu peux le modifier)<textarea id="env-msg" rows="8" style="font-weight:400">${esc(texteEnvoi(s))}</textarea></label>
<button type="button" class="btn" id="env-partager" disabled>Préparation du PDF…</button>
<button type="button" class="btn ghost" id="env-copier">Copier le message</button>
<p class="hint" id="env-info" role="status">Vérifie que le PDF est bien joint avant d'envoyer.</p></div>
<div class="card"><h2>C'est envoyé ?</h2><p class="soft">L'app ne peut pas le savoir. Note-le seulement quand ton message est parti.</p><button type="button" class="btn ghost" id="env-fait">Oui, envoyé aujourd'hui</button></div>
${pli(
  "solide",
  "Pour que ta preuve soit solide",
  `<ul class="reasons">
<li><span class="dot i"></span><div><b>Demande une réponse.</b> Même un simple « bien reçu » aide beaucoup.</div></li>
<li><span class="dot i"></span><div><b>Garde la vidéo et les photos originales</b> dans ta galerie et dans une sauvegarde.</div></li>
<li><span class="dot i"></span><div><b>Pour un défaut grave</b> (moisissure, fuite, chauffage), envoie aussi une lettre recommandée.</div></li></ul>`,
  "Trois choses à faire",
)}
${blocLoi()}`;
}

const PREUVES = `<div class="card"><h2>Les preuves à réunir</h2><ul class="reasons">
<li><span class="dot i"></span><div><b>Revois ta vidéo et tes photos d'arrivée</b>, et celles de l'annonce ou de la visite.</div></li>
<li><span class="dot i"></span><div><b>Cherche des signes d'ancienneté</b> : rouille, calcaire, bois gonflé, peinture par-dessus.</div></li>
<li><span class="dot i"></span><div><b>Fais constater la cause par écrit</b> par un plombier, un électricien ou un autre professionnel.</div></li>
<li><span class="dot i"></span><div><b>Trouve un témoin</b> : la personne qui t'a aidé à emménager, un voisin, l'ancien locataire.</div></li></ul></div>`;

export function vueAccuse() {
  const s = suiviCourant(),
    a = etat.fiche.accuse;
  if (!s.valideLe) return absent();
  if (!a)
    return `${top("monLogement", "On m'accuse")}
<h2>Qu'est-ce qu'on te reproche ?</h2><p class="soft">L'app cherche ce défaut dans ton état des lieux d'arrivée et prépare ta réponse.</p>${formConstat("Chercher dans mon état des lieux", false)}`;
  const msg = messageReponse({ ...a, fait: jourFait(s), envoye: s.envoyeLe ? jourCles(s.envoyeLe) : "" }, langue());
  return `${top("monLogement", "On m'accuse")}
${
  a.lie
    ? `<h2>Ce défaut ressemble à celui noté à ton arrivée</h2><div class="card"><p><b>${esc(a.lie.texte)}</b><br><span class="soft">${esc(piece(a.lie.piece))} · ${esc(jourFait(s))}</span></p>${a.lie.photo ? `<img data-photo="${esc(a.lie.photo)}" alt="Photo prise à l'arrivée" style="width:100%;border-radius:12px;margin-top:8px" hidden>` : ""}<button type="button" class="lienbtn" id="ac-autre">Ce n'est pas ce défaut</button></div>`
    : `<h2>Ce défaut n'est pas dans ton état des lieux</h2><p class="soft">Tu peux quand même te défendre, mais il faut d'autres preuves.</p>`
}
<div class="card"><h2>Ta réponse</h2><label>Relis-la et garde seulement ce qui est vrai<textarea id="ac-msg" rows="9" style="font-weight:400">${esc(msg)}</textarea></label><button type="button" class="btn" id="ac-copier">Copier le message</button><p class="hint" id="ac-info" role="status">Réponds par écrit, calmement. Ne signe rien qui dit que c'est ta faute, et continue de payer ton loyer.</p></div>
${a.lie ? "" : PREUVES}
<p class="hint">En cas de désaccord, c'est le <a href="https://www.tal.gouv.qc.ca/" target="_blank" rel="noopener">Tribunal administratif du logement</a> qui décide. Un comité logement peut t'aider. Ceci n'est pas un avis juridique.</p>
<button type="button" class="btn ghost" data-go="monLogement">Retour à mon dossier</button>`;
}
