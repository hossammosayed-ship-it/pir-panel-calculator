import { useTranslation } from '../hooks/useTranslation';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Formulation, PanelDimensions, ReverseCalculationResult } from '../types';
import { performFullCalculation } from '../utils/calculations';
import { ArrowLeftRight, Package, Ruler, Layers, Scale, AlertTriangle, Beaker, FolderOpen, Info, Share2 } from 'lucide-react';
import { shareAsPicture } from '../utils/shareImage';
import { EXAMPLE_PRESETS } from '../constants';

interface ReverseCalculatorProps {
  formulation: Formulation;
  onLoadRecipe: (f: Formulation) => void;
  savedRecipes: Formulation[];
  onUpdateComponent: (id: string, parts: number) => void;
}

export const ReverseCalculator: React.FC<ReverseCalculatorProps> = ({ 
  formulation, 
  onLoadRecipe, 
  savedRecipes,
  onUpdateComponent 
}) => {
  const { t } = useTranslation();
  const componentRef = useRef<HTMLDivElement>(null);
  const [isSharing, setIsSharing] = useState(false);
  // Local state for "What If" scenarios, independent of the main calculator
  const [limitingComponentId, setLimitingComponentId] = useState<string>(formulation.components[0]?.id || '');
  const [availableQuantity, setAvailableQuantity] = useState<number>(1000);
  
  const [dimensions, setDimensions] = useState({
    width: 1.0,
    thickness: 50
  });
  const [density, setDensity] = useState(40);

  // Initialize selection when formulation changes
  useEffect(() => {
    if (!limitingComponentId && formulation.components.length > 0) {
      setLimitingComponentId(formulation.components[0].id);
    }
  }, [formulation, limitingComponentId]);

  const handleLoadSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const recipeName = e.target.value;
    
    const preset = EXAMPLE_PRESETS.find(r => r.name === recipeName);

    if (preset) {
      onLoadRecipe(preset);
      return;
    }

    // Check Saved Recipes
    const recipe = savedRecipes.find(r => r.name === recipeName);
    if (recipe) {
      onLoadRecipe(recipe);
    }
  };

  const results: ReverseCalculationResult | null = useMemo(() => {
    const selectedComponent = formulation.components.find(c => c.id === limitingComponentId);
    if (!selectedComponent || selectedComponent.parts <= 0 || availableQuantity <= 0) return null;

    // 1. Calculate per-meter requirements for the standard profile
    const baseResult = performFullCalculation(
      { width: dimensions.width, thickness: dimensions.thickness, length: 1, count: 1 },
      density,
      formulation
    );

    // 2. Find out how much of the Limiting Component is used per meter
    const usagePerMeter = baseResult.componentWeights[limitingComponentId];
    if (!usagePerMeter || usagePerMeter === 0) return null;

    // 3. Calculate max meters possible
    const maxMeters = availableQuantity / usagePerMeter;

    // 4. Calculate total requirements for other components based on this distance
    const requiredQuantities: Record<string, number> = {};
    let totalSystemWeight = 0;

    formulation.components.forEach(comp => {
      const quantity = baseResult.componentWeights[comp.id] * maxMeters;
      requiredQuantities[comp.id] = quantity;
      totalSystemWeight += quantity;
    });

    return {
      maxMeters,
      totalSystemWeight,
      requiredQuantities
    };
  }, [formulation, limitingComponentId, availableQuantity, dimensions, density]);

  const selectedCompName = formulation.components.find(c => c.id === limitingComponentId)?.name || 'Component';

  const handleShare = async () => {
    setIsSharing(true);
    await shareAsPicture(componentRef, `Reverse-Results-${new Date().getTime()}.png`);
    setIsSharing(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
      
      {/* Inputs Column */}
      <div className="lg:col-span-4 space-y-6">
        
        {/* Formulation Selector */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6">
           <div className="flex items-center gap-2 mb-4 pb-4 border-b border-slate-100">
            <Beaker className="w-5 h-5 text-emerald-600" />
            <h2 className="font-semibold text-slate-800">{t(`Active Formulation / الخلطة الحالية`)}</h2>
          </div>
          
          <div className="space-y-4">
             <div className="relative group">
               <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                 <FolderOpen className="h-4 w-4 text-slate-400 group-focus-within:text-brand-500" />
               </div>
               <select 
                 className="block w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-transparent cursor-pointer bg-slate-50 text-slate-700 font-medium"
                 onChange={handleLoadSelect}
                 value={formulation.name}
               >
                 <optgroup label="Built-in examples">
                    {EXAMPLE_PRESETS.map(p => (
                      <option key={p.name} value={p.name}>{p.name}</option>
                    ))}
                 </optgroup>
                 {savedRecipes.length > 0 && (
                   <optgroup label="My Recipes">
                     {savedRecipes.map(r => (
                       <option key={r.name} value={r.name}>{r.name}</option>
                     ))}
                   </optgroup>
                 )}
               </select>
             </div>

             {/* Editable Mini Recipe View */}
             <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
               <div className="flex justify-between items-center mb-3">
                 <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">{t(`Current Ratios / النسب الحالية`)}</p>
               </div>
               <div className="space-y-2">
                 {formulation.components.map(comp => (
                   <div key={comp.id} className="flex justify-between items-center text-xs">
                     <span className="flex items-center gap-2 text-slate-600 font-medium">
                       <span className="w-2 h-2 rounded-full" style={{backgroundColor: comp.color}}></span>
                       {comp.name}
                     </span>
                     <input
                       type="number"
                       step="0.1"
                       min="0"
                       value={comp.parts}
                       onChange={(e) => onUpdateComponent(comp.id, parseFloat(e.target.value) || 0)}
                       onWheel={(e) => e.currentTarget.blur()}
                       className="w-16 px-2 py-1 text-right font-mono font-bold text-slate-800 bg-white border border-slate-200 rounded focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all"
                     />
                   </div>
                 ))}
               </div>
             </div>
          </div>
        </div>

        {/* Stock Input */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6">
           <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
            <ArrowLeftRight className="w-5 h-5 text-indigo-600" />
            <h2 className="font-semibold text-slate-800">{t(`Stock Availability / المخزون المتوفر`)}</h2>
          </div>

          <div className="space-y-5">
            {/* Component Selection */}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{t(`Limiting Component / المكون المحدد`)}</label>
              <select
                value={limitingComponentId}
                onChange={(e) => setLimitingComponentId(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:ring-2 focus:ring-indigo-500 outline-none"
              >
                {formulation.components.map(comp => (
                  <option key={comp.id} value={comp.id}>{comp.name} ({comp.parts} pts)</option>
                ))}
              </select>
              <p className="text-[10px] text-slate-400 mt-1">{t(`Select the raw material you have in stock / اختر المادة المتوفرة`)}</p>
            </div>

            {/* Quantity Input */}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{t(`Available Quantity / الكمية المتوفرة`)}</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Package className="h-5 w-5 text-indigo-400" />
                </div>
                <input
                  type="number"
                  min="0"
                  value={availableQuantity}
                  onChange={(e) => setAvailableQuantity(parseFloat(e.target.value))}
                  onWheel={(e) => e.currentTarget.blur()}
                  className="block w-full pl-10 pr-12 py-3 text-lg border-2 border-indigo-100 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-indigo-50/30 text-indigo-900 font-bold placeholder-indigo-200"
                />
                <span className="absolute right-3 top-3.5 text-xs font-bold text-indigo-500 bg-white border border-indigo-100 px-2 py-0.5 rounded">kg</span>
              </div>
            </div>
          </div>
        </div>

        {/* Dimensions Input */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6">
           <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
            <Ruler className="w-5 h-5 text-slate-600" />
            <h2 className="font-semibold text-slate-800">{t(`Target Specification / المواصفات المطلوبة`)}</h2>
          </div>

          <div className="space-y-4">
             {/* Thickness */}
             <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">{t(`Thickness / السماكة`)}</label>
                <div className="relative">
                  <input
                    type="number"
                    value={dimensions.thickness}
                    onChange={(e) => setDimensions(prev => ({...prev, thickness: parseFloat(e.target.value)}))}
                    onWheel={(e) => e.currentTarget.blur()}
                    className="w-full p-2 pl-3 border border-slate-200 rounded-lg font-mono text-sm"
                  />
                  <span className="absolute right-2 top-2 text-xs text-slate-400 bg-slate-100 px-1.5 rounded">mm</span>
                </div>
             </div>

             {/* Width */}
             <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">{t(`Panel Width / عرض اللوح`)}</label>
                <div className="relative">
                  <input
                    type="number"
                    value={dimensions.width}
                    onChange={(e) => setDimensions(prev => ({...prev, width: parseFloat(e.target.value)}))}
                    onWheel={(e) => e.currentTarget.blur()}
                    className="w-full p-2 pl-3 border border-slate-200 rounded-lg font-mono text-sm"
                  />
                  <span className="absolute right-2 top-2 text-xs text-slate-400 bg-slate-100 px-1.5 rounded">m</span>
                </div>
             </div>

             {/* Density */}
             <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">{t(`Density / الكثافة`)}</label>
                <div className="relative">
                  <input
                    type="number"
                    value={density}
                    onChange={(e) => setDensity(parseFloat(e.target.value))}
                    onWheel={(e) => e.currentTarget.blur()}
                    className="w-full p-2 pl-3 border border-slate-200 rounded-lg font-mono text-sm"
                  />
                  <span className="absolute right-2 top-2 text-xs text-slate-400 bg-slate-100 px-1.5 rounded">kg/m³</span>
                </div>
             </div>
          </div>
        </div>
      </div>

      {/* Results Column */}
      <div className="lg:col-span-8" ref={componentRef}>
        {results ? (
          <div className="space-y-6">
            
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

            {/* Hero Result */}
            <div className="bg-gradient-to-br from-indigo-600 to-indigo-800 rounded-xl shadow-lg text-white overflow-hidden relative">
              <div className="absolute top-0 right-0 p-32 bg-white rounded-full blur-[100px] opacity-10 pointer-events-none"></div>
              <div className="p-6 sm:p-8 text-center relative z-10">
                <p className="text-indigo-200 text-sm font-medium uppercase tracking-widest mb-2">{t(`Production Capacity / القدرة الإنتاجية`)}</p>
                <div className="flex items-baseline justify-center gap-2">
                   <h1 className="text-6xl font-bold">{results.maxMeters.toLocaleString(undefined, { maximumFractionDigits: 1 })}</h1>
                   <span className="text-xl text-indigo-200">{t(`linear meters / متر طولي`)}</span>
                </div>
                <p className="mt-4 text-indigo-100 text-sm bg-white/10 inline-block px-4 py-1 rounded-full">
                  Using {availableQuantity} kg of {selectedCompName} / باستخدام {availableQuantity} كغ من {selectedCompName}
                </p>
              </div>
            </div>

            {/* Companion Requirements */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="p-4 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="flex items-center gap-3">
                  <div className="bg-slate-100 p-2 rounded-lg flex-shrink-0">
                    <Layers className="w-5 h-5 text-slate-600" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-bold text-slate-800 text-base sm:text-lg truncate">{t(`Required Materials / المواد المطلوبة`)}</h2>
                    <p className="text-[10px] sm:text-xs text-slate-500 truncate">To match {availableQuantity} kg of {selectedCompName}</p>
                  </div>
                </div>
                <div className="text-left sm:text-right w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                   <p className="text-[10px] uppercase tracking-wider text-slate-500 font-bold mb-0.5">{t(`Total Batch Mass / الوزن الكلي`)}</p>
                   <p className="font-bold text-slate-800 text-lg">{results.totalSystemWeight.toLocaleString(undefined, { maximumFractionDigits: 1 })} kg</p>
                </div>
              </div>

              <div className="lg:hidden flex items-center gap-2 px-4 py-3 bg-amber-50 text-amber-700 text-[10px] font-bold border-b border-amber-100/50">
                <Info className="w-4 h-4" />
                {t(`Scroll horizontally to see full table / اسحب لليسار لرؤية الجدول كاملاً`)}
              </div>
              <div className="p-0 overflow-x-auto scrollbar-hide">
                <table className="w-full text-sm min-w-[500px]">
                  <thead className="bg-slate-50/50">
                    <tr className="text-left text-xs text-slate-400">
                      <th className="py-3 pl-6 font-semibold uppercase tracking-wider">{t(`Component / المكون`)}</th>
                      <th className="py-3 text-right pr-6 font-semibold uppercase tracking-wider">{t(`Required Quantity / الكمية المطلوبة`)}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {formulation.components.map(comp => {
                       const isLimiting = comp.id === limitingComponentId;
                       const qty = results.requiredQuantities[comp.id];
                       return (
                         <tr key={comp.id} className={isLimiting ? 'bg-indigo-50/30' : ''}>
                           <td className="py-4 pl-6 flex items-center gap-3">
                              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: comp.color }}></span>
                              <span className={`font-medium ${isLimiting ? 'text-indigo-700' : 'text-slate-700'}`}>
                                {comp.name} 
                                {isLimiting && <span className="ml-2 text-[10px] bg-indigo-100 text-indigo-600 px-1.5 py-0.5 rounded font-bold uppercase">Source</span>}
                              </span>
                           </td>
                           <td className="py-4 pr-6 text-right font-mono font-medium text-slate-700">
                             {qty.toLocaleString(undefined, { maximumFractionDigits: 1 })} <span className="text-slate-400 text-xs">kg</span>
                           </td>
                         </tr>
                       );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex gap-3 text-amber-800 text-sm">
               <AlertTriangle className="w-5 h-5 flex-shrink-0" />
               <p>
                 <strong>Note:</strong> This calculation assumes zero waste. In production, always account for purge waste, start-up/shut-down losses, and trimming. Recommended to deduct 5-10% from the resulting meters for safety. <br/>
                 ملاحظة: هذا الحساب يفترض عدم وجود هدر. يفضل خصم 5-10% للامان.
               </p>
            </div>

          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center bg-white rounded-xl border-2 border-dashed border-slate-200 text-slate-400 p-8 text-center min-h-[400px]">
             <Scale className="w-12 h-12 text-slate-300 mb-4" />
             <h3 className="text-lg font-semibold text-slate-600">{t(`Enter Stock Data / أدخل بيانات المخزون`)}</h3>
             <p>Select a limiting component and quantity on the left to see production possibilities.</p>
          </div>
        )}
      </div>
    </div>
  );
};