import React from 'react';
import { X, Check } from 'lucide-react';

export interface AppSettings {
  language: 'english' | 'arabic' | 'both';
  features: {
    calculator: boolean;
    charts: boolean;
    reverse: boolean;
    metal: boolean;
    primer: boolean;
    rockwool: boolean;
    cutting: boolean;
    doublebelt: boolean;
    troubleshooter: boolean;
  };
}

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (settings: AppSettings) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, settings, onUpdateSettings }) => {
  if (!isOpen) return null;

  const toggleFeature = (feature: keyof AppSettings['features']) => {
    onUpdateSettings({
      ...settings,
      features: {
        ...settings.features,
        [feature]: !settings.features[feature]
      }
    });
  };

  const featureLabels: Record<keyof AppSettings['features'], { en: string; ar: string }> = {
    calculator: { en: 'Calculator', ar: 'الحاسبة' },
    charts: { en: 'Charts', ar: 'الرسوم' },
    reverse: { en: 'Reverse', ar: 'عكسي' },
    metal: { en: 'Metal', ar: 'المعادن' },
    primer: { en: 'Primer', ar: 'برايمر' },
    rockwool: { en: 'Rockwool', ar: 'الصوف الصخري' },
    cutting: { en: 'Cutting', ar: 'القص' },
    doublebelt: { en: 'Double Belt', ar: 'الدبل بيلت' },
    troubleshooter: { en: 'Support', ar: 'الدعم' },
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
          <h2 className="text-lg font-bold text-slate-800">
            {settings.language === 'arabic' ? 'الإعدادات' : settings.language === 'english' ? 'Settings' : 'Settings / الإعدادات'}
          </h2>
          <button 
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-8 max-h-[80vh] overflow-y-auto">
          {/* Language Settings */}
          <section>
            <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4">
              {settings.language === 'arabic' ? 'اللغة' : settings.language === 'english' ? 'Language' : 'Language / اللغة'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(['english', 'both', 'arabic'] as const).map((lang) => (
                <button
                  key={lang}
                  onClick={() => onUpdateSettings({ ...settings, language: lang })}
                  className={`flex flex-col items-center justify-center py-3 px-4 rounded-xl border-2 transition-all ${
                    settings.language === lang 
                      ? 'border-brand-500 bg-brand-50 text-brand-700' 
                      : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span className="font-semibold capitalize">{lang === 'both' ? 'English & Arabic' : lang}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Features Settings */}
          <section>
            <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4">
              {settings.language === 'arabic' ? 'الميزات المفعلة' : settings.language === 'english' ? 'Enabled Features' : 'Features / الميزات'}
            </h3>
            <div className="space-y-2">
              {(Object.keys(settings.features) as Array<keyof AppSettings['features']>).map((feature) => (
                <div 
                  key={feature}
                  onClick={() => toggleFeature(feature)}
                  className="flex items-center justify-between p-3 rounded-lg border border-slate-200 hover:border-brand-300 hover:bg-brand-50/50 cursor-pointer transition-all"
                >
                  <div className="flex flex-col">
                    <span className="font-semibold text-slate-800">
                      {settings.language === 'arabic' ? featureLabels[feature].ar : settings.language === 'english' ? featureLabels[feature].en : `${featureLabels[feature].en} / ${featureLabels[feature].ar}`}
                    </span>
                  </div>
                  <div className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors ${
                    settings.features[feature] ? 'bg-brand-500 text-white' : 'bg-slate-200 text-transparent'
                  }`}>
                    <Check className="w-4 h-4" />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <div className="text-xs font-semibold text-slate-500">
            Hossam Mohamed
          </div>
          <button 
            onClick={onClose}
            className="px-6 py-2 bg-brand-600 hover:bg-brand-700 text-white font-semibold rounded-lg shadow-sm transition-all active:scale-[0.98]"
          >
            {settings.language === 'arabic' ? 'حفظ وإغلاق' : settings.language === 'english' ? 'Save & Close' : 'Save / حفظ'}
          </button>
        </div>
      </div>
    </div>
  );
};