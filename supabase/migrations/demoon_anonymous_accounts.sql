-- Run after demoon_online_v1.sql. Anonymous sign-ins must be enabled in Supabase Auth.
-- Existing players and their original account keys continue to work.
alter table demoon.players add column auth_user_id uuid references auth.users(id) on delete set null;
create table demoon.device_keys (
  secret_hash bytea primary key,
  player uuid not null references demoon.players(id) on delete cascade,
  auth_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table demoon.device_keys enable row level security;
revoke all on demoon.device_keys from public, anon, authenticated;

create or replace function demoon.me(p_secret text) returns demoon.players
language sql stable set search_path = '' as $$
  select p.* from demoon.players p where p.secret_hash = sha256(convert_to(p_secret, 'utf8'))
    or p.id = (select k.player from demoon.device_keys k where k.secret_hash = sha256(convert_to(p_secret, 'utf8')))
  limit 1
$$;

-- A short passcode is sufficient for the game's confirmation prompts.
create or replace function demoon.pin_problem(p_id uuid, p_pin text) returns text
language plpgsql set search_path = '' as $$
declare p demoon.players;
begin
  select * into p from demoon.players where id = p_id;
  if p.id is not null and p_pin is not null and length(p_pin) <= 16
     and extensions.crypt(p_pin, p.pin_hash) = p.pin_hash then return null; end if;
  return 'Incorrect passcode';
end $$;

create or replace function public.dm_register(p_secret text, p_name text, p_pin text, p_state jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare code text; p demoon.players; uid uuid := auth.uid();
begin
  if uid is null then return '{"error":"Anonymous sign-in is required"}'; end if;
  if coalesce(p_secret, '') !~ '^[0-9a-f]{32}$' then return '{"error":"Bad account key"}'; end if;
  if coalesce(p_pin, '') !~ '^[A-Za-z0-9]{1,16}$' then return '{"error":"Use 1 to 16 letters or numbers for your passcode"}'; end if;
  if coalesce(p_name, '') !~ '^[A-Za-z0-9 _]{1,14}$' then return '{"error":"Use letters and numbers only in the nickname"}'; end if;
  if not demoon.valid_state(p_state) then return '{"error":"Bad save data"}'; end if;
  p := demoon.me(p_secret);
  if p.id is not null then return jsonb_build_object('friend_code', p.friend_code, 'revision', p.revision); end if;
  loop
    code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists (select 1 from demoon.players where friend_code = code);
  end loop;
  insert into demoon.players (secret_hash, pin_hash, name, friend_code, state, auth_user_id)
  values (sha256(convert_to(p_secret, 'utf8')), extensions.crypt(p_pin, extensions.gen_salt('bf')), p_name, code, p_state, uid)
  returning * into p;
  return jsonb_build_object('friend_code', p.friend_code, 'revision', p.revision);
end $$;

create function public.dm_restore_code(p_code text, p_pin text, p_secret text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p demoon.players; problem text;
begin
  if auth.uid() is null then return '{"error":"Anonymous sign-in is required"}'; end if;
  if coalesce(p_secret, '') !~ '^[0-9a-f]{32}$' then return '{"error":"Bad account key"}'; end if;
  select * into p from demoon.players where friend_code = upper(trim(p_code));
  if p.id is null then return '{"error":"Code or passcode incorrect"}'; end if;
  problem := demoon.pin_problem(p.id, p_pin);
  if problem is not null then return '{"error":"Code or passcode incorrect"}'; end if;
  insert into demoon.device_keys (secret_hash, player, auth_user_id)
  values (sha256(convert_to(p_secret, 'utf8')), p.id, auth.uid());
  return jsonb_build_object('state', p.state, 'revision', p.revision, 'friend_code', p.friend_code);
end $$;
revoke all on function public.dm_register(text,text,text,jsonb) from public, anon;
grant execute on function public.dm_register(text,text,text,jsonb) to authenticated;
revoke all on function public.dm_restore_code(text,text,text) from public, anon;
grant execute on function public.dm_restore_code(text,text,text) to authenticated;

-- SQL Editor only. Changes bump the revision so connected devices receive them.
create table demoon.admin_changes (
  id bigint generated always as identity primary key,
  player uuid not null references demoon.players(id) on delete cascade,
  changes jsonb not null, note text, created_at timestamptz not null default now()
);
alter table demoon.admin_changes enable row level security;
revoke all on demoon.admin_changes from public, anon, authenticated;
create function demoon.admin_update(p_code text, p_name text default null, p_gold bigint default null,
  p_patch jsonb default '{}'::jsonb, p_note text default null) returns jsonb
language plpgsql set search_path = '' as $$
declare p demoon.players; s jsonb;
begin
  select * into p from demoon.players where friend_code = upper(trim(p_code)) for update;
  if p.id is null then raise exception 'Player not found'; end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then raise exception 'Patch must be a JSON object'; end if;
  if p_name is not null and p_name !~ '^[A-Za-z0-9 _]{1,14}$' then raise exception 'Invalid name'; end if;
  s := p.state || p_patch;
  if p_name is not null then s := jsonb_set(s, '{name}', to_jsonb(p_name)); end if;
  if p_gold is not null then s := jsonb_set(s, '{gold}', to_jsonb(p_gold)); end if;
  if not demoon.valid_state(s) then raise exception 'Invalid save state'; end if;
  update demoon.players set name = coalesce(p_name, name), state = s, revision = revision + 1,
    updated_at = now() where id = p.id returning * into p;
  insert into demoon.admin_changes (player, changes, note)
  values (p.id, jsonb_strip_nulls(jsonb_build_object('name', p_name, 'gold', p_gold, 'patch', p_patch)), p_note);
  return jsonb_build_object('friend_code', p.friend_code, 'name', p.name, 'state', p.state, 'revision', p.revision);
end $$;
revoke all on function demoon.admin_update(text,text,bigint,jsonb,text) from public, anon, authenticated;
