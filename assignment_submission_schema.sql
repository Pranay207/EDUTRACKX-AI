create table if not exists public."AssignmentSubmission" (
  id text primary key,
  assignment_id text not null,
  subject_id text not null,
  assignment_title text,
  student_email text,
  student_name text,
  submission_text text,
  file_name text,
  file_type text,
  file_data_url text,
  notes text,
  difficulty_rating numeric,
  time_taken_minutes numeric,
  status text default 'submitted',
  review_status text default 'pending',
  teacher_feedback text,
  awarded_score numeric,
  submitted_at timestamptz default now(),
  reviewed_at timestamptz,
  reviewed_by text,
  created_date timestamptz default now()
);

alter table public."AssignmentSubmission"
add column if not exists difficulty_rating numeric;

alter table public."AssignmentSubmission"
add column if not exists time_taken_minutes numeric;

alter table public."AssignmentSubmission" enable row level security;

drop policy if exists "authenticated can read AssignmentSubmission" on public."AssignmentSubmission";
create policy "authenticated can read AssignmentSubmission"
on public."AssignmentSubmission"
for select
to authenticated
using (true);

drop policy if exists "authenticated can create AssignmentSubmission" on public."AssignmentSubmission";
create policy "authenticated can create AssignmentSubmission"
on public."AssignmentSubmission"
for insert
to authenticated
with check (true);

drop policy if exists "authenticated can update AssignmentSubmission" on public."AssignmentSubmission";
create policy "authenticated can update AssignmentSubmission"
on public."AssignmentSubmission"
for update
to authenticated
using (true)
with check (true);
