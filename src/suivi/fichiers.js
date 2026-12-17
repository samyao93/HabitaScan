/* Suivi d'un logement : PDF de l'état des lieux, et remise d'un fichier (partage du téléphone ou téléchargement). */
import { dateLongue } from "../utils/texte.js";
import { lirePhoto } from "./donnees.js";
import { nomLogement, piece } from "./ecrans.js";
import { creerPdf } from "./pdf.js";

export async function pdfDuSuivi(s, x) {
  const C = (s.constats || []).filter((c) => !c.faux);
  const constats = [];
  for (const c of C)
    constats.push({
      titre: piece(c.piece),
      texte: `${c.texte}${c.doute ? " (à vérifier)" : ""}${c.quand ? `. Vidéo, ${c.quand}` : ""}`,
      image: await lirePhoto(c.photo),
    });
  const ia = C.some((c) => c.ia);
  const octets = creerPdf({
    titre: "État des lieux d'arrivée",
    sousTitre: s.adresse || nomLogement(x),
    infos: [
      ["Constaté le", dateLongue(s.filmeLe || s.valideLe)],
      ["Relu par le locataire le", dateLongue(s.valideLe)],
    ],
    intro: C.length
      ? `${C.length} défaut${C.length > 1 ? "s" : ""} noté${C.length > 1 ? "s" : ""}`
      : "Aucun défaut noté",
    constats,
    notes: [
      ia
        ? "Les défauts ont été proposés par une IA à partir des images, puis relus par le locataire. Ils décrivent ce qui est visible, sans établir la cause."
        : "Les défauts ont été notés par le locataire. Ils décrivent ce qui est visible, sans établir la cause.",
      "Code civil du Québec, article 1890 : l'état du logement peut être constaté par la description ou les photographies faites par les parties.",
      "Pour vérifier la date d'enregistrement de ce fichier et qu'il n'a pas été modifié : habitascan.vercel.app/preuve",
      "Les dates ci-dessus sont celles du téléphone. Ce document n'est pas un avis juridique et ne remplace pas une inspection.",
    ],
    signatures: ["Signature du locataire et date", "Signature du propriétaire et date (facultatif)"],
    pied: "HabitaScan",
  });
  return new Blob([octets], { type: "application/pdf" });
}

const fichier = (blob, nom) => new File([blob], nom, { type: blob.type });

export const peutPartager = (blob, nom) =>
  !!(navigator.share && navigator.canShare && navigator.canShare({ files: [fichier(blob, nom)] }));

/** Ouvre le partage du téléphone si possible, sinon télécharge. Renvoie « partage », « annule » ou « telecharge ». */
export async function donnerFichier(blob, nom, avec = { title: "HabitaScan" }) {
  const f = fichier(blob, nom);
  if (peutPartager(blob, nom))
    try {
      await navigator.share({ files: [f], ...avec });
      return "partage";
    } catch (e) {
      if (e && e.name === "AbortError") return "annule";
    }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nom;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  return "telecharge";
}
