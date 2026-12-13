import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type PortalLanguage = 'en' | 'hi';

const LANG_STORAGE_KEY = 'umvg_portal_lang';

interface LanguageContextValue {
  lang: PortalLanguage;
  isHi: boolean;
  setLang: (next: PortalLanguage) => void;
  toggleLang: () => void;
  t: (enText: string, hiText: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  isHi: false,
  setLang: () => {},
  toggleLang: () => {},
  t: (enText) => enText,
});

function readStoredLanguage(): PortalLanguage {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<PortalLanguage>(() => readStoredLanguage());

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang === 'hi' ? 'hi' : 'en';
    }
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  const setLang = useCallback((next: PortalLanguage) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'en' ? 'hi' : 'en'));
  }, []);

  const t = useCallback(
    (enText: string, hiText: string) => (lang === 'hi' ? hiText : enText),
    [lang]
  );

  return (
    <LanguageContext.Provider
      value={{
        lang,
        isHi: lang === 'hi',
        setLang,
        toggleLang,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
