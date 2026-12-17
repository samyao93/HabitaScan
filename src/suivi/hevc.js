/* Décodeur de secours pour le format HEVC des téléphones récents (vidéos .mov / .mp4, photos .heic), que plusieurs
   navigateurs ne lisent pas. Tout se passe sur l'appareil : seules la table des images et les images choisies sont lues
   dans le fichier, même s'il pèse plusieurs gigaoctets. Chaque image clé est présentée au décodeur comme une photo HEIC. */

let decodeur = null;

/** libheif (LGPL), chargé seulement quand le navigateur ne sait pas lire le fichier. */
function chargerDecodeur() {
  if (decodeur) return decodeur;
  decodeur = new Promise((ok, ko) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/libheif-js@1.23.7/libheif-wasm/libheif-bundle.js";
    // Intégrité (SRI) : si le CDN servait un autre fichier, le navigateur refuserait de l'exécuter.
    s.integrity = "sha384-x9UvWia1cwXQ1bSGV24+ZOT7MoeR/up1MJPAiPzn19qQSowlk92cXyvr1MoeWVSd";
    s.crossOrigin = "anonymous";
    s.onload = () => ok(window.libheif());
    s.onerror = () => {
      decodeur = null;
      ko(new Error("decodeur"));
    };
    document.head.appendChild(s);
  });
  return decodeur;
}

const type = (d, p) => String.fromCharCode(d.getUint8(p), d.getUint8(p + 1), d.getUint8(p + 2), d.getUint8(p + 3));

/** Boîtes MP4 contenues entre deux positions : [{ nom, debut, fin }] (contenu sans l'en-tête). */
function boites(d, debut, fin) {
  const L = [];
  for (let p = debut; p + 8 <= fin;) {
    let taille = d.getUint32(p),
      tete = 8;
    if (taille === 1 && p + 16 <= fin) {
      taille = Number(d.getBigUint64(p + 8));
      tete = 16;
    } else if (taille === 0) taille = fin - p;
    if (taille < tete || p + taille > fin) break;
    L.push({ nom: type(d, p + 4), debut: p + tete, fin: p + taille });
    p += taille;
  }
  return L;
}

/** Descend dans les boîtes : chercher(d, boite, "mdia", "minf"). */
const chercher = (d, b, ...noms) =>
  noms.reduce((x, nom) => x && boites(d, x.debut, x.fin).find((y) => y.nom === nom), b);

/** Table des images (« moov »), sans lire le reste du fichier. */
async function lireTable(fichier) {
  for (let p = 0; p + 8 <= fichier.size;) {
    const d = new DataView(await fichier.slice(p, p + 16).arrayBuffer());
    let taille = d.getUint32(0);
    if (taille === 1 && d.byteLength === 16) taille = Number(d.getBigUint64(8));
    else if (taille === 0) taille = fichier.size - p;
    if (taille < 8) return null;
    if (type(d, 4) === "moov") return new DataView(await fichier.slice(p, p + taille).arrayBuffer());
    p += taille;
  }
  return null;
}

/* Noms du format dans le fichier ; « dv.. » = Dolby Vision, même codage avec un complément de couleurs. */
const HEVC = ["hvc1", "hev1", "dvh1", "dvhe"];

/** Nom du format de l'image d'une vidéo (« avc1 », « hvc1 »…), ou "". */
export async function formatVideo(fichier) {
  const d = await lireTable(fichier),
    moov = d && boites(d, 0, d.byteLength)[0];
  for (const trak of moov ? boites(d, moov.debut, moov.fin).filter((b) => b.nom === "trak") : []) {
    const minf = chercher(d, trak, "mdia", "minf"),
      stsd = minf && chercher(d, minf, "vmhd") && chercher(d, minf, "stbl", "stsd");
    if (stsd) return boites(d, stsd.debut + 8, stsd.fin)[0].nom;
  }
  return "";
}

/** Images clés d'une piste HEVC : { hvcC, largeur, hauteur, tours, cles: [{ t, position, taille }] }, ou null. */
export function pisteHevc(d) {
  const moov = boites(d, 0, d.byteLength)[0];
  for (const trak of boites(d, moov.debut, moov.fin).filter((b) => b.nom === "trak")) {
    const stbl = chercher(d, trak, "mdia", "minf", "stbl"),
      stsd = stbl && chercher(d, stbl, "stsd"),
      entree = stsd && boites(d, stsd.debut + 8, stsd.fin).find((b) => HEVC.includes(b.nom)),
      hvcC = entree && boites(d, entree.debut + 78, entree.fin).find((b) => b.nom === "hvcC");
    if (!hvcC) continue;
    const u32 = (p) => d.getUint32(p),
      table = (nom) => chercher(d, stbl, nom),
      mdhd = chercher(d, trak, "mdia", "mdhd"),
      echelle = u32(mdhd.debut + (d.getUint8(mdhd.debut) === 1 ? 20 : 12)) || 1,
      stsz = table("stsz"),
      stsc = table("stsc"),
      stts = table("stts"),
      stss = table("stss"),
      co = table("stco") || table("co64");
    if (!stsz || !stsc || !stts || !co) continue;
    const fixe = u32(stsz.debut + 4),
      n = u32(stsz.debut + 8),
      large = co.nom === "co64",
      cle = stss && new Set(Array.from({ length: u32(stss.debut + 4) }, (_, i) => u32(stss.debut + 8 + 4 * i) - 1));
    const cles = [];
    let i = 0,
      regle = 0,
      temps = 0,
      duree = 0,
      reste = 0,
      suite = stts.debut + 8;
    for (let bloc = 0; bloc < u32(co.debut + 4) && i < n; bloc++) {
      while (regle + 1 < u32(stsc.debut + 4) && u32(stsc.debut + 8 + 12 * (regle + 1)) <= bloc + 1) regle++;
      let position = large ? Number(d.getBigUint64(co.debut + 8 + 8 * bloc)) : u32(co.debut + 8 + 4 * bloc);
      for (let k = u32(stsc.debut + 12 + 12 * regle); k > 0 && i < n; k--, i++) {
        if (!reste && suite + 8 <= stts.fin) {
          reste = u32(suite);
          duree = u32(suite + 4);
          suite += 8;
        }
        const taille = fixe || u32(stsz.debut + 12 + 4 * i);
        if (!cle || cle.has(i)) cles.push({ t: temps / echelle, position, taille });
        position += taille;
        temps += duree;
        reste--;
      }
    }
    const tkhd = chercher(d, trak, "tkhd"),
      m = tkhd.debut + (d.getUint8(tkhd.debut) === 1 ? 52 : 40),
      a = d.getInt32(m),
      b = d.getInt32(m + 4);
    return {
      hvcC: new Uint8Array(d.buffer.slice(d.byteOffset + hvcC.debut, d.byteOffset + hvcC.fin)),
      largeur: d.getUint16(entree.debut + 24),
      hauteur: d.getUint16(entree.debut + 26),
      tours: b > 0 ? 1 : a < 0 ? 2 : b < 0 ? 3 : 0, // quarts de tour vers la droite
      duree: temps / echelle,
      cles,
    };
  }
  return null;
}

const oct = (...x) => x.flatMap((v) => (typeof v === "string" ? [...v].map((c) => c.charCodeAt(0)) : v));
const n16 = (v) => [v >> 8, v & 255];
const n32 = (v) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255];
const boite = (nom, ...x) => {
  const c = oct(...x);
  return [...n32(c.length + 8), ...oct(nom), ...c];
};

/** Une image clé HEVC, emballée en photo HEIC d'une seule image. */
export function enHeic({ hvcC, largeur, hauteur }, image) {
  const zero = [0, 0, 0, 0],
    ftyp = boite("ftyp", "heic", zero, "mif1", "heic");
  const meta = (debut) =>
    boite(
      "meta",
      zero,
      boite("hdlr", zero, zero, "pict", zero, zero, zero, [0]),
      boite("pitm", zero, n16(1)),
      boite("iloc", zero, [0x44, 0], n16(1), n16(1), n16(0), n16(1), n32(debut), n32(image.length)),
      boite("iinf", zero, n16(1), boite("infe", [2, 0, 0, 0], n16(1), n16(0), "hvc1", [0])),
      boite(
        "iprp",
        boite("ipco", boite("hvcC", [...hvcC]), boite("ispe", zero, n32(largeur), n32(hauteur))),
        boite("ipma", zero, n32(1), n16(1), [2, 0x81, 2]),
      ),
    );
  const tete = [...ftyp, ...meta(ftyp.length + meta(0).length + 8), ...n32(image.length + 8), ...oct("mdat")];
  const r = new Uint8Array(tete.length + image.length);
  r.set(tete);
  r.set(image, tete.length);
  return r;
}

/** Photo HEIC (octets) dessinée sur un canevas. */
export async function decoderHeic(octets) {
  const lib = await chargerDecodeur(),
    [image] = new lib.HeifDecoder().decode(octets);
  if (!image) throw new Error("image");
  const c = document.createElement("canvas");
  c.width = image.get_width();
  c.height = image.get_height();
  const x = c.getContext("2d"),
    pixels = x.createImageData(c.width, c.height);
  await new Promise((ok, ko) => image.display(pixels, (r) => (r ? ok() : ko(new Error("image")))));
  x.putImageData(pixels, 0, 0);
  image.free();
  return c;
}

/** Images d'une vidéo HEVC aux moments voulus : `chaque(t, canevas, tours, i, n)` pour chacune. */
export async function imagesHevc(fichier, moments, chaque) {
  const d = await lireTable(fichier),
    piste = d && pisteHevc(d);
  if (!piste || !piste.cles.length) throw new Error("format");
  // L'image clé la plus proche de chaque moment, sans doublon
  const choisies = [
    ...new Set(
      moments(piste.duree).map((t) => piste.cles.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a))),
    ),
  ];
  for (const [i, k] of choisies.entries()) {
    const image = new Uint8Array(await fichier.slice(k.position, k.position + k.taille).arrayBuffer());
    chaque(k.t, await decoderHeic(enHeic(piste, image)), piste.tours, i + 1, choisies.length);
    await new Promise((ok) => setTimeout(ok)); // laisse l'écran afficher la progression
  }
}
