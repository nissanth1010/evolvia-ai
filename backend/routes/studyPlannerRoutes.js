const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { aiLimiter } = require('../middleware/rateLimit');
const { asyncHandler } = require('../utils/asyncHandler');
const {
  createValidationError,
  isValidUuid,
  requireUuid,
  requireNonEmptyString,
  optionalString,
  requireDate,
  requireTime,
  timeToMinutes,
  requireEnum,
  requireNumberInRange
} = require('../utils/validation');
const { generateStudyPlanWithAI } = require('../services/geminiService');

const router = express.Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  const { data, error } = await req.supabase
    .from('study_plans')
    .select(`
      id,
      title,
      plan_type,
      start_date,
      end_date,
      is_ai_generated,
      notes,
      created_at,
      study_plan_sessions(
        id,
        subject_id,
        topic,
        session_date,
        start_time,
        end_time,
        is_completed,
        completed_at,
        subjects(id, code, name_en, name_ta)
      )
    `)
    .eq('student_id', req.user.id)
    .order('start_date', { ascending: false });

  if (error) throw error;
  res.json({ plans: data || [] });
}));

router.post('/', asyncHandler(async (req, res) => {
  const title = requireNonEmptyString(req.body.title, 'Plan title', { min: 2, max: 160 });
  const planType = requireEnum(req.body.plan_type || 'daily', 'Plan type', ['daily', 'weekly']);
  const startDate = requireDate(req.body.start_date, 'Start date');
  const endDate = requireDate(req.body.end_date, 'End date');
  const notes = optionalString(req.body.notes, { max: 1000 });
  const isAiGenerated = Boolean(req.body.is_ai_generated);

  if (endDate < startDate) {
    throw createValidationError('End date cannot be before start date.');
  }

  const { data: plan, error } = await req.supabase
    .from('study_plans')
    .insert({
      student_id: req.user.id,
      title,
      plan_type: planType,
      start_date: startDate,
      end_date: endDate,
      is_ai_generated: isAiGenerated,
      notes
    })
    .select()
    .single();

  if (error) throw error;

  const rawSessions = Array.isArray(req.body.sessions) ? req.body.sessions : [];
  if (rawSessions.length) {
    const validSessions = rawSessions.map((s) => {
      const sStart = requireTime(s.start_time, 'Session start time');
      const sEnd = requireTime(s.end_time, 'Session end time');
      if (timeToMinutes(sEnd) <= timeToMinutes(sStart)) {
        throw createValidationError('Session end time must be after start time.');
      }
      return {
        student_id: req.user.id,
        study_plan_id: plan.id,
        subject_id: s.subject_id && isValidUuid(s.subject_id) ? s.subject_id : null,
        topic: requireNonEmptyString(s.topic, 'Topic', { min: 1, max: 200 }),
        session_date: requireDate(s.session_date, 'Session date'),
        start_time: sStart,
        end_time: sEnd
      };
    });

    const { error: sessErr } = await req.supabase
      .from('study_plan_sessions')
      .insert(validSessions);
    if (sessErr) throw sessErr;
  }

  res.status(201).json({ plan });
}));

router.post('/generate', aiLimiter, asyncHandler(async (req, res) => {
  const planType = requireEnum(req.body.plan_type || 'weekly', 'Plan type', ['daily', 'weekly']);
  const startDate = requireDate(req.body.start_date, 'Start date');
  const endDate = requireDate(req.body.end_date, 'End date');
  const availableHoursPerDay = requireNumberInRange(
    req.body.available_hours_per_day || 2,
    'Available hours per day',
    0.5,
    12
  );
  const priorities = optionalString(req.body.priorities, { max: 500 });

  if (endDate < startDate) {
    throw createValidationError('End date cannot be before start date.');
  }

  const { data: profile } = await req.supabase
    .from('student_profiles')
    .select('board_id, current_class')
    .eq('id', req.user.id)
    .maybeSingle();

  let subjectsQuery = req.supabase
    .from('subjects')
    .select('id, name_en')
    .eq('is_active', true);

  if (profile?.board_id) {
    subjectsQuery = subjectsQuery
      .eq('board_id', profile.board_id)
      .lte('min_class', profile.current_class)
      .gte('max_class', profile.current_class);
  }

  const { data: focusSubjects } = await subjectsQuery;
  const draftPlan = await generateStudyPlanWithAI(req.supabase, req.user.id, {
    planType,
    startDate,
    endDate,
    availableHoursPerDay,
    focusSubjects: focusSubjects || [],
    priorities
  });

  res.json({ draftPlan });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const id = requireUuid(req.params.id, 'Study plan ID');
  const { error } = await req.supabase
    .from('study_plans')
    .delete()
    .eq('id', id)
    .eq('student_id', req.user.id);

  if (error) throw error;
  res.json({ deleted: true });
}));

router.post('/:planId/sessions', asyncHandler(async (req, res) => {
  const planId = requireUuid(req.params.planId, 'Study plan ID');
  const subjectId = req.body.subject_id ? requireUuid(req.body.subject_id, 'Subject') : null;
  const topic = requireNonEmptyString(req.body.topic, 'Topic', { min: 1, max: 200 });
  const sessionDate = requireDate(req.body.session_date, 'Session date');
  const startTime = requireTime(req.body.start_time, 'Start time');
  const endTime = requireTime(req.body.end_time, 'End time');

  if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
    throw createValidationError('End time must be after start time.');
  }

  const { data: plan } = await req.supabase
    .from('study_plans')
    .select('id')
    .eq('id', planId)
    .eq('student_id', req.user.id)
    .maybeSingle();

  if (!plan) {
    throw createValidationError('Study plan not found.');
  }

  const { data: session, error } = await req.supabase
    .from('study_plan_sessions')
    .insert({
      student_id: req.user.id,
      study_plan_id: planId,
      subject_id: subjectId,
      topic,
      session_date: sessionDate,
      start_time: startTime,
      end_time: endTime
    })
    .select('*, subjects(id, code, name_en, name_ta)')
    .single();

  if (error) throw error;
  res.status(201).json({ session });
}));

router.patch('/sessions/:id', asyncHandler(async (req, res) => {
  const id = requireUuid(req.params.id, 'Session ID');
  const updates = {};

  if (req.body.is_completed !== undefined) {
    updates.is_completed = Boolean(req.body.is_completed);
    updates.completed_at = updates.is_completed ? new Date().toISOString() : null;
  }
  if (req.body.topic !== undefined) {
    updates.topic = requireNonEmptyString(req.body.topic, 'Topic', { min: 1, max: 200 });
  }
  if (req.body.session_date !== undefined) {
    updates.session_date = requireDate(req.body.session_date, 'Session date');
  }
  if (req.body.start_time !== undefined) {
    updates.start_time = requireTime(req.body.start_time, 'Start time');
  }
  if (req.body.end_time !== undefined) {
    updates.end_time = requireTime(req.body.end_time, 'End time');
  }

  const { data: session, error } = await req.supabase
    .from('study_plan_sessions')
    .update(updates)
    .eq('id', id)
    .eq('student_id', req.user.id)
    .select('*, subjects(id, code, name_en, name_ta)')
    .single();

  if (error) throw error;
  res.json({ session });
}));

router.delete('/sessions/:id', asyncHandler(async (req, res) => {
  const id = requireUuid(req.params.id, 'Session ID');
  const { error } = await req.supabase
    .from('study_plan_sessions')
    .delete()
    .eq('id', id)
    .eq('student_id', req.user.id);

  if (error) throw error;
  res.json({ deleted: true });
}));

module.exports = router;
