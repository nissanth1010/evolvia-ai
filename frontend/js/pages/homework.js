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

let currentFilter = 'all';

export async function renderHomeworkPage(container) {
  container.innerHTML = renderLoadingState('Loading homework...');

  try {
    const [profile, { tasks }] = await Promise.all([
      loadProfile(),
      apiRequest(`/homework?filter=${encodeURIComponent(currentFilter)}`)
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
            <h2 class="card-title">Homework Management</h2>
            <p class="card-subtitle">Track pending, completed, and overdue assignments</p>
          </div>
          <button type="button" class="btn btn-primary" id="add-hw-btn">
            <i data-lucide="plus"></i> Add Homework
          </button>
        </div>

        <div class="filter-pills" style="margin-bottom: 18px;">
          ${['all', 'pending', 'completed', 'overdue']
            .map(
              (f) =>
                `<button type="button" class="pill hw-filter-pill ${currentFilter === f ? 'active' : ''}" data-filter="${f}">${f.charAt(0).toUpperCase() + f.slice(1)}</button>`
            )
            .join('')}
        </div>

        ${
          tasks.length
            ? `<div style="display: flex; flex-direction: column; gap: 10px;">
                ${tasks
                  .map(
                    (task) => `
                    <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; padding: 14px; border: 1px solid var(--border); border-radius: var(--radius-sm);">
                      <label style="display: flex; align-items: flex-start; gap: 12px; cursor: pointer; flex: 1;">
                        <input type="checkbox" class="hw-toggle-cb" data-id="${escapeHtml(task.id)}" ${task.status === 'completed' ? 'checked' : ''} style="margin-top: 3px;" />
                        <div>
                          <div style="font-weight: 600; ${task.status === 'completed' ? 'text-decoration: line-through; color: var(--text-secondary);' : ''}">
                            ${escapeHtml(task.title)}
                          </div>
                          ${task.description ? `<p style="font-size: 13px; color: var(--text-secondary); margin-top: 2px;">${escapeHtml(task.description)}</p>` : ''}
                          <div style="display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; align-items: center;">
                            <span class="badge badge-neutral">${escapeHtml(formatSubjectName(task.subjects, lang))}</span>
                            <span class="badge ${task.is_overdue ? 'badge-danger' : task.status === 'completed' ? 'badge-success' : 'badge-warning'}">
                              ${task.is_overdue ? `Overdue (${escapeHtml(task.due_date)})` : task.status === 'completed' ? 'Completed' : `Due ${escapeHtml(task.due_date)}`}
                            </span>
                          </div>
                        </div>
                      </label>
                      <div style="display: flex; gap: 6px;">
                        <button type="button" class="btn btn-ghost btn-sm hw-edit-btn" data-id="${escapeHtml(task.id)}">Edit</button>
                        <button type="button" class="btn btn-ghost btn-sm hw-delete-btn" data-id="${escapeHtml(task.id)}">Delete</button>
                      </div>
                    </div>`
                  )
                  .join('')}
              </div>`
            : renderEmptyState({
                icon: 'check-square',
                title: `No ${currentFilter === 'all' ? '' : currentFilter + ' '}homework`,
                description: 'Add homework assignments with due dates to stay on top of deadlines.'
              })
        }
      </section>
    `;

    refreshIcons();

    container.querySelectorAll('.hw-filter-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        currentFilter = pill.dataset.filter;
        renderHomeworkPage(container);
      });
    });

    function openHomeworkModal(existing = null) {
      openModal({
        title: existing ? 'Edit Homework' : 'Add Homework',
        bodyHtml: `
          <form id="hw-form" class="form-grid">
            <div class="field">
              <label for="hw-subject">Subject</label>
              <select id="hw-subject" class="select" required>
                ${subjects
                  .map((s) => `<option value="${escapeHtml(s.id)}" ${existing && existing.subject_id === s.id ? 'selected' : ''}>${escapeHtml(formatSubjectName(s, lang))}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="field">
              <label for="hw-title">Title</label>
              <input id="hw-title" class="input" required value="${escapeHtml(existing?.title || '')}" placeholder="e.g., Exercise 3.2 Problems 1-10" />
            </div>
            <div class="field">
              <label for="hw-desc">Description (optional)</label>
              <textarea id="hw-desc" class="textarea">${escapeHtml(existing?.description || '')}</textarea>
            </div>
            <div class="field">
              <label for="hw-due">Due Date</label>
              <input id="hw-due" class="input" type="date" required value="${escapeHtml(existing?.due_date || new Date().toISOString().slice(0, 10))}" />
            </div>
            <button type="submit" class="btn btn-primary">${existing ? 'Update Homework' : 'Save Homework'}</button>
          </form>
        `,
        onMount(close) {
          document.getElementById('hw-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
              const body = {
                subject_id: document.getElementById('hw-subject').value,
                title: document.getElementById('hw-title').value,
                description: document.getElementById('hw-desc').value,
                due_date: document.getElementById('hw-due').value
              };
              if (existing) {
                await apiRequest(`/homework/${existing.id}`, { method: 'PATCH', body });
              } else {
                await apiRequest('/homework', { method: 'POST', body });
              }
              close();
              showToast(existing ? 'Homework updated.' : 'Homework added.', 'success');
              renderHomeworkPage(container);
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        }
      });
    }

    document.getElementById('add-hw-btn')?.addEventListener('click', () => openHomeworkModal());

    container.querySelectorAll('.hw-toggle-cb').forEach((cb) => {
      cb.addEventListener('change', async () => {
        try {
          await apiRequest(`/homework/${cb.dataset.id}`, {
            method: 'PATCH',
            body: { status: cb.checked ? 'completed' : 'pending' }
          });
          renderHomeworkPage(container);
        } catch (err) {
          showToast(err.message, 'error');
          cb.checked = !cb.checked;
        }
      });
    });

    container.querySelectorAll('.hw-edit-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const task = tasks.find((t) => t.id === btn.dataset.id);
        if (task) openHomeworkModal(task);
      });
    });

    container.querySelectorAll('.hw-delete-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        openConfirmModal({
          title: 'Delete Homework',
          message: 'Remove this homework assignment?',
          confirmLabel: 'Delete',
          async onConfirm() {
            try {
              await apiRequest(`/homework/${btn.dataset.id}`, { method: 'DELETE' });
              showToast('Homework deleted.', 'success');
              renderHomeworkPage(container);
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
