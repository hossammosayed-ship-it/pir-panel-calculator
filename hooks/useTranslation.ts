import { useState, useEffect } from 'react';

export const useTranslation = () => {
  const [language, setLanguage] = useState<'english' | 'arabic' | 'both'>('both');

  useEffect(() => {
    const loadSettings = () => {
      try {
        const saved = localStorage.getItem('pir_app_settings');
        if (saved) {
          const parsed = JSON.parse(saved);
          setLanguage(parsed.language || 'both');
        }
      } catch (e) {
        // ignore
      }
    };
    
    loadSettings();
    window.addEventListener('storage', loadSettings);
    window.addEventListener('settings_updated', loadSettings);
    
    return () => {
      window.removeEventListener('storage', loadSettings);
      window.removeEventListener('settings_updated', loadSettings);
    };
  }, []);

  const t = (text: string) => {
    if (!text || typeof text !== 'string') return text;
    if (language === 'both') return text;
    if (!text.includes(' / ')) return text;
    
    // Split on first ' / ' occurrence
    const splitIndex = text.indexOf(' / ');
    const enPart = text.slice(0, splitIndex).trim();
    const arPart = text.slice(splitIndex + 3).trim();
    
    return language === 'english' ? enPart : (arPart || enPart);
  };

  return { t, language };
};