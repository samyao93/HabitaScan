-- Durcissement de sécurité (audit du 28 novembre 2026). Rien ne change pour un usage normal de l'app.
--
-- 1. Droits des rôles publics : les tables étaient accordées en entier (y compris TRUNCATE) au rôle anon.
--    La sécurité au niveau des lignes (RLS) bloquait déjà tout accès sans politique ; on retire en plus les droits
--    eux-mêmes (défense en profondeur : une politique ajoutée par erreur ne suffirait plus à ouvrir une table).
--    anon garde seulement la lecture des tables publiques (réglages, pages légales, loyers, licences RBQ).
-- 2. Vérifications : tailles maximales (raisons, empreintes, ville) et 200 enregistrements par compte et par jour,
--    pour empêcher de remplir la base ou de fausser la mémoire collective avec des envois automatisés.
-- 3. Quotas : un plafond quotidien GLOBAL par fonction payante (IA, Google Vision, Tavily), en plus du plafond par
--    compte. Un compte se crée avec n'importe quelle adresse courriel jetable (et en session anonyme si l'option est
--    activée dans Supabase Auth) : sans plafond global, il suffirait de créer des comptes à la chaîne pour contourner
--    le quota par compte et faire grimper la facture des API.
--    Plafonds modifiables dans la console (Réglages) : quota_global_<fonction>.
--
-- À appliquer une fois (SQL Editor ou outil de migration), puis régénérer supabase/schema.sql.

-- ===== 1. Droits =====
revoke all on table
  public.admins, public.badges, public.demandes_verif, public.erreurs_app, public.evenements, public.profiles,
  public.quotas, public.signalements, public.verifications
from anon;
revoke insert, update, delete, truncate, references, trigger on table
  public.licences_rbq, public.loyers_reference, public.pages_legales, public.parametres, public.parametres_texte
from anon;
-- TRUNCATE ignore la RLS : aucun rôle de l'app n'en a besoin.
revoke truncate, references, trigger on all tables in schema public from authenticated;

-- ===== 2. Vérifications =====
alter table public.verifications
  add constraint verifications_raisons_taille check (octet_length(raisons::text) <= 50000),
  add constraint verifications_photos_chk check (
    photos is null or cardinality(photos) = 0
    or (cardinality(photos) <= 12 and array_to_string(photos, ',') ~ '^[0-9a-f]{16}(,[0-9a-f]{16})*$')),
  add constraint verifications_texte_empreinte_chk check (texte_empreinte is null or texte_empreinte ~ '^[0-9a-f]{16}$'),
  add constraint verifications_ville_taille check (ville is null or char_length(ville) <= 80);

create or replace function public.nb_verifications_jour()
 returns integer language sql stable security definer set search_path to ''
as $function$
  select count(*)::int from public.verifications
  where user_id = (select auth.uid()) and created_at > now() - interval '1 day';
$function$;
revoke all on function public.nb_verifications_jour() from public, anon, authenticated;
grant execute on function public.nb_verifications_jour() to authenticated;

insert into public.parametres (cle, valeur) values ('verifications_max_jour', 200) on conflict (cle) do nothing;

drop policy if exists "verifs: ajout des siennes" on public.verifications;
create policy "verifs: ajout des siennes" on public.verifications as permissive for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and not (select public.est_suspendu())
    and (select public.nb_verifications_jour()) < (select public.param_num('verifications_max_jour', 200))
  );

-- ===== 3. Plafond global des fonctions payantes =====
insert into public.parametres (cle, valeur) values
  ('quota_global_analyser_annonce', 1000),
  ('quota_global_lire_identite', 200),
  ('quota_global_recherche_image', 500),
  ('quota_global_chercher_annonces', 300),
  ('quota_global_info_adresse', 2000)
on conflict (cle) do nothing;

create or replace function public.consommer_quota(p_fonction text)
 returns boolean language plpgsql security definer set search_path to ''
as $function$
declare uid uuid := auth.uid(); maxi integer; maxi_global integer; total integer; drapeau text;
begin
  if uid is null then return false; end if;
  if public.est_suspendu() then return false; end if;
  drapeau := case p_fonction when 'analyser-annonce' then 'ia_active' when 'lire-identite' then 'ia_active'
                             when 'chercher-annonces' then 'recherche_active' else null end;
  if drapeau is not null and public.param_num(drapeau, 1) = 0 then return false; end if;
  maxi := case when p_fonction in ('chercher-annonces','info-adresse','recherche-image','analyser-annonce','lire-identite')
               then public.param_num('quota_' || replace(p_fonction, '-', '_'), case when p_fonction = 'lire-identite' then 5 else 0 end)::integer
               else 0 end;
  if maxi <= 0 then return false; end if;
  -- Plafond tous comptes confondus (un compte jetable ne coûte rien à créer).
  maxi_global := public.param_num('quota_global_' || replace(p_fonction, '-', '_'), 1000)::integer;
  if (select coalesce(sum(q.n), 0) from public.quotas q where q.fonction = p_fonction and q.jour = current_date) >= maxi_global then
    return false;
  end if;
  insert into public.quotas (user_id, fonction, jour, n) values (uid, p_fonction, current_date, 1)
  on conflict (user_id, fonction, jour) do update set n = public.quotas.n + 1
  returning n into total;
  return total <= maxi;
end $function$;
revoke all on function public.consommer_quota(text) from public, anon, authenticated;
grant execute on function public.consommer_quota(text) to authenticated;

create index if not exists quotas_fonction_jour_idx on public.quotas (fonction, jour);
