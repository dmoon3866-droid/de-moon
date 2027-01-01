-- Visiting a friend also returns where they live and what they wear.
create or replace function public.dm_visit(p_secret text, p_friend uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p demoon.players := demoon.me(p_secret); o demoon.players;
begin
  if p.id is null or not demoon.friends(p.id, p_friend) then return '{"error":"You can only visit friends"}'; end if;
  select * into o from demoon.players where id = p_friend;
  return jsonb_build_object('name', o.name, 'owned', o.state->'owned', 'look', o.state->'look',
    'home', o.state->'home', 'outfit', o.state->'outfit');
end $$;
