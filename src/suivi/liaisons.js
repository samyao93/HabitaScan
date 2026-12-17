/* Suivi d'un logement : liaisons des écrans. */
import { etat, nouveauF } from "../etat.js";
import { lierInstallo } from "../installo/passerelle.js";
import { MES } from "../mesure/mesure.js";
import { go } from "../navigation/routeur.js";
import { $, app, err } from "../utils/dom.js";
import { aujourdhui } from "../utils/texte.js";
import { chercherDefauts } from "./analyse.js";
import { ECHEC, ajout, dire, id } from "./commun.js";
import { garderPhoto, noterSuivi, viderPhotos } from "./donnees.js";
import { suiviCourant, verifSuivie } from "./ecrans.js";
import { donnerFichier } from "./fichiers.js";
import { lierDepart, lierMonLogement, lierProbleme } from "./liaisons-bail.js";
import { lierAccuse, lierEnvoyer } from "./liaisons-envoi.js";
import { protegerStockage } from "./protection.js";
import { lierSauvegarde } from "./ecrans-sauvegarde.js";
import { criteresSuivants, plusJours, rappelAgenda } from "./regles.js";
import { imagePhoto, imagesVideo } from "./video.js";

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
              "Filmer mon logement avant de déballer",
              "Ouvre HabitaScan et fais une vidéo de chaque pièce : https://habitascan.vercel.app/app",
              id(),
            ),
          ],
          { type: "text/calendar" },
        ),
        "rappel-cles.ics",
      );
}

/* Vidéo ou photos, puis recherche des défauts */
function lierFilmer() {
  if (!$("#s-video")) return;
  let vues = [];
  const lire = async (travail) => {
    err("");
    $("#s-choix").hidden = true;
    try {
      vues = await travail();
      dire("#s-etat", vues.length > 1 ? `${vues.length} images prêtes.` : "1 image prête.");
      if ($("#s-choix")) {
        $("#s-choix").hidden = false;
        $("#s-choix").scrollIntoView({ block: "center" });
      }
    } catch (e) {
      dire("#s-etat", "");
      err("Ce fichier n'a pas pu être lu ici. Essaie avec des photos.");
    }
  };
  $("#s-video").onchange = (e) => {
    const f = e.target.files[0];
    if (f)
      lire(() => {
        dire("#s-etat", "Lecture de la vidéo…");
        return imagesVideo(f, (i, n) => dire("#s-etat", `Lecture de la vidéo : ${i} / ${n}`));
      });
  };
  $("#s-photos").onchange = (e) => {
    const F = [...e.target.files].slice(0, 24);
    if (F.length)
      lire(async () => {
        dire("#s-etat", "Lecture des photos…");
        const L = [];
        for (const f of F) L.push({ quand: "", image: await imagePhoto(f) });
        return L;
      });
  };
  const ranger = async (constats, manque) => {
    const s = id();
    await viderPhotos(s);
    const C = [];
    for (const { vue, ...c } of constats) C.push({ ...c, photo: await garderPhoto(s, vue) });
    if (!noterSuivi(s, { constats: C, manque, filmeLe: new Date().toISOString(), valideLe: null }))
      throw new Error("stockage");
    go("constats");
  };
  $("#s-main").onclick = () => ranger([], 0).catch(() => err(ECHEC));
  const ia = $("#s-ia");
  if (ia)
    ia.onclick = async () => {
      ia.disabled = true;
      err("");
      dire("#s-etat", "Recherche des défauts…");
      try {
        const r = await chercherDefauts(vues, (i, n) => dire("#s-etat", `Recherche des défauts : ${i} / ${n} images`));
        if (!$("#s-ia")) return; // la personne a quitté l'écran
        await ranger(r.constats, r.manque);
        MES.noter("etat_des_lieux_ia");
      } catch (x) {
        if (!$("#s-ia")) return;
        ia.disabled = false;
        dire("#s-etat", "");
        err(
          x && x.message === "quota"
            ? "Tu as atteint la limite d'analyses pour aujourd'hui. Note les défauts toi-même, ou réessaie demain."
            : x && x.message === "ia"
              ? "L'analyse n'a pas fonctionné. Réessaie, ou note les défauts toi-même."
              : ECHEC,
        );
      }
    };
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
