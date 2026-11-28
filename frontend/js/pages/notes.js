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

let searchQuery = '';
let subjectFilter = '';

export async function renderNotesPage(container) {
  container.innerHTML = renderLoadingState('Loading your notes...');

  try {
    const params = new URLSearchParams();
    if (searchQuery) params.set('q', searchQuery);
    if (subjectFilter) params.set('subjectId', subjectFilter);

    const [profile, { notes }] = await Promise.all([
      loadProfile(),
      apiRequest(`/notes?${params.toString()}`)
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
            <h2 class="card-title">My Notes</h2>
            <p class="card-subtitle">Subject-wise study notes stored securely in your account</p>
          </div>
          <button type="button" class="btn btn-primary" id="new-note-btn">
            <i data-lucide="plus"></i> New Note
          </button>
        </div>

        <div style="display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 18px;">
          <input id="notes-search-input" class="input" style="flex: 1; min-width: 200px;" type="search" placeholder="Search notes by title or content..." value="${escapeHtml(searchQuery)}" />
          <select id="notes-subject-filter" class="select" style="width: auto; min-width: 180px;">
            <option value="">All Subjects</option>
            ${subjects
              .map((s) => `<option value="${escapeHtml(s.id)}" ${subjectFilter === s.id ? 'selected' : ''}>${escapeHtml(formatSubjectName(s, lang))}</option>`)
              .join('')}
          </select>
        </div>

        ${
          notes.length
            ? `<div class="grid-3">
                ${notes
                  .map(
                    (n) => `
                    <article class="card" style="display: flex; flex-direction: column; justify-content: space-between; gap: 12px;">
                      <div>
                        <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
                          <h3 style="font-size: 15px; font-weight: 600;">${escapeHtml(n.title)}</h3>
                          <span class="badge badge-neutral">${escapeHtml(n.subjects ? formatSubjectName(n.subjects, lang) : 'General')}</span>
                        </div>
                        <p style="font-size: 13px; color: var(--text-secondary); margin-top: 8px; white-space: pre-wrap; max-height: 120px; overflow: hidden;">
                          ${escapeHtml(n.content || 'Empty note')}
                        </p>
                      </div>
                      <div style="display: flex; justify-content: space-between; align-items: center; padding-top: 10px; border-top: 1px solid var(--border);">
                        <span style="font-size: 11px; color: var(--text-secondary);">${escapeHtml(String(n.updated_at).slice(0, 10))}</span>
                        <div style="display: flex; gap: 4px;">
                          <button type="button" class="btn btn-ghost btn-sm edit-note-btn" data-id="${escapeHtml(n.id)}">Edit</button>
                          <button type="button" class="btn btn-ghost btn-sm delete-note-btn" data-id="${escapeHtml(n.id)}">Delete</button>
                        </div>
                      </div>
                    </article>`
                  )
                  .join('')}
              </div>`
            : renderEmptyState({
                icon: 'book-open',
                title: 'No notes found',
                description: 'Create your first study note or clear your search filter.'
              })
        }
      </section>
    `;

    refreshIcons();

    const searchInput = document.getElementById('notes-search-input');
    let debounceTimer = null;
    searchInput?.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        searchQuery = searchInput.value.trim();
        renderNotesPage(container);
      }, 300);
    });

    document.getElementById('notes-subject-filter')?.addEventListener('change', (e) => {
      subjectFilter = e.target.value;
      renderNotesPage(container);
    });

    function openNoteModal(existing = null) {
      openModal({
        title: existing ? 'Edit Note' : 'Create Note',
        bodyHtml: `
          <form id="note-form" class="form-grid">
            <div class="field">
              <label for="note-title">Title</label>
              <input id="note-title" class="input" required value="${escapeHtml(existing?.title || '')}" placeholder="e.g., Chapter 4 Formulas" />
            </div>
            <div class="field">
              <label for="note-subject">Subject (optional)</label>
              <select id="note-subject" class="select">
                <option value="">General</option>
                ${subjects
                  .map((s) => `<option value="${escapeHtml(s.id)}" ${existing && existing.subject_id === s.id ? 'selected' : ''}>${escapeHtml(formatSubjectName(s, lang))}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="field">
              <label for="note-content">Content</label>
              <textarea id="note-content" class="textarea" style="min-height: 180px;">${escapeHtml(existing?.content || '')}</textarea>
            </div>
            <button type="submit" class="btn btn-primary">${existing ? 'Save Changes' : 'Create Note'}</button>
          </form>
        `,
        onMount(close) {
          document.getElementById('note-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
              const body = {
                title: document.getElementById('note-title').value,
                subject_id: document.getElementById('note-subject').value || null,
                content: document.getElementById('note-content').value
              };
              if (existing) {
                await apiRequest(`/notes/${existing.id}`, { method: 'PATCH', body });
              } else {
                await apiRequest('/notes', { method: 'POST', body });
              }
              close();
              showToast(existing ? 'Note updated.' : 'Note created.', 'success');
              renderNotesPage(container);
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        }
      });
    }

    document.getElementById('new-note-btn')?.addEventListener('click', () => openNoteModal());

    container.querySelectorAll('.edit-note-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const note = notes.find((n) => n.id === btn.dataset.id);
        if (note) openNoteModal(note);
      });
    });

    container.querySelectorAll('.delete-note-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        openConfirmModal({
          title: 'Delete Note',
          message: 'Permanently delete this note?',
          confirmLabel: 'Delete',
          async onConfirm() {
            try {
              await apiRequest(`/notes/${btn.dataset.id}`, { method: 'DELETE' });
              showToast('Note deleted.', 'success');
              renderNotesPage(container);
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
