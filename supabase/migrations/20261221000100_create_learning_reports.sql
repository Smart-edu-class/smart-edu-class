-- Hasil Pembelajaran SMART EDU CLASS
-- Additive migration: does not alter the existing Raport Semester feature.

create table if not exists public.learning_reports (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  period_name text not null,
  academic_year text,
  semester text,
  report_data jsonb not null default '{}'::jsonb,
  status text not null default 'draft'
    check (status in ('draft', 'published')),
  created_by uuid not null references public.profiles(id),
  published_by uuid references public.profiles(id),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint learning_reports_student_class_period_key
    unique (student_id, class_id, period_name)
);

create index if not exists learning_reports_student_status_idx
  on public.learning_reports (student_id, status);

create index if not exists learning_reports_class_period_idx
  on public.learning_reports (class_id, period_name);

alter table public.learning_reports enable row level security;

drop policy if exists "learning_reports_manager_select" on public.learning_reports;
create policy "learning_reports_manager_select"
on public.learning_reports for select to authenticated
using (
  public.current_profile_role() = 'admin'
  or (
    public.current_profile_role() = 'guru'
    and exists (
      select 1
      from public.teachers t
      join public.class_teachers ct on ct.teacher_id = t.id
      where t.profile_id = auth.uid()
        and ct.class_id = learning_reports.class_id
    )
  )
);

drop policy if exists "learning_reports_manager_insert" on public.learning_reports;
create policy "learning_reports_manager_insert"
on public.learning_reports for insert to authenticated
with check (
  created_by = auth.uid()
  and (
    public.current_profile_role() = 'admin'
    or (
      public.current_profile_role() = 'guru'
      and exists (
        select 1
        from public.teachers t
        join public.class_teachers ct on ct.teacher_id = t.id
        where t.profile_id = auth.uid()
          and ct.class_id = learning_reports.class_id
      )
    )
  )
);

drop policy if exists "learning_reports_manager_update" on public.learning_reports;
create policy "learning_reports_manager_update"
on public.learning_reports for update to authenticated
using (
  public.current_profile_role() = 'admin'
  or (
    public.current_profile_role() = 'guru'
    and exists (
      select 1
      from public.teachers t
      join public.class_teachers ct on ct.teacher_id = t.id
      where t.profile_id = auth.uid()
        and ct.class_id = learning_reports.class_id
    )
  )
)
with check (
  public.current_profile_role() = 'admin'
  or (
    public.current_profile_role() = 'guru'
    and exists (
      select 1
      from public.teachers t
      join public.class_teachers ct on ct.teacher_id = t.id
      where t.profile_id = auth.uid()
        and ct.class_id = learning_reports.class_id
    )
  )
);

drop policy if exists "learning_reports_student_published_select" on public.learning_reports;
create policy "learning_reports_student_published_select"
on public.learning_reports for select to authenticated
using (
  status = 'published'
  and student_id = public.current_student_id()
);

-- No student insert, update, or delete policy is intentionally provided.
