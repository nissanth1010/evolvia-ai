import { getThemePreference, applyTheme } from '../theme.js';
import { getLanguagePreference, setLanguagePreference } from '../i18n.js';
import { escapeHtml, refreshIcons, showToast } from '../ui.js';

export async function renderSettingsPage(container, { session }) {
  const currentTheme = getThemePreference();
  const currentLang = getLanguagePreference();

  container.innerHTML = `
    <section class="grid-2">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Appearance</h2>
            <p class="card-subtitle">Choose Light, Dark, or System theme</p>
          </div>
        </div>
        <div class="filter-pills">
          ${[
            { id: 'light', label: 'Light' },
            { id: 'dark', label: 'Dark' },
            { id: 'system', label: 'System' }
          ]
            .map(
              (opt) =>
                `<button type="button" class="pill theme-opt-btn ${currentTheme === opt.id ? 'active' : ''}" data-theme-val="${opt.id}">${opt.label}</button>`
            )
            .join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Interface Language</h2>
            <p class="card-subtitle">Switch navigation &amp; AI default language</p>
          </div>
        </div>
        <div class="filter-pills">
          ${['English', 'Tamil']
            .map(
              (lang) =>
                `<button type="button" class="pill lang-opt-btn ${currentLang === lang ? 'active' : ''}" data-lang-val="${lang}">${lang === 'Tamil' ? 'Tamil (தமிழ்)' : 'English'}</button>`
            )
            .join('')}
        </div>
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Account &amp; Privacy</h2>
          <p class="card-subtitle">Managed securely via Supabase Auth &amp; Row Level Security</p>
        </div>
      </div>
      <div style="display: flex; flex-direction: column; gap: 8px; font-size: 13px;">
        <div><strong>Signed in email:</strong> ${escapeHtml(session?.user?.email || '—')}</div>
        <div style="color: var(--text-secondary);">
          All your marks, notes, timetable, homework, exams, and study plans are isolated to your authenticated student account.
        </div>
      </div>
    </section>
  `;

  refreshIcons();

  container.querySelectorAll('.theme-opt-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.themeVal;
      applyTheme(val);
      showToast(`Theme set to ${val}.`, 'success');
      renderSettingsPage(container, { session });
    });
  });

  container.querySelectorAll('.lang-opt-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.langVal;
      setLanguagePreference(val);
      showToast(`Language set to ${val}.`, 'success');
      renderSettingsPage(container, { session });
    });
  });
}
