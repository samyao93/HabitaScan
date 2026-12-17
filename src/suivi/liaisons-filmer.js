/* État des lieux : lecture de la vidéo et des photos, puis recherche des défauts. */
import { MES } from "../mesure/mesure.js";
import { go } from "../navigation/routeur.js";
import { $, err } from "../utils/dom.js";
import { chercherDefauts } from "./analyse.js";
import { ECHEC, dire, id } from "./commun.js";
import { garderPhoto, noterSuivi, viderPhotos } from "./donnees.js";
import { formatVideo } from "./hevc.js";
import { reunirVues } from "./regles.js";
import { imagePhoto, imagesVideo } from "./video.js";

/* Ce qui aide à comprendre un échec, sans rien envoyer : « video/mp4, 350 Mo, hvc1 ». */
async function detail(f) {
  const codec = await formatVideo(f).catch(() => "");
  return [f.type || "type inconnu", `${Math.max(1, Math.round(f.size / 1e6))} Mo`, codec].filter(Boolean).join(", ");
}

export function lierFilmer() {
  if (!$("#s-video")) return;
  let video = [],
    photos = [],
    vues = [];
  const occupe = (oui) => ["#s-video", "#s-photos"].forEach((s) => $(s) && ($(s).disabled = oui));
  const resumer = () => {
    vues = reunirVues(video, photos);
    if (!$("#s-choix")) return;
    dire(
      "#s-etat",
      !vues.length
        ? ""
        : video.length && photos.length
          ? `Vidéo et photos prêtes : ${vues.length} images.`
          : video.length
            ? "Vidéo prête. Tu peux aussi ajouter des photos des défauts."
            : photos.length > vues.length
              ? `Les ${vues.length} premières photos sont prêtes.`
              : vues.length > 1
                ? `${vues.length} photos prêtes. Tu peux en ajouter d'autres.`
                : "1 photo prête. Tu peux en ajouter d'autres.",
    );
    $("#s-choix").hidden = !vues.length;
    if (vues.length) $("#s-choix").scrollIntoView({ block: "center" });
  };
  const lire = async (travail, echec) => {
    err("");
    $("#s-choix").hidden = true;
    occupe(true);
    let message = "";
    try {
      await travail();
    } catch (e) {
      message =
        e.message === "decodeur"
          ? "Cette vidéo demande un petit module qui n'a pas pu se télécharger. Vérifie ta connexion, puis réessaie."
          : await echec();
    }
    occupe(false);
    resumer();
    err(message);
  };
  $("#s-video").onchange = (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (f)
      lire(
        async () => {
          dire("#s-etat", "Lecture de la vidéo…");
          video = await imagesVideo(f, (i, n) => dire("#s-etat", `Lecture de la vidéo : ${i} / ${n}`));
        },
        async () =>
          `Cette vidéo n'a pas pu être lue. Filme de nouveau en qualité normale (1080p), ou prends des photos. Détail : ${await detail(f)}.`,
      );
  };
  $("#s-photos").onchange = (e) => {
    const F = [...e.target.files];
    e.target.value = "";
    if (F.length)
      lire(
        async () => {
          dire("#s-etat", "Lecture des photos…");
          for (const f of F.slice(0, 24)) photos.push({ quand: "", image: await imagePhoto(f) });
        },
        async () => "Une de ces photos n'a pas pu être lue. Choisis-en d'autres.",
      );
  };
  const ranger = async (constats, manque) => {
    const s = id();
    await viderPhotos(s);
    const C = [];
    for (const { vue, ...c } of constats) C.push({ ...c, photo: await garderPhoto(s, vue) });
    if (!noterSuivi(s, { constats: C, manque, filmeLe: new Date().toISOString(), valideLe: null }))
      throw new Error("stockage");
    go("constats");
  };
  $("#s-main").onclick = () => ranger([], 0).catch(() => err(ECHEC));
  const ia = $("#s-ia");
  if (ia)
    ia.onclick = async () => {
      ia.disabled = true;
      err("");
      dire("#s-etat", "Recherche des défauts…");
      try {
        const r = await chercherDefauts(vues, (i, n) => dire("#s-etat", `Recherche des défauts : ${i} / ${n} images`));
        if (!$("#s-ia")) return; // la personne a quitté l'écran
        await ranger(r.constats, r.manque);
        MES.noter("etat_des_lieux_ia");
      } catch (x) {
        if (!$("#s-ia")) return;
        ia.disabled = false;
        dire("#s-etat", "");
        err(
          x && x.message === "quota"
            ? "Tu as atteint la limite d'analyses pour aujourd'hui. Note les défauts toi-même, ou réessaie demain."
            : x && x.message === "ia"
              ? "L'analyse n'a pas fonctionné. Réessaie, ou note les défauts toi-même."
              : ECHEC,
        );
      }
    };
}
