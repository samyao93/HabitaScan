/* Écran « Qui sommes-nous » : le même contenu que a-propos.html, sans quitter l'app. */
import { CFG } from "../admin/parametres.js";
import { VCFG } from "../approfondie/rapport.js";
import { esc, top } from "../utils/dom.js";
import { RESPONSABLE } from "./confidentialite.js";

const courriel = () => CFG.support || RESPONSABLE.courriel;

const point = (t) => `<li><span class="dot i"></span><div>${t}</div></li>`;

export const vueApropos = (retour) => `${top(retour, "Qui sommes-nous")}
<h2>Vérifier avant de payer</h2>
<p class="soft">HabitaScan aide les personnes qui cherchent un logement au Québec à vérifier une annonce avant d'envoyer de l'argent : étudiants, nouveaux arrivants, familles.</p>
<div class="card"><h2>Nos engagements</h2><ul class="reasons">
${point("<b>Gratuit pour l'essentiel, sans publicité.</b> La vérification automatique, le message-filtre et le guide du propriétaire sont gratuits.")}
${point("<b>Ta vie privée d'abord.</b> Le partage de ta ville de connexion est désactivé tant que tu ne l'actives pas. Nous respectons la Loi 25.")}
${point("<b>Des sources publiques, citées.</b> Registre foncier, registre des entreprises, données de la SCHL et lois du Québec.")}
${point(`<b>Une garantie simple.</b> La vérification complète est livrée en ${VCFG.delai} h, sinon tu es remboursé.`)}
${point("<b>Aucun lien avec les annonceurs.</b> Nous ne représentons ni les propriétaires, ni les plateformes d'annonces.")}</ul></div>
<div class="card"><h2>Ce que nous ne faisons pas</h2><p>HabitaScan n'est ni un courtier immobilier, ni un cabinet d'avocats, ni une assurance. Nos vérifications aident à repérer les signes d'arnaque ; elles ne garantissent pas qu'une annonce est fiable.</p></div>
<div class="card"><h2>L'entreprise</h2><p>HabitaScan est exploité par <b>${RESPONSABLE.entreprise}</b>, au Québec.</p><p>Nous joindre : <a href="mailto:${esc(courriel())}">${esc(courriel())}</a> · <a href="tel:+1${RESPONSABLE.telephone.replace(/\D/g, "")}">${RESPONSABLE.telephone}</a></p></div>`;
