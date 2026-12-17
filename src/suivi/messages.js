/* Suivi d'un logement : messages au propriétaire (envoi de l'état des lieux, réponse à une accusation). Sans affichage. */
import { nomPiece } from "./regles.js";

const net = (t) =>
  String(t || "")
    .trim()
    .replace(/[.!\s]+$/, "");

/** Envoi de l'état des lieux. `cles` et `fait` sont des dates en toutes lettres ; `cles` est vide si elles ne sont pas encore reçues. */
export function messageEnvoi({ adresse, cles, fait, constats, enregistre, page }, langue = "fr") {
  const en = langue === "en",
    C = constats || [],
    lieu = net(adresse) ? ` (${net(adresse)})` : "";
  const liste = C.map(
    (c) =>
      `- ${nomPiece(c.piece, langue)}${en ? "" : " "}: ${net(c.texte)}${c.doute ? (en ? " (to check)" : " (à vérifier)") : ""}`,
  ).join("\n");
  if (en)
    return `Hello,

${cles ? `I received the keys to the apartment${lieu} on ${cles}. ` : ""}Here is the move-in condition report${cles ? "" : ` for the apartment${lieu}`}, with photos, made on ${fait}.

${C.length ? `Defects noted:\n${liste}` : "I did not note any defect."}
${enregistre ? `\nThe attached PDF was registered by HabitaScan on ${enregistre} (server time). You can check that it has not changed since: ${page}\n` : ""}
Could you please confirm that you received this message${C.length ? " and tell me what will be repaired" : ""}?

Thank you.`;
  return `Bonjour,

${cles ? `J'ai reçu les clés du logement${lieu} le ${cles}. ` : ""}Voici l'état des lieux${cles ? "" : ` du logement${lieu}`}, avec photos, fait le ${fait}.

${C.length ? `Défauts notés :\n${liste}` : "Je n'ai noté aucun défaut."}
${enregistre ? `\nLe PDF joint a été enregistré par HabitaScan le ${enregistre} (heure du serveur). Vous pouvez vérifier qu'il n'a pas changé depuis : ${page}\n` : ""}
Pouvez-vous me confirmer que vous avez bien reçu ce message${C.length ? " et me dire ce qui sera réparé" : ""} ?

Merci.`;
}

/** Réponse quand le propriétaire reproche un dégât. `lie` : constat d'arrivée correspondant, ou null. */
export function messageReponse({ texte, piece, lie, fait, envoye }, langue = "fr") {
  const p = nomPiece(piece, langue).toLowerCase(),
    t = net(texte);
  if (langue === "en")
    return lie
      ? `Hello, you are holding me responsible for this: ${t} (${p}). This defect was already there when I moved in: "${net(lie.texte)}" is in the condition report made on ${fait}${envoye ? ` and sent to you on ${envoye}` : ""}. I can send it to you again with the photos. When will it be repaired? Thank you.`
      : `Hello, you are holding me responsible for this: ${t} (${p}). I did not cause it. Could you tell me in writing what you are basing this on, and send me your photos or your inspection report? I would also like the cause to be checked by a professional. Thank you.`;
  return lie
    ? `Bonjour, vous me reprochez ceci : ${t} (${p}). Ce défaut était déjà là à mon arrivée : « ${net(lie.texte)} » figure dans l'état des lieux fait le ${fait}${envoye ? ` et envoyé le ${envoye}` : ""}. Je peux vous le renvoyer avec les photos. Quand sera-t-il réparé ? Merci.`
    : `Bonjour, vous me reprochez ceci : ${t} (${p}). Je n'en suis pas la cause. Pouvez-vous me dire par écrit sur quoi vous vous basez, et m'envoyer vos photos ou votre rapport d'inspection ? J'aimerais aussi que la cause soit vérifiée par un professionnel. Merci.`;
}
