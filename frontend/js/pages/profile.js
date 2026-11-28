import { apiRequest } from '../api.js';
import { loadBoards, loadAcademicYears, loadProfile } from '../referenceData.js';
import { setLanguagePreference } from '../i18n.js';
import {
  escapeHtml,
  renderLoadingState,
  renderErrorBanner,
  refreshIcons,
  showToast
} from '../ui.js';

export async function renderProfilePage(container, { onProfileSaved }) {
  container.innerHTML = renderLoadingState('Loading student profile...');

  try {
    const [boards, years, profile] = await Promise.all([
      loadBoards(),
      loadAcademicYears(),
      loadProfile()
    ]);

    const selectedBoardId = profile?.board_id || boards[0]?.id || '';
    const filteredYears = years.filter((y) => y.board_id === selectedBoardId);

    container.innerHTML = `
      <section class="card" style="max-width: 720px;">
        <div class="card-header">
          <div>
            <h2 class="card-title">Student Profile</h2>
            <p class="card-subtitle">Configure your school, education board, class, and academic year</p>
          </div>
          ${profile ? '<span class="badge badge-success">Profile Active</span>' : '<span class="badge badge-warning">Setup Required</span>'}
        </div>

        <form id="profile-form" class="form-grid">
          <div class="form-row-2">
            <div class="field">
              <label for="prof-name">Full Name</label>
              <input id="prof-name" class="input" required value="${escapeHtml(profile?.full_name || '')}" placeholder="e.g., Kavya Subramanian" />
            </div>
            <div class="field">
              <label for="prof-school">School Name</label>
              <input id="prof-school" class="input" required value="${escapeHtml(profile?.school_name || '')}" placeholder="e.g., Government Higher Secondary School" />
            </div>
          </div>

          <div class="form-row-2">
            <div class="field">
              <label for="prof-board">Education Board</label>
              <select id="prof-board" class="select" required>
                ${boards
                  .map((b) => `<option value="${escapeHtml(b.id)}" ${b.id === selectedBoardId ? 'selected' : ''}>${escapeHtml(b.name)}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="field">
              <label for="prof-year">Academic Year</label>
              <select id="prof-year" class="select" required>
                ${filteredYears
                  .map((y) => `<option value="${escapeHtml(y.id)}" ${profile?.current_academic_year_id === y.id ? 'selected' : ''}>${escapeHtml(y.label)}</option>`)
                  .join('')}
              </select>
            </div>
          </div>

          <div class="form-row-2">
            <div class="field">
              <label for="prof-class">Current Class (1–12)</label>
              <select id="prof-class" class="select" required>
                ${Array.from({ length: 12 }, (_, i) => i + 1)
                  .map((c) => `<option value="${c}" ${(profile?.current_class || 10) === c ? 'selected' : ''}>Class ${c}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="field">
              <label for="prof-lang">Preferred Language</label>
              <select id="prof-lang" class="select" required>
                <option value="English" ${(profile?.preferred_language || 'English') === 'English' ? 'selected' : ''}>English</option>
                <option value="Tamil" ${profile?.preferred_language === 'Tamil' ? 'selected' : ''}>Tamil (தமிழ்)</option>
              </select>
            </div>
          </div>

          <div class="field" style="max-width: 260px;">
            <label for="prof-dob">Date of Birth (optional)</label>
            <input id="prof-dob" class="input" type="date" value="${escapeHtml(profile?.date_of_birth || '')}" />
          </div>

          <div style="display: flex; justify-content: flex-end; margin-top: 8px;">
            <button type="submit" id="prof-save-btn" class="btn btn-primary">
              <i data-lucide="save"></i> Save Profile
            </button>
          </div>
        </form>
      </section>
    `;

    refreshIcons();

    document.getElementById('prof-board')?.addEventListener('change', (e) => {
      const bId = e.target.value;
      const yearSel = document.getElementById('prof-year');
      const boardYears = years.filter((y) => y.board_id === bId);
      yearSel.innerHTML = boardYears
        .map((y) => `<option value="${escapeHtml(y.id)}">${escapeHtml(y.label)}</option>`)
        .join('');
    });

    document.getElementById('profile-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('prof-save-btn');
      btn.disabled = true;
      try {
        const lang = document.getElementById('prof-lang').value;
        const { profile: saved } = await apiRequest('/profile', {
          method: 'PUT',
          body: {
            full_name: document.getElementById('prof-name').value,
            school_name: document.getElementById('prof-school').value,
            board_id: document.getElementById('prof-board').value,
            current_academic_year_id: document.getElementById('prof-year').value,
            current_class: Number(document.getElementById('prof-class').value),
            preferred_language: lang,
            date_of_birth: document.getElementById('prof-dob').value || null
          }
        });
        setLanguagePreference(lang);
        showToast('Student profile saved.', 'success');
        if (onProfileSaved) onProfileSaved(saved);
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        btn.disabled = false;
      }
    });
  } catch (err) {
    container.innerHTML = renderErrorBanner(err.message);
    refreshIcons();
  }
}
