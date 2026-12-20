-- SMART EDU CLASS: otomatis menutup tugas yang melewati tenggat
-- Jalankan sekali melalui Supabase SQL Editor setelah backup database.
-- Proses ini tidak menghapus jawaban siswa dan tidak mengurangi nilai otomatis.

ALTER TABLE public.assessment_submissions
  ADD COLUMN IF NOT EXISTS is_auto_submitted boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_assessments_due_published
  ON public.assessments (due_at)
  WHERE status = 'published' AND due_at IS NOT NULL;

CREATE OR REPLACE FUNCTION public.auto_submit_overdue_assessments()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_count integer := 0;
  v_inserted integer := 0;
BEGIN
  -- Tutup kiriman yang masih dikerjakan; jawaban yang sudah ada tetap dipertahankan.
  UPDATE public.assessment_submissions AS s
  SET status = 'submitted',
      submitted_at = COALESCE(s.submitted_at, now()),
      is_auto_submitted = true
  FROM public.assessments AS a
  WHERE a.id = s.assessment_id
    AND a.status = 'published'
    AND a.due_at IS NOT NULL
    AND a.due_at <= now()
    AND s.status = 'in_progress'
    AND s.is_auto_submitted = false;

  GET DIAGNOSTICS v_count = ROW_COUNT;

  -- Catat siswa aktif yang belum memiliki kiriman.
  -- Jawaban dibiarkan NULL; catatan ini bukan kiriman jawaban sungguhan.
  INSERT INTO public.assessment_submissions
    (assessment_id, student_id, status, submitted_at, is_auto_submitted)
  SELECT a.id, e.student_id, 'submitted', now(), true
  FROM public.assessments AS a
  JOIN public.enrollments AS e ON e.class_id = a.class_id
  WHERE a.status = 'published'
    AND a.due_at IS NOT NULL
    AND a.due_at <= now()
    AND e.status = 'active'
    AND NOT EXISTS (
      SELECT 1
      FROM public.assessment_submissions AS s
      WHERE s.assessment_id = a.id
        AND s.student_id = e.student_id
    );

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  RETURN v_count + v_inserted;
END;
$function$;

-- Jadwalkan pemeriksaan setiap menit menggunakan pg_cron yang tersedia di Supabase.
CREATE EXTENSION IF NOT EXISTS pg_cron;

DO $schedule$
DECLARE
  v_job_id bigint;
BEGIN
  SELECT jobid
    INTO v_job_id
  FROM cron.job
  WHERE jobname = 'smart-edu-auto-submit-overdue'
  LIMIT 1;

  IF v_job_id IS NOT NULL THEN
    PERFORM cron.unschedule(v_job_id);
  END IF;

  PERFORM cron.schedule(
    'smart-edu-auto-submit-overdue',
    '* * * * *',
    'SELECT public.auto_submit_overdue_assessments();'
  );
END;
$schedule$;
