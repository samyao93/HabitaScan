/* Suivi d'un logement : outils communs aux liaisons (dossier en cours, messages, formulaire « défaut »). */
import { etat } from "../etat.js";
import { $, err } from "../utils/dom.js";
import { garderPhoto } from "./donnees.js";
import { imagePhoto } from "./video.js";

export const id = () => etat.fiche.suiviId;
export const langue = () => (document.documentElement.dataset.langue === "en" ? "en" : "fr");
export const ECHEC = "Ton téléphone n'a pas pu enregistrer. Libère de l'espace, puis réessaie.";

export const dire = (sel, t) => {
  const e = $(sel);
  if (e) {
    e.textContent = t;
    e.hidden = !t;
  }
};

/** Lit le formulaire « défaut » : { piece, texte, photo } ou null si le texte manque. */
async function lireConstat() {
  const texte = $("#c-texte").value.trim(),
    f = $("#c-photo") && $("#c-photo").files[0],
    piece = $("#c-piece").value;
  if (texte.length < 3) {
    err("Décris ce que tu vois en quelques mots.");
    return null;
  }
  return { piece, texte, photo: f ? await garderPhoto(id(), await imagePhoto(f)) : null };
}

/** Liaison du formulaire « défaut » : `suite` reçoit le constat lu. */
export const ajout = (suite) => {
  const f = $("#f-constat");
  if (!f) return;
  if ($("#c-photo"))
    $("#c-photo").onchange = (e) =>
      dire("#c-photo-nom", e.target.files[0] ? "Photo ajoutée" : "Ajouter une photo (facultatif)");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const b = $("#go");
    b.disabled = true;
    try {
      const c = await lireConstat();
      if (c) return suite(c);
    } catch (x) {
      err("La photo n'a pas pu être enregistrée. Essaie sans photo.");
    }
    b.disabled = false;
  };
};
