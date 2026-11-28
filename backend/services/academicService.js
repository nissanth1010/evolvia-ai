async function getAcademicHistory(supabase, studentId) {
  const { data, error } = await supabase
    .from('student_enrollments')
    .select(`
      id,
      class_number,
      school_name,
      status,
      is_current,
      promoted_from_enrollment_id,
      notes,
      created_at,
      board:education_boards(id, code, name),
      academic_year:academic_years(id, label, start_date, end_date, promotion_date)
    `)
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

async function getProgressionStatus(supabase, studentId) {
  const { data: current, error: currErr } = await supabase
    .from('student_enrollments')
    .select(`
      id,
      board_id,
      academic_year_id,
      class_number,
      school_name,
      status,
      academic_year:academic_years(id, label, start_date, end_date, promotion_date)
    `)
    .eq('student_id', studentId)
    .eq('is_current', true)
    .maybeSingle();

  if (currErr) throw currErr;
  if (!current) {
    return {
      status: 'NO_ACTIVE_ENROLLMENT',
      eligible: false,
      message: 'No active enrollment found. Complete your student profile first.'
    };
  }

  const today = new Date().toISOString().slice(0, 10);
  const currentYear = current.academic_year;

  const { data: nextYears, error: nextErr } = await supabase
    .from('academic_years')
    .select('id, label, start_date, end_date, promotion_date')
    .eq('board_id', current.board_id)
    .eq('is_active', true)
    .gt('start_date', currentYear.start_date)
    .order('start_date', { ascending: true })
    .limit(1);

  if (nextErr) throw nextErr;
  const nextYear = nextYears?.[0] || null;

  if (!nextYear) {
    return {
      status: 'NEXT_YEAR_NOT_CONFIGURED',
      eligible: false,
      currentEnrollment: current,
      nextYear: null,
      message: 'The next academic year is not configured for your education board yet.'
    };
  }

  const { data: existingNext } = await supabase
    .from('student_enrollments')
    .select('id, class_number, academic_year_id')
    .eq('student_id', studentId)
    .eq('academic_year_id', nextYear.id)
    .maybeSingle();

  if (existingNext) {
    return {
      status: 'ALREADY_PROMOTED',
      eligible: false,
      currentEnrollment: current,
      nextYear,
      message: `Already enrolled in ${nextYear.label}.`
    };
  }

  if (current.class_number >= 12) {
    return {
      status: 'GRADUATED_CLASS_12',
      eligible: false,
      canRepeat: true,
      currentEnrollment: current,
      nextYear,
      message: 'Class 12 is the final school class. Class 13 will not be created (you may only record a repeat of Class 12 if needed).'
    };
  }

  if (today < currentYear.promotion_date) {
    return {
      status: 'PROMOTION_DATE_NOT_REACHED',
      eligible: false,
      currentEnrollment: current,
      nextYear,
      promotionDate: currentYear.promotion_date,
      message: `Automatic progression opens on ${currentYear.promotion_date}.`
    };
  }

  return {
    status: 'ELIGIBLE',
    eligible: true,
    currentEnrollment: current,
    nextYear,
    promotionDate: currentYear.promotion_date,
    message: `Eligible to progress from Class ${current.class_number} (${currentYear.label}) to Class ${current.class_number + 1} (${nextYear.label}).`
  };
}

async function promoteStudent(supabase, { newSchoolName = null, repeatClass = false } = {}) {
  const { data, error } = await supabase.rpc('promote_student_enrollment', {
    p_new_school_name: newSchoolName,
    p_repeat_class: Boolean(repeatClass)
  });

  if (error) throw error;
  return data;
}

module.exports = {
  getAcademicHistory,
  getProgressionStatus,
  promoteStudent
};
