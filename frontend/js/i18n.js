const LANG_KEY = 'evolvia_language_preference';

const DICT = {
  English: {
    'nav.main': 'MAIN',
    'nav.study': 'STUDY MANAGEMENT',
    'nav.overview': 'Overview',
    'nav.academics': 'My Academics',
    'nav.performance': 'Performance',
    'nav.assistant': 'AI Assistant',
    'nav.planner': 'Study Planner',
    'nav.timetable': 'Timetable',
    'nav.homework': 'Homework',
    'nav.exams': 'Exams',
    'nav.notes': 'My Notes',
    'nav.settings': 'Settings',
    'nav.profile': 'Student Profile',
    'nav.logout': 'Sign Out'
  },
  Tamil: {
    'nav.main': 'முதன்மை',
    'nav.study': 'கற்றல் மேலாண்மை',
    'nav.overview': 'முகப்பு',
    'nav.academics': 'என் கல்விப் பயணம்',
    'nav.performance': 'மதிப்பெண் பகுப்பாய்வு',
    'nav.assistant': 'AI உதவியாளர்',
    'nav.planner': 'படிப்பு திட்டம்',
    'nav.timetable': 'கால அட்டவணை',
    'nav.homework': 'வீட்டுப்பாடம்',
    'nav.exams': 'தேர்வுகள்',
    'nav.notes': 'என் குறிப்புகள்',
    'nav.settings': 'அமைப்புகள்',
    'nav.profile': 'மாணவர் சுயவிவரம்',
    'nav.logout': 'வெளியேறு'
  }
};

export function getLanguagePreference() {
  return localStorage.getItem(LANG_KEY) || 'English';
}

export function setLanguagePreference(lang) {
  const valid = lang === 'Tamil' ? 'Tamil' : 'English';
  localStorage.setItem(LANG_KEY, valid);
  applyTranslations(valid);
  return valid;
}

export function t(key, lang = getLanguagePreference()) {
  return DICT[lang]?.[key] || DICT.English[key] || key;
}

export function applyTranslations(lang = getLanguagePreference()) {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = t(key, lang);
  });
}
