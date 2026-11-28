-- ============================================================================
-- EVOLVIA AI — Supabase PostgreSQL Schema
-- ============================================================================
-- 14 core tables + triggers + Row Level Security (RLS) + idempotent progression
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 1. education_boards
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.education_boards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  min_class SMALLINT NOT NULL DEFAULT 1 CHECK (min_class >= 1),
  max_class SMALLINT NOT NULL DEFAULT 12 CHECK (max_class <= 12 AND max_class >= min_class),
  supported_languages TEXT[] NOT NULL DEFAULT ARRAY['English', 'Tamil'],
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_education_boards_updated_at
  BEFORE UPDATE ON public.education_boards
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 2. academic_years
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.academic_years (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id UUID NOT NULL REFERENCES public.education_boards(id) ON DELETE RESTRICT,
  label TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  promotion_date DATE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_academic_year_dates CHECK (end_date > start_date AND promotion_date >= start_date),
  CONSTRAINT uq_board_academic_year_label UNIQUE (board_id, label)
);

CREATE INDEX IF NOT EXISTS idx_academic_years_board_start
  ON public.academic_years(board_id, start_date);

CREATE TRIGGER trg_academic_years_updated_at
  BEFORE UPDATE ON public.academic_years
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 3. student_profiles
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.student_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  school_name TEXT NOT NULL CHECK (char_length(trim(school_name)) >= 2),
  board_id UUID NOT NULL REFERENCES public.education_boards(id) ON DELETE RESTRICT,
  current_class SMALLINT NOT NULL CHECK (current_class BETWEEN 1 AND 12),
  current_academic_year_id UUID NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  preferred_language TEXT NOT NULL DEFAULT 'English' CHECK (preferred_language IN ('English', 'Tamil')),
  date_of_birth DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_student_profiles_updated_at
  BEFORE UPDATE ON public.student_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 4. student_enrollments
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.student_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  board_id UUID NOT NULL REFERENCES public.education_boards(id) ON DELETE RESTRICT,
  academic_year_id UUID NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  class_number SMALLINT NOT NULL CHECK (class_number BETWEEN 1 AND 12),
  school_name TEXT NOT NULL CHECK (char_length(trim(school_name)) >= 2),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'repeated', 'transferred')),
  is_current BOOLEAN NOT NULL DEFAULT TRUE,
  promoted_from_enrollment_id UUID REFERENCES public.student_enrollments(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_student_academic_year UNIQUE (student_id, academic_year_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_student_one_current_enrollment
  ON public.student_enrollments(student_id)
  WHERE is_current = TRUE;

CREATE INDEX IF NOT EXISTS idx_student_enrollments_student
  ON public.student_enrollments(student_id, created_at DESC);

CREATE TRIGGER trg_student_enrollments_updated_at
  BEFORE UPDATE ON public.student_enrollments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 5. subjects
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id UUID NOT NULL REFERENCES public.education_boards(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name_en TEXT NOT NULL,
  name_ta TEXT,
  min_class SMALLINT NOT NULL DEFAULT 1 CHECK (min_class BETWEEN 1 AND 12),
  max_class SMALLINT NOT NULL DEFAULT 12 CHECK (max_class BETWEEN 1 AND 12 AND max_class >= min_class),
  default_max_marks NUMERIC(6,2) NOT NULL DEFAULT 100 CHECK (default_max_marks > 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_board_subject_code UNIQUE (board_id, code)
);

CREATE INDEX IF NOT EXISTS idx_subjects_board_class
  ON public.subjects(board_id, min_class, max_class);

CREATE TRIGGER trg_subjects_updated_at
  BEFORE UPDATE ON public.subjects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 6. grading_rules
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.grading_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id UUID NOT NULL REFERENCES public.education_boards(id) ON DELETE CASCADE,
  min_class SMALLINT NOT NULL DEFAULT 1 CHECK (min_class BETWEEN 1 AND 12),
  max_class SMALLINT NOT NULL DEFAULT 12 CHECK (max_class BETWEEN 1 AND 12 AND max_class >= min_class),
  grade_label TEXT NOT NULL,
  min_percentage NUMERIC(5,2) NOT NULL CHECK (min_percentage >= 0 AND min_percentage <= 100),
  max_percentage NUMERIC(5,2) NOT NULL CHECK (max_percentage >= min_percentage AND max_percentage <= 100),
  grade_point NUMERIC(4,2),
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_grading_rules_board
  ON public.grading_rules(board_id, min_class, max_class);

CREATE TRIGGER trg_grading_rules_updated_at
  BEFORE UPDATE ON public.grading_rules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 7. assessments
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  enrollment_id UUID REFERENCES public.student_enrollments(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  assessment_type TEXT NOT NULL DEFAULT 'Unit Test'
    CHECK (assessment_type IN ('Unit Test', 'Midterm', 'Quarterly', 'Half-Yearly', 'Annual', 'Assignment', 'Practical', 'Other')),
  assessment_date DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assessments_student_date
  ON public.assessments(student_id, assessment_date DESC);

CREATE TRIGGER trg_assessments_updated_at
  BEFORE UPDATE ON public.assessments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 8. marks
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.marks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  obtained_marks NUMERIC(6,2) NOT NULL CHECK (obtained_marks >= 0),
  max_marks NUMERIC(6,2) NOT NULL CHECK (max_marks > 0),
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_marks_valid CHECK (obtained_marks <= max_marks),
  CONSTRAINT uq_assessment_subject UNIQUE (assessment_id, subject_id)
);

CREATE INDEX IF NOT EXISTS idx_marks_student_subject
  ON public.marks(student_id, subject_id);

CREATE TRIGGER trg_marks_updated_at
  BEFORE UPDATE ON public.marks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 9. timetable_entries
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.timetable_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Sunday .. 6=Saturday
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  session_type TEXT NOT NULL DEFAULT 'Class'
    CHECK (session_type IN ('Class', 'Self Study', 'Revision', 'Lab', 'Tuition', 'Practice')),
  location TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_timetable_time CHECK (end_time > start_time)
);

CREATE INDEX IF NOT EXISTS idx_timetable_student_day
  ON public.timetable_entries(student_id, day_of_week, start_time);

CREATE TRIGGER trg_timetable_entries_updated_at
  BEFORE UPDATE ON public.timetable_entries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 10. student_tasks (Homework Management)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.student_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  description TEXT,
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_student_tasks_student_due
  ON public.student_tasks(student_id, status, due_date);

CREATE TRIGGER trg_student_tasks_updated_at
  BEFORE UPDATE ON public.student_tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 11. exams
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.exams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  exam_name TEXT NOT NULL CHECK (char_length(trim(exam_name)) >= 2),
  category TEXT NOT NULL DEFAULT 'Subject Exam',
  exam_date DATE NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_exams_student_date
  ON public.exams(student_id, exam_date);

CREATE TRIGGER trg_exams_updated_at
  BEFORE UPDATE ON public.exams
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 12. student_notes
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.student_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 1),
  content TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_student_notes_student_updated
  ON public.student_notes(student_id, updated_at DESC);

CREATE TRIGGER trg_student_notes_updated_at
  BEFORE UPDATE ON public.student_notes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 13. study_plans
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.study_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  plan_type TEXT NOT NULL DEFAULT 'daily' CHECK (plan_type IN ('daily', 'weekly')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_ai_generated BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_study_plan_dates CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_study_plans_student_dates
  ON public.study_plans(student_id, start_date DESC);

CREATE TRIGGER trg_study_plans_updated_at
  BEFORE UPDATE ON public.study_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 14. study_plan_sessions
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.study_plan_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student_profiles(id) ON DELETE CASCADE,
  study_plan_id UUID NOT NULL REFERENCES public.study_plans(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  topic TEXT NOT NULL CHECK (char_length(trim(topic)) >= 1),
  session_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_study_session_time CHECK (end_time > start_time)
);

CREATE INDEX IF NOT EXISTS idx_study_plan_sessions_student_date
  ON public.study_plan_sessions(student_id, session_date, start_time);

CREATE TRIGGER trg_study_plan_sessions_updated_at
  BEFORE UPDATE ON public.study_plan_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
ALTER TABLE public.education_boards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grading_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetable_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_plan_sessions ENABLE ROW LEVEL SECURITY;

-- Reference tables: read-only for authenticated & anon users; no client writes
CREATE POLICY "ref_boards_select" ON public.education_boards
  FOR SELECT TO anon, authenticated USING (TRUE);

CREATE POLICY "ref_years_select" ON public.academic_years
  FOR SELECT TO anon, authenticated USING (TRUE);

CREATE POLICY "ref_subjects_select" ON public.subjects
  FOR SELECT TO anon, authenticated USING (TRUE);

CREATE POLICY "ref_grading_select" ON public.grading_rules
  FOR SELECT TO anon, authenticated USING (TRUE);

-- Student profiles: strictly own record
CREATE POLICY "profiles_select_own" ON public.student_profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "profiles_insert_own" ON public.student_profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON public.student_profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_delete_own" ON public.student_profiles
  FOR DELETE TO authenticated USING (auth.uid() = id);

-- Student enrollments
CREATE POLICY "enrollments_select_own" ON public.student_enrollments
  FOR SELECT TO authenticated USING (auth.uid() = student_id);
CREATE POLICY "enrollments_insert_own" ON public.student_enrollments
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = student_id);
CREATE POLICY "enrollments_update_own" ON public.student_enrollments
  FOR UPDATE TO authenticated USING (auth.uid() = student_id) WITH CHECK (auth.uid() = student_id);
CREATE POLICY "enrollments_delete_own" ON public.student_enrollments
  FOR DELETE TO authenticated USING (auth.uid() = student_id);

-- Assessments
CREATE POLICY "assessments_select_own" ON public.assessments
  FOR SELECT TO authenticated USING (auth.uid() = student_id);
CREATE POLICY "assessments_insert_own" ON public.assessments
  FOR INSERT TO authenticated WITH CHECK (
    auth.uid() = student_id
    AND (
      enrollment_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.student_enrollments se
        WHERE se.id = enrollment_id AND se.student_id = auth.uid()
      )
    )
  );
CREATE POLICY "assessments_update_own" ON public.assessments
  FOR UPDATE TO authenticated
  USING (auth.uid() = student_id)
  WITH CHECK (
    auth.uid() = student_id
    AND (
      enrollment_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.student_enrollments se
        WHERE se.id = enrollment_id AND se.student_id = auth.uid()
      )
    )
  );
CREATE POLICY "assessments_delete_own" ON public.assessments
  FOR DELETE TO authenticated USING (auth.uid() = student_id);

-- Marks (verify both student_id and assessment ownership)
CREATE POLICY "marks_select_own" ON public.marks
  FOR SELECT TO authenticated USING (auth.uid() = student_id);
CREATE POLICY "marks_insert_own" ON public.marks
  FOR INSERT TO authenticated WITH CHECK (
    auth.uid() = student_id
    AND EXISTS (
      SELECT 1 FROM public.assessments a
      WHERE a.id = assessment_id AND a.student_id = auth.uid()
    )
  );
CREATE POLICY "marks_update_own" ON public.marks
  FOR UPDATE TO authenticated
  USING (auth.uid() = student_id)
  WITH CHECK (
    auth.uid() = student_id
    AND EXISTS (
      SELECT 1 FROM public.assessments a
      WHERE a.id = assessment_id AND a.student_id = auth.uid()
    )
  );
CREATE POLICY "marks_delete_own" ON public.marks
  FOR DELETE TO authenticated USING (auth.uid() = student_id);

-- Timetable entries
CREATE POLICY "timetable_select_own" ON public.timetable_entries
  FOR SELECT TO authenticated USING (auth.uid() = student_id);
CREATE POLICY "timetable_insert_own" ON public.timetable_entries
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = student_id);
CREATE POLICY "timetable_update_own" ON public.timetable_entries
  FOR UPDATE TO authenticated USING (auth.uid() = student_id) WITH CHECK (auth.uid() = student_id);
CREATE POLICY "timetable_delete_own" ON public.timetable_entries
  FOR DELETE TO authenticated USING (auth.uid() = student_id);

-- Student tasks (homework)
CREATE POLICY "tasks_select_own" ON public.student_tasks
  FOR SELECT TO authenticated USING (auth.uid() = student_id);
CREATE POLICY "tasks_insert_own" ON public.student_tasks
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = student_id);
CREATE POLICY "tasks_update_own" ON public.student_tasks
  FOR UPDATE TO authenticated USING (auth.uid() = student_id) WITH CHECK (auth.uid() = student_id);
CREATE POLICY "tasks_delete_own" ON public.student_tasks
  FOR DELETE TO authenticated USING (auth.uid() = student_id);

-- Exams
CREATE POLICY "exams_select_own" ON public.exams
  FOR SELECT TO authenticated USING (auth.uid() = student_id);
CREATE POLICY "exams_insert_own" ON public.exams
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = student_id);
CREATE POLICY "exams_update_own" ON public.exams
  FOR UPDATE TO authenticated USING (auth.uid() = student_id) WITH CHECK (auth.uid() = student_id);
CREATE POLICY "exams_delete_own" ON public.exams
  FOR DELETE TO authenticated USING (auth.uid() = student_id);

-- Student notes
CREATE POLICY "notes_select_own" ON public.student_notes
  FOR SELECT TO authenticated USING (auth.uid() = student_id);
CREATE POLICY "notes_insert_own" ON public.student_notes
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = student_id);
CREATE POLICY "notes_update_own" ON public.student_notes
  FOR UPDATE TO authenticated USING (auth.uid() = student_id) WITH CHECK (auth.uid() = student_id);
CREATE POLICY "notes_delete_own" ON public.student_notes
  FOR DELETE TO authenticated USING (auth.uid() = student_id);

-- Study plans
CREATE POLICY "study_plans_select_own" ON public.study_plans
  FOR SELECT TO authenticated USING (auth.uid() = student_id);
CREATE POLICY "study_plans_insert_own" ON public.study_plans
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = student_id);
CREATE POLICY "study_plans_update_own" ON public.study_plans
  FOR UPDATE TO authenticated USING (auth.uid() = student_id) WITH CHECK (auth.uid() = student_id);
CREATE POLICY "study_plans_delete_own" ON public.study_plans
  FOR DELETE TO authenticated USING (auth.uid() = student_id);

-- Study plan sessions (verify both student_id and study_plan ownership)
CREATE POLICY "study_sessions_select_own" ON public.study_plan_sessions
  FOR SELECT TO authenticated USING (auth.uid() = student_id);
CREATE POLICY "study_sessions_insert_own" ON public.study_plan_sessions
  FOR INSERT TO authenticated WITH CHECK (
    auth.uid() = student_id
    AND EXISTS (
      SELECT 1 FROM public.study_plans sp
      WHERE sp.id = study_plan_id AND sp.student_id = auth.uid()
    )
  );
CREATE POLICY "study_sessions_update_own" ON public.study_plan_sessions
  FOR UPDATE TO authenticated
  USING (auth.uid() = student_id)
  WITH CHECK (
    auth.uid() = student_id
    AND EXISTS (
      SELECT 1 FROM public.study_plans sp
      WHERE sp.id = study_plan_id AND sp.student_id = auth.uid()
    )
  );
CREATE POLICY "study_sessions_delete_own" ON public.study_plan_sessions
  FOR DELETE TO authenticated USING (auth.uid() = student_id);

-- ============================================================================
-- IDEMPOTENT AUTOMATIC ACADEMIC PROGRESSION FUNCTION
-- ============================================================================
CREATE OR REPLACE FUNCTION public.promote_student_enrollment(
  p_new_school_name TEXT DEFAULT NULL,
  p_repeat_class BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_student_id UUID := auth.uid();
  v_current_enrollment public.student_enrollments%ROWTYPE;
  v_current_year public.academic_years%ROWTYPE;
  v_next_year public.academic_years%ROWTYPE;
  v_existing_next public.student_enrollments%ROWTYPE;
  v_new_class SMALLINT;
  v_new_school TEXT;
  v_new_enrollment public.student_enrollments%ROWTYPE;
BEGIN
  IF v_student_id IS NULL THEN
    RETURN jsonb_build_object('status', 'UNAUTHENTICATED', 'message', 'Authentication required.');
  END IF;

  SELECT * INTO v_current_enrollment
  FROM public.student_enrollments
  WHERE student_id = v_student_id AND is_current = TRUE
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'NO_ACTIVE_ENROLLMENT', 'message', 'No active enrollment found.');
  END IF;

  SELECT * INTO v_current_year
  FROM public.academic_years
  WHERE id = v_current_enrollment.academic_year_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'INVALID_ACADEMIC_YEAR', 'message', 'Current academic year record missing.');
  END IF;

  IF CURRENT_DATE < v_current_year.promotion_date THEN
    RETURN jsonb_build_object(
      'status', 'PROMOTION_DATE_NOT_REACHED',
      'message', format('Promotion is scheduled on or after %s.', v_current_year.promotion_date),
      'promotion_date', v_current_year.promotion_date
    );
  END IF;

  SELECT * INTO v_next_year
  FROM public.academic_years
  WHERE board_id = v_current_enrollment.board_id
    AND start_date > v_current_year.start_date
    AND is_active = TRUE
  ORDER BY start_date ASC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'status', 'NEXT_YEAR_NOT_CONFIGURED',
      'message', 'The next academic year has not been configured for your education board yet.'
    );
  END IF;

  -- Idempotency: prevent duplicate promotion into the next academic year
  SELECT * INTO v_existing_next
  FROM public.student_enrollments
  WHERE student_id = v_student_id
    AND academic_year_id = v_next_year.id;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'status', 'ALREADY_PROMOTED',
      'message', format('Already enrolled in %s.', v_next_year.label),
      'enrollment', to_jsonb(v_existing_next)
    );
  END IF;

  IF v_current_enrollment.class_number >= 12 AND NOT p_repeat_class THEN
    RETURN jsonb_build_object(
      'status', 'GRADUATED_CLASS_12',
      'message', 'Class 12 is the final school class. No Class 13 enrollment is created.'
    );
  END IF;

  v_new_class := CASE
    WHEN p_repeat_class THEN v_current_enrollment.class_number
    ELSE v_current_enrollment.class_number + 1
  END;

  v_new_school := COALESCE(NULLIF(TRIM(p_new_school_name), ''), v_current_enrollment.school_name);

  UPDATE public.student_enrollments
  SET is_current = FALSE,
      status = CASE WHEN p_repeat_class THEN 'repeated' ELSE 'completed' END
  WHERE id = v_current_enrollment.id;

  INSERT INTO public.student_enrollments (
    student_id,
    board_id,
    academic_year_id,
    class_number,
    school_name,
    status,
    is_current,
    promoted_from_enrollment_id
  )
  VALUES (
    v_student_id,
    v_current_enrollment.board_id,
    v_next_year.id,
    v_new_class,
    v_new_school,
    'active',
    TRUE,
    v_current_enrollment.id
  )
  RETURNING * INTO v_new_enrollment;

  UPDATE public.student_profiles
  SET current_class = v_new_class,
      current_academic_year_id = v_next_year.id,
      school_name = v_new_school
  WHERE id = v_student_id;

  RETURN jsonb_build_object(
    'status', 'PROMOTED',
    'message', format('Enrolled in Class %s for %s.', v_new_class, v_next_year.label),
    'enrollment', to_jsonb(v_new_enrollment),
    'academic_year', to_jsonb(v_next_year)
  );
END;
$$;
