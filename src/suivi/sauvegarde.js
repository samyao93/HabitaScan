/* Suivi d'un logement : sauvegarde facultative dans le compte (tables suivis et suivi-photos, migration 20261217).
   L'appareil reste la copie de travail ; la version la plus récente de chaque dossier l'emporte.
   Tant que la migration n'est pas appliquée, `S.dispo` est faux et rien ne change pour la personne. */
import { sb } from "../config.js";
import { etat } from "../etat.js";
import { MES } from "../mesure/mesure.js";
import { brancher, dossiersBruts, lirePhotoLocale, rangerPhoto, remplacerDossiers } from "./donnees.js";

const REGLAGES = "_reglages",
  VERSION = "2026-12";

const S = { dispo: false, actif: false, photos: false, panne: false, noms: new Set() };
export const sauvegarde = () => ({ dispo: S.dispo, actif: S.actif, photos: S.photos, panne: S.panne });

const moi = () => etat.profil && etat.profil.id;
const table = () => sb.from("suivis");
const boite = () => sb.storage.from("suivi-photos");

/** Réunit deux versions des dossiers. Renvoie ceux à garder ici et les identifiants à envoyer au compte. */
export function fusionner(ici, compte) {
  const garder = {},
    envoyer = [];
  const date = (d) => String((d && d.modifieLe) || "");
  for (const id of new Set([...Object.keys(ici), ...Object.keys(compte)])) {
    const a = ici[id],
      b = compte[id];
    const local = !b || (a && date(a) > date(b));
    garder[id] = local ? a : b;
    if (local) envoyer.push(id);
  }
  return { garder, envoyer };
}

/** Nom d'un fichier dans le stockage : « <compte>/<dossier>_<clé>.jpg », sans sous-dossier. */
const nomFichier = (k) => k.replace(/\//g, "_") + (k.includes("/pdf-") ? ".pdf" : ".jpg");

const clesPhotos = (d) =>
  [...(d.constats || []), ...(d.problemes || [])]
    .map((x) => x.photo)
    .concat(d.sceau && d.sceau.cle)
    .filter(Boolean);

const verifier = ({ error, data }) => {
  if (error) throw error;
  return data;
};

async function envoyerPhotos(d) {
  for (const k of clesPhotos(d)) {
    const nom = nomFichier(k);
    if (S.noms.has(nom)) continue;
    const p = await lirePhotoLocale(k);
    if (!p) continue;
    const corps = typeof p === "string" ? await (await fetch(p)).blob() : p;
    const { error } = await boite().upload(`${moi()}/${nom}`, corps, { contentType: corps.type });
    if (error && !/exist|duplicate/i.test(error.message || "")) throw error;
    S.noms.add(nom);
  }
}

async function envoyer(id) {
  const d = dossiersBruts()[id];
  if (!S.actif || !d || !moi()) return;
  try {
    verifier(await table().upsert({ user_id: moi(), suivi_id: id, donnees: d }, { onConflict: "user_id,suivi_id" }));
    if (S.photos && !d.supprime) await envoyerPhotos(d);
    S.panne = false;
  } catch (e) {
    S.panne = true; // repris au prochain changement ou à la prochaine ouverture
  }
}

/* Un envoi par dossier, une demi-seconde après le dernier changement. */
const attente = {};
function bientot(id) {
  if (!S.actif) return;
  clearTimeout(attente[id]);
  attente[id] = setTimeout(() => envoyer(id), 500);
}

async function listerFichiers() {
  const noms = [];
  for (let debut = 0; debut < 400; debut += 100) {
    const L = verifier(await boite().list(moi(), { limit: 100, offset: debut })) || [];
    noms.push(...L.map((f) => f.name));
    if (L.length < 100) break;
  }
  return noms;
}

async function retirerFichiers(noms) {
  for (let i = 0; i < noms.length; i += 100)
    verifier(await boite().remove(noms.slice(i, i + 100).map((n) => `${moi()}/${n}`)));
  noms.forEach((n) => S.noms.delete(n));
}

/** À l'ouverture de la session : lit l'accord, puis réunit les dossiers du compte et ceux de l'appareil. */
export async function chargerSauvegarde() {
  Object.assign(S, { dispo: false, actif: false, photos: false, panne: false, noms: new Set() });
  if (!moi()) return;
  try {
    const L = verifier(await table().select("suivi_id,donnees"));
    if (!Array.isArray(L)) return;
    S.dispo = true;
    const compte = Object.fromEntries(L.map((x) => [x.suivi_id, x.donnees]));
    const r = compte[REGLAGES];
    delete compte[REGLAGES];
    if (!r || r.actif !== true) return;
    S.actif = true;
    S.photos = r.photos === true;
    const { garder, envoyer: E } = fusionner(dossiersBruts(), compte);
    remplacerDossiers(garder);
    if (S.photos) S.noms = new Set(await listerFichiers());
    E.forEach(bientot);
    if (S.photos)
      Object.values(garder).some((d) => clesPhotos(d).some((k) => !S.noms.has(nomFichier(k)))) && reprendre();
  } catch (e) {
    S.panne = S.actif;
  }
}

const reprendre = () => Object.keys(dossiersBruts()).forEach(bientot);

/** Accord de la personne : dossiers, et photos seulement si elle l'a coché. */
export async function activerSauvegarde(photos) {
  const donnees = { actif: true, photos: !!photos, version: VERSION, le: new Date().toISOString() };
  verifier(await table().upsert({ user_id: moi(), suivi_id: REGLAGES, donnees }, { onConflict: "user_id,suivi_id" }));
  const nouveau = !S.actif;
  S.actif = true;
  S.photos = !!photos;
  if (!photos) await retirerFichiers(await listerFichiers());
  await Promise.all(Object.keys(dossiersBruts()).map(envoyer));
  if (nouveau) MES.noter("sauvegarde_activee");
}

/** Retrait de l'accord : plus aucune écriture permise, puis tout est effacé du compte. L'appareil garde sa copie. */
export async function arreterSauvegarde() {
  const donnees = { actif: false };
  verifier(await table().upsert({ user_id: moi(), suivi_id: REGLAGES, donnees }, { onConflict: "user_id,suivi_id" }));
  S.actif = S.photos = false;
  Object.values(attente).forEach(clearTimeout);
  await retirerFichiers(await listerFichiers());
  verifier(await table().delete().eq("user_id", moi()));
}

async function recupererPhoto(k) {
  if (!S.actif || !S.noms.has(nomFichier(k))) return null;
  const { data } = await boite().download(`${moi()}/${nomFichier(k)}`);
  if (!data) return null;
  const p = k.includes("/pdf-")
    ? new Blob([data], { type: "application/pdf" })
    : await new Promise((ok, ko) => {
        const l = new FileReader();
        l.onload = () => ok(String(l.result).replace(/^data:[^;,]*/, "data:image/jpeg"));
        l.onerror = ko;
        l.readAsDataURL(data);
      });
  await rangerPhoto(k, p).catch(() => {});
  return p;
}

brancher({
  change: bientot,
  photosEffacees: (id) => {
    const L = [...S.noms].filter((n) => n.startsWith(id + "_"));
    if (S.actif && L.length) retirerFichiers(L).catch(() => (S.panne = true));
  },
  photoAbsente: (k) => recupererPhoto(k).catch(() => null),
});
