/* Images tirées d'une vidéo, sur l'appareil. La vidéo elle-même n'est jamais envoyée ni gardée par l'app. */
import { minutes, momentsVideo } from "./regles.js";

const LARGEUR = 1024;

function dessiner(source, l, h) {
  const k = Math.min(1, LARGEUR / Math.max(l, h, 1));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(l * k));
  c.height = Math.max(1, Math.round(h * k));
  c.getContext("2d").drawImage(source, 0, 0, c.width, c.height);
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

/** [{ t, quand, image }] : au plus 24 images réparties sur toute la vidéo. `avance(i, n)` suit la progression. */
export async function imagesVideo(fichier, avance = () => {}) {
  const v = document.createElement("video");
  const url = URL.createObjectURL(fichier);
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  try {
    const pret = evenement(v, "loadeddata", 30000);
    v.src = url;
    v.load();
    await pret;
    const T = momentsVideo(v.duration === Infinity ? 0 : v.duration);
    if (!T.length) throw new Error("video");
    const L = [];
    for (const t of T) {
      const place = evenement(v, "seeked", 15000);
      v.currentTime = t;
      await place;
      L.push({ t, quand: minutes(t), image: dessiner(v, v.videoWidth, v.videoHeight) });
      avance(L.length, T.length);
    }
    return L;
  } finally {
    URL.revokeObjectURL(url);
    v.removeAttribute("src");
    v.load();
  }
}

/** Une photo choisie, réduite comme les images de la vidéo. */
export function imagePhoto(fichier) {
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
