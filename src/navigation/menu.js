/* Menu du bas (quatre onglets) et bouton « retour » du téléphone. */
import { etat } from "../etat.js";
import { $, app, keep } from "../utils/dom.js";

const ONGLETS = [
  ["accueil", "Accueil", "maison"],
  ["verifier", "Vérifier", "bouclier"],
  ["historique", "Logements", "cle"],
  ["compte", "Compte", "personne"],
];

/* Écrans sans menu : avant la connexion, pendant un traitement ou la vérification d'identité. */
const SANS_MENU = [
  "bienvenue",
  "inscription",
  "code",
  "analyse",
  "identite",
  "identiteLecture",
  "identiteOk",
  "supprimer",
];

/* Onglet allumé pour les écrans qui ne sont pas eux-mêmes un onglet (les autres : Accueil). */
const FAMILLES = {
  verifier: ["resultat", "proprio", "signaler", "signalOk", "attente", "reno", "renoResultat", "approfondie"],
  historique: "detailVerif visite attenteCles filmer constats monLogement probleme depart envoyer accuse".split(" "),
  compte: ["confidentialite", "conditions", "apropos", "victime", "admin"],
};

export const ongletDe = (v) =>
  ONGLETS.some(([o]) => o === v) ? v : Object.keys(FAMILLES).find((o) => FAMILLES[o].includes(v)) || "accueil";

export const avecMenu = (v, session) => !!session && !SANS_MENU.includes(v);

/** Met le menu à jour pour l'écran affiché. */
export function afficherMenu(v, go) {
  const m = $("#menu");
  if (!m) return;
  m.hidden = !avecMenu(v, etat.session);
  if (m.hidden) return;
  const actif = ongletDe(v);
  m.innerHTML = ONGLETS.map(
    ([o, nom, icone]) =>
      `<button type="button" data-onglet="${o}" class="ic-${icone}" ${o === actif ? `aria-current="page"` : ""}>${nom}</button>`,
  ).join("");
  m.querySelectorAll("[data-onglet]").forEach(
    (b) =>
      (b.onclick = () => {
        const o = b.dataset.onglet;
        if (app.dataset.v === "verifier") keep(); // la saisie en cours est retrouvée en revenant
        if (o === "verifier" && etat.fiche.res) etat.fiche = {}; // annonce déjà vérifiée : on repart à neuf
        go(o);
      }),
  );
}

/* Retour du téléphone : une seule entrée d'historique sert de garde. Elle est remise à chaque écran, sauf l'accueil,
   où le retour quitte l'app comme d'habitude. */
export function garderRetour(v) {
  if (["accueil", "bienvenue"].includes(v)) return;
  try {
    if (!history.state || !history.state.hs) history.pushState({ hs: 1 }, "");
  } catch (e) {}
}

export function ecouterRetour(go) {
  window.addEventListener("popstate", () => {
    const v = app.dataset.v,
      b = $(".top .back");
    if (b) b.click();
    else if (v === "analyse") garderRetour(v);
    else if (["accueil", "bienvenue"].includes(v)) history.back();
    else go(etat.session ? "accueil" : "bienvenue");
  });
}
