// Tests de sécurité du site publié : en-têtes HTTP (vercel.json), scripts externes verrouillés (SRI),
// scripts en ligne autorisés par la politique de sécurité du contenu (CSP).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FICHIERS_SITE } from "../outils/construire.mjs";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
const lire = (f) => readFileSync(join(RACINE, f), "utf8");
const vercel = JSON.parse(lire("vercel.json"));
const enTetes = Object.fromEntries(
  vercel.headers.find((h) => h.source === "/(.*)").headers.map((h) => [h.key.toLowerCase(), h.value]),
);
const csp = enTetes["content-security-policy"] || "";
const directive = (nom) =>
  (csp.split(";").find((d) => d.trim().startsWith(nom + " ")) || "").trim().split(/\s+/).slice(1);

/** Pages HTML publiées (site et guides). */
const pagesHtml = FICHIERS_SITE.flatMap((f) =>
  statSync(join(RACINE, f)).isDirectory()
    ? readdirSync(join(RACINE, f))
        .filter((x) => x.endsWith(".html"))
        .map((x) => `${f}/${x}`)
    : f.endsWith(".html")
      ? [f]
      : [],
);

test("les en-têtes de sécurité sont envoyés sur toutes les pages", () => {
  assert.match(enTetes["strict-transport-security"] || "", /max-age=\d{8,}/);
  assert.equal(enTetes["x-content-type-options"], "nosniff");
  assert.equal(enTetes["x-frame-options"], "DENY");
  assert.ok(enTetes["referrer-policy"]);
  assert.ok(enTetes["permissions-policy"]);
  for (const d of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'"])
    assert.ok(csp.includes(d), `CSP sans « ${d} »`);
  assert.ok(!directive("script-src").includes("'unsafe-inline'"), "script-src ne doit pas permettre 'unsafe-inline'");
  assert.ok(!directive("script-src").includes("'unsafe-eval'"), "script-src ne doit pas permettre 'unsafe-eval'");
});

test("chaque script en ligne des pages publiées est autorisé par la CSP (empreinte sha256)", () => {
  const permis = new Set(directive("script-src"));
  const manquants = [];
  for (const page of pagesHtml) {
    for (const m of lire(page).matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)) {
      if (/type="application\/ld\+json"/.test(m[1])) continue;
      const empreinte = `'sha256-${createHash("sha256").update(m[2], "utf8").digest("base64")}'`;
      if (!permis.has(empreinte)) manquants.push(`${page} → ${empreinte}`);
    }
  }
  assert.deepEqual(
    manquants,
    [],
    "Script en ligne modifié : remplace son ancienne empreinte par la nouvelle dans script-src (vercel.json).",
  );
});

test("aucun gestionnaire d'événement en ligne (onclick=…), interdit par la CSP", () => {
  for (const page of pagesHtml) assert.doesNotMatch(lire(page), /<[^>]+\son[a-z]+\s*=/i, page);
});

test("chaque script ou feuille de style externe est verrouillé par une empreinte (SRI)", () => {
  for (const page of pagesHtml) {
    for (const [balise] of lire(page).matchAll(/<(?:script|link)\b[^>]*(?:src|href)="https:\/\/cdn\.[^"]+"[^>]*>/g)) {
      if (/rel="preconnect"/.test(balise)) continue;
      assert.match(balise, /integrity="sha(256|384|512)-[A-Za-z0-9+/=]+"/, `${page} : ${balise}`);
      assert.match(balise, /crossorigin="anonymous"/, `${page} : ${balise}`);
    }
  }
  const lecture = lire("src/annonce/lecture.js");
  assert.match(lecture, /s\.integrity = "sha384-/, "Tesseract.js doit être chargé avec une empreinte SRI");
});

test("chaque domaine externe des scripts est permis par la CSP, et rien de plus", () => {
  const permis = directive("script-src").filter((s) => s.startsWith("https://"));
  assert.deepEqual(permis, ["https://cdn.jsdelivr.net"]);
});
