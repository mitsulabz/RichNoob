-- ============================================================
--  RichNoob — budget partagé (même projet Supabase que FitProX)
--  Dashboard Supabase -> SQL Editor -> coller -> Run
--  Ré-exécutable sans risque (if not exists / drop policy if exists).
-- ============================================================

-- 1) Qui a le droit de voir et modifier le budget. Les autres comptes du projet
--    (utilisateurs de FitProX) n'y ont aucun accès tant qu'ils ne sont pas ici.
create table if not exists public.richnoob_members (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  email      text,
  created_at timestamptz not null default now()
);

-- Fonction d'appartenance : évite qu'une règle d'accès interroge la table
-- qu'elle protège (récursion), et sert à toutes les autres règles.
create or replace function public.richnoob_is_member()
returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.richnoob_members m where m.user_id = auth.uid()) $$;

-- 2) Budget par mois : une ligne par mois, au format « 2026-12 ».
create table if not exists public.richnoob_months (
  ym         text primary key check (ym ~ '^\d{4}-\d{2}$'),
  budget     numeric not null default 0 check (budget >= 0 and budget < 1000000),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references auth.users(id) on delete set null
);

-- 3) Lignes du mois : dépense (montant positif) ou rentrée d'argent (montant négatif).
create table if not exists public.richnoob_purchases (
  id         uuid primary key default gen_random_uuid(),
  ym         text not null check (ym ~ '^\d{4}-\d{2}$'),
  name       text not null check (char_length(btrim(name)) between 1 and 120),
  amount     numeric not null check (amount > -1000000 and amount < 1000000),
  at         date not null default current_date,
  user_id    uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists richnoob_purchases_ym_idx on public.richnoob_purchases (ym);
-- Table déjà créée avant la V1.7 ? « create table if not exists » ne la modifie pas :
-- exécute richnoob_credits.sql pour autoriser les montants négatifs (rentrées d'argent).

-- 4) Accès : réservé aux membres, qui partagent tout (chacun peut corriger une ligne de l'autre).
alter table public.richnoob_members   enable row level security;
alter table public.richnoob_months    enable row level security;
alter table public.richnoob_purchases enable row level security;

grant select, insert, update, delete on public.richnoob_months, public.richnoob_purchases to authenticated;
grant select on public.richnoob_members to authenticated;

drop policy if exists "rn_members_read" on public.richnoob_members;
create policy "rn_members_read" on public.richnoob_members for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "rn_months_all" on public.richnoob_months;
create policy "rn_months_all" on public.richnoob_months for all to authenticated
  using (public.richnoob_is_member()) with check (public.richnoob_is_member());

drop policy if exists "rn_purchases_all" on public.richnoob_purchases;
create policy "rn_purchases_all" on public.richnoob_purchases for all to authenticated
  using (public.richnoob_is_member()) with check (public.richnoob_is_member());

-- 5) Autoriser les deux personnes. Remplace les emails, puis Run.
insert into public.richnoob_members (user_id, email)
select u.id, u.email from auth.users u
where u.email in ('charlysurtwitch@gmail.com', 'ninagundaz2@gmail.com')
on conflict (user_id) do nothing;

-- 6) Vérification : doit lister DEUX personnes. Si une manque, c'est que son compte
--    n'existe pas encore dans Supabase : qu'elle se crée d'abord un compte, puis relance ce script.
select m.email, m.created_at from public.richnoob_members m order by m.created_at;
