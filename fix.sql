-- 1. Backfill any profiles that the broken trigger missed
insert into public.profiles(id, name)
select u.id, coalesce(u.raw_user_meta_data->>'name','Student')
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null;

-- 2. Repair the signup trigger
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles(id, name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name','Student'))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. Make create_group self-healing
create or replace function public.create_group(n text)
returns public.groups
language plpgsql
security definer
set search_path = public
as $$
declare g public.groups;
begin
  insert into public.profiles(id, name)
  select auth.uid(),
         coalesce((select raw_user_meta_data->>'name' from auth.users where id = auth.uid()), 'Student')
  on conflict (id) do nothing;

  insert into public.groups(name, code, admin_id)
  values (left(trim(n),60), upper(substr(md5(random()::text||clock_timestamp()::text),1,6)), auth.uid())
  returning * into g;

  insert into public.members(group_id, user_id) values (g.id, auth.uid())
  on conflict do nothing;

  return g;
end;
$$;

-- 4. Same self-heal for join_group and complete_challenge
create or replace function public.join_group(c text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare g uuid;
begin
  insert into public.profiles(id, name)
  select auth.uid(),
         coalesce((select raw_user_meta_data->>'name' from auth.users where id = auth.uid()), 'Student')
  on conflict (id) do nothing;

  select id into g from public.groups where code = upper(trim(c));
  if g is null then raise exception 'Group code not found'; end if;

  insert into public.members(group_id, user_id) values (g, auth.uid())
  on conflict do nothing;

  return g;
end;
$$;
