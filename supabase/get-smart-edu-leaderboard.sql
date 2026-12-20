-- SMART EDU CLASS: secure aggregate leaderboard
-- Run this file once in Supabase SQL Editor before enabling the dashboard widget.
create or replace function public.get_smart_edu_leaderboard(p_period text default 'daily')
returns table(
 rank_no bigint,
 student_id uuid,
 student_name text,
 grade_level text,
 class_label text,
 average_score numeric,
 total_scores integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
 v_role text;
 v_now timestamp;
 v_start timestamptz;
 v_teacher_id uuid;
begin
 v_role := public.current_profile_role();
 if v_role not in ('admin','guru','siswa') then
  raise exception 'Akses leaderboard tidak diizinkan';
 end if;
 if p_period not in ('daily','monthly') then
  raise exception 'Periode leaderboard tidak valid';
 end if;
 v_now := now() at time zone 'Asia/Jakarta';
 if p_period = 'daily' then
  v_start := date_trunc('day',v_now) at time zone 'Asia/Jakarta';
 else
  v_start := date_trunc('month',v_now) at time zone 'Asia/Jakarta';
 end if;
 if v_role = 'guru' then
  select t.id into v_teacher_id
  from public.teachers t
  where t.profile_id = auth.uid()
  limit 1;
  if v_teacher_id is null then
   raise exception 'Profil guru tidak ditemukan';
  end if;
 end if;
 return query
 with scored as (
  select s.id as sid,
         coalesce(nullif(trim(p.full_name),''),'Siswa') as sname,
         s.grade_level::text as sgrade,
         avg(g.score)::numeric(6,2) as avg_score,
         count(g.id)::integer as score_count
  from public.grades g
  join public.students s on s.id = g.student_id
  join public.profiles p on p.id = s.profile_id
  where g.created_at >= v_start
    and g.score is not null
    and exists (
      select 1 from public.enrollments e
      where e.student_id = s.id and e.status = 'active'
    )
    and (
      v_role <> 'guru'
      or exists (
        select 1 from public.class_teachers ct
        where ct.class_id = g.class_id and ct.teacher_id = v_teacher_id
      )
    )
  group by s.id,p.full_name,s.grade_level
 ), named as (
  select sc.*,
         coalesce((
           select string_agg(distinct c.class_name, ', ' order by c.class_name)
           from public.enrollments e
           join public.classes c on c.id = e.class_id
           where e.student_id = sc.sid and e.status = 'active'
         ),'Kelas aktif') as classes
  from scored sc
 )
 select dense_rank() over(order by n.avg_score desc) as rank_no,
        n.sid,n.sname,n.sgrade,n.classes,n.avg_score,n.score_count
 from named n
 order by n.avg_score desc,n.sname asc;
end;
$$;

revoke all on function public.get_smart_edu_leaderboard(text) from public;
grant execute on function public.get_smart_edu_leaderboard(text) to authenticated;
