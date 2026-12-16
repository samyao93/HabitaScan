/* État des lieux en PDF, fabriqué sur l'appareil, sans bibliothèque : texte en Helvetica, photos en JPEG. */
const L = 612,
  H = 792,
  M = 54; // format lettre, marge de 0,75 po

/* Largeur des caractères 32 à 126 en Helvetica (millièmes) ; une lettre accentuée a la largeur de sa lettre de base. */
const LARG =
  "278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584"
    .split(" ")
    .map(Number);

/* Caractères hors Latin-1 que WinAnsi sait écrire. */
const WIN = {
  "€": 128,
  "…": 133,
  œ: 156,
  Œ: 140,
  "‘": 145,
  "’": 146,
  "“": 147,
  "”": 148,
  "•": 149,
  "–": 150,
  "—": 151,
};

/** Texte → octets WinAnsi ; un caractère inconnu devient « ? », les espaces spéciales une espace simple. */
export function winAnsi(t) {
  return [...String(t).normalize("NFC").replace(/\s/g, " ")].map((c) => {
    const n = c.codePointAt(0);
    return WIN[c] || ((n >= 32 && n < 127) || (n > 160 && n < 256) ? n : 63);
  });
}

export function largeur(t, taille, gras) {
  let s = 0;
  for (const c of String(t).normalize("NFD").replace(/[̀-ͯ]/g, "")) s += LARG[c.charCodeAt(0) - 32] || 556;
  return (s * taille * (gras ? 1.07 : 1)) / 1000;
}

export function couper(t, max, taille, gras) {
  const lignes = [];
  let l = "";
  for (let m of String(t).split(/\s+/).filter(Boolean)) {
    while (largeur(m, taille, gras) > max) {
      let n = m.length - 1;
      while (n > 1 && largeur(m.slice(0, n), taille, gras) > max) n--;
      if (l) lignes.push(l);
      lignes.push(m.slice(0, n));
      l = "";
      m = m.slice(n);
    }
    const x = l ? `${l} ${m}` : m;
    if (l && largeur(x, taille, gras) > max) {
      lignes.push(l);
      l = m;
    } else l = x;
  }
  if (l) lignes.push(l);
  return lignes;
}

/** Dimensions d'un JPEG, lues dans ses en-têtes (null si ce n'est pas un JPEG lisible). */
export function tailleJpeg(o) {
  if (o[0] !== 0xff || o[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < o.length) {
    if (o[i] !== 0xff) return null;
    const m = o[i + 1];
    if (m >= 0xc0 && m <= 0xc3) return { h: (o[i + 5] << 8) | o[i + 6], l: (o[i + 7] << 8) | o[i + 8], c: o[i + 9] };
    i += 2 + ((o[i + 2] << 8) | o[i + 3]);
  }
  return null;
}

const octetsImage = (dataUrl) => {
  const b = atob(String(dataUrl).split(",")[1] || "");
  const o = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i);
  return o;
};

const hexa = (t) =>
  `<${winAnsi(t)
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("")}>`;

/**
 * Fabrique le PDF.
 * doc : { titre, sousTitre, infos: [[nom, valeur]], intro, constats: [{ titre, texte, image }], notes: [texte], signatures: [texte], pied }
 * Renvoie un Uint8Array.
 */
export function creerPdf(doc) {
  const pages = [],
    images = [];
  let flux, y;
  const page = () => {
    flux = [];
    pages.push({ flux, images: [] });
    y = H - M;
  };
  const place = (h) => {
    if (y - h < M + 18) page();
  };
  const texte = (t, x, yy, taille, gras, gris) =>
    flux.push(
      `BT /${gras ? "G" : "N"} ${taille} Tf ${gris ? ".36 .4 .47" : ".05 .09 .15"} rg ${x} ${yy} Td ${hexa(t)} Tj ET`,
    );
  const bloc = (t, taille, { gras, gris, x = M, max = L - 2 * M, apres = 8 } = {}) => {
    for (const l of couper(t, max, taille, gras)) {
      place(taille * 1.4);
      y -= taille * 1.4;
      texte(l, x, y, taille, gras, gris);
    }
    y -= apres;
  };
  const trait = (yy, x1 = M, x2 = L - M) => flux.push(`.79 .82 .86 RG .8 w ${x1} ${yy} m ${x2} ${yy} l S`);

  page();
  bloc(doc.titre, 24, { gras: true, apres: 2 });
  if (doc.sousTitre) bloc(doc.sousTitre, 12.5, { apres: 8 });
  trait(y);
  y -= 6;
  for (const [n, v] of doc.infos || []) bloc(`${n} : ${v}`, 11, { apres: 0 });
  y -= 10;
  if (doc.intro) bloc(doc.intro, 14, { gras: true, apres: 6 });

  for (const c of doc.constats || []) {
    const o = c.image ? octetsImage(c.image) : null;
    const d = o && tailleJpeg(o);
    const k = d ? Math.min(150 / d.l, 112 / d.h) : 0;
    const x = M + 164,
      lignes = couper(c.texte, L - M - x, 11);
    const haut = Math.max(d ? 112 : 0, 18 + lignes.length * 15.4) + 20;
    place(haut);
    trait(y);
    const debut = y - 10;
    if (d) {
      const nom = `I${images.length}`;
      images.push({ o, d });
      pages[pages.length - 1].images.push(images.length - 1);
      flux.push(
        `q ${(d.l * k).toFixed(1)} 0 0 ${(d.h * k).toFixed(1)} ${M} ${(debut - d.h * k).toFixed(1)} cm /${nom} Do Q`,
      );
    }
    texte(c.titre, x, debut - 11, 12, true);
    lignes.forEach((l, i) => texte(l, x, debut - 29 - i * 15.4, 11));
    y -= haut;
  }
  trait(y);
  y -= 8;
  for (const n of doc.notes || []) bloc(n, 10, { gris: true, apres: 5 });
  if ((doc.signatures || []).length) {
    place(64);
    y -= 44;
    const l = (L - 2 * M - 30) / 2;
    doc.signatures.slice(0, 2).forEach((s, i) => {
      trait(y, M + i * (l + 30), M + i * (l + 30) + l);
      texte(s, M + i * (l + 30), y - 13, 9.5, false, true);
    });
  }
  pages.forEach((p, i) => {
    flux = p.flux;
    texte(`${doc.pied || ""}${doc.pied ? " · " : ""}${i + 1} / ${pages.length}`, M, M - 18, 9, false, true);
  });
  return assembler(pages, images, doc.titre);
}

/** Objets PDF : 1 catalogue, 2 pages, 3 et 4 polices, 5 informations, puis images, puis contenu et page de chaque feuille. */
function assembler(pages, images, titre) {
  const enc = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
  const morceaux = [],
    places = [];
  let n = 0;
  const ecrire = (o) => {
    const x = typeof o === "string" ? enc(o) : o;
    morceaux.push(x);
    n += x.length;
  };
  const objet = (i, corps, donnees) => {
    places[i] = n;
    ecrire(`${i} 0 obj\n${corps}\n`);
    if (donnees) {
      ecrire("stream\n");
      ecrire(donnees);
      ecrire("\nendstream\n");
    }
    ecrire("endobj\n");
  };
  const im = (i) => 6 + i,
    contenu = (i) => 6 + images.length + 2 * i,
    feuille = (i) => contenu(i) + 1;
  ecrire("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");
  objet(1, "<< /Type /Catalog /Pages 2 0 R /Lang (fr-CA) >>");
  objet(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${feuille(i)} 0 R`).join(" ")}] >>`);
  for (const [i, f] of [
    [3, "Helvetica"],
    [4, "Helvetica-Bold"],
  ])
    objet(i, `<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`);
  objet(5, `<< /Title ${hexa(titre)} /Producer (HabitaScan) >>`);
  images.forEach(({ o, d }, i) =>
    objet(
      im(i),
      `<< /Type /XObject /Subtype /Image /Width ${d.l} /Height ${d.h} /ColorSpace /${d.c === 1 ? "DeviceGray" : "DeviceRGB"} /BitsPerComponent 8 /Filter /DCTDecode /Length ${o.length} >>`,
      o,
    ),
  );
  pages.forEach((p, i) => {
    const f = enc(p.flux.join("\n"));
    objet(contenu(i), `<< /Length ${f.length} >>`, f);
    const x = p.images.map((k) => `/I${k} ${im(k)} 0 R`).join(" ");
    objet(
      feuille(i),
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${L} ${H}] /Resources << /Font << /N 3 0 R /G 4 0 R >> /XObject << ${x} >> >> /Contents ${contenu(i)} 0 R >>`,
    );
  });
  const total = feuille(pages.length - 1) + 1,
    debut = n;
  ecrire(
    `xref\n0 ${total}\n0000000000 65535 f \n${Array.from({ length: total - 1 }, (_, i) => `${String(places[i + 1]).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${total} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${debut}\n%%EOF\n`,
  );
  const sortie = new Uint8Array(n);
  let p = 0;
  for (const m of morceaux) {
    sortie.set(m, p);
    p += m.length;
  }
  return sortie;
}
