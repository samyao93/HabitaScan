// Passerelle vers Installo : le lien ne transmet rien de personnel, et la taille du logement seulement avec consentement.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chargerApp } from "./charger-app.mjs";

const hs = chargerApp();

test("lienInstallo : sans consentement, seulement le service et la source", () => {
  const lien = hs("lienInstallo");
  const u = new URL(
    lien({ ville: "Québec", ch: "2", prixN: 1200, adr: "1234, rue Exemple", contact: "418 555-0123" }, false),
  );
  assert.equal(u.origin, "https://installo-qc.vercel.app");
  assert.equal(u.pathname, "/reserver");
  assert.deepEqual([...u.searchParams.keys()].sort(), ["service", "source"]);
  assert.equal(u.searchParams.get("source"), "habitascan");
});

test("lienInstallo : avec consentement, ajoute seulement la taille du logement", () => {
  const lien = hs("lienInstallo");
  const u = new URL(lien({ ville: "Québec", ch: "2", prixN: 1200, adr: "1234, rue Exemple", contact: "a@b.ca" }, true));
  assert.equal(u.searchParams.get("housing"), "QUATRE_ET_DEMI");
  assert.deepEqual([...u.searchParams.keys()].sort(), ["housing", "service", "source"]);
  for (const v of ["1234", "Exemple", "1200", "a@b.ca"])
    assert.ok(!u.href.includes(encodeURIComponent(v)) && !u.href.includes(v));
  assert.equal(new URL(lien({ ch: "0" }, true)).searchParams.get("housing"), "STUDIO");
  assert.equal(new URL(lien({ ch: "3" }, true)).searchParams.get("housing"), "CINQ_ET_DEMI");
  assert.equal(new URL(lien({ ch: "" }, true)).searchParams.has("housing"), false);
});

test("blocInstallo : affiché seulement dans la zone d'Installo", () => {
  const bloc = hs("blocInstallo");
  assert.equal(bloc({ ville: "Montréal", ch: "1" }), "");
  const h = bloc({ ville: "Québec", ch: "1" });
  assert.ok(h.includes('id="installo-ok"') && h.includes("source=habitascan") && !h.includes("housing="));
  assert.ok(bloc({ ville: "Lévis" }).length > 0);
});

test("lienInstallo : suit l'adresse réglée (CFG.installo)", () => {
  const CFG = hs("CFG"),
    avant = CFG.installo;
  CFG.installo = "https://installo.ca";
  try {
    assert.equal(new URL(hs("lienInstallo")({}, false)).origin, "https://installo.ca");
  } finally {
    CFG.installo = avant;
  }
});

test("donneesInstallo : seulement les champs remplis, jamais le loyer ni l'annonce", () => {
  const d = JSON.parse(
    JSON.stringify(
      hs("donneesInstallo")(
        { ville: "Québec", ch: "1", prixN: 1100, adr: "5, av. Cartier", contact: "a@b.ca", texte: "annonce" },
        { depart: " 12, rue Exemple ", cp: "g1r 4p5", date: "2027-07-01" },
      ),
    ),
  );
  assert.deepEqual(d, {
    housingSize: "TROIS_ET_DEMI",
    pickupAddress: "12, rue Exemple",
    pickupPostalCode: "G1R 4P5",
    dropoffAddress: "5, av. Cartier",
    date: "2027-07-01",
  });
  assert.equal(JSON.stringify(hs("donneesInstallo")({ ch: "" }, { cp: "12345", date: "1er juillet" })), "{}");
});

test("lienInstallo : la date et le code seulement avec consentement, jamais d'adresse", () => {
  const lien = hs("lienInstallo");
  const code = "A".repeat(24);
  const avec = new URL(lien({ ch: "0", adr: "5, av. Cartier" }, true, "2027-07-01", code));
  assert.equal(avec.searchParams.get("date"), "2027-07-01");
  assert.equal(avec.searchParams.get("handoff"), code);
  assert.ok(!avec.href.includes("Cartier"));
  const sans = new URL(lien({ ch: "0" }, false, "2027-07-01", code));
  assert.deepEqual([...sans.searchParams.keys()].sort(), ["service", "source"]);
});
