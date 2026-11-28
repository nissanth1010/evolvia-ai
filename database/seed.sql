-- ============================================================================
-- EVOLVIA AI — Legitimate Reference & Configuration Seed Data
-- ============================================================================
-- NOTE: Contains ONLY official board, academic year, subject, and grading
-- configuration. Zero fake student records or fabricated analytics.
-- ============================================================================

-- 1. Education Boards
INSERT INTO public.education_boards (code, name, description, min_class, max_class, supported_languages, is_active)
VALUES
  (
    'TN_STATE',
    'Tamil Nadu State Board',
    'Directorate of Government Examinations / Samacheer Kalvi (Classes 1-12)',
    1,
    12,
    ARRAY['English', 'Tamil'],
    TRUE
  ),
  (
    'CBSE',
    'Central Board of Secondary Education',
    'National curriculum framework (extensible future board)',
    1,
    12,
    ARRAY['English'],
    TRUE
  )
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  is_active = EXCLUDED.is_active;

-- 2. Academic Years (Tamil Nadu State Board)
WITH tn AS (SELECT id FROM public.education_boards WHERE code = 'TN_STATE'),
     cbse AS (SELECT id FROM public.education_boards WHERE code = 'CBSE')
INSERT INTO public.academic_years (board_id, label, start_date, end_date, promotion_date, is_active)
SELECT tn.id, v.label, v.start_date::date, v.end_date::date, v.promotion_date::date, TRUE
FROM tn, (VALUES
  ('2024-2025', '2024-06-01', '2025-04-30', '2025-06-01'),
  ('2025-2026', '2025-06-01', '2026-04-30', '2026-06-01'),
  ('2026-2027', '2026-06-01', '2027-04-30', '2027-06-01'),
  ('2027-2028', '2027-06-01', '2028-04-30', '2028-06-01')
) AS v(label, start_date, end_date, promotion_date)
ON CONFLICT (board_id, label) DO NOTHING;

WITH cbse AS (SELECT id FROM public.education_boards WHERE code = 'CBSE')
INSERT INTO public.academic_years (board_id, label, start_date, end_date, promotion_date, is_active)
SELECT cbse.id, v.label, v.start_date::date, v.end_date::date, v.promotion_date::date, TRUE
FROM cbse, (VALUES
  ('2025-2026', '2025-04-01', '2026-03-31', '2026-04-01'),
  ('2026-2027', '2026-04-01', '2027-03-31', '2027-04-01'),
  ('2027-2028', '2027-04-01', '2028-03-31', '2028-04-01')
) AS v(label, start_date, end_date, promotion_date)
ON CONFLICT (board_id, label) DO NOTHING;

-- 3. Subjects (Tamil Nadu State Board, Classes 1-12)
WITH tn AS (SELECT id FROM public.education_boards WHERE code = 'TN_STATE')
INSERT INTO public.subjects (board_id, code, name_en, name_ta, min_class, max_class, default_max_marks)
SELECT tn.id, v.code, v.name_en, v.name_ta, v.min_class, v.max_class, v.default_max_marks
FROM tn, (VALUES
  ('TAM',  'Tamil',             'தமிழ்',              1, 12, 100),
  ('ENG',  'English',           'ஆங்கிலம்',           1, 12, 100),
  ('MAT',  'Mathematics',       'கணிதம்',             1, 12, 100),
  ('EVS',  'Environmental Studies', 'சூழ்நிலையியல்',     1,  2, 100),
  ('SCI',  'Science',           'அறிவியல்',           3, 10, 100),
  ('SOC',  'Social Science',    'சமூக அறிவியல்',      3, 10, 100),
  ('PHY',  'Physics',           'இயற்பியல்',          11, 12, 100),
  ('CHE',  'Chemistry',         'வேதியியல்',          11, 12, 100),
  ('BIO',  'Biology',           'உயிரியல்',           11, 12, 100),
  ('CSC',  'Computer Science',  'கணினி அறிவியல்',     11, 12, 100),
  ('COM',  'Commerce',          'வணிகவியல்',          11, 12, 100),
  ('ACC',  'Accountancy',       'கணக்குப்பதிவியல்',    11, 12, 100),
  ('ECO',  'Economics',         'பொருளியல்',           11, 12, 100)
) AS v(code, name_en, name_ta, min_class, max_class, default_max_marks)
ON CONFLICT (board_id, code) DO NOTHING;

-- Subjects (CBSE basic set for extensibility)
WITH cbse AS (SELECT id FROM public.education_boards WHERE code = 'CBSE')
INSERT INTO public.subjects (board_id, code, name_en, name_ta, min_class, max_class, default_max_marks)
SELECT cbse.id, v.code, v.name_en, NULL, v.min_class, v.max_class, 100
FROM cbse, (VALUES
  ('ENG', 'English',          1, 12),
  ('HIN', 'Hindi',            1, 10),
  ('MAT', 'Mathematics',      1, 12),
  ('SCI', 'Science',          1, 10),
  ('SOC', 'Social Science',   1, 10),
  ('PHY', 'Physics',         11, 12),
  ('CHE', 'Chemistry',       11, 12),
  ('BIO', 'Biology',         11, 12),
  ('CSC', 'Computer Science',11, 12)
) AS v(code, name_en, min_class, max_class)
ON CONFLICT (board_id, code) DO NOTHING;

-- 4. Grading Rules (Tamil Nadu State Board)
WITH tn AS (SELECT id FROM public.education_boards WHERE code = 'TN_STATE')
INSERT INTO public.grading_rules (board_id, min_class, max_class, grade_label, min_percentage, max_percentage, grade_point, description)
SELECT tn.id, 1, 12, v.grade_label, v.min_pct, v.max_pct, v.gp, v.descr
FROM tn, (VALUES
  ('A1', 91.00, 100.00, 10.0, 'Outstanding'),
  ('A2', 81.00,  90.99,  9.0, 'Excellent'),
  ('B1', 71.00,  80.99,  8.0, 'Very Good'),
  ('B2', 61.00,  70.99,  7.0, 'Good'),
  ('C1', 51.00,  60.99,  6.0, 'Above Average'),
  ('C2', 41.00,  50.99,  5.0, 'Average'),
  ('D',  35.00,  40.99,  4.0, 'Pass'),
  ('E',   0.00,  34.99,  0.0, 'Needs Improvement')
) AS v(grade_label, min_pct, max_pct, gp, descr);
