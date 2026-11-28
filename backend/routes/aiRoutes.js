const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { aiLimiter } = require('../middleware/rateLimit');
const { asyncHandler } = require('../utils/asyncHandler');
const { requireNonEmptyString, optionalString, requireEnum } = require('../utils/validation');
const { chatWithAssistant, generateDashboardInsights } = require('../services/geminiService');

const router = express.Router();
router.use(requireAuth);
router.use(aiLimiter);

router.post('/chat', asyncHandler(async (req, res) => {
  const message = requireNonEmptyString(req.body.message, 'Message', { min: 1, max: 3000 });
  const subjectName = optionalString(req.body.subject_name, { max: 120 });
  const language = req.body.language
    ? requireEnum(req.body.language, 'Language', ['English', 'Tamil'])
    : null;
  const history = Array.isArray(req.body.history) ? req.body.history : [];

  const result = await chatWithAssistant(req.supabase, req.user.id, {
    message,
    history,
    subjectName,
    language
  });

  res.json(result);
}));

router.post('/insights', asyncHandler(async (req, res) => {
  const result = await generateDashboardInsights(req.supabase, req.user.id);
  res.json(result);
}));

module.exports = router;
