# Politique de confidentialité

En vigueur le [date de mise en ligne].

## En bref

- Nous recueillons le minimum : ton courriel ou ton numéro pour te connecter, et le résumé de tes vérifications pour ton historique.
- Le texte des annonces, tes conversations et tes captures d'écran sont lus **sur ton téléphone**. Si tu actives l'analyse intelligente, ils sont envoyés à Anthropic pour l'analyse. Nous ne les conservons jamais.
- **État des lieux :** la vidéo de ton logement ne quitte pas ton téléphone. Si tu touches « Chercher les défauts », 24 images au plus en sont tirées et envoyées à Anthropic pour repérer les défauts visibles ; HabitaScan ne les conserve pas. Les défauts, les photos, l'adresse et les problèmes signalés restent sur ton téléphone, sauf si tu actives la sauvegarde dans ton compte. Quand tu crées le PDF, nous enregistrons son empreinte (une suite de 64 caractères, sans son contenu) et l'heure, pour prouver sa date.
- Aucune vente de renseignements, aucune publicité, aucun profilage ni suivi publicitaire.
- Ta ville de connexion n'est jamais notée sans ton accord : cette fonction est désactivée par défaut et tu l'actives toi-même dans Mon compte.
- Tu peux consulter, corriger ou supprimer tes renseignements en tout temps.

Voir aussi les [conditions d'utilisation](/conditions).

Cette politique respecte la [Loi sur la protection des renseignements personnels dans le secteur privé](https://www.legisquebec.gouv.qc.ca/fr/document/lc/P-39.1), modifiée par la Loi 25. L'app s'adresse aux personnes de 14 ans et plus.

## Personne responsable

[Prénom Nom], [titre], [nom de l'entreprise]
Courriel : [confidentialite@exemple.ca]
[adresse postale]

Écris-lui pour toute question, demande d'accès, de correction ou de suppression, ou pour porter plainte.

## Ce que nous recueillons

| Renseignement | Pourquoi |
|---|---|
| Courriel ou cellulaire | Te connecter avec un code, retrouver ton compte, compter les utilisateurs |
| Résumé de tes vérifications : ville, chambres, loyer, lien, résultat ; travaux et licence RBQ ; empreintes non réversibles des photos et du texte de l'annonce (jamais les photos ni le texte eux-mêmes) | Ton historique, et reconnaître la même annonce publiée ailleurs. Les autres voient seulement des nombres, des prix et des villes, jamais qui a vérifié |
| Signalement : lien de l'annonce, numéros de téléphone et courriels de l'annonceur (seulement en empreinte chiffrée, jamais en clair), empreinte visuelle des photos (la photo ne quitte pas ton téléphone), et motif | Avertir les autres utilisateurs (mémoire collective). Ils voient seulement un nombre |
| Photo de pièce d'identité, seulement pour signaler | Éviter les fausses accusations. Lue automatiquement pour pré-remplir les informations, puis vérifiée par l'équipe. Supprimée après la vérification |
| Informations lues sur la pièce : prénom, nom, année de naissance, date d'expiration, province ou pays ; empreinte chiffrée du numéro (jamais le numéro lui-même) | Vérifier l'identité, repérer une pièce expirée, une personne mineure ou une pièce utilisée par deux comptes. Une fois l'identité confirmée, seuls le prénom, l'initiale du nom et la date d'expiration sont gardés ; tout est effacé si elle est refusée |
| Ville, chambres et budget de « Trouver » | Chercher des annonces. Non conservés |
| Vérification complète : adresse, lot, lien de l'annonce et, si tu le donnes, le nom de l'annonceur | Faire la vérification que tu as payée et te remettre le rapport. Le rapport donne le nom du propriétaire inscrit au Registre foncier (information publique), sans aucun document |
| Compteurs d'utilisation (écrans ouverts par jour) et erreurs techniques | Améliorer l'app. Compteurs sans lien avec ton compte ; erreurs sans renseignement personnel |
| Ville approximative de connexion, seulement si tu l'actives dans Mon compte : ville, région, pays (déduits de l'adresse IP, sans GPS ni adresse IP conservée) et type d'appareil | Repérer une connexion inhabituelle sur ton compte et savoir quelles régions nous servons. Visible seulement par les administrateurs |
| Analyse intelligente, seulement si tu l'actives : captures et texte de l'annonce, réponse de l'annonceur et captures de la discussion | Extraire les informations et repérer les signaux d'arnaque, surtout dans la conversation. Envoyés à Anthropic pour l'analyse, jamais conservés par HabitaScan |
| Sauvegarde du suivi de logement, seulement si tu l'actives : réponses après la visite, dates, adresse, défauts, problèmes signalés ; photos des défauts et PDF seulement si tu le coches à part | Retrouver ton dossier sur un autre téléphone. Aucun écran de la console ne les montre à notre équipe |
| Empreinte du PDF de ton état des lieux et heure d'enregistrement | Permettre à toute personne qui a ce PDF de vérifier sa date et qu'il n'a pas changé. Elle ne voit ni ton nom ni ton compte |
| Numéros de téléphone et courriels de l'annonceur trouvés dans l'annonce ou la conversation | Vérifier s'ils ont déjà été signalés. Comparés puis oubliés, sauf si tu les signales (empreinte chiffrée seulement) |

**Restent sur ton téléphone :** le texte des annonces et des conversations, tes captures (sauf si la recherche des photos est activée : envoyée à Google Cloud Vision puis oubliée), la photo du compte de taxes, ton budget et ton revenu.

**Résultat automatique :** le verdict est calculé à partir de règles publiques. Il porte sur l'annonce, pas sur toi. Tu peux demander quelles règles ont mené à un résultat.

## Fournisseurs, dont hors du Québec

| Fournisseur | Où et quoi |
|---|---|
| Supabase (base de données, connexion) | Données à Montréal (AWS Canada Centre) ; entreprise américaine |
| Vercel (pages de l'app) | États-Unis : adresse IP ; si tu l'actives, Vercel en déduit ta ville approximative |
| jsDelivr (bibliothèques de l'app) | Réseau mondial : adresse IP |
| Tavily (« Trouver » et recherche des copies d'une annonce) | États-Unis : mots de la recherche ou une phrase de l'annonce, sans ton nom |
| Google Cloud Vision, si activé | États-Unis : capture envoyée pour la recherche |
| Stripe (paiement de la vérification complète) | Entreprise américaine : courriel et carte. HabitaScan ne voit jamais le numéro de carte |
| Anthropic (analyse intelligente, si tu l'actives ; lecture de la pièce d'identité) | Entreprise américaine : captures et texte envoyés pour l'analyse ; photo de la pièce envoyée pour la lecture, sans copie conservée |

Avant de confier des renseignements hors du Québec, nous évaluons s'ils seront protégés adéquatement (art. 17 de la loi). Nous ne communiquons rien d'autre sans ton consentement, sauf dans les cas prévus par la loi.

## Conservation et sécurité

- Compte et historique : jusqu'à la suppression du compte, ou [24] mois sans connexion.
- Pièce d'identité : supprimée dès la vérification, au plus tard [30] jours après l'envoi.
- Signalements : [12] mois.
- Sauvegarde du suivi : effacée dès que tu l'arrêtes dans Mon compte, ou avec ton compte. Empreintes de PDF : jusqu'à la suppression du compte ; leur date ne peut plus être vérifiée ensuite.
- Ville approximative de connexion : 90 jours au plus, 20 connexions au plus ; effacée dès que tu désactives la fonction.
- Échanges chiffrés (HTTPS) ; chaque utilisateur ne lit que ses propres renseignements.
- En cas d'incident présentant un risque de préjudice sérieux, nous avisons la Commission d'accès à l'information et les personnes touchées.

## Tes droits

Accès et copie de tes renseignements, correction, suppression, retrait du consentement. Réponse dans les 30 jours, gratuitement.

Tu peux supprimer ton compte toi-même dans Mon compte, et retirer une vérification de ton historique à partir de son détail. En cas de désaccord, tu peux t'adresser à la [Commission d'accès à l'information](https://www.cai.gouv.qc.ca).
