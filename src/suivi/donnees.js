/* Suivi d'un logement : tout reste sur l'appareil. Les textes dans localStorage, les photos dans IndexedDB,
   rangés par compte. Rien n'est envoyé à HabitaScan ; le PDF est la copie à garder ailleurs. */
import { etat } from "../etat.js";
import { LS } from "../utils/stockage.js";

const cle = (nom) => `hs_${nom}_${(etat.profil && etat.profil.id) || "local"}`;

export const tousSuivis = () => LS.get(cle("suivi")) || {};

export const suivi = (id) => tousSuivis()[id] || null;

/** Crée ou complète le suivi d'une vérification. Renvoie false si l'appareil refuse d'enregistrer. */
export function noterSuivi(id, champs) {
  const T = tousSuivis();
  T[id] = { ...(T[id] || { id }), ...champs };
  LS.set(cle("suivi"), T);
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

/** Garde une image (data URL) et renvoie sa clé. */
export async function garderPhoto(suiviId, dataUrl) {
  const k = `${suiviId}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  await magasin("readwrite", (m) => m.put(dataUrl, k));
  return k;
}

export async function lirePhoto(k) {
  if (!k) return null;
  try {
    return (await magasin("readonly", (m) => m.get(k))) || null;
  } catch (e) {
    return null;
  }
}

async function effacerPhotos(suiviId) {
  try {
    await magasin("readwrite", (m) => m.delete(IDBKeyRange.bound(suiviId + "/", suiviId + "/￿")));
  } catch (e) {}
}

/** Efface les photos d'un suivi qui ne servent plus (avant un nouveau tour du logement). */
export const viderPhotos = effacerPhotos;

/** Supprime un dossier et ses photos de l'appareil. */
export async function supprimerSuivi(id) {
  await effacerPhotos(id);
  const T = tousSuivis();
  delete T[id];
  LS.set(cle("suivi"), T);
}

/** Efface tout ce que le suivi garde sur l'appareil pour ce compte (suppression du compte). */
export async function effacerSuivis() {
  for (const id of Object.keys(tousSuivis())) await effacerPhotos(id);
  LS.set(cle("suivi"), {});
  LS.set(cle("louees"), []);
}
