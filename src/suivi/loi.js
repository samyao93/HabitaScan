/* Suivi d'un logement : pourquoi faire l'état des lieux, avec les sources officielles. */
import { L_1890, L_AUDIENCE, L_TAL_BAIL, lien } from "../utils/liens.js";

export const blocLoi = () => `<div class="card"><h2>Pourquoi cette vidéo ? Ce que dit la loi</h2><ul class="reasons">
<li><span class="dot i"></span><div><b>Sans preuve, le logement est présumé en bon état.</b> Au départ, on pourrait te reprocher un défaut qui était déjà là.</div></li>
<li><span class="dot i"></span><div><b>Ta description et tes photos comptent.</b> La loi accepte celles faites par le locataire ou le propriétaire.</div></li>
<li><span class="dot i"></span><div><b>La signature du propriétaire n'est pas exigée</b> par cet article. S'il signe ou répond à ton courriel, ta preuve est plus solide.</div></li></ul>
<p class="hint">Sources : ${lien(L_1890, "Code civil du Québec, article 1890")} · ${lien(L_TAL_BAIL, "Tribunal administratif du logement, mention 53")} · ${lien(L_AUDIENCE, "Éducaloi, les preuves à l'audience")}</p></div>`;
