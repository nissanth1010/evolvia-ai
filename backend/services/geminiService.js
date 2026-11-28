const { env, isGeminiConfigured } = require('../config/env');
const { getStudentAnalytics } = require('./analyticsService');

async function callGemini(systemInstruction, contents) {
  if (!isGeminiConfigured()) {
    const err = new Error('Gemini API key is not configured on the backend.');
    err.statusCode = 503;
    err.code = 'AI_NOT_CONFIGURED';
    err.expose = true;
    throw err;
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.geminiModel
  )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemInstruction }]
      },
      contents,
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 1500
      }
    })
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    const err = new Error(`Gemini API request failed (${response.status}).`);
    err.statusCode = 502;
    err.code = 'AI_PROVIDER_ERROR';
    err.expose = true;
    console.error(`[EVOLVIA-AI] Gemini error ${response.status}: ${errText.slice(0, 300)}`);
    throw err;
  }

  const payload = await response.json();
  const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    const err = new Error('Gemini returned an empty response.');
    err.statusCode = 502;
    err.code = 'AI_EMPTY_RESPONSE';
    err.expose = true;
    throw err;
  }
  return text.trim();
}

async function buildStudentContext(supabase, studentId) {
  const today = new Date().toISOString().slice(0, 10);

  const [
    { data: profile },
    analytics,
    { data: pendingHomework },
    { data: upcomingExams },
    { data: timetable }
  ] = await Promise.all([
    supabase
      .from('student_profiles')
      .select(`
        full_name,
        school_name,
        current_class,
        preferred_language,
        board:education_boards(name, code),
        academic_year:academic_years(label)
      `)
      .eq('id', studentId)
      .maybeSingle(),
    getStudentAnalytics(supabase, studentId),
    supabase
      .from('student_tasks')
      .select('title, due_date, subjects(name_en)')
      .eq('student_id', studentId)
      .eq('status', 'pending')
      .order('due_date', { ascending: true })
      .limit(10),
    supabase
      .from('exams')
      .select('exam_name, exam_date, category, subjects(name_en)')
      .eq('student_id', studentId)
      .gte('exam_date', today)
      .order('exam_date', { ascending: true })
      .limit(8),
    supabase
      .from('timetable_entries')
      .select('day_of_week, start_time, end_time, session_type, subjects(name_en)')
      .eq('student_id', studentId)
      .order('day_of_week', { ascending: true })
      .order('start_time', { ascending: true })
      .limit(30)
  ]);

  return {
    profile: profile || null,
    analytics,
    pendingHomework: pendingHomework || [],
    upcomingExams: upcomingExams || [],
    timetable: timetable || []
  };
}

function buildSystemPrompt(context, language = 'English') {
  const p = context.profile;
  const studentSummary = p
    ? `Student: ${p.full_name}, Class ${p.current_class}, Board: ${p.board?.name || 'Tamil Nadu State Board'}, Academic Year: ${p.academic_year?.label || 'Unknown'}, Preferred Language: ${language}.`
    : `Student profile not yet completed. Preferred Language: ${language}.`;

  const marksSummary = context.analytics.hasRecords
    ? `Recorded Academic Performance (REAL DATABASE RECORDS): Overall ${context.analytics.overallPercentage}% (${context.analytics.totalObtainedMarks}/${context.analytics.totalMaxMarks}) across ${context.analytics.assessmentCount} assessments. Subject breakdown: ${context.analytics.subjectWise
        .map((s) => `${s.nameEn}: ${s.percentage}% (${s.obtainedMarks}/${s.maxMarks})`)
        .join('; ')}.`
    : 'Recorded Academic Performance: NO assessment or marks records exist yet in the database.';

  const hwSummary = context.pendingHomework.length
    ? `Pending Homework (${context.pendingHomework.length}): ${context.pendingHomework
        .map((h) => `${h.subjects?.name_en || 'General'} - ${h.title} (due ${h.due_date})`)
        .join('; ')}.`
    : 'Pending Homework: None recorded.';

  const examSummary = context.upcomingExams.length
    ? `Upcoming Exams (${context.upcomingExams.length}): ${context.upcomingExams
        .map((e) => `${e.exam_name} (${e.subjects?.name_en || e.category}) on ${e.exam_date}`)
        .join('; ')}.`
    : 'Upcoming Exams: None recorded.';

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const timetableSummary = context.timetable?.length
    ? `Weekly Timetable (${context.timetable.length} entries): ${context.timetable
        .map((t) => `${dayNames[t.day_of_week]} ${t.start_time.slice(0, 5)}-${t.end_time.slice(0, 5)} ${t.subjects?.name_en || 'Subject'} (${t.session_type})`)
        .join('; ')}.`
    : 'Weekly Timetable: None recorded.';

  return [
    'You are EVOLVIA AI, a calm, clear, supportive academic companion for school students (Classes 1-12, especially Tamil Nadu State Board).',
    `Respond in ${language === 'Tamil' ? 'Tamil (தமிழ்) with clear academic terminology' : 'clear, student-friendly English'}.`,
    'STRICT GROUNDING RULES:',
    '1. NEVER invent marks, percentages, grades, or school records.',
    '2. If no marks/records exist, explicitly state that no academic records are recorded yet and offer general study guidance.',
    '3. Clearly distinguish between "Based on your recorded data" and "General academic guidance".',
    '4. Keep explanations structured, accurate, and age-appropriate for the student class level.',
    '',
    'CURRENT VERIFIED STUDENT CONTEXT:',
    studentSummary,
    marksSummary,
    hwSummary,
    examSummary,
    timetableSummary
  ].join('\n');
}

async function chatWithAssistant(supabase, studentId, { message, history = [], subjectName = null, language = null }) {
  const context = await buildStudentContext(supabase, studentId);
  const effectiveLang = language || context.profile?.preferred_language || 'English';
  const systemInstruction = buildSystemPrompt(context, effectiveLang);

  const formattedHistory = (Array.isArray(history) ? history : [])
    .slice(-10)
    .filter((m) => m && (m.role === 'user' || m.role === 'model') && typeof m.text === 'string' && m.text.trim())
    .map((m) => ({
      role: m.role,
      parts: [{ text: m.text.trim() }]
    }));

  const userPrompt = subjectName
    ? `[Subject Focus: ${subjectName}]\n${message}`
    : message;

  formattedHistory.push({
    role: 'user',
    parts: [{ text: userPrompt }]
  });

  const reply = await callGemini(systemInstruction, formattedHistory);
  return {
    reply,
    language: effectiveLang,
    usedRecords: context.analytics.hasRecords
  };
}

async function generateDashboardInsights(supabase, studentId) {
  const context = await buildStudentContext(supabase, studentId);
  const lang = context.profile?.preferred_language || 'English';
  const systemInstruction = buildSystemPrompt(context, lang);

  const prompt = [
    'Provide 3 concise, actionable bullet points for the student dashboard:',
    '1) Performance observation (strictly from recorded marks, or note that no marks are recorded yet).',
    '2) Immediate priority (based on pending homework or upcoming exams, or general habit tip if none).',
    '3) One focused revision suggestion.',
    'Keep total response under 120 words.'
  ].join('\n');

  const insights = await callGemini(systemInstruction, [
    { role: 'user', parts: [{ text: prompt }] }
  ]);

  return {
    insights,
    hasRecords: context.analytics.hasRecords
  };
}

async function generateStudyPlanWithAI(supabase, studentId, { planType, startDate, endDate, availableHoursPerDay, focusSubjects, priorities }) {
  const context = await buildStudentContext(supabase, studentId);
  const lang = context.profile?.preferred_language || 'English';
  const systemInstruction = buildSystemPrompt(context, lang);

  const subjectNames = Array.isArray(focusSubjects) && focusSubjects.length
    ? focusSubjects.map((s) => `${s.name_en} (id: ${s.id})`).join(', ')
    : 'General subjects';

  const prompt = [
    `Create a ${planType} study plan from ${startDate} to ${endDate}.`,
    `Available study time per day: ${availableHoursPerDay} hours.`,
    `Available subjects (use exact subject_id UUID or null): ${subjectNames}.`,
    priorities ? `Student priorities: ${priorities}.` : '',
    'Consider upcoming exams, pending homework, and weaker subjects from recorded marks (if any).',
    'Return ONLY valid JSON (no markdown fences) matching this schema:',
    '{"title":"string","notes":"string","sessions":[{"subject_id":"uuid-or-null","topic":"string","session_date":"YYYY-MM-DD","start_time":"HH:MM","end_time":"HH:MM"}]}'
  ]
    .filter(Boolean)
    .join('\n');

  const raw = await callGemini(systemInstruction, [{ role: 'user', parts: [{ text: prompt }] }]);
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const err = new Error('AI returned an invalid study plan format. Please try again.');
    err.statusCode = 502;
    err.code = 'AI_PARSE_ERROR';
    err.expose = true;
    throw err;
  }

  return parsed;
}

module.exports = {
  chatWithAssistant,
  generateDashboardInsights,
  generateStudyPlanWithAI
};
