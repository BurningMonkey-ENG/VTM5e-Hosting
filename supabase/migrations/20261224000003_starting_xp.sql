-- Clan, generation, age and predator type decide a new character's free dots and starting XP.
-- src/character/origins.ts and creation.ts hold the same tables and sums. Change them together.

create function private.clan_disciplines(p_clan text) returns text[]
language sql immutable set search_path = '' as $$
  select case p_clan
    when 'Banu Haqim' then '{blood sorcery,celerity,obfuscate}'
    when 'Brujah' then '{celerity,potence,presence}'
    when 'Caitiff' then '{animalism,auspex,blood sorcery,celerity,dominate,fortitude,obfuscate,oblivion,potence,presence,protean,thin-blood alchemy}'
    when 'Gangrel' then '{animalism,fortitude,protean}'
    when 'Hecata' then '{auspex,fortitude,oblivion}'
    when 'Lasombra' then '{dominate,oblivion,potence}'
    when 'Malkavian' then '{auspex,dominate,obfuscate}'
    when 'Ministry' then '{obfuscate,presence,protean}'
    when 'Nosferatu' then '{animalism,obfuscate,potence}'
    when 'Ravnos' then '{animalism,obfuscate,presence}'
    when 'Salubri' then '{auspex,dominate,fortitude}'
    when 'Thin-blood' then '{thin-blood alchemy}'
    when 'Toreador' then '{auspex,celerity,presence}'
    when 'Tremere' then '{auspex,blood sorcery,dominate}'
    when 'Tzimisce' then '{animalism,dominate,protean}'
    when 'Ventrue' then '{dominate,fortitude,presence}'
    else '{}'
  end::text[];
$$;

-- The free Discipline dot, merit dots and Blood Potency of a predator type.
create function private.predator_type(p_name text)
returns table (disciplines text[], advantages integer, blood_potency integer)
language sql immutable set search_path = '' as $$
  select t.disciplines::text[], t.advantages, t.blood_potency from (values
    ('Alleycat', '{celerity,potence}', 3, 0),
    ('Bagger', '{blood sorcery,oblivion,obfuscate}', 3, 0),
    ('Blood Leech', '{celerity,protean}', 0, 1),
    ('Cleaver', '{animalism,dominate}', 2, 0),
    ('Consensualist', '{auspex,fortitude}', 0, 0),
    ('Extortionist', '{dominate,potence}', 3, 0),
    ('Farmer', '{animalism,protean}', 0, 0),
    ('Graverobber', '{fortitude,oblivion}', 4, 0),
    ('Grim Reaper', '{auspex,oblivion}', 1, 0),
    ('Osiris', '{blood sorcery,presence}', 3, 0),
    ('Sandman', '{auspex,obfuscate}', 1, 0),
    ('Scene Queen', '{dominate,potence}', 2, 0),
    ('Siren', '{fortitude,presence}', 2, 0),
    ('Trapdoor', '{obfuscate,protean}', 2, 0)
  ) as t (name, disciplines, advantages, blood_potency)
  where t.name = p_name;
$$;

-- Reads text the way parseStory does.
create function private.story_text(p_story jsonb, p_key text) returns text
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p_story -> p_key) = 'string' then p_story ->> p_key else '' end;
$$;

-- The choices that decide free dots.
create function private.origin(p_story jsonb) returns text[]
language sql immutable set search_path = '' as $$
  select array[
    private.story_text(p_story, 'clan'), private.story_text(p_story, 'generation'),
    private.story_text(p_story, 'age'), private.story_text(p_story, 'predatorType')
  ];
$$;

create function private.sheet_text(p_value jsonb) returns text
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p_value) = 'string' then p_value #>> '{}' else '' end;
$$;

-- The name of a Discipline in lower case, without the spaces that JavaScript's trim() drops.
create function private.discipline_name(p_entry jsonb) returns text
language sql immutable set search_path = '' as $$
  select lower(btrim(
    private.sheet_text(p_entry -> 'name'),
    E' \t\n\u000b\f\r\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff'
  ));
$$;

-- The cheapest price of raising traits from their free ratings: the highest takes the highest.
create function private.upgrade_cost(p_dots integer[], p_free integer[], p_price integer) returns integer
language sql immutable set search_path = '' as $$
  select coalesce(sum(greatest(0, dots * (dots + 1) - free * (free + 1)) / 2 * p_price), 0)::integer
  from (
    select dots, coalesce(p_free[row_number() over (order by dots desc)], 0) as free
    from unnest(p_dots) as dots
  ) as pairs;
$$;

-- Tries every place for the free clan dots and the predator type's dot, and returns the lowest price.
create function private.discipline_cost(p_traits jsonb, p_clan text, p_predator text) returns integer
language sql immutable set search_path = '' as $$
  with entries as (
    select
      position,
      private.dots(entry -> 'dots', 0, 5) as dots,
      private.discipline_name(entry) = any (private.clan_disciplines(p_clan)) as in_clan,
      private.discipline_name(entry) = any (
        select unnest(disciplines) from private.predator_type(p_predator)
        except select 'blood sorcery' where p_clan not in ('Banu Haqim', 'Tremere')
        except select 'oblivion' where p_predator = 'Bagger' and p_clan <> 'Hecata'
      ) as predator
    from private.entries(p_traits -> 'disciplines') with ordinality as list (entry, position)
  ), spreads as (
    select '{1}'::integer[] as free where p_clan = 'Thin-blood'
    union all select free from (values ('{2,1}'::integer[]), ('{1,1,1}'::integer[])) as t (free)
    where p_clan <> 'Thin-blood'
  ), plans as (
    -- The predator type's dot goes to one target, which can take any share of the free clan dots.
    select free, target, share
    from spreads cross join generate_series(1, 4) as share
      cross join (select 0 as target union all select position from entries where predator) as targets
  ), ranked as (
    -- Of the other clan Disciplines, the highest rating takes the most free dots.
    select
      free, target, share, dots, in_clan, position = target as is_target,
      row_number() over (partition by free, target, share, in_clan and position <> target order by dots desc) as place,
      exists (select 1 from entries as e where e.position = target and e.in_clan) as target_in_clan
    from plans cross join entries
  ), rated as (
    select
      free, target, share, dots,
      case when not in_clan then 7 when p_clan = 'Caitiff' then 6 else 5 end as price,
      least(dots, is_target::integer + case
        when not in_clan then 0
        when is_target then coalesce(free[share], 0)
        else coalesce(free[place + (target_in_clan and place >= share)::integer], 0)
      end) as base
    from ranked
  ), totals as (
    select sum((dots * (dots + 1) - base * (base + 1)) / 2 * price) as cost
    from rated group by free, target, share
  )
  select coalesce(min(cost), 0)::integer from totals;
$$;

create function private.starting_potency(p_story jsonb) returns integer
language sql immutable set search_path = '' as $$
  select case
    when private.story_text(p_story, 'clan') = 'Thin-blood' then 0
    when generation is null then 1
    when generation >= 14 then 0
    when generation >= 12 then 1
    else 2
  end + coalesce((select t.blood_potency from private.predator_type(private.story_text(p_story, 'predatorType')) as t), 0)
  from (
    select substring(private.story_text(p_story, 'generation') from '^(\d{1,2})(?!\d)')::integer as generation
  ) as g;
$$;

-- XP needed on top of the free dots.
create function private.creation_cost(p_traits jsonb, p_story jsonb) returns integer
language sql immutable set search_path = '' as $$
  with attributes as (
    select array_agg(private.dots(p_traits -> 'attributes' -> name, 1, 5)) as dots
    from unnest(array[
      'strength', 'dexterity', 'stamina', 'charisma', 'manipulation', 'composure',
      'intelligence', 'wits', 'resolve'
    ]) as name
  ), skills as (
    select array_agg(private.dots(p_traits -> 'skills' -> name -> 'dots', 0, 5)) as dots
    from unnest(array[
      'athletics', 'brawl', 'craft', 'drive', 'firearms', 'larceny', 'melee', 'stealth', 'survival',
      'animalKen', 'etiquette', 'insight', 'intimidation', 'leadership', 'performance', 'persuasion',
      'streetwise', 'subterfuge', 'academics', 'awareness', 'finance', 'investigation', 'medicine',
      'occult', 'politics', 'science', 'technology'
    ]) as name
  ), advantages as (
    select coalesce(sum(private.dots(entry -> 'dots', 0, 5)), 0)::integer as dots
    from private.entries(p_traits -> 'advantages') as entry
    where entry ->> 'kind' is distinct from 'flaw'
  ), origin as (
    select private.story_text(p_story, 'clan') as clan, private.story_text(p_story, 'age') as age,
      private.story_text(p_story, 'predatorType') as predator
  )
  select
    private.upgrade_cost(attributes.dots, '{4,3,3,3,2,2,2,2,1}', 5)
    + least(
      private.upgrade_cost(skills.dots, '{3,2,2,2,2,2,2,2,2,1,1,1,1,1,1,1,1,1,1}', 3), -- Jack of all trades
      private.upgrade_cost(skills.dots, '{3,3,3,2,2,2,2,2,1,1,1,1,1,1,1}', 3),         -- Balanced
      private.upgrade_cost(skills.dots, '{4,3,3,3,2,2,2,1,1,1}', 3)                    -- Specialist
    )
    + private.discipline_cost(p_traits, clan, predator)
    + private.upgrade_cost(
      array[private.dots(p_traits -> 'bloodPotency', 0, 10)], array[private.starting_potency(p_story)], 10
    )
    + 3 * greatest(0, advantages.dots - 7
      - case when age = 'ancilla' then 2 else 0 end
      - case when clan = 'Thin-blood' then 3 else 0 end
      - coalesce((select t.advantages from private.predator_type(predator) as t), 0))
  from attributes, skills, advantages, origin;
$$;

drop function private.within_creation_limits(jsonb);
create function private.within_creation_limits(p_traits jsonb, p_story jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  v_clan text := private.story_text(p_story, 'clan');
  v_age text := private.story_text(p_story, 'age');
  v_generation integer := substring(private.story_text(p_story, 'generation') from '^(\d{1,2})(?!\d)')::integer;
begin
  if v_generation not between 10 and 16 then return false; end if;
  if v_clan = 'Ventrue' and private.story_text(p_story, 'predatorType') in ('Bagger', 'Farmer') then return false; end if;
  if v_clan = 'Thin-blood' then
    if v_generation < 14 or v_age in ('neonate', 'ancilla') then return false; end if;
  elsif v_age = 'ancilla' then
    if v_generation is null or v_generation > 11 then return false; end if;
  elsif v_age = 'neonate' then
    if v_generation is null or v_generation not in (12, 13) then return false; end if;
  elsif v_generation < 12 then
    return false;
  end if;

  if private.story_text(p_story, 'predatorType') = 'Farmer' and private.dots(p_traits -> 'bloodPotency', 0, 10) >= 3 then
    return false;
  end if;

  -- Disciplines need a clan.
  if private.clan_disciplines(v_clan) = '{}' and exists (
    select 1 from private.entries(p_traits -> 'disciplines') as entry
    where private.dots(entry -> 'dots', 0, 5) > 0
  ) then
    return false;
  end if;

  -- Listed twice, a Discipline would get free dots twice.
  if exists (
    select 1 from private.entries(p_traits -> 'disciplines') as entry
    where private.discipline_name(entry) <> ''
    group by private.discipline_name(entry) having count(*) > 1
  ) then
    return false;
  end if;

  return private.creation_cost(p_traits, p_story)
    <= case v_age when 'neonate' then 15 when 'ancilla' then 35 else 0 end;
end;
$$;

create or replace function private.guard_character() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_dots_changed boolean := new.traits is distinct from old.traits
    or private.origin(new.story) is distinct from private.origin(old.story);
begin
  -- Only the Storyteller changes dots, or what gave them, after approval. The server (no auth.uid()) is trusted.
  if old.status = 'approved'
    and v_dots_changed
    and auth.uid() is not null
    and not private.is_storyteller(old.chronicle_id)
  then
    raise exception 'dots_locked' using errcode = 'P0001';
  end if;

  -- Checked when a character is handed in, and on dots changed while it waits for approval.
  if new.status = 'pending'
    and (old.status = 'draft' or v_dots_changed)
    and auth.uid() is not null
    and not private.is_storyteller(new.chronicle_id)
    and not (new.traits is not distinct from old.approved_traits and new.chronicle_id = old.approved_in)
    and not private.within_creation_limits(new.traits, new.story)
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

revoke all on function private.clan_disciplines(text), private.predator_type(text),
  private.story_text(jsonb, text), private.origin(jsonb), private.sheet_text(jsonb),
  private.discipline_name(jsonb), private.starting_potency(jsonb),
  private.upgrade_cost(integer[], integer[], integer), private.discipline_cost(jsonb, text, text),
  private.creation_cost(jsonb, jsonb), private.within_creation_limits(jsonb, jsonb) from public;
