const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/asyncHandler');
const {
  isValidUuid,
  requireUuid,
  requireNonEmptyString
} = require('../utils/validation');

const router = express.Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  let query = req.supabase
    .from('student_notes')
    .select(`
      id,
      subject_id,
      title,
      content,
      created_at,
      updated_at,
      subjects(id, code, name_en, name_ta)
    `)
    .eq('student_id', req.user.id)
    .order('updated_at', { ascending: false });

  if (req.query.subjectId && isValidUuid(req.query.subjectId)) {
    query = query.eq('subject_id', req.query.subjectId.trim());
  }

  const { data, error } = await query;
  if (error) throw error;

  const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const notes = search
    ? (data || []).filter(
        (n) =>
          n.title.toLowerCase().includes(search) ||
          n.content.toLowerCase().includes(search)
      )
    : data || [];

  res.json({ notes });
}));

router.post('/', asyncHandler(async (req, res) => {
  const subjectId = req.body.subject_id ? requireUuid(req.body.subject_id, 'Subject') : null;
  const title = requireNonEmptyString(req.body.title, 'Note title', { min: 1, max: 180 });
  const content = typeof req.body.content === 'string' ? req.body.content.slice(0, 20000) : '';

  const { data: note, error } = await req.supabase
    .from('student_notes')
    .insert({
      student_id: req.user.id,
      subject_id: subjectId,
      title,
      content
    })
    .select('*, subjects(id, code, name_en, name_ta)')
    .single();

  if (error) throw error;
  res.status(201).json({ note });
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const id = requireUuid(req.params.id, 'Note ID');
  const updates = {};

  if (req.body.subject_id !== undefined) {
    updates.subject_id = req.body.subject_id ? requireUuid(req.body.subject_id, 'Subject') : null;
  }
  if (req.body.title !== undefined) {
    updates.title = requireNonEmptyString(req.body.title, 'Note title', { min: 1, max: 180 });
  }
  if (req.body.content !== undefined) {
    updates.content = typeof req.body.content === 'string' ? req.body.content.slice(0, 20000) : '';
  }

  const { data: note, error } = await req.supabase
    .from('student_notes')
    .update(updates)
    .eq('id', id)
    .eq('student_id', req.user.id)
    .select('*, subjects(id, code, name_en, name_ta)')
    .single();

  if (error) throw error;
  res.json({ note });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = requireUuid(req.params.id, 'Note ID');
  const { error } = await req.supabase
    .from('student_notes')
    .delete()
    .eq('id', id)
    .eq('student_id', req.user.id);

  if (error) throw error;
  res.json({ deleted: true });
}));

module.exports = router;
