-- J-Linkup (mini LinkedIn) full schema. Safe to run more than once.
-- Supabase dashboard > SQL Editor > New query > paste > Run.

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

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.comments enable row level security;
alter table public.follows enable row level security;
alter table public.opportunities enable row level security;
alter table public.connections enable row level security;
alter table public.messages enable row level security;

do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public'
    and tablename in ('profiles','posts','post_likes','comments','follows','opportunities','connections','messages')
    and policyname like 'lk %' loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;
-- remove policies from the first version of this schema
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public'
    and tablename in ('profiles','posts','post_likes','comments','follows','opportunities')
    and policyname not like 'lk %' loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

create policy "lk profiles read" on public.profiles for select to authenticated using (true);
create policy "lk profiles insert" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "lk profiles update" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "lk posts read" on public.posts for select to authenticated using (true);
create policy "lk posts insert" on public.posts for insert to authenticated with check (author = (select auth.uid()));
create policy "lk posts delete" on public.posts for delete to authenticated using (author = (select auth.uid()));

create policy "lk likes read" on public.post_likes for select to authenticated using (true);
create policy "lk likes insert" on public.post_likes for insert to authenticated with check (user_id = (select auth.uid()));
create policy "lk likes delete" on public.post_likes for delete to authenticated using (user_id = (select auth.uid()));

create policy "lk comments read" on public.comments for select to authenticated using (true);
create policy "lk comments insert" on public.comments for insert to authenticated with check (author = (select auth.uid()));
create policy "lk comments delete" on public.comments for delete to authenticated using (author = (select auth.uid()));

create policy "lk follows read" on public.follows for select to authenticated using (true);
create policy "lk follows insert" on public.follows for insert to authenticated with check (follower = (select auth.uid()));
create policy "lk follows delete" on public.follows for delete to authenticated using (follower = (select auth.uid()));

create policy "lk opps read" on public.opportunities for select to authenticated using (true);
create policy "lk opps insert" on public.opportunities for insert to authenticated with check (author = (select auth.uid()));
create policy "lk opps delete" on public.opportunities for delete to authenticated using (author = (select auth.uid()));

-- connections: only the two people involved can see them
create policy "lk conn read" on public.connections for select to authenticated using (requester = (select auth.uid()) or receiver = (select auth.uid()));
create policy "lk conn insert" on public.connections for insert to authenticated with check (requester = (select auth.uid()) and status = 'pending');
create policy "lk conn accept" on public.connections for update to authenticated using (receiver = (select auth.uid())) with check (receiver = (select auth.uid()));
create policy "lk conn delete" on public.connections for delete to authenticated using (requester = (select auth.uid()) or receiver = (select auth.uid()));
revoke update on public.connections from authenticated;
grant update (status) on public.connections to authenticated;

-- messages: private between sender and receiver
create policy "lk msg read" on public.messages for select to authenticated using (sender = (select auth.uid()) or receiver = (select auth.uid()));
create policy "lk msg insert" on public.messages for insert to authenticated with check (sender = (select auth.uid()));
create policy "lk msg mark read" on public.messages for update to authenticated using (receiver = (select auth.uid())) with check (receiver = (select auth.uid()));
revoke update on public.messages from authenticated;
grant update (read_at) on public.messages to authenticated;

-- Image storage: images only (no video), small size limits
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', true, 2097152, array['image/jpeg','image/png','image/webp']),
  ('post-images', 'post-images', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('covers', 'covers', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "lk upload own images" on storage.objects;
create policy "lk upload own images" on storage.objects for insert to authenticated
  with check (bucket_id in ('avatars','post-images','covers') and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "lk delete own images" on storage.objects;
create policy "lk delete own images" on storage.objects for delete to authenticated
  using (bucket_id in ('avatars','post-images','covers') and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Auto-create a profile for every new account (and for existing ones)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username, full_name)
  values (new.id,
    lower(regexp_replace(split_part(new.email, '@', 1), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(replace(new.id::text, '-', ''), 1, 4),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)))
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

insert into public.profiles (id, username, full_name)
select id, lower(regexp_replace(split_part(email, '@', 1), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(replace(id::text, '-', ''), 1, 4), split_part(email, '@', 1)
from auth.users on conflict do nothing;
