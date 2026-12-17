-- Fix: "new row violates row-level security policy for table classes". Run once in Supabase SQL Editor.
drop policy if exists "classes read" on public.classes;
create policy "classes read" on public.classes for select to authenticated
  using (teacher_id = auth.uid() or public.in_class(id));
