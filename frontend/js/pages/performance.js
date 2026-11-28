import { apiRequest } from '../api.js';
import { loadProfile, loadSubjects } from '../referenceData.js';
import { getLanguagePreference } from '../i18n.js';
import {
  escapeHtml,
  renderLoadingState,
  renderEmptyState,
  renderErrorBanner,
  refreshIcons,
  showToast,
  openModal,
  openConfirmModal,
  formatSubjectName
} from '../ui.js';

let perfSubjectChart = null;
let perfTrendChart = null;

export async function renderPerformancePage(container) {
  if (perfSubjectChart) { perfSubjectChart.destroy(); perfSubjectChart = null; }
  if (perfTrendChart) { perfTrendChart.destroy(); perfTrendChart = null; }

  container.innerHTML = renderLoadingState('Loading marks and performance analytics...');

  try {
    const [profile, { assessments }, { analytics }] = await Promise.all([
      loadProfile(),
      apiRequest('/marks/assessments'),
      apiRequest('/marks/analytics')
    ]);

    const subjects = await loadSubjects({
      boardId: profile?.board_id || null,
      classNumber: profile?.current_class || null
    });
    const lang = getLanguagePreference();

    container.innerHTML = `
      <section class="grid-4">
        <div class="card metric-card">
          <div class="metric-top"><span>Overall Percentage</span><i data-lucide="percent" style="width:18px;height:18px;"></i></div>
          <div class="metric-value">${analytics.overallPercentage !== null ? `${escapeHtml(analytics.overallPercentage)}%` : '—'}</div>
          <div class="metric-meta">${analytics.overallGrade ? `Grade ${escapeHtml(analytics.overallGrade)}` : 'No marks recorded'}</div>
        </div>
        <div class="card metric-card">
          <div class="metric-top"><span>Total Marks</span><i data-lucide="calculator" style="width:18px;height:18px;"></i></div>
          <div class="metric-value">${analytics.hasRecords ? `${escapeHtml(analytics.totalObtainedMarks)} / ${escapeHtml(analytics.totalMaxMarks)}` : '—'}</div>
          <div class="metric-meta">Across all recorded subjects</div>
        </div>
        <div class="card metric-card">
          <div class="metric-top"><span>Assessments</span><i data-lucide="clipboard-list" style="width:18px;height:18px;"></i></div>
          <div class="metric-value">${escapeHtml(assessments.length)}</div>
          <div class="metric-meta">Recorded evaluations</div>
        </div>
        <div class="card metric-card">
          <div class="metric-top"><span>Subjects Tracked</span><i data-lucide="book" style="width:18px;height:18px;"></i></div>
          <div class="metric-value">${escapeHtml(analytics.subjectCount)}</div>
          <div class="metric-meta">With valid marks</div>
        </div>
      </section>

      <section class="grid-2">
        <div class="card">
          <div class="card-header"><h2 class="card-title">Subject-wise Percentage</h2></div>
          ${
            analytics.hasRecords
              ? '<div class="chart-box"><canvas id="perf-subject-chart"></canvas></div>'
              : renderEmptyState({ icon: 'bar-chart-3', title: 'No subject marks yet', description: 'Create an assessment and add marks below.' })
          }
        </div>
        <div class="card">
          <div class="card-header"><h2 class="card-title">Assessment Trend</h2></div>
          ${
            analytics.historicalTrends.length
              ? '<div class="chart-box"><canvas id="perf-trend-chart"></canvas></div>'
              : renderEmptyState({ icon: 'trending-up', title: 'No trend data yet', description: 'Record assessments over time to visualize progress.' })
          }
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Assessments &amp; Marks</h2>
            <p class="card-subtitle">Add assessments and subject marks (obtained marks cannot exceed max marks)</p>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button type="button" class="btn btn-secondary" id="new-assessment-btn">
              <i data-lucide="folder-plus"></i> New Assessment
            </button>
            <button type="button" class="btn btn-primary" id="add-mark-btn" ${assessments.length ? '' : 'disabled'}>
              <i data-lucide="plus"></i> Add Subject Mark
            </button>
          </div>
        </div>

        ${
          assessments.length
            ? `<div style="display: flex; flex-direction: column; gap: 16px;">
                ${assessments
                  .map((a) => {
                    const marksList = a.marks || [];
                    return `
                    <div style="border: 1px solid var(--border); border-radius: var(--radius-md); padding: 16px;">
                      <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 12px;">
                        <div>
                          <div style="font-weight: 600; font-size: 15px;">${escapeHtml(a.title)}</div>
                          <div style="font-size: 12px; color: var(--text-secondary);">
                            ${escapeHtml(a.assessment_type)} &middot; ${escapeHtml(a.assessment_date)}
                          </div>
                        </div>
                        <button type="button" class="btn btn-danger btn-sm delete-assessment-btn" data-id="${escapeHtml(a.id)}">
                          <i data-lucide="trash-2"></i> Delete Assessment
                        </button>
                      </div>
                      ${
                        marksList.length
                          ? `<div class="table-wrap">
                              <table class="table">
                                <thead>
                                  <tr>
                                    <th>Subject</th>
                                    <th>Obtained</th>
                                    <th>Max Marks</th>
                                    <th>Percentage</th>
                                    <th style="text-align: right;">Actions</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  ${marksList
                                    .map((m) => {
                                      const pct = ((Number(m.obtained_marks) / Number(m.max_marks)) * 100).toFixed(1);
                                      return `
                                      <tr>
                                        <td style="font-weight: 500;">${escapeHtml(formatSubjectName(m.subjects, lang))}</td>
                                        <td>${escapeHtml(m.obtained_marks)}</td>
                                        <td>${escapeHtml(m.max_marks)}</td>
                                        <td><span class="badge badge-accent">${escapeHtml(pct)}%</span></td>
                                        <td style="text-align: right;">
                                          <button type="button" class="btn btn-ghost btn-sm edit-mark-btn"
                                            data-id="${escapeHtml(m.id)}"
                                            data-obtained="${escapeHtml(m.obtained_marks)}"
                                            data-max="${escapeHtml(m.max_marks)}"
                                            data-remarks="${escapeHtml(m.remarks || '')}">Edit</button>
                                          <button type="button" class="btn btn-ghost btn-sm delete-mark-btn" data-id="${escapeHtml(m.id)}">Delete</button>
                                        </td>
                                      </tr>`;
                                    })
                                    .join('')}
                                </tbody>
                              </table>
                            </div>`
                          : `<p style="font-size: 13px; color: var(--text-secondary);">No subject marks recorded in this assessment yet.</p>`
                      }
                    </div>`;
                  })
                  .join('')}
              </div>`
            : renderEmptyState({
                icon: 'clipboard-list',
                title: 'No assessments recorded',
                description: 'Click "New Assessment" to record your first unit test, quarterly, or exam.'
              })
        }
      </section>
    `;

    refreshIcons();

    if (analytics.hasRecords && window.Chart) {
      const styles = getComputedStyle(document.documentElement);
      const accent = styles.getPropertyValue('--accent').trim() || '#5969E8';
      const border = styles.getPropertyValue('--border').trim() || '#E7E8ED';
      const textSec = styles.getPropertyValue('--text-secondary').trim() || '#707584';

      perfSubjectChart = new window.Chart(document.getElementById('perf-subject-chart'), {
        type: 'bar',
        data: {
          labels: analytics.subjectWise.map((s) => s.nameEn),
          datasets: [{ label: '%', data: analytics.subjectWise.map((s) => s.percentage), backgroundColor: accent, borderRadius: 6 }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: { beginAtZero: true, max: 100, grid: { color: border }, ticks: { color: textSec } },
            x: { grid: { display: false }, ticks: { color: textSec } }
          },
          plugins: { legend: { display: false } }
        }
      });

      if (analytics.historicalTrends.length) {
        perfTrendChart = new window.Chart(document.getElementById('perf-trend-chart'), {
          type: 'line',
          data: {
            labels: analytics.historicalTrends.map((t) => t.title),
            datasets: [{ label: '%', data: analytics.historicalTrends.map((t) => t.percentage), borderColor: accent, tension: 0.25 }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              y: { beginAtZero: true, max: 100, grid: { color: border }, ticks: { color: textSec } },
              x: { grid: { display: false }, ticks: { color: textSec } }
            },
            plugins: { legend: { display: false } }
          }
        });
      }
    }

    document.getElementById('new-assessment-btn')?.addEventListener('click', () => {
      openModal({
        title: 'Create Assessment',
        bodyHtml: `
          <form id="create-assessment-form" class="form-grid">
            <div class="field">
              <label for="assess-title">Assessment Title</label>
              <input id="assess-title" class="input" required placeholder="e.g., Quarterly Examination" />
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="assess-type">Type</label>
                <select id="assess-type" class="select">
                  <option>Unit Test</option>
                  <option>Midterm</option>
                  <option>Quarterly</option>
                  <option>Half-Yearly</option>
                  <option>Annual</option>
                  <option>Assignment</option>
                  <option>Practical</option>
                </select>
              </div>
              <div class="field">
                <label for="assess-date">Date</label>
                <input id="assess-date" class="input" type="date" required value="${new Date().toISOString().slice(0, 10)}" />
              </div>
            </div>
            <button type="submit" class="btn btn-primary">Save Assessment</button>
          </form>
        `,
        onMount(close) {
          document.getElementById('create-assessment-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
              await apiRequest('/marks/assessments', {
                method: 'POST',
                body: {
                  title: document.getElementById('assess-title').value,
                  assessment_type: document.getElementById('assess-type').value,
                  assessment_date: document.getElementById('assess-date').value
                }
              });
              close();
              showToast('Assessment created.', 'success');
              renderPerformancePage(container);
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        }
      });
    });

    document.getElementById('add-mark-btn')?.addEventListener('click', () => {
      openModal({
        title: 'Add Subject Mark',
        bodyHtml: `
          <form id="add-mark-form" class="form-grid">
            <div class="field">
              <label for="mark-assess">Assessment</label>
              <select id="mark-assess" class="select" required>
                ${assessments.map((a) => `<option value="${escapeHtml(a.id)}">${escapeHtml(a.title)} (${escapeHtml(a.assessment_date)})</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="mark-subject">Subject</label>
              <select id="mark-subject" class="select" required>
                ${subjects.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(formatSubjectName(s, lang))}</option>`).join('')}
              </select>
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="mark-obtained">Obtained Marks</label>
                <input id="mark-obtained" class="input" type="number" step="0.01" min="0" required />
              </div>
              <div class="field">
                <label for="mark-max">Maximum Marks</label>
                <input id="mark-max" class="input" type="number" step="0.01" min="1" value="100" required />
              </div>
            </div>
            <div class="field">
              <label for="mark-remarks">Remarks (optional)</label>
              <input id="mark-remarks" class="input" placeholder="e.g., Strong in algebra" />
            </div>
            <button type="submit" class="btn btn-primary">Save Mark</button>
          </form>
        `,
        onMount(close) {
          document.getElementById('add-mark-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const obtained = Number(document.getElementById('mark-obtained').value);
            const max = Number(document.getElementById('mark-max').value);
            if (obtained > max) {
              showToast('Obtained marks cannot exceed maximum marks.', 'error');
              return;
            }
            try {
              await apiRequest('/marks', {
                method: 'POST',
                body: {
                  assessment_id: document.getElementById('mark-assess').value,
                  subject_id: document.getElementById('mark-subject').value,
                  obtained_marks: obtained,
                  max_marks: max,
                  remarks: document.getElementById('mark-remarks').value
                }
              });
              close();
              showToast('Mark recorded.', 'success');
              renderPerformancePage(container);
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        }
      });
    });

    container.querySelectorAll('.edit-mark-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        openModal({
          title: 'Edit Mark',
          bodyHtml: `
            <form id="edit-mark-form" class="form-grid">
              <div class="form-row-2">
                <div class="field">
                  <label for="edit-obtained">Obtained Marks</label>
                  <input id="edit-obtained" class="input" type="number" step="0.01" min="0" value="${escapeHtml(btn.dataset.obtained)}" required />
                </div>
                <div class="field">
                  <label for="edit-max">Maximum Marks</label>
                  <input id="edit-max" class="input" type="number" step="0.01" min="1" value="${escapeHtml(btn.dataset.max)}" required />
                </div>
              </div>
              <div class="field">
                <label for="edit-remarks">Remarks</label>
                <input id="edit-remarks" class="input" value="${escapeHtml(btn.dataset.remarks)}" />
              </div>
              <button type="submit" class="btn btn-primary">Update Mark</button>
            </form>
          `,
          onMount(close) {
            document.getElementById('edit-mark-form')?.addEventListener('submit', async (e) => {
              e.preventDefault();
              const obtained = Number(document.getElementById('edit-obtained').value);
              const max = Number(document.getElementById('edit-max').value);
              if (obtained > max) {
                showToast('Obtained marks cannot exceed maximum marks.', 'error');
                return;
              }
              try {
                await apiRequest(`/marks/${id}`, {
                  method: 'PATCH',
                  body: {
                    obtained_marks: obtained,
                    max_marks: max,
                    remarks: document.getElementById('edit-remarks').value
                  }
                });
                close();
                showToast('Mark updated.', 'success');
                renderPerformancePage(container);
              } catch (err) {
                showToast(err.message, 'error');
              }
            });
          }
        });
      });
    });

    container.querySelectorAll('.delete-mark-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        openConfirmModal({
          title: 'Delete Mark',
          message: 'Remove this subject mark from your records?',
          confirmLabel: 'Delete',
          async onConfirm() {
            try {
              await apiRequest(`/marks/${btn.dataset.id}`, { method: 'DELETE' });
              showToast('Mark deleted.', 'success');
              renderPerformancePage(container);
            } catch (err) {
              showToast(err.message, 'error');
            }
          }
        });
      });
    });

    container.querySelectorAll('.delete-assessment-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        openConfirmModal({
          title: 'Delete Assessment',
          message: 'Delete this assessment and all marks inside it?',
          confirmLabel: 'Delete',
          async onConfirm() {
            try {
              await apiRequest(`/marks/assessments/${btn.dataset.id}`, { method: 'DELETE' });
              showToast('Assessment deleted.', 'success');
              renderPerformancePage(container);
            } catch (err) {
              showToast(err.message, 'error');
            }
          }
        });
      });
    });
  } catch (err) {
    container.innerHTML = renderErrorBanner(err.message);
    refreshIcons();
  }
}
