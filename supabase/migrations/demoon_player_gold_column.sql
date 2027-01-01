-- Run once in the Supabase SQL Editor after demoon_online_v1.sql.
-- Keep the editable column and the game save in sync for both SQL and RPC writes.
begin;

alter table demoon.players add column gold bigint;

do $$
begin
  if exists (select 1 from demoon.players where jsonb_typeof(state->'gold') is distinct from 'number') then
    raise exception 'A player has no numeric state.gold. Correct that save before migrating.';
  end if;
  if exists (select 1 from demoon.players where (state->>'gold')::numeric not between 0 and 9000000000000000
      or (state->>'gold')::numeric <> trunc((state->>'gold')::numeric)) then
    raise exception 'A player has an invalid gold balance. Correct that save before migrating.';
  end if;
end $$;

update demoon.players set gold = (state->>'gold')::numeric::bigint;
alter table demoon.players alter column gold set not null;
alter table demoon.players add constraint players_gold_range check (gold between 0 and 9000000000000000);

create function demoon.sync_player_gold() returns trigger
language plpgsql set search_path = '' as $$
declare amount numeric; column_changed boolean; state_changed boolean;
begin
  if tg_op = 'INSERT' then
    if new.gold is null then
      if jsonb_typeof(new.state->'gold') is distinct from 'number' then
        raise exception 'state.gold must be a number';
      end if;
      amount := (new.state->>'gold')::numeric;
      if amount not between 0 and 9000000000000000 or amount <> trunc(amount) then
        raise exception 'Invalid gold balance';
      end if;
      new.gold := amount::bigint;
    end if;
  else
    column_changed := new.gold is distinct from old.gold;
    state_changed := new.state->'gold' is distinct from old.state->'gold';
    if column_changed and state_changed then
      if jsonb_typeof(new.state->'gold') is distinct from 'number'
         or (new.state->>'gold')::numeric is distinct from new.gold::numeric then
        raise exception 'Conflicting gold values in column and state';
      end if;
    elsif state_changed then
      if jsonb_typeof(new.state->'gold') is distinct from 'number' then
        raise exception 'state.gold must be a number';
      end if;
      amount := (new.state->>'gold')::numeric;
      if amount not between 0 and 9000000000000000 or amount <> trunc(amount) then
        raise exception 'Invalid gold balance';
      end if;
      new.gold := amount::bigint;
    end if;
  end if;

  if new.gold is null or new.gold not between 0 and 9000000000000000 then
    raise exception 'Invalid gold balance';
  end if;
  if new.state is null or jsonb_typeof(new.state) <> 'object' then
    raise exception 'Player state must be an object';
  end if;
  new.state := jsonb_set(new.state, '{gold}', to_jsonb(new.gold));
  if tg_op = 'UPDATE' then
    if new.state is distinct from old.state or new.name is distinct from old.name then
      new.revision := greatest(new.revision, old.revision + 1);
      new.updated_at := now();
    end if;
  end if;
  return new;
end $$;
revoke all on function demoon.sync_player_gold() from public, anon, authenticated;
create trigger sync_player_gold before insert or update on demoon.players
for each row execute function demoon.sync_player_gold();

commit;
