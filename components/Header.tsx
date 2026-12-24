import { useTranslation } from '../hooks/useTranslation';

import React from 'react';
import { Calculator, Beaker, FileDown, Settings } from 'lucide-react';
import { AppSettings } from './SettingsModal';

interface HeaderProps {
  onExport?: () => void;
  isExportEnabled?: boolean;
  onOpenSettings?: () => void;
  settings?: AppSettings;
}

export const Header: React.FC<HeaderProps> = ({ onExport, isExportEnabled = false, onOpenSettings, settings }) => {
  const { t } = useTranslation();
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2 sm:gap-3 overflow-hidden">
          <div className="bg-brand-600 p-1.5 sm:p-2 rounded-lg shadow-sm flex-shrink-0">
            <Beaker className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg lg:text-xl font-bold text-slate-900 tracking-tight truncate">
              {settings?.language === 'arabic' ? 'حاسبة البولي يوريثان ماستر' : 'PIR Master Calculator'}
            </h1>
            <p className="text-[9px] sm:text-[10px] lg:text-xs text-slate-500 font-medium uppercase tracking-wider truncate">
              {settings?.language === 'arabic' ? 'حاسبة الساندوتش بانل' : settings?.language === 'english' ? 'Sandwich Panel Calculator' : 'Sandwich Panel Calculator / حاسبة الساندوتش بانل'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 sm:gap-4 flex-shrink-0">
          <button 
            onClick={onExport}
            disabled={!isExportEnabled}
            className={`text-sm font-medium transition-colors flex items-center gap-2 ${
              isExportEnabled 
                ? 'text-slate-600 hover:text-brand-600 cursor-pointer' 
                : 'text-slate-300 cursor-not-allowed'
            }`}
          >
            <FileDown className="w-5 h-5 sm:w-4 sm:h-4" />
            <span className="hidden sm:inline">
              {settings?.language === 'arabic' ? 'تصدير' : settings?.language === 'english' ? 'Export Report' : 'Export Report / تصدير'}
            </span>
            <span className="sm:hidden text-xs">
              {settings?.language === 'arabic' ? 'تصدير' : 'Export'}
            </span>
          </button>
          <div className="hidden sm:block h-4 w-px bg-slate-200"></div>
          <button
            onClick={onOpenSettings}
            className="p-2 text-slate-500 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"
          >
            <Settings className="w-5 h-5 sm:w-5 sm:h-5" />
          </button>
        </div>
      </div>
    </header>
  );
};