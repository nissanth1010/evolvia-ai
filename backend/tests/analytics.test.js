const test = require('node:test');
const assert = require('node:assert/strict');
const { computeAnalyticsFromRecords } = require('../services/analyticsService');

const GRADING_RULES = [
  { min_class: 1, max_class: 12, grade_label: 'A1', min_percentage: 91, max_percentage: 100 },
  { min_class: 1, max_class: 12, grade_label: 'A2', min_percentage: 81, max_percentage: 90.99 },
  { min_class: 1, max_class: 12, grade_label: 'B1', min_percentage: 71, max_percentage: 80.99 }
];

test('computeAnalyticsFromRecords returns empty state when no marks exist', () => {
  const result = computeAnalyticsFromRecords({ marks: [], assessments: [], gradingRules: GRADING_RULES, classNumber: 10 });
  assert.equal(result.hasRecords, false);
  assert.equal(result.overallPercentage, null);
  assert.equal(result.subjectWise.length, 0);
});

test('computeAnalyticsFromRecords calculates weighted totals across varying max marks', () => {
  const assessments = [
    { id: 'a1', title: 'Unit Test 1', assessment_type: 'Unit Test', assessment_date: '2026-07-01' },
    { id: 'a2', title: 'Quarterly', assessment_type: 'Quarterly', assessment_date: '2026-09-15' }
  ];
  const marks = [
    {
      assessment_id: 'a1',
      subject_id: 's1',
      obtained_marks: 45,
      max_marks: 50,
      subjects: { code: 'MAT', name_en: 'Mathematics', name_ta: 'கணிதம்' }
    },
    {
      assessment_id: 'a2',
      subject_id: 's1',
      obtained_marks: 85,
      max_marks: 100,
      subjects: { code: 'MAT', name_en: 'Mathematics', name_ta: 'கணிதம்' }
    },
    {
      assessment_id: 'a2',
      subject_id: 's2',
      obtained_marks: 70,
      max_marks: 100,
      subjects: { code: 'SCI', name_en: 'Science', name_ta: 'அறிவியல்' }
    }
  ];

  const result = computeAnalyticsFromRecords({
    marks,
    assessments,
    gradingRules: GRADING_RULES,
    classNumber: 10
  });

  assert.equal(result.hasRecords, true);
  assert.equal(result.totalObtainedMarks, 200);
  assert.equal(result.totalMaxMarks, 250);
  assert.equal(result.overallPercentage, 80);
  assert.equal(result.overallGrade, 'B1');
  assert.equal(result.subjectWise[0].code, 'MAT');
  assert.equal(result.subjectWise[0].percentage, 86.67);
  assert.equal(result.historicalTrends.length, 2);
  assert.equal(result.historicalTrends[0].date, '2026-07-01');
});
