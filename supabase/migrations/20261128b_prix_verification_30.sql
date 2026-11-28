-- Vérification complète payante : le prix passe de 15 $ à 30 $ (CAD).
-- Le lien de paiement Stripe (parametres_texte.lien_paiement) doit être créé avec le même montant.
update public.parametres set valeur = 30, maj_le = now() where cle = 'prix_verif';
update public.pages_legales
   set contenu = replace(contenu, 'Prix : 15 $, taxes', 'Prix : 30 $, taxes')
 where cle = 'conditions';
