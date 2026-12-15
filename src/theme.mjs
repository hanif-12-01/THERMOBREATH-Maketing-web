export const THEME_KEY = 'aethera-theme';
export const THEME_META = {
  light: '#f7fbff',
  dark: '#08192F',
};

export function normalizeTheme(value) {
  return value === 'dark' ? 'dark' : 'light';
}

export function getTheme(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc) return 'light';
  return normalizeTheme(doc.documentElement.dataset.theme);
}

export function applyTheme(theme, { persist = true, doc = document, win = window } = {}) {
  const next = normalizeTheme(theme);
  const root = doc.documentElement;
  root.dataset.theme = next;
  root.style.colorScheme = next;

  const meta = doc.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_META[next]);

  for (const button of doc.querySelectorAll('[data-theme-toggle]')) {
    const isDark = next === 'dark';
    button.setAttribute('aria-pressed', String(isDark));
    button.setAttribute('aria-label', isDark ? 'Beralih ke mode terang' : 'Beralih ke mode gelap');
    button.setAttribute('title', isDark ? 'Mode terang' : 'Mode gelap');
    const text = button.querySelector('[data-theme-label]');
    if (text) text.textContent = isDark ? 'Gelap' : 'Terang';
  }

  if (persist) {
    try {
      win.localStorage?.setItem(THEME_KEY, next);
    } catch {
      // Ignore storage access restrictions in hardened browser contexts.
    }
  }

  if (typeof win.CustomEvent === 'function') {
    win.dispatchEvent(new win.CustomEvent('aethera-theme-change', { detail: { theme: next } }));
  }
  return next;
}

export function activateTheme(root = document) {
  const initial = (() => {
    try {
      const saved = window.localStorage?.getItem(THEME_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Ignore storage restrictions.
    }
    return getTheme(root);
  })();

  applyTheme(initial, { persist: false, doc: root });

  const toggle = () => {
    const next = getTheme(root) === 'dark' ? 'light' : 'dark';
    applyTheme(next, { persist: true, doc: root });
  };

  const buttons = [...root.querySelectorAll('[data-theme-toggle]')];
  for (const button of buttons) {
    button.addEventListener('click', toggle);
  }
  return () => {
    for (const button of buttons) button.removeEventListener('click', toggle);
  };
}
