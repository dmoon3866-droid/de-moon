-- Already applied to the project. Tables are private; the game may only call the dm_* functions.
create schema if not exists demoon;
revoke all on schema demoon from public, anon, authenticated;
create extension if not exists pgcrypto with schema extensions;

create table demoon.players (
  id uuid primary key default gen_random_uuid(), secret_hash bytea not null unique, pin_hash text not null,
  pin_fails int not null default 0, pin_locked_until timestamptz, name text not null, friend_code text not null unique,
  state jsonb not null, revision int not null default 1,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table demoon.friendships (
  low uuid not null references demoon.players on delete cascade, high uuid not null references demoon.players on delete cascade,
  requester uuid not null references demoon.players on delete cascade, accepted boolean not null default false,
  created_at timestamptz not null default now(), primary key (low, high), check (low < high));
create table demoon.gifts (
  id bigint generated always as identity primary key, sender uuid not null references demoon.players on delete cascade,
  receiver uuid not null references demoon.players on delete cascade, amount bigint not null check (amount > 0),
  claimed boolean not null default false, created_at timestamptz not null default now());
create table demoon.messages (
  id bigint generated always as identity primary key, sender uuid not null references demoon.players on delete cascade,
  receiver uuid not null references demoon.players on delete cascade, phrase int not null check (phrase between 0 and 7),
  created_at timestamptz not null default now());
create index on demoon.friendships (high);
create index on demoon.friendships (requester);
create index on demoon.gifts (receiver) where not claimed;
create index on demoon.gifts (sender, created_at);
create index on demoon.messages (receiver, created_at desc);
create index on demoon.messages (sender, created_at);
alter table demoon.players enable row level security;
alter table demoon.friendships enable row level security;
alter table demoon.gifts enable row level security;
alter table demoon.messages enable row level security;

create function demoon.me(p_secret text) returns demoon.players language sql stable set search_path = '' as $$
  select * from demoon.players where secret_hash = sha256(convert_to(p_secret, 'utf8')) $$;

create function demoon.valid_state(s jsonb) returns boolean language sql immutable set search_path = '' as $$
  select case
    when s is null or jsonb_typeof(s) <> 'object' or length(s::text) > 20000 then false
    when jsonb_typeof(s->'gold') is distinct from 'number' or jsonb_typeof(s->'owned') is distinct from 'array' then false
    else (s->>'gold')::numeric between 0 and 9000000000000000 and (s->>'gold')::numeric = trunc((s->>'gold')::numeric)
  end $$;

create function demoon.pin_problem(p_id uuid, p_pin text) returns text language plpgsql set search_path = '' as $$
declare p demoon.players;
begin
  select * into p from demoon.players where id = p_id for update;
  if p.pin_locked_until > now() then return 'Too many wrong PINs. Try again in an hour.'; end if;
  if p_pin is not null and extensions.crypt(p_pin, p.pin_hash) = p.pin_hash then
    update demoon.players set pin_fails = 0, pin_locked_until = null where id = p_id;
    return null;
  end if;
  update demoon.players set pin_fails = case when pin_fails >= 4 then 0 else pin_fails + 1 end,
    pin_locked_until = case when pin_fails >= 4 then now() + interval '1 hour' end where id = p_id;
  return 'Wrong parent PIN';
end $$;

create function demoon.friends(a uuid, b uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from demoon.friendships where low = least(a, b) and high = greatest(a, b) and accepted) $$;

create function public.dm_register(p_secret text, p_name text, p_pin text, p_state jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare code text; p demoon.players;
begin
  if coalesce(p_secret, '') !~ '^[0-9a-f]{32}$' then return '{"error":"Bad account key"}'; end if;
  if coalesce(p_pin, '') !~ '^[0-9]{4,8}$' then return '{"error":"The parent PIN must be 4 to 8 digits"}'; end if;
  if coalesce(p_name, '') !~ '^[A-Za-z0-9 _]{1,14}$' then return '{"error":"Use letters and numbers only in the nickname"}'; end if;
  if not demoon.valid_state(p_state) then return '{"error":"Bad save data"}'; end if;
  p := demoon.me(p_secret);
  if p.id is not null then return jsonb_build_object('friend_code', p.friend_code, 'revision', p.revision); end if;
  loop
    code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists (select 1 from demoon.players where friend_code = code);
  end loop;
  insert into demoon.players (secret_hash, pin_hash, name, friend_code, state)
  values (sha256(convert_to(p_secret, 'utf8')), extensions.crypt(p_pin, extensions.gen_salt('bf')), p_name, code, p_state);
  return jsonb_build_object('friend_code', code, 'revision', 1);
end $$;

create function public.dm_load(p_secret text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare p demoon.players := demoon.me(p_secret);
begin
  if p.id is null then return '{"error":"Account not found"}'; end if;
  return jsonb_build_object('state', p.state, 'revision', p.revision, 'name', p.name, 'friend_code', p.friend_code);
end $$;

create function public.dm_save(p_secret text, p_state jsonb, p_revision int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p demoon.players := demoon.me(p_secret);
begin
  if p.id is null then return '{"error":"Account not found"}'; end if;
  if not demoon.valid_state(p_state) then return '{"error":"Bad save data"}'; end if;
  update demoon.players set state = p_state, revision = revision + 1, updated_at = now() where id = p.id and revision = p_revision;
  if found then return jsonb_build_object('revision', p_revision + 1); end if;
  select * into p from demoon.players where id = p.id;
  return jsonb_build_object('conflict', true, 'state', p.state, 'revision', p.revision);
end $$;

create function public.dm_request_friend(p_secret text, p_pin text, p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p demoon.players := demoon.me(p_secret); other uuid; problem text;
begin
  if p.id is null then return '{"error":"Account not found"}'; end if;
  problem := demoon.pin_problem(p.id, p_pin);
  if problem is not null then return jsonb_build_object('error', problem); end if;
  select id into other from demoon.players where friend_code = upper(trim(p_code));
  if other is null or other = p.id then return '{"error":"No player with that code"}'; end if;
  if (select count(*) from demoon.friendships where p.id in (low, high)) >= 20 then return '{"error":"Friend list is full"}'; end if;
  insert into demoon.friendships (low, high, requester) values (least(p.id, other), greatest(p.id, other), p.id) on conflict do nothing;
  return '{"ok":true}';
end $$;

create function public.dm_answer_friend(p_secret text, p_pin text, p_friend uuid, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p demoon.players := demoon.me(p_secret); problem text;
begin
  if p.id is null then return '{"error":"Account not found"}'; end if;
  problem := demoon.pin_problem(p.id, p_pin);
  if problem is not null then return jsonb_build_object('error', problem); end if;
  if p_accept then
    update demoon.friendships set accepted = true
    where low = least(p.id, p_friend) and high = greatest(p.id, p_friend) and requester <> p.id;
  else
    delete from demoon.friendships where low = least(p.id, p_friend) and high = greatest(p.id, p_friend);
  end if;
  return '{"ok":true}';
end $$;

create function public.dm_social(p_secret text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare p demoon.players := demoon.me(p_secret);
begin
  if p.id is null then return '{"error":"Account not found"}'; end if;
  return jsonb_build_object('friend_code', p.friend_code,
    'friends', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name) order by o.name)
      from demoon.friendships f join demoon.players o on o.id = case when f.low = p.id then f.high else f.low end
      where p.id in (f.low, f.high) and f.accepted), '[]'),
    'requests', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name))
      from demoon.friendships f join demoon.players o on o.id = f.requester
      where p.id in (f.low, f.high) and not f.accepted and f.requester <> p.id), '[]'),
    'gifts', coalesce((select jsonb_agg(jsonb_build_object('name', o.name, 'amount', g.amount))
      from demoon.gifts g join demoon.players o on o.id = g.sender where g.receiver = p.id and not g.claimed), '[]'),
    'messages', coalesce((select jsonb_agg(jsonb_build_object('name', m.name, 'phrase', m.phrase))
      from (select o.name, x.phrase from demoon.messages x join demoon.players o on o.id = x.sender
            where x.receiver = p.id order by x.created_at desc limit 10) m), '[]'));
end $$;

create function public.dm_visit(p_secret text, p_friend uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare p demoon.players := demoon.me(p_secret); o demoon.players;
begin
  if p.id is null or not demoon.friends(p.id, p_friend) then return '{"error":"You can only visit friends"}'; end if;
  select * into o from demoon.players where id = p_friend;
  return jsonb_build_object('name', o.name, 'owned', o.state->'owned', 'look', o.state->'look');
end $$;

create function public.dm_send_gift(p_secret text, p_friend uuid, p_amount bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p demoon.players := demoon.me(p_secret); gold numeric;
begin
  if p.id is null or not demoon.friends(p.id, p_friend) then return '{"error":"You can only send gifts to friends"}'; end if;
  if p_amount is null or p_amount not in (1000, 5000, 10000, 25000) then return '{"error":"Choose one of the gift sizes"}'; end if;
  select * into p from demoon.players where id = p.id for update;
  if (select coalesce(sum(amount), 0) from demoon.gifts where sender = p.id and created_at > now() - interval '24 hours') + p_amount > 50000 then
    return '{"error":"You can give up to 50,000 Gold a day"}';
  end if;
  gold := (p.state->>'gold')::numeric;
  if gold < p_amount then return '{"error":"Not enough Gold"}'; end if;
  update demoon.players set state = jsonb_set(state, '{gold}', to_jsonb(gold - p_amount)), revision = revision + 1, updated_at = now()
  where id = p.id returning * into p;
  insert into demoon.gifts (sender, receiver, amount) values (p.id, p_friend, p_amount);
  return jsonb_build_object('state', p.state, 'revision', p.revision);
end $$;

create function public.dm_claim_gifts(p_secret text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare p demoon.players := demoon.me(p_secret); total numeric;
begin
  if p.id is null then return '{"error":"Account not found"}'; end if;
  select * into p from demoon.players where id = p.id for update;
  with taken as (update demoon.gifts set claimed = true where receiver = p.id and not claimed returning amount)
  select coalesce(sum(amount), 0) into total from taken;
  if total > 0 then
    update demoon.players set state = jsonb_set(state, '{gold}', to_jsonb((state->>'gold')::numeric + total)),
      revision = revision + 1, updated_at = now() where id = p.id returning * into p;
  end if;
  return jsonb_build_object('total', total, 'state', p.state, 'revision', p.revision);
end $$;

create function public.dm_say(p_secret text, p_friend uuid, p_phrase int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p demoon.players := demoon.me(p_secret);
begin
  if p.id is null or not demoon.friends(p.id, p_friend) then return '{"error":"You can only message friends"}'; end if;
  if p_phrase is null or p_phrase not between 0 and 7 then return '{"error":"Unknown message"}'; end if;
  if (select count(*) from demoon.messages where sender = p.id and created_at > now() - interval '1 hour') >= 30 then
    return '{"error":"Take a little break before sending more"}';
  end if;
  insert into demoon.messages (sender, receiver, phrase) values (p.id, p_friend, p_phrase);
  return '{"ok":true}';
end $$;

revoke all on all functions in schema demoon from public, anon, authenticated;
do $$ declare f text; begin
  foreach f in array array['dm_register(text,text,text,jsonb)','dm_load(text)','dm_save(text,jsonb,int)','dm_request_friend(text,text,text)',
    'dm_answer_friend(text,text,uuid,boolean)','dm_social(text)','dm_visit(text,uuid)','dm_send_gift(text,uuid,bigint)',
    'dm_claim_gifts(text)','dm_say(text,uuid,int)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;
