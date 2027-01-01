-- Chat with translation. Run it once in the Supabase SQL editor, on a project that already has schema.sql.
-- It adds one new table and three functions. It changes nothing that exists.
begin;

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity,
  project_id uuid not null references public.projects (id) on delete cascade,
  author_id uuid not null references public.profiles (id),
  text text not null check (char_length(text) between 1 and 1000),
  translations jsonb not null default '{}', -- saved, so each translation costs one AI request only
  created_at timestamptz not null default now()
);
create index on public.messages (project_id, seq);

-- The words of a message can never change. Only a translation can be added.
create function public.keep_message() returns trigger language plpgsql set search_path = '' as $$
begin
  if to_jsonb(new) - 'translations' is distinct from to_jsonb(old) - 'translations' then
    raise exception 'A message cannot be edited';
  end if;
  return new;
end $$;
create trigger keep_message before update on public.messages for each row execute function public.keep_message();

alter table public.messages enable row level security;
revoke all on public.messages from anon, authenticated;
grant select on public.messages to authenticated;
grant select, insert, update, delete on public.messages to service_role;
create policy "members read messages" on public.messages for select to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id));

-- The newest 200 messages, oldest first
create function public.chat(pid uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'authorId', m.author_id, 'name', u.full_name, 'text', m.text,
    'translations', m.translations, 'createdAt', public.iso(m.created_at)) order by m.seq), '[]')
  from (select * from public.messages where project_id = pid order by seq desc limit 200) m
  join public.profiles u on u.id = m.author_id
$$;
-- False when this person has sent 30 messages in the last five minutes
create function public.say(pid uuid, uid uuid, words text) returns boolean language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.messages where project_id = pid and author_id = uid and created_at > now() - interval '5 minutes') >= 30 then return false; end if;
  insert into public.messages (project_id, author_id, text) values (pid, uid, words);
  return true;
end $$;
create function public.save_translation(pid uuid, mid uuid, lang text, words text) returns void language sql set search_path = '' as $$
  update public.messages set translations = translations || jsonb_build_object(lang, words) where id = mid and project_id = pid
$$;

-- Only the server may call these
revoke execute on function public.chat(uuid), public.say(uuid, uuid, text), public.save_translation(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.chat(uuid), public.say(uuid, uuid, text), public.save_translation(uuid, uuid, text, text) to service_role;

commit;
notify pgrst, 'reload schema';
