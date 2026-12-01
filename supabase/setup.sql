-- Deadwater Tavern: leaderboard and saved profiles in Supabase.
-- Paste all of this into Supabase: SQL Editor -> New query -> Run. Running it again is safe.
-- The tables are locked (row level security, no policies), so browsers can only use the four functions below.

create table if not exists public.dt_scores (
  pid text primary key,
  name text not null,
  wins int not null default 0,
  games int not null default 0,
  coins int not null default 0,
  updated_at timestamptz not null default now()
);
create table if not exists public.dt_profiles (
  code text primary key,
  pid text not null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.dt_scores enable row level security;
alter table public.dt_profiles enable row level security;

-- record a player's totals (called after each game and when they set their name)
create or replace function public.dt_submit_score(p_pid text, p_name text, p_wins int, p_games int, p_coins int)
returns void language plpgsql security definer set search_path = public as $$
declare v_pid text := left(regexp_replace(coalesce(p_pid,''), '[^a-z0-9]', '', 'g'), 16);
        nm text := left(btrim(coalesce(p_name,'')), 16);
begin
  if length(v_pid) < 4 or length(nm) < 2 then return; end if;
  insert into dt_scores(pid, name, wins, games, coins, updated_at)
  values (v_pid, nm, greatest(0, least(p_wins, 100000)), greatest(0, least(p_games, 100000)), greatest(0, least(p_coins, 10000000)), now())
  on conflict (pid) do update set name = excluded.name, wins = excluded.wins, games = excluded.games, coins = excluded.coins, updated_at = now();
end $$;

-- the top 20: most wins, then best win rate, then fewest games
create or replace function public.dt_top_scores()
returns table(pid text, name text, wins int, games int)
language sql security definer set search_path = public stable as $$
  select pid, name, wins, games from dt_scores
  where games > 0
  order by wins desc, (wins::float / greatest(games, 1)) desc, games asc
  limit 20;
$$;

-- save a profile. No code: a new one is made. Returns the code as ABCD-EFGH-JKLM.
create or replace function public.dt_save_profile(p_code text, p_pid text, p_data jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare c text := left(upper(regexp_replace(coalesce(p_code,''), '[^A-Za-z0-9]', '', 'g')), 12);
        v_pid text := left(regexp_replace(coalesce(p_pid,''), '[^a-z0-9]', '', 'g'), 16);
        old text; alpha text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i int;
begin
  if length(v_pid) < 4 or p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'missing data'; end if;
  if length(p_data::text) > 20000 then raise exception 'profile too large'; end if;
  if length(c) = 12 then
    select d.pid into old from dt_profiles d where d.code = c;
    if old is not null and old <> v_pid then raise exception 'That code belongs to another profile.'; end if;
  else
    loop
      c := '';
      for i in 1..12 loop c := c || substr(alpha, 1 + floor(random() * 32)::int, 1); end loop;
      exit when not exists (select 1 from dt_profiles d where d.code = c);
    end loop;
  end if;
  insert into dt_profiles(code, pid, data, updated_at) values (c, v_pid, p_data, now())
  on conflict (code) do update set data = excluded.data, updated_at = now();
  return substr(c,1,4) || '-' || substr(c,5,4) || '-' || substr(c,9,4);
end $$;

-- load a profile by its code
create or replace function public.dt_load_profile(p_code text)
returns jsonb language plpgsql security definer set search_path = public stable as $$
declare c text := left(upper(regexp_replace(coalesce(p_code,''), '[^A-Za-z0-9]', '', 'g')), 12); r record;
begin
  select * into r from dt_profiles d where d.code = c;
  if not found then raise exception 'No profile with that code.'; end if;
  return jsonb_build_object('code', substr(c,1,4) || '-' || substr(c,5,4) || '-' || substr(c,9,4), 'pid', r.pid, 'data', r.data);
end $$;

revoke all on function public.dt_submit_score(text,text,int,int,int), public.dt_top_scores(), public.dt_save_profile(text,text,jsonb), public.dt_load_profile(text) from public;
grant execute on function public.dt_submit_score(text,text,int,int,int), public.dt_top_scores(), public.dt_save_profile(text,text,jsonb), public.dt_load_profile(text) to anon, authenticated;
