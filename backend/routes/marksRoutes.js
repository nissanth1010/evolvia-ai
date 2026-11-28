const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/asyncHandler');
const {
  createValidationError,
  requireNonEmptyString,
  optionalString,
  requireDate,
  requireUuid,
  requireNumberInRange,
  requireEnum
} = require('../utils/validation');
const { getStudentAnalytics } = require('../services/analyticsService');

const ASSESSMENT_TYPES = [
  'Unit Test',
  'Midterm',
  'Quarterly',
  'Half-Yearly',
  'Annual',
  'Assignment',
  'Practical',
  'Other'
];

const router = express.Router();
router.use(requireAuth);

router.get('/analytics', asyncHandler(async (req, res) => {
  const analytics = await getStudentAnalytics(req.supabase, req.user.id);
  res.json({ analytics });
}));

router.get('/assessments', asyncHandler(async (req, res) => {
  const { data, error } = await req.supabase
    .from('assessments')
    .select(`
      id,
      title,
      assessment_type,
      assessment_date,
      enrollment_id,
      notes,
      created_at,
      marks(
        id,
        subject_id,
        obtained_marks,
        max_marks,
        remarks,
        subjects(id, code, name_en, name_ta)
      )
    `)
    .eq('student_id', req.user.id)
    .order('assessment_date', { ascending: false });

  if (error) throw error;
  res.json({ assessments: data || [] });
}));

router.post('/assessments', asyncHandler(async (req, res) => {
  const title = requireNonEmptyString(req.body.title, 'Assessment title', { min: 2, max: 120 });
  const assessmentType = requireEnum(
    req.body.assessment_type || 'Unit Test',
    'Assessment type',
    ASSESSMENT_TYPES
  );
  const assessmentDate = requireDate(req.body.assessment_date, 'Assessment date');
  const notes = optionalString(req.body.notes, { max: 500 });

  const { data: currentEnrollment } = await req.supabase
    .from('student_enrollments')
    .select('id')
    .eq('student_id', req.user.id)
    .eq('is_current', true)
    .maybeSingle();

  const { data: assessment, error } = await req.supabase
    .from('assessments')
    .insert({
      student_id: req.user.id,
      enrollment_id: currentEnrollment?.id || null,
      title,
      assessment_type: assessmentType,
      assessment_date: assessmentDate,
      notes
    })
    .select()
    .single();

  if (error) throw error;
  res.status(201).json({ assessment });
}));

router.delete('/assessments/:id', asyncHandler(async (req, res) => {
  const id = requireUuid(req.params.id, 'Assessment ID');
  const { error } = await req.supabase
    .from('assessments')
    .delete()
    .eq('id', id)
    .eq('student_id', req.user.id);

  if (error) throw error;
  res.json({ deleted: true });
}));

router.get('/', asyncHandler(async (req, res) => {
  const { data, error } = await req.supabase
    .from('marks')
    .select(`
      id,
      assessment_id,
      subject_id,
      obtained_marks,
      max_marks,
      remarks,
      created_at,
      assessments(id, title, assessment_type, assessment_date),
      subjects(id, code, name_en, name_ta)
    `)
    .eq('student_id', req.user.id)
    .order('created_at', { ascending: false });

  if (error) throw error;
  res.json({ marks: data || [] });
}));

router.post('/', asyncHandler(async (req, res) => {
  const assessmentId = requireUuid(req.body.assessment_id, 'Assessment');
  const subjectId = requireUuid(req.body.subject_id, 'Subject');
  const maxMarks = requireNumberInRange(req.body.max_marks, 'Maximum marks', 1, 1000);
  const obtainedMarks = requireNumberInRange(req.body.obtained_marks, 'Obtained marks', 0, maxMarks);
  const remarks = optionalString(req.body.remarks, { max: 300 });

  if (obtainedMarks > maxMarks) {
    throw createValidationError('Obtained marks cannot exceed maximum marks.');
  }

  // Verify assessment belongs to authenticated student
  const { data: assessment } = await req.supabase
    .from('assessments')
    .select('id')
    .eq('id', assessmentId)
    .eq('student_id', req.user.id)
    .maybeSingle();

  if (!assessment) {
    throw createValidationError('Selected assessment was not found.');
  }

  const { data: mark, error } = await req.supabase
    .from('marks')
    .insert({
      student_id: req.user.id,
      assessment_id: assessmentId,
      subject_id: subjectId,
      obtained_marks: obtainedMarks,
      max_marks: maxMarks,
      remarks
    })
    .select(`
      id,
      assessment_id,
      subject_id,
      obtained_marks,
      max_marks,
      remarks,
      subjects(id, code, name_en, name_ta)
    `)
    .single();

  if (error) {
    if (error.code === '23505') {
      throw createValidationError('Marks for this subject are already recorded in this assessment. Edit the existing entry instead.');
    }
    throw error;
  }

  res.status(201).json({ mark });
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const id = requireUuid(req.params.id, 'Mark ID');
  const maxMarks = requireNumberInRange(req.body.max_marks, 'Maximum marks', 1, 1000);
  const obtainedMarks = requireNumberInRange(req.body.obtained_marks, 'Obtained marks', 0, maxMarks);
  const remarks = optionalString(req.body.remarks, { max: 300 });

  if (obtainedMarks > maxMarks) {
    throw createValidationError('Obtained marks cannot exceed maximum marks.');
  }

  const { data: mark, error } = await req.supabase
    .from('marks')
    .update({
      obtained_marks: obtainedMarks,
      max_marks: maxMarks,
      remarks
    })
    .eq('id', id)
    .eq('student_id', req.user.id)
    .select()
    .single();

  if (error) throw error;
  res.json({ mark });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = requireUuid(req.params.id, 'Mark ID');
  const { error } = await req.supabase
    .from('marks')
    .delete()
    .eq('id', id)
    .eq('student_id', req.user.id);

  if (error) throw error;
  res.json({ deleted: true });
}));

module.exports = router;
