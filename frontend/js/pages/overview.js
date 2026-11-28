import { apiRequest } from '../api.js';
import {
  escapeHtml,
  renderLoadingState,
  renderEmptyState,
  renderErrorBanner,
  refreshIcons,
  formatTimeShort,
  formatSubjectName
} from '../ui.js';
import { getLanguagePreference } from '../i18n.js';

let subjectChartInstance = null;
let trendChartInstance = null;

function destroyCharts() {
  if (subjectChartInstance) {
    subjectChartInstance.destroy();
    subjectChartInstance = null;
  }
  if (trendChartInstance) {
    trendChartInstance.destroy();
    trendChartInstance = null;
  }
}

function getChartThemeColors() {
  const styles = getComputedStyle(document.documentElement);
  return {
    accent: styles.getPropertyValue('--accent').trim() || '#5969E8',
    textSecondary: styles.getPropertyValue('--text-secondary').trim() || '#707584',
    border: styles.getPropertyValue('--border').trim() || '#E7E8ED'
  };
}

export async function renderOverviewPage(container, { navigate }) {
  destroyCharts();
  container.innerHTML = renderLoadingState('Loading your academic overview...');

  try {
    const summary = await apiRequest('/dashboard/summary');
    const { profile, metrics, analytics, todayTimetable, upcomingExams } = summary;
    const lang = getLanguagePreference();

    if (!profile) {
      container.innerHTML = `
        <div class="card">
          ${renderEmptyState({
            icon: 'user-plus',
            title: 'Complete your Student Profile',
            description: 'Set up your school, education board, class, and academic year to unlock your personalized EVOLVIA AI dashboard.',
            actionHtml: `<button type="button" class="btn btn-primary" id="go-profile-setup">Set Up Profile</button>`
          })}
        </div>
      `;
      refreshIcons();
      document.getElementById('go-profile-setup')?.addEventListener('click', () => navigate('profile'));
      return;
    }

    const overallText = metrics.overallPercentage !== null ? `${metrics.overallPercentage}%` : 'No marks yet';
    const gradeMeta = metrics.overallGrade ? `Grade ${metrics.overallGrade}` : 'Add assessments in Performance';

    container.innerHTML = `
      <section class="card" style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px;">
        <div>
          <p style="font-size: 12px; color: var(--text-secondary); font-weight: 500;">${escapeHtml(profile.board?.name || 'Academic Companion')}</p>
          <h2 style="font-size: 22px; font-weight: 700; margin-top: 2px;">Welcome back, ${escapeHtml(profile.full_name)}</h2>
          <p style="color: var(--text-secondary); margin-top: 4px;">
            Class ${escapeHtml(profile.current_class)} &middot; ${escapeHtml(profile.academic_year?.label || '')} &middot; ${escapeHtml(profile.school_name)}
          </p>
        </div>
        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
          <button type="button" class="btn btn-secondary" id="dash-add-marks-btn">
            <i data-lucide="plus"></i> Record Marks
          </button>
          <button type="button" class="btn btn-primary" id="dash-ask-ai-btn">
            <i data-lucide="sparkles"></i> Ask EVOLVIA AI
          </button>
        </div>
      </section>

      <section class="grid-4" aria-label="Key academic metrics">
        <div class="card metric-card">
          <div class="metric-top">
            <span>Overall Percentage</span>
            <i data-lucide="award" style="width: 18px; height: 18px;"></i>
          </div>
          <div class="metric-value">${escapeHtml(overallText)}</div>
          <div class="metric-meta">${escapeHtml(gradeMeta)}</div>
        </div>

        <div class="card metric-card">
          <div class="metric-top">
            <span>Pending Homework</span>
            <i data-lucide="check-square" style="width: 18px; height: 18px;"></i>
          </div>
          <div class="metric-value">${escapeHtml(metrics.pendingHomeworkCount)}</div>
          <div class="metric-meta">${metrics.pendingHomeworkCount === 0 ? 'All caught up' : 'Tasks awaiting completion'}</div>
        </div>

        <div class="card metric-card">
          <div class="metric-top">
            <span>Upcoming Exams</span>
            <i data-lucide="file-text" style="width: 18px; height: 18px;"></i>
          </div>
          <div class="metric-value">${escapeHtml(metrics.upcomingExamsCount)}</div>
          <div class="metric-meta">${upcomingExams[0] ? `Next: ${escapeHtml(upcomingExams[0].exam_name)} (${escapeHtml(upcomingExams[0].exam_date)})` : 'No upcoming exams'}</div>
        </div>

        <div class="card metric-card">
          <div class="metric-top">
            <span>Today's Study Sessions</span>
            <i data-lucide="calendar-check" style="width: 18px; height: 18px;"></i>
          </div>
          <div class="metric-value">${escapeHtml(metrics.todayStudySessionsCount)}</div>
          <div class="metric-meta">Scheduled in Study Planner</div>
        </div>
      </section>

      <section class="grid-2">
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Subject Performance</h3>
              <p class="card-subtitle">Calculated strictly from recorded marks</p>
            </div>
          </div>
          ${
            analytics.hasRecords
              ? '<div class="chart-box"><canvas id="dash-subject-chart"></canvas></div>'
              : renderEmptyState({
                  icon: 'bar-chart-3',
                  title: 'No assessment records yet',
                  description: 'Add your first assessment and marks to see real subject-wise performance.'
                })
          }
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Historical Trend</h3>
              <p class="card-subtitle">Percentage progression across assessments</p>
            </div>
          </div>
          ${
            analytics.historicalTrends.length
              ? '<div class="chart-box"><canvas id="dash-trend-chart"></canvas></div>'
              : renderEmptyState({
                  icon: 'trending-up',
                  title: 'No trend data yet',
                  description: 'Performance trends appear automatically as you record assessments over time.'
                })
          }
        </div>
      </section>

      <section class="grid-2">
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Today's Timetable</h3>
              <p class="card-subtitle">Scheduled classes &amp; study blocks for today</p>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" id="dash-view-timetable">View All</button>
          </div>
          ${
            todayTimetable.length
              ? `<div style="display: flex; flex-direction: column; gap: 10px;">
                  ${todayTimetable
                    .map(
                      (item) => `
                      <div style="display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; border: 1px solid var(--border); border-radius: var(--radius-sm);">
                        <div>
                          <div style="font-weight: 500;">${escapeHtml(formatSubjectName(item.subjects, lang))}</div>
                          <div style="font-size: 12px; color: var(--text-secondary);">${escapeHtml(item.session_type)}${item.location ? ` &middot; ${escapeHtml(item.location)}` : ''}</div>
                        </div>
                        <span class="badge badge-neutral">${escapeHtml(formatTimeShort(item.start_time))} - ${escapeHtml(formatTimeShort(item.end_time))}</span>
                      </div>`
                    )
                    .join('')}
                </div>`
              : renderEmptyState({
                  icon: 'clock',
                  title: 'No sessions scheduled today',
                  description: 'Add sessions to your weekly timetable to see today’s schedule here.'
                })
          }
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">AI Insights</h3>
              <p class="card-subtitle">Personalized observations from your actual records</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="dash-generate-insights">
              <i data-lucide="sparkles"></i> Generate Insights
            </button>
          </div>
          <div id="dash-ai-insights-body" style="color: var(--text-secondary); font-size: 13px; white-space: pre-wrap;">
            Click "Generate Insights" to analyze your recorded performance, pending homework, and upcoming exams with Gemini AI.
          </div>
        </div>
      </section>
    `;

    refreshIcons();

    document.getElementById('dash-add-marks-btn')?.addEventListener('click', () => navigate('performance'));
    document.getElementById('dash-ask-ai-btn')?.addEventListener('click', () => navigate('assistant'));
    document.getElementById('dash-view-timetable')?.addEventListener('click', () => navigate('timetable'));

    document.getElementById('dash-generate-insights')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const box = document.getElementById('dash-ai-insights-body');
      btn.disabled = true;
      box.textContent = 'Analyzing your academic records with EVOLVIA AI...';
      try {
        const res = await apiRequest('/ai/insights', { method: 'POST' });
        box.style.color = 'var(--text-primary)';
        box.textContent = res.insights;
      } catch (err) {
        box.innerHTML = renderErrorBanner(err.message);
        refreshIcons();
      } finally {
        btn.disabled = false;
      }
    });

    if (analytics.hasRecords && window.Chart) {
      const colors = getChartThemeColors();
      const subjCtx = document.getElementById('dash-subject-chart');
      if (subjCtx) {
        subjectChartInstance = new window.Chart(subjCtx, {
          type: 'bar',
          data: {
            labels: analytics.subjectWise.map((s) => s.nameEn),
            datasets: [
              {
                label: 'Percentage (%)',
                data: analytics.subjectWise.map((s) => s.percentage),
                backgroundColor: colors.accent,
                borderRadius: 6
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              y: { beginAtZero: true, max: 100, grid: { color: colors.border }, ticks: { color: colors.textSecondary } },
              x: { grid: { display: false }, ticks: { color: colors.textSecondary } }
            },
            plugins: { legend: { display: false } }
          }
        });
      }

      const trendCtx = document.getElementById('dash-trend-chart');
      if (trendCtx && analytics.historicalTrends.length) {
        trendChartInstance = new window.Chart(trendCtx, {
          type: 'line',
          data: {
            labels: analytics.historicalTrends.map((t) => t.title),
            datasets: [
              {
                label: 'Assessment %',
                data: analytics.historicalTrends.map((t) => t.percentage),
                borderColor: colors.accent,
                backgroundColor: colors.accent,
                tension: 0.25,
                fill: false
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              y: { beginAtZero: true, max: 100, grid: { color: colors.border }, ticks: { color: colors.textSecondary } },
              x: { grid: { display: false }, ticks: { color: colors.textSecondary } }
            },
            plugins: { legend: { display: false } }
          }
        });
      }
    }
  } catch (err) {
    container.innerHTML = renderErrorBanner(err.message);
    refreshIcons();
  }
}
