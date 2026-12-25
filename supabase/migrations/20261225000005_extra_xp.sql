-- XP that a character earned at the table before it was in the app adds to its starting XP.
-- The player fills it in, and the Storyteller accepts it by approving the character.
-- src/character/origins.ts and sheet.ts hold the same sum and maximum. Change them together.

create or replace function private.within_creation_limits(p_traits jsonb, p_story jsonb) returns boolean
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
    <= case v_age when 'neonate' then 15 when 'ancilla' then 35 else 0 end
      + private.dots(p_story -> 'extraXp', 0, 500);
end;
$$;

-- It locks with the other choices, because it decides how many dots fit.
create or replace function private.origin(p_story jsonb) returns text[]
language sql immutable set search_path = '' as $$
  select array[
    private.story_text(p_story, 'clan'), private.story_text(p_story, 'generation'),
    private.story_text(p_story, 'age'), private.story_text(p_story, 'predatorType'),
    private.story_text(p_story, 'skillBuild'), private.dots(p_story -> 'extraXp', 0, 500)::text
  ];
$$;
