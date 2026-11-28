const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/asyncHandler');
const { optionalString } = require('../utils/validation');
const {
  getAcademicHistory,
  getProgressionStatus,
  promoteStudent
} = require('../services/academicService');

const router = express.Router();
router.use(requireAuth);

router.get('/enrollments', asyncHandler(async (req, res) => {
  const enrollments = await getAcademicHistory(req.supabase, req.user.id);
  res.json({ enrollments });
}));

router.get('/current', asyncHandler(async (req, res) => {
  const { data, error } = await req.supabase
    .from('student_enrollments')
    .select(`
      id,
      class_number,
      school_name,
      status,
      is_current,
      board:education_boards(id, code, name),
      academic_year:academic_years(id, label, start_date, end_date, promotion_date)
    `)
    .eq('student_id', req.user.id)
    .eq('is_current', true)
    .maybeSingle();

  if (error) throw error;
  res.json({ enrollment: data || null });
}));

router.get('/progression-status', asyncHandler(async (req, res) => {
  const progression = await getProgressionStatus(req.supabase, req.user.id);
  res.json({ progression });
}));

router.post('/promote', asyncHandler(async (req, res) => {
  const newSchoolName = optionalString(req.body.new_school_name, { max: 160 });
  const repeatClass = Boolean(req.body.repeat_class);

  const result = await promoteStudent(req.supabase, {
    newSchoolName,
    repeatClass
  });

  res.json({ result });
}));

module.exports = router;
