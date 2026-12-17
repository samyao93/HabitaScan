/* Suivi d'un logement après la visite : règles sans affichage (dates, rappels, constats, messages). */
import { jourLocal, sansAccents } from "../utils/texte.js";

export const PIECES = ["Entrée", "Salon", "Chambre", "Salle de bain", "Cuisine", "Extérieur", "Autre"];

/* La pièce est gardée en français dans le dossier ; seul l'affichage change de langue. */
const PIECES_EN = ["Entrance", "Living room", "Bedroom", "Bathroom", "Kitchen", "Outside", "Other"];

export const nomPiece = (p, langue) => (langue === "en" ? PIECES_EN[PIECES.indexOf(p)] || p : p);

const JOUR = 86400000;
const DATE_ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Date du calendrier (sans heure) décalée de n jours : « 2027-07-01 », 2 → « 2027-07-03 ». */
export function plusJours(iso, n) {
  return new Date(Date.parse(iso + "T12:00:00Z") + n * JOUR).toISOString().slice(0, 10);
}

/** Vérifications dont on demande des nouvelles : logement, pas « Ne paie pas », du lendemain à 21 jours, sans réponse. */
export function aSuivre(verifs, suivis, jour) {
  return (verifs || []).filter((x) => {
    if (x.module === "reno" || x.c === "r" || !x.id) return false;
    const s = (suivis || {})[x.id];
    if (s) return s.statut === "attente" && s.relance <= jour;
    const age = Math.round((Date.parse(jour) - Date.parse(jourLocal(x.date))) / JOUR);
    return age >= 1 && age <= 21;
  });
}

/** Logement obtenu et pas encore quitté (le plus récent), ou null. */
export function logementActuel(suivis) {
  return (
    Object.values(suivis || {})
      .filter((s) => s.statut === "eu" && !s.quitteLe)
      .sort((a, b) => String(b.depuis).localeCompare(String(a.depuis)))[0] || null
  );
}

/** Étape à proposer : signer le bail, choisir la date, attendre, filmer, relire, ou logement en cours. */
export function etape(s, jour) {
  if (!DATE_ISO.test(s.cles || "")) return s.bailLe ? "date" : "signer";
  if (s.valideLe) return "bail";
  if ((s.constats || []).length || s.filmeLe) return "relire";
  return jour >= s.cles ? "filmer" : "attente";
}

/** Critères de la recherche suivante, repris du logement perdu (budget : 10 % de plus, arrondi à 25 $). */
export function criteresSuivants(x) {
  return {
    ville: x.ville && x.ville !== "Autre" ? x.ville : "",
    ch: x.ch == null ? "" : String(x.ch),
    max: x.prix ? Math.ceil((+x.prix * 1.1) / 25) * 25 : "",
  };
}

/** Moments de la vidéo à regarder (en secondes) : au plus `max` images, espacées d'au moins 2 secondes. */
export function momentsVideo(duree, max = 24) {
  if (!(duree > 0)) return [];
  const n = Math.max(1, Math.min(max, Math.floor(duree / 2)));
  return Array.from({ length: n }, (_, i) => Math.round(((i + 0.5) * duree * 10) / n) / 10);
}

/** Vidéo et photos réunies, `max` images en tout : les photos choisies d'abord (16 au plus s'il y a une vidéo), puis la
    vidéo, répartie du début à la fin. */
export function reunirVues(video, photos, max = 24) {
  const P = photos.slice(0, video.length ? 16 : max),
    n = Math.min(video.length, max - P.length);
  return [...Array.from({ length: n }, (_, i) => video[Math.floor(((i + 0.5) * video.length) / n)]), ...P];
}

export const minutes = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const mots = (t) =>
  sansAccents(t)
    .split(/[^a-z0-9]+/)
    .filter((m) => m.length > 3);

/** Deux constats de la même pièce qui partagent au moins les deux tiers de leurs mots : le même défaut vu deux fois. */
function memeDefaut(a, b) {
  if (a.piece !== b.piece) return false;
  const A = new Set(mots(a.texte)),
    B = new Set(mots(b.texte));
  const petit = Math.min(A.size, B.size);
  return petit > 0 && [...A].filter((m) => B.has(m)).length / petit >= 0.66;
}

/** Réunit les constats de l'IA : textes courts, pièces connues, sans doublon, 30 au plus. */
export function fusionConstats(bruts) {
  const L = [];
  for (const c of bruts || []) {
    const texte = String((c && c.texte) || "")
      .trim()
      .slice(0, 140);
    if (!texte) continue;
    const n = { ...c, texte, piece: PIECES.includes(c.piece) ? c.piece : "Autre" };
    if (!L.some((x) => memeDefaut(x, n))) L.push(n);
  }
  return L.slice(0, 30);
}

/** Message au propriétaire pour un problème pendant le bail. */
export function messageProbleme(texte, piece, dejaVu, langue = "fr") {
  const t = String(texte || "")
    .trim()
    .replace(/[.!\s]+$/, "");
  if (langue === "en")
    return `Hello, I would like to report a problem in the apartment (${nomPiece(piece, "en").toLowerCase()}): ${t}. ${dejaVu ? `It was already noted when I moved in, on ${dejaVu}. ` : ""}When could you come and look at it? I can send you a photo. Thank you.`;
  return `Bonjour, je vous signale un problème dans le logement (${piece.toLowerCase()}) : ${t}. ${dejaVu ? `Il était déjà noté à mon arrivée, le ${dejaVu}. ` : ""}Quand pourriez-vous passer le voir ? Je peux vous envoyer une photo. Merci.`;
}

/** Constat d'arrivée qui ressemble au problème décrit (même pièce, un mot important en commun), ou null. */
export function constatLie(constats, texte, piece) {
  const M = new Set(mots(texte));
  return (constats || []).find((c) => c.piece === piece && mots(c.texte).some((m) => M.has(m))) || null;
}

const ics = (t) =>
  String(t)
    .replace(/\\/g, "\\\\")
    .replace(/([;,])/g, "\\$1")
    .replace(/\r?\n/g, "\\n");

/** Rappel pour l'agenda du téléphone (fichier .ics) : le jour des clés, à 8 h, heure locale. */
export function rappelAgenda(cles, titre, description, id, maintenant = new Date()) {
  if (!DATE_ISO.test(cles)) return "";
  const j = cles.replace(/-/g, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//HabitaScan//Suivi//FR",
    "BEGIN:VEVENT",
    `UID:${String(id).replace(/[^a-zA-Z0-9-]/g, "")}@habitascan`,
    `DTSTAMP:${maintenant.toISOString().replace(/[-:]|\.\d{3}/g, "")}`,
    `DTSTART:${j}T080000`,
    `DTEND:${j}T083000`,
    `SUMMARY:${ics(titre)}`,
    `DESCRIPTION:${ics(description)}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:PT0S",
    `DESCRIPTION:${ics(titre)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
