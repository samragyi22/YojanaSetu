import { createContext, useContext, useMemo, useState, useCallback } from 'react';
import { makeT } from '../i18n/index.js';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [lang, setLangState] = useState(() => sessionStorage.getItem('ys-lang') || 'hi');

  const setLang = useCallback((next) => {
    setLangState(next);
    try { sessionStorage.setItem('ys-lang', next); } catch { /* ignore */ }
  }, []);

  const t = useMemo(() => makeT(lang), [lang]);

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

export default AppContext;
