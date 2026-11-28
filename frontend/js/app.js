import { isSupabaseConfigured } from './config.js';
import { getSupabaseClient, getCurrentSession } from './supabaseClient.js';
import { initThemeListener, cycleTheme } from './theme.js';
import { applyTranslations, getLanguagePreference } from './i18n.js';
import { refreshIcons, showToast } from './ui.js';
import { loadProfile } from './referenceData.js';

import { renderOverviewPage } from './pages/overview.js';
import { renderAcademicsPage } from './pages/academics.js';
import { renderPerformancePage } from './pages/performance.js';
import { renderAssistantPage } from './pages/aiAssistant.js';
import { renderPlannerPage } from './pages/studyPlanner.js';
import { renderTimetablePage } from './pages/timetable.js';
import { renderHomeworkPage } from './pages/homework.js';
import { renderExamsPage } from './pages/exams.js';
import { renderNotesPage } from './pages/notes.js';
import { renderSettingsPage } from './pages/settings.js';
import { renderProfilePage } from './pages/profile.js';

const ROUTES = {
  overview: { title: 'Overview', render: renderOverviewPage },
  academics: { title: 'My Academics', render: renderAcademicsPage },
  performance: { title: 'Performance', render: renderPerformancePage },
  assistant: { title: 'AI Assistant', render: renderAssistantPage },
  planner: { title: 'Study Planner', render: renderPlannerPage },
  timetable: { title: 'Timetable', render: renderTimetablePage },
  homework: { title: 'Homework', render: renderHomeworkPage },
  exams: { title: 'Exams', render: renderExamsPage },
  notes: { title: 'My Notes', render: renderNotesPage },
  settings: { title: 'Settings', render: renderSettingsPage },
  profile: { title: 'Student Profile', render: renderProfilePage }
};

let currentSession = null;
let authMode = 'login';

function showAuthAlert(message, isError = true) {
  const el = document.getElementById('auth-alert');
  if (!el) return;
  el.className = `alert ${isError ? 'alert-error' : 'alert-info'}`;
  el.textContent = message;
  el.classList.remove('hidden');
}

function hideAuthAlert() {
  document.getElementById('auth-alert')?.classList.add('hidden');
}

function closeMobileSidebar() {
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebar-backdrop')?.classList.remove('open');
}

function updateTopbarBadge(profile) {
  const pill = document.getElementById('topbar-student-pill');
  if (!pill) return;
  if (profile) {
    pill.textContent = `${profile.full_name} · Class ${profile.current_class}`;
    pill.classList.remove('hidden');
  } else {
    pill.classList.add('hidden');
  }
}

async function navigate(routeName) {
  const routeKey = ROUTES[routeName] ? routeName : 'overview';
  if (window.location.hash !== `#${routeKey}`) {
    window.location.hash = `#${routeKey}`;
  }

  document.querySelectorAll('.nav-item[data-route]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.route === routeKey);
  });

  const titleEl = document.getElementById('page-title');
  if (titleEl) titleEl.textContent = ROUTES[routeKey].title;

  closeMobileSidebar();

  const main = document.getElementById('main-content');
  if (!main) return;

  await ROUTES[routeKey].render(main, {
    session: currentSession,
    navigate,
    onProfileSaved: (savedProfile) => {
      updateTopbarBadge(savedProfile);
      navigate('overview');
    }
  });
}

async function enterApp(session) {
  currentSession = session;
  document.getElementById('auth-shell')?.classList.add('hidden');
  document.getElementById('app-shell')?.classList.remove('hidden');

  applyTranslations(getLanguagePreference());
  refreshIcons();

  try {
    const profile = await loadProfile();
    updateTopbarBadge(profile);
  } catch {
    // Profile badge is non-blocking
  }

  const initialRoute = window.location.hash.replace('#', '') || 'overview';
  await navigate(initialRoute);
}

function enterAuth() {
  currentSession = null;
  document.getElementById('app-shell')?.classList.add('hidden');
  document.getElementById('auth-shell')?.classList.remove('hidden');
  refreshIcons();
}

function bindAuthUI() {
  document.querySelectorAll('[data-auth-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      authMode = tab.dataset.authTab;
      hideAuthAlert();
      document.querySelectorAll('[data-auth-tab]').forEach((t) => {
        const active = t === tab;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      const submitBtn = document.getElementById('auth-submit-btn');
      if (submitBtn) {
        submitBtn.textContent = authMode === 'login' ? 'Sign In' : 'Create Account';
      }
    });
  });

  document.getElementById('auth-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAuthAlert();

    if (!isSupabaseConfigured()) {
      showAuthAlert('Supabase URL and Anon Key are not configured in frontend/js/env.js.');
      return;
    }

    const email = document.getElementById('auth-email').value.trim();
    const password = document.getElementById('auth-password').value;
    const submitBtn = document.getElementById('auth-submit-btn');

    submitBtn.disabled = true;
    try {
      const sb = getSupabaseClient();
      if (authMode === 'login') {
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (data.session) await enterApp(data.session);
      } else {
        const { data, error } = await sb.auth.signUp({ email, password });
        if (error) throw error;
        if (data.session) {
          showToast('Account created! Welcome to EVOLVIA AI.', 'success');
          await enterApp(data.session);
        } else {
          showAuthAlert('Account created! Check your email to confirm your address, then sign in.', false);
        }
      }
    } catch (err) {
      showAuthAlert(err.message || 'Authentication failed.');
    } finally {
      submitBtn.disabled = false;
    }
  });
}

function bindShellUI() {
  document.querySelectorAll('.nav-item[data-route]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.route));
  });

  document.getElementById('mobile-menu-btn')?.addEventListener('click', () => {
    document.getElementById('sidebar')?.classList.add('open');
    document.getElementById('sidebar-backdrop')?.classList.add('open');
  });

  document.getElementById('sidebar-backdrop')?.addEventListener('click', closeMobileSidebar);

  document.getElementById('theme-cycle-btn')?.addEventListener('click', () => {
    const next = cycleTheme();
    showToast(`Theme: ${next}`, 'info');
  });

  document.getElementById('logout-btn')?.addEventListener('click', async () => {
    const sb = getSupabaseClient();
    if (sb) await sb.auth.signOut();
    enterAuth();
    showToast('Signed out.', 'info');
  });

  window.addEventListener('hashchange', () => {
    if (currentSession) {
      const route = window.location.hash.replace('#', '') || 'overview';
      navigate(route);
    }
  });
}

async function bootstrap() {
  initThemeListener();
  bindAuthUI();
  bindShellUI();
  refreshIcons();

  if (!isSupabaseConfigured()) {
    enterAuth();
    showAuthAlert('Configuration needed: set SUPABASE_URL and SUPABASE_ANON_KEY in frontend/js/env.js.');
    return;
  }

  try {
    const sb = getSupabaseClient();
    const session = await getCurrentSession();
    if (session) {
      await enterApp(session);
    } else {
      enterAuth();
    }

    sb.auth.onAuthStateChange((_event, sessionState) => {
      if (!sessionState && currentSession) {
        enterAuth();
      }
    });
  } catch (err) {
    enterAuth();
    showAuthAlert(err.message || 'Failed to initialize session.');
  }
}

bootstrap();
