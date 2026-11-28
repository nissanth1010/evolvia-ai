const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { env, isSupabaseConfigured, isGeminiConfigured } = require('./config/env');
const { apiLimiter } = require('./middleware/rateLimit');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const referenceRoutes = require('./routes/referenceRoutes');
const profileRoutes = require('./routes/profileRoutes');
const academicsRoutes = require('./routes/academicsRoutes');
const marksRoutes = require('./routes/marksRoutes');
const timetableRoutes = require('./routes/timetableRoutes');
const homeworkRoutes = require('./routes/homeworkRoutes');
const examsRoutes = require('./routes/examsRoutes');
const notesRoutes = require('./routes/notesRoutes');
const studyPlannerRoutes = require('./routes/studyPlannerRoutes');
const aiRoutes = require('./routes/aiRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');

const app = express();

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS policy.'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

app.use(express.json({ limit: '1mb' }));
app.use('/api', apiLimiter);

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'EVOLVIA AI API',
    supabaseConfigured: isSupabaseConfigured(),
    geminiConfigured: isGeminiConfigured(),
    timestamp: new Date().toISOString()
  });
});

app.use('/api/reference', referenceRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/academics', academicsRoutes);
app.use('/api/marks', marksRoutes);
app.use('/api/timetable', timetableRoutes);
app.use('/api/homework', homeworkRoutes);
app.use('/api/exams', examsRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/study-plans', studyPlannerRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

if (require.main === module) {
  app.listen(env.port, () => {
    console.log(`EVOLVIA AI backend listening on port ${env.port} (${env.nodeEnv})`);
  });
}

module.exports = app;
