/* Suivi d'un logement : liaisons de l'envoi au propriétaire et de la réponse à une accusation. */
import { etat } from "../etat.js";
import { MES } from "../mesure/mesure.js";
import { go } from "../navigation/routeur.js";
import { $, app, err } from "../utils/dom.js";
import { aujourdhui } from "../utils/texte.js";
import { ECHEC, ajout, dire, id } from "./commun.js";
import { lirePhoto, noterSuivi } from "./donnees.js";
import { suiviCourant, verifSuivie } from "./ecrans.js";
import { texteEnvoi } from "./ecrans-envoi.js";
import { donnerFichier, peutPartager } from "./fichiers.js";
import { pdfDate } from "./sceau.js";
import { constatLie } from "./regles.js";

const NOM = "etat-des-lieux.pdf";

async function copier(texte, info, ok) {
  try {
    await navigator.clipboard.writeText(texte);
    dire(info, ok);
    return true;
  } catch (e) {
    dire(info, "La copie n'a pas fonctionné : sélectionne le texte à la main.");
    return false;
  }
}

/** Ordinateur : le PDF est téléchargé, puis le courriel s'ouvre (un lien « mailto » ne peut pas joindre de fichier). */
async function parCourriel(pdf, sujet, texte) {
  await donnerFichier(pdf, NOM);
  const corps = encodeURIComponent(texte.replace(/\r?\n/g, "\r\n"));
  const copie = corps.length > 1700 && (await copier(texte, "#env-info", ""));
  dire(
    "#env-info",
    copie
      ? "PDF téléchargé et message copié. Colle le message dans le courriel et joins le PDF."
      : "PDF téléchargé. Joins-le au courriel qui vient de s'ouvrir.",
  );
  location.href = `mailto:?subject=${encodeURIComponent(sujet)}${corps.length > 1700 ? "" : `&body=${corps}`}`;
}

export function lierEnvoyer() {
  const b = $("#env-partager");
  if (!b) return;
  const texte = () => $("#env-msg").value.trim();
  // Le PDF est prêt avant le toucher : le téléphone refuse le partage si on le fait attendre après.
  const depart = $("#env-msg").value;
  pdfDate(id(), verifSuivie()).then(
    (pdf) => {
      if (!$("#env-msg")) return; // la personne a quitté l'écran
      if ($("#env-msg").value === depart) $("#env-msg").value = texteEnvoi(suiviCourant());
      const partage = peutPartager(pdf, NOM);
      b.textContent = partage ? "Partager le PDF et le message" : "Télécharger le PDF et ouvrir mon courriel";
      b.disabled = false;
      b.onclick = async () => {
        const sujet = "État des lieux d'arrivée";
        if (!partage) return parCourriel(pdf, sujet, texte());
        const r = await donnerFichier(pdf, NOM, { title: sujet, text: texte() });
        if (r === "partage") dire("#env-info", "Si ton message n'apparaît pas, reviens ici et copie-le.");
        if (r === "telecharge")
          dire("#env-info", "Le partage n'a pas marché : PDF téléchargé. Joins-le à ton courriel.");
      };
    },
    () => {
      b.hidden = true;
      dire("#env-info", "Le PDF n'a pas pu être créé sur cet appareil.");
    },
  );
  $("#env-copier").onclick = () => copier(texte(), "#env-info", "Message copié. N'oublie pas de joindre le PDF.");
  $("#env-fait").onclick = () => {
    if (!noterSuivi(id(), { envoyeLe: aujourdhui() })) return dire("#env-info", ECHEC);
    MES.noter("etat_des_lieux_envoye");
    go("monLogement");
  };
}

export function lierAccuse() {
  ajout((p) => {
    const C = (suiviCourant().constats || []).filter((x) => !x.faux);
    etat.fiche.accuse = { texte: p.texte, piece: p.piece, lie: constatLie(C, p.texte, p.piece) };
    MES.noter("accusation");
    go("accuse");
  });
  const c = $("#ac-copier");
  if (!c) return;
  err("");
  c.onclick = () => copier($("#ac-msg").value.trim(), "#ac-info", "Message copié.");
  const autre = $("#ac-autre");
  if (autre)
    autre.onclick = () => {
      etat.fiche.accuse = { ...etat.fiche.accuse, lie: null };
      go("accuse");
    };
  app.querySelectorAll("[data-photo]").forEach(async (im) => {
    const d = await lirePhoto(im.dataset.photo);
    if (d) {
      im.src = d;
      im.hidden = false;
    }
  });
}
