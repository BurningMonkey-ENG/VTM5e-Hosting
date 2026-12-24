-- Players cannot hand in a character above the creation limits in docs/character-rules.md.
-- src/character/creation.ts shows the same limits on the sheet. Change both together.

-- What the Storyteller last approved, so an experienced character can return to its table.
alter table public.characters add column approved_traits jsonb, add column approved_in uuid;

-- Reads a number the way parseTraits in src/character/sheet.ts does.
create function private.dots(p_value jsonb, p_min integer, p_max integer) returns integer
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p_value) = 'number'
    then least(p_max, greatest(p_min, trunc((p_value #>> '{}')::numeric)))::integer
    else p_min end;
$$;

create function private.entries(p_list jsonb) returns setof jsonb
language sql immutable set search_path = '' as $$
  select entry from jsonb_array_elements(
    case when jsonb_typeof(p_list) = 'array' then p_list else '[]' end
  ) with ordinality as list (entry, position)
  where position <= 40;
$$;

create function private.within_creation_limits(p_traits jsonb) returns boolean
language sql immutable set search_path = '' as $$
  with attributes as (
    select private.dots(p_traits -> 'attributes' -> name, 1, 5) as dots
    from unnest(array[
      'strength', 'dexterity', 'stamina', 'charisma', 'manipulation', 'composure',
      'intelligence', 'wits', 'resolve'
    ]) as name
  ), skills as (
    select private.dots(p_traits -> 'skills' -> name -> 'dots', 0, 5) as dots
    from unnest(array[
      'athletics', 'brawl', 'craft', 'drive', 'firearms', 'larceny', 'melee', 'stealth', 'survival',
      'animalKen', 'etiquette', 'insight', 'intimidation', 'leadership', 'performance', 'persuasion',
      'streetwise', 'subterfuge', 'academics', 'awareness', 'finance', 'investigation', 'medicine',
      'occult', 'politics', 'science', 'technology'
    ]) as name
  ), skill_counts as (
    select
      count(*) filter (where dots >= 1) as one, count(*) filter (where dots >= 2) as two,
      count(*) filter (where dots >= 3) as three, count(*) filter (where dots >= 4) as four,
      count(*) filter (where dots >= 5) as five
    from skills
  ), disciplines as (
    select private.dots(entry -> 'dots', 0, 5) as dots
    from private.entries(p_traits -> 'disciplines') as entry
  )
  select
    (select count(*) filter (where dots >= 2) <= 8 and count(*) filter (where dots >= 3) <= 4
        and count(*) filter (where dots >= 4) <= 1 and count(*) filter (where dots >= 5) = 0
      from attributes)
    and (select five = 0 and (
        (one <= 19 and two <= 9 and three <= 1 and four = 0)     -- Jack of all trades
        or (one <= 15 and two <= 8 and three <= 3 and four = 0)  -- Balanced
        or (one <= 10 and two <= 7 and three <= 4 and four <= 1) -- Specialist
      ) from skill_counts)
    and (select coalesce(sum(dots), 0) <= 4 and coalesce(max(dots), 0) <= 3 from disciplines)
    and (select coalesce(sum(private.dots(entry -> 'dots', 0, 5)), 0) <= 10
      from private.entries(p_traits -> 'advantages') as entry
      where entry ->> 'kind' is distinct from 'flaw')
    and private.dots(p_traits -> 'bloodPotency', 0, 10) <= 1;
$$;

create or replace function private.guard_character() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Only the Storyteller changes dots after approval. The server (no auth.uid()) is trusted.
  if old.status = 'approved'
    and new.traits is distinct from old.traits
    and auth.uid() is not null
    and not private.is_storyteller(old.chronicle_id)
  then
    raise exception 'dots_locked' using errcode = 'P0001';
  end if;

  -- Checked when a character is handed in, and on dots changed while it waits for approval.
  if new.status = 'pending'
    and (old.status = 'draft' or new.traits is distinct from old.traits)
    and auth.uid() is not null
    and not private.is_storyteller(new.chronicle_id)
    and not (new.traits is not distinct from old.approved_traits and new.chronicle_id = old.approved_in)
    and not private.within_creation_limits(new.traits)
  then
    raise exception 'over_creation_limits' using errcode = 'P0001';
  end if;

  if old.status = 'approved' and new.status <> 'approved' then
    new.approved_traits := old.traits;
    new.approved_in := old.chronicle_id;
  end if;
  new.version := old.version + 1;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function private.dots(jsonb, integer, integer), private.entries(jsonb),
  private.within_creation_limits(jsonb) from public;
