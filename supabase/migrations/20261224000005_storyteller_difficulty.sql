-- The Storyteller can set a difficulty after a roll, and hide it from the players (D4 and D5 in docs/dice-rules.md).
-- Everyone at the table may read public.rolls, so a hidden number is kept in a table of its own.

alter table public.rolls
  add column difficulty_hidden boolean not null default false,
  -- Apart from version, so a new difficulty never blocks the player's bonus dice or Willpower.
  add column difficulty_version integer not null default 1,
  add constraint hidden_difficulty_is_secret check (not (difficulty_hidden and difficulty is not null));

create table public.hidden_difficulties (
  roll_id uuid primary key references public.rolls (id) on delete cascade,
  difficulty integer not null check (difficulty between 1 and 20)
);
alter table public.hidden_difficulties enable row level security;
revoke all on public.hidden_difficulties from anon, authenticated;
grant all on public.hidden_difficulties to service_role;
grant select on public.hidden_difficulties to authenticated;

create policy "Storyteller reads hidden difficulties" on public.hidden_difficulties for select to authenticated
  using (exists (
    select 1 from public.rolls where id = roll_id and private.is_storyteller(chronicle_id)
  ));

-- Null takes the difficulty away. Setting it again without hiding it reveals it.
create function public.set_roll_difficulty(p_roll uuid, p_difficulty integer, p_hidden boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_hidden boolean := coalesce(p_hidden, false) and p_difficulty is not null;
begin
  update public.rolls set
    difficulty = case when v_hidden then null else p_difficulty end,
    difficulty_hidden = v_hidden,
    difficulty_version = difficulty_version + 1
  where id = p_roll and private.is_storyteller(chronicle_id);
  if not found then raise exception 'not_allowed'; end if;

  delete from public.hidden_difficulties where roll_id = p_roll;
  if v_hidden then
    insert into public.hidden_difficulties (roll_id, difficulty) values (p_roll, p_difficulty);
  end if;
end;
$$;
revoke all on function public.set_roll_difficulty(uuid, integer, boolean) from public, anon, authenticated;
grant execute on function public.set_roll_difficulty(uuid, integer, boolean) to authenticated;
