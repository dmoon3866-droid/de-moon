-- 1) Admin gold grant. Run in the Supabase SQL editor (players cannot call it):
--    select demoon.grant_gold('FRIENDCODE', 50000, 'reason');   -- negative takes Gold away
create table demoon.grants (id bigint generated always as identity primary key,
  player uuid not null references demoon.players on delete cascade, amount bigint not null, note text, created_at timestamptz not null default now());
alter table demoon.grants enable row level security;
create function demoon.grant_gold(p_code text, p_amount bigint, p_note text default null) returns bigint
language plpgsql set search_path = '' as $$
declare p demoon.players; total numeric;
begin
  select * into p from demoon.players where friend_code = upper(trim(p_code)) for update;
  if p.id is null then raise exception 'No player with code %', p_code; end if;
  total := (p.state->>'gold')::numeric + p_amount;
  if total is null or total < 0 or total > 9000000000000000 then raise exception 'Gold would be out of range'; end if;
  update demoon.players set state = jsonb_set(state, '{gold}', to_jsonb(total)), revision = revision + 1, updated_at = now() where id = p.id;
  insert into demoon.grants (player, amount, note) values (p.id, p_amount, p_note);
  return total;
end $$;
revoke all on function demoon.grant_gold(text, bigint, text) from public, anon, authenticated;

-- 2) Player market (friends only). A listed item leaves the seller's save until sold or cancelled.
create table demoon.listings (id bigint generated always as identity primary key,
  seller uuid not null references demoon.players on delete cascade, item text not null,
  price bigint not null check (price between 1 and 9000000000000000), paid jsonb, unique (seller, item));
alter table demoon.listings enable row level security;

create function public.dm_list_item(p_secret text, p_item text, p_price bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p demoon.players := demoon.me(p_secret);
begin
  select * into p from demoon.players where id = p.id for update;
  if p.id is null then return '{"error":"Account not found"}'; end if;
  if p_item in ('starter', 'fit_silver') or not coalesce(p.state->'owned' ? p_item, false) then return '{"error":"You cannot sell that"}'; end if;
  if p_price is null or p_price not between 1 and 9000000000000000 then return '{"error":"Bad price"}'; end if;
  insert into demoon.listings (seller, item, price, paid) values (p.id, p_item, p_price, p.state->'paid'->p_item)
    on conflict do nothing;
  if not found then return '{"error":"Already listed"}'; end if;
  update demoon.players set state = jsonb_set(state, '{owned}', (state->'owned') - p_item) #- array['paid', p_item],
    revision = revision + 1, updated_at = now() where id = p.id returning * into p;
  return jsonb_build_object('state', p.state, 'revision', p.revision);
end $$;

-- gives a listed item (and what was first paid for it) to a player
create function demoon.give_item(p_id uuid, l demoon.listings, p_cost bigint) returns demoon.players
language sql set search_path = '' as $$
  update demoon.players set state = jsonb_set(jsonb_set(state, '{owned}', (state->'owned') || to_jsonb(l.item)),
      '{paid}', coalesce(state->'paid', '{}') || case when l.paid is null then '{}'::jsonb else jsonb_build_object(l.item, l.paid) end)
    || jsonb_build_object('gold', (state->>'gold')::numeric - p_cost), revision = revision + 1, updated_at = now()
  where id = p_id returning * $$;

create function public.dm_buy_listing(p_secret text, p_pin text, p_listing bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p demoon.players := demoon.me(p_secret); l demoon.listings; problem text;
begin
  if p.id is null then return '{"error":"Account not found"}'; end if;
  problem := demoon.pin_problem(p.id, p_pin);
  if problem is not null then return jsonb_build_object('error', problem); end if;
  select * into l from demoon.listings where id = p_listing for update;
  if l.id is null or not demoon.friends(p.id, l.seller) then return '{"error":"No longer for sale"}'; end if;
  select * into p from demoon.players where id = p.id for update;
  if p.state->'owned' ? l.item then return '{"error":"You already own this"}'; end if;
  if (p.state->>'gold')::numeric < l.price then return '{"error":"Not enough Gold"}'; end if;
  p := demoon.give_item(p.id, l, l.price);
  update demoon.players set state = jsonb_set(state, '{gold}', to_jsonb((state->>'gold')::numeric + l.price)),
    revision = revision + 1, updated_at = now() where id = l.seller;
  delete from demoon.listings where id = l.id;
  return jsonb_build_object('state', p.state, 'revision', p.revision);
end $$;

create function public.dm_cancel_listing(p_secret text, p_listing bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p demoon.players := demoon.me(p_secret); l demoon.listings;
begin
  delete from demoon.listings where id = p_listing and seller = p.id returning * into l;
  if l.id is null then return '{"error":"No longer listed"}'; end if;
  -- if the item was bought again meanwhile, the spare copy is simply dropped
  if not (select state->'owned' ? l.item from demoon.players where id = p.id) then p := demoon.give_item(p.id, l, 0);
  else select * into p from demoon.players where id = p.id; end if;
  return jsonb_build_object('state', p.state, 'revision', p.revision);
end $$;

create function public.dm_market(p_secret text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare p demoon.players := demoon.me(p_secret);
begin
  if p.id is null then return '{"error":"Account not found"}'; end if;
  return jsonb_build_object('listings', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'item', l.item, 'price', l.price,
      'seller', o.name, 'mine', l.seller = p.id) order by l.id desc)
    from demoon.listings l join demoon.players o on o.id = l.seller where l.seller = p.id or demoon.friends(p.id, l.seller)), '[]'));
end $$;

revoke all on function demoon.give_item(uuid, demoon.listings, bigint) from public, anon, authenticated;
do $$ declare f text; begin
  foreach f in array array['dm_list_item(text,text,bigint)','dm_buy_listing(text,text,bigint)','dm_cancel_listing(text,bigint)','dm_market(text)'] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;
