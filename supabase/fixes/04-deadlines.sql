-- Adds deadlines (homework due dates). Run once in Supabase SQL Editor.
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
