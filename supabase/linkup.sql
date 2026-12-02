-- J-Linkup + safety/moderation: full schema (v3). Safe to run more than once.
-- Supabase dashboard > SQL Editor > New query > paste the WHOLE file > Run.

-- =====================================================================
-- 1. TABLES
-- =====================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null,
  full_name text, headline text, bio text,
  skills text[] not null default '{}',
  github text,
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists cover_url text;
alter table public.profiles add column if not exists location text;
alter table public.profiles add column if not exists education text;
alter table public.profiles add column if not exists experience text;
alter table public.profiles add column if not exists website text;
-- safety columns (only moderators/admins can change these, through functions)
alter table public.profiles add column if not exists role text not null default 'user';
alter table public.profiles add column if not exists status text not null default 'active';
alter table public.profiles add column if not exists status_reason text;
alter table public.profiles add column if not exists suspended_until timestamptz;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_role_check') then
    alter table public.profiles add constraint profiles_role_check check (role in ('user','moderator','admin'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_status_check') then
    alter table public.profiles add constraint profiles_status_check check (status in ('active','pending','suspended','banned'));
  end if;
end $$;

create table if not exists public.posts (
  id bigint generated always as identity primary key,
  author uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  link text,
  created_at timestamptz not null default now()
);
alter table public.posts add column if not exists images text[] not null default '{}';

create table if not exists public.post_likes (
  post_id bigint references public.posts(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  primary key (post_id, user_id)
);
create table if not exists public.comments (
  id bigint generated always as identity primary key,
  post_id bigint not null references public.posts(id) on delete cascade,
  author uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create table if not exists public.follows (
  follower uuid references public.profiles(id) on delete cascade,
  following uuid references public.profiles(id) on delete cascade,
  primary key (follower, following),
  check (follower <> following)
);
create table if not exists public.opportunities (
  id bigint generated always as identity primary key,
  author uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 150),
  company text,
  kind text not null default 'internship' check (kind in ('internship','job','project')),
  description text, apply_link text,
  created_at timestamptz not null default now()
);
create table if not exists public.connections (
  id bigint generated always as identity primary key,
  requester uuid not null references public.profiles(id) on delete cascade,
  receiver uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  check (requester <> receiver)
);
create unique index if not exists connections_pair on public.connections (least(requester, receiver), greatest(requester, receiver));
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  sender uuid not null references public.profiles(id) on delete cascade,
  receiver uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender <> receiver)
);
create index if not exists messages_receiver_idx on public.messages (receiver, read_at);
create index if not exists messages_pair_idx on public.messages (sender, receiver, created_at);

-- safety tables
create table if not exists public.blocks (
  blocker uuid references public.profiles(id) on delete cascade,
  blocked uuid references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  reporter uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('post','comment','profile','opportunity')),
  target_id text not null,
  target_user uuid references public.profiles(id) on delete set null,
  reason text not null check (char_length(reason) <= 60),
  details text check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open','resolved','dismissed')),
  handled_by uuid references public.profiles(id) on delete set null,
  handled_at timestamptz,
  handled_note text,
  created_at timestamptz not null default now(),
  unique (reporter, kind, target_id)
);
create table if not exists public.mod_actions (
  id bigint generated always as identity primary key,
  actor uuid references public.profiles(id) on delete set null,
  action text not null,
  target_user uuid references public.profiles(id) on delete set null,
  target_ref text,
  reason text,
  details jsonb,
  created_at timestamptz not null default now()
);
-- If this table has rows, only those email domains are approved automatically; everyone else waits for approval.
create table if not exists public.allowed_email_domains (domain text primary key);

-- =====================================================================
-- 2. HELPER FUNCTIONS (used by the security rules)
-- =====================================================================
create or replace function public.is_staff() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('moderator','admin') from public.profiles where id = auth.uid()), false) $$;
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false) $$;
-- may read the community (not pending, not banned)
create or replace function public.can_read() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select status in ('active','suspended') from public.profiles where id = auth.uid()), false) $$;
-- may post, comment, message, connect (active, or a suspension that has expired)
create or replace function public.can_write() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select status = 'active' or (status = 'suspended' and suspended_until is not null and suspended_until <= now())
                   from public.profiles where id = auth.uid()), false) $$;
-- only answers for pairs that include the caller (so nobody can probe other people's blocks)
create or replace function public.has_block(a uuid, b uuid) returns boolean language sql stable security definer set search_path = public as $$
  select (auth.uid() = a or auth.uid() = b)
     and exists (select 1 from public.blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a)) $$;
create or replace function public.blocked_by(target uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks where blocker = target and blocked = auth.uid()) $$;

-- =====================================================================
-- 3. ROW LEVEL SECURITY
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.comments enable row level security;
alter table public.follows enable row level security;
alter table public.opportunities enable row level security;
alter table public.connections enable row level security;
alter table public.messages enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
alter table public.mod_actions enable row level security;
alter table public.allowed_email_domains enable row level security;

-- start clean: drop every old policy on these tables, then recreate them all below
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public'
    and tablename in ('profiles','posts','post_likes','comments','follows','opportunities','connections','messages','blocks','reports','mod_actions','allowed_email_domains') loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

create policy "lk profiles read" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_staff()) or ((select public.can_read()) and not public.blocked_by(id)));
create policy "lk profiles insert" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "lk profiles update" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "lk posts read" on public.posts for select to authenticated
  using ((select public.can_read()) and not public.has_block(author, (select auth.uid())));
create policy "lk posts insert" on public.posts for insert to authenticated
  with check (author = (select auth.uid()) and (select public.can_write()));
create policy "lk posts delete" on public.posts for delete to authenticated using (author = (select auth.uid()));

create policy "lk likes read" on public.post_likes for select to authenticated using ((select public.can_read()));
create policy "lk likes insert" on public.post_likes for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.can_write()));
create policy "lk likes delete" on public.post_likes for delete to authenticated using (user_id = (select auth.uid()));

create policy "lk comments read" on public.comments for select to authenticated
  using ((select public.can_read()) and not public.has_block(author, (select auth.uid())));
create policy "lk comments insert" on public.comments for insert to authenticated
  with check (author = (select auth.uid()) and (select public.can_write()));
create policy "lk comments delete" on public.comments for delete to authenticated using (author = (select auth.uid()));

create policy "lk follows read" on public.follows for select to authenticated using ((select public.can_read()));
create policy "lk follows insert" on public.follows for insert to authenticated
  with check (follower = (select auth.uid()) and (select public.can_write()) and not public.has_block(follower, following));
create policy "lk follows delete" on public.follows for delete to authenticated using (follower = (select auth.uid()));

create policy "lk opps read" on public.opportunities for select to authenticated using ((select public.can_read()));
create policy "lk opps insert" on public.opportunities for insert to authenticated
  with check (author = (select auth.uid()) and (select public.can_write()));
create policy "lk opps delete" on public.opportunities for delete to authenticated using (author = (select auth.uid()));

create policy "lk conn read" on public.connections for select to authenticated
  using (requester = (select auth.uid()) or receiver = (select auth.uid()));
create policy "lk conn insert" on public.connections for insert to authenticated
  with check (requester = (select auth.uid()) and status = 'pending' and (select public.can_write()) and not public.has_block(requester, receiver));
create policy "lk conn accept" on public.connections for update to authenticated
  using (receiver = (select auth.uid()) and (select public.can_write())) with check (receiver = (select auth.uid()));
create policy "lk conn delete" on public.connections for delete to authenticated
  using (requester = (select auth.uid()) or receiver = (select auth.uid()));

create policy "lk msg read" on public.messages for select to authenticated
  using ((select public.can_read()) and (sender = (select auth.uid()) or receiver = (select auth.uid())) and not public.has_block(sender, receiver));
create policy "lk msg insert" on public.messages for insert to authenticated
  with check (sender = (select auth.uid()) and (select public.can_write()) and not public.has_block(sender, receiver));
create policy "lk msg mark read" on public.messages for update to authenticated
  using (receiver = (select auth.uid())) with check (receiver = (select auth.uid()));

create policy "lk blocks read" on public.blocks for select to authenticated using (blocker = (select auth.uid()));
create policy "lk reports insert" on public.reports for insert to authenticated
  with check (reporter = (select auth.uid()) and status = 'open' and handled_by is null and (select public.can_read()));
create policy "lk reports read" on public.reports for select to authenticated
  using (reporter = (select auth.uid()) or (select public.is_staff()));
create policy "lk modlog read" on public.mod_actions for select to authenticated using ((select public.is_staff()));
-- allowed_email_domains: no policy on purpose (managed only from the SQL editor)

-- =====================================================================
-- 4. COLUMN PERMISSIONS (people can never edit their own role/status)
-- =====================================================================
revoke select on public.profiles from authenticated;
grant select (id, username, full_name, headline, bio, skills, github, avatar_url, cover_url, location, education, experience, website, created_at)
  on public.profiles to authenticated;
revoke insert, update on public.profiles from authenticated;
grant insert (id, username, full_name, headline, bio, skills, github, avatar_url, cover_url, location, education, experience, website)
  on public.profiles to authenticated;
grant update (id, username, full_name, headline, bio, skills, github, avatar_url, cover_url, location, education, experience, website)
  on public.profiles to authenticated;
revoke update on public.connections from authenticated;
grant update (status) on public.connections to authenticated;
revoke update on public.messages from authenticated;
grant update (read_at) on public.messages to authenticated;

-- =====================================================================
-- 5. ACTIONS (functions the app calls)
-- =====================================================================
create or replace function public.my_standing() returns table (role text, status text, status_reason text, suspended_until timestamptz)
language sql stable security definer set search_path = public as $$
  select role, status, status_reason, suspended_until from public.profiles where id = auth.uid() $$;

create or replace function public.staff_members(p_status text default null, p_q text default null)
returns table (id uuid, username text, full_name text, headline text, role text, status text, status_reason text, suspended_until timestamptz, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.full_name, p.headline, p.role, p.status, p.status_reason, p.suspended_until, p.created_at
  from public.profiles p
  where public.is_staff()
    and (p_status is null or p.status = p_status)
    and (p_q is null or p_q = '' or p.username ilike '%' || p_q || '%' or p.full_name ilike '%' || p_q || '%')
  order by p.created_at desc limit 100 $$;

create or replace function public.block_user(p_target uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Please sign in'; end if;
  if p_target = auth.uid() then raise exception 'You cannot block yourself'; end if;
  if not exists (select 1 from public.profiles where id = p_target) then raise exception 'User not found'; end if;
  insert into public.blocks (blocker, blocked) values (auth.uid(), p_target) on conflict do nothing;
  delete from public.connections where (requester = auth.uid() and receiver = p_target) or (requester = p_target and receiver = auth.uid());
  delete from public.follows where (follower = auth.uid() and following = p_target) or (follower = p_target and following = auth.uid());
end $$;

create or replace function public.unblock_user(p_target uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.blocks where blocker = auth.uid() and blocked = p_target;
end $$;

create or replace function public.staff_delete_content(p_kind text, p_ref bigint, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare a uuid;
begin
  if not public.is_staff() then raise exception 'Not allowed'; end if;
  if p_kind = 'post' then select author into a from public.posts where id = p_ref;
  elsif p_kind = 'comment' then select author into a from public.comments where id = p_ref;
  elsif p_kind = 'opportunity' then select author into a from public.opportunities where id = p_ref;
  else raise exception 'Unknown content type'; end if;
  if a is null then raise exception 'Content not found'; end if;
  if (select role from public.profiles where id = a) = 'admin' and not public.is_admin() then raise exception 'Only an admin can remove an admin''s content'; end if;
  if p_kind = 'post' then delete from public.posts where id = p_ref;
  elsif p_kind = 'comment' then delete from public.comments where id = p_ref;
  else delete from public.opportunities where id = p_ref; end if;
  insert into public.mod_actions (actor, action, target_user, target_ref, reason) values (auth.uid(), 'delete:' || p_kind, a, p_ref::text, p_reason);
end $$;

create or replace function public.set_user_status(p_target uuid, p_status text, p_reason text, p_days int default null, p_purge boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare t_role text; d int;
begin
  if not public.is_staff() then raise exception 'Not allowed'; end if;
  if p_target = auth.uid() then raise exception 'You cannot change your own status'; end if;
  if p_status not in ('active','suspended','banned') then raise exception 'Invalid status'; end if;
  select role into t_role from public.profiles where id = p_target;
  if t_role is null then raise exception 'User not found'; end if;
  if t_role = 'admin' then raise exception 'Admins cannot be restricted'; end if;
  if t_role = 'moderator' and not public.is_admin() then raise exception 'Only an admin can act on a moderator'; end if;
  if p_status = 'banned' and not public.is_admin() then raise exception 'Only an admin can ban'; end if;
  d := coalesce(nullif(p_days, 0), 7);
  if not public.is_admin() and d > 30 then d := 30; end if;
  update public.profiles
    set status = p_status,
        status_reason = case when p_status = 'active' then null else p_reason end,
        suspended_until = case when p_status = 'suspended' then now() + make_interval(days => d) else null end
    where id = p_target;
  if p_purge then
    delete from public.posts where author = p_target;
    delete from public.comments where author = p_target;
    delete from public.opportunities where author = p_target;
  end if;
  insert into public.mod_actions (actor, action, target_user, reason, details)
    values (auth.uid(), 'status:' || p_status, p_target, p_reason, jsonb_build_object('days', case when p_status = 'suspended' then d else null end, 'purge', p_purge));
end $$;

create or replace function public.resolve_report(p_id bigint, p_status text, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare t uuid;
begin
  if not public.is_staff() then raise exception 'Not allowed'; end if;
  if p_status not in ('resolved','dismissed') then raise exception 'Invalid status'; end if;
  update public.reports set status = p_status, handled_by = auth.uid(), handled_at = now(), handled_note = p_note where id = p_id returning target_user into t;
  insert into public.mod_actions (actor, action, target_user, target_ref, reason) values (auth.uid(), 'report:' || p_status, t, p_id::text, p_note);
end $$;

-- only signed-in users may call these
do $$
declare f text;
begin
  foreach f in array array[
    'my_standing()', 'staff_members(text,text)', 'block_user(uuid)', 'unblock_user(uuid)',
    'staff_delete_content(text,bigint,text)', 'set_user_status(uuid,text,text,int,boolean)', 'resolve_report(bigint,text,text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array['is_staff()','is_admin()','can_read()','can_write()','has_block(uuid,uuid)','blocked_by(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- =====================================================================
-- 6. RATE LIMITS (stop spam bursts)
-- =====================================================================
create or replace function public.rate_limit() returns trigger language plpgsql security definer set search_path = public as $$
declare col text := tg_argv[0]; lim int := tg_argv[1]::int; win interval := tg_argv[2]::interval; uid uuid; n int;
begin
  if public.is_staff() then return new; end if;
  uid := (to_jsonb(new) ->> col)::uuid;
  execute format('select count(*) from %I.%I where %I = $1 and created_at > now() - $2', tg_table_schema, tg_table_name, col) into n using uid, win;
  if n >= lim then raise exception 'You are doing that too fast. Please wait a little and try again.'; end if;
  return new;
end $$;
drop trigger if exists rl_posts on public.posts;
create trigger rl_posts before insert on public.posts for each row execute function public.rate_limit('author', '10', '1 hour');
drop trigger if exists rl_comments on public.comments;
create trigger rl_comments before insert on public.comments for each row execute function public.rate_limit('author', '40', '1 hour');
drop trigger if exists rl_messages on public.messages;
create trigger rl_messages before insert on public.messages for each row execute function public.rate_limit('sender', '120', '1 hour');
drop trigger if exists rl_opps on public.opportunities;
create trigger rl_opps before insert on public.opportunities for each row execute function public.rate_limit('author', '5', '1 day');
drop trigger if exists rl_reports on public.reports;
create trigger rl_reports before insert on public.reports for each row execute function public.rate_limit('reporter', '20', '1 day');

-- =====================================================================
-- 7. IMAGE STORAGE (images only, no video)
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', true, 2097152, array['image/jpeg','image/png','image/webp']),
  ('post-images', 'post-images', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('covers', 'covers', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "lk upload own images" on storage.objects;
create policy "lk upload own images" on storage.objects for insert to authenticated
  with check (bucket_id in ('avatars','post-images','covers') and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.can_write()));
drop policy if exists "lk delete own images" on storage.objects;
create policy "lk delete own images" on storage.objects for delete to authenticated
  using (bucket_id in ('avatars','post-images','covers') and (storage.foldername(name))[1] = (select auth.uid())::text);

-- =====================================================================
-- 8. NEW ACCOUNTS (auto profile; unapproved email domains wait for approval)
-- =====================================================================
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username, full_name, status)
  values (new.id,
    lower(regexp_replace(split_part(new.email, '@', 1), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(replace(new.id::text, '-', ''), 1, 4),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    case when not exists (select 1 from public.allowed_email_domains)
           or lower(split_part(new.email, '@', 2)) in (select lower(domain) from public.allowed_email_domains)
         then 'active' else 'pending' end)
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

insert into public.profiles (id, username, full_name)
select id, lower(regexp_replace(split_part(email, '@', 1), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(replace(id::text, '-', ''), 1, 4), split_part(email, '@', 1)
from auth.users on conflict do nothing;

-- =====================================================================
-- 9. ONE-TIME SETUP (run these separately, with YOUR values)
-- =====================================================================
-- Make yourself the admin:
--   update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'YOUR-EMAIL@example.com');
-- Make someone a moderator:
--   update public.profiles set role = 'moderator' where id = (select id from auth.users where email = 'TEACHER@example.com');
-- Approve only your university's email domain automatically (others wait for approval):
--   insert into public.allowed_email_domains (domain) values ('usindh.edu.pk') on conflict do nothing;
