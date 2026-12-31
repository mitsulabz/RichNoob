create table public.richnoob_sales (
 id uuid primary key default gen_random_uuid(),
 name text not null check (char_length(btrim(name)) between 1 and 100),
 price numeric(12,2) not null check(price>0 and price<10000000000),
 sold boolean not null default false,
 created_at timestamptz not null default now()
);
create table public.richnoob_forecast_rules (
 name text primary key,
 kind text not null check(kind in ('monthly','dated','manual','opening','offset','envelope')),
 day smallint not null default 1 check(day between 1 and 28),
 amount numeric(12,2),
 start_ym text not null,
 title text not null,
 check(kind not in ('monthly','envelope') or amount is not null)
);
alter table public.richnoob_sales enable row level security;
alter table public.richnoob_forecast_rules enable row level security;
revoke all on public.richnoob_sales, public.richnoob_forecast_rules from public, anon, authenticated;
grant select,insert(name,price),update(name,price,sold),delete on public.richnoob_sales to authenticated;
grant select on public.richnoob_forecast_rules to authenticated;
create policy sales_members on public.richnoob_sales for all to authenticated using ((select public.richnoob_is_member())) with check ((select public.richnoob_is_member()));
create policy forecast_members on public.richnoob_forecast_rules for select to authenticated using ((select public.richnoob_is_member()));
notify pgrst,'reload schema';
