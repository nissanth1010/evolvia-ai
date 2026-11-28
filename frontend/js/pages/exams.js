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

export async function renderExamsPage(container) {
  container.innerHTML = renderLoadingState('Loading exams...');

  try {
    const [profile, { exams }] = await Promise.all([
      loadProfile(),
      apiRequest('/exams')
    ]);
    const subjects = await loadSubjects({
      boardId: profile?.board_id || null,
      classNumber: profile?.current_class || null
    });
    const lang = getLanguagePreference();

    const upcoming = exams.filter((e) => !e.is_past);
    const past = exams.filter((e) => e.is_past);

    const renderExamRow = (exam) => {
      const countdown = exam.is_past
        ? 'Completed / Past'
        : exam.is_today
        ? 'Today'
        : `${exam.days_remaining} day${exam.days_remaining === 1 ? '' : 's'} left`;
      const badgeClass = exam.is_past ? 'badge-neutral' : exam.days_remaining <= 7 ? 'badge-warning' : 'badge-accent';

      return `
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 14px; border: 1px solid var(--border); border-radius: var(--radius-sm); flex-wrap: wrap;">
          <div>
            <div style="font-weight: 600;">${escapeHtml(exam.exam_name)}</div>
            <div style="font-size: 12px; color: var(--text-secondary); margin-top: 2px;">
              ${escapeHtml(exam.subjects ? formatSubjectName(exam.subjects, lang) : exam.category)} &middot; ${escapeHtml(exam.exam_date)}
            </div>
            ${exam.description ? `<p style="font-size: 13px; color: var(--text-secondary); margin-top: 6px;">${escapeHtml(exam.description)}</p>` : ''}
          </div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <span class="badge ${badgeClass}">${escapeHtml(countdown)}</span>
            <button type="button" class="btn btn-ghost btn-sm edit-exam-btn" data-id="${escapeHtml(exam.id)}">Edit</button>
            <button type="button" class="btn btn-ghost btn-sm delete-exam-btn" data-id="${escapeHtml(exam.id)}">Delete</button>
          </div>
        </div>
      `;
    };

    container.innerHTML = `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Upcoming Exams</h2>
            <p class="card-subtitle">Real date countdowns for your upcoming assessments</p>
          </div>
          <button type="button" class="btn btn-primary" id="add-exam-btn">
            <i data-lucide="plus"></i> Add Exam
          </button>
        </div>
        ${
          upcoming.length
            ? `<div style="display: flex; flex-direction: column; gap: 10px;">${upcoming.map(renderExamRow).join('')}</div>`
            : renderEmptyState({
                icon: 'file-text',
                title: 'No upcoming exams scheduled',
                description: 'Add your upcoming exams to track countdowns and inform your AI study plans.'
              })
        }
      </section>

      ${
        past.length
          ? `<section class="card">
              <div class="card-header">
                <h2 class="card-title">Past Exams</h2>
              </div>
              <div style="display: flex; flex-direction: column; gap: 10px;">${past.map(renderExamRow).join('')}</div>
            </section>`
          : ''
      }
    `;

    refreshIcons();

    function openExamModal(existing = null) {
      openModal({
        title: existing ? 'Edit Exam' : 'Add Exam',
        bodyHtml: `
          <form id="exam-form" class="form-grid">
            <div class="field">
              <label for="exam-name">Exam Name</label>
              <input id="exam-name" class="input" required value="${escapeHtml(existing?.exam_name || '')}" placeholder="e.g., Half-Yearly Mathematics" />
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="exam-subject">Subject (optional)</label>
                <select id="exam-subject" class="select">
                  <option value="">General / All Subjects</option>
                  ${subjects
                    .map((s) => `<option value="${escapeHtml(s.id)}" ${existing && existing.subject_id === s.id ? 'selected' : ''}>${escapeHtml(formatSubjectName(s, lang))}</option>`)
                    .join('')}
                </select>
              </div>
              <div class="field">
                <label for="exam-category">Category</label>
                <input id="exam-category" class="input" required value="${escapeHtml(existing?.category || 'Subject Exam')}" />
              </div>
            </div>
            <div class="field">
              <label for="exam-date">Exam Date</label>
              <input id="exam-date" class="input" type="date" required value="${escapeHtml(existing?.exam_date || new Date().toISOString().slice(0, 10))}" />
            </div>
            <div class="field">
              <label for="exam-desc">Syllabus / Notes (optional)</label>
              <textarea id="exam-desc" class="textarea">${escapeHtml(existing?.description || '')}</textarea>
            </div>
            <button type="submit" class="btn btn-primary">${existing ? 'Update Exam' : 'Save Exam'}</button>
          </form>
        `,
        onMount(close) {
          document.getElementById('exam-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
              const body = {
                exam_name: document.getElementById('exam-name').value,
                subject_id: document.getElementById('exam-subject').value || null,
                category: document.getElementById('exam-category').value,
                exam_date: document.getElementById('exam-date').value,
                description: document.getElementById('exam-desc').value
              };
              if (existing) {
                await apiRequest(`/exams/${existing.id}`, { method: 'PATCH', body });
              } else {
                await apiRequest('/exams', { method: 'POST', body });
              }
              close();
              showToast(existing ? 'Exam updated.' : 'Exam added.', 'success');
              renderExamsPage(container);
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        }
      });
    }

    document.getElementById('add-exam-btn')?.addEventListener('click', () => openExamModal());

    container.querySelectorAll('.edit-exam-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = exams.find((e) => e.id === btn.dataset.id);
        if (item) openExamModal(item);
      });
    });

    container.querySelectorAll('.delete-exam-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        openConfirmModal({
          title: 'Delete Exam',
          message: 'Remove this exam from your schedule?',
          confirmLabel: 'Delete',
          async onConfirm() {
            try {
              await apiRequest(`/exams/${btn.dataset.id}`, { method: 'DELETE' });
              showToast('Exam deleted.', 'success');
              renderExamsPage(container);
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
