-- Google login. Run it once in the Supabase SQL editor, on a project that already has schema.sql.
-- It changes no table and no stored row. Running it twice is safe.

-- Google does not tell us who is a client and who is a developer. Such an account gets its profile a moment later,
-- when the person chooses on our login page. A wrong role still stops the signup.
create or replace function public.new_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.raw_user_meta_data ->> 'role' is null then return new; end if;
  insert into public.profiles (id, role, full_name)
  values (new.id, new.raw_user_meta_data ->> 'role', trim(new.raw_user_meta_data ->> 'full_name'));
  return new;
end $$;

-- Saves that choice. It works once: a profile that exists is returned unchanged.
create or replace function public.choose_role(uid uuid, chosen text, called text) returns jsonb
language plpgsql set search_path = '' as $$
begin
  insert into public.profiles (id, role, full_name) values (uid, chosen, trim(called)) on conflict (id) do nothing;
  return public.person(uid);
end $$;

-- Only the server may call it
revoke execute on function public.choose_role(uuid, text, text) from public, anon, authenticated;
grant execute on function public.choose_role(uuid, text, text) to service_role;
