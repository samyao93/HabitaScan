/* La même annonce publiée ailleurs sur le web.
   Avant de dire « c'est la même annonce », il faut une preuve forte : la photo réellement identique
   (correspondance complète de Google Vision), un texte distinctif recopié, ou la même adresse.
   Une photo seulement ressemblante ou un titre générique (« Appartement de 2 chambres et 1 salle de bain »)
   ne suffit pas. Une page qui situe le logement dans une autre ville n'est jamais présentée comme une copie. */
import { CFG } from "../admin/parametres.js";
import { sb } from "../config.js";
import { etat } from "../etat.js";
import { esc, money } from "../utils/dom.js";
import { urlWeb } from "../utils/liens.js";

const hoteDe = (u) => {
  try {
    return new URL(u).hostname.replace(/^(www|m|fr|en|web)\./, "");
  } catch (e) {
    return "";
  }
};

/** Texte en minuscules, sans accents ni ponctuation, entouré d'espaces (pour chercher des mots entiers). */
const norm = (t) =>
  " " +
  String(t || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim() +
  " ";

/* Mots que l'on trouve dans presque toutes les annonces de logement, ou dans l'interface des sites :
   ils ne permettent pas de reconnaître une annonce précise. */
const MOTS_GENERIQUES = new Set(
  (
    "appartement appart appt logement logements condo maison studio loft chambre chambres salle salles bain bains eau " +
    "de du des et au aux le la les un une en pour avec par sur dans sans tres plus non pas ou qui que est il elle cet " +
    "cette ce ces son sa ses mon ma mes votre vos notre nos louer location loyer loue mois mensuel disponible disponibles " +
    "dispo immediatement libre bail cuisine salon manger chambre fermee sous sol rez chaussee etage demi " +
    "stationnement rangement inclus incluse chauffe eclaire electricite electromenagers laveuse secheuse entree " +
    "pieds carres balcon balcons beau belle grand grande neuf neuve renove renovee lumineux propre calme quartier pres " +
    "proche tout toute tous metro autobus bus ecole epicerie janvier fevrier mars avril mai juin juillet aout septembre " +
    "octobre novembre decembre bonjour article contacter vendeur envoyer description details voir photos photo prix " +
    "apartment bedroom bedrooms bathroom bathrooms rent for available the and with month"
  ).split(" "),
);

/** Mots qui distinguent un texte d'une autre annonce : au moins 4 lettres, ni chiffre ni mot générique. */
function motsDistinctifs(t) {
  return [...new Set(norm(t).trim().split(" "))].filter(
    (m) => m.length >= 4 && !/\d/.test(m) && !MOTS_GENERIQUES.has(m),
  );
}

/** La phrase la plus distinctive du texte, ou null si le texte n'a que des formules génériques. */
export function phraseDistinctive(t) {
  const phr = String(t || "")
    .split(/\n|(?<=[.!?])\s+/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.split(" ").length >= 8 && !/https?:|@|\d{3}[\s.-]?\d{3}[\s.-]?\d{4}/.test(s))
    .map((s) => ({ s, n: motsDistinctifs(s).length }))
    .filter((x) => x.n >= 3);
  if (!phr.length) return null;
  phr.sort((a, b) => b.n - a.n || b.s.length - a.s.length);
  return phr[0].s.split(" ").slice(0, 16).join(" ");
}

export function prixDans(t) {
  const m = String(t || "").match(/(\d{1,2}[\s  ,.]?\d{3}|\d{3,4})\s*\$|\$\s*(\d{1,2},?\d{3}|\d{3,4})/);
  if (!m) return null;
  const n = +String(m[1] || m[2]).replace(/\D/g, "");
  return n >= 300 && n <= 10000 ? n : null;
}

/* Villes et quartiers repérables dans le titre ou l'extrait d'une page.
   « Québec » seul n'est pas une ville (province, LogisQuébec) : on cherche « ville de Québec » ou un quartier. */
const VILLES = {
  Montréal: [
    "montreal",
    "mtl",
    "plateau mont royal",
    "rosemont",
    "verdun",
    "hochelaga",
    "villeray",
    "ahuntsic",
    "lasalle",
    "anjou",
    "saint laurent",
    "cote des neiges",
    "notre dame de grace",
    "ndg",
  ],
  Québec: [
    "ville de quebec",
    "quebec city",
    "limoilou",
    "sainte foy",
    "charlesbourg",
    "beauport",
    "saint roch",
    "saint sauveur",
    "vieux quebec",
    "montcalm",
    "loretteville",
    "val belair",
    "cap rouge",
    "lebourgneuf",
  ],
  Laval: ["laval", "chomedey", "sainte rose", "vimont", "pont viau"],
  Longueuil: ["longueuil", "vieux longueuil", "saint hubert", "greenfield park"],
  Brossard: ["brossard"],
  Boucherville: ["boucherville"],
  "Saint-Lambert": ["saint lambert"],
  Gatineau: ["gatineau", "hull", "aylmer"],
  Sherbrooke: ["sherbrooke"],
  "Trois-Rivières": ["trois rivieres"],
  Saguenay: ["saguenay", "chicoutimi", "jonquiere"],
  Lévis: ["levis"],
  Terrebonne: ["terrebonne"],
  Repentigny: ["repentigny"],
  Blainville: ["blainville"],
  "Saint-Jérôme": ["saint jerome"],
  "Saint-Jean-sur-Richelieu": ["saint jean sur richelieu"],
  Châteauguay: ["chateauguay"],
  Granby: ["granby"],
  "Saint-Hyacinthe": ["saint hyacinthe"],
  Drummondville: ["drummondville"],
  Rimouski: ["rimouski"],
  "Rivière-du-Loup": ["riviere du loup"],
  Ottawa: ["ottawa"],
  Toronto: ["toronto"],
};

/** Villes nommées dans un texte (noms de la liste VILLES). « Université Laval » est à Québec, pas à Laval. */
export function villesDans(t) {
  const n = norm(t).replace(/ universite laval /g, " ville de quebec ");
  return Object.keys(VILLES).filter((v) => VILLES[v].some((m) => n.includes(" " + m + " ")));
}

/** Vrai quand la page situe le logement ailleurs que dans la ville de l'annonce vérifiée. */
function autreVille(F, txt) {
  if (!F.ville || F.ville === "Autre") return false;
  const vs = villesDans(txt);
  if (!vs.length || vs.includes(F.ville)) return false;
  // Ville absente de la liste : on la cherche telle quelle dans le texte.
  return !norm(txt).includes(norm(F.ville));
}

/** Même adresse : le numéro civique et un mot distinctif du nom de rue de l'annonce se retrouvent sur la page. */
function memeAdresse(F, txt) {
  const a = norm(F.adr);
  const num = (a.match(/ (\d{1,5}) /) || [])[1];
  const rue = motsDistinctifs(F.adr).filter((m) => !/^(rue|avenue|boulevard|chemin|place|montee|rang|route)$/.test(m));
  if (!num || !rue.length) return false;
  const n = norm(txt);
  return n.includes(" " + num + " ") && rue.some((m) => n.includes(" " + m + " "));
}

/** Texte recopié : au moins 3 mots distinctifs de la phrase cherchée se retrouvent sur la page. */
function texteRecopie(phrase, txt) {
  const mots = motsDistinctifs(phrase);
  if (mots.length < 3) return false;
  const n = norm(txt);
  const trouves = mots.filter((m) => n.includes(" " + m + " ")).length;
  return trouves >= 3 && trouves >= mots.length * 0.6;
}

export async function chercherCopies() {
  if (!etat.session || !CFG.recherche) return null;
  const t =
    etat.fiche.annonce && etat.fiche.annonce.length > 80
      ? etat.fiche.annonce
      : etat.fiche.ocrTxt || etat.fiche.annonce || "";
  const phrase = phraseDistinctive(t);
  if (!phrase) return null;
  try {
    const { data, error } = await sb.functions.invoke("chercher-copies", { body: { phrase } });
    return error || !data || data.error ? null : { ...data, phrase };
  } catch (e) {
    return null;
  }
}

/** Toutes les pages trouvées ailleurs (texte et photos), chacune avec la force de la preuve. */
export function candidatsWeb(F) {
  const actuel = (F.lienN || "").split(/[?#]/)[0];
  const site = actuel ? hoteDe(actuel) : "";
  const phrase = (F.copiesWeb || {}).phrase || "";
  // Seuls les liens http(s) sont gardés : ces adresses viennent de services externes (défense en profondeur).
  const garder = (r) => r && urlWeb(r.url) && r.url.split(/[?#]/)[0] !== actuel && (!site || hoteDe(r.url) !== site);
  const textes = ((F.copiesWeb || {}).resultats || []).filter(garder).map((r) => {
    const txt = (r.titre || "") + " " + (r.extrait || "");
    // Une ancienne réponse sans la phrase cherchée : on ne peut pas juger du texte, la preuve reste faible.
    return { url: r.url, txt, source: "texte", fort: !!phrase && texteRecopie(phrase, txt) };
  });
  const photos = ((F.images || {}).details || []).filter(garder).map((r) => ({
    url: r.url,
    txt: r.titre || "",
    source: "photo",
    // Correspondance complète seulement : une photo « partiellement semblable » peut être une autre cuisine blanche.
    fort: r.complet === true,
  }));
  return [...textes, ...photos].map((x) => {
    const ville = autreVille(F, x.txt);
    const adresse = !!F.adr && memeAdresse(F, x.txt);
    return { ...x, autreVille: ville, fort: !ville && (x.fort || adresse), p: prixDans(x.txt) };
  });
}

const lien = (x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(hoteDe(x.url))}</a>`;
const prixDifferent = (F, p) => p && F.prixN && Math.abs(p - F.prixN) > Math.max(50, F.prixN * 0.1);
/** Une seule entrée par page, la preuve la plus forte gagne. */
const parPage = (liste) => {
  const m = new Map();
  liste.forEach((x) => {
    const k = x.url.split(/[?#]/)[0];
    if (!m.has(k) || (x.fort && !m.get(k).fort)) m.set(k, x);
  });
  return [...m.values()];
};

export function itemsCopiesWeb(F) {
  const it = [];
  const tous = parPage(candidatsWeb(F).filter((x) => !x.autreVille));
  const forts = tous.filter((x) => x.fort);
  const autrePrix = forts.filter((x) => prixDifferent(F, x.p));
  const semblables = tous.filter((x) => !x.fort && prixDifferent(F, x.p));
  if (autrePrix.length)
    it.push({
      c: "y",
      t: `<b>La même annonce apparaît ailleurs sur le web à un autre prix</b> : ${autrePrix
        .slice(0, 3)
        .map((x) => `${money(x.p)} sur ${lien(x)}`)
        .join(", ")}. Une annonce copiée avec un prix différent est un signe classique de fraude.`,
      law: "Recherche des photos et du texte de l'annonce sur le web",
    });
  else if (semblables.length)
    it.push({
      c: "i",
      t: `<b>Une annonce semblable est affichée à un autre prix</b> : ${semblables
        .slice(0, 2)
        .map((x) => `${money(x.p)} sur ${lien(x)}`)
        .join(
          ", ",
        )}. Rien ne prouve que c'est le même logement : compare les photos et l'adresse avant d'en tirer une conclusion.`,
      law: "Recherche des photos et du texte de l'annonce sur le web",
    });
  const memeTexte = forts.filter((x) => x.source === "texte" && !autrePrix.includes(x));
  if (!autrePrix.length && memeTexte.length)
    it.push({
      c: "i",
      t: `<b>Le même texte apparaît aussi sur ${memeTexte.slice(0, 3).map(lien).join(", ")}.</b> C'est normal si le propriétaire publie à plusieurs endroits : compare le numéro et le nom de l'annonceur.`,
      law: "Recherche du texte de l'annonce sur le web",
    });
  return it;
}

/** Les photos de l'annonce publiées sur d'autres pages : seules les photos identiques comptent. */
export function itemsImagesWeb(F, fait) {
  const im = F.images;
  if (!im) return [];
  // Ancienne réponse du serveur, sans le détail des correspondances : on garde l'ancien comportement prudent.
  const detaille = (im.details || []).some((d) => d && typeof d.complet === "boolean");
  const pages = detaille
    ? parPage(candidatsWeb({ ...F, copiesWeb: null }).filter((x) => x.fort)).map((x) => x.url)
    : [];
  if (pages.length)
    return [
      {
        c: "y",
        t: `<b>Ces photos apparaissent telles quelles sur ${pages.length} autre${pages.length > 1 ? "s" : ""} page${pages.length > 1 ? "s" : ""} du web.</b> Les fraudeurs copient souvent les photos d'une vraie annonce. ${pages
          .slice(0, 3)
          .map((u) => lien({ url: u }))
          .join(", ")}`,
        law: "Recherche d'image inversée (Google Vision)",
        fait,
      },
    ];
  if (!detaille && (im.pages || []).length)
    return [
      {
        c: "i",
        t: "Des photos semblables apparaissent ailleurs sur le web. Ce n'est peut-être pas le même logement : compare les photos et l'adresse.",
        law: "Recherche d'image inversée (Google Vision)",
      },
    ];
  if (im.ok)
    return [{ c: "g", t: "Les photos de la capture n'ont pas été trouvées telles quelles ailleurs sur le web." }];
  return [];
}
