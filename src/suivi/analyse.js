/* Recherche des défauts visibles par l'IA (fonction serveur etat-des-lieux), par lots de 8 images. */
import { sb } from "../config.js";
import { fusionConstats } from "./regles.js";

const LOT = 8;

/* Adaptateur (Supabase : fonction etat-des-lieux → Claude Haiku 5.5) */
export const EDL = {
  async lire(images) {
    const langue = document.documentElement.dataset.langue === "en" ? "en" : "fr";
    const { data, error } = await sb.functions.invoke("etat-des-lieux", { body: { images, langue } });
    if (error) throw new Error(error.context && error.context.status === 429 ? "quota" : "ia");
    if (!data || !Array.isArray(data.constats)) throw new Error("ia");
    return data.constats;
  },
};

/** Constats trouvés dans les images [{ quand, image }]. Un lot en échec n'efface pas les autres : `manque` le dit. */
export async function chercherDefauts(vues, avance = () => {}) {
  const bruts = [];
  let manque = 0,
    erreur = null;
  for (let i = 0; i < vues.length; i += LOT) {
    const lot = vues.slice(i, i + LOT);
    try {
      const R = await EDL.lire(lot.map((v) => v.image.split(",")[1]));
      for (const c of R) {
        const v = lot[c.image - 1];
        if (v)
          bruts.push({ piece: c.piece, texte: c.defaut, doute: !!c.doute, quand: v.quand, vue: v.image, ia: true });
      }
    } catch (e) {
      manque += lot.length;
      erreur = e;
      if (e.message === "quota") {
        manque = vues.length - i;
        break;
      }
    }
    avance(Math.min(i + LOT, vues.length), vues.length);
  }
  if (manque === vues.length) throw erreur || new Error("ia");
  return { constats: fusionConstats(bruts), manque };
}
