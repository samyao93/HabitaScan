/* Suivi d'un logement : cartes de l'accueil et écrans (après la visite, en attendant les clés, état des lieux). */
import { CFG } from "../admin/parametres.js";
import { etat } from "../etat.js";
import { HIS } from "../historique/api.js";
import { blocInstallo } from "../installo/passerelle.js";
import { courtCh } from "../prix/reference.js";
import { esc, money, top } from "../utils/dom.js";
import { aujourdhui, dateId } from "../utils/texte.js";
import { suivi, tousSuivis } from "./donnees.js";
import { blocSauvegarde } from "./ecrans-sauvegarde.js";
import { sauvegarde } from "./sauvegarde.js";
import { blocLoi } from "./loi.js";
import { conseilInstaller } from "./protection.js";
import { PIECES, aSuivre, etape, logementActuel, nomPiece } from "./regles.js";

export const piece = (p) => nomPiece(p, document.documentElement.dataset.langue);

/** « 1er juillet 2027 » : date en toutes lettres. */
export const jourCles = (d) => dateId(d).replace(/^1 /, "1er ");

export const verifSuivie = () => HIS.liste().find((x) => String(x.id) === String(etat.fiche.suiviId)) || null;

export const suiviCourant = () => suivi(etat.fiche.suiviId) || {};

export const nomLogement = (x) =>
  x ? [x.ville, x.ch == null ? "" : courtCh(x.ch), x.prix ? money(+x.prix) : ""].filter(Boolean).join(" · ") : "";

const bouton = (id, ecran, texte, classe = "btn") =>
  `<button type="button" class="${classe}" data-suivi="${esc(id)}" data-vers="${ecran}">${texte}</button>`;

const perdu = (retour) =>
  `${top(retour, "Mon logement")}<div class="card vide"><p><b>Ce dossier n'est pas sur cet appareil.</b></p><p class="soft">Le suivi d'un logement reste sur le téléphone où tu l'as commencé.</p><button class="btn" data-go="accueil">Retour à l'accueil</button></div>`;

/** Accueil : le logement obtenu, ou la question « Alors, cette visite ? » pour la dernière annonce vérifiée. */
export function blocSuivi() {
  const jour = aujourdhui(),
    T = tousSuivis(),
    s = logementActuel(T);
  if (s) {
    const [titre, texte, ecran, action] = {
      signer: ["Avant de signer le bail", "Trois points à vérifier.", "attenteCles", "Préparer la signature"],
      date: ["Quand reçois-tu les clés ?", "On te le rappelle ce jour-là.", "attenteCles", "Choisir la date"],
      attente: [`Clés le ${jourCles(s.cles)}`, "Rien à faire d'ici là.", "attenteCles", "Voir ce qui reste à faire"],
      filmer: ["Fais ton état des lieux", "Avant de déballer, en vidéo, en photos ou les deux.", "filmer", "Commencer"],
      relire: ["Ton état des lieux n'est pas fini", "Relis les défauts notés.", "constats", "Continuer"],
      bail: [
        "Mon logement",
        s.envoyeLe
          ? "Ton état des lieux est gardé sur cet appareil."
          : s.pdfLe
            ? "Pense à envoyer ton état des lieux au propriétaire."
            : "Garde ton PDF : ce dossier n'existe que sur ce téléphone.",
        "monLogement",
        "Ouvrir mon dossier",
      ],
    }[etape(s, jour)];
    return `<div class="card invite"><h2>${titre}</h2><p class="soft">${texte}</p>${bouton(s.id, ecran, action)}</div>`;
  }
  // Une seule question par jour : pas d'autre annonce juste après une réponse.
  if (Object.values(T).some((r) => r.depuis === jour)) return "";
  const x = aSuivre(HIS.liste(), T, jour)[0];
  if (!x) return "";
  return `<div class="card invite"><h2>Alors, cette visite ?</h2><p class="soft">${esc(nomLogement(x))}</p>${bouton(x.id, "visite", "Donner des nouvelles")}</div>`;
}

/** Lien vers le suivi, dans le détail d'une vérification de logement. */
export function lienSuivi(x) {
  if (x.module === "reno" || x.c === "r") return "";
  const s = suivi(x.id) || {};
  if (s.statut === "eu")
    return bouton(
      x.id,
      etape(s, aujourdhui()) === "bail" ? "monLogement" : "attenteCles",
      "Mon dossier pour ce logement",
    );
  if (!s.statut) return bouton(x.id, "visite", "J'ai visité ce logement", "btn ghost");
  return `<div class="card"><p class="soft">${REPONSES[s.statut === "attente" && s.pasVisite ? "plustard" : s.statut] || ""}</p>${bouton(x.id, "visite", s.statut === "attente" ? "Donner des nouvelles" : "Changer ma réponse", "btn ghost")}</div>`;
}

/* Réponse déjà donnée, rappelée dans le détail de la vérification. */
const REPONSES = {
  perdu: "Tu as noté que quelqu'un d'autre a eu ce logement.",
  attente: "Tu attends une réponse pour ce logement.",
  plustard: "Tu n'as pas encore visité ce logement.",
  non: "Tu as noté que tu ne veux plus ce logement.",
};

/** Après « j'attends », « pas encore visité » ou « je n'en veux plus » : ce qui a été noté et la suite. */
function vueVisiteNotee(x, s) {
  const fini = s.statut === "non";
  return `${top("accueil", "Après la visite")}
<div class="verdict g"><strong>C'est noté</strong><span>${esc(nomLogement(x))}</span></div>
<p>${fini ? "On ne te parlera plus de ce logement. L'annonce reste dans ton historique." : `On te redemande des nouvelles le ${esc(jourCles(s.relance))}.`}</p>
<button type="button" class="btn" data-go="trouver">Trouver un autre logement</button>
<button type="button" class="btn ghost" data-go="accueil">Retour à l'accueil</button>
<button type="button" class="lienbtn centre" id="s-changer">Changer ma réponse</button>`;
}

export function vueVisite() {
  const x = verifSuivie();
  if (!x) return perdu("accueil");
  if (etat.fiche.visiteNotee) return vueVisiteNotee(x, suiviCourant());
  return `${top("accueil", "Après la visite")}
<h2>Alors, cette visite ?</h2><p class="soft">${esc(nomLogement(x))}</p>
<button type="button" class="btn" data-nouvelle="eu">Je l'ai eu !<small>On prépare la signature du bail</small></button>
<button type="button" class="btn ghost" data-nouvelle="perdu">Quelqu'un d'autre l'a eu<small>On passe au suivant tout de suite</small></button>
<button type="button" class="btn ghost" data-nouvelle="attente">J'attends une réponse<small>On te le redemande dans 2 jours</small></button>
<button type="button" class="btn ghost" data-nouvelle="plustard">Je n'ai pas encore visité<small>On te le redemande dans 2 jours</small></button>
<button type="button" class="btn ghost" data-nouvelle="non">Je n'en veux plus<small>On ne t'en parle plus</small></button>
<p class="hint" id="s-note" role="status">Rien n'est sûr tant que le bail n'est pas signé. En attendant une réponse, continue de visiter.</p>`;
}

/** Logement obtenu, bail pas encore signé : rien sur les clés avant la signature. */
const vueSignature = (x) => `${top("accueil", "Mon logement")}
<h2>Bravo ! Avant de signer le bail</h2><p class="soft">${esc(nomLogement(x))}</p>
${sauvegarde().dispo ? "" : conseilInstaller()}
<div class="card"><ul class="reasons">
<li><span class="dot i"></span><div><b>Vérifie le propriétaire</b> avant de signer et de payer. <button type="button" class="lienbtn" id="s-proprio">Vérifier maintenant</button></div></li>
<li><span class="dot i"></span><div><b>Fais écrire dans le bail les réparations promises</b>, avec une date, avant de signer.</div></li>
<li><span class="dot i"></span><div><b>Ne paie rien avant la signature.</b> Le premier mois se paie à la signature, et jamais de dépôt.</div></li></ul></div>
<button type="button" class="btn" id="s-signe">J'ai signé le bail<small>On note ensuite la date des clés</small></button>
<button type="button" class="btn ghost" data-go="visite">Finalement, je ne l'ai pas eu</button>
<p class="hint" id="s-note" role="status">Tu n'as pas encore signé ? Ferme l'app, tu retrouveras cette étape sur l'accueil.</p>`;

export function vueAttenteCles() {
  const x = verifSuivie(),
    s = suiviCourant();
  if (s.statut !== "eu") return perdu("accueil");
  const jour = aujourdhui();
  if (etape(s, jour) === "signer") return vueSignature(x);
  return `${top("accueil", "Mon logement")}
<h2>${s.cles ? `Clés le ${jourCles(s.cles)}` : "Bail signé ! Tu reçois les clés quand ?"}</h2>
<p class="soft">Le jour où on te remet les clés, tu fais l'état des lieux : une vidéo ou des photos du logement avant de déballer, avec le propriétaire si possible. Rien à faire avant.</p>
<form class="card" id="f-cles" novalidate><label>Date des clés<input type="date" id="cles" value="${esc(s.cles || "")}"></label>
<p class="err" id="e" hidden></p>
<button class="btn${s.cles ? " ghost" : ""}" id="go">${s.cles ? "Changer la date" : "Enregistrer la date"}</button></form>
${
  s.cles
    ? `${jour < s.cles ? `<button type="button" class="btn ghost" id="s-agenda">Ajouter un rappel à mon agenda</button>` : ""}
${
  jour < s.cles
    ? `<button type="button" class="lienbtn centre" data-go="filmer">J'ai reçu mes clés plus tôt</button>`
    : `<button type="button" class="btn" data-go="filmer">Faire l'état des lieux<small>En vidéo ou en photos, avant de déballer</small></button>`
}`
    : ""
}
${blocSauvegarde()}
<div class="card"><h2>D'ici là</h2><ul class="reasons">
<li><span class="dot i"></span><div><b>Garde ta copie du bail signé</b>, avec les réparations promises écrites dedans.</div></li>
<li><span class="dot i"></span><div><b>Organise ton déménagement</b>, avec l'entreprise de ton choix.</div></li></ul></div>
${x ? blocInstallo(x) : ""}`;
}

const CONSEILS = `<div class="card"><h2>Une preuve difficile à contester</h2><ul class="reasons">
<li><span class="dot i"></span><div><b>Commence à la porte</b> : montre le numéro et les clés. En vidéo, dis aussi la date à voix haute.</div></li>
<li><span class="dot i"></span><div><b>Fais tout le même jour</b>, avant d'apporter tes meubles. Si tu filmes, ne coupe pas la vidéo.</div></li>
<li><span class="dot i"></span><div><b>Fais-le avec le propriétaire</b>, ou avec un témoin qui ne vivra pas avec toi.</div></li></ul></div>`;

export function vueFilmer() {
  if (suiviCourant().statut !== "eu") return perdu("accueil");
  return `${top("attenteCles", "État des lieux")}
<h2>Montre ton logement avant de déballer</h2>
<p class="soft">Fais-le le jour des clés, en vidéo, en photos ou les deux. Cinq minutes suffisent.</p>
<div class="card"><div class="deux-choix"><label class="drop drop-grand ic-film"><b>Vidéo</b><span>Une seule, en marchant doucement</span><input type="file" accept="video/*" id="s-video"></label>
<label class="drop drop-grand ic-photo"><b>Photos</b><span>Chaque pièce, puis chaque défaut</span><input type="file" accept="image/*" multiple id="s-photos"></label></div>
<p class="hint"><b>Le plus solide : les deux.</b> La vidéo montre tout le logement, les photos montrent les défauts de près. Garde les originaux dans ta galerie.</p>
<p class="hint">Allume les lumières et ouvre les armoires. Évite les visages et les papiers personnels.</p>
<p class="lu" id="s-etat" role="status" hidden></p><p class="err" id="e" role="alert" hidden></p></div>
<div id="s-choix" class="suivi-choix" hidden>${
    CFG.ia
      ? `<div class="card invite"><h2>Chercher les défauts avec l'IA ?</h2><p>Tes photos et des images tirées de ta vidéo (24 en tout, au plus) sont envoyées à Anthropic, aux États-Unis, pour repérer les défauts visibles, puis oubliées par HabitaScan. La vidéo, elle, ne quitte pas ton téléphone.</p>
<button type="button" class="btn" id="s-ia">Chercher les défauts</button></div>`
      : ""
  }
<button type="button" class="btn ghost" id="s-main">Noter les défauts moi-même</button></div>
${CONSEILS}
${blocLoi()}`;
}

const choixPiece = (id) =>
  `<select id="${id}">${PIECES.map((p) => `<option value="${p}">${piece(p)}</option>`).join("")}</select>`;

export const formConstat = (action, photo = true) => `<form class="card" id="f-constat" novalidate>
<label>Pièce${choixPiece("c-piece")}</label>
<label>Ce que tu vois<input id="c-texte" maxlength="140" autocomplete="off" placeholder="Rayure sur le plancher, près de la fenêtre"></label>
${photo ? `<label class="drop"><span id="c-photo-nom">Ajouter une photo (facultatif)</span><input type="file" accept="image/*" id="c-photo"></label>` : ""}
<p class="err" id="e" role="alert" hidden></p><button class="btn ghost" id="go">${action}</button></form>`;

export function vueConstats() {
  const s = suiviCourant(),
    C = s.constats || [];
  if (s.statut !== "eu") return perdu("accueil");
  const n = C.filter((c) => !c.faux).length,
    faux = C.length - n;
  return `${top("filmer", "Mes défauts")}
<h2>${n ? `${n} défaut${n > 1 ? "s" : ""} noté${n > 1 ? "s" : ""}` : "Aucun défaut noté"}</h2>
<p class="soft">${C.some((c) => c.ia) ? "L'IA propose, c'est toi qui décides. Touche une ligne seulement si elle est fausse." : "Ajoute chaque défaut que tu vois."}</p>
${s.manque ? `<p class="demo">Une partie des images n'a pas pu être lue. Ajoute toi-même ce qui manque.</p>` : ""}
${
  C.length
    ? `<div class="card"><div class="hlist">${C.map(
        (c, i) =>
          `<button type="button" class="hrow" data-faux="${i}" aria-pressed="${!!c.faux}"><span class="hmain"><b style="white-space:normal${c.faux ? ";text-decoration:line-through" : ""}">${esc(c.texte)}</b><small>${c.faux ? "Retiré. Touche pour le remettre." : `${esc(piece(c.piece))}${c.doute ? " · à vérifier" : ""}`}</small></span>${c.quand ? `<span class="soft num">${esc(c.quand)}</span>` : ""}</button>`,
      ).join("")}</div></div>`
    : ""
}
<button type="button" class="btn" id="s-valider">${faux ? "Le reste est exact" : n ? "Tout est exact" : "Il n'y a aucun défaut"}</button>
<h2>Ajouter un défaut</h2>${formConstat("Ajouter")}`;
}
