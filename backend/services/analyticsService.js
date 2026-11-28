function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function resolveGrade(percentage, gradingRules = [], classNumber = null) {
  if (percentage === null || percentage === undefined || !gradingRules.length) {
    return null;
  }
  const pct = Number(percentage);
  const matching = gradingRules.find((rule) => {
    const classOk =
      classNumber === null ||
      (pct >= 0 && classNumber >= rule.min_class && classNumber <= rule.max_class);
    return classOk && pct >= Number(rule.min_percentage) && pct <= Number(rule.max_percentage);
  });
  return matching ? matching.grade_label : null;
}

function computeAnalyticsFromRecords({ marks = [], assessments = [], gradingRules = [], classNumber = null }) {
  if (!marks.length) {
    return {
      hasRecords: false,
      totalObtainedMarks: 0,
      totalMaxMarks: 0,
      overallPercentage: null,
      overallGrade: null,
      assessmentCount: assessments.length,
      subjectCount: 0,
      subjectWise: [],
      assessmentWise: [],
      historicalTrends: []
    };
  }

  let totalObtained = 0;
  let totalMax = 0;
  const subjectMap = new Map();
  const assessmentMap = new Map();

  for (const assessment of assessments) {
    assessmentMap.set(assessment.id, {
      assessmentId: assessment.id,
      title: assessment.title,
      assessmentType: assessment.assessment_type,
      assessmentDate: assessment.assessment_date,
      obtainedMarks: 0,
      maxMarks: 0,
      subjectCount: 0
    });
  }

  for (const row of marks) {
    const obtained = Number(row.obtained_marks);
    const max = Number(row.max_marks);
    totalObtained += obtained;
    totalMax += max;

    const subj = row.subjects || {};
    const subjId = row.subject_id;
    if (!subjectMap.has(subjId)) {
      subjectMap.set(subjId, {
        subjectId: subjId,
        code: subj.code || '',
        nameEn: subj.name_en || 'Subject',
        nameTa: subj.name_ta || null,
        obtainedMarks: 0,
        maxMarks: 0,
        assessmentCount: 0
      });
    }
    const subjEntry = subjectMap.get(subjId);
    subjEntry.obtainedMarks += obtained;
    subjEntry.maxMarks += max;
    subjEntry.assessmentCount += 1;

    if (assessmentMap.has(row.assessment_id)) {
      const assessEntry = assessmentMap.get(row.assessment_id);
      assessEntry.obtainedMarks += obtained;
      assessEntry.maxMarks += max;
      assessEntry.subjectCount += 1;
    }
  }

  const overallPercentage = totalMax > 0 ? round2((totalObtained / totalMax) * 100) : null;

  const subjectWise = Array.from(subjectMap.values())
    .map((entry) => {
      const pct = entry.maxMarks > 0 ? round2((entry.obtainedMarks / entry.maxMarks) * 100) : 0;
      return {
        ...entry,
        obtainedMarks: round2(entry.obtainedMarks),
        maxMarks: round2(entry.maxMarks),
        percentage: pct,
        grade: resolveGrade(pct, gradingRules, classNumber)
      };
    })
    .sort((a, b) => b.percentage - a.percentage);

  const assessmentWise = Array.from(assessmentMap.values())
    .filter((entry) => entry.maxMarks > 0)
    .map((entry) => {
      const pct = round2((entry.obtainedMarks / entry.maxMarks) * 100);
      return {
        ...entry,
        obtainedMarks: round2(entry.obtainedMarks),
        maxMarks: round2(entry.maxMarks),
        percentage: pct,
        grade: resolveGrade(pct, gradingRules, classNumber)
      };
    })
    .sort((a, b) => a.assessmentDate.localeCompare(b.assessmentDate));

  const historicalTrends = assessmentWise.map((a) => ({
    date: a.assessmentDate,
    title: a.title,
    percentage: a.percentage
  }));

  return {
    hasRecords: true,
    totalObtainedMarks: round2(totalObtained),
    totalMaxMarks: round2(totalMax),
    overallPercentage,
    overallGrade: resolveGrade(overallPercentage, gradingRules, classNumber),
    assessmentCount: assessmentWise.length,
    subjectCount: subjectWise.length,
    subjectWise,
    assessmentWise,
    historicalTrends
  };
}

async function getStudentAnalytics(supabase, studentId) {
  const [{ data: profile }, { data: assessments, error: assessErr }, { data: marks, error: marksErr }] =
    await Promise.all([
      supabase
        .from('student_profiles')
        .select('board_id, current_class')
        .eq('id', studentId)
        .maybeSingle(),
      supabase
        .from('assessments')
        .select('id, title, assessment_type, assessment_date, enrollment_id')
        .eq('student_id', studentId)
        .order('assessment_date', { ascending: true }),
      supabase
        .from('marks')
        .select('id, assessment_id, subject_id, obtained_marks, max_marks, subjects(id, code, name_en, name_ta)')
        .eq('student_id', studentId)
    ]);

  if (assessErr) throw assessErr;
  if (marksErr) throw marksErr;

  let gradingRules = [];
  if (profile?.board_id) {
    const { data: rules } = await supabase
      .from('grading_rules')
      .select('*')
      .eq('board_id', profile.board_id)
      .order('min_percentage', { ascending: false });
    gradingRules = rules || [];
  }

  return computeAnalyticsFromRecords({
    marks: marks || [],
    assessments: assessments || [],
    gradingRules,
    classNumber: profile?.current_class || null
  });
}

module.exports = {
  round2,
  resolveGrade,
  computeAnalyticsFromRecords,
  getStudentAnalytics
};
