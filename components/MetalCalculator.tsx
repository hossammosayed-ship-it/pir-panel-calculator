import { useTranslation } from '../hooks/useTranslation';

import React, { useState, useMemo, useRef } from 'react';
import { FacingMaterial } from '../types';
import { MATERIAL_DENSITIES } from '../constants';
import { Ruler, ArrowDown, ArrowUp, Scale, ArrowLeftRight, Layers, Share2 } from 'lucide-react';
import { shareAsPicture } from '../utils/shareImage';
import {
  CoilProduct,
  CoatingMass,
  SteelTableId,
  ToleranceClass,
  STEEL_TABLE_OPTIONS,
  productForMaterial,
  thicknessTolerance,
} from '../utils/tolerances';
import { CoilLength } from './CoilLength';

interface SkinSpec {
  material: FacingMaterial;
  thickness: number; // mm
  width: number; // mm
  /** PPGI or PPGL for steel; ignored for aluminium, which is PPAL. */
  steelProduct: CoilProduct;
  /** EN 10143 table, i.e. the grade class of the coil. */
  steelTable: SteelTableId;
  toleranceClass: ToleranceClass;
  coatingMass: CoatingMass;
}

const DEFAULT_SKIN: SkinSpec = {
  material: FacingMaterial.Steel,
  thickness: 0.5, // mm
  width: 1220, // mm
  steelProduct: 'PPGI',
  steelTable: 2, // DX51D is sent to EN 10143 Table 2 by clause 6.2
  toleranceClass: 'normal',
  coatingMass: 'standard',
};

interface MetalSkinInputProps {
  title: string;
  icon: React.ReactNode;
  values: SkinSpec;
  onChange: (values: SkinSpec) => void;
  iconColorClass?: string;
  extraContent?: React.ReactNode;
}

const MetalSkinInput: React.FC<MetalSkinInputProps> = ({ 
  title, 
  icon, 
  values, 
  onChange, 
  iconColorClass = "text-slate-600",
  extraContent 
}) => {
  const { t } = useTranslation();
  return (
  <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6">
    <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
      <div className={`${iconColorClass}`}>
        {icon}
      </div>
      <h2 className="font-semibold text-slate-800">{title}</h2>
    </div>
    
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{t(`Material / المادة`)}</label>
        <select
          value={values.material}
          onChange={(e) => onChange({...values, material: e.target.value as FacingMaterial})}
          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium cursor-pointer focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none transition-all"
        >
          {Object.values(FacingMaterial).map(m => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>
      
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{t(`Width / العرض`)}</label>
          <div className="relative">
            <input
              type="number"
              min="0"
              value={values.width || ''}
              onChange={(e) => onChange({...values, width: parseFloat(e.target.value) || 0})}
              onWheel={(e) => e.currentTarget.blur()}
              className="w-full p-2.5 pl-3 pr-8 border border-slate-200 rounded-lg font-mono text-sm focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none transition-all"
            />
            <span className="absolute right-3 top-2.5 text-xs text-slate-400 pointer-events-none">mm</span>
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{t(`Thickness / السماكة`)}</label>
          <div className="relative">
            <input
              type="number"
              step="0.01"
              min="0"
              value={values.thickness || ''}
              onChange={(e) => onChange({...values, thickness: parseFloat(e.target.value) || 0})}
              onWheel={(e) => e.currentTarget.blur()}
              className="w-full p-2.5 pl-3 pr-8 border border-slate-200 rounded-lg font-mono text-sm focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none transition-all"
            />
            <span className="absolute right-3 top-2.5 text-xs text-slate-400 pointer-events-none">mm</span>
          </div>
        </div>
      </div>

      {values.thickness > 0 && (
        <ToleranceCard values={values} onChange={onChange} />
      )}

      {extraContent && (
        <div className="pt-4 mt-2 border-t border-slate-100">
          {extraContent}
        </div>
      )}
    </div>
  </div>
  );
};

/**
 * The tolerance band for the coil in this card.
 *
 * The line reads two numbers: the lowest and the highest thickness the coil is
 * allowed to be at the nominal he typed. Everything else - the standard, the
 * table, the grade class, the width band, the tolerance class - is behind
 * "Details", closed by default, so nobody has to walk a table to get the number.
 *
 * The numbers come from utils/tolerances.ts, which carries EN 10143:2006 as
 * published. Defaults are a common coil: PPGI, DX51D (EN 10143 Table 2 by
 * clause 6.2), normal tolerance, width taken from the width field on this skin.
 * Outside the table the card says so in place of the numbers rather than
 * extrapolating, and aluminium says its table is pending.
 */
const ToleranceCard: React.FC<{ values: SkinSpec; onChange: (values: SkinSpec) => void }> = ({
  values,
  onChange,
}) => {
  const { t } = useTranslation();
  const product = productForMaterial(values.material, values.steelProduct);

  if (!product) {
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-500">
        {t('No thickness tolerance table for stainless steel / مفيش جدول تفاوت للسوس')}
      </div>
    );
  }

  const isSteel = product !== 'PPAL';
  const result = thicknessTolerance({
    product,
    thickness: values.thickness,
    width: values.width,
    table: values.steelTable,
    toleranceClass: values.toleranceClass,
    coatingMass: values.coatingMass,
  });

  const selectClass =
    'w-full p-1.5 bg-white border border-slate-200 rounded text-[11px] font-medium text-slate-700 cursor-pointer focus:ring-2 focus:ring-sky-500 focus:border-transparent outline-none';
  const labelClass = 'block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1';

  // One line under the numbers, so they are never read as bare acceptance
  // limits: which grade, which standard and class, and which gauge was measured.
  const basisLine =
    result.status === 'ok'
      ? [
          result.namedGrades.split(',')[0].trim(),
          `${result.standard.replace(':2006', '')} ${result.tableRef}`,
          result.gradeClass,
          result.widthBandLabel,
          result.toleranceClass === 'special' ? 'special (S)' : 'normal',
          'metal gauge (steel + zinc), not painted',
        ].join(' · ')
      : '';

  const clauseNotes = isSteel
    ? [
        'EN 10346 cl. 7.12: tolerances on dimensions and shape are those of EN 10143.',
        ...(values.steelTable === 2
          ? ['DX51D has no specified Rp0,2, so EN 10143 cl. 6.2 puts it in Table 2 by name.']
          : []),
      ]
    : [];

  return (
    <div className="rounded-lg border border-sky-200 bg-sky-50/70 px-3 py-2.5">
      {result.status === 'ok' ? (
        <>
          <div className="flex items-end justify-center gap-5">
            <div className="text-center">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {t('Min / الأدنى')}
              </div>
              <div className="font-mono text-5xl font-bold leading-none tracking-tight text-slate-900">
                {result.min.toFixed(2)}
              </div>
            </div>
            <div className="pb-3 text-xl font-light text-slate-300">–</div>
            <div className="text-center">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {t('Max / الأعلى')}
              </div>
              <div className="font-mono text-5xl font-bold leading-none tracking-tight text-slate-900">
                {result.max.toFixed(2)}
              </div>
            </div>
            <div className="pb-1.5 text-xs font-medium text-slate-400">mm</div>
          </div>

          <div className="mt-1 text-center text-[10px] leading-tight text-slate-500">
            <bdi>{basisLine}</bdi>
          </div>

          <details className="mt-2 border-t border-sky-100 pt-1.5">
            <summary className="cursor-pointer select-none text-[11px] font-semibold text-sky-800">
              {t('Details / تفاصيل')}
            </summary>

            <div className="mt-2 space-y-2">
              <div className="space-y-0.5 text-[11px] leading-relaxed text-slate-600">
                <div>
                  <span className="font-semibold">{t('Nominal / الاسمي')}:</span>{' '}
                  <bdi className="font-mono">
                    {values.thickness} mm · ± {result.tolerance.toFixed(3).replace(/0+$/, '')} ·{' '}
                    {result.rowLabel} · {result.widthBandLabel}
                  </bdi>
                </div>
                <div>
                  <span className="font-semibold">{t('Standard / المواصفة')}:</span>{' '}
                  <bdi>
                    EN 10346 + EN 10143:2006 · {result.tableRef} · {result.gradeClass}
                  </bdi>
                </div>
                <div>
                  <span className="font-semibold">{t('Grade class / درجة الصلب')}:</span>{' '}
                  <bdi>{result.namedGrades}</bdi>
                </div>
                <div>
                  <span className="font-semibold">{t('Tolerance / التفاوت')}:</span>{' '}
                  <bdi>
                    {result.toleranceClass === 'special'
                      ? t('Special (S) / خاص (S)')
                      : t('Normal / عادي')}
                    {result.coatingAdd > 0 ? ' + 0.01 (Z450/Z600)' : ''}
                  </bdi>
                </div>
              </div>

              {isSteel && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelClass}>{t('Product / المنتج')}</label>
                    <select
                      value={values.steelProduct}
                      onChange={(e) =>
                        onChange({ ...values, steelProduct: e.target.value as CoilProduct })
                      }
                      className={selectClass}
                    >
                      <option value="PPGI">{t('PPGI / جلفنة ودهان')}</option>
                      <option value="PPGL">{t('PPGL / ألومنيوم-زنك ودهان')}</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>{t('Grade class / درجة الصلب')}</label>
                    <select
                      value={values.steelTable}
                      onChange={(e) =>
                        onChange({ ...values, steelTable: Number(e.target.value) as SteelTableId })
                      }
                      className={selectClass}
                    >
                      {STEEL_TABLE_OPTIONS.map((option) => (
                        <option key={option.id} value={option.id}>
                          T{option.id}: {option.gradeClass}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>{t('Tolerance / التفاوت')}</label>
                    <select
                      value={values.toleranceClass}
                      onChange={(e) =>
                        onChange({ ...values, toleranceClass: e.target.value as ToleranceClass })
                      }
                      className={selectClass}
                    >
                      <option value="normal">{t('Normal / عادي')}</option>
                      <option value="special">{t('Special (S) / خاص (S)')}</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>{t('Coating / وزن الجلفنة')}</label>
                    <select
                      value={values.coatingMass}
                      onChange={(e) =>
                        onChange({ ...values, coatingMass: e.target.value as CoatingMass })
                      }
                      className={selectClass}
                    >
                      <option value="standard">{t('Standard Z100–Z275 / قياسي')}</option>
                      <option value="heavy">{t('Z450–Z600 (+0.01) / ثقيل')}</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="text-[10px] leading-snug text-slate-500">
                <div>
                  {t(
                    'Metal gauge (substrate + zinc), not the painted gauge / السماكة على المعدن (الصاج + الجلفنة)، مش بالدهان',
                  )}
                </div>
                <div>
                  {t(
                    'EN 10143 range for the coil, not a customer specification / ده تفاوت المواصفة للكويل، مش مواصفة عميل',
                  )}
                </div>
                {clauseNotes.map((note) => (
                  <div key={note}>• {note}</div>
                ))}
                {result.notes.map((note) => (
                  <div key={note}>• {note}</div>
                ))}
              </div>
            </div>
          </details>
        </>
      ) : (
        <div className="space-y-1 text-[11px] leading-relaxed text-slate-600">
          <div className="text-sm font-bold text-amber-800">
            {result.status === 'out_of_range'
              ? t('No tolerance at this thickness / مفيش تفاوت للسماكة دي')
              : result.status === 'table_pending'
                ? t('Table pending / الجدول لسه مش متسجل')
                : ''}
          </div>
          <div>{result.reason}</div>
          {result.coverage && (
            <div className="font-mono text-[10px] text-slate-500">{result.coverage}</div>
          )}
        </div>
      )}
    </div>
  );
};

export const MetalCalculator: React.FC = () => {
  const { t } = useTranslation();
  const componentRef = useRef<HTMLDivElement>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [mode, setMode] = useState<'requirement' | 'capacity'>('requirement');
  
  // Requirement Mode Inputs
  const [length, setLength] = useState<number>(0);
  
  // Capacity Mode Inputs
  const [topAvailableWeight, setTopAvailableWeight] = useState<number>(0);
  const [bottomAvailableWeight, setBottomAvailableWeight] = useState<number>(0);

  const [topSkin, setTopSkin] = useState<SkinSpec>(DEFAULT_SKIN);

  const [bottomSkin, setBottomSkin] = useState<SkinSpec>(DEFAULT_SKIN);

  // Calculate weight for a specific skin and length
  const calculateSkinWeight = (spec: SkinSpec, len: number) => {
    // Weight = Length (m) * Width (m) * Thickness (m) * Density (kg/m³)
    const widthM = spec.width / 1000;
    const thicknessM = spec.thickness / 1000;
    const density = MATERIAL_DENSITIES[spec.material];
    return len * widthM * thicknessM * density;
  };

  // Calculate length for a specific skin and weight
  const calculateSkinLength = (spec: SkinSpec, weight: number) => {
    const widthM = spec.width / 1000;
    const thicknessM = spec.thickness / 1000;
    const density = MATERIAL_DENSITIES[spec.material];
    
    if (widthM <= 0 || thicknessM <= 0 || density <= 0) return 0;
    return weight / (widthM * thicknessM * density);
  };

  const results = useMemo(() => {
    if (mode === 'requirement') {
      const topWeight = calculateSkinWeight(topSkin, length);
      const bottomWeight = calculateSkinWeight(bottomSkin, length);
      const totalWeight = topWeight + bottomWeight;

      const topArea = (topSkin.width / 1000) * length;
      const bottomArea = (bottomSkin.width / 1000) * length;

      return {
        type: 'requirement',
        topWeight,
        bottomWeight,
        totalWeight,
        topArea,
        bottomArea
      };
    } else {
      // Capacity Mode
      const topLength = topAvailableWeight > 0 ? calculateSkinLength(topSkin, topAvailableWeight) : Infinity;
      const bottomLength = bottomAvailableWeight > 0 ? calculateSkinLength(bottomSkin, bottomAvailableWeight) : Infinity;
      
      // Determine limiting factor
      // If one is 0 (Infinity), we ignore it unless both are 0
      let maxLen = 0;
      let limitingFactor: 'top' | 'bottom' | 'none' = 'none';

      if (topLength === Infinity && bottomLength === Infinity) {
        maxLen = 0;
      } else if (topLength === Infinity) {
        maxLen = bottomLength;
        limitingFactor = 'bottom';
      } else if (bottomLength === Infinity) {
        maxLen = topLength;
        limitingFactor = 'top';
      } else {
        maxLen = Math.min(topLength, bottomLength);
        limitingFactor = topLength < bottomLength ? 'top' : 'bottom';
      }

      return {
        type: 'capacity',
        maxLength: maxLen,
        limitingFactor,
        topCapacity: topLength === Infinity ? 0 : topLength,
        bottomCapacity: bottomLength === Infinity ? 0 : bottomLength
      };
    }
  }, [mode, length, topSkin, bottomSkin, topAvailableWeight, bottomAvailableWeight]);

  const handleShare = async () => {
    setIsSharing(true);
    await shareAsPicture(componentRef, `Metal-Results-${new Date().getTime()}.png`);
    setIsSharing(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
      
      {/* Inputs Column */}
      <div className="lg:col-span-5 space-y-6">
        
        {/* Mode Switcher */}
        <div className="bg-white p-1 rounded-xl shadow-sm border border-slate-200 flex flex-col sm:flex-row">
          <button
            onClick={() => setMode('requirement')}
            className={`flex-1 py-2.5 text-xs sm:text-sm font-medium rounded-lg transition-all ${
              mode === 'requirement' 
                ? 'bg-slate-800 text-white shadow-sm' 
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >{t(`Calculate Requirements / حساب الكميات`)}</button>
          <button
            onClick={() => setMode('capacity')}
            className={`flex-1 py-2.5 text-xs sm:text-sm font-medium rounded-lg transition-all ${
              mode === 'capacity' 
                ? 'bg-slate-800 text-white shadow-sm' 
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >{t(`Production Capacity / القدرة الإنتاجية`)}</button>
        </div>
        
        {/* Order Details (Requirement Mode Only) */}
        {mode === 'requirement' && (
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6 animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
              <Ruler className="w-5 h-5 text-brand-600" />
              <h2 className="font-semibold text-slate-800">{t(`Order Length / طول الطلبية`)}</h2>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{t(`Total Production Meters / إجمالي الأمتار`)}</label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  value={length || ''}
                  onChange={(e) => setLength(parseFloat(e.target.value) || 0)}
                  onWheel={(e) => e.currentTarget.blur()}
                  className="block w-full pl-4 pr-12 py-3 text-lg border rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-brand-500 border-slate-300 font-mono font-bold"
                  placeholder="e.g., 1000"
                />
                <span className="absolute right-4 top-4 text-xs font-bold text-slate-400">m</span>
              </div>
            </div>
          </div>
        )}

        {/* Top Skin Input */}
        <MetalSkinInput 
          title={t(`Upper Skin / الصاج العلوي`)}
          icon={<ArrowUp className="w-5 h-5" />}
          iconColorClass="text-indigo-600"
          values={topSkin}
          onChange={setTopSkin}
          extraContent={mode === 'capacity' ? (
            <div>
              <label className="block text-xs font-bold text-indigo-600 uppercase tracking-wider mb-2">{t(`Available Top Coil / وزن الصاج العلوي`)}</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                   <Scale className="h-4 w-4 text-indigo-400" />
                </div>
                <input
                  type="number"
                  min="0"
                  value={topAvailableWeight || ''}
                  onChange={(e) => setTopAvailableWeight(parseFloat(e.target.value) || 0)}
                  onWheel={(e) => e.currentTarget.blur()}
                  className="w-full p-2.5 pl-9 pr-8 border border-indigo-100 bg-indigo-50/20 rounded-lg font-mono text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all font-bold text-indigo-900"
                  placeholder="0"
                />
                <span className="absolute right-3 top-2.5 text-xs text-indigo-400 font-bold">kg</span>
              </div>
            </div>
          ) : undefined}
        />

        {/* Bottom Skin Input */}
        <MetalSkinInput 
          title={t(`Lower Skin / الصاج السفلي`)}
          icon={<ArrowDown className="w-5 h-5" />}
          iconColorClass="text-emerald-600"
          values={bottomSkin}
          onChange={setBottomSkin}
          extraContent={mode === 'capacity' ? (
            <div>
              <label className="block text-xs font-bold text-emerald-600 uppercase tracking-wider mb-2">{t(`Available Bottom Coil / وزن الصاج السفلي`)}</label>
               <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                   <Scale className="h-4 w-4 text-emerald-400" />
                </div>
                <input
                  type="number"
                  min="0"
                  value={bottomAvailableWeight || ''}
                  onChange={(e) => setBottomAvailableWeight(parseFloat(e.target.value) || 0)}
                  onWheel={(e) => e.currentTarget.blur()}
                  className="w-full p-2.5 pl-9 pr-8 border border-emerald-100 bg-emerald-50/20 rounded-lg font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all font-bold text-emerald-900"
                  placeholder="0"
                />
                <span className="absolute right-3 top-2.5 text-xs text-emerald-400 font-bold">kg</span>
              </div>
            </div>
          ) : undefined}
        />

        {/* Coil remaining length, next to the sheet thickness and the tolerance */}
        <CoilLength />

      </div>

      {/* Results Column */}
      <div className="lg:col-span-7 space-y-6" ref={componentRef}>
        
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

        {/* Total Result */}
        <div className={`rounded-xl shadow-xl text-white overflow-hidden p-6 sm:p-8 flex flex-col items-center justify-center min-h-[200px] relative transition-colors duration-500 ${mode === 'requirement' ? 'bg-slate-900' : 'bg-gradient-to-br from-blue-600 to-blue-800'}`}>
           <div className={`absolute top-0 left-0 p-32 rounded-full blur-[120px] opacity-20 pointer-events-none ${mode === 'requirement' ? 'bg-brand-500' : 'bg-white'}`}></div>
           
           {mode === 'requirement' ? (
             <>
               <p className="text-slate-400 font-medium uppercase tracking-widest text-sm mb-2 relative z-10">{t(`Total Metal Requirement / إجمالي وزن المعدن`)}</p>
               <h1 className="text-6xl font-bold mb-2 relative z-10">
                 {results.totalWeight?.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                 <span className="text-2xl text-slate-500 ml-2">kg</span>
               </h1>
               <p className="text-slate-500 text-sm relative z-10">Based on {length} meters production</p>
             </>
           ) : (
             <>
               <p className="text-blue-200 font-medium uppercase tracking-widest text-sm mb-2 relative z-10">{t(`Production Capacity / القدرة الإنتاجية`)}</p>
               <h1 className="text-6xl font-bold mb-2 relative z-10">
                 {results.maxLength?.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                 <span className="text-2xl text-blue-200 ml-2">m</span>
               </h1>
               <p className="text-blue-100 text-sm relative z-10 bg-white/10 px-3 py-1 rounded-full">
                 Limited by: {results.limitingFactor === 'none' ? 'Waiting for input' : (results.limitingFactor === 'top' ? 'Upper Coil / الصاج العلوي' : 'Lower Coil / الصاج السفلي')}
               </p>
             </>
           )}
        </div>

        {/* Breakdown */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Top Result */}
          <div className="bg-white rounded-xl shadow-sm border-l-4 border-indigo-500 p-4 sm:p-6">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="font-bold text-slate-800">{t(`Upper Coil / الصاج العلوي`)}</h3>
                <p className="text-xs text-slate-500">{topSkin.material} | {topSkin.width}mm x {topSkin.thickness}mm</p>
              </div>
              <div className="bg-indigo-50 p-2 rounded-lg text-indigo-600">
                <ArrowUp className="w-5 h-5" />
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between items-baseline border-b border-slate-50 pb-2">
                <span className="text-sm text-slate-500">{mode === 'requirement' ? 'Required Weight' : 'Potential Yield'}</span>
                <span className="text-xl font-bold text-slate-900">
                  {mode === 'requirement' 
                    ? results.topWeight?.toLocaleString(undefined, { maximumFractionDigits: 1 }) 
                    : results.topCapacity?.toLocaleString(undefined, { maximumFractionDigits: 1 })
                  } 
                  <span className="text-xs font-normal text-slate-400">{mode === 'requirement' ? 'kg' : 'm'}</span>
                </span>
              </div>
              {mode === 'requirement' && (
                <div className="flex justify-between items-baseline">
                  <span className="text-sm text-slate-500">Total Area</span>
                  <span className="text-sm font-medium text-slate-700">{results.topArea?.toLocaleString()} m²</span>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Result */}
          <div className="bg-white rounded-xl shadow-sm border-l-4 border-emerald-500 p-4 sm:p-6">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h3 className="font-bold text-slate-800">{t(`Lower Coil / الصاج السفلي`)}</h3>
                <p className="text-xs text-slate-500">{bottomSkin.material} | {bottomSkin.width}mm x {bottomSkin.thickness}mm</p>
              </div>
              <div className="bg-emerald-50 p-2 rounded-lg text-emerald-600">
                <ArrowDown className="w-5 h-5" />
              </div>
            </div>
            <div className="space-y-3">
              <div className="flex justify-between items-baseline border-b border-slate-50 pb-2">
                <span className="text-sm text-slate-500">{mode === 'requirement' ? 'Required Weight' : 'Potential Yield'}</span>
                <span className="text-xl font-bold text-slate-900">
                  {mode === 'requirement' 
                    ? results.bottomWeight?.toLocaleString(undefined, { maximumFractionDigits: 1 }) 
                    : results.bottomCapacity?.toLocaleString(undefined, { maximumFractionDigits: 1 })
                  } 
                  <span className="text-xs font-normal text-slate-400">{mode === 'requirement' ? 'kg' : 'm'}</span>
                </span>
              </div>
              {mode === 'requirement' && (
                <div className="flex justify-between items-baseline">
                  <span className="text-sm text-slate-500">Total Area</span>
                  <span className="text-sm font-medium text-slate-700">{results.bottomArea?.toLocaleString()} m²</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex gap-3 text-amber-800 text-sm">
            <Layers className="w-5 h-5 flex-shrink-0" />
            <p>
              <strong>Density Reference:</strong> Steel (7850 kg/m³), Aluminum (2700 kg/m³), Stainless Steel (7900 kg/m³).
              Values are theoretical and do not account for coating thickness variations or coil crown.
            </p>
        </div>

      </div>
    </div>
  );
};