const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/asyncHandler');
const {
  createValidationError,
  requireUuid,
  requireIntInRange,
  requireTime,
  timeToMinutes,
  requireEnum,
  optionalString
} = require('../utils/validation');

const SESSION_TYPES = ['Class', 'Self Study', 'Revision', 'Lab', 'Tuition', 'Practice'];

const router = express.Router();
router.use(requireAuth);

async function checkOverlap(supabase, studentId, dayOfWeek, startTime, endTime, excludeId = null) {
  let query = supabase
    .from('timetable_entries')
    .select('id, start_time, end_time, subjects(name_en)')
    .eq('student_id', studentId)
    .eq('day_of_week', dayOfWeek);

  if (excludeId) {
    query = query.neq('id', excludeId);
  }

  const { data: entries, error } = await query;
  if (error) throw error;

  const newStart = timeToMinutes(startTime);
  const newEnd = timeToMinutes(endTime);

  for (const entry of entries || []) {
    const existingStart = timeToMinutes(entry.start_time);
    const existingEnd = timeToMinutes(entry.end_time);
    if (newStart < existingEnd && newEnd > existingStart) {
      return entry;
    }
  }
  return null;
}

router.get('/', asyncHandler(async (req, res) => {
  let query = req.supabase
    .from('timetable_entries')
    .select(`
      id,
      subject_id,
      day_of_week,
      start_time,
      end_time,
      session_type,
      location,
      notes,
      subjects(id, code, name_en, name_ta)
    `)
    .eq('student_id', req.user.id)
    .order('day_of_week', { ascending: true })
    .order('start_time', { ascending: true });

  if (req.query.dayOfWeek !== undefined && req.query.dayOfWeek !== '') {
    const day = requireIntInRange(req.query.dayOfWeek, 'Day of week', 0, 6);
    query = query.eq('day_of_week', day);
  }

  const { data, error } = await query;
  if (error) throw error;
  res.json({ entries: data || [] });
}));

router.post('/', asyncHandler(async (req, res) => {
  const subjectId = requireUuid(req.body.subject_id, 'Subject');
  const dayOfWeek = requireIntInRange(req.body.day_of_week, 'Day of week', 0, 6);
  const startTime = requireTime(req.body.start_time, 'Start time');
  const endTime = requireTime(req.body.end_time, 'End time');
  const sessionType = requireEnum(req.body.session_type || 'Class', 'Session type', SESSION_TYPES);
  const location = optionalString(req.body.location, { max: 120 });
  const notes = optionalString(req.body.notes, { max: 400 });

  if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
    throw createValidationError('End time must be after start time.');
  }

  const conflict = await checkOverlap(req.supabase, req.user.id, dayOfWeek, startTime, endTime);
  if (conflict) {
    throw createValidationError(
      `Session overlaps with ${conflict.subjects?.name_en || 'an existing session'} (${conflict.start_time.slice(0, 5)} - ${conflict.end_time.slice(0, 5)}).`
    );
  }

  const { data: entry, error } = await req.supabase
    .from('timetable_entries')
    .insert({
      student_id: req.user.id,
      subject_id: subjectId,
      day_of_week: dayOfWeek,
      start_time: startTime,
      end_time: endTime,
      session_type: sessionType,
      location,
      notes
    })
    .select('*, subjects(id, code, name_en, name_ta)')
    .single();

  if (error) throw error;
  res.status(201).json({ entry });
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const id = requireUuid(req.params.id, 'Timetable entry ID');
  const subjectId = requireUuid(req.body.subject_id, 'Subject');
  const dayOfWeek = requireIntInRange(req.body.day_of_week, 'Day of week', 0, 6);
  const startTime = requireTime(req.body.start_time, 'Start time');
  const endTime = requireTime(req.body.end_time, 'End time');
  const sessionType = requireEnum(req.body.session_type || 'Class', 'Session type', SESSION_TYPES);
  const location = optionalString(req.body.location, { max: 120 });
  const notes = optionalString(req.body.notes, { max: 400 });

  if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
    throw createValidationError('End time must be after start time.');
  }

  const conflict = await checkOverlap(req.supabase, req.user.id, dayOfWeek, startTime, endTime, id);
  if (conflict) {
    throw createValidationError(
      `Session overlaps with ${conflict.subjects?.name_en || 'an existing session'} (${conflict.start_time.slice(0, 5)} - ${conflict.end_time.slice(0, 5)}).`
    );
  }

  const { data: entry, error } = await req.supabase
    .from('timetable_entries')
    .update({
      subject_id: subjectId,
      day_of_week: dayOfWeek,
      start_time: startTime,
      end_time: endTime,
      session_type: sessionType,
      location,
      notes
    })
    .eq('id', id)
    .eq('student_id', req.user.id)
    .select('*, subjects(id, code, name_en, name_ta)')
    .single();

  if (error) throw error;
  res.json({ entry });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = requireUuid(req.params.id, 'Timetable entry ID');
  const { error } = await req.supabase
    .from('timetable_entries')
    .delete()
    .eq('id', id)
    .eq('student_id', req.user.id);

  if (error) throw error;
  res.json({ deleted: true });
}));

module.exports = router;
