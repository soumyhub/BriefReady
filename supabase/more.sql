-- Ratings, and pictures and sound in the chat. Run it once in the Supabase SQL editor, after schema.sql and chat.sql.
-- No stored row is changed.
begin;

-- Ratings after the work
create table public.ratings (
  project_id uuid not null references public.projects (id) on delete cascade,
  rater_id uuid not null references public.profiles (id),
  rated_id uuid not null references public.profiles (id),
  stars integer not null check (stars between 1 and 5),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  primary key (project_id, rater_id), -- one rating for each person and project
  check (rater_id <> rated_id)
);
create index on public.ratings (rated_id);
create trigger no_edit before update on public.ratings for each row execute function public.no_edit();

alter table public.ratings enable row level security; -- no policy: only the server reads it
revoke all on public.ratings from anon, authenticated;
grant select, insert, delete on public.ratings to service_role;

-- A rating is shown when both have rated, or after seven days. So nobody can answer a bad rating with a bad rating.
create function public.shown_ratings() returns setof public.ratings language sql stable set search_path = '' as $$
  select r.* from public.ratings r where r.created_at < now() - interval '7 days'
    or exists (select 1 from public.ratings o where o.project_id = r.project_id and o.rater_id = r.rated_id)
$$;
-- False when the brief is not approved by both, or the person is not a member
create function public.rate(pid uuid, uid uuid, given integer, words text) returns boolean language plpgsql set search_path = '' as $$
declare p public.projects;
begin
  select * into p from public.projects where id = pid;
  if p.status is distinct from 'approved' or uid not in (p.client_id, p.developer_id) then return false; end if;
  insert into public.ratings (project_id, rater_id, rated_id, stars, note)
  values (pid, uid, case when uid = p.client_id then p.developer_id else p.client_id end, given, words) on conflict do nothing;
  return true;
end $$;
create function public.project_ratings(pid uuid, uid uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'mine', (select jsonb_build_object('stars', stars, 'note', note) from public.ratings where project_id = pid and rater_id = uid),
    'theirs', (select jsonb_build_object('stars', stars, 'note', note) from public.shown_ratings() where project_id = pid and rated_id = uid),
    'waiting', exists (select 1 from public.ratings where project_id = pid and rated_id = uid))
$$;
-- The list of developers now has the average and the number of ratings
create or replace function public.developers() returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'name', d.full_name, 'stars', r.stars, 'ratings', r.n) order by d.full_name, d.id), '[]')
  from (select id, full_name from public.profiles where role = 'developer' order by full_name, id limit 200) d
  left join lateral (select round(avg(stars), 1) as stars, count(*) as n from public.shown_ratings() where rated_id = d.id) r on true
$$;

-- Pictures and sound in the chat
insert into storage.buckets (id, name, public, file_size_limit) values ('chat', 'chat', false, 4194304) on conflict (id) do nothing;
alter table public.messages add column file jsonb; -- type, name and size. The file itself is in Storage, at <project id>/<message id>
alter table public.messages drop constraint messages_text_check;
alter table public.messages add constraint messages_text_check check (char_length(text) <= 1000 and (text <> '' or file is not null));

create or replace function public.chat(pid uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'authorId', m.author_id, 'name', u.full_name, 'text', m.text, 'file', m.file,
    'translations', m.translations, 'createdAt', public.iso(m.created_at)) order by m.seq), '[]')
  from (select * from public.messages where project_id = pid order by seq desc limit 200) m
  join public.profiles u on u.id = m.author_id
$$;
-- False when a limit is reached: 30 messages in five minutes for each person, or 40 files in one project
create function public.say_file(pid uuid, uid uuid, mid uuid, words text, about jsonb) returns boolean language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.messages where project_id = pid and author_id = uid and created_at > now() - interval '5 minutes') >= 30
    or (select count(*) from public.messages where project_id = pid and file is not null) >= 40 then return false; end if;
  insert into public.messages (id, project_id, author_id, text, file) values (mid, pid, uid, words, about);
  return true;
end $$;

-- Only the server may call these
revoke execute on function public.shown_ratings(), public.rate(uuid, uuid, integer, text), public.project_ratings(uuid, uuid), public.developers(),
  public.say_file(uuid, uuid, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.shown_ratings(), public.rate(uuid, uuid, integer, text), public.project_ratings(uuid, uuid), public.developers(),
  public.say_file(uuid, uuid, uuid, text, jsonb) to service_role;

commit;
notify pgrst, 'reload schema';
