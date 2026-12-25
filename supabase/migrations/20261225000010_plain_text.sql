-- Typed text can be in any language, but not in letters that imitate a font, with marks piled up on them,
-- or with characters that nobody can see. The app cleans text before it saves it (src/text/plain-text.ts),
-- so this only stops people who write to the database without the app. Change the two together.
-- Text from before this rule stays as it is until someone changes it.

create function private.is_plain(p_text text) returns boolean
language sql immutable strict set search_path = '' as $$
  -- A flag such as Scotland's spells its name in hidden letters.
  select regexp_replace(p_text, '\U0001F3F4[\U000E0020-\U000E007E]+\U000E007F', '', 'g') !~ (
    '['
    -- Letters and digits in another font, in circles and boxes, raised, or joined.
    '\uFF10-\uFF19\uFF21-\uFF3A\uFF41-\uFF5A\U0001D400-\U0001D7FF'
    '\u2102\u210A-\u2113\u2115\u2119-\u211D\u2124\u2128\u212C\u212D\u212F-\u2131\u2133\u2134\u213C-\u213F\u2145-\u2149'
    '\u249C-\u24E9\U0001F110-\U0001F129\U0001F130-\U0001F149\U0001F150-\U0001F169\U0001F170-\U0001F189'
    '\u1D2C-\u1D2E\u1D30-\u1D3A\u1D3C-\u1D4D\u1D4F-\u1D6A\u2090-\u209C\uFB00-\uFB06'
    'ᴀᴁᴃᴄᴅᴆᴇꜰᴊᴋᴌᴍᴏᴘꞯꜱᴛᴜᴠᴡᴢ'
    -- Control characters, fillers, switches of direction and private characters.
    '\u0001-\u0008\u000B-\u001F\u007F-\u009F\u00AD\u034F\u180E\u200B\u2028-\u202E\u2060-\u206F\u2800\u3164\uFEFF\uFFA0'
    '\uFFF0-\uFFFF\uE000-\uF8FF\U000E0000-\U000E00FF\U000F0000-\U0010FFFF'
    ']'
    -- Joiners where they do nothing, and direction marks after another one.
    '|(^|[\u0001-\u024F\u200C-\u200F\u061C])[\u200C\u200D]'
    '|[\u200C-\u200F\u061C][\u200E\u200F\u061C]'
    -- Accents piled up.
    '|[\u200C-\u200F\u061C][\u0300-\u036F\u1AB0-\u1AFF\u1DC0-\u1DFF\u20D0-\u20FF\uFE20-\uFE2F]'
    '|[\u0300-\u036F\u1AB0-\u1AFF\u1DC0-\u1DFF\u20D0-\u20FF\uFE20-\uFE2F]{4}'
  );
$$;

create function private.sheet_strings(p_sheet jsonb) returns setof text
language sql immutable strict set search_path = '' as $$
  select value #>> '{}' from jsonb_path_query(p_sheet, 'strict $.** ? (@.type() == "string")') as value;
$$;

create function private.check_name() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_plain(new.name) then raise exception 'text_not_plain' using errcode = 'P0001'; end if;
  return new;
end;
$$;
create trigger plain_text before insert or update of name on public.chronicles
  for each row execute function private.check_name();
create trigger plain_text before insert or update of name on public.chronicle_tables
  for each row execute function private.check_name();

create function private.check_character_text() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_known text[] := '{}';
begin
  if new.copy_of is not null then return new; end if; -- A copy for the Storyteller has the text of its original.
  if tg_op = 'UPDATE' then
    v_known := array(
      select old.name union all select private.sheet_strings(old.traits) union all select private.sheet_strings(old.story)
    );
  end if;
  if exists (
    select 1 from (
      select new.name union all select private.sheet_strings(new.traits) union all select private.sheet_strings(new.story)
    ) as written (line)
    where not private.is_plain(line) and line <> all (v_known)
  ) then
    raise exception 'text_not_plain' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger plain_text before insert or update of name, traits, story on public.characters
  for each row execute function private.check_character_text();

-- An empty note is deleted.
create or replace function public.save_storyteller_note(p_character uuid, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_chronicle uuid;
begin
  select chronicle_id into v_chronicle from public.characters where id = p_character;
  if v_chronicle is null or not private.is_storyteller(v_chronicle) then raise exception 'not_allowed'; end if;
  if not private.is_plain(p_body) then raise exception 'text_not_plain' using errcode = 'P0001'; end if;
  if btrim(coalesce(p_body, '')) = '' then
    delete from public.storyteller_notes where character_id = p_character and chronicle_id = v_chronicle;
  else
    insert into public.storyteller_notes (character_id, chronicle_id, body)
    values (p_character, v_chronicle, p_body)
    on conflict (character_id, chronicle_id) do update set body = excluded.body, updated_at = now();
  end if;
end;
$$;

revoke all on function private.is_plain(text), private.sheet_strings(jsonb), private.check_name(),
  private.check_character_text() from public;
