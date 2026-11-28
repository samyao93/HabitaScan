// « La même annonce ailleurs sur le web » : il faut une preuve forte avant de l'affirmer.
// Cas réel (novembre 2026) : un 4½ au sous-sol face au Centre Vidéotron à Québec (Marketplace, 915 $)
// a été présenté comme la même annonce qu'un 4½ avec 2 balcons au 40 rue de l'Église à Longueuil (LogisQuébec, 1 500 $).
import { test } from "node:test";
import assert from "node:assert/strict";
import { chargerApp } from "./charger-app.mjs";

const hs = chargerApp();
const itemsCopiesWeb = hs("itemsCopiesWeb"),
  itemsImagesWeb = hs("itemsImagesWeb"),
  phraseDistinctive = hs("phraseDistinctive"),
  villesDans = hs("villesDans");

const OCR_MARKETPLACE = `Appartement de 2 chambres et 1 salle de
bain
$915/mois
Contacter le vendeur
Bonjour, cet article est-il disponible ?
Description
Face au centre videotron 4.5 au sous sol ! non chauffé et
non éclairé , entrée laveuse sécheuse ,1 stationnement ,1
rangement ,`;

const MARKETPLACE = { ville: "Québec", ch: "2", prixN: 915, ocrTxt: OCR_MARKETPLACE };
const LOGISQUEBEC = {
  url: "https://www.logisquebec.com/fr/appartement-a-louer/longueuil/364951",
  titre: "Appartement à Longueuil - 4 1/2 Avec 2 Balcons | LogisQuébec",
  extrait:
    "40 rue de l'Église, app8, Le Vieux-Longueuil (Longueuil) | Montérégie 1 500$ par mois. Appartement 4½ à louer, 2 Chambres, 1 Salle de bain/d'eau",
};
const LOGIS_SANS_VILLE = {
  url: "https://www.logisquebec.com/fr/appartement-a-louer/364951",
  titre: "Appartement de 2 chambres et 1 salle de bain - 1 500$ par mois",
};

test("copies web : le titre générique de Marketplace n'est pas une phrase distinctive", () => {
  assert.equal(phraseDistinctive("Appartement de 2 chambres et 1 salle de bain à louer pour le 1er juillet"), null);
  const p = phraseDistinctive(OCR_MARKETPLACE);
  assert.ok(p && /videotron/i.test(p), p);
});

test("copies web : villes repérées dans une page (Université Laval est à Québec)", () => {
  assert.deepEqual([...villesDans(LOGISQUEBEC.titre + " " + LOGISQUEBEC.extrait)], ["Longueuil"]);
  assert.deepEqual([...villesDans("LogisQuébec, Québec")], []);
  assert.deepEqual([...villesDans("près de l'Université Laval")], ["Québec"]);
});

test("copies web : photo seulement ressemblante, autre ville → pas « même annonce »", () => {
  const F = {
    ...MARKETPLACE,
    images: {
      ok: true,
      details: [{ url: LOGISQUEBEC.url, titre: LOGISQUEBEC.titre + " " + LOGISQUEBEC.extrait, complet: false }],
    },
  };
  assert.equal(itemsCopiesWeb(F).length, 0);
  assert.deepEqual(
    [...itemsImagesWeb(F)].map((i) => i.c),
    ["g"],
  );
});

test("copies web : même la photo identique ne suffit pas si la page situe le logement dans une autre ville", () => {
  const F = {
    ...MARKETPLACE,
    images: {
      ok: true,
      details: [{ url: LOGISQUEBEC.url, titre: LOGISQUEBEC.titre + " " + LOGISQUEBEC.extrait, complet: true }],
    },
  };
  assert.equal(itemsCopiesWeb(F).length, 0);
});

test("copies web : texte trouvé sans mots distinctifs en commun → pas « même annonce »", () => {
  const F = {
    ...MARKETPLACE,
    copiesWeb: { phrase: phraseDistinctive(OCR_MARKETPLACE), resultats: [LOGISQUEBEC, LOGIS_SANS_VILLE] },
  };
  const it = itemsCopiesWeb(F);
  assert.ok(!it.some((i) => /même annonce/.test(i.t)), JSON.stringify(it));
  assert.ok(it.every((i) => i.c === "i"));
});

test("copies web : photo partiellement semblable, sans ville contraire → message prudent seulement", () => {
  const F = {
    ...MARKETPLACE,
    images: { ok: true, details: [{ url: LOGIS_SANS_VILLE.url, titre: LOGIS_SANS_VILLE.titre, complet: false }] },
  };
  const it = itemsCopiesWeb(F);
  assert.equal(it.length, 1);
  assert.equal(it[0].c, "i");
  assert.match(it[0].t, /Rien ne prouve que c'est le même logement/);
});

test("copies web : preuves fortes → « même annonce à un autre prix »", () => {
  // Photo identique dans la même ville
  const photo = itemsCopiesWeb({
    ...MARKETPLACE,
    images: {
      ok: true,
      details: [
        {
          url: "https://www.kijiji.ca/v-appartement/ville-de-quebec/1",
          titre: "4 1/2 Limoilou 1 200 $",
          complet: true,
        },
      ],
    },
  });
  assert.equal(photo[0].c, "y");
  assert.match(photo[0].t, /même annonce/);
  // Texte distinctif recopié
  const texte = itemsCopiesWeb({
    ...MARKETPLACE,
    copiesWeb: {
      phrase: phraseDistinctive(OCR_MARKETPLACE),
      resultats: [
        {
          url: "https://www.kijiji.ca/v-appartement/2",
          titre: "4 1/2 à 650 $",
          extrait: "Face au centre videotron 4.5 au sous sol ! non chauffé",
        },
      ],
    },
  });
  assert.equal(texte[0].c, "y");
  // Même adresse
  const adresse = itemsCopiesWeb({
    ...MARKETPLACE,
    adr: "250 boulevard Wilfrid-Hamel",
    images: {
      ok: true,
      details: [
        {
          url: "https://www.kijiji.ca/v-appartement/3",
          titre: "250 boul. Wilfrid-Hamel, 4 1/2, 1 400 $",
          complet: false,
        },
      ],
    },
  });
  assert.equal(adresse[0].c, "y");
});
