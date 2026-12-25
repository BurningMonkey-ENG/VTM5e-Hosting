-- XP for approved characters. The Storyteller awards it, the player spends it on dots, and every award and
-- spend stays in a log. Dots still change only here or through the Storyteller.
-- src/character/xp.ts shows the same prices and limits on the sheet. Change them together.

-- What was left of the starting XP, and of XP from earlier play, when the character was approved.
-- Null until the first approval. Awards and spends since then are in xp_log.
alter table public.characters add column xp_saved integer;

-- When true, a player's spend waits until the Storyteller accepts it.
alter table public.chronicles add column approve_spends boolean not null default false;
grant update (approve_spends) on public.chronicles to authenticated;

create table public.xp_log (
  id bigint generated always as identity primary key,
  character_id uuid not null references public.characters (id) on delete cascade,
  kind text not null check (kind in ('award', 'spend')),
  amount integer not null check (amount > 0),
  -- Why it was awarded. Empty for a spend.
  reason text not null default '' check (char_length(reason) <= 200),
  -- What was bought: kind, key, from, to and text. Null for an award.
  item jsonb,
  status text not null default 'applied' check (status in ('applied', 'pending', 'declined', 'undone')),
  created_at timestamptz not null default now(),
  constraint item_with_spend check ((item is null) = (kind = 'award'))
);
create index xp_log_character_idx on public.xp_log (character_id, id desc);
alter table public.xp_log enable row level security;
revoke all on public.xp_log from anon, authenticated;
grant all on public.xp_log to service_role;
grant select on public.xp_log to authenticated;

-- Whoever sees the sheet: the player and the Storyteller. The rules of characters apply inside.
create policy "Read with the character" on public.xp_log for select to authenticated
  using (exists (select 1 from public.characters where id = character_id));

-- Sums ----------------------------------------------------------------------------

create function private.starting_xp(p_story jsonb) returns integer
language sql immutable set search_path = '' as $$
  select case private.story_text(p_story, 'age') when 'neonate' then 15 when 'ancilla' then 35 else 0 end
    + private.dots(p_story -> 'extraXp', 0, 500);
$$;

create function private.xp_left(p_character uuid) returns integer
language sql stable set search_path = '' as $$
  select coalesce(c.xp_saved, 0) + coalesce((
    select sum(case when kind = 'award' then amount else -amount end)
    from public.xp_log where character_id = c.id and status in ('applied', 'pending')
  ), 0)::integer
  from public.characters as c where c.id = p_character;
$$;

-- The highest Blood Potency that a generation can buy.
create function private.potency_cap(p_story jsonb) returns integer
language sql immutable set search_path = '' as $$
  select least(
    case
      when private.story_text(p_story, 'clan') = 'Thin-blood' or generation >= 14 then 0
      when generation >= 12 then 3
      when generation >= 10 then 4
      when generation is not null then least(10, 14 - generation)
      else 10
    end,
    case when private.story_text(p_story, 'predatorType') = 'Farmer' then 2 else 10 end
  )
  from (
    select substring(private.story_text(p_story, 'generation') from '^(\d{1,2})(?!\d)')::integer as generation
  ) as g;
$$;

-- Changes to a sheet ----------------------------------------------------------------

create function private.json_object_or_empty(p_value jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p_value) = 'object' then p_value else '{}' end;
$$;
create function private.json_list_or_empty(p_value jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p_value) = 'array' then p_value else '[]' end;
$$;

-- The place of a Discipline, merit or background with this name and rating, from 0. Null when there is none.
create function private.xp_place(p_traits jsonb, p_kind text, p_key text, p_dots integer) returns integer
language sql immutable set search_path = '' as $$
  select (position - 1)::integer
  from private.entries(p_traits -> case p_kind when 'discipline' then 'disciplines' else 'advantages' end)
    with ordinality as list (entry, position)
  where (p_dots is null or private.dots(entry -> 'dots', 0, 5) = p_dots)
    and case p_kind
      when 'discipline' then private.discipline_name(entry) = lower(p_key)
      else btrim(private.sheet_text(entry -> 'name')) = p_key
        and coalesce(nullif(private.sheet_text(entry -> 'kind'), ''), 'merit') = p_kind
    end
  order by position limit 1;
$$;

-- The line that a power or ritual gets on the sheet.
create function private.xp_line(p_item jsonb) returns text
language sql immutable set search_path = '' as $$
  select case p_item ->> 'kind' when 'ritual' then (p_item ->> 'text') || ', level ' || (p_item ->> 'to') else p_item ->> 'text' end;
$$;

-- Adds a part to a list kept as text, unless it gets too long for the sheet.
create function private.text_with(p_text text, p_part text, p_separator text, p_max integer) returns text
language plpgsql immutable set search_path = '' as $$
declare
  v_text text := concat_ws(p_separator, nullif(btrim(p_text), ''), nullif(p_part, ''));
begin
  if char_length(v_text) > p_max then raise exception 'xp_no_room'; end if;
  return v_text;
end;
$$;

-- Takes the first such part out again. Text without it stays as it is.
create function private.text_without(p_text text, p_part text, p_separator text) returns text
language sql immutable set search_path = '' as $$
  with parts as (
    select part, place, btrim(part) = p_part as match
    from string_to_table(p_text, p_separator) with ordinality as list (part, place)
  )
  select coalesce(btrim(string_agg(part, p_separator order by place)), '') from parts
  where p_part = '' or place is distinct from (select min(place) from parts where match);
$$;

-- Checks one purchase against a sheet. Gives its price, the item for the log and the sheet with it.
create function private.xp_buy(p_traits jsonb, p_story jsonb, p_item jsonb, out cost integer, out item jsonb, out traits jsonb)
language plpgsql immutable set search_path = '' as $$
declare
  v_kind text := private.sheet_text(p_item -> 'kind');
  v_key text := btrim(private.sheet_text(p_item -> 'key'));
  v_text text := btrim(private.sheet_text(p_item -> 'text'));
  v_from integer := private.dots(p_item -> 'from', 0, 10);
  v_to integer := private.dots(p_item -> 'to', 0, 10);
  v_clan text := private.story_text(p_story, 'clan');
  v_clan_list text[] := private.clan_disciplines(v_clan);
  v_now integer;
  v_place integer;
  v_entry jsonb;
begin
  if char_length(v_key) > 120 or char_length(v_text) > 120 or v_key || v_text ~ '[[:cntrl:]]' then
    raise exception 'xp_refused';
  end if;

  if v_kind = 'attribute' then
    if v_key <> all (array[
      'strength', 'dexterity', 'stamina', 'charisma', 'manipulation', 'composure', 'intelligence', 'wits', 'resolve'
    ]) then raise exception 'xp_refused'; end if;
    v_text := '';
    v_now := private.dots(p_traits -> 'attributes' -> v_key, 1, 5);
    cost := 5 * v_to;
    traits := p_traits || jsonb_build_object(
      'attributes', private.json_object_or_empty(p_traits -> 'attributes') || jsonb_build_object(v_key, v_to)
    );

  elsif v_kind in ('skill', 'specialty') then
    if v_key <> all (array[
      'athletics', 'brawl', 'craft', 'drive', 'firearms', 'larceny', 'melee', 'stealth', 'survival',
      'animalKen', 'etiquette', 'insight', 'intimidation', 'leadership', 'performance', 'persuasion',
      'streetwise', 'subterfuge', 'academics', 'awareness', 'finance', 'investigation', 'medicine',
      'occult', 'politics', 'science', 'technology'
    ]) then raise exception 'xp_refused'; end if;
    -- Specialties are kept as one text with commas.
    if position(',' in v_text) > 0 then raise exception 'xp_one_specialty'; end if;
    v_entry := private.json_object_or_empty(p_traits -> 'skills' -> v_key);
    v_now := private.dots(v_entry -> 'dots', 0, 5);
    if v_kind = 'skill' then
      cost := 3 * v_to;
      -- These four give a specialty with their first dot.
      if v_to <> 1 or v_key not in ('academics', 'craft', 'performance', 'science') then v_text := ''; end if;
      v_entry := v_entry || jsonb_build_object('dots', v_to);
    else
      if v_text = '' or v_now < 1 then raise exception 'xp_refused'; end if;
      cost := 3;
      v_from := 0;
      v_to := 0;
    end if;
    v_entry := v_entry || jsonb_build_object(
      'specialties', private.text_with(private.sheet_text(v_entry -> 'specialties'), v_text, ', ', 120)
    );
    traits := p_traits || jsonb_build_object(
      'skills', private.json_object_or_empty(p_traits -> 'skills') || jsonb_build_object(v_key, v_entry)
    );

  elsif v_kind in ('discipline', 'ritual') then
    v_place := private.xp_place(p_traits, 'discipline', v_key, null);
    v_entry := p_traits -> 'disciplines' -> v_place;
    v_now := private.dots(v_entry -> 'dots', 0, 5);
    if v_kind = 'ritual' then
      if v_text = '' or v_to < 1 or v_to > v_now or lower(v_key) not in ('blood sorcery', 'oblivion', 'thin-blood alchemy') then
        raise exception 'xp_refused';
      end if;
      cost := 3 * v_to;
      v_from := 0;
    else
      if v_clan_list = '{}' then raise exception 'xp_no_clan'; end if;
      -- A new one is an official Discipline. Thin-bloods learn only their alchemy, and nobody else learns that.
      if v_place is null and lower(v_key) <> all (v_clan_list) and (
        v_clan = 'Thin-blood' or lower(v_key) = 'thin-blood alchemy'
        or lower(v_key) <> all (private.clan_disciplines('Caitiff'))
      ) then
        raise exception 'xp_refused';
      end if;
      cost := v_to * case when lower(v_key) <> all (v_clan_list) then 7 when v_clan = 'Caitiff' then 6 else 5 end;
    end if;
    v_entry := coalesce(v_entry, jsonb_build_object('name', v_key));
    v_entry := v_entry || jsonb_build_object(
      'dots', case v_kind when 'ritual' then v_now else v_to end,
      'powers', private.text_with(
        private.sheet_text(v_entry -> 'powers'),
        private.xp_line(jsonb_build_object('kind', v_kind, 'to', v_to, 'text', v_text)), E'\n', 600
      )
    );

  elsif v_kind in ('merit', 'background') then
    v_text := '';
    if v_key = '' or v_to > 5 or v_to <= v_from then raise exception 'xp_refused'; end if;
    if v_from > 0 then
      v_place := private.xp_place(p_traits, v_kind, v_key, v_from);
      if v_place is null then raise exception 'xp_outdated'; end if;
      v_entry := (p_traits -> 'advantages' -> v_place) || jsonb_build_object('dots', v_to);
    else
      v_entry := jsonb_build_object('name', v_key, 'kind', v_kind, 'dots', v_to, 'dice', 0, 'when', '');
    end if;
    cost := 3 * (v_to - v_from);

  elsif v_kind = 'bloodPotency' then
    v_key := '';
    v_text := '';
    v_now := private.dots(p_traits -> 'bloodPotency', 0, 10);
    if v_to > private.potency_cap(p_story) then raise exception 'xp_refused'; end if;
    cost := 10 * v_to;
    traits := p_traits || jsonb_build_object('bloodPotency', v_to);

  else
    raise exception 'xp_refused';
  end if;

  -- One dot at a time, on top of what the sheet has now.
  if v_kind in ('attribute', 'skill', 'discipline', 'bloodPotency') then
    if v_from <> v_now or v_to <> v_now + 1 then raise exception 'xp_outdated'; end if;
    if v_kind <> 'bloodPotency' and v_to > 5 then raise exception 'xp_refused'; end if;
  end if;

  if traits is null then
    declare
      v_list text := case when v_kind in ('discipline', 'ritual') then 'disciplines' else 'advantages' end;
      v_entries jsonb := private.json_list_or_empty(p_traits -> v_list);
    begin
      if v_place is null and jsonb_array_length(v_entries) >= 40 then raise exception 'xp_no_room'; end if;
      traits := p_traits || jsonb_build_object(v_list, case
        when v_place is null then v_entries || jsonb_build_array(v_entry)
        else jsonb_set(v_entries, array[v_place::text], v_entry)
      end);
    end;
  end if;
  item := jsonb_build_object('kind', v_kind, 'key', v_key, 'from', v_from, 'to', v_to, 'text', v_text);
end;
$$;

-- The sheet without something that was bought. Refuses when the rating is no longer what the purchase made it.
create function private.xp_unbuy(p_traits jsonb, p_item jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  v_kind text := p_item ->> 'kind';
  v_key text := p_item ->> 'key';
  v_text text := p_item ->> 'text';
  v_from integer := (p_item ->> 'from')::integer;
  v_to integer := (p_item ->> 'to')::integer;
  v_list text;
  v_place integer;
  v_entry jsonb;
  v_powers text;
begin
  if v_kind = 'attribute' then
    if private.dots(p_traits -> 'attributes' -> v_key, 1, 5) <> v_to then raise exception 'xp_undo_outdated'; end if;
    return jsonb_set(p_traits, array['attributes', v_key], to_jsonb(v_from));
  elsif v_kind = 'bloodPotency' then
    if private.dots(p_traits -> 'bloodPotency', 0, 10) <> v_to then raise exception 'xp_undo_outdated'; end if;
    return jsonb_set(p_traits, '{bloodPotency}', to_jsonb(v_from));
  elsif v_kind in ('skill', 'specialty') then
    v_entry := private.json_object_or_empty(p_traits -> 'skills' -> v_key);
    if v_kind = 'skill' then
      if private.dots(v_entry -> 'dots', 0, 5) <> v_to then raise exception 'xp_undo_outdated'; end if;
      v_entry := v_entry || jsonb_build_object('dots', v_from);
    end if;
    v_entry := v_entry || jsonb_build_object(
      'specialties', case
        when v_kind = 'skill' and v_from = 0 then '' -- A skill without dots has none.
        else private.text_without(private.sheet_text(v_entry -> 'specialties'), v_text, ',')
      end
    );
    return jsonb_set(p_traits, array['skills', v_key], v_entry);
  end if;

  v_list := case when v_kind in ('discipline', 'ritual') then 'disciplines' else 'advantages' end;
  v_place := private.xp_place(
    p_traits, case v_kind when 'ritual' then 'discipline' else v_kind end, v_key, case when v_kind <> 'ritual' then v_to end
  );
  if v_place is null then raise exception 'xp_undo_outdated'; end if;
  v_entry := p_traits -> v_list -> v_place;
  if v_list = 'disciplines' then
    v_powers := private.text_without(private.sheet_text(v_entry -> 'powers'), private.xp_line(p_item), E'\n');
    v_entry := v_entry || jsonb_build_object('powers', v_powers);
  end if;
  if v_kind <> 'ritual' then
    if v_from = 0 and coalesce(v_powers, '') = '' then return p_traits #- array[v_list, v_place::text]; end if;
    v_entry := v_entry || jsonb_build_object('dots', v_from);
  end if;
  return jsonb_set(p_traits, array[v_list, v_place::text], v_entry);
end;
$$;

-- Approval ---------------------------------------------------------------------------

create or replace function private.guard_character() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_dots_changed boolean := new.traits is distinct from old.traits
    or private.origin(new.story) is distinct from private.origin(old.story);
  v_as_approved boolean := new.traits is not distinct from old.approved_traits
    and private.origin(new.story) is not distinct from private.origin(old.approved_story)
    and new.chronicle_id is not distinct from old.approved_in;
begin
  -- Only the Storyteller changes dots, or what gave them, after approval. The server (no auth.uid()) is trusted.
  -- Spending XP says so through a setting, which only functions in this schema write.
  if old.status = 'approved'
    and v_dots_changed
    and auth.uid() is not null
    and not private.is_storyteller(old.chronicle_id)
    and current_setting('private.xp_change', true) is distinct from old.id::text
  then
    raise exception 'dots_locked' using errcode = 'P0001';
  end if;

  -- Checked when a character is handed in, and on dots changed while it waits for approval.
  if new.status = 'pending'
    and (old.status = 'draft' or v_dots_changed)
    and auth.uid() is not null
    and not private.is_storyteller(new.chronicle_id)
    and not v_as_approved
    and not private.within_creation_limits(new.traits, new.story)
  then
    raise exception 'over_creation_limits' using errcode = 'P0001';
  end if;

  if old.status = 'approved' and new.status <> 'approved' then
    new.approved_traits := old.traits;
    new.approved_story := old.story;
    new.approved_in := old.chronicle_id;
    delete from public.xp_log where character_id = old.id and status = 'pending';
  elsif old.status <> 'approved' and new.status = 'approved' then
    -- One that comes back as it was goes on with its XP. Any other starts over with what its sheet leaves.
    if new.xp_saved is null or not v_as_approved then
      new.xp_saved := greatest(0, private.starting_xp(new.story) - private.creation_cost(new.traits, new.story));
      delete from public.xp_log where character_id = old.id;
    end if;
  elsif new.status = 'approved' and private.starting_xp(new.story) <> private.starting_xp(old.story) then
    new.xp_saved := greatest(0, new.xp_saved + private.starting_xp(new.story) - private.starting_xp(old.story));
  end if;
  new.version := old.version + 1;
  new.updated_at := now();
  return new;
end;
$$;

-- The Storyteller's copy of a character that was taken back has its XP too.
create function private.copy_xp() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.characters set xp_saved = (select xp_saved from public.characters where id = new.copy_of)
  where id = new.id;
  insert into public.xp_log (character_id, kind, amount, reason, item, status, created_at)
  select new.id, kind, amount, reason, item, status, created_at
  from public.xp_log where character_id = new.copy_of order by id;
  return null;
end;
$$;
create trigger copy_xp after insert on public.characters
  for each row when (new.copy_of is not null) execute function private.copy_xp();

-- Without the trigger, so a sheet that is open somewhere does not count as changed.
alter table public.characters disable trigger guard_character;
update public.characters
set xp_saved = greatest(0, private.starting_xp(story) - private.creation_cost(traits, story))
where status = 'approved';
alter table public.characters enable trigger guard_character;

-- Actions for signed-in users ------------------------------------------------------------

create function private.set_bought_traits(p_character uuid, p_traits jsonb) returns void
language plpgsql set search_path = '' as $$
begin
  perform set_config('private.xp_change', p_character::text, true);
  update public.characters set traits = p_traits where id = p_character;
  perform set_config('private.xp_change', '', true);
end;
$$;

-- Nothing for a character that the person does not see.
create function public.xp_balance(p_character uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select private.xp_left(id) from public.characters
  where id = p_character and (owner_id = auth.uid() or private.is_storyteller(chronicle_id));
$$;

create function public.award_xp(p_characters uuid[], p_amount integer, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if p_amount is null or p_amount not between 1 and 500 or char_length(v_reason) not between 1 and 200 then
    raise exception 'xp_bad_award';
  end if;
  if not private.is_plain(v_reason) then raise exception 'text_not_plain'; end if;
  if coalesce(cardinality(p_characters), 0) = 0 or exists (
    select 1 from unnest(p_characters) as wanted
    where not exists (
      select 1 from public.characters
      where id = wanted and status = 'approved' and private.is_storyteller(chronicle_id)
    )
  ) then
    raise exception 'not_allowed';
  end if;
  insert into public.xp_log (character_id, kind, amount, reason)
  select distinct wanted, 'award', p_amount, v_reason from unnest(p_characters) as wanted;
end;
$$;

-- p_cost is the price that the person agreed to.
create function public.spend_xp(p_character uuid, p_item jsonb, p_cost integer) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_character public.characters;
  v_storyteller boolean;
  v_buy record;
  v_waits boolean;
begin
  -- The lock makes two spends take turns, so they cannot use the same XP.
  select * into v_character from public.characters where id = p_character for update;
  v_storyteller := private.is_storyteller(v_character.chronicle_id);
  if v_character.id is null or v_character.status <> 'approved'
    or not (v_storyteller or v_character.owner_id is not distinct from auth.uid())
  then
    raise exception 'not_allowed';
  end if;
  select * into v_buy from private.xp_buy(v_character.traits, v_character.story, p_item);
  -- Also for a spend that waits, which does not reach the sheet yet.
  if not private.is_plain(concat_ws(' ', v_buy.item ->> 'key', v_buy.item ->> 'text')) then raise exception 'text_not_plain'; end if;
  if v_buy.cost is distinct from p_cost then raise exception 'xp_outdated'; end if;
  if v_buy.cost > private.xp_left(p_character) then raise exception 'xp_not_enough'; end if;
  if v_buy.item ->> 'kind' not in ('specialty', 'ritual') and exists (
    select 1 from public.xp_log as e
    where e.character_id = p_character and e.status = 'pending'
      and e.item ->> 'kind' = v_buy.item ->> 'kind' and lower(e.item ->> 'key') = lower(v_buy.item ->> 'key')
  ) then
    raise exception 'xp_waiting';
  end if;

  v_waits := not v_storyteller
    and (select approve_spends from public.chronicles where id = v_character.chronicle_id);
  insert into public.xp_log (character_id, kind, amount, item, status)
  values (p_character, 'spend', v_buy.cost, v_buy.item, case when v_waits then 'pending' else 'applied' end);
  if not v_waits then perform private.set_bought_traits(p_character, v_buy.traits); end if;
end;
$$;

-- The Storyteller accepts or declines a spend that waits. The player can only take it back.
create function public.settle_xp(p_entry bigint, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_character public.characters;
  v_entry public.xp_log;
  v_storyteller boolean;
  v_buy record;
begin
  select * into v_character from public.characters
  where id = (select character_id from public.xp_log where id = p_entry) for update;
  v_storyteller := private.is_storyteller(v_character.chronicle_id);
  if v_character.id is null
    or not (v_storyteller or (not p_accept and v_character.owner_id is not distinct from auth.uid()))
  then
    raise exception 'not_allowed';
  end if;
  select * into v_entry from public.xp_log where id = p_entry and status = 'pending';
  if not found then raise exception 'xp_settled'; end if;
  if p_accept then
    select * into v_buy from private.xp_buy(v_character.traits, v_character.story, v_entry.item);
    if v_buy.cost <> v_entry.amount then raise exception 'xp_outdated'; end if;
    perform private.set_bought_traits(v_character.id, v_buy.traits);
  end if;
  update public.xp_log set status = case when p_accept then 'applied' else 'declined' end where id = p_entry;
end;
$$;

-- The Storyteller takes back an award, or a spend together with what it bought.
create function public.undo_xp(p_entry bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_character public.characters;
  v_entry public.xp_log;
begin
  select * into v_character from public.characters
  where id = (select character_id from public.xp_log where id = p_entry) for update;
  if v_character.id is null or v_character.status <> 'approved' or not private.is_storyteller(v_character.chronicle_id) then
    raise exception 'not_allowed';
  end if;
  select * into v_entry from public.xp_log where id = p_entry and status = 'applied';
  if not found then raise exception 'xp_settled'; end if;

  if v_entry.kind = 'award' then
    if private.xp_left(v_character.id) < v_entry.amount then raise exception 'xp_already_spent'; end if;
  else
    -- A dot goes only after what was bought on top of it.
    if v_entry.item ->> 'kind' not in ('specialty', 'ritual') and exists (
      select 1 from public.xp_log as e
      where e.character_id = v_character.id and e.id > p_entry and e.status = 'applied' and e.kind = 'spend'
        and lower(e.item ->> 'key') = lower(v_entry.item ->> 'key')
        and (e.item ->> 'kind' = v_entry.item ->> 'kind'
          or (v_entry.item ->> 'kind', e.item ->> 'kind') in (('skill', 'specialty'), ('discipline', 'ritual')))
    ) then
      raise exception 'xp_undo_later_first';
    end if;
    perform private.set_bought_traits(v_character.id, private.xp_unbuy(v_character.traits, v_entry.item));
  end if;
  update public.xp_log set status = 'undone' where id = p_entry;
end;
$$;

revoke all on function private.starting_xp(jsonb), private.xp_left(uuid), private.potency_cap(jsonb),
  private.json_object_or_empty(jsonb), private.json_list_or_empty(jsonb),
  private.xp_place(jsonb, text, text, integer), private.xp_line(jsonb),
  private.text_with(text, text, text, integer), private.text_without(text, text, text),
  private.xp_buy(jsonb, jsonb, jsonb), private.xp_unbuy(jsonb, jsonb), private.copy_xp(),
  private.set_bought_traits(uuid, jsonb) from public;
revoke all on function public.xp_balance(uuid), public.award_xp(uuid[], integer, text), public.spend_xp(uuid, jsonb, integer),
  public.settle_xp(bigint, boolean), public.undo_xp(bigint) from public, anon, authenticated;
grant execute on function public.xp_balance(uuid), public.award_xp(uuid[], integer, text), public.spend_xp(uuid, jsonb, integer),
  public.settle_xp(bigint, boolean), public.undo_xp(bigint) to authenticated;

-- Downloading account data -------------------------------------------------------------

-- As in 20261225000008_export_my_data.sql, with the XP of each character and the setting for spends.
-- The player sees the reasons of awards on the sheet too, so nothing in the log is private to the Storyteller.
create or replace function public.export_my_data() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'account', (
      select jsonb_build_object(
        'id', u.id, 'username', p.username, 'email', u.email, 'signedUpAt', u.created_at,
        'emailVerifiedAt', u.email_confirmed_at, 'lastLoginAt', u.last_sign_in_at,
        'deletionRequestedAt', (select requested_at from private.deletion_requests where user_id = u.id),
        'policyVersionSeen', (select version from public.policy_reads where user_id = u.id)
      )
      from auth.users as u join public.profiles as p on p.id = u.id where u.id = auth.uid()
    ),
    'openLogins', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'startedAt', created_at, 'lastUsedAt', updated_at, 'ipAddress', host(ip), 'browser', user_agent
      ) order by created_at), '[]')
      from auth.sessions where user_id = auth.uid()
    ),
    'loginHistory', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'at', created_at, 'action', payload ->> 'action', 'ipAddress', nullif(ip_address, '')
      ) order by created_at), '[]')
      from auth.audit_log_entries where payload ->> 'actor_id' = auth.uid()::text
    ),
    'characters', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'name', name, 'status', status, 'chronicleId', chronicle_id, 'tableId', table_id,
        'createdAt', created_at, 'updatedAt', updated_at, 'traits', traits, 'trackers', trackers, 'story', story,
        'storytellerHasNotes', private.others_have_notes(id),
        'xpSaved', xp_saved,
        'xpLog', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'at', e.created_at, 'kind', e.kind, 'amount', e.amount, 'reason', e.reason, 'item', e.item, 'status', e.status
          ) order by e.id), '[]')
          from public.xp_log as e where e.character_id = characters.id
        ),
        'lastApproved', case when approved_in is not null then jsonb_build_object(
          'chronicleId', approved_in, 'traits', approved_traits, 'story', approved_story
        ) end
      ) order by created_at, id), '[]')
      from public.characters where owner_id = auth.uid()
    ),
    -- With the name of the player's own character, because the Storyteller can change the copy.
    'keptCopies', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'characterId', mine.id, 'name', mine.name, 'chronicleId', copy.chronicle_id, 'keptSince', copy.created_at,
        'storytellerHasNotes', private.others_have_notes(copy.id)
      ) order by copy.created_at), '[]')
      from public.characters as copy join public.characters as mine on mine.id = copy.copy_of
      where mine.owner_id = auth.uid()
    ),
    'tablesJoined', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'chronicleId', c.id, 'chronicle', c.name, 'tableId', t.id, 'table', t.name, 'joinedAt', m.joined_at
      ) order by m.joined_at), '[]')
      from public.chronicle_members as m
      join public.chronicle_tables as t on t.id = m.table_id
      join public.chronicles as c on c.id = m.chronicle_id
      where m.user_id = auth.uid()
    ),
    'chroniclesRun', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'name', c.name, 'ruleset', c.ruleset, 'approveSpends', c.approve_spends, 'createdAt', c.created_at,
        'tables', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'id', t.id, 'name', t.name, 'createdAt', t.created_at,
            'inviteCode', (select code from public.chronicle_invites where table_id = t.id)
          ) order by t.created_at), '[]')
          from public.chronicle_tables as t where t.chronicle_id = c.id
        ),
        'myNotes', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'characterId', n.character_id, 'text', n.body, 'updatedAt', n.updated_at
          ) order by n.updated_at), '[]')
          from public.storyteller_notes as n where n.chronicle_id = c.id
        )
      ) order by c.created_at), '[]')
      from public.chronicles as c where c.storyteller_id = auth.uid()
    ),
    -- The number of a hidden difficulty is in another table, so `difficulty` is empty then.
    'rolls', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', id, 'at', created_at, 'chronicleId', chronicle_id, 'tableId', table_id, 'characterId', character_id,
        'characterName', character_name, 'pool', pool, 'roll', roll, 'difficulty', difficulty,
        'difficultyHidden', difficulty_hidden
      ) order by created_at, id), '[]')
      from public.rolls where roller_id = auth.uid()
    )
  );
$$;
