import { apiRequest } from '../api.js';
import {
  escapeHtml,
  renderLoadingState,
  renderEmptyState,
  renderErrorBanner,
  refreshIcons,
  showToast,
  openModal
} from '../ui.js';

export async function renderAcademicsPage(container, { navigate }) {
  container.innerHTML = renderLoadingState('Loading academic journey...');

  try {
    const [{ enrollments }, { progression }] = await Promise.all([
      apiRequest('/academics/enrollments'),
      apiRequest('/academics/progression-status')
    ]);

    if (!enrollments.length) {
      container.innerHTML = `
        <div class="card">
          ${renderEmptyState({
            icon: 'compass',
            title: 'No academic enrollments yet',
            description: 'Complete your Student Profile to create your initial class and academic year enrollment.',
            actionHtml: `<button type="button" class="btn btn-primary" id="acad-setup-profile">Go to Student Profile</button>`
          })}
        </div>
      `;
      refreshIcons();
      document.getElementById('acad-setup-profile')?.addEventListener('click', () => navigate('profile'));
      return;
    }

    const current = enrollments.find((e) => e.is_current) || enrollments[0];

    container.innerHTML = `
      <section class="grid-2">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Current Academic Enrollment</h2>
              <p class="card-subtitle">Active class, school, and academic year</p>
            </div>
            <span class="badge badge-success">Active</span>
          </div>
          <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px;">
            <div>
              <div style="font-size: 12px; color: var(--text-secondary);">Class</div>
              <div style="font-size: 18px; font-weight: 700;">Class ${escapeHtml(current.class_number)}</div>
            </div>
            <div>
              <div style="font-size: 12px; color: var(--text-secondary);">Academic Year</div>
              <div style="font-size: 18px; font-weight: 700;">${escapeHtml(current.academic_year?.label || '-')}</div>
            </div>
            <div>
              <div style="font-size: 12px; color: var(--text-secondary);">Education Board</div>
              <div style="font-weight: 500;">${escapeHtml(current.board?.name || '-')}</div>
            </div>
            <div>
              <div style="font-size: 12px; color: var(--text-secondary);">School</div>
              <div style="font-weight: 500;">${escapeHtml(current.school_name)}</div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Academic Progression</h2>
              <p class="card-subtitle">Date-based progression using configured board promotion dates</p>
            </div>
            <span class="badge ${progression.eligible ? 'badge-accent' : 'badge-neutral'}">${escapeHtml(progression.status)}</span>
          </div>
          <p style="color: var(--text-secondary); margin-bottom: 16px;">${escapeHtml(progression.message)}</p>
          <div style="display: flex; gap: 10px; flex-wrap: wrap;">
            <button type="button" class="btn btn-primary" id="promote-btn" ${progression.eligible || progression.canRepeat ? '' : 'disabled'}>
              <i data-lucide="arrow-up-right"></i> ${progression.canRepeat ? 'Record Class 12 Repeat' : 'Progress to Next Year'}
            </button>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Academic Progression History</h2>
            <p class="card-subtitle">All historical and current enrollments preserved across academic years</p>
          </div>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>Academic Year</th>
                <th>Class</th>
                <th>School</th>
                <th>Board</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${enrollments
                .map(
                  (e) => `
                  <tr>
                    <td style="font-weight: 500;">${escapeHtml(e.academic_year?.label || '-')}</td>
                    <td>Class ${escapeHtml(e.class_number)}</td>
                    <td>${escapeHtml(e.school_name)}</td>
                    <td>${escapeHtml(e.board?.name || '-')}</td>
                    <td>
                      <span class="badge ${e.is_current ? 'badge-success' : 'badge-neutral'}">
                        ${escapeHtml(e.is_current ? 'Current' : e.status)}
                      </span>
                    </td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </section>
    `;

    refreshIcons();

    document.getElementById('promote-btn')?.addEventListener('click', () => {
      openModal({
        title: 'Confirm Academic Progression',
        bodyHtml: `
          <form id="promote-form" class="form-grid">
            <p style="color: var(--text-secondary); font-size: 13px;">
              Your previous academic records remain preserved. This action creates your next enrollment safely and idempotently.
            </p>
            <div class="field">
              <label for="promote-school">School Name (update only if changing schools)</label>
              <input id="promote-school" class="input" type="text" value="${escapeHtml(current.school_name)}" />
            </div>
            <label style="display: flex; align-items: center; gap: 8px; font-size: 13px;">
              <input id="promote-repeat" type="checkbox" ${progression.canRepeat ? 'checked disabled' : ''} />
              Record as repeated class (stay in Class ${escapeHtml(current.class_number)})
            </label>
            <div style="display: flex; justify-content: flex-end; gap: 10px; margin-top: 8px;">
              <button type="submit" class="btn btn-primary">Confirm Progression</button>
            </div>
          </form>
        `,
        onMount(close) {
          document.getElementById('promote-form')?.addEventListener('submit', async (ev) => {
            ev.preventDefault();
            const newSchool = document.getElementById('promote-school').value.trim();
            const repeatClass = document.getElementById('promote-repeat').checked;
            try {
              const { result } = await apiRequest('/academics/promote', {
                method: 'POST',
                body: { new_school_name: newSchool, repeat_class: repeatClass }
              });
              close();
              showToast(result.message || 'Progression updated.', result.status === 'PROMOTED' ? 'success' : 'info');
              renderAcademicsPage(container, { navigate });
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        }
      });
    });
  } catch (err) {
    container.innerHTML = renderErrorBanner(err.message);
    refreshIcons();
  }
}
