-- Suivi du logement : sauvegarde facultative dans le compte, et date d'enregistrement donnée par le serveur.
--
-- 1. suivis : une ligne par dossier (réponses, dates, adresse, défauts). La ligne « _reglages » garde l'accord de la
--    personne. Sans elle, la base refuse toute écriture : un ancien téléphone ne peut pas renvoyer des données après
--    que la personne a arrêté la sauvegarde.
-- 2. suivi-photos : stockage privé des photos des défauts et du PDF daté, seulement si la personne l'a accepté à part.
-- 3. preuves_etat : empreinte (SHA-256) du fichier PDF et heure du serveur. Jamais modifiable. La page /preuve permet
--    à toute personne qui a le PDF de vérifier cette date ; elle ne reçoit que la date.
-- Aucun accès pour les administrateurs dans la console : chacun lit seulement ses propres lignes.
--
-- AVANT de l'appliquer : redéployer supprimer-compte et admin-supprimer-compte (elles effacent aussi ces photos).
-- Tant que ce fichier n'est pas appliqué, l'app cache la sauvegarde et fonctionne comme avant.

-- ===== 1. Dossiers =====
create table if not exists public.suivis (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  suivi_id text not null check (length(suivi_id) between 1 and 64),
  donnees jsonb not null check (jsonb_typeof(donnees) = 'object' and octet_length(donnees::text) <= 100000),
  maj_le timestamptz not null default now(),
  primary key (user_id, suivi_id)
);
alter table public.suivis enable row level security;
revoke all on table public.suivis from anon, authenticated;
grant select, insert, update, delete on table public.suivis to authenticated;

-- Accord donné ? (p_photos : accord pour les photos aussi.) SECURITY DEFINER pour être lu depuis les règles de la table.
create or replace function public.sauvegarde_acceptee(p_photos boolean default false)
 returns boolean language sql stable security definer set search_path to ''
as $$
  select exists (select 1 from public.suivis
    where user_id = auth.uid() and suivi_id = '_reglages' and donnees->>'actif' = 'true'
      and (not p_photos or donnees->>'photos' = 'true'));
$$;
revoke execute on function public.sauvegarde_acceptee(boolean) from public, anon;
grant execute on function public.sauvegarde_acceptee(boolean) to authenticated;

create policy "suivis: lire les siens" on public.suivis for select to authenticated
  using (user_id = (select auth.uid()));
create policy "suivis: ajouter les siens avec accord" on public.suivis for insert to authenticated
  with check (user_id = (select auth.uid()) and (suivi_id = '_reglages' or public.sauvegarde_acceptee()));
create policy "suivis: modifier les siens avec accord" on public.suivis for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (suivi_id = '_reglages' or public.sauvegarde_acceptee()));
create policy "suivis: supprimer les siens" on public.suivis for delete to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.suivis_limites()
 returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  new.maj_le := now();
  -- Un « upsert » déclenche aussi cette règle à l'insertion : une ligne qui existe déjà n'est pas un ajout.
  if tg_op = 'INSERT'
     and not exists (select 1 from public.suivis where user_id = new.user_id and suivi_id = new.suivi_id)
     and (select count(*) from public.suivis where user_id = new.user_id) >= 60 then
    raise exception 'trop de dossiers';
  end if;
  return new;
end $$;
revoke execute on function public.suivis_limites() from public, anon, authenticated;
drop trigger if exists suivis_limites on public.suivis;
create trigger suivis_limites before insert or update on public.suivis
  for each row execute function public.suivis_limites();

-- ===== 2. Photos =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('suivi-photos', 'suivi-photos', false, 8388608, '{image/jpeg,application/pdf}') on conflict (id) do nothing;

create or replace function public.suivi_photo_permise()
 returns boolean language sql stable security definer set search_path to ''
as $$
  select public.sauvegarde_acceptee(true)
     and (select count(*) from storage.objects
          where bucket_id = 'suivi-photos' and (storage.foldername(name))[1] = auth.uid()::text) < 300;
$$;
revoke execute on function public.suivi_photo_permise() from public, anon;
grant execute on function public.suivi_photo_permise() to authenticated;

create policy "suivi-photos: lire les siennes" on storage.objects for select to authenticated
  using (bucket_id = 'suivi-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "suivi-photos: deposer avec accord" on storage.objects for insert to authenticated
  with check (bucket_id = 'suivi-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
              and public.suivi_photo_permise());
create policy "suivi-photos: supprimer les siennes" on storage.objects for delete to authenticated
  using (bucket_id = 'suivi-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ===== 3. Date du serveur =====
create table if not exists public.preuves_etat (
  ref uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  empreinte text not null check (empreinte ~ '^[0-9a-f]{64}$'),
  cree_le timestamptz not null default now(),
  unique (user_id, empreinte)
);
alter table public.preuves_etat enable row level security;
revoke all on table public.preuves_etat from anon, authenticated;
grant select on table public.preuves_etat to authenticated;
create policy "preuves: lire les siennes" on public.preuves_etat for select to authenticated
  using (user_id = (select auth.uid()));

-- Le même fichier garde sa première date. 20 enregistrements par compte et par jour.
create or replace function public.enregistrer_preuve(p_empreinte text)
 returns table(ref uuid, cree_le timestamptz) language plpgsql security definer set search_path to ''
as $$
declare moi uuid := auth.uid();
begin
  if moi is null then raise exception 'non connecte'; end if;
  if p_empreinte is null or p_empreinte !~ '^[0-9a-f]{64}$' then raise exception 'empreinte invalide'; end if;
  if not exists (select 1 from public.preuves_etat p where p.user_id = moi and p.empreinte = p_empreinte) then
    if (select count(*) from public.preuves_etat p where p.user_id = moi and p.cree_le > now() - interval '1 day') >= 20 then
      raise exception 'trop d''enregistrements';
    end if;
    insert into public.preuves_etat (user_id, empreinte) values (moi, p_empreinte) on conflict do nothing;
  end if;
  return query select p.ref, p.cree_le from public.preuves_etat p where p.user_id = moi and p.empreinte = p_empreinte;
end $$;
revoke execute on function public.enregistrer_preuve(text) from public, anon;
grant execute on function public.enregistrer_preuve(text) to authenticated;

-- Page publique /preuve : première date d'enregistrement de ce fichier exact, ou rien. Aucune autre information.
create or replace function public.verifier_preuve(p_empreinte text)
 returns timestamptz language sql stable security definer set search_path to ''
as $$
  select min(p.cree_le) from public.preuves_etat p where p.empreinte = p_empreinte;
$$;
revoke execute on function public.verifier_preuve(text) from public;
grant execute on function public.verifier_preuve(text) to anon, authenticated;
create index if not exists preuves_etat_empreinte on public.preuves_etat (empreinte);

-- ===== 4. Compteurs anonymes (remplace 20261216_compteurs_suivi.sql, qui n'a plus besoin d'être appliqué) =====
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
                    'visite_eu','visite_perdu','visite_attente','visite_plustard','visite_non','annonce_deja_louee','bail_signe','sauvegarde_activee','preuve_enregistree','proprio_repondu',
                    'etat_des_lieux_ia','etat_des_lieux_fini','etat_des_lieux_envoye',
                    'probleme_signale','accusation','partage_oui','partage_non') then return; end if;
  insert into public.evenements (jour, type, n) values (current_date, p_type, 1)
  on conflict (jour, type) do update set n = public.evenements.n + 1;
end $function$;
