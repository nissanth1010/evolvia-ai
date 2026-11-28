const express = require('express');
const { createAnonSupabaseClient } = require('../config/supabase');
const { asyncHandler } = require('../utils/asyncHandler');
const { isValidUuid } = require('../utils/validation');

const router = express.Router();

router.get('/boards', asyncHandler(async (_req, res) => {
  const supabase = createAnonSupabaseClient();
  const { data, error } = await supabase
    .from('education_boards')
    .select('id, code, name, description, min_class, max_class, supported_languages')
    .eq('is_active', true)
    .order('name', { ascending: true });

  if (error) throw error;
  res.json({ boards: data || [] });
}));

router.get('/academic-years', asyncHandler(async (req, res) => {
  const supabase = createAnonSupabaseClient();
  let query = supabase
    .from('academic_years')
    .select('id, board_id, label, start_date, end_date, promotion_date')
    .eq('is_active', true)
    .order('start_date', { ascending: true });

  if (req.query.boardId && isValidUuid(req.query.boardId)) {
    query = query.eq('board_id', req.query.boardId.trim());
  }

  const { data, error } = await query;
  if (error) throw error;
  res.json({ academicYears: data || [] });
}));

router.get('/subjects', asyncHandler(async (req, res) => {
  const supabase = createAnonSupabaseClient();
  let query = supabase
    .from('subjects')
    .select('id, board_id, code, name_en, name_ta, min_class, max_class, default_max_marks')
    .eq('is_active', true)
    .order('name_en', { ascending: true });

  if (req.query.boardId && isValidUuid(req.query.boardId)) {
    query = query.eq('board_id', req.query.boardId.trim());
  }

  const classNum = Number(req.query.classNumber);
  if (Number.isInteger(classNum) && classNum >= 1 && classNum <= 12) {
    query = query.lte('min_class', classNum).gte('max_class', classNum);
  }

  const { data, error } = await query;
  if (error) throw error;
  res.json({ subjects: data || [] });
}));

router.get('/grading-rules', asyncHandler(async (req, res) => {
  const supabase = createAnonSupabaseClient();
  let query = supabase
    .from('grading_rules')
    .select('id, board_id, min_class, max_class, grade_label, min_percentage, max_percentage, grade_point, description')
    .order('min_percentage', { ascending: false });

  if (req.query.boardId && isValidUuid(req.query.boardId)) {
    query = query.eq('board_id', req.query.boardId.trim());
  }

  const { data, error } = await query;
  if (error) throw error;
  res.json({ gradingRules: data || [] });
}));

module.exports = router;
