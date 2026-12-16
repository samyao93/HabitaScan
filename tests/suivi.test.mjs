// Suivi d'un logement : questions posées au bon moment, vidéo, constats, message, rappel, PDF.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chargerApp } from "./charger-app.mjs";

const hs = chargerApp();
const simple = (x) => JSON.parse(JSON.stringify(x));
const V = (o) => ({ id: "a", module: "logement", c: "g", date: "2027-05-01T15:00:00Z", ...o });

test("aSuivre : logement récent, sans réponse, jamais un « Ne paie pas » ni une réno", () => {
  const f = (v, s = {}, j = "2027-05-03") => hs("aSuivre")([v], s, j).length;
  assert.equal(f(V()), 1);
  assert.equal(f(V({ c: "r" })), 0);
  assert.equal(f(V({ module: "reno" })), 0);
  assert.equal(f(V(), {}, "2027-06-15"), 0);
  assert.equal(f(V(), { a: { statut: "perdu" } }), 0);
  assert.equal(f(V(), { a: { statut: "attente", relance: "2027-05-05" } }), 0);
  assert.equal(f(V(), { a: { statut: "attente", relance: "2027-05-05" } }, "2027-05-05"), 1);
});

test("etape : on ne demande pas de filmer avant le jour des clés", () => {
  const e = hs("etape");
  assert.equal(e({}, "2027-05-03"), "date");
  assert.equal(e({ cles: "2027-07-01" }, "2027-06-30"), "attente");
  assert.equal(e({ cles: "2027-07-01" }, "2027-07-01"), "filmer");
  assert.equal(e({ cles: "2027-07-01", filmeLe: "x" }, "2027-07-01"), "relire");
  assert.equal(e({ cles: "2027-07-01", filmeLe: "x", valideLe: "y" }, "2027-07-01"), "bail");
});

test("criteresSuivants : même ville, même taille, budget un peu plus large", () => {
  assert.deepEqual(simple(hs("criteresSuivants")({ ville: "Québec", ch: 1, prix: 1050 })), {
    ville: "Québec",
    ch: "1",
    max: 1175,
  });
  assert.equal(hs("criteresSuivants")({ ville: "Autre", ch: null }).ville, "");
});

test("momentsVideo : au plus 24 images, toutes dans la vidéo", () => {
  const L = hs("momentsVideo")(146);
  assert.equal(L.length, 24);
  assert.ok(L[0] > 0 && L[23] < 146);
  assert.equal(hs("momentsVideo")(5).length, 2);
  assert.equal(hs("momentsVideo")(0).length, 0);
  assert.equal(hs("momentsVideo")(NaN).length, 0);
  assert.equal(hs("minutes")(128.4), "2:08");
});

test("fusionConstats : le même défaut vu deux fois est compté une fois", () => {
  const L = simple(
    hs("fusionConstats")([
      { piece: "Cuisine", texte: "Éclat sur le comptoir près de l'évier" },
      { piece: "Cuisine", texte: "éclat sur comptoir, près évier" },
      { piece: "Salon", texte: "Plancher rayé près de la fenêtre" },
      { piece: "Grenier", texte: "Trou dans le mur" },
      { piece: "Salon", texte: "  " },
    ]),
  );
  assert.deepEqual(
    L.map((c) => c.piece),
    ["Cuisine", "Salon", "Autre"],
  );
});

test("messageProbleme : rappelle le constat d'arrivée seulement s'il existe", () => {
  const C = [{ piece: "Salle de bain", texte: "Robinet du lavabo qui goutte" }];
  assert.ok(hs("constatLie")(C, "Le robinet coule plus fort", "Salle de bain"));
  assert.equal(hs("constatLie")(C, "Le robinet coule", "Cuisine"), null);
  const m = hs("messageProbleme");
  assert.match(m("Le robinet coule.", "Salle de bain", "1 juillet 2027"), /déjà noté à mon arrivée, le 1 juillet 2027/);
  assert.ok(!m("Le robinet coule", "Salle de bain", "").includes("arrivée"));
  assert.match(m("The tap leaks", "Salle de bain", "", "en"), /\(bathroom\)/);
});

test("rappelAgenda : fichier .ics valide, le jour des clés", () => {
  const t = hs("rappelAgenda")("2027-07-01", "Filmer, avant tout", "a\nb", "x/1", new Date("2027-05-01T12:00:00Z"));
  assert.ok(t.startsWith("BEGIN:VCALENDAR\r\n") && t.endsWith("END:VCALENDAR\r\n"));
  assert.ok(t.includes("DTSTART:20270701T080000\r\n") && t.includes("SUMMARY:Filmer\\, avant tout\r\n"));
  assert.ok(t.includes("DTSTAMP:20270501T120000Z"));
  assert.equal(hs("rappelAgenda")("demain", "", "", ""), "");
  assert.equal(hs("plusJours")("2027-06-30", 2), "2027-07-02");
});

test("creerPdf : table des objets exacte, accents, plusieurs pages", () => {
  const o = hs("creerPdf")({
    titre: "État des lieux d'arrivée",
    infos: [["Filmé le", "1er juillet 2027"]],
    constats: Array.from({ length: 30 }, (_, i) => ({
      titre: "Cuisine",
      texte: `Éclat ${i} `.repeat(12),
      image: null,
    })),
    signatures: ["Locataire", "Propriétaire"],
  });
  const t = Buffer.from(o).toString("latin1");
  assert.ok(t.startsWith("%PDF-1.4") && t.trimEnd().endsWith("%%EOF"));
  const debut = +t.match(/startxref\n(\d+)/)[1];
  assert.equal(t.slice(debut, debut + 4), "xref");
  const places = [...t.slice(debut).matchAll(/^(\d{10}) 00000 n /gm)].map((m) => +m[1]);
  places.forEach((p, i) => assert.ok(t.startsWith(`${i + 1} 0 obj`, p), `objet ${i + 1} mal placé`));
  assert.ok(+t.match(/\/Count (\d+)/)[1] > 1);
  assert.deepEqual([...hs("winAnsi")("é’œ 漢")], [233, 146, 156, 32, 63]);
});

test("couper : aucune ligne ne dépasse la largeur, même un mot très long", () => {
  for (const l of hs("couper")("Un mot " + "x".repeat(300) + " puis la suite du texte", 200, 11))
    assert.ok(hs("largeur")(l, 11) <= 200);
});
