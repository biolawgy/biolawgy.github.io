-- Fix: "permission denied for table profiles". Run once in Supabase SQL Editor.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
revoke all on public.teacher_emails from anon, authenticated;
