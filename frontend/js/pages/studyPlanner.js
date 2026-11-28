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
  formatTimeShort,
  formatSubjectName
} from '../ui.js';

export async function renderPlannerPage(container) {
  container.innerHTML = renderLoadingState('Loading study plans...');

  try {
    const [profile, { plans }] = await Promise.all([
      loadProfile(),
      apiRequest('/study-plans')
    ]);
    const subjects = await loadSubjects({
      boardId: profile?.board_id || null,
      classNumber: profile?.current_class || null
    });
    const lang = getLanguagePreference();

    container.innerHTML = `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Smart Study Planner</h2>
            <p class="card-subtitle">Daily &amp; weekly schedules with optional AI-assisted planning</p>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button type="button" class="btn btn-secondary" id="ai-generate-plan-btn">
              <i data-lucide="sparkles"></i> Generate AI Plan
            </button>
            <button type="button" class="btn btn-primary" id="new-plan-btn">
              <i data-lucide="plus"></i> New Study Plan
            </button>
          </div>
        </div>

        ${
          plans.length
            ? `<div style="display: flex; flex-direction: column; gap: 16px;">
                ${plans
                  .map((plan) => {
                    const sessions = (plan.study_plan_sessions || []).slice().sort((a, b) =>
                      `${a.session_date} ${a.start_time}`.localeCompare(`${b.session_date} ${b.start_time}`)
                    );
                    return `
                    <div style="border: 1px solid var(--border); border-radius: var(--radius-md); padding: 16px;">
                      <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; margin-bottom: 12px;">
                        <div>
                          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                            <h3 style="font-size: 15px; font-weight: 600;">${escapeHtml(plan.title)}</h3>
                            <span class="badge badge-neutral">${escapeHtml(plan.plan_type)}</span>
                            ${plan.is_ai_generated ? '<span class="badge badge-accent">AI Assisted</span>' : ''}
                          </div>
                          <div style="font-size: 12px; color: var(--text-secondary); margin-top: 2px;">
                            ${escapeHtml(plan.start_date)} to ${escapeHtml(plan.end_date)}
                          </div>
                        </div>
                        <div style="display: flex; gap: 8px;">
                          <button type="button" class="btn btn-secondary btn-sm add-session-btn" data-plan-id="${escapeHtml(plan.id)}">
                            <i data-lucide="plus"></i> Add Session
                          </button>
                          <button type="button" class="btn btn-danger btn-sm delete-plan-btn" data-plan-id="${escapeHtml(plan.id)}">
                            Delete
                          </button>
                        </div>
                      </div>
                      ${
                        sessions.length
                          ? `<div style="display: flex; flex-direction: column; gap: 8px;">
                              ${sessions
                                .map(
                                  (s) => `
                                  <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 12px; border: 1px solid var(--border); border-radius: var(--radius-sm);">
                                    <label style="display: flex; align-items: center; gap: 10px; cursor: pointer; flex: 1;">
                                      <input type="checkbox" class="toggle-session-cb" data-id="${escapeHtml(s.id)}" ${s.is_completed ? 'checked' : ''} />
                                      <div>
                                        <div style="font-weight: 500; ${s.is_completed ? 'text-decoration: line-through; color: var(--text-secondary);' : ''}">
                                          ${escapeHtml(s.topic)}
                                        </div>
                                        <div style="font-size: 12px; color: var(--text-secondary);">
                                          ${escapeHtml(formatSubjectName(s.subjects, lang))} &middot; ${escapeHtml(s.session_date)} &middot; ${escapeHtml(formatTimeShort(s.start_time))} - ${escapeHtml(formatTimeShort(s.end_time))}
                                        </div>
                                      </div>
                                    </label>
                                    <button type="button" class="btn btn-ghost btn-sm delete-session-btn" data-id="${escapeHtml(s.id)}">Remove</button>
                                  </div>`
                                )
                                .join('')}
                            </div>`
                          : `<p style="font-size: 13px; color: var(--text-secondary);">No sessions in this plan yet. Click "Add Session" to schedule one.</p>`
                      }
                    </div>`;
                  })
                  .join('')}
              </div>`
            : renderEmptyState({
                icon: 'calendar-check',
                title: 'No study plans yet',
                description: 'Create a daily or weekly study plan manually, or generate a draft with EVOLVIA AI.'
              })
        }
      </section>
    `;

    refreshIcons();

    document.getElementById('new-plan-btn')?.addEventListener('click', () => {
      const today = new Date().toISOString().slice(0, 10);
      openModal({
        title: 'Create Study Plan',
        bodyHtml: `
          <form id="new-plan-form" class="form-grid">
            <div class="field">
              <label for="plan-title">Plan Title</label>
              <input id="plan-title" class="input" required placeholder="e.g., Weekly Maths & Science Focus" />
            </div>
            <div class="field">
              <label for="plan-type">Plan Type</label>
              <select id="plan-type" class="select">
                <option value="daily">Daily</option>
                <option value="weekly" selected>Weekly</option>
              </select>
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="plan-start">Start Date</label>
                <input id="plan-start" class="input" type="date" value="${today}" required />
              </div>
              <div class="field">
                <label for="plan-end">End Date</label>
                <input id="plan-end" class="input" type="date" value="${today}" required />
              </div>
            </div>
            <button type="submit" class="btn btn-primary">Create Plan</button>
          </form>
        `,
        onMount(close) {
          document.getElementById('new-plan-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
              await apiRequest('/study-plans', {
                method: 'POST',
                body: {
                  title: document.getElementById('plan-title').value,
                  plan_type: document.getElementById('plan-type').value,
                  start_date: document.getElementById('plan-start').value,
                  end_date: document.getElementById('plan-end').value
                }
              });
              close();
              showToast('Study plan created.', 'success');
              renderPlannerPage(container);
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        }
      });
    });

    document.getElementById('ai-generate-plan-btn')?.addEventListener('click', () => {
      const today = new Date().toISOString().slice(0, 10);
      openModal({
        title: 'Generate AI Study Plan',
        bodyHtml: `
          <form id="ai-plan-form" class="form-grid">
            <div class="form-row-2">
              <div class="field">
                <label for="ai-plan-type">Type</label>
                <select id="ai-plan-type" class="select">
                  <option value="daily">Daily</option>
                  <option value="weekly" selected>Weekly</option>
                </select>
              </div>
              <div class="field">
                <label for="ai-plan-hours">Hours / Day</label>
                <input id="ai-plan-hours" class="input" type="number" step="0.5" min="0.5" max="12" value="2" required />
              </div>
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="ai-plan-start">Start Date</label>
                <input id="ai-plan-start" class="input" type="date" value="${today}" required />
              </div>
              <div class="field">
                <label for="ai-plan-end">End Date</label>
                <input id="ai-plan-end" class="input" type="date" value="${today}" required />
              </div>
            </div>
            <div class="field">
              <label for="ai-plan-priorities">Your Priorities (optional)</label>
              <textarea id="ai-plan-priorities" class="textarea" placeholder="e.g., Focus on Trigonometry and Physics numericals"></textarea>
            </div>
            <button type="submit" id="ai-plan-submit" class="btn btn-primary">Generate Draft</button>
          </form>
        `,
        onMount(close) {
          document.getElementById('ai-plan-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = document.getElementById('ai-plan-submit');
            btn.disabled = true;
            btn.textContent = 'Generating...';
            try {
              const startDate = document.getElementById('ai-plan-start').value;
              const endDate = document.getElementById('ai-plan-end').value;
              const planType = document.getElementById('ai-plan-type').value;
              const { draftPlan } = await apiRequest('/study-plans/generate', {
                method: 'POST',
                body: {
                  plan_type: planType,
                  start_date: startDate,
                  end_date: endDate,
                  available_hours_per_day: Number(document.getElementById('ai-plan-hours').value),
                  priorities: document.getElementById('ai-plan-priorities').value
                }
              });

              const savePlan = async () => {
                await apiRequest('/study-plans', {
                  method: 'POST',
                  body: {
                    title: draftPlan.title || 'AI Study Plan',
                    plan_type: planType,
                    start_date: startDate,
                    end_date: endDate,
                    is_ai_generated: true,
                    notes: draftPlan.notes || null,
                    sessions: draftPlan.sessions || []
                  }
                });
                showToast('AI study plan saved.', 'success');
                renderPlannerPage(container);
              };

              close();
              if (plans.length > 0) {
                openConfirmModal({
                  title: 'Save New AI Study Plan',
                  message: `Generated "${draftPlan.title || 'AI Study Plan'}" with ${(draftPlan.sessions || []).length} sessions. Existing plans will not be overwritten—save this as a new plan?`,
                  confirmLabel: 'Save Plan',
                  onConfirm: savePlan
                });
              } else {
                await savePlan();
              }
            } catch (err) {
              showToast(err.message, 'error');
              btn.disabled = false;
              btn.textContent = 'Generate Draft';
            }
          });
        }
      });
    });

    container.querySelectorAll('.add-session-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const planId = btn.dataset.planId;
        openModal({
          title: 'Add Study Session',
          bodyHtml: `
            <form id="add-sess-form" class="form-grid">
              <div class="field">
                <label for="sess-subject">Subject</label>
                <select id="sess-subject" class="select">
                  <option value="">General</option>
                  ${subjects.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(formatSubjectName(s, lang))}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="sess-topic">Topic</label>
                <input id="sess-topic" class="input" required placeholder="e.g., Quadratic Equations Practice" />
              </div>
              <div class="field">
                <label for="sess-date">Date</label>
                <input id="sess-date" class="input" type="date" value="${new Date().toISOString().slice(0, 10)}" required />
              </div>
              <div class="form-row-2">
                <div class="field">
                  <label for="sess-start">Start Time</label>
                  <input id="sess-start" class="input" type="time" value="17:00" required />
                </div>
                <div class="field">
                  <label for="sess-end">End Time</label>
                  <input id="sess-end" class="input" type="time" value="18:00" required />
                </div>
              </div>
              <button type="submit" class="btn btn-primary">Save Session</button>
            </form>
          `,
          onMount(close) {
            document.getElementById('add-sess-form')?.addEventListener('submit', async (e) => {
              e.preventDefault();
              try {
                await apiRequest(`/study-plans/${planId}/sessions`, {
                  method: 'POST',
                  body: {
                    subject_id: document.getElementById('sess-subject').value || null,
                    topic: document.getElementById('sess-topic').value,
                    session_date: document.getElementById('sess-date').value,
                    start_time: document.getElementById('sess-start').value,
                    end_time: document.getElementById('sess-end').value
                  }
                });
                close();
                showToast('Study session added.', 'success');
                renderPlannerPage(container);
              } catch (err) {
                showToast(err.message, 'error');
              }
            });
          }
        });
      });
    });

    container.querySelectorAll('.toggle-session-cb').forEach((cb) => {
      cb.addEventListener('change', async () => {
        try {
          await apiRequest(`/study-plans/sessions/${cb.dataset.id}`, {
            method: 'PATCH',
            body: { is_completed: cb.checked }
          });
          renderPlannerPage(container);
        } catch (err) {
          showToast(err.message, 'error');
          cb.checked = !cb.checked;
        }
      });
    });

    container.querySelectorAll('.delete-session-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await apiRequest(`/study-plans/sessions/${btn.dataset.id}`, { method: 'DELETE' });
          showToast('Session removed.', 'success');
          renderPlannerPage(container);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    container.querySelectorAll('.delete-plan-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        openConfirmModal({
          title: 'Delete Study Plan',
          message: 'Delete this study plan and all its scheduled sessions?',
          confirmLabel: 'Delete',
          async onConfirm() {
            try {
              await apiRequest(`/study-plans/${btn.dataset.planId}`, { method: 'DELETE' });
              showToast('Study plan deleted.', 'success');
              renderPlannerPage(container);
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
