alter table if exists public."AttendanceRecord" enable row level security;

drop policy if exists "authenticated can read AttendanceRecord" on public."AttendanceRecord";
create policy "authenticated can read AttendanceRecord"
on public."AttendanceRecord"
for select
to authenticated
using (
  lower(coalesce(student_email, created_by, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
  or exists (
    select 1
    from public."Subject" s
    where s.id = "AttendanceRecord".subject_id
      and (
        lower(coalesce(s.teacher_email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
        or lower(split_part(coalesce(s.teacher_email, ''), '@', 1)) = lower(split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1))
        or lower(coalesce(s.created_by, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
        or lower(coalesce(s.teacher, '')) = lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', ''))
      )
  )
);

drop policy if exists "teachers and admins can create AttendanceRecord" on public."AttendanceRecord";
create policy "teachers and admins can create AttendanceRecord"
on public."AttendanceRecord"
for insert
to authenticated
with check (
  lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'role', 'student')) in ('teacher', 'admin')
  and exists (
    select 1
    from public."Subject" s
    where s.id = "AttendanceRecord".subject_id
      and (
        lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'role', 'student')) = 'admin'
        or lower(coalesce(s.teacher_email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
        or lower(split_part(coalesce(s.teacher_email, ''), '@', 1)) = lower(split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1))
        or lower(coalesce(s.created_by, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
        or lower(coalesce(s.teacher, '')) = lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', ''))
      )
  )
  and exists (
    select 1
    from public."Enrollment" e
    where e.subject_id = "AttendanceRecord".subject_id
      and lower(coalesce(e.status, 'active')) <> 'dropped'
      and (
        lower(coalesce(e.student_email, e.created_by, '')) = lower(coalesce("AttendanceRecord".student_email, "AttendanceRecord".created_by, ''))
        or lower(coalesce(e.student_id::text, '')) = lower(coalesce("AttendanceRecord".student_id::text, ''))
      )
  )
);

drop policy if exists "teachers and admins can update AttendanceRecord" on public."AttendanceRecord";
create policy "teachers and admins can update AttendanceRecord"
on public."AttendanceRecord"
for update
to authenticated
using (
  lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'role', 'student')) in ('teacher', 'admin')
  and exists (
    select 1
    from public."Subject" s
    where s.id = "AttendanceRecord".subject_id
      and (
        lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'role', 'student')) = 'admin'
        or lower(coalesce(s.teacher_email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
        or lower(split_part(coalesce(s.teacher_email, ''), '@', 1)) = lower(split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1))
        or lower(coalesce(s.created_by, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
        or lower(coalesce(s.teacher, '')) = lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', ''))
      )
  )
)
with check (
  lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'role', 'student')) in ('teacher', 'admin')
  and exists (
    select 1
    from public."Subject" s
    where s.id = "AttendanceRecord".subject_id
      and (
        lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'role', 'student')) = 'admin'
        or lower(coalesce(s.teacher_email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
        or lower(split_part(coalesce(s.teacher_email, ''), '@', 1)) = lower(split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1))
        or lower(coalesce(s.created_by, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
        or lower(coalesce(s.teacher, '')) = lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', ''))
      )
  )
  and exists (
    select 1
    from public."Enrollment" e
    where e.subject_id = "AttendanceRecord".subject_id
      and lower(coalesce(e.status, 'active')) <> 'dropped'
      and (
        lower(coalesce(e.student_email, e.created_by, '')) = lower(coalesce("AttendanceRecord".student_email, "AttendanceRecord".created_by, ''))
        or lower(coalesce(e.student_id::text, '')) = lower(coalesce("AttendanceRecord".student_id::text, ''))
      )
  )
);

drop policy if exists "teachers and admins can delete AttendanceRecord" on public."AttendanceRecord";
create policy "teachers and admins can delete AttendanceRecord"
on public."AttendanceRecord"
for delete
to authenticated
using (
  lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'role', 'student')) in ('teacher', 'admin')
  and exists (
    select 1
    from public."Subject" s
    where s.id = "AttendanceRecord".subject_id
      and (
        lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'role', 'student')) = 'admin'
        or lower(coalesce(s.teacher_email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
        or lower(split_part(coalesce(s.teacher_email, ''), '@', 1)) = lower(split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1))
        or lower(coalesce(s.created_by, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
        or lower(coalesce(s.teacher, '')) = lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', ''))
      )
  )
);
