import { useTranslation } from '../hooks/useTranslation';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalculationResult, Formulation, PanelDimensions, CalculationMode } from '../types';
import { Activity, Scale, Droplet, PackageCheck, RotateCcw, FileSpreadsheet, Info, ShieldAlert, Share2, Gauge, Zap } from 'lucide-react';
import { generateExcelReport } from '../utils/excelExport';
import { shareAsPicture } from '../utils/shareImage';

// Default Specific Gravities for component types (kg/L)
const DEFAULT_SPECIFIC_GRAVITIES: Record<string, number> = {
  iso: 1.23,
  poly: 1.10,
  add: 1.05,
  cat: 1.05,
  pent: 0.63
};

// Reference Speeds from User (thickness in mm -> speed in m/min)
// Fallbacks can be interpolated, but strict mapping is fine for now
const getReferenceSpeed = (thickness: number): number => {
  if (thickness <= 40) return 9;
  if (thickness <= 50) return 10;
  if (thickness <= 60) return 8;
  if (thickness <= 100) return 7;
  if (thickness <= 150) return 5;
  if (thickness >= 200) return 4;
  return 7; // Default fallback
};

interface ResultsDisplayProps {
  result: CalculationResult;
  formulation: Formulation;
  dimensions: PanelDimensions;
  mode: CalculationMode;
  totalMeters: number;
  onNewCalculation: () => void;
  /** Keeps the speed on the recipe so it comes back when the recipe is picked again. */
  onUpdateLineSpeed?: (value: number) => void;
}

export const ResultsDisplay: React.FC<ResultsDisplayProps> = ({ result, formulation, dimensions, totalMeters, onNewCalculation, onUpdateLineSpeed }) => {
  const { t } = useTranslation();
  const componentRef = useRef<HTMLDivElement>(null);
  const [isSharing, setIsSharing] = useState(false);
  
  // Calculate Machine Parameters (A-Side vs B-Side)
  const { weightA, weightB, ratioAB } = useMemo(() => {
    const wA = result.componentWeights['iso'] || 0;
    // B-side is everything that is NOT Isocyanate
    const wB = Object.entries(result.componentWeights)
      .filter(([id]) => id !== 'iso')
      .reduce((sum: number, [, weight]) => sum + (weight as number), 0);

    const ratio = wB > 0 ? wA / wB : 0;
    
    return { weightA: wA, weightB: wB, ratioAB: ratio };
  }, [result]);

  const warnings = useMemo(() => {
    const w = [];
    if (ratioAB > 0) {
      if (ratioAB < 1.1) {
        w.push(t('Low ISO Index: May result in poor curing or structural instability. / مؤشر الآيزو منخفض: قد يؤدي لسوء التصلب.'));
      } else if (ratioAB > 3.5) {
        w.push(t('High ISO Index: Risk of extremely brittle foam and poor adhesion. / مؤشر الآيزو مرتفع جداً: خطر الهشاشة.'));
      }
    }
    
    const pentaneWeight = result.componentWeights['pentane'] || 0;
    const pentanePct = result.totalWeight > 0 ? (pentaneWeight / result.totalWeight) * 100 : 0;
    if (pentanePct > 8.0) {
      w.push(t(`High Pentane (${pentanePct.toFixed(1)}%): Danger of excessive blow, dimensional instability or safety risks. / نسبة البنتان عالية جداً.`));
    }
    
    return w;
  }, [ratioAB, result, t]);

  const handleExport = () => {
    generateExcelReport(result, formulation, dimensions, totalMeters);
  };

  const handleShare = async () => {
    setIsSharing(true);
    await shareAsPicture(componentRef, `PIR-Results-${new Date().getTime()}.png`);
    setIsSharing(false);
  };

  // --- Machine Output & Pump Flow Rates ---
  const defaultSpeed = getReferenceSpeed(dimensions.thickness);
  // A recipe carries its own line speed; a recipe without one uses the reference speed for the thickness.
  const [lineSpeed, setLineSpeed] = useState<number>(formulation.lineSpeed ?? defaultSpeed);
  const lastThickness = useRef(dimensions.thickness);

  useEffect(() => {
    const thicknessChanged = lastThickness.current !== dimensions.thickness;
    lastThickness.current = dimensions.thickness;
    if (!thicknessChanged && formulation.lineSpeed != null) {
      setLineSpeed(formulation.lineSpeed);
      return;
    }
    const reference = getReferenceSpeed(dimensions.thickness);
    setLineSpeed(reference);
    if (thicknessChanged) onUpdateLineSpeed?.(reference);
  }, [dimensions.thickness, formulation.lineSpeed]);

  const machineOutput = useMemo(() => {
    const totalOutputKgPerMin = result.totalWeight * lineSpeed; // (kg/m) * (m/min) = kg/min
    const foamVolumeOutput = result.volume * lineSpeed; // (m³/m) * (m/min) = m³/min

    // Calculate individual pump flows
    const pumpFlows = formulation.components.map(comp => {
      const weightPerMeter = result.componentWeights[comp.id] || 0; // kg/m
      const kgPerMin = weightPerMeter * lineSpeed;
      // Find specific gravity from the constant or fallback to 1.0 (assuming kg/L)
      
      // We will look for standard specific gravities using the parts of the id to map standard components
      let sg = 1.0;
      if (comp.specificGravity) {
        sg = comp.specificGravity;
      } else {
        // match by id substring
        if (comp.id.includes('iso')) sg = DEFAULT_SPECIFIC_GRAVITIES.iso;
        else if (comp.id.includes('poly')) sg = DEFAULT_SPECIFIC_GRAVITIES.poly;
        else if (comp.id.includes('add')) sg = DEFAULT_SPECIFIC_GRAVITIES.add;
        else if (comp.id.includes('cat')) sg = DEFAULT_SPECIFIC_GRAVITIES.cat;
        else if (comp.id.includes('pent')) sg = DEFAULT_SPECIFIC_GRAVITIES.pent;
      }
      
      const gramsPerMin = kgPerMin * 1000;
      
      return {
        id: comp.id,
        name: comp.name,
        color: comp.color,
        kgPerMin,
        gramsPerMin,
        sg
      };
    });

    return { totalOutputKgPerMin, foamVolumeOutput, pumpFlows };
  }, [result, lineSpeed, formulation.components]);

  return (
    <div className="flex flex-col gap-6 h-full pb-10 sm:pb-0" ref={componentRef}>
      {warnings.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col gap-2 shadow-sm animate-in fade-in">
          <div className="flex items-center gap-2 text-red-700 font-bold text-sm">
            <ShieldAlert className="w-5 h-5 flex-shrink-0" />
            <span>{t('Formulation Warnings / تحذيرات حول الخلطة')}</span>
          </div>
          <ul className="list-disc pl-6 text-xs sm:text-sm text-red-600 space-y-1">
            {warnings.map((warn, i) => (
              <li key={i}>{warn}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Main Per Meter Results */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
        <div className="p-4 sm:p-6 border-b border-slate-100 bg-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
           <div className="flex items-center gap-3">
            <div className="bg-brand-50 p-2 rounded-lg">
              <Activity className="w-5 h-5 text-brand-600" />
            </div>
            <div>
              <h2 className="font-bold text-slate-800 text-base sm:text-lg">{t(`Output Calculations / نتائج الحسابات`)}</h2>
              <p className="text-[10px] sm:text-xs text-slate-500 font-medium uppercase tracking-tight">{t(`Per Linear Meter / لكل متر طولي`)}</p>
            </div>
          </div>
          <div className="flex items-center justify-between w-full sm:w-auto gap-2 sm:gap-4">
             <button 
                onClick={handleShare}
                disabled={isSharing}
                className="text-xs font-bold text-brand-600 hover:text-brand-700 hover:bg-brand-50 px-3 py-2 rounded-lg transition-colors flex items-center gap-2 border border-brand-100 bg-brand-50/50 disabled:opacity-50"
                title={t(`Share as Picture / مشاركة كصورة`)}
             >
                <Share2 className="w-4 h-4" />
                <span className="hidden sm:inline">{isSharing ? '...' : t('Share')}</span>
             </button>
             <button 
                onClick={handleExport}
                className="text-xs font-bold text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 px-3 py-2 rounded-lg transition-colors flex items-center gap-2 border border-emerald-100 bg-emerald-50/20"
                title={t(`Download Excel Report / تحميل تقرير إكسل`)}
             >
                <FileSpreadsheet className="w-4 h-4" />
                <span className="sm:inline">Export</span>
             </button>
             <div className="text-right pl-4 border-l border-slate-100">
                <p className="text-[9px] text-slate-400 uppercase tracking-wider font-bold mb-0.5">Total Weight</p>
                <div className="flex items-baseline justify-end gap-1">
                   <p className="text-xl sm:text-2xl font-black text-slate-900">{result.totalWeight.toFixed(3)}</p>
                   <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">KG/M</span>
                </div>
             </div>
          </div>
        </div>

        {/* Quick Stats Dashboard */}
        <div className="grid grid-cols-3 divide-x divide-slate-100 border-b border-slate-100 bg-slate-50/30">
          <div className="p-3 sm:p-4 flex flex-col items-center justify-center">
              <p className="text-[10px] uppercase tracking-wider text-slate-500 font-bold mb-1 text-center">ISO Out (A)</p>
              <p className="text-sm sm:text-lg font-bold text-slate-800">{weightA.toFixed(2)}<span className="text-[10px] font-normal ml-0.5">kg</span></p>
          </div>
          <div className="p-3 sm:p-4 flex flex-col items-center justify-center">
              <p className="text-[10px] uppercase tracking-wider text-slate-500 font-bold mb-1 text-center">Poly Mix (B)</p>
              <p className="text-sm sm:text-lg font-bold text-slate-800">{weightB.toFixed(2)}<span className="text-[10px] font-normal ml-0.5">kg</span></p>
          </div>
          <div className="p-3 sm:p-4 flex flex-col items-center justify-center bg-brand-50/40">
              <p className="text-[10px] uppercase tracking-wider text-brand-600 font-bold mb-1 text-center">ISO Index</p>
              <p className="text-sm sm:text-lg font-bold text-brand-700">{ratioAB.toFixed(2)}:1</p>
          </div>
        </div>

        <div className="flex flex-col">
          {/* Scrollable Table Indicator */}
          <div className="lg:hidden flex items-center gap-2 px-4 py-2 bg-amber-50 text-amber-700 text-[10px] font-bold">
            <Info className="w-3 h-3" />{t(`Scroll horizontally to see full breakdown / اسحب لليسار للمزيد`)}</div>
          
          <div className="flex-1 p-0 overflow-x-auto scrollbar-hide">
            <table className="w-full text-xs sm:text-sm min-w-[600px]">
              <thead>
                <tr className="text-left text-[10px] text-slate-400 border-b border-slate-100 bg-slate-50/20">
                  <th className="py-3 pl-6 font-bold uppercase tracking-widest">{t(`Component / المكون`)}</th>
                  <th className="py-3 text-right font-bold uppercase tracking-widest">% Mix</th>
                  <th className="py-3 text-right font-bold uppercase tracking-widest text-brand-600">Output (g/m)</th>
                  <th className="py-3 text-right font-bold uppercase tracking-widest">Weight (kg/m)</th>
                  {totalMeters > 0 && (
                     <th className="py-3 text-right pr-6 font-bold uppercase tracking-widest text-indigo-600">Total Project (kg)</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {formulation.components.map((comp) => {
                  const weightKg = result.componentWeights[comp.id] || 0;
                  const weightG = weightKg * 1000;
                  const percentage = result.totalWeight > 0 ? (weightKg / result.totalWeight) * 100 : 0;
                  const totalOrderWeight = weightKg * totalMeters;

                  return (
                    <tr key={comp.id} className="group hover:bg-slate-50 transition-all">
                      <td className="py-3.5 pl-6 flex items-center gap-2.5 font-bold text-slate-700">
                        <div className="w-2.5 h-2.5 rounded-full shadow-sm ring-2 ring-white flex-shrink-0" style={{ backgroundColor: comp.color }}></div>
                        {comp.name}
                      </td>
                      <td className="py-3.5 text-right text-slate-500 font-mono font-medium">
                        {percentage.toFixed(1)}%
                      </td>
                      <td className="py-3.5 text-right font-black text-brand-600 font-mono bg-brand-50/10">
                         {weightG.toFixed(1)}
                      </td>
                      <td className="py-3.5 text-right font-bold text-slate-600 font-mono">
                        {weightKg.toFixed(3)}
                      </td>
                      {totalMeters > 0 && (
                        <td className="py-3.5 text-right pr-6 font-black text-indigo-600 font-mono bg-indigo-50/10">
                          {totalOrderWeight.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="p-4 sm:p-6 border-t border-slate-100 bg-slate-50/20">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-center gap-2.5 p-3 bg-white rounded-xl border border-slate-100 shadow-sm">
                <div className="p-2 bg-brand-50 rounded-lg text-brand-500">
                  <Droplet className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[9px] text-slate-400 font-bold uppercase leading-tight">Flow Rate</p>
                  <p className="text-xs sm:text-sm font-bold text-slate-800">{result.volume.toFixed(4)} <span className="text-[10px] text-slate-400 font-normal">m³/m</span></p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 p-3 bg-white rounded-xl border border-slate-100 shadow-sm">
                <div className="p-2 bg-brand-50 rounded-lg text-brand-500">
                   <Scale className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[9px] text-slate-400 font-bold uppercase leading-tight">Grammage</p>
                  <p className="text-xs sm:text-sm font-bold text-slate-800">{(result.totalWeight * 1000).toFixed(0)} <span className="text-[10px] text-slate-400 font-normal">g/m</span></p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Project Requirements Hero Card */}
      {totalMeters > 0 && (
        <div className="bg-slate-900 rounded-2xl shadow-xl overflow-hidden text-white relative">
          <div className="absolute top-0 right-0 p-32 bg-indigo-500 rounded-full blur-[100px] opacity-20 pointer-events-none"></div>
          
          <div className="p-4 sm:p-6 border-b border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 relative z-10">
             <div className="flex items-center gap-3">
              <div className="bg-indigo-600 p-2 rounded-xl shadow-inner">
                <PackageCheck className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="font-bold text-white text-base sm:text-lg">{t(`Project Totals / إجمالي المشروع`)}</h2>
                <p className="text-[10px] text-slate-400 font-medium">Materials for {totalMeters.toLocaleString()}m production</p>
              </div>
            </div>
            <div className="bg-white/5 border border-white/10 px-4 py-2 rounded-xl backdrop-blur-sm">
              <p className="text-[8px] text-slate-400 uppercase tracking-widest font-bold mb-0.5">Total System Mass</p>
              <p className="text-lg sm:text-xl font-black text-white">
                {(result.totalWeight * totalMeters).toLocaleString(undefined, {maximumFractionDigits: 0})} <span className="text-xs font-normal text-slate-500">kg</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-px bg-slate-800 relative z-10">
             {formulation.components.map((comp) => (
               <div key={comp.id} className="bg-slate-900/50 p-3 sm:p-4 hover:bg-slate-800/80 transition-colors">
                  <span className="text-[9px] uppercase tracking-widest text-slate-500 font-bold mb-1 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full" style={{backgroundColor: comp.color}}></span>
                    {comp.name.split('/')[0]}
                  </span>
                  <div className="flex items-baseline gap-1">
                    <span className="text-base sm:text-lg font-mono font-bold text-slate-100">
                      {(result.componentWeights[comp.id] * totalMeters).toLocaleString(undefined, {maximumFractionDigits: 1})}
                    </span>
                    <span className="text-[9px] text-slate-600 font-bold">KG</span>
                  </div>
               </div>
             ))}
          </div>

          <div className="p-3 sm:p-4 bg-black/40 flex justify-between items-center text-[10px] text-slate-500 px-6 relative z-10">
             <span className="flex items-center gap-1"><Info className="w-3 h-3" /> Excludes Metal & Waste</span>
             <span className="font-mono">Vol: {(result.volume * totalMeters).toFixed(1)} m³</span>
          </div>
        </div>
      )}

      {/* Machine Output & Pump Flow Rates */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
          <div className="p-4 sm:p-6 border-b border-slate-100 bg-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
             <div className="flex items-center gap-3">
              <div className="bg-amber-50 p-2 rounded-lg">
                <Gauge className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <h2 className="font-bold text-slate-800 text-base sm:text-lg">{t(`Machine Operations / إعدادات الماكينة`)}</h2>
                <p className="text-[10px] sm:text-xs text-slate-500 font-medium tracking-tight">{t(`Reference speeds & pump capacity / سعات المضخات والسرعة المرجعية`)}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
               <label className="text-xs font-bold text-slate-600 truncate">{t(`Line Speed / سرعة الخط:`)}</label>
               <div className="relative">
                 <input 
                   type="number"
                   min="0.1"
                   step="0.1"
                   value={lineSpeed || ''}
                   onChange={(e) => {
                     const value = parseFloat(e.target.value) || 0;
                     setLineSpeed(value);
                     onUpdateLineSpeed?.(value);
                   }}
                   className="w-24 p-2 pr-8 border border-slate-200 rounded-lg font-mono text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                 />
                 <span className="absolute right-2 top-2 text-[10px] text-slate-400 font-bold">m/min</span>
               </div>
               <button 
                 onClick={() => {
                   setLineSpeed(defaultSpeed);
                   onUpdateLineSpeed?.(defaultSpeed);
                 }}
                 className="text-[10px] font-bold text-brand-600 bg-brand-50 hover:bg-brand-100 px-2 py-1.5 rounded-lg transition-colors"
                 title="Reset to default for this thickness"
               >
                 Reset
               </button>
            </div>
          </div>

          {/* Machine Output Stats */}
          <div className="grid grid-cols-2 divide-x divide-slate-100 border-b border-slate-100 bg-slate-50/30">
            <div className="p-3 flex flex-col items-center justify-center">
                <p className="text-[10px] uppercase tracking-wider text-slate-500 font-bold mb-0.5 text-center">{t(`Total Mix Output / إجمالي الخلط المخرجات`)}</p>
                <div className="flex items-baseline gap-1">
                  <p className="text-lg sm:text-xl font-bold text-slate-800">{machineOutput.totalOutputKgPerMin.toFixed(2)}</p>
                  <span className="text-[10px] font-bold text-slate-500">kg/min</span>
                </div>
            </div>
            <div className="p-3 flex flex-col items-center justify-center">
                <p className="text-[10px] uppercase tracking-wider text-amber-600 font-bold mb-0.5 text-center">{t(`Foam Volume Output / حجم الفوم المنتج`)}</p>
                <div className="flex items-baseline gap-1">
                  <p className="text-lg sm:text-xl font-bold text-amber-700">{machineOutput.foamVolumeOutput.toFixed(3)}</p>
                  <span className="text-[10px] font-bold text-amber-600/70">m³/min</span>
                </div>
            </div>
          </div>

          <div className="flex-1 p-0 overflow-x-auto scrollbar-hide">
            <table className="w-full text-xs sm:text-sm min-w-[600px]">
              <thead>
                <tr className="text-left text-[10px] text-slate-400 border-b border-slate-100 bg-slate-50/20">
                  <th className="py-3 pl-6 font-bold uppercase tracking-widest">{t(`Component / المكون`)}</th>
                  <th className="py-3 text-right font-bold uppercase tracking-widest">S.G. (kg/L)</th>
                  <th className="py-3 text-right font-bold uppercase tracking-widest">Mass Flow (kg/min)</th>
                  <th className="py-3 text-right pr-6 font-bold uppercase tracking-widest text-indigo-600">Flow (g/min)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {machineOutput.pumpFlows.map((flow) => (
                    <tr key={flow.id} className="group hover:bg-slate-50 transition-all">
                      <td className="py-3.5 pl-6 flex items-center gap-2.5 font-bold text-slate-700">
                        <div className="w-2.5 h-2.5 rounded-full shadow-sm ring-2 ring-white flex-shrink-0" style={{ backgroundColor: flow.color }}></div>
                        {flow.name.split('/')[0]}
                      </td>
                      <td className="py-3.5 text-right text-slate-500 font-mono font-medium">
                        {flow.sg.toFixed(2)}
                      </td>
                      <td className="py-3.5 text-right font-bold text-slate-600 font-mono">
                        {flow.kgPerMin.toFixed(2)}
                      </td>
                      <td className="py-3.5 text-right pr-6 font-black text-indigo-600 font-mono bg-indigo-50/10">
                        {flow.gramsPerMin.toFixed(0)}
                      </td>
                    </tr>
                ))}
              </tbody>
            </table>
          </div>
      </div>

      {/* New Calculation Button */}
      <div className="flex justify-center pt-2">
        <button
          onClick={onNewCalculation}
          className="flex items-center gap-2 px-6 py-2.5 bg-white text-slate-600 border border-slate-200 hover:border-brand-300 hover:text-brand-600 hover:bg-brand-50 rounded-full shadow-sm transition-all text-xs font-bold group"
        >
          <RotateCcw className="w-3.5 h-3.5 group-hover:-rotate-180 transition-transform duration-500" />{t(`Reset Calc / حساب جديد`)}</button>
      </div>
    </div>
  );
};