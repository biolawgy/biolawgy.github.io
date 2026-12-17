-- Lets teachers create folders in Resources. Run once in Supabase SQL Editor.
alter table public.resources drop constraint if exists resources_kind_check;
alter table public.resources add constraint resources_kind_check check (kind in ('link', 'file', 'folder'));
alter table public.resources alter column topic set default '';
