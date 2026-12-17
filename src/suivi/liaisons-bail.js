/* Suivi d'un logement, pendant le bail : liaisons du dossier, du problème à signaler et du départ. */
import { etat } from "../etat.js";
import { MES } from "../mesure/mesure.js";
import { go } from "../navigation/routeur.js";
import { $, app, err } from "../utils/dom.js";
import { aujourdhui, jourLocal } from "../utils/texte.js";
import { ECHEC, ajout, dire, id, langue } from "./commun.js";
import { lirePhoto, noterSuivi, supprimerSuivi } from "./donnees.js";
import { jourCles, suiviCourant, verifSuivie } from "./ecrans.js";
import { donnerFichier } from "./fichiers.js";
import { pdfDate } from "./sceau.js";
import { constatLie, messageProbleme } from "./regles.js";

const garderAdresse = () => noterSuivi(id(), { adresse: $("#p-adr").value.trim().slice(0, 160) });

export function lierMonLogement() {
  const f = $("#f-pdf");
  if (!f) return;
  f.onsubmit = async (e) => {
    e.preventDefault();
    const b = $("#go");
    b.disabled = true;
    garderAdresse();
    try {
      const r = await donnerFichier(await pdfDate(id(), verifSuivie()), "etat-des-lieux.pdf");
      if (r !== "annule") noterSuivi(id(), { pdfLe: aujourdhui() });
      if (r === "telecharge")
        dire("#p-info", "PDF enregistré dans tes téléchargements. Garde aussi une copie ailleurs.");
    } catch (x) {
      dire("#p-info", "Le PDF n'a pas pu être créé sur cet appareil.");
    }
    b.disabled = false;
  };
  $("#s-envoyer").onclick = () => {
    garderAdresse();
    go("envoyer");
  };
  const rep = $("#s-repondu");
  if (rep)
    rep.onclick = () => {
      noterSuivi(id(), { reponduLe: aujourdhui() });
      MES.noter("proprio_repondu");
      go("monLogement");
    };
  app.querySelectorAll("[data-regle]").forEach(
    (b) =>
      (b.onclick = () => {
        const P = [...suiviCourant().problemes];
        P[+b.dataset.regle] = { ...P[+b.dataset.regle], regleLe: aujourdhui() };
        noterSuivi(id(), { problemes: P });
        go("monLogement");
      }),
  );
  const s = $("#s-effacer");
  s.onclick = async () => {
    if (!s.dataset.ok) {
      s.dataset.ok = "1";
      s.textContent = "Confirmer : supprimer le dossier et ses photos";
      return;
    }
    await supprimerSuivi(id());
    go("accueil");
  };
}

export function lierProbleme() {
  const c = $("#pb-copier");
  if (c)
    c.onclick = async () => {
      try {
        await navigator.clipboard.writeText(etat.fiche.msgProbleme);
        c.textContent = "Copié !";
      } catch (e) {
        dire("#pb-info", "La copie n'a pas fonctionné : sélectionne le texte à la main.");
      }
    };
  ajout((p) => {
    const s = suiviCourant();
    const lie = constatLie(
      (s.constats || []).filter((x) => !x.faux),
      p.texte,
      p.piece,
    );
    const le = new Date().toISOString();
    if (!noterSuivi(id(), { problemes: [...(s.problemes || []), { ...p, le }] })) return err(ECHEC);
    MES.noter("probleme_signale");
    etat.fiche.msgProbleme = messageProbleme(p.texte, p.piece, lie ? jourCles(jourLocal(s.valideLe)) : "", langue());
    go("probleme");
  });
}

export function lierDepart() {
  app.querySelectorAll("[data-photo]").forEach(async (im) => {
    const d = await lirePhoto(im.dataset.photo);
    if (d) {
      im.src = d;
      im.hidden = false;
    }
  });
  app.querySelectorAll("[data-partage]").forEach(
    (b) =>
      (b.onclick = () => {
        noterSuivi(id(), { partage: b.dataset.partage });
        MES.noter("partage_" + b.dataset.partage);
        go("depart");
      }),
  );
  const q = $("#s-quitter");
  if (q)
    q.onclick = () => {
      noterSuivi(id(), { quitteLe: aujourdhui() });
      go("accueil");
    };
}
