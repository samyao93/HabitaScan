/* Suivi d'un logement : pourquoi faire l'état des lieux et comment le prouver, avec les sources officielles. */
import { pli } from "../utils/dom.js";
import { L_1866, L_1890, L_2804, L_2857, L_AUDIENCE, L_LCCJTI, L_RCLALQ, L_TAL_BAIL, lien } from "../utils/liens.js";

const point = (t) => `<li><span class="dot i"></span><div>${t}</div></li>`;

export const blocLoi = () =>
  pli(
    "delai",
    "Combien de temps as-tu ?",
    `<ul class="reasons">
${point("<b>Le jour des clés, avant de déballer.</b> C'est là que ta preuve est la plus forte.")}
${point("<b>L'article 1890 ne fixe aucun nombre de jours.</b> Tu peux le faire plus tard, mais ce sera plus facile à contester : n'attends pas.")}
${point("<b>Un défaut trouvé plus tard ?</b> Écris au propriétaire tout de suite, avec une photo. Pour un défaut important, la loi demande un délai raisonnable.")}</ul>
<p class="hint">Sources : ${lien(L_1866, "Code civil, article 1866")} · ${lien(L_RCLALQ, "Comités logement du Québec (RCLALQ), droits des locataires")}</p>`,
    "Le mieux : le jour des clés",
  ) +
  pli(
    "loi",
    "Pourquoi le faire : la loi",
    `<ul class="reasons">
${point("<b>Sans preuve, le logement est présumé en bon état.</b> Au départ, on pourrait te reprocher un défaut qui était déjà là.")}
${point("<b>Ta description et tes photos comptent.</b> La loi accepte celles faites par le locataire ou le propriétaire.")}
${point("<b>La signature du propriétaire n'est pas exigée</b> par cet article. S'il signe ou répond à ton courriel, ta preuve est plus solide.")}</ul>
<p class="hint">Sources : ${lien(L_1890, "Code civil du Québec, article 1890")} · ${lien(L_TAL_BAIL, "Tribunal administratif du logement, mention 53")}</p>`,
    "Photos acceptées, signature non exigée",
  ) +
  pli(
    "parole",
    "Et si c'est ta parole contre la sienne&nbsp;?",
    `<ul class="reasons">
${point("<b>Le juge retient la version la plus probable.</b> Plus tu as de preuves qui concordent, plus la tienne l'est.")}
${point("<b>Tu peux utiliser tous les moyens de preuve</b> : vidéo, PDF daté, courriels, témoin.")}
${point("<b>Un fichier vaut autant qu'un papier</b> s'il n'a pas été modifié. C'est à celui qui dit qu'il l'a été de le démontrer.")}
${point("<b>Ce que la date ne prouve pas :</b> elle montre que le PDF existait ce jour-là, pas qui a causé le défaut. C'est pourquoi il faut le faire le jour des clés.")}</ul>
<p class="hint">Sources : ${lien(L_2804, "Code civil, article 2804")} · ${lien(L_2857, "article 2857")} · ${lien(L_LCCJTI, "Loi sur les technologies de l'information, articles 5 à 7")} · ${lien(L_AUDIENCE, "Éducaloi, les preuves à l'audience")}. Ceci n'est pas un avis juridique.</p>`,
    "Ce qui compte comme preuve",
  );
