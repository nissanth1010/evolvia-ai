const THEME_KEY = 'evolvia_theme_preference';

export function getThemePreference() {
  return localStorage.getItem(THEME_KEY) || 'system';
}

export function resolveEffectiveTheme(preference) {
  if (preference === 'dark' || preference === 'light') {
    return preference;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyTheme(preference = getThemePreference()) {
  localStorage.setItem(THEME_KEY, preference);
  const effective = resolveEffectiveTheme(preference);
  document.documentElement.setAttribute('data-theme', effective);
  return effective;
}

export function cycleTheme() {
  const order = ['light', 'dark', 'system'];
  const current = getThemePreference();
  const next = order[(order.indexOf(current) + 1) % order.length];
  applyTheme(next);
  return next;
}

export function initThemeListener() {
  applyTheme();
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener('change', () => {
    if (getThemePreference() === 'system') {
      applyTheme('system');
    }
  });
}
