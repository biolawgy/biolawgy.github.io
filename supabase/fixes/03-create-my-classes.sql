-- Create A2, A1, A0 Biology with their weekly timetable. Run once in Supabase SQL Editor.
do $$
declare
  t uuid := (select id from public.profiles where role = 'teacher' order by created_at limit 1);
  c uuid;
  r record;
begin
  if t is null then raise exception 'No teacher account found. Check step B3.6 and B5.'; end if;
  for r in select * from (values
    ('A2 Biology', 1, '08:10', '08:55', '6-311'),
    ('A2 Biology', 2, '08:10', '08:55', '6-208'),
    ('A2 Biology', 3, '11:35', '12:20', '6-308'),
    ('A2 Biology', 4, '10:45', '11:30', '6-309'),
    ('A2 Biology', 4, '11:35', '12:20', '6-309'),
    ('A2 Biology', 5, '10:45', '11:30', '6-206'),
    ('A1 Biology', 1, '13:10', '13:55', '6-211'),
    ('A1 Biology', 1, '14:00', '14:45', '6-211'),
    ('A1 Biology', 3, '09:55', '10:40', '6-304'),
    ('A1 Biology', 4, '09:55', '10:40', '6-302'),
    ('A0 Biology', 1, '15:45', '16:30', '6-204'),
    ('A0 Biology', 2, '14:55', '15:40', '6-206'),
    ('A0 Biology', 2, '15:45', '16:30', '6-206'),
    ('A0 Biology', 3, '10:45', '11:30', '6-308')
  ) as v(cls, day, s, e, room) loop
    select id into c from public.classes where name = r.cls and teacher_id = t;
    if c is null then
      insert into public.classes (name, code, teacher_id)
      values (r.cls, upper(substr(md5(random()::text), 1, 6)), t) returning id into c;
    end if;
    insert into public.timetable (class_id, day, start_time, end_time, room)
    select c, r.day, r.s, r.e, r.room
    where not exists (select 1 from public.timetable x where x.class_id = c and x.day = r.day and x.start_time = r.s);
  end loop;
end $$;
select name, code as join_code from public.classes order by name;
