import { apiRequest } from '../api.js';
import { loadProfile, loadSubjects } from '../referenceData.js';
import { getLanguagePreference } from '../i18n.js';
import {
  DAY_NAMES,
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

let selectedDayFilter = 'all';

export async function renderTimetablePage(container) {
  container.innerHTML = renderLoadingState('Loading timetable...');

  try {
    const [profile, { entries }] = await Promise.all([
      loadProfile(),
      apiRequest('/timetable')
    ]);
    const subjects = await loadSubjects({
      boardId: profile?.board_id || null,
      classNumber: profile?.current_class || null
    });
    const lang = getLanguagePreference();

    const filtered = selectedDayFilter === 'all'
      ? entries
      : entries.filter((e) => Number(e.day_of_week) === Number(selectedDayFilter));

    container.innerHTML = `
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Timetable</h2>
            <p class="card-subtitle">Weekly &amp; daily schedule with automatic overlap validation</p>
          </div>
          <button type="button" class="btn btn-primary" id="add-tt-btn">
            <i data-lucide="plus"></i> Add Session
          </button>
        </div>

        <div class="filter-pills" style="margin-bottom: 18px;">
          <button type="button" class="pill tt-day-pill ${selectedDayFilter === 'all' ? 'active' : ''}" data-day="all">All Week</button>
          ${DAY_NAMES.map(
            (name, idx) =>
              `<button type="button" class="pill tt-day-pill ${String(selectedDayFilter) === String(idx) ? 'active' : ''}" data-day="${idx}">${name.slice(0, 3)}</button>`
          ).join('')}
        </div>

        ${
          filtered.length
            ? `<div class="table-wrap">
                <table class="table">
                  <thead>
                    <tr>
                      <th>Day</th>
                      <th>Time</th>
                      <th>Subject</th>
                      <th>Type</th>
                      <th>Location</th>
                      <th style="text-align: right;">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${filtered
                      .map(
                        (e) => `
                        <tr>
                          <td style="font-weight: 500;">${escapeHtml(DAY_NAMES[e.day_of_week])}</td>
                          <td>${escapeHtml(formatTimeShort(e.start_time))} - ${escapeHtml(formatTimeShort(e.end_time))}</td>
                          <td>${escapeHtml(formatSubjectName(e.subjects, lang))}</td>
                          <td><span class="badge badge-neutral">${escapeHtml(e.session_type)}</span></td>
                          <td>${escapeHtml(e.location || '—')}</td>
                          <td style="text-align: right;">
                            <button type="button" class="btn btn-ghost btn-sm edit-tt-btn" data-id="${escapeHtml(e.id)}">Edit</button>
                            <button type="button" class="btn btn-ghost btn-sm delete-tt-btn" data-id="${escapeHtml(e.id)}">Delete</button>
                          </td>
                        </tr>`
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>`
            : renderEmptyState({
                icon: 'clock',
                title: 'No timetable sessions found',
                description: 'Add your classes, tuition, or self-study blocks to build your timetable.'
              })
        }
      </section>
    `;

    refreshIcons();

    container.querySelectorAll('.tt-day-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        selectedDayFilter = pill.dataset.day;
        renderTimetablePage(container);
      });
    });

    function openSessionModal(existing = null) {
      openModal({
        title: existing ? 'Edit Timetable Session' : 'Add Timetable Session',
        bodyHtml: `
          <form id="tt-form" class="form-grid">
            <div class="form-row-2">
              <div class="field">
                <label for="tt-day">Day</label>
                <select id="tt-day" class="select">
                  ${DAY_NAMES.map((d, i) => `<option value="${i}" ${existing && existing.day_of_week === i ? 'selected' : ''}>${d}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="tt-type">Session Type</label>
                <select id="tt-type" class="select">
                  ${['Class', 'Self Study', 'Revision', 'Lab', 'Tuition', 'Practice']
                    .map((t) => `<option ${existing && existing.session_type === t ? 'selected' : ''}>${t}</option>`)
                    .join('')}
                </select>
              </div>
            </div>
            <div class="field">
              <label for="tt-subject">Subject</label>
              <select id="tt-subject" class="select" required>
                ${subjects
                  .map((s) => `<option value="${escapeHtml(s.id)}" ${existing && existing.subject_id === s.id ? 'selected' : ''}>${escapeHtml(formatSubjectName(s, lang))}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="tt-start">Start Time</label>
                <input id="tt-start" class="input" type="time" value="${escapeHtml(existing ? formatTimeShort(existing.start_time) : '09:00')}" required />
              </div>
              <div class="field">
                <label for="tt-end">End Time</label>
                <input id="tt-end" class="input" type="time" value="${escapeHtml(existing ? formatTimeShort(existing.end_time) : '10:00')}" required />
              </div>
            </div>
            <div class="field">
              <label for="tt-location">Location (optional)</label>
              <input id="tt-location" class="input" value="${escapeHtml(existing?.location || '')}" placeholder="e.g., Room 204 / Home Desk" />
            </div>
            <button type="submit" class="btn btn-primary">${existing ? 'Update Session' : 'Save Session'}</button>
          </form>
        `,
        onMount(close) {
          document.getElementById('tt-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
              const body = {
                day_of_week: Number(document.getElementById('tt-day').value),
                session_type: document.getElementById('tt-type').value,
                subject_id: document.getElementById('tt-subject').value,
                start_time: document.getElementById('tt-start').value,
                end_time: document.getElementById('tt-end').value,
                location: document.getElementById('tt-location').value
              };
              if (existing) {
                await apiRequest(`/timetable/${existing.id}`, { method: 'PATCH', body });
              } else {
                await apiRequest('/timetable', { method: 'POST', body });
              }
              close();
              showToast(existing ? 'Session updated.' : 'Session added.', 'success');
              renderTimetablePage(container);
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        }
      });
    }

    document.getElementById('add-tt-btn')?.addEventListener('click', () => openSessionModal());

    container.querySelectorAll('.edit-tt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = entries.find((e) => e.id === btn.dataset.id);
        if (item) openSessionModal(item);
      });
    });

    container.querySelectorAll('.delete-tt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        openConfirmModal({
          title: 'Delete Timetable Session',
          message: 'Remove this session from your timetable?',
          confirmLabel: 'Delete',
          async onConfirm() {
            try {
              await apiRequest(`/timetable/${btn.dataset.id}`, { method: 'DELETE' });
              showToast('Session deleted.', 'success');
              renderTimetablePage(container);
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
