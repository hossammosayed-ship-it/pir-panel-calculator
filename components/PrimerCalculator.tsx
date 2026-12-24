import { useTranslation } from '../hooks/useTranslation';

import React, { useState, useMemo, useRef } from 'react';
import { PaintBucket, Ruler, Scale, Beaker, Calculator, Share2 } from 'lucide-react';
import { calculatePrimer } from '../utils/calculations';
import { shareAsPicture } from '../utils/shareImage';

export const PrimerCalculator: React.FC = () => {
  const { t } = useTranslation();
  const componentRef = useRef<HTMLDivElement>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [width, setWidth] = useState(1.0); // meters
  const [coverage, setCoverage] = useState(100); // g/m2
  const [isoRatio, setIsoRatio] = useState(110);
  const [polyRatio, setPolyRatio] = useState(100);
  const [length, setLength] = useState(0); // meters

  const result = useMemo(() => {
    return calculatePrimer(width, coverage, isoRatio, polyRatio);
  }, [width, coverage, isoRatio, polyRatio]);

  const handleShare = async () => {
    setIsSharing(true);
    await shareAsPicture(componentRef, `Primer-Results-${new Date().getTime()}.png`);
    setIsSharing(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
      
      {/* Inputs Column */}
      <div className="lg:col-span-4 space-y-6">
        
        {/* Dimensions & Coverage */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6">
          <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
            <Ruler className="w-5 h-5 text-brand-600" />
            <h2 className="font-semibold text-slate-800">{t(`Application Parameters / إعدادات التطبيق`)}</h2>
          </div>
          
          <div className="space-y-5">
             <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{t(`Panel Width / عرض اللوح`)}</label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={width}
                    onChange={(e) => setWidth(parseFloat(e.target.value) || 0)}
                    onWheel={(e) => e.currentTarget.blur()}
                    className="block w-full pl-3 pr-12 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-500 font-mono text-sm"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-slate-400 bg-slate-50 px-1.5 rounded">m</span>
                </div>
             </div>

             <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{t(`Target Coverage / معدل التغطية`)}</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                     <PaintBucket className="h-4 w-4 text-slate-400" />
                  </div>
                  <input
                    type="number"
                    min="0"
                    value={coverage}
                    onChange={(e) => setCoverage(parseFloat(e.target.value) || 0)}
                    onWheel={(e) => e.currentTarget.blur()}
                    className="block w-full pl-10 pr-12 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-500 font-mono text-sm"
                  />
                  <span className="absolute right-3 top-2.5 text-xs text-slate-400 bg-slate-50 px-1.5 rounded">g/m²</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">Standard application is usually 80-120 g/m²</p>
             </div>
          </div>
        </div>

        {/* Formulation Ratios */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6">
          <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
            <Beaker className="w-5 h-5 text-amber-600" />
            <h2 className="font-semibold text-slate-800">{t(`Mixing Ratio / نسبة الخلط`)}</h2>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
               <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{t(`ISO Part / آيزو`)}</label>
               <input
                 type="number"
                 min="0"
                 value={isoRatio}
                 onChange={(e) => setIsoRatio(parseFloat(e.target.value) || 0)}
                 onWheel={(e) => e.currentTarget.blur()}
                 className="block w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-amber-500 font-mono text-sm text-center font-bold text-slate-700"
               />
            </div>
            <div>
               <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{t(`Polyol Part / بوليول`)}</label>
               <input
                 type="number"
                 min="0"
                 value={polyRatio}
                 onChange={(e) => setPolyRatio(parseFloat(e.target.value) || 0)}
                 onWheel={(e) => e.currentTarget.blur()}
                 className="block w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-amber-500 font-mono text-sm text-center font-bold text-slate-700"
               />
            </div>
          </div>
        </div>

        {/* Project Order */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6">
          <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
            <Calculator className="w-5 h-5 text-emerald-600" />
            <h2 className="font-semibold text-slate-800">{t(`Project Requirements / احتياجات المشروع`)}</h2>
          </div>
          
           <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{t(`Total Order Length / طول الطلبية`)}</label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  value={length}
                  onChange={(e) => setLength(parseFloat(e.target.value) || 0)}
                  onWheel={(e) => e.currentTarget.blur()}
                  className="block w-full pl-4 pr-12 py-3 text-lg border-2 border-emerald-100 bg-emerald-50/20 rounded-lg focus:ring-2 focus:ring-emerald-500 font-mono font-bold text-emerald-900"
                  placeholder="0"
                />
                <span className="absolute right-4 top-4 text-xs font-bold text-emerald-600">m</span>
              </div>
           </div>
        </div>

      </div>

      {/* Results Column */}
      <div className="lg:col-span-8 space-y-6" ref={componentRef}>
        
        {/* Header with Share Button */}
        <div className="flex justify-end mb-[-12px]">
           <button 
              onClick={handleShare}
              disabled={isSharing}
              className="text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 px-3 py-2 rounded-lg transition-colors flex items-center gap-2 bg-white shadow-sm border border-slate-200 disabled:opacity-50 relative z-20"
              title={t(`Share as Picture / مشاركة كصورة`)}
           >
              <Share2 className="w-4 h-4" />
              <span className="hidden sm:inline">{isSharing ? '...' : t('Share')}</span>
           </button>
        </div>

        {/* Main Consumption Card */}
        <div className="bg-white rounded-xl shadow-md border border-slate-200 overflow-hidden">
           <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center gap-3 bg-amber-50/30">
             <div className="bg-amber-100 p-2 rounded-lg text-amber-600">
               <Scale className="w-6 h-6" />
             </div>
             <div>
                <h2 className="text-xl font-bold text-slate-800">{t(`Consumption Results / نتائج الاستهلاك`)}</h2>
                <p className="text-sm text-slate-500">Based on {coverage}g/m² coverage at {width}m width</p>
             </div>
           </div>

           <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
              {/* Total Mix */}
              <div className="text-center md:text-left">
                 <p className="text-xs uppercase tracking-wider text-slate-400 font-bold mb-1">{t(`Total Mix / الخليط الكلي`)}</p>
                 <p className="text-4xl font-bold text-slate-800 mb-1">
                   {(result.total * 1000).toFixed(1)} <span className="text-lg text-slate-400 font-medium">g/m</span>
                 </p>
                 <p className="text-sm text-slate-500 font-medium">{result.total.toFixed(4)} kg/m</p>
              </div>
              
              {/* ISO */}
              <div className="text-center md:text-left relative">
                 <div className="absolute left-0 top-0 bottom-0 w-px bg-slate-100 hidden md:block"></div>
                 <div className="md:pl-8">
                    <p className="text-xs uppercase tracking-wider text-slate-400 font-bold mb-1 flex items-center justify-center md:justify-start gap-2">
                       <span className="w-2 h-2 rounded-full bg-slate-800"></span>{t(`ISO / آيزو`)}</p>
                    <p className="text-3xl font-bold text-slate-700 mb-1">
                      {(result.iso * 1000).toFixed(1)} <span className="text-base text-slate-400 font-medium">g/m</span>
                    </p>
                 </div>
              </div>

               {/* Polyol */}
              <div className="text-center md:text-left relative">
                 <div className="absolute left-0 top-0 bottom-0 w-px bg-slate-100 hidden md:block"></div>
                 <div className="md:pl-8">
                    <p className="text-xs uppercase tracking-wider text-slate-400 font-bold mb-1 flex items-center justify-center md:justify-start gap-2">
                       <span className="w-2 h-2 rounded-full bg-blue-500"></span>{t(`Polyol / بوليول`)}</p>
                    <p className="text-3xl font-bold text-slate-700 mb-1">
                      {(result.polyol * 1000).toFixed(1)} <span className="text-base text-slate-400 font-medium">g/m</span>
                    </p>
                 </div>
              </div>
           </div>
        </div>

        {/* Project Totals */}
        {length > 0 ? (
          <div className="bg-slate-900 rounded-xl shadow-lg text-white p-6 sm:p-8 animate-in slide-in-from-bottom-4 fade-in">
             <div className="flex justify-between items-start mb-8">
               <div>
                  <h2 className="text-2xl font-bold">{t(`Total Project Requirement / إجمالي المشروع`)}</h2>
                  <p className="text-slate-400">For {length.toLocaleString()} linear meters / لـ {length} متر</p>
               </div>
               <div className="bg-emerald-500/20 text-emerald-300 px-4 py-1.5 rounded-full text-sm font-bold border border-emerald-500/30">
                  Total: {(result.total * length).toLocaleString(undefined, {maximumFractionDigits: 1})} kg
               </div>
             </div>

             <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white/5 rounded-lg p-5 border border-white/10">
                   <p className="text-xs uppercase tracking-widest text-slate-400 font-bold mb-2">{t(`ISO Required / الآيزو المطلوب`)}</p>
                   <p className="text-3xl font-bold">
                     {(result.iso * length).toLocaleString(undefined, {maximumFractionDigits: 1})} 
                     <span className="text-sm text-slate-500 ml-2 font-normal">kg</span>
                   </p>
                </div>
                <div className="bg-white/5 rounded-lg p-5 border border-white/10">
                   <p className="text-xs uppercase tracking-widest text-slate-400 font-bold mb-2">{t(`Polyol Required / البوليول المطلوب`)}</p>
                   <p className="text-3xl font-bold">
                     {(result.polyol * length).toLocaleString(undefined, {maximumFractionDigits: 1})} 
                     <span className="text-sm text-slate-500 ml-2 font-normal">kg</span>
                   </p>
                </div>
             </div>
          </div>
        ) : (
          <div className="h-40 flex flex-col items-center justify-center bg-slate-50 rounded-xl border-2 border-dashed border-slate-200 text-slate-400 text-center p-6">
             <p className="font-medium">{t(`Enter Total Order Length / أدخل طول الطلبية`)}</p>
             <p className="text-sm mt-1">to calculate total project kilograms</p>
          </div>
        )}

      </div>

    </div>
  );
};