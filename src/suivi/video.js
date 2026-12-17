/* Images tirées d'une vidéo, sur l'appareil. La vidéo elle-même n'est jamais envoyée ni gardée par l'app. */
import { decoderHeic, imagesHevc } from "./hevc.js";
import { minutes, momentsVideo } from "./regles.js";

const LARGEUR = 1024;

/** Dessine une image réduite ; `tours` = quarts de tour vers la droite. */
function dessiner(source, l, h, tours = 0) {
  const k = Math.min(1, LARGEUR / Math.max(l, h, 1)),
    L = Math.max(1, Math.round(l * k)),
    H = Math.max(1, Math.round(h * k)),
    couche = tours % 2 === 1;
  const c = document.createElement("canvas");
  c.width = couche ? H : L;
  c.height = couche ? L : H;
  const x = c.getContext("2d");
  x.translate(c.width / 2, c.height / 2);
  x.rotate((tours * Math.PI) / 2);
  x.drawImage(source, -L / 2, -H / 2, L, H);
  return c.toDataURL("image/jpeg", 0.75);
}

const evenement = (v, nom, ms) =>
  new Promise((ok, ko) => {
    const fin = (f, x) => {
      clearTimeout(t);
      v.removeEventListener(nom, bon);
      v.removeEventListener("error", mal);
      f(x);
    };
    const bon = () => fin(ok);
    const mal = () => fin(ko, new Error("video"));
    const t = setTimeout(mal, ms);
    v.addEventListener(nom, bon);
    v.addEventListener("error", mal);
  });

/** Durée réelle : certaines vidéos ne l'inscrivent pas, il faut aller à la fin pour la connaître. */
async function dureeVideo(v) {
  if (v.duration !== Infinity) return v.duration;
  const fin = evenement(v, "seeked", 15000);
  v.currentTime = 1e7;
  await fin;
  return Number.isFinite(v.duration) ? v.duration : v.currentTime;
}

/** Lecture par le navigateur lui-même. */
async function parNavigateur(fichier, avance) {
  const v = document.createElement("video");
  const url = URL.createObjectURL(fichier);
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  try {
    const pret = evenement(v, "loadeddata", 15000);
    v.src = url;
    v.load();
    // Sur iPhone, rien n'est chargé tant que la lecture n'a pas commencé.
    const joue = v.play();
    if (joue) joue.catch(() => {});
    await pret;
    v.pause();
    if (!v.videoWidth) throw new Error("format"); // seul le son est lisible
    const T = momentsVideo(await dureeVideo(v));
    const L = [];
    for (const [i, t] of T.entries()) {
      try {
        const place = evenement(v, "seeked", 8000);
        v.currentTime = t;
        await place;
        L.push({ t, quand: minutes(t), image: dessiner(v, v.videoWidth, v.videoHeight) });
      } catch (e) {
        if (v.error || i - L.length >= 2) break; // une image manquée n'annule pas les autres
      }
      avance(i + 1, T.length);
    }
    if (L.length < T.length / 2 || !L.length) throw new Error("format");
    return L;
  } finally {
    URL.revokeObjectURL(url);
    v.removeAttribute("src");
    v.load();
  }
}

/** [{ t, quand, image }] : au plus 24 images réparties sur toute la vidéo. `avance(i, n)` suit la progression. */
export async function imagesVideo(fichier, avance = () => {}) {
  try {
    return await parNavigateur(fichier, avance);
  } catch (e) {
    const L = [];
    await imagesHevc(fichier, momentsVideo, (t, c, tours, i, n) => {
      L.push({ t, quand: minutes(t), image: dessiner(c, c.width, c.height, tours) });
      avance(i, n);
    });
    return L;
  }
}

function photoNavigateur(fichier) {
  return new Promise((ok, ko) => {
    const im = new Image();
    const url = URL.createObjectURL(fichier);
    im.onload = () => {
      ok(dessiner(im, im.naturalWidth, im.naturalHeight));
      URL.revokeObjectURL(url);
    };
    im.onerror = () => {
      URL.revokeObjectURL(url);
      ko(new Error("image"));
    };
    im.src = url;
  });
}

/** Une photo choisie, réduite comme les images de la vidéo. Les photos HEIC passent par le décodeur de secours. */
export async function imagePhoto(fichier) {
  try {
    return await photoNavigateur(fichier);
  } catch (e) {
    const c = await decoderHeic(new Uint8Array(await fichier.arrayBuffer()));
    return dessiner(c, c.width, c.height);
  }
}
