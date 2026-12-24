-- A player picks a skill build (jack, balanced or specialist), and only its free dots count.
-- src/character/creation.ts holds the same sums. Change them together.

create or replace function private.creation_cost(p_traits jsonb, p_story jsonb) returns integer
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
      private.story_text(p_story, 'predatorType') as predator,
      private.story_text(p_story, 'skillBuild') as build
  )
  select
    private.upgrade_cost(attributes.dots, '{4,3,3,3,2,2,2,2,1}', 5)
    -- least() skips nulls, so a chosen build leaves only its own price. Without one, the cheapest counts.
    + least(
      case when build not in ('balanced', 'specialist')
        then private.upgrade_cost(skills.dots, '{3,2,2,2,2,2,2,2,2,1,1,1,1,1,1,1,1,1,1}', 3) end,
      case when build not in ('jack', 'specialist')
        then private.upgrade_cost(skills.dots, '{3,3,3,2,2,2,2,2,1,1,1,1,1,1,1}', 3) end,
      case when build not in ('jack', 'balanced')
        then private.upgrade_cost(skills.dots, '{4,3,3,3,2,2,2,1,1,1}', 3) end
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

-- The build locks with the other choices, because it decides free dots.
create or replace function private.origin(p_story jsonb) returns text[]
language sql immutable set search_path = '' as $$
  select array[
    private.story_text(p_story, 'clan'), private.story_text(p_story, 'generation'),
    private.story_text(p_story, 'age'), private.story_text(p_story, 'predatorType'),
    private.story_text(p_story, 'skillBuild')
  ];
$$;
