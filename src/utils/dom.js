/* Petits outils d'affichage : sélection, échappement HTML, barre du haut, messages, questions oui/non. */
import { etat } from "../etat.js";

export const $ = (s) => document.querySelector(s);

export const app = $("#app");

export const esc = (t) =>
  String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** Section repliée : le titre et un résumé restent visibles. L'état ouvert est retenu pendant la vérification en cours
    (voir lierPlis dans navigation/routeur.js), pour qu'un nouvel affichage ne referme pas ce que la personne lit. */
export const pli = (cle, titre, corps, resume = "", ouvert = false) => {
  const choix = (etat.fiche.plis || {})[cle];
  return `<details class="card pli" data-pli="${cle}" ${(choix ?? ouvert) ? "open" : ""}><summary><span><b>${titre}</b>${resume ? `<small>${resume}</small>` : ""}</span></summary><div class="pli-corps">${corps}</div></details>`;
};

export const money = (n) => Number(n).toLocaleString("fr-CA") + " $";

export const top = (back, title) =>
  `<div class="top">${back ? `<button class="back" data-go="${back}">‹ Retour</button>` : ""}${title ? "" : `<svg class="logo-mini" aria-hidden="true"><use href="#logo"/></svg>`}<b>${title || "HabitaScan"}</b><span class="sp"></span>${back ? "" : `<button type="button" class="lang-btn" data-langue="en" lang="en" aria-label="English version">EN</button>`}<button type="button" class="theme-btn" data-theme-toggle aria-label="Changer de thème"></button></div>`;

export function yn(k, q) {
  return `<div class="q">${q}<div class="yn" role="group" aria-label="${esc(q)}"><button type="button" data-yn="${k}" data-v="oui" aria-pressed="${etat.fiche[k] === "oui"}">Oui</button><button type="button" data-yn="${k}" data-v="non" aria-pressed="${etat.fiche[k] === "non"}">Non</button></div></div>`;
}

export const err = (m) => {
  const e = $("#e");
  if (e) {
    e.textContent = m;
    e.hidden = !m;
  }
};

export const busy = (on, label) => {
  const b = $("#go");
  if (b) {
    b.disabled = on;
    if (label) b.textContent = label;
  }
};

export function keep() {
  ["annonce", "lien", "ville", "ch", "prix", "adr", "txt", "contact"].forEach((k) => {
    const el = $("#" + k);
    if (el) etat.fiche[k] = el.value;
  });
}
