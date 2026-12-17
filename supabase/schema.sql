-- ClassHub database setup (Phase 1).
-- Run once in Supabase: SQL Editor > New query > paste all > Run.
-- STEP 1: put YOUR teacher email below before running.

create table if not exists public.teacher_emails (email text primary key);
insert into public.teacher_emails (email) values ('YOUR_EMAIL@example.com')
  on conflict do nothing;

-- ---------------------------------------------------------------- tables
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '',
  login text not null default '',
  role text not null default 'student' check (role in ('teacher', 'student')),
  created_at timestamptz not null default now()
);

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,
  teacher_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.enrollments (
  class_id uuid references public.classes on delete cascade,
  student_id uuid references public.profiles on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (class_id, student_id)
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes on delete cascade,
  title text not null,
  body text not null default '',
  pinned boolean not null default false,
  author_id uuid references public.profiles on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.timetable (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes on delete cascade,
  day int not null check (day between 1 and 7),
  start_time text not null,
  end_time text not null,
  room text not null default '',
  note text not null default ''
);

create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes on delete cascade,
  title text not null,
  topic text not null default '',
  kind text not null check (kind in ('link', 'file', 'folder')),
  url text not null,
  path text,
  file_name text,
  created_at timestamptz not null default now()
);

-- -------------------------------------------- new user -> profile row
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, login, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    split_part(new.email, '@', 1),
    case when exists (select 1 from public.teacher_emails t where lower(t.email) = lower(new.email))
         then 'teacher' else 'student' end
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------ helper checks
create or replace function public.is_teacher() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'teacher');
$$;

create or replace function public.teaches(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from classes where id = cid and teacher_id = auth.uid());
$$;

create or replace function public.in_class(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.teaches(cid)
      or exists (select 1 from enrollments where class_id = cid and student_id = auth.uid());
$$;

create or replace function public.class_code_exists(p_code text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from classes where code = upper(p_code));
$$;

create or replace function public.join_class(p_code text) returns public.classes
language plpgsql security definer set search_path = public as $$
declare c public.classes;
begin
  select * into c from classes where code = upper(p_code);
  if c.id is null then raise exception 'Class code not found'; end if;
  insert into enrollments (class_id, student_id) values (c.id, auth.uid()) on conflict do nothing;
  return c;
end $$;

-- ------------------------------------------------- row level security
alter table public.teacher_emails enable row level security;  -- no policies: nobody reads it from the app
alter table public.profiles      enable row level security;
alter table public.classes       enable row level security;
alter table public.enrollments   enable row level security;
alter table public.announcements enable row level security;
alter table public.timetable     enable row level security;
alter table public.resources     enable row level security;

drop policy if exists "profiles read"   on public.profiles;
drop policy if exists "profiles update" on public.profiles;
create policy "profiles read"   on public.profiles for select to authenticated using (true);
create policy "profiles update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));

drop policy if exists "classes read"   on public.classes;
drop policy if exists "classes insert" on public.classes;
drop policy if exists "classes change" on public.classes;
drop policy if exists "classes delete" on public.classes;
create policy "classes read"   on public.classes for select to authenticated using (teacher_id = auth.uid() or public.in_class(id));
create policy "classes insert" on public.classes for insert to authenticated with check (public.is_teacher() and teacher_id = auth.uid());
create policy "classes change" on public.classes for update to authenticated using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());
create policy "classes delete" on public.classes for delete to authenticated using (teacher_id = auth.uid());

drop policy if exists "enrol read"   on public.enrollments;
drop policy if exists "enrol delete" on public.enrollments;
create policy "enrol read"   on public.enrollments for select to authenticated using (student_id = auth.uid() or public.teaches(class_id));
create policy "enrol delete" on public.enrollments for delete to authenticated using (public.teaches(class_id));

-- announcements, timetable, resources: class members read, class teacher writes
do $$
declare t text;
begin
  foreach t in array array['announcements', 'timetable', 'resources'] loop
    execute format('drop policy if exists "%1$s read" on public.%1$s', t);
    execute format('drop policy if exists "%1$s write" on public.%1$s', t);
    execute format('create policy "%1$s read" on public.%1$s for select to authenticated using (public.in_class(class_id))', t);
    execute format('create policy "%1$s write" on public.%1$s for all to authenticated using (public.teaches(class_id)) with check (public.teaches(class_id))', t);
  end loop;
end $$;

-- ------------------------------------------------------- deadlines
create table if not exists public.deadlines (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes on delete cascade,
  title text not null,
  details text not null default '',
  due_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.deadlines enable row level security;
drop policy if exists "deadlines read" on public.deadlines;
drop policy if exists "deadlines write" on public.deadlines;
create policy "deadlines read" on public.deadlines for select to authenticated using (public.in_class(class_id));
create policy "deadlines write" on public.deadlines for all to authenticated using (public.teaches(class_id)) with check (public.teaches(class_id));
grant select, insert, update, delete on public.deadlines to authenticated;

-- ---------------------------------------------------- file storage
insert into storage.buckets (id, name, public) values ('resources', 'resources', true)
  on conflict (id) do nothing;

drop policy if exists "resources upload" on storage.objects;
drop policy if exists "resources remove" on storage.objects;
create policy "resources upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'resources' and public.is_teacher());
create policy "resources remove" on storage.objects for delete to authenticated
  using (bucket_id = 'resources' and public.is_teacher());

-- ---------------------------------------------------- table permissions
-- New Supabase projects do not give these automatically. Row level security (above) still decides which rows.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
revoke all on public.teacher_emails from anon, authenticated;
