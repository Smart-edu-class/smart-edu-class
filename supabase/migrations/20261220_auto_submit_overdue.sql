-- SMART EDU CLASS: otomatis menutup tugas yang melewati tenggat
-- Jalankan sekali melalui Supabase SQL Editor setelah backup database.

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
AS $$
DECLARE
  v_count integer := 0;
BEGIN
  -- Tutup kiriman yang masih dikerjakan; pertahankan jawaban yang sudah ada.
  UPDATE public.assessment_submissions s
  SET status = 'submitted',
      submitted_at = COALESCE(s.submitted_at, now()),
      is_auto_submitted = true
  FROM public.assessments a
  WHERE a.id = s.assessment_id
    AND a.status = 'published'
    AND a.due_at IS NOT NULL
    AND a.due_at <= now()
    AND s.status = 'in_progress'
    AND s.is_auto_submitted = false;

  GET DIAGNOSTICS v_count = ROW_COUNT;

  -- Buat catatan otomatis bagi siswa aktif yang belum memiliki kiriman.
  INSERT INTO public.assessment_submissions
    (assessment_id, student_id, status, submitted_at, is_auto_submitted)
  SELECT a.id, e.student_id, 'submitted', now(), true
  FROM public.assessments a
  JOIN public.enrollments e ON e.class_id = a.class_id
  WHERE a.status = 'published'
    AND a.due_at IS NOT NULL
    AND a.due_at <= now()
    AND e.status = 'active'
    AND NOT EXISTS (
      SELECT 1
      FROM public.assessment_submissions s
      WHERE s.assessment_id = a.id
        AND s.student_id = e.student_id
    )
  ON CONFLICT (assessment_id, student_id) DO NOTHING;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- Jalankan otomatis setiap menit memakai pg_cron (tersedia di Supabase).
CREATE EXTENSION IF NOT EXISTS pg_cron;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'smart-edu-auto-submit-overdue') THEN
    PERFORM cron.unschedule('smart-edu-auto-submit-overdue');
  END IF;

  PERFORM cron.schedule(
    'smart-edu-auto-submit-overdue',
    '* * * * *',
    $job$SELECT public.auto_submit_overdue_assessments();$job$
  );
END;
$$;
