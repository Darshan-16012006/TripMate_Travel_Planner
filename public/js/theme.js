/**
 * TripMate Theme Manager (Light / Dark Mode) — Bulletproof Edition
 * -----------------------------------------------------------------
 * 1. Runs BEFORE paint to restore saved theme from localStorage (`tripmate-theme`).
 * 2. Configures Tailwind Play CDN (`darkMode: 'class'`) when Tailwind is loaded.
 * 3. Toggles `.dark` AND `data-theme="dark|light"` on <html> (used by CSS variables
 *    in style.css so every single element switches colors reliably even without Tailwind).
 * 4. Persists ONLY the theme preference in localStorage.
 */
(function () {
  const THEME_KEY = 'tripmate-theme';

  function getSavedTheme() {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }

  function applyTailwindConfig() {
    if (typeof window !== 'undefined' && window.tailwind && typeof window.tailwind === 'object') {
      window.tailwind.config = {
        darkMode: 'class',
        theme: {
          extend: {
            fontFamily: {
              sans: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
              display: ['Outfit', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
            },
            colors: {
              brand: {
                50: '#f0f9ff',
                100: '#e0f2fe',
                200: '#bae6fd',
                300: '#7dd3fc',
                400: '#38bdf8',
                500: '#0ea5e9',
                600: '#0284c7',
                700: '#0369a1',
                800: '#075985',
                900: '#0c4a6e',
              },
            },
          },
        },
      };
    }
  }

  function syncThemeUI(theme) {
    const isDark = theme === 'dark';

    document.querySelectorAll('[data-theme-sun]').forEach((el) => {
      el.classList.toggle('hidden', !isDark);
    });
    document.querySelectorAll('[data-theme-moon]').forEach((el) => {
      el.classList.toggle('hidden', isDark);
    });
    document.querySelectorAll('[data-theme-label]').forEach((el) => {
      el.textContent = isDark ? 'Light' : 'Dark';
    });
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(isDark));
      btn.setAttribute(
        'aria-label',
        isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'
      );
      btn.setAttribute(
        'title',
        isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'
      );
    });
  }

  function applyTheme(theme, animate = false) {
    const safeTheme = theme === 'dark' ? 'dark' : 'light';
    const html = document.documentElement;

    if (animate) {
      html.classList.add('tm-theme-animating');
      window.clearTimeout(window.__tmThemeAnimTimer);
      window.__tmThemeAnimTimer = window.setTimeout(() => {
        html.classList.remove('tm-theme-animating');
      }, 360);
    }

    html.classList.toggle('dark', safeTheme === 'dark');
    html.setAttribute('data-theme', safeTheme);
    html.style.colorScheme = safeTheme;

    // Ensure meta theme-color reflects current mode on mobile browsers
    let metaTheme = document.querySelector('meta[name="theme-color"]');
    if (!metaTheme) {
      metaTheme = document.createElement('meta');
      metaTheme.name = 'theme-color';
      document.head.appendChild(metaTheme);
    }
    metaTheme.content = safeTheme === 'dark' ? '#0b1220' : '#f4f8fb';

    syncThemeUI(safeTheme);
  }

  function toggleTheme() {
    const isCurrentlyDark =
      document.documentElement.classList.contains('dark') ||
      document.documentElement.getAttribute('data-theme') === 'dark';
    const next = isCurrentlyDark ? 'light' : 'dark';
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // ignore storage errors
    }
    applyTheme(next, true);
  }

  // Apply Tailwind config AND theme immediately
  applyTailwindConfig();
  applyTheme(getSavedTheme(), false);

  // Also sync if Tailwind loads right after this script
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      applyTailwindConfig();
      applyTheme(getSavedTheme(), false);
    });
  }

  // Keep multiple browser tabs in sync
  window.addEventListener('storage', (e) => {
    if (e.key === THEME_KEY) {
      applyTheme(e.newValue === 'dark' ? 'dark' : 'light', true);
    }
  });

  window.TripMateTheme = {
    get: getSavedTheme,
    apply: applyTheme,
    toggle: toggleTheme,
    syncIcons: () => syncThemeUI(getSavedTheme()),
    configureTailwind: applyTailwindConfig,
  };
})();
