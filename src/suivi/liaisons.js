/* Suivi d'un logement : liaisons des écrans. */
import { etat, nouveauF } from "../etat.js";
import { lierInstallo } from "../installo/passerelle.js";
import { MES } from "../mesure/mesure.js";
import { go } from "../navigation/routeur.js";
import { $, app, err } from "../utils/dom.js";
import { aujourdhui } from "../utils/texte.js";
import { ECHEC, ajout, dire, id } from "./commun.js";
import { noterSuivi } from "./donnees.js";
import { suiviCourant, verifSuivie } from "./ecrans.js";
import { donnerFichier } from "./fichiers.js";
import { lierDepart, lierMonLogement, lierProbleme } from "./liaisons-bail.js";
import { lierAccuse, lierEnvoyer } from "./liaisons-envoi.js";
import { lierFilmer } from "./liaisons-filmer.js";
import { protegerStockage } from "./protection.js";
import { lierSauvegarde } from "./ecrans-sauvegarde.js";
import { criteresSuivants, plusJours, rappelAgenda } from "./regles.js";

/* Après la visite */
function lierVisite() {
  app.querySelectorAll("[data-nouvelle]").forEach(
    (b) =>
      (b.onclick = () => {
        const r = b.dataset.nouvelle,
          x = verifSuivie(),
          jour = aujourdhui();
        MES.noter("visite_" + r);
        const attend = r === "attente" || r === "plustard";
        const reponse = {
          statut: attend ? "attente" : r,
          pasVisite: r === "plustard",
          depuis: jour,
          bailLe: null,
          cles: null,
          relance: attend ? plusJours(jour, 2) : null,
        };
        if (!noterSuivi(id(), reponse)) return dire("#s-note", ECHEC);
        if (r === "eu") return go("attenteCles");
        if (r === "perdu") {
          nouveauF({ filtre: criteresSuivants(x), suivant: true });
          return go("trouver");
        }
        etat.fiche.visiteNotee = true;
        go("visite");
      }),
  );
  const c = $("#s-changer");
  if (c)
    c.onclick = () => {
      delete etat.fiche.visiteNotee;
      go("visite");
    };
}

const versProprio = (y) => {
  Object.assign(etat.fiche, { ville: y.ville, ch: y.ch, prixN: y.prix, lienN: y.lien, retourProprio: "attenteCles" });
  go("proprio");
};

/* Signature du bail, puis en attendant les clés */
function lierAttente() {
  const f = $("#f-cles"),
    x = verifSuivie();
  const signe = $("#s-signe");
  if (signe) {
    $("#s-proprio").onclick = () => versProprio(x || {});
    signe.onclick = () => {
      if (!noterSuivi(id(), { bailLe: aujourdhui() })) return dire("#s-note", ECHEC);
      MES.noter("bail_signe");
      go("attenteCles");
    };
  }
  if (!f) return;
  if (x && $("#installo-date")) $("#installo-date").value = suiviCourant().cles || "";
  if (x) lierInstallo(x);
  f.onsubmit = (e) => {
    e.preventDefault();
    const d = $("#cles").value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return err("Choisis la date.");
    if (!noterSuivi(id(), { cles: d })) return err(ECHEC);
    protegerStockage();
    go("attenteCles");
  };
  const a = $("#s-agenda");
  if (a)
    a.onclick = () =>
      donnerFichier(
        new Blob(
          [
            rappelAgenda(
              suiviCourant().cles,
              "Faire l'état des lieux avant de déballer",
              "Ouvre HabitaScan et montre chaque pièce, en vidéo ou en photos : https://habitascan.vercel.app/app",
              id(),
            ),
          ],
          { type: "text/calendar" },
        ),
        "rappel-cles.ics",
      );
}

function lierConstats() {
  app.querySelectorAll("[data-faux]").forEach(
    (b) =>
      (b.onclick = () => {
        const C = [...suiviCourant().constats],
          i = +b.dataset.faux;
        C[i] = { ...C[i], faux: !C[i].faux };
        noterSuivi(id(), { constats: C });
        go("constats");
      }),
  );
  ajout((c) => {
    if (!noterSuivi(id(), { constats: [...(suiviCourant().constats || []), c] })) return err(ECHEC);
    go("constats");
  });
  const v = $("#s-valider");
  if (v)
    v.onclick = () => {
      noterSuivi(id(), { valideLe: new Date().toISOString(), envoyeLe: null, pdfLe: null, reponduLe: null });
      protegerStockage();
      MES.noter("etat_des_lieux_fini");
      go("monLogement");
    };
}

const LIER = {
  visite: lierVisite,
  attenteCles: lierAttente,
  filmer: lierFilmer,
  constats: lierConstats,
  monLogement: lierMonLogement,
  probleme: lierProbleme,
  depart: lierDepart,
  envoyer: lierEnvoyer,
  accuse: lierAccuse,
};

export function lierSuivi(v) {
  app.querySelectorAll("[data-suivi]").forEach(
    (b) =>
      (b.onclick = () => {
        nouveauF({ suiviId: b.dataset.suivi });
        go(b.dataset.vers);
      }),
  );
  if (v === "resultat") delete etat.fiche.retourProprio;
  if (v !== "probleme") delete etat.fiche.msgProbleme;
  if (v !== "accuse") delete etat.fiche.accuse;
  if (LIER[v]) LIER[v]();
  lierSauvegarde(v);
}
