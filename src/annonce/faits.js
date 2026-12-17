/* Faits concrets affichés sous certains signaux du verdict, chacun avec sa source publique.
   Règle : aucun chiffre sans source vérifiable, et seulement des sources canadiennes ou québécoises
   (police, Centre antifraude du Canada, Bureau de la concurrence, SCHL, TAL, médias d'ici). Pas de fait canadien : pas de fait.
   Pour ajouter un fait : une phrase courte, la source entre parenthèses, et le lien vers la page qui le dit. */

const SPVM =
  '<a href="https://spvm.qc.ca/fr/Fiches/Details/Fraude-Location-dun-logement" target="_blank" rel="noopener">SPVM</a>';
const GRC =
  '<a href="https://grc.ca/fr/cb/conseils-securite/escroqueries-et-fraudes/fraudes-locatives" target="_blank" rel="noopener">GRC, fraudes locatives</a>';
const BUREAU =
  '<a href="https://www.canada.ca/fr/bureau-concurrence/nouvelles/2025/02/le-mois-de-la-prevention-de-la-fraude-met-laccent-sur-la-fraude-par-usurpation-didentite-lune-des-formes-de-fraude-qui-connait-la-croissance-la-plu.html" target="_blank" rel="noopener">Bureau de la concurrence, 2025</a>';
const LA_PRESSE =
  '<a href="https://www.lapresse.ca/actualites/2024-02-27/crise-du-logement/faux-logis-a-bon-prix.php" target="_blank" rel="noopener">La Presse, 2024</a>';

export const FAITS = {
  depot: {
    t: "À Montréal, les fraudeurs demandent en moyenne un dépôt d'un ou deux mois de loyer, soit de 500 $ à 1 200 $, par virement et avant même la visite.",
    src: SPVM,
  },
  paiement: {
    t: "Se faire demander d'envoyer de l'argent à quelqu'un qui se trouve à l'extérieur du pays fait partie des signes de fraude locative relevés par la GRC. Pour un dépôt, elle conseille un mode de paiement autre que l'argent comptant.",
    src: GRC,
  },
  etranger: {
    t: "Le faux propriétaire « à l'étranger » qui ne peut pas faire visiter est l'un des scénarios de fraude au logement décrits par la police de Montréal.",
    src: SPVM,
  },
  messagerie: {
    t: "Dans la fraude décrite par le SPVM, le faux locateur demande de poursuivre la discussion dans une application de messagerie, loin de la plateforme d'annonces.",
    src: SPVM,
  },
  copie: {
    t: "Les fraudeurs recopient souvent la description et les photos de vraies annonces, parfois périmées. La GRC conseille une recherche d'image inversée pour voir si les photos ont été utilisées ailleurs.",
    src: `${LA_PRESSE} · ${GRC}`,
  },
  visite: {
    t: "Dans la fraude locative décrite par la GRC, le faux propriétaire ne rencontre pas le locataire et demande un dépôt pour un logement que celui-ci n'a pas vu. Au Canada, la fraude a coûté 638 millions de dollars en 2024, et seulement 5 à 10 % des fraudes sont signalées.",
    src: `${GRC} · ${BUREAU}`,
  },
  prix: {
    t: "Un loyer anormalement bas fait partie des signes d'alerte du Bureau de la concurrence du Canada pour les fausses annonces de logement.",
    src: LA_PRESSE,
  },
};

/* Choisit le fait qui correspond au mot de scénario repéré. */
export function faitScenario(mot) {
  if (/whatsapp|telegram/.test(mot)) return FAITS.messagerie;
  if (/tranger|pays|country|overseas|abroad|voyage|missionnaire|poste|clés|cles|keys|viewing/.test(mot))
    return FAITS.etranger;
  return null;
}

/* HTML du fait, sous le texte du signal. */
export const htmlFait = (f) =>
  f ? `<details class="fait"><summary>Le savais-tu ?</summary>${f.t} <span>(${f.src})</span></details>` : "";
