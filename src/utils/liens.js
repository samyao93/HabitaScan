/* Liens externes : adresses officielles et création de liens sûrs (http et https seulement). */

export const lien = (href, txt) => `<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;

export const L_INFOLOT = "https://appli.foncier.gouv.qc.ca/infolot/";

export const L_REGISTRE = "https://www.registrefoncier.gouv.qc.ca";

export const L_TARIF = "https://portail-info.foncier.gouv.qc.ca/media/40hfdqo0/grille_tarifaire_janvier_2026.pdf";

export const L_ROLE_MTL = "https://montreal.ca/consulter-les-roles-devaluation-fonciere";

export const L_RETRAIT_MTL = "https://montreal.ca/articles/confidentialite";

export const L_1904 = "https://www.legisquebec.gouv.qc.ca/fr/document/lc/CCQ-1991#se:1904";

/* État des lieux : preuve par description ou photographies */
export const L_1890 = "https://www.legisquebec.gouv.qc.ca/fr/document/lc/CCQ-1991#se:1890";

export const L_1866 = "https://www.legisquebec.gouv.qc.ca/fr/document/lc/CCQ-1991#se:1866";

export const L_RCLALQ = "https://rclalq.qc.ca/wp-content/uploads/2019/07/droit-des-locataires-101.pdf";

export const L_2804 = "https://www.legisquebec.gouv.qc.ca/fr/document/lc/CCQ-1991#se:2804";

export const L_2857 = "https://www.legisquebec.gouv.qc.ca/fr/document/lc/CCQ-1991#se:2857";

export const L_LCCJTI = "https://www.legisquebec.gouv.qc.ca/fr/document/lc/C-1.1#se:5";

export const L_TAL_BAIL = "https://www.tal.gouv.qc.ca/sites/default/files/Ajustement-bail-logement.pdf";

export const L_AUDIENCE =
  "https://educaloi.qc.ca/capsules/se-preparer-pour-une-audience-au-tribunal-administratif-du-logement/";

export const L_SCHL30 =
  "https://www.cmhc-schl.gc.ca/fr/consumers/renting-a-home/i-want-to-rent/things-to-consider-before-renting";

/* Seuls les liens web (http, https) deviennent cliquables : une adresse « javascript: » venue d'une annonce ou d'une recherche reste du texte. */
export const urlWeb = (u) => /^https?:\/\//i.test(String(u ?? "").trim());

export const lienExt = (u, t) => (urlWeb(u) ? `<a href="${u}" target="_blank" rel="noopener">${t}</a>` : t);

export const L_OACIQ = "https://www.oaciq.com";

export const L_LOI = "https://www.legisquebec.gouv.qc.ca/fr/document/lc/P-39.1";

export const L_CAI = "https://www.cai.gouv.qc.ca";

/* styles déplacés dans app.css */

export const L_LPC = "https://www.legisquebec.gouv.qc.ca/fr/document/lc/P-40.1";
