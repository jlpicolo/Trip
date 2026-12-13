-- Accès en ligne d'un billet ou d'un document : lien + identifiant (visibles du groupe), mot de passe PERSONNEL.
-- Exemple : compte Visit Japan Web (formalités d'entrée, détaxe) de chaque voyageur.

alter table public.documents add column login text check (char_length(login) <= 200);
alter table public.transports add column login text check (char_length(login) <= 200);

-- « Formalités d'entrée » (Visit Japan Web : QR d'immigration et de douane).
alter table public.documents drop constraint documents_category_check;
alter table public.documents add constraint documents_category_check check (category in
  ('flight', 'train', 'hotel', 'id', 'insurance', 'confirmation', 'photo', 'entry', 'other'));

-- Mots de passe : table à part, lisible et modifiable par son seul propriétaire (RLS), y compris pendant la
-- synchronisation (sync_pull est SECURITY INVOKER) : ils n'arrivent jamais sur le téléphone d'un autre.
-- Pas de trigger d'historique (activity_log est lu par tout le groupe).
create table public.personal_secrets (
  id           uuid primary key,
  trip_id      uuid not null references public.trips(id) on delete cascade,
  owner_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  document_id  uuid references public.documents(id) on delete cascade,
  transport_id uuid references public.transports(id) on delete cascade,
  password     text not null check (char_length(password) between 1 and 500),
  version      integer not null default 1,
  created_by   uuid references auth.users(id) on delete set null,
  updated_by   uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  txid         xid8 not null default pg_current_xact_id(),
  check (num_nonnulls(document_id, transport_id) = 1)
);
create unique index personal_secrets_target_idx on public.personal_secrets (owner_id, coalesce(document_id, transport_id))
  where deleted_at is null;
create index personal_secrets_txid_idx on public.personal_secrets (trip_id, txid);
create trigger personal_secrets_sync_meta before insert or update on public.personal_secrets
  for each row execute function public.tg_sync_meta();

alter table public.personal_secrets enable row level security;
create policy personal_secrets_select on public.personal_secrets for select to authenticated
  using (owner_id = (select auth.uid()) and public.is_trip_member(trip_id));
create policy personal_secrets_insert on public.personal_secrets for insert to authenticated
  with check (owner_id = (select auth.uid()) and public.is_trip_member(trip_id));
create policy personal_secrets_update on public.personal_secrets for update to authenticated
  using (owner_id = (select auth.uid()) and public.is_trip_member(trip_id))
  with check (owner_id = (select auth.uid()) and public.is_trip_member(trip_id));
revoke all on public.personal_secrets from anon;

create or replace function public.sync_tables()
returns text[] language sql immutable as $$
  select array['trips', 'trip_days', 'places', 'activities', 'transports', 'accommodations',
               'journal_entries', 'documents', 'expenses', 'settlements', 'personal_expenses', 'personal_secrets'];
$$;
