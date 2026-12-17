/* Suivi d'un logement : la copie de l'appareil. Les textes dans localStorage, les photos dans IndexedDB, rangés par
   compte. Rien n'est envoyé à HabitaScan, sauf si la personne active la sauvegarde (sauvegarde.js). */
import { etat } from "../etat.js";
import { LS } from "../utils/stockage.js";

const cle = (nom) => `hs_${nom}_${(etat.profil && etat.profil.id) || "local"}`;

/* Liaisons avec la sauvegarde dans le compte (sauvegarde.js), sans dépendance dans l'autre sens. */
const compte = { change() {}, photosEffacees() {}, photoAbsente: async () => null };
export const brancher = (o) => Object.assign(compte, o);

/** Tous les dossiers, y compris la trace de ceux qui ont été supprimés (identifiant et date seulement). */
export const dossiersBruts = () => LS.get(cle("suivi")) || {};

export const remplacerDossiers = (T) => LS.set(cle("suivi"), T);

export const tousSuivis = () => Object.fromEntries(Object.entries(dossiersBruts()).filter(([, s]) => !s.supprime));

export const suivi = (id) => tousSuivis()[id] || null;

/** Crée ou complète le suivi d'une vérification. Renvoie false si l'appareil refuse d'enregistrer. */
export function noterSuivi(id, champs) {
  const T = dossiersBruts(),
    ancien = T[id] && !T[id].supprime ? T[id] : { id };
  T[id] = { ...ancien, ...champs, modifieLe: new Date().toISOString() };
  remplacerDossiers(T);
  compte.change(id);
  return !!suivi(id);
}

/* Annonces que la personne a trouvées déjà louées : cachées de ses prochaines recherches. */
export const dejaLouees = () => LS.get(cle("louees")) || [];

export function cacherAnnonce(url) {
  LS.set(cle("louees"), [...dejaLouees().filter((u) => u !== url), url].slice(-200));
}

/* Photos (images JPEG) */
function base() {
  return new Promise((ok, ko) => {
    const r = indexedDB.open("habitascan", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("photos");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
}

async function magasin(mode, travail) {
  const b = await base();
  try {
    return await new Promise((ok, ko) => {
      const t = b.transaction("photos", mode);
      const r = travail(t.objectStore("photos"));
      t.oncomplete = () => ok(r && r.result);
      t.onerror = t.onabort = () => ko(t.error);
    });
  } finally {
    b.close();
  }
}

/** Range une image (data URL) ou un PDF (Blob) sous cette clé. */
export const rangerPhoto = (k, contenu) => magasin("readwrite", (m) => m.put(contenu, k));

/** Garde une image (data URL) et renvoie sa clé. */
export async function garderPhoto(suiviId, dataUrl) {
  const k = `${suiviId}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  await rangerPhoto(k, dataUrl);
  return k;
}

export async function lirePhotoLocale(k) {
  if (!k) return null;
  try {
    return (await magasin("readonly", (m) => m.get(k))) || null;
  } catch (e) {
    return null;
  }
}

/** Lit une photo sur l'appareil, sinon dans la sauvegarde du compte. */
export const lirePhoto = async (k) => (k ? (await lirePhotoLocale(k)) || (await compte.photoAbsente(k)) : null);

async function effacerPhotos(suiviId) {
  compte.photosEffacees(suiviId);
  try {
    await magasin("readwrite", (m) => m.delete(IDBKeyRange.bound(suiviId + "/", suiviId + "/￿")));
  } catch (e) {}
}

/** Efface les photos d'un suivi qui ne servent plus (avant un nouveau tour du logement). */
export const viderPhotos = effacerPhotos;

/** Supprime un dossier et ses photos. La trace évite qu'un autre téléphone ne le fasse revenir. */
export async function supprimerSuivi(id) {
  await effacerPhotos(id);
  const T = dossiersBruts();
  T[id] = { id, supprime: true, modifieLe: new Date().toISOString() };
  remplacerDossiers(T);
  compte.change(id);
}

/** Efface tout ce que le suivi garde sur l'appareil pour ce compte (suppression du compte). */
export async function effacerSuivis() {
  for (const id of Object.keys(tousSuivis())) await effacerPhotos(id);
  LS.set(cle("suivi"), {});
  LS.set(cle("louees"), []);
}
