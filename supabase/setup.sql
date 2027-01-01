-- Paste this whole file into the Supabase SQL Editor and run it once.
-- The result it prints is the admin key. Running it again keeps all scores
-- but replaces the key, which disables the old admin link.

create table if not exists public.days (
  date date primary key,
  scores jsonb not null,            -- {"josh": 3, "pat": 7}   (7 = fail, 8 = did not play)
  updated_at timestamptz not null default now()
);

-- Anyone may read. Nobody may write directly; writes go through save_day().
alter table public.days enable row level security;
drop policy if exists "Anyone can read scores" on public.days;
create policy "Anyone can read scores" on public.days for select using (true);
revoke all on public.days from anon, authenticated;
grant select on public.days to anon, authenticated;

-- Only a hash of the admin key is stored, in a schema the API does not expose.
create schema if not exists league_private;
revoke all on schema league_private from public;
create table if not exists league_private.admin_key (
  only_row boolean primary key default true check (only_row),
  hash text not null
);

create or replace function league_private.new_admin_key() returns text
language plpgsql set search_path = '' as $$
declare k text := replace(gen_random_uuid()::text, '-', '');
begin
  insert into league_private.admin_key (hash)
  values (encode(sha256(convert_to(k, 'UTF8')), 'hex'))
  on conflict (only_row) do update set hash = excluded.hash;
  return k;
end $$;

create or replace function public.check_admin(p_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from league_private.admin_key
    where hash = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')
  );
$$;

-- Saves one day's scores, replacing whatever was there. Empty scores remove the day.
create or replace function public.save_day(p_key text, p_date date, p_scores jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.check_admin(p_key) is not true then
    raise exception 'This admin link is not valid';
  end if;
  if p_date is null or p_date < date '2021-06-19' or p_date > current_date + 1 then
    raise exception 'That date is not allowed';
  end if;
  if p_scores is null or jsonb_typeof(p_scores) <> 'object' then
    raise exception 'Scores are not valid';
  end if;
  if exists (
    select 1 from jsonb_each_text(p_scores)
    where key !~ '^[a-z]{1,20}$' or value is null or value !~ '^[1-8]$'
  ) then
    raise exception 'Scores are not valid';
  end if;

  if p_scores = '{}'::jsonb then
    delete from public.days where date = p_date;
  else
    insert into public.days (date, scores) values (p_date, p_scores)
    on conflict (date) do update set scores = excluded.scores, updated_at = now();
  end if;
end $$;

grant execute on function public.check_admin(text) to anon, authenticated;
grant execute on function public.save_day(text, date, jsonb) to anon, authenticated;

-- Push every change to open pages immediately.
do $$ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'days'
  ) then
    alter publication supabase_realtime add table public.days;
  end if;
end $$;

select league_private.new_admin_key() as admin_key;
