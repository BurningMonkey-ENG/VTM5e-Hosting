-- An approved character stays with its Storyteller when its player goes, with the sheet as it last was.
-- It then has no player (owner_id is null), and the Storyteller gets a notice.
--  * The player takes it back to draft, or leaves the chronicle: a copy stays, and the player goes on
--    with the original. The copy goes once that original is approved in the chronicle again.
--  * The player deletes the original: the copy stays for good.
--  * The player deletes their account: characters still in the chronicle stay there themselves.
-- The Storyteller can use such a character or remove it. When they send one back, no copy is made.

alter table public.characters
  alter column owner_id drop not null,
  -- Why there is no player. Null while there is one.
  add column player_left text check (player_left in ('taken_back', 'character', 'account')),
  -- True until the Storyteller has read that the player is gone.
  add column notice boolean not null default false,
  -- The player's own character, while that still exists.
  add column copy_of uuid references public.characters (id) on delete set null,
  add constraint has_player_or_chronicle check (owner_id is not null or chronicle_id is not null),
  add constraint player_left_has_no_owner check ((player_left is null) = (owner_id is not null));
create index characters_copy_of_idx on public.characters (copy_of);

create function private.keep_copy() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_copy uuid;
begin
  if old.status = 'approved' and new.status <> 'approved' then
    -- Only when the player did it, and not for a Storyteller's own character.
    if auth.uid() is distinct from old.owner_id or private.is_storyteller(old.chronicle_id) then return null; end if;
    insert into public.characters
      (owner_id, player_left, notice, copy_of, chronicle_id, status, name, traits, trackers, story)
    values
      (null, 'taken_back', true, old.id, old.chronicle_id, 'approved',
        old.name, old.traits, old.trackers, old.story)
    returning id into v_copy;
    update public.rolls set character_id = v_copy
    where character_id = old.id and chronicle_id = old.chronicle_id;
    update public.storyteller_notes set character_id = v_copy
    where character_id = old.id and chronicle_id = old.chronicle_id;
  elsif old.status <> 'approved' and new.status = 'approved' then
    -- The original is back, with what belonged to the copy.
    select id into v_copy from public.characters where copy_of = new.id and chronicle_id = new.chronicle_id;
    if v_copy is null then return null; end if;
    update public.rolls set character_id = new.id where character_id = v_copy;
    insert into public.storyteller_notes (character_id, chronicle_id, body)
    select new.id, chronicle_id, body from public.storyteller_notes where character_id = v_copy
    on conflict (character_id, chronicle_id) do update
      set body = left(excluded.body || E'\n\n' || storyteller_notes.body, 10000), updated_at = now();
    delete from public.characters where id = v_copy;
  end if;
  return null;
end;
$$;
create trigger keep_copy after update of status on public.characters
  for each row execute function private.keep_copy();

create function private.original_deleted() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.characters set player_left = 'character', notice = true, copy_of = null where copy_of = old.id;
  return old;
end;
$$;
create trigger original_deleted before delete on public.characters
  for each row execute function private.original_deleted();

create function private.leave_characters() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.characters set player_left = 'account', notice = true, copy_of = null
  where copy_of in (select id from public.characters where owner_id = old.id);
  -- Characters left out here, such as drafts, go through the foreign key's cascade.
  update public.characters
  set owner_id = null, player_left = 'account', notice = true,
    approved_traits = null, approved_story = null, approved_in = null
  where owner_id = old.id
    and chronicle_id in (select id from public.chronicles where storyteller_id <> old.id);
  return old;
end;
$$;
create trigger leave_characters before delete on public.profiles
  for each row execute function private.leave_characters();
revoke all on function private.keep_copy(), private.original_deleted(), private.leave_characters() from public;

-- A character without a player cannot become a draft, because nobody would have it. It is deleted instead.
create or replace function private.release_characters() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.characters where chronicle_id = old.id and owner_id is null;
  update public.characters set chronicle_id = null, status = 'draft'
  where chronicle_id = old.id;
  return old;
end;
$$;

create or replace function public.release_character(p_character uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.characters
  where id = p_character and owner_id is null and private.is_storyteller(chronicle_id);
  if found then return; end if;
  update public.characters set chronicle_id = null, status = 'draft'
  where id = p_character and status <> 'draft'
    and (owner_id = auth.uid() or private.is_storyteller(chronicle_id));
  if not found then raise exception 'not_allowed'; end if;
end;
$$;

-- The Storyteller has read that the player is gone.
create function public.dismiss_notice(p_character uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.characters set notice = false
  where id = p_character and owner_id is null and private.is_storyteller(chronicle_id);
  if not found then raise exception 'not_allowed'; end if;
end;
$$;
revoke all on function public.dismiss_notice(uuid) from public, anon, authenticated;
grant execute on function public.dismiss_notice(uuid) to authenticated;
