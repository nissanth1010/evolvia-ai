const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/asyncHandler');
const {
  requireUuid,
  requireNonEmptyString,
  optionalString,
  requireDate
} = require('../utils/validation');

const router = express.Router();
router.use(requireAuth);

function computeExamStatus(examDateStr, todayStr) {
  const examMs = new Date(`${examDateStr}T00:00:00Z`).getTime();
  const todayMs = new Date(`${todayStr}T00:00:00Z`).getTime();
  const diffDays = Math.round((examMs - todayMs) / (1000 * 60 * 60 * 24));
  return {
    days_remaining: diffDays,
    is_past: diffDays < 0,
    is_today: diffDays === 0
  };
}

router.get('/', asyncHandler(async (req, res) => {
  const { data, error } = await req.supabase
    .from('exams')
    .select(`
      id,
      subject_id,
      exam_name,
      category,
      exam_date,
      description,
      created_at,
      subjects(id, code, name_en, name_ta)
    `)
    .eq('student_id', req.user.id)
    .order('exam_date', { ascending: true });

  if (error) throw error;

  const today = new Date().toISOString().slice(0, 10);
  const exams = (data || []).map((exam) => ({
    ...exam,
    ...computeExamStatus(exam.exam_date, today)
  }));

  res.json({ exams });
}));

router.post('/', asyncHandler(async (req, res) => {
  const subjectId = req.body.subject_id ? requireUuid(req.body.subject_id, 'Subject') : null;
  const examName = requireNonEmptyString(req.body.exam_name, 'Exam name', { min: 2, max: 160 });
  const category = requireNonEmptyString(req.body.category || 'Subject Exam', 'Category', { min: 2, max: 80 });
  const examDate = requireDate(req.body.exam_date, 'Exam date');
  const description = optionalString(req.body.description, { max: 1000 });

  const { data: exam, error } = await req.supabase
    .from('exams')
    .insert({
      student_id: req.user.id,
      subject_id: subjectId,
      exam_name: examName,
      category,
      exam_date: examDate,
      description
    })
    .select('*, subjects(id, code, name_en, name_ta)')
    .single();

  if (error) throw error;
  res.status(201).json({ exam });
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const id = requireUuid(req.params.id, 'Exam ID');
  const updates = {};

  if (req.body.subject_id !== undefined) {
    updates.subject_id = req.body.subject_id ? requireUuid(req.body.subject_id, 'Subject') : null;
  }
  if (req.body.exam_name !== undefined) {
    updates.exam_name = requireNonEmptyString(req.body.exam_name, 'Exam name', { min: 2, max: 160 });
  }
  if (req.body.category !== undefined) {
    updates.category = requireNonEmptyString(req.body.category, 'Category', { min: 2, max: 80 });
  }
  if (req.body.exam_date !== undefined) {
    updates.exam_date = requireDate(req.body.exam_date, 'Exam date');
  }
  if (req.body.description !== undefined) {
    updates.description = optionalString(req.body.description, { max: 1000 });
  }

  const { data: exam, error } = await req.supabase
    .from('exams')
    .update(updates)
    .eq('id', id)
    .eq('student_id', req.user.id)
    .select('*, subjects(id, code, name_en, name_ta)')
    .single();

  if (error) throw error;
  res.json({ exam });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = requireUuid(req.params.id, 'Exam ID');
  const { error } = await req.supabase
    .from('exams')
    .delete()
    .eq('id', id)
    .eq('student_id', req.user.id);

  if (error) throw error;
  res.json({ deleted: true });
}));

module.exports = router;
