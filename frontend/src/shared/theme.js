const KEY = 'worksphere-theme';

export function getTheme() {
  try {
    return localStorage.getItem(KEY) || 'light';
  } catch {
    return 'light';
  }
}

export function applyTheme(theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
}

export function setTheme(theme) {
  try {
    localStorage.setItem(KEY, theme); // remembered on this browser
  } catch {
    /* storage can be blocked, the theme still applies for this visit */
  }
  applyTheme(theme);
}