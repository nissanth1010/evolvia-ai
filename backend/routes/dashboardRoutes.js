const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/asyncHandler');
const { getStudentAnalytics } = require('../services/analyticsService');

const router = express.Router();
router.use(requireAuth);

router.get('/summary', asyncHandler(async (req, res) => {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const todayDayOfWeek = now.getDay();

  const [
    { data: profile },
    analytics,
    { data: pendingHomework },
    { data: upcomingExams },
    { data: todayTimetable },
    { data: todayStudySessions }
  ] = await Promise.all([
    req.supabase
      .from('student_profiles')
      .select(`
        id,
        full_name,
        school_name,
        current_class,
        preferred_language,
        board:education_boards(id, code, name),
        academic_year:academic_years(id, label, start_date, end_date, promotion_date)
      `)
      .eq('id', req.user.id)
      .maybeSingle(),
    getStudentAnalytics(req.supabase, req.user.id),
    req.supabase
      .from('student_tasks')
      .select('id, title, due_date, status')
      .eq('student_id', req.user.id)
      .eq('status', 'pending'),
    req.supabase
      .from('exams')
      .select('id, exam_name, exam_date, category, subjects(name_en)')
      .eq('student_id', req.user.id)
      .gte('exam_date', todayStr)
      .order('exam_date', { ascending: true }),
    req.supabase
      .from('timetable_entries')
      .select('id, start_time, end_time, session_type, location, subjects(id, code, name_en, name_ta)')
      .eq('student_id', req.user.id)
      .eq('day_of_week', todayDayOfWeek)
      .order('start_time', { ascending: true }),
    req.supabase
      .from('study_plan_sessions')
      .select('id, topic, start_time, end_time, is_completed, subjects(id, code, name_en, name_ta)')
      .eq('student_id', req.user.id)
      .eq('session_date', todayStr)
      .order('start_time', { ascending: true })
  ]);

  res.json({
    profile: profile || null,
    metrics: {
      overallPercentage: analytics.overallPercentage,
      overallGrade: analytics.overallGrade,
      pendingHomeworkCount: (pendingHomework || []).length,
      upcomingExamsCount: (upcomingExams || []).length,
      todayStudySessionsCount: (todayStudySessions || []).length
    },
    analytics,
    todayTimetable: todayTimetable || [],
    todayStudySessions: todayStudySessions || [],
    upcomingExams: (upcomingExams || []).slice(0, 4)
  });
}));

module.exports = router;
