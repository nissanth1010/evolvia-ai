export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function refreshIcons() {
  if (window.lucide?.createIcons) {
    window.lucide.createIcons();
  }
}

export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 4000);
}

export function renderLoadingState(label = 'Loading...') {
  return `
    <div class="card">
      <div style="display: flex; flex-direction: column; gap: 12px;">
        <div class="skeleton" style="width: 35%;"></div>
        <div class="skeleton" style="width: 85%;"></div>
        <div class="skeleton" style="width: 65%;"></div>
        <p style="font-size: 12px; color: var(--text-secondary);">${escapeHtml(label)}</p>
      </div>
    </div>
  `;
}

export function renderEmptyState({ icon = 'inbox', title, description, actionHtml = '' }) {
  return `
    <div class="empty-state">
      <div class="empty-state-icon">
        <i data-lucide="${escapeHtml(icon)}"></i>
      </div>
      <h3 style="font-size: 15px; font-weight: 600;">${escapeHtml(title)}</h3>
      <p style="max-width: 420px; font-size: 13px;">${escapeHtml(description)}</p>
      ${actionHtml}
    </div>
  `;
}

export function renderErrorBanner(message) {
  return `
    <div class="alert alert-error" role="alert">
      <i data-lucide="alert-circle" style="width: 18px; height: 18px; flex-shrink: 0;"></i>
      <span>${escapeHtml(message)}</span>
    </div>
  `;
}

export function openModal({ title, bodyHtml, onMount }) {
  const root = document.getElementById('modal-root');
  if (!root) return;

  root.innerHTML = `
    <div class="modal-backdrop" id="active-modal-backdrop" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <div class="modal-card">
        <div class="card-header">
          <h2 class="card-title">${escapeHtml(title)}</h2>
          <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Close modal">
            <i data-lucide="x"></i>
          </button>
        </div>
        <div id="modal-body">${bodyHtml}</div>
      </div>
    </div>
  `;
  refreshIcons();

  const close = () => {
    root.innerHTML = '';
  };

  document.getElementById('modal-close-btn')?.addEventListener('click', close);
  document.getElementById('active-modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'active-modal-backdrop') close();
  });

  if (onMount) onMount(close);
}

export function openConfirmModal({ title, message, confirmLabel = 'Confirm', onConfirm }) {
  openModal({
    title,
    bodyHtml: `
      <p style="color: var(--text-secondary); margin-bottom: 20px;">${escapeHtml(message)}</p>
      <div style="display: flex; justify-content: flex-end; gap: 10px;">
        <button type="button" class="btn btn-secondary" id="confirm-cancel-btn">Cancel</button>
        <button type="button" class="btn btn-primary" id="confirm-ok-btn">${escapeHtml(confirmLabel)}</button>
      </div>
    `,
    onMount(close) {
      document.getElementById('confirm-cancel-btn')?.addEventListener('click', close);
      document.getElementById('confirm-ok-btn')?.addEventListener('click', async () => {
        close();
        await onConfirm();
      });
    }
  });
}

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function formatTimeShort(timeStr) {
  if (!timeStr) return '';
  return String(timeStr).slice(0, 5);
}

export function formatSubjectName(subject, lang = 'English') {
  if (!subject) return 'General';
  if (lang === 'Tamil' && subject.name_ta) {
    return `${subject.name_ta} (${subject.name_en})`;
  }
  return subject.name_en;
}
