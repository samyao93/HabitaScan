/* Suivi d'un logement : éviter de perdre le dossier, qui n'existe que sur l'appareil.
   Safari efface ce qu'un site garde après 7 jours d'utilisation sans ouvrir ce site. Une app ajoutée à l'écran
   d'accueil y échappe, mais elle a son propre espace : il faut donc l'installer avant de commencer le dossier. */

/** Vrai pour un site ouvert dans Safari (pas l'app installée, ni un autre navigateur). */
export const dansSafari = (agent, installee) =>
  !installee &&
  /Version\/[\d.]+.*Safari\//.test(agent || "") &&
  !/Android|Chrome|Chromium|CriOS|FxiOS|EdgiOS/.test(agent || "");

const installee = () =>
  !!(
    navigator.standalone ||
    window.Capacitor ||
    (window.matchMedia && matchMedia("(display-mode: standalone)").matches)
  );

const risque = () => dansSafari(navigator.userAgent, installee());

/** Demande au navigateur de ne pas effacer les données (sans effet s'il refuse). */
export function protegerStockage() {
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  } catch (e) {}
}

/** Avant le dossier : installer l'app. */
export const conseilInstaller = () =>
  risque()
    ? `<div class="card" id="s-safari"><h2>Avant de continuer, installe HabitaScan</h2><p>Safari peut effacer ton suivi après 7 jours sans ouvrir HabitaScan. Touche <b>Partager</b>, puis <b>Sur l'écran d'accueil</b>, et continue dans l'app installée.</p><p class="hint">Reconnecte-toi dans l'app : tes annonces vérifiées y seront, mais pas les réponses déjà données ici.</p></div>`
    : "";

/** Dossier prêt : le PDF est la seule copie sûre. */
export const conseilPdf = (s) =>
  risque() && !s.pdfLe && !s.envoyeLe
    ? `<p class="demo" id="s-safari">Safari peut effacer ce dossier après 7 jours sans ouvrir HabitaScan. Garde ton PDF maintenant.</p>`
    : "";
