// Suivi d'un logement : questions posées au bon moment, vidéo, constats, message, rappel, PDF.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { chargerApp } from "./charger-app.mjs";

const hs = chargerApp();
const simple = (x) => JSON.parse(JSON.stringify(x));
const V = (o) => ({ id: "a", module: "logement", c: "g", date: "2027-05-01T15:00:00Z", ...o });

test("aSuivre : logement récent, sans réponse, jamais un « Ne paie pas » ni une réno", () => {
  const f = (v, s = {}, j = "2027-05-03") => hs("aSuivre")([v], s, j).length;
  assert.equal(f(V()), 1);
  assert.equal(f(V(), {}, "2027-05-01"), 0, "pas le jour même de la vérification");
  assert.equal(f(V(), {}, "2027-05-02"), 1);
  assert.equal(f(V({ c: "r" })), 0);
  assert.equal(f(V({ module: "reno" })), 0);
  assert.equal(f(V(), {}, "2027-06-15"), 0);
  assert.equal(f(V(), { a: { statut: "perdu" } }), 0);
  assert.equal(f(V(), { a: { statut: "attente", relance: "2027-05-05" } }), 0);
  assert.equal(f(V(), { a: { statut: "attente", relance: "2027-05-05" } }, "2027-05-05"), 1);
});

test("etape : on ne demande pas de filmer avant le jour des clés", () => {
  const e = hs("etape");
  assert.equal(e({}, "2027-05-03"), "signer", "pas de clés avant la signature du bail");
  assert.equal(e({ bailLe: "2027-05-03" }, "2027-05-03"), "date");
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

test("messageEnvoi : clés, adresse, défauts, et rien de faux quand il manque une information", () => {
  const m = hs("messageEnvoi");
  const C = [
    { piece: "Salon", texte: "Plancher rayé." },
    { piece: "Salle de bain", texte: "Robinet qui goutte", doute: true },
  ];
  const t = m({ adresse: "12, rue de l'Exemple", cles: "1er juillet 2027", fait: "1er juillet 2027", constats: C });
  assert.match(t, /J'ai reçu les clés du logement \(12, rue de l'Exemple\) le 1er juillet 2027\./);
  assert.ok(t.includes("- Salon : Plancher rayé\n- Salle de bain : Robinet qui goutte (à vérifier)"));
  assert.match(t, /me dire ce qui sera réparé \?/);
  const v = m({ adresse: "", cles: "", fait: "1er juillet 2027", constats: [] });
  assert.ok(!v.includes("clés") && !v.includes("réparé") && v.includes("Je n'ai noté aucun défaut."));
  assert.match(m({ fait: "July 1, 2027", constats: C }, "en"), /- Bathroom: Robinet qui goutte \(to check\)/);
});

test("messageReponse : cite l'état des lieux seulement si le défaut y est, et l'envoi seulement s'il est noté", () => {
  const m = hs("messageReponse"),
    a = { texte: "plancher abîmé.", piece: "Salon", fait: "1er juillet 2027" };
  const lie = { texte: "Plancher rayé", piece: "Salon" };
  assert.match(
    m({ ...a, lie, envoye: "2 juillet 2027" }),
    /« Plancher rayé » .*fait le 1er juillet 2027 et envoyé le 2 juillet 2027\./,
  );
  assert.ok(!m({ ...a, lie, envoye: "" }).includes("envoyé le"));
  assert.ok(!m({ ...a, lie: null, envoye: "2 juillet 2027" }).includes("état des lieux"));
  assert.ok(!m({ ...a, lie: null }, "en").includes("condition report"));
});

test("compteurs : chaque événement noté par l'app est accepté par la base", () => {
  const lire = (d) =>
    readdirSync(d, { withFileTypes: true })
      .map((f) =>
        f.isDirectory() ? lire(`${d}/${f.name}`) : f.name.endsWith(".js") ? readFileSync(`${d}/${f.name}`, "utf8") : "",
      )
      .join("\n");
  const sql = readFileSync("supabase/schema.sql", "utf8").match(
    /FUNCTION public\.noter\(p_type text\)[\s\S]*?then return/,
  )[0];
  const noms = [...lire("src").matchAll(/MES\.noter\("([a-z_]+)"\)/g)].map((x) => x[1]);
  assert.ok(noms.length > 8);
  for (const n of [
    ...noms,
    "visite_eu",
    "visite_perdu",
    "visite_attente",
    "visite_plustard",
    "visite_non",
    "partage_oui",
    "partage_non",
  ])
    assert.ok(sql.includes(`'${n}'`), `« ${n} » serait ignoré par la base`);
});

test("dansSafari : avertit dans Safari, pas dans l'app installée ni dans Chrome", () => {
  const f = hs("dansSafari");
  const iphone =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
  const android =
    "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36";
  assert.equal(f(iphone, false), true);
  assert.equal(f(iphone, true), false);
  assert.equal(f(iphone.replace("Version/18.0", "CriOS/130.0"), false), false);
  assert.equal(f(android, false), false);
});

test("fusionner : la version la plus récente gagne, une suppression ne revient pas", () => {
  const f = (a, b) => simple(hs("fusionner")(a, b));
  const d = (modifieLe, o = {}) => ({ modifieLe, ...o });
  const r = f(
    {
      a: d("2027-07-02"),
      b: d("2027-07-01"),
      c: { statut: "eu" },
      e: d("2027-07-01"),
      g: d("2027-07-01", { cles: "x" }),
    },
    {
      a: d("2027-07-01"),
      b: d("2027-07-03"),
      c: d("2027-07-01"),
      h: d("2027-07-01"),
      g: d("2027-07-02", { supprime: true }),
    },
  );
  assert.deepEqual(r.envoyer.sort(), ["a", "e"]);
  assert.equal(r.garder.a.modifieLe, "2027-07-02");
  assert.equal(r.garder.b.modifieLe, "2027-07-03");
  assert.equal(r.garder.c.modifieLe, "2027-07-01", "un ancien dossier sans date ne remplace pas celui du compte");
  assert.ok(r.garder.h && r.garder.g.supprime);
});

test("messageEnvoi : la date du serveur est citée seulement si le PDF a été enregistré", () => {
  const m = hs("messageEnvoi"),
    o = { fait: "1er juillet 2027", constats: [], page: "https://habitascan.vercel.app/preuve" };
  assert.ok(!m(o).includes("enregistré") && !m(o).includes("/preuve"));
  assert.match(
    m({ ...o, enregistre: "1 juillet 2027 à 10 h 32" }),
    /enregistré par HabitaScan le 1 juillet 2027 à 10 h 32.*\/preuve/,
  );
});

test("base : la date d'une preuve ne peut pas être choisie ni modifiée par l'app", () => {
  const sql = readFileSync("supabase/schema.sql", "utf8");
  assert.match(
    sql,
    /revoke all on table public\.preuves_etat from anon, authenticated;\s+grant select on table public\.preuves_etat/,
  );
  assert.ok(!/grant[^;]*(insert|update|delete)[^;]*preuves_etat/.test(sql));
  assert.match(sql, /revoke execute on function public\.verifier_preuve\(text\) from public/);
});

test("vidéo HEVC : images clés trouvées dans le fichier, puis emballées en photo HEIC", () => {
  const f = readFileSync(new URL("./hevc.mp4", import.meta.url));
  let p = 0;
  while (f.toString("latin1", p + 4, p + 8) !== "moov") p += f.readUInt32BE(p);
  const table = f.subarray(p, p + f.readUInt32BE(p));
  const piste = hs("pisteHevc")(new DataView(table.buffer, table.byteOffset, table.length));
  assert.deepEqual(simple([piste.largeur, piste.hauteur, piste.tours, Math.round(piste.duree)]), [128, 96, 0, 3]);
  assert.deepEqual(simple(piste.cles.map((k) => Math.round(k.t))), [0, 1, 2]);
  for (const k of piste.cles) assert.ok(k.position + k.taille <= f.length && k.taille > 0);
  const k = piste.cles[0],
    heic = Buffer.from(hs("enHeic")(piste, f.subarray(k.position, k.position + k.taille)));
  assert.equal(heic.toString("latin1", 4, 12), "ftypheic");
  const iloc = heic.indexOf("iloc");
  assert.equal(heic.readUInt32BE(iloc + 18) + k.taille, heic.length, "l'image commence où la table l'annonce");
});

test("vidéo et photos réunies : 24 images au plus, photos d'abord, vidéo répartie du début à la fin", () => {
  const r = (v, p) =>
    simple(
      hs("reunirVues")(
        Array.from({ length: v }, (_, i) => `v${i}`),
        Array.from({ length: p }, (_, i) => `p${i}`),
      ),
    );
  assert.equal(r(24, 0).length, 24);
  assert.equal(r(0, 40).length, 24);
  assert.deepEqual(r(2, 1), ["v0", "v1", "p0"]);
  const m = r(24, 30);
  assert.equal(m.length, 24);
  assert.equal(m.filter((x) => x[0] === "p").length, 16);
  assert.deepEqual(m.slice(0, 8), ["v1", "v4", "v7", "v10", "v13", "v16", "v19", "v22"]);
});

test("menu du bas : un onglet allumé par écran, caché avant la connexion", () => {
  const o = hs("ongletDe");
  assert.deepEqual(["accueil", "budget", "resultat", "filmer", "conditions"].map(o), [
    "accueil",
    "accueil",
    "verifier",
    "historique",
    "compte",
  ]);
  assert.equal(hs("avecMenu")("accueil", { user: {} }), true);
  assert.equal(hs("avecMenu")("accueil", null), false);
  assert.equal(hs("avecMenu")("code", { user: {} }), false);
});

test("paiement : un lien Stripe de test ne sert qu'aux administrateurs", () => {
  const l = hs("lienPaiement"),
    essai = "https://buy.stripe.com/test_abc",
    reel = "https://buy.stripe.com/abc";
  assert.deepEqual([l(essai, false), l(essai, true), l(reel, false), l("", true)], ["", essai, reel, ""]);
});
