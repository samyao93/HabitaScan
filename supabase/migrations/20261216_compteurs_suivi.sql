-- Compteurs anonymes : accepte les événements du suivi du logement, ignorés jusqu'ici par la liste de noter().
-- Aucune donnée existante n'est modifiée.
CREATE OR REPLACE FUNCTION public.noter(p_type text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_type not in ('vue_bienvenue','vue_inscription','vue_accueil','vue_verifier','vue_resultat','vue_proprio',
                    'vue_budget','vue_trouver','vue_approfondie','vue_reno','vue_renoResultat','vue_victime',
                    'vue_conditions','vue_confidentialite','recherche_lancee','lot_cherche','demande_creee',
                    'ia_analyse','ia_echec',
                    -- suivi du logement et analyses ajoutées depuis (décembre 2026)
                    'ia_relecture','ia_conversation','filtre_analyse','vue_visite',
                    'visite_eu','visite_perdu','visite_attente','visite_plustard','visite_non','annonce_deja_louee','bail_signe',
                    'etat_des_lieux_ia','etat_des_lieux_fini','etat_des_lieux_envoye',
                    'probleme_signale','accusation','partage_oui','partage_non') then return; end if;
  insert into public.evenements (jour, type, n) values (current_date, p_type, 1)
  on conflict (jour, type) do update set n = public.evenements.n + 1;
end $function$;
