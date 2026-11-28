const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/asyncHandler');
const {
  requireUuid,
  requireNonEmptyString,
  optionalString,
  requireDate,
  requireEnum
} = require('../utils/validation');

const router = express.Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  const { data, error } = await req.supabase
    .from('student_tasks')
    .select(`
      id,
      subject_id,
      title,
      description,
      due_date,
      status,
      completed_at,
      created_at,
      subjects(id, code, name_en, name_ta)
    `)
    .eq('student_id', req.user.id)
    .order('due_date', { ascending: true });

  if (error) throw error;

  const today = new Date().toISOString().slice(0, 10);
  const filter = req.query.filter || 'all';
  const enriched = (data || []).map((task) => ({
    ...task,
    is_overdue: task.status === 'pending' && task.due_date < today
  }));

  const filtered = enriched.filter((task) => {
    if (filter === 'pending') return task.status === 'pending';
    if (filter === 'completed') return task.status === 'completed';
    if (filter === 'overdue') return task.is_overdue;
    return true;
  });

  res.json({ tasks: filtered });
}));

router.post('/', asyncHandler(async (req, res) => {
  const subjectId = requireUuid(req.body.subject_id, 'Subject');
  const title = requireNonEmptyString(req.body.title, 'Homework title', { min: 2, max: 160 });
  const description = optionalString(req.body.description, { max: 1500 });
  const dueDate = requireDate(req.body.due_date, 'Due date');

  const { data: task, error } = await req.supabase
    .from('student_tasks')
    .insert({
      student_id: req.user.id,
      subject_id: subjectId,
      title,
      description,
      due_date: dueDate,
      status: 'pending'
    })
    .select('*, subjects(id, code, name_en, name_ta)')
    .single();

  if (error) throw error;
  res.status(201).json({ task });
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const id = requireUuid(req.params.id, 'Homework ID');
  const updates = {};

  if (req.body.subject_id !== undefined) {
    updates.subject_id = requireUuid(req.body.subject_id, 'Subject');
  }
  if (req.body.title !== undefined) {
    updates.title = requireNonEmptyString(req.body.title, 'Homework title', { min: 2, max: 160 });
  }
  if (req.body.description !== undefined) {
    updates.description = optionalString(req.body.description, { max: 1500 });
  }
  if (req.body.due_date !== undefined) {
    updates.due_date = requireDate(req.body.due_date, 'Due date');
  }
  if (req.body.status !== undefined) {
    updates.status = requireEnum(req.body.status, 'Status', ['pending', 'completed']);
    updates.completed_at = updates.status === 'completed' ? new Date().toISOString() : null;
  }

  const { data: task, error } = await req.supabase
    .from('student_tasks')
    .update(updates)
    .eq('id', id)
    .eq('student_id', req.user.id)
    .select('*, subjects(id, code, name_en, name_ta)')
    .single();

  if (error) throw error;
  res.json({ task });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = requireUuid(req.params.id, 'Homework ID');
  const { error } = await req.supabase
    .from('student_tasks')
    .delete()
    .eq('id', id)
    .eq('student_id', req.user.id);

  if (error) throw error;
  res.json({ deleted: true });
}));

module.exports = router;
