create extension if not exists pgcrypto;

create table if not exists "AttendanceSession" (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  status text not null default 'open',
  code text not null,
  subject_id text not null,
  subject_name text default '',
  teacher_email text not null,
  teacher_name text default '',
  date date not null,
  "startedAt" timestamptz not null,
  "expiresAt" timestamptz not null,
  "closedAt" timestamptz,
  "finalizedAt" timestamptz,
  approved_count integer not null default 0,
  rejected_count integer not null default 0,
  location_required boolean not null default false,
  geofence_radius_meters integer not null default 0,
  classroom_latitude double precision,
  classroom_longitude double precision,
  classroom_accuracy_meters integer,
  location_captured_at timestamptz
);

alter table "AttendanceSession"
  add column if not exists created_date timestamptz not null default now(),
  add column if not exists updated_date timestamptz not null default now(),
  add column if not exists status text not null default 'open',
  add column if not exists code text default '',
  add column if not exists subject_id text default '',
  add column if not exists subject_name text default '',
  add column if not exists teacher_email text default '',
  add column if not exists teacher_name text default '',
  add column if not exists date date,
  add column if not exists "startedAt" timestamptz,
  add column if not exists "expiresAt" timestamptz,
  add column if not exists "closedAt" timestamptz,
  add column if not exists "finalizedAt" timestamptz,
  add column if not exists approved_count integer not null default 0,
  add column if not exists rejected_count integer not null default 0,
  add column if not exists location_required boolean not null default false,
  add column if not exists geofence_radius_meters integer not null default 0,
  add column if not exists classroom_latitude double precision,
  add column if not exists classroom_longitude double precision,
  add column if not exists classroom_accuracy_meters integer,
  add column if not exists location_captured_at timestamptz;

create index if not exists attendance_session_subject_date_idx
  on "AttendanceSession" (subject_id, date);

create index if not exists attendance_session_teacher_idx
  on "AttendanceSession" (teacher_email, date desc);

create table if not exists "AttendanceCheckin" (
  id uuid primary key default gen_random_uuid(),
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  attendance_session_id uuid not null references "AttendanceSession"(id) on delete cascade,
  session_code text not null,
  subject_id text not null,
  subject_name text default '',
  teacher_email text default '',
  date date,
  student_email text not null,
  student_name text default '',
  student_id text default '',
  source text not null default 'student_portal',
  status text not null default 'pending',
  checked_in_at timestamptz not null default now(),
  approved_at timestamptz,
  approved_by text default '',
  rejected_at timestamptz,
  rejected_reason text default '',
  code_slice_offset integer not null default 0,
  network_verified boolean not null default false,
  network_connection_type text default 'unknown',
  network_effective_type text default 'unknown',
  browser_platform text default '',
  browser_language text default '',
  suspicious_reasons jsonb not null default '[]'::jsonb,
  location_required boolean not null default false,
  inside_geofence boolean not null default true,
  distance_from_class_meters integer not null default 0,
  geofence_radius_meters integer not null default 0,
  location_accuracy_meters integer not null default 0,
  location_captured_at timestamptz,
  student_latitude double precision,
  student_longitude double precision,
  location_source text default 'browser_geolocation'
);

alter table "AttendanceCheckin"
  add column if not exists created_date timestamptz not null default now(),
  add column if not exists updated_date timestamptz not null default now(),
  add column if not exists attendance_session_id uuid references "AttendanceSession"(id) on delete cascade,
  add column if not exists session_code text default '',
  add column if not exists subject_id text default '',
  add column if not exists subject_name text default '',
  add column if not exists teacher_email text default '',
  add column if not exists date date,
  add column if not exists student_email text default '',
  add column if not exists student_name text default '',
  add column if not exists student_id text default '',
  add column if not exists roll_number text default '',
  add column if not exists source text not null default 'student_portal',
  add column if not exists status text not null default 'pending',
  add column if not exists checked_in_at timestamptz not null default now(),
  add column if not exists approved_at timestamptz,
  add column if not exists approved_by text default '',
  add column if not exists rejected_at timestamptz,
  add column if not exists rejected_reason text default '',
  add column if not exists code_slice_offset integer not null default 0,
  add column if not exists network_verified boolean not null default false,
  add column if not exists network_connection_type text default 'unknown',
  add column if not exists network_effective_type text default 'unknown',
  add column if not exists browser_platform text default '',
  add column if not exists browser_language text default '',
  add column if not exists suspicious_reasons jsonb not null default '[]'::jsonb,
  add column if not exists location_required boolean not null default false,
  add column if not exists inside_geofence boolean not null default true,
  add column if not exists distance_from_class_meters integer not null default 0,
  add column if not exists geofence_radius_meters integer not null default 0,
  add column if not exists location_accuracy_meters integer not null default 0,
  add column if not exists location_captured_at timestamptz,
  add column if not exists student_latitude double precision,
  add column if not exists student_longitude double precision,
  add column if not exists location_source text default 'browser_geolocation';

create unique index if not exists attendance_checkin_session_student_uidx
  on "AttendanceCheckin" (attendance_session_id, student_email);

create index if not exists attendance_checkin_session_idx
  on "AttendanceCheckin" (attendance_session_id, created_date desc);

create index if not exists attendance_checkin_student_idx
  on "AttendanceCheckin" (student_email, created_date desc);

create or replace function set_updated_date()
returns trigger as $$
begin
  new.updated_date = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists attendance_session_set_updated_date on "AttendanceSession";
create trigger attendance_session_set_updated_date
before update on "AttendanceSession"
for each row execute function set_updated_date();

drop trigger if exists attendance_checkin_set_updated_date on "AttendanceCheckin";
create trigger attendance_checkin_set_updated_date
before update on "AttendanceCheckin"
for each row execute function set_updated_date();

alter table "AttendanceSession" enable row level security;
alter table "AttendanceCheckin" enable row level security;

drop policy if exists attendance_session_teacher_manage on "AttendanceSession";
create policy attendance_session_teacher_manage
on "AttendanceSession"
for all
to authenticated
using (
  lower(teacher_email) = lower(auth.jwt() ->> 'email')
  or lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'role', 'student')) in ('teacher', 'admin')
)
with check (
  lower(teacher_email) = lower(auth.jwt() ->> 'email')
  or lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'role', 'student')) in ('teacher', 'admin')
);

drop policy if exists attendance_session_student_read on "AttendanceSession";
create policy attendance_session_student_read
on "AttendanceSession"
for select
to authenticated
using (
  exists (
    select 1
    from "Enrollment" e
    where e.subject_id = "AttendanceSession".subject_id
      and lower(coalesce(e.status, 'active')) <> 'dropped'
      and (
        lower(coalesce(e.student_email, e.created_by, '')) = lower(auth.jwt() ->> 'email')
      )
  )
);

drop policy if exists attendance_checkin_teacher_manage on "AttendanceCheckin";
create policy attendance_checkin_teacher_manage
on "AttendanceCheckin"
for all
to authenticated
using (
  lower(coalesce(teacher_email, '')) = lower(auth.jwt() ->> 'email')
  or lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'role', 'student')) in ('teacher', 'admin')
)
with check (
  lower(coalesce(teacher_email, '')) = lower(auth.jwt() ->> 'email')
  or lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'role', 'student')) in ('teacher', 'admin')
);

drop policy if exists attendance_checkin_student_read on "AttendanceCheckin";
create policy attendance_checkin_student_read
on "AttendanceCheckin"
for select
to authenticated
using (
  lower(student_email) = lower(auth.jwt() ->> 'email')
  or lower(coalesce(student_id, '')) = lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'student_id', auth.jwt() ->> 'sub', ''))
  or lower(coalesce(roll_number, '')) = lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'roll_number', ''))
);

drop policy if exists attendance_checkin_student_insert on "AttendanceCheckin";
create policy attendance_checkin_student_insert
on "AttendanceCheckin"
for insert
to authenticated
with check (
  lower(student_email) = lower(auth.jwt() ->> 'email')
  or lower(coalesce(student_id, '')) = lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'student_id', auth.jwt() ->> 'sub', ''))
  or lower(coalesce(roll_number, '')) = lower(coalesce(auth.jwt() -> 'user_metadata' ->> 'roll_number', ''))
);
