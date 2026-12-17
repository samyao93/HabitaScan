/* Suivi d'un logement, pendant le bail : dossier, problème à signaler, départ. */
import { etat } from "../etat.js";
import { esc, top } from "../utils/dom.js";
import { dateCourte, dateLongue } from "../utils/texte.js";
import { blocEnvoi, blocSceau } from "./ecrans-envoi.js";
import { blocSauvegarde } from "./ecrans-sauvegarde.js";
import { conseilPdf } from "./protection.js";
import { formConstat, jourCles, nomLogement, piece, suiviCourant, verifSuivie } from "./ecrans.js";

const vide = () =>
  `${top("accueil", "Mon logement")}<div class="card vide"><p><b>Aucun état des lieux sur cet appareil.</b></p><button class="btn" data-go="accueil">Retour à l'accueil</button></div>`;

const compte = (n) => (n ? `${n} défaut${n > 1 ? "s" : ""} noté${n > 1 ? "s" : ""}` : "Aucun défaut noté");

export function vueMonLogement() {
  const s = suiviCourant(),
    C = (s.constats || []).filter((c) => !c.faux),
    P = s.problemes || [];
  if (!s.valideLe) return vide();
  return `${top("accueil", "Mon logement")}
<div class="verdict g"><strong>Ton état des lieux est prêt</strong><span>${esc(dateLongue(s.valideLe))} · ${compte(C.length)}</span></div>
${blocSauvegarde() || conseilPdf(s)}
<form class="card" id="f-pdf" novalidate><label>Adresse du logement (facultatif, écrite dans le PDF et le message)<input id="p-adr" autocomplete="street-address" value="${esc(s.adresse || "")}" placeholder="1234, rue Exemple, app. 3"></label>
<button class="btn" id="go">Garder mon PDF</button>
<p class="hint" id="p-info" role="status">Enregistre-le aussi ailleurs que sur ce téléphone, par exemple dans tes courriels.</p></form>
${blocSceau(s)}
${blocEnvoi(s)}
<button type="button" class="btn ghost" data-go="probleme">Signaler un problème au propriétaire</button>
<button type="button" class="btn ghost" data-go="accuse">On m'accuse d'un dégât</button>
${
  P.length
    ? `<div class="card"><h2>Problèmes signalés</h2><div class="hist">${P.map((p, i) => `<div><span>${esc(p.texte)}<br><small class="soft">${esc(piece(p.piece))} · ${esc(dateCourte(p.le))}</small></span>${p.regleLe ? `<span class="tag g">Réglé</span>` : `<button type="button" class="lienbtn" data-regle="${i}">C'est réglé</button>`}</div>`).join("")}</div></div>`
    : ""
}
<button type="button" class="btn ghost" data-go="depart">Je quitte ce logement</button>
<p class="hint">${esc(nomLogement(verifSuivie()))}. La date est celle de ton téléphone. Ce document ne remplace pas un avis juridique.</p>
<button type="button" class="lienbtn centre danger-txt" id="s-effacer">Supprimer ce dossier</button>`;
}

export function vueProbleme() {
  if (!suiviCourant().valideLe) return vide();
  const m = etat.fiche.msgProbleme;
  return `${top("monLogement", "Signaler")}
${
  m
    ? `<h2>Ton message est prêt</h2><div class="card"><p class="msg" id="pb-msg">${esc(m)}</p><button type="button" class="btn" id="pb-copier">Copier le message</button><p class="hint" id="pb-info" role="status">Colle-le dans un courriel ou un texto à ton propriétaire, avec la photo. La date est gardée dans ton dossier.</p></div><button class="btn ghost" data-go="monLogement">Retour à mon dossier</button>`
    : `<h2>Qu'est-ce qui ne va pas ?</h2><p class="soft">L'app écrit le message au propriétaire et garde la date.</p>${formConstat("Préparer le message")}`
}`;
}

export function vueDepart() {
  const s = suiviCourant();
  if (!s.valideLe) return vide();
  const C = (s.constats || []).filter((c) => !c.faux);
  return `${top("monLogement", "Le départ")}
<h2>Ce qui était déjà là à ton arrivée</h2><p class="soft">${esc(dateLongue(s.valideLe))}. Si on te reproche un de ces défauts, montre ton PDF.</p>
${s.envoyeLe ? `<p class="lu">Envoyé au propriétaire le ${esc(jourCles(s.envoyeLe))}</p>` : ""}
<div class="card">${C.length ? `<ul class="reasons">${C.map((c) => `<li><span class="dot i"></span><div><b>${esc(c.texte)}</b><br><span class="soft">${esc(piece(c.piece))}</span>${c.photo ? `<img data-photo="${esc(c.photo)}" alt="Photo prise à l'arrivée" style="width:100%;border-radius:12px;margin-top:8px" hidden>` : ""}</div></li>`).join("")}</ul>` : "<p>Aucun défaut noté à l'arrivée.</p>"}</div>
${
  s.partage
    ? `<p class="lu" role="status">Merci, ta réponse est notée.</p>`
    : `<div class="card"><h2>Une question pour la suite</h2><p>Si l'app pouvait montrer au prochain locataire les défauts et les réparations de ce logement, sans ton nom ni tes messages, accepterais-tu ?</p><div class="duo"><button type="button" class="btn ghost" data-partage="oui">Oui</button><button type="button" class="btn ghost" data-partage="non">Non</button></div><p class="hint">Rien n'est transmis : seul le nombre de « oui » et de « non » est compté.</p></div>`
}
<button type="button" class="btn" id="s-quitter">J'ai rendu les clés</button>`;
}
