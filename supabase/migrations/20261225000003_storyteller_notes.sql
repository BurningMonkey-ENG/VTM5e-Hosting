-- What a Storyteller writes for themselves about a character in their chronicle. The player never gets it.
-- It belongs to the chronicle as well, so a character's next Storyteller does not see it either.

create table public.storyteller_notes (
  character_id uuid not null references public.characters (id) on delete cascade,
  chronicle_id uuid not null references public.chronicles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 10000),
  updated_at timestamptz not null default now(),
  primary key (character_id, chronicle_id)
);
create index storyteller_notes_chronicle_idx on public.storyteller_notes (chronicle_id);
alter table public.storyteller_notes enable row level security;
revoke all on public.storyteller_notes from anon, authenticated;
grant all on public.storyteller_notes to service_role;
grant select on public.storyteller_notes to authenticated;

create policy "Storyteller reads own notes" on public.storyteller_notes for select to authenticated
  using (private.is_storyteller(chronicle_id));

-- An empty note is deleted.
create function public.save_storyteller_note(p_character uuid, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_chronicle uuid;
begin
  select chronicle_id into v_chronicle from public.characters where id = p_character;
  if v_chronicle is null or not private.is_storyteller(v_chronicle) then raise exception 'not_allowed'; end if;
  if btrim(coalesce(p_body, '')) = '' then
    delete from public.storyteller_notes where character_id = p_character and chronicle_id = v_chronicle;
  else
    insert into public.storyteller_notes (character_id, chronicle_id, body)
    values (p_character, v_chronicle, p_body)
    on conflict (character_id, chronicle_id) do update set body = excluded.body, updated_at = now();
  end if;
end;
$$;
revoke all on function public.save_storyteller_note(uuid, text) from public, anon, authenticated;
grant execute on function public.save_storyteller_note(uuid, text) to authenticated;
