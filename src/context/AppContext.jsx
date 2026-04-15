import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { TRANSLATIONS } from '../i18n';

const AppContext = createContext(null);

// Theme CSS variables — auth app bilan aynan bir xil
const DARK_VARS = {
  '--bg-primary':    '#050c1a',
  '--bg-secondary':  '#07101f',
  '--bg-card':       '#0f1a2e',
  '--bg-sidebar':    '#07101f',
  '--border':        'rgba(255,255,255,0.1)',
  '--border-subtle': 'rgba(255,255,255,0.04)',
  '--text-primary':  '#f1f5f9',
  '--text-secondary':'#94a3b8',
  '--text-muted':    '#64748b',
  '--text-dim':      '#64748b',   // tuzatildi — ko'rinadigan qilib
  '--accent-blue':   '#1a6fe8',
  '--accent-green':  '#22c55e',
  '--text-blue':     '#60a5fa',
  '--text-green':    '#4ade80',
  '--text-red':      '#f87171',
  '--input-bg':      'rgba(255,255,255,0.04)',
};

const LIGHT_VARS = {
  '--bg-primary':    '#f0f4f8',
  '--bg-secondary':  '#ffffff',
  '--bg-card':       '#ffffff',
  '--bg-sidebar':    '#ffffff',
  '--border':        'rgba(0,0,0,0.1)',
  '--border-subtle': 'rgba(0,0,0,0.05)',
  '--text-primary':  '#1e293b',
  '--text-secondary':'#334155',
  '--text-muted':    '#64748b',
  '--text-dim':      '#94a3b8',
  '--accent-blue':   '#1a6fe8',
  '--accent-green':  '#16a34a',
  '--text-blue':     '#1d4ed8',
  '--text-green':    '#15803d',
  '--text-red':      '#dc2626',
  '--input-bg':      '#f8fafc',
};

export function AppProvider({ children }) {
  // ── LANGUAGE ──────────────────────────────────────────────────────────────
  const [lang, setLangState] = useState(() => localStorage.getItem('lang') || 'uz');

  const setLang = useCallback((l) => {
    setLangState(l);
    localStorage.setItem('lang', l);
  }, []);

  // t() — useMemo bilan: lang o'zganda qayta yaratiladi
  // Bu barcha t() ishlatan komponentlarni qayta render qiladi
  const t = useCallback(
    (key) => TRANSLATIONS[lang]?.[key] || TRANSLATIONS['uz']?.[key] || key,
    [lang]   // ← lang o'zganda yangi funksiya reference yaratiladi
  );

  // ── THEME ──────────────────────────────────────────────────────────────────
  const [theme, setThemeState] = useState(() => {
    const saved = localStorage.getItem('theme');
    if (saved) return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const setTheme = useCallback((v) => {
    setThemeState(v);
    localStorage.setItem('theme', v);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  // CSS variables apply
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const root = document.documentElement;
    const vars = theme === 'dark' ? DARK_VARS : LIGHT_VARS;
    Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
  }, [theme]);

  // Context value — useMemo bilan gereksiz re-renderlarni oldini olish
  const value = useMemo(() => ({
    lang, setLang, t,
    theme, setTheme, toggleTheme,
  }), [lang, setLang, t, theme, setTheme, toggleTheme]);

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);
