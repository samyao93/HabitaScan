/* Suivi d'un logement : date d'enregistrement du PDF, donnée par le serveur et non par le téléphone.
   Seule l'empreinte du fichier est envoyée. Le même fichier doit être gardé : un PDF refait aurait une autre empreinte. */
import { sb } from "../config.js";
import { MES } from "../mesure/mesure.js";
import { langue } from "./commun.js";
import { lirePhoto, noterSuivi, rangerPhoto, suivi } from "./donnees.js";
import { pdfDuSuivi } from "./fichiers.js";

export const PAGE_PREUVE = "https://habitascan.vercel.app/preuve";

export async function empreinte(blob) {
  const h = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return [...new Uint8Array(h)].map((o) => o.toString(16).padStart(2, "0")).join("");
}

/** Le PDF daté correspond-il encore au dossier ? (Une autre adresse ou une nouvelle relecture demande un nouveau PDF.) */
export const sceauValide = (s) =>
  !!s.sceau && s.sceau.valideLe === s.valideLe && s.sceau.adresse === (s.adresse || "") && s.sceau.langue === langue();

async function enregistrer(pdf) {
  try {
    const { data, error } = await sb.rpc("enregistrer_preuve", { p_empreinte: await empreinte(pdf) });
    const l = Array.isArray(data) ? data[0] : null;
    return !error && l && l.cree_le ? l : null;
  } catch (e) {
    return null;
  }
}

/** Le PDF du dossier, daté par le serveur si possible. Hors ligne, ou avant la migration : le PDF sans date du serveur. */
export async function pdfDate(id, x) {
  const s = suivi(id);
  if (sceauValide(s)) {
    const garde = await lirePhoto(s.sceau.cle);
    if (garde) return garde;
  }
  const pdf = await pdfDuSuivi(s, x);
  const p = await enregistrer(pdf);
  if (p) {
    const cle = `${id}/pdf-${p.ref}`;
    try {
      await rangerPhoto(cle, pdf);
      noterSuivi(id, {
        sceau: { le: p.cree_le, cle, adresse: s.adresse || "", valideLe: s.valideLe, langue: langue() },
      });
      MES.noter("preuve_enregistree");
    } catch (e) {} // sans copie du fichier exact, la date ne servirait à rien
  }
  return pdf;
}
