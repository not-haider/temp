-- SURGQUEST schema (fixed)
create table profiles(id uuid primary key references auth.users on delete cascade, name text not null);
create table groups(id uuid primary key default gen_random_uuid(), name text not null, code text unique not null, admin_id uuid not null references profiles(id));
create table members(group_id uuid references groups on delete cascade, user_id uuid references profiles on delete cascade, primary key(group_id,user_id));
create table topic_progress(user_id uuid references profiles on delete cascade, topic_id text, done_at date not null default current_date, notes text, primary key(user_id,topic_id));
create table challenges(id uuid primary key default gen_random_uuid(), group_id uuid not null references groups on delete cascade, title text not null, descr text, xp int not null check(xp between 1 and 500), deadline date not null);
create table completions(challenge_id uuid references challenges on delete cascade, user_id uuid references profiles on delete cascade, xp int not null, done_at date not null default current_date, primary key(challenge_id,user_id));

-- Trigger: create profile on signup
create function public.handle_new_user()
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

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helper functions
create function public.is_member(gid uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$ select exists(select 1 from members where group_id=gid and user_id=auth.uid()) $$;

create function public.is_admin(gid uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$ select exists(select 1 from groups where id=gid and admin_id=auth.uid()) $$;

-- RLS
alter table profiles enable row level security;
alter table groups enable row level security;
alter table members enable row level security;
alter table topic_progress enable row level security;
alter table challenges enable row level security;
alter table completions enable row level security;

create policy p_own on profiles for select using (id=auth.uid());
create policy p_ins on profiles for insert to authenticated with check (auth.uid() = id);
create policy g_sel on groups for select using (is_member(id));
create policy m_sel on members for select using (is_member(group_id));
create policy t_all on topic_progress for all using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy c_sel on challenges for select using (is_member(group_id));
create policy c_ins on challenges for insert with check (is_admin(group_id));
create policy c_upd on challenges for update using (is_admin(group_id));
create policy c_del on challenges for delete using (is_admin(group_id));
create policy k_sel on completions for select using (user_id=auth.uid());

-- Group functions (self-healing)
create function public.create_group(n text)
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
  values (
    left(trim(n),60),
    upper(substr(md5(random()::text||clock_timestamp()::text),1,6)),
    auth.uid()
  )
  returning * into g;

  insert into public.members(group_id, user_id)
  values (g.id, auth.uid())
  on conflict do nothing;

  return g;
end;
$$;

create function public.join_group(c text)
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

  insert into public.members(group_id, user_id)
  values (g, auth.uid())
  on conflict do nothing;

  return g;
end;
$$;

create function public.complete_challenge(cid uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare ch public.challenges;
begin
  select * into ch from public.challenges where id = cid;
  if ch.id is null or not public.is_member(ch.group_id) then
    raise exception 'Challenge not available';
  end if;
  if ch.deadline < current_date then
    raise exception 'Challenge expired';
  end if;
  insert into public.completions(challenge_id, user_id, xp)
  values (cid, auth.uid(), ch.xp)
  on conflict do nothing;
end;
$$;

-- Leaderboard
create function public.leaderboard(gid uuid)
returns table(user_id uuid, name text, xp bigint, topics bigint, challenges bigint)
language plpgsql
security definer
stable
set search_path = public
as $$
begin
  if not public.is_member(gid) then
    raise exception 'Not a member';
  end if;
  return query
    select p.id, p.name,
           coalesce(t.n,0)*10 + coalesce(c.x,0),
           coalesce(t.n,0), coalesce(c.n,0)
    from public.members m
    join public.profiles p on p.id = m.user_id
    left join lateral (
      select count(*) n from public.topic_progress tp where tp.user_id = p.id
    ) t on true
    left join lateral (
      select count(*) n, sum(co.xp) x
      from public.completions co
      join public.challenges ch on ch.id = co.challenge_id
      where co.user_id = p.id and ch.group_id = gid
    ) c on true
    where m.group_id = gid
    order by 3 desc, 2;
end;
$$;
