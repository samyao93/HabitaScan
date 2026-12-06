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
