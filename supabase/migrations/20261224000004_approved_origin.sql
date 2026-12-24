-- An approved character returns to its table without a limits check only when what gave its dots
-- (clan, generation, age and predator type) is unchanged too. Before, only the dots were compared.

alter table public.characters add column approved_origin text[];

-- What earlier characters were approved with was not kept, so they start from what they have now.
update public.characters set approved_origin = private.origin(story) where approved_traits is not null;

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
    and not (
      new.traits is not distinct from old.approved_traits
      and private.origin(new.story) is not distinct from old.approved_origin
      and new.chronicle_id = old.approved_in
    )
    and not private.within_creation_limits(new.traits, new.story)
  then
    raise exception 'over_creation_limits' using errcode = 'P0001';
  end if;

  if old.status = 'approved' and new.status <> 'approved' then
    new.approved_traits := old.traits;
    new.approved_origin := private.origin(old.story);
    new.approved_in := old.chronicle_id;
  end if;
  new.version := old.version + 1;
  new.updated_at := now();
  return new;
end;
$$;
