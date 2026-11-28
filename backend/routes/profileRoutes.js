const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/asyncHandler');
const {
  requireNonEmptyString,
  requireUuid,
  requireIntInRange,
  requireEnum,
  requireDate
} = require('../utils/validation');

const router = express.Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  const { data, error } = await req.supabase
    .from('student_profiles')
    .select(`
      id,
      full_name,
      school_name,
      board_id,
      current_class,
      current_academic_year_id,
      preferred_language,
      date_of_birth,
      created_at,
      updated_at,
      board:education_boards(id, code, name),
      academic_year:academic_years(id, label, start_date, end_date, promotion_date)
    `)
    .eq('id', req.user.id)
    .maybeSingle();

  if (error) throw error;
  res.json({ profile: data || null });
}));

router.put('/', asyncHandler(async (req, res) => {
  const fullName = requireNonEmptyString(req.body.full_name, 'Full name', { min: 2, max: 120 });
  const schoolName = requireNonEmptyString(req.body.school_name, 'School name', { min: 2, max: 160 });
  const boardId = requireUuid(req.body.board_id, 'Education board');
  const currentClass = requireIntInRange(req.body.current_class, 'Current class', 1, 12);
  const academicYearId = requireUuid(req.body.current_academic_year_id, 'Academic year');
  const preferredLanguage = requireEnum(
    req.body.preferred_language || 'English',
    'Preferred language',
    ['English', 'Tamil']
  );
  const dateOfBirth = req.body.date_of_birth
    ? requireDate(req.body.date_of_birth, 'Date of birth')
    : null;

  const { data: profile, error: upsertErr } = await req.supabase
    .from('student_profiles')
    .upsert(
      {
        id: req.user.id,
        full_name: fullName,
        school_name: schoolName,
        board_id: boardId,
        current_class: currentClass,
        current_academic_year_id: academicYearId,
        preferred_language: preferredLanguage,
        date_of_birth: dateOfBirth
      },
      { onConflict: 'id' }
    )
    .select(`
      id,
      full_name,
      school_name,
      board_id,
      current_class,
      current_academic_year_id,
      preferred_language,
      date_of_birth,
      board:education_boards(id, code, name),
      academic_year:academic_years(id, label, start_date, end_date, promotion_date)
    `)
    .single();

  if (upsertErr) throw upsertErr;

  // Ensure an active enrollment exists for this student + academic year
  const { data: existingEnrollment } = await req.supabase
    .from('student_enrollments')
    .select('id')
    .eq('student_id', req.user.id)
    .eq('academic_year_id', academicYearId)
    .maybeSingle();

  if (!existingEnrollment) {
    await req.supabase
      .from('student_enrollments')
      .update({ is_current: false })
      .eq('student_id', req.user.id)
      .eq('is_current', true);

    const { error: enrollErr } = await req.supabase
      .from('student_enrollments')
      .insert({
        student_id: req.user.id,
        board_id: boardId,
        academic_year_id: academicYearId,
        class_number: currentClass,
        school_name: schoolName,
        status: 'active',
        is_current: true
      });
    if (enrollErr) throw enrollErr;
  } else {
    const { error: syncErr } = await req.supabase
      .from('student_enrollments')
      .update({
        class_number: currentClass,
        school_name: schoolName,
        board_id: boardId
      })
      .eq('id', existingEnrollment.id)
      .eq('student_id', req.user.id);
    if (syncErr) throw syncErr;
  }

  res.json({ profile });
}));

module.exports = router;
