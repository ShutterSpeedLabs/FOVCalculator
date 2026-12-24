/* Theme toggle shared by every page (buttons live in the Header). */
export function initTheme() {
  const root = document.documentElement;
  const dark = document.getElementById('theme-dark');
  const light = document.getElementById('theme-light');
  if (!dark || !light) return;

  // The browser UI colour follows the chosen theme, not the system setting.
  const syncThemeColor = (theme) => {
    const colour = theme === 'light' ? '#f4f6fa' : '#080b12';
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
      m.setAttribute('content', colour);
      m.removeAttribute('media');
    });
  };

  const apply = (theme, persist = false) => {
    root.dataset.theme = theme;
    syncThemeColor(theme);
    dark.classList.toggle('active', theme === 'dark');
    light.classList.toggle('active', theme === 'light');
    dark.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    light.setAttribute('aria-pressed', theme === 'light' ? 'true' : 'false');
    if (persist) try { localStorage.setItem('fov-theme', theme); } catch { /* storage unavailable */ }
  };
  apply(root.dataset.theme === 'light' ? 'light' : 'dark');
  dark.addEventListener('click', () => apply('dark', true));
  light.addEventListener('click', () => apply('light', true));
}

initTheme();
