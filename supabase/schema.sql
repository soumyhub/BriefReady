-- BriefReady database. Run it once in the Supabase SQL editor, on a new project.
-- The rules of the product live in src/lib/project/engine.ts. This file stores the results and guards access.

-- People ------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('client', 'developer')),
  full_name text not null check (char_length(full_name) between 1 and 80),
  created_at timestamptz not null default now()
);

-- Creates the profile at signup. A wrong role stops the signup.
-- Google does not send a role. Those people choose it on our login page, see choose_role below.
create function public.new_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.raw_user_meta_data ->> 'role' is null then return new; end if;
  insert into public.profiles (id, role, full_name)
  values (new.id, new.raw_user_meta_data ->> 'role', trim(new.raw_user_meta_data ->> 'full_name'));
  return new;
end $$;
create trigger new_profile after insert on auth.users
  for each row execute function public.new_profile();

-- Projects ----------------------------------------------------------------
create table public.projects (
  id uuid primary key,
  client_id uuid not null references public.profiles (id),
  developer_id uuid references public.profiles (id),
  title text not null check (char_length(title) between 1 and 80),
  original_text text not null check (char_length(original_text) between 1 and 4000),
  public_text text not null,
  visibility text not null check (visibility in ('direct', 'open')),
  status text not null check (status in ('requested', 'open', 'in_review', 'waiting_for_client', 'ready', 'approved')),
  version integer not null default 1 check (version > 0),
  rejected jsonb not null default '[]',
  sample boolean not null default false,
  revision integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (visibility = 'open' or developer_id is not null),
  check (client_id <> developer_id)
);
create index on public.projects (client_id, created_at desc);
create index on public.projects (developer_id, created_at desc);
create index on public.projects (created_at desc) where status = 'open';

create table public.replies (
  id uuid primary key,
  seq bigint generated always as identity,
  project_id uuid not null references public.projects (id) on delete cascade,
  question_id uuid, -- no foreign key: the question can be removed later, the reply stays
  question text not null,
  author_id uuid not null references public.profiles (id),
  text text not null check (char_length(text) between 1 and 1000),
  created_at timestamptz not null
);
create index on public.replies (project_id, seq);

create table public.points (
  project_id uuid not null references public.projects (id) on delete cascade,
  id text not null,
  position integer not null,
  field_key text not null check (field_key in ('pages', 'style', 'deadline', 'budget', 'content', 'features', 'done', 'purpose', 'domain', 'changes', 'other')),
  value text,
  status text not null check (status in ('confirmed', 'unclear', 'missing')),
  quote text,
  quote_start integer,
  quote_end integer,
  source text check (source in ('original', 'reply')),
  reply_id uuid references public.replies (id),
  reason text,
  readings jsonb not null default '[]',
  primary key (project_id, id),
  -- No proof, no Confirmed
  check (status <> 'confirmed' or (value is not null and quote is not null and source is not null))
);

create table public.questions (
  id uuid primary key,
  project_id uuid not null,
  point_id text not null,
  position integer not null,
  field_key text not null,
  kind text not null check (kind in ('open', 'readings', 'contradiction', 'currency', 'confirm')),
  text text not null,
  options jsonb not null default '[]',
  priority integer not null,
  status text not null check (status in ('draft', 'sent', 'answered')),
  foreign key (project_id, point_id) references public.points (project_id, id) on delete cascade
);
create index on public.questions (project_id, position);

create table public.approvals (
  seq bigint generated always as identity,
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references public.profiles (id),
  role text not null check (role in ('client', 'developer')),
  version integer not null,
  created_at timestamptz not null,
  primary key (project_id, user_id, version)
);

create table public.history (
  id uuid primary key,
  seq bigint generated always as identity,
  project_id uuid not null references public.projects (id) on delete cascade,
  actor_id uuid not null references public.profiles (id),
  actor_name text not null,
  actor_role text not null check (actor_role in ('client', 'developer')),
  action text not null check (action in ('created', 'claimed', 'edited', 'answered', 'sent', 'approved')),
  field_key text,
  before jsonb,
  after jsonb,
  proof text,
  count integer,
  created_at timestamptz not null
);
create index on public.history (project_id, seq);

-- Things that can never change ---------------------------------------------
create function public.keep_project_facts() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.original_text is distinct from old.original_text or new.client_id is distinct from old.client_id then
    raise exception 'The original message and its client cannot change';
  end if;
  if old.developer_id is not null and new.developer_id is distinct from old.developer_id then
    raise exception 'The developer cannot be replaced';
  end if;
  return new;
end $$;
create trigger keep_project_facts before update on public.projects
  for each row execute function public.keep_project_facts();

create function public.no_edit() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Rows in % cannot be edited', tg_table_name;
end $$;
create trigger no_edit before update on public.replies for each row execute function public.no_edit();
create trigger no_edit before update on public.approvals for each row execute function public.no_edit();
create trigger no_edit before update on public.history for each row execute function public.no_edit();

-- Access: members can read, the browser can never write ---------------------
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.points enable row level security;
alter table public.questions enable row level security;
alter table public.replies enable row level security;
alter table public.approvals enable row level security;
alter table public.history enable row level security;

revoke all on public.profiles, public.projects, public.points, public.questions, public.replies, public.approvals, public.history from anon, authenticated;
grant select on public.profiles, public.projects, public.points, public.replies, public.approvals, public.history, public.questions to authenticated;
grant select, insert, update, delete on public.profiles, public.projects, public.points, public.questions, public.replies, public.approvals, public.history to service_role;

create policy "own profile" on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "members read projects" on public.projects for select to authenticated
  using ((select auth.uid()) in (client_id, developer_id));
-- The inner select follows the policy on projects, so it finds only the user's own projects
create policy "members read points" on public.points for select to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id));
create policy "members read replies" on public.replies for select to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id));
create policy "members read approvals" on public.approvals for select to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id));
create policy "members read history" on public.history for select to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id));
-- Drafts are only for the developer
create policy "members read questions" on public.questions for select to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id
    and (questions.status <> 'draft' or p.developer_id = (select auth.uid()))));

-- Reading and saving a whole project ----------------------------------------
create function public.iso(t timestamptz) returns text language sql stable set search_path = '' as $$
  select to_char(t at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
$$;
-- Removes empty keys on the top level only
create function public.drop_empty(j jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(key, value), '{}') from jsonb_each(j) where value <> 'null'::jsonb
$$;

-- Returns exactly the Project type of engine.ts, plus "revision". Null when there is no such project.
create function public.project_json(pid uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'title', p.title,
    'client', (select jsonb_build_object('id', u.id, 'name', u.full_name, 'role', u.role) from public.profiles u where u.id = p.client_id),
    'developer', (select jsonb_build_object('id', u.id, 'name', u.full_name, 'role', u.role) from public.profiles u where u.id = p.developer_id),
    'originalText', p.original_text, 'publicText', p.public_text, 'visibility', p.visibility, 'status', p.status,
    'version', p.version, 'rejected', p.rejected, 'sample', p.sample, 'createdAt', public.iso(p.created_at), 'revision', p.revision,
    'points', coalesce((select jsonb_agg(jsonb_build_object(
        'id', x.id, 'fieldKey', x.field_key, 'value', x.value, 'status', x.status, 'quote', x.quote, 'quoteStart', x.quote_start,
        'quoteEnd', x.quote_end, 'source', x.source, 'reason', x.reason, 'readings', x.readings)
        || public.drop_empty(jsonb_build_object('replyId', x.reply_id)) order by x.position)
      from public.points x where x.project_id = p.id), '[]'),
    'questions', coalesce((select jsonb_agg(jsonb_build_object(
        'id', x.id, 'pointId', x.point_id, 'fieldKey', x.field_key, 'kind', x.kind, 'text', x.text, 'options', x.options,
        'priority', x.priority, 'status', x.status) order by x.position)
      from public.questions x where x.project_id = p.id), '[]'),
    'replies', coalesce((select jsonb_agg(jsonb_build_object(
        'id', x.id, 'questionId', x.question_id, 'question', x.question, 'authorId', x.author_id, 'text', x.text,
        'createdAt', public.iso(x.created_at)) order by x.seq)
      from public.replies x where x.project_id = p.id), '[]'),
    'approvals', coalesce((select jsonb_agg(jsonb_build_object(
        'userId', x.user_id, 'role', x.role, 'version', x.version, 'createdAt', public.iso(x.created_at)) order by x.seq)
      from public.approvals x where x.project_id = p.id), '[]'),
    'history', coalesce((select jsonb_agg(public.drop_empty(jsonb_build_object(
        'id', x.id, 'actorId', x.actor_id, 'actorName', x.actor_name, 'actorRole', x.actor_role, 'action', x.action,
        'fieldKey', x.field_key, 'before', x.before, 'after', x.after, 'proof', x.proof, 'count', x.count,
        'createdAt', public.iso(x.created_at))) order by x.seq)
      from public.history x where x.project_id = p.id), '[]'))
  from public.projects p where p.id = pid
$$;

-- Saves a whole project in one transaction. expected = 0 creates it.
-- Returns false when someone else saved first, and then changes nothing.
create function public.save_project(p jsonb, expected integer) returns boolean
language plpgsql set search_path = '' as $$
declare
  pid uuid := (p ->> 'id')::uuid;
begin
  if expected = 0 then
    insert into public.projects (id, client_id, developer_id, title, original_text, public_text, visibility, status, version, rejected, sample, created_at)
    values (pid, (p #>> '{client,id}')::uuid, (p #>> '{developer,id}')::uuid, p ->> 'title', p ->> 'originalText', p ->> 'publicText',
      p ->> 'visibility', p ->> 'status', (p ->> 'version')::integer, p -> 'rejected', (p ->> 'sample')::boolean, (p ->> 'createdAt')::timestamptz);
  else
    update public.projects set developer_id = (p #>> '{developer,id}')::uuid, status = p ->> 'status',
      version = (p ->> 'version')::integer, revision = revision + 1, updated_at = now()
    where id = pid and revision = expected;
    if not found then return false; end if;
  end if;

  insert into public.replies (id, project_id, question_id, question, author_id, text, created_at)
  select (x ->> 'id')::uuid, pid, (x ->> 'questionId')::uuid, x ->> 'question', (x ->> 'authorId')::uuid, x ->> 'text', (x ->> 'createdAt')::timestamptz
  from jsonb_array_elements(p -> 'replies') with ordinality as t (x, n) order by n
  on conflict (id) do nothing;

  -- Points and questions are replaced. Deleting the points also deletes their questions.
  delete from public.points where project_id = pid;
  insert into public.points (project_id, id, position, field_key, value, status, quote, quote_start, quote_end, source, reply_id, reason, readings)
  select pid, x ->> 'id', n, x ->> 'fieldKey', x ->> 'value', x ->> 'status', x ->> 'quote', (x ->> 'quoteStart')::integer, (x ->> 'quoteEnd')::integer,
    x ->> 'source', (x ->> 'replyId')::uuid, x ->> 'reason', x -> 'readings'
  from jsonb_array_elements(p -> 'points') with ordinality as t (x, n);

  insert into public.questions (id, project_id, point_id, position, field_key, kind, text, options, priority, status)
  select (x ->> 'id')::uuid, pid, x ->> 'pointId', n, x ->> 'fieldKey', x ->> 'kind', x ->> 'text', x -> 'options', (x ->> 'priority')::integer, x ->> 'status'
  from jsonb_array_elements(p -> 'questions') with ordinality as t (x, n);

  insert into public.approvals (project_id, user_id, role, version, created_at)
  select pid, (x ->> 'userId')::uuid, x ->> 'role', (x ->> 'version')::integer, (x ->> 'createdAt')::timestamptz
  from jsonb_array_elements(p -> 'approvals') with ordinality as t (x, n) order by n
  on conflict do nothing;

  insert into public.history (id, project_id, actor_id, actor_name, actor_role, action, field_key, before, after, proof, count, created_at)
  select (x ->> 'id')::uuid, pid, (x ->> 'actorId')::uuid, x ->> 'actorName', x ->> 'actorRole', x ->> 'action', x ->> 'fieldKey',
    x -> 'before', x -> 'after', x ->> 'proof', (x ->> 'count')::integer, (x ->> 'createdAt')::timestamptz
  from jsonb_array_elements(p -> 'history') with ordinality as t (x, n) order by n
  on conflict (id) do nothing;

  return true;
end $$;

-- Lists for the server routes -------------------------------------------------
create function public.person(uid uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', id, 'name', full_name, 'role', role) from public.profiles where id = uid
$$;
-- Saves the choice after a first Google login. It works once: a profile that exists is returned unchanged.
create function public.choose_role(uid uuid, chosen text, called text) returns jsonb
language plpgsql set search_path = '' as $$
begin
  insert into public.profiles (id, role, full_name) values (uid, chosen, trim(called)) on conflict (id) do nothing;
  return public.person(uid);
end $$;
create function public.developers() returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', full_name) order by full_name, id), '[]')
  from (select id, full_name from public.profiles where role = 'developer' order by full_name, id limit 200) d
$$;
create function public.my_projects(uid uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(public.project_json(id) order by created_at desc, id), '[]')
  from (select id, created_at from public.projects where uid in (client_id, developer_id) order by created_at desc, id limit 100) p
$$;
-- Open posts, and open posts this developer has claimed. The route hides private parts before it answers.
create function public.open_posts(uid uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(public.project_json(id) order by created_at desc, id), '[]')
  from (select id, created_at from public.projects where status = 'open' or (visibility = 'open' and developer_id = uid) order by created_at desc, id limit 50) p
$$;

-- Only the server may call these
revoke execute on function public.project_json(uuid), public.save_project(jsonb, integer), public.person(uuid), public.developers(),
  public.my_projects(uuid), public.open_posts(uuid), public.choose_role(uuid, text, text), public.new_profile() from public, anon, authenticated;
grant execute on function public.project_json(uuid), public.save_project(jsonb, integer), public.person(uuid), public.developers(),
  public.my_projects(uuid), public.open_posts(uuid), public.choose_role(uuid, text, text) to service_role;
