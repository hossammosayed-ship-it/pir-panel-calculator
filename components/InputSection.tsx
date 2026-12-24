import { useTranslation } from '../hooks/useTranslation';

import React, { useEffect, useState } from 'react';
import { PanelDimensions } from '../types';
import { Ruler, Layers, AlignLeft, Calculator, AlertCircle } from 'lucide-react';
import { parseNumericText, sanitiseNumericText } from '../utils/numericInput';

interface InputSectionProps {
  dimensions: PanelDimensions;
  setDimensions: React.Dispatch<React.SetStateAction<PanelDimensions>>;
  density: number;
  setDensity: (d: number) => void;
  totalMeters: number;
  setTotalMeters: (m: number) => void;
}

/**
 * A number field that keeps its own text while it is being edited, so clearing it
 * stays empty instead of snapping back to 0. Only a usable number is committed:
 * an empty field keeps the value the app is still using, and leaving the field
 * with nothing usable puts that value back.
 */
const useNumberDraft = (
  value: number,
  commit: (next: number) => void,
  field: string,
  updateError: (field: string, value: number) => void,
  options: { allowZero?: boolean } = {}
) => {
  const [draft, setDraft] = useState<string>(() => (Number.isFinite(value) ? String(value) : ''));

  const usable = (next: number | null): next is number =>
    next !== null && Number.isFinite(next) && (options.allowZero ? next >= 0 : next > 0);

  useEffect(() => {
    const parsed = parseNumericText(draft);
    if (!Number.isFinite(value)) return;
    if (parsed === null || Math.abs(parsed - value) > 1e-9) {
      setDraft(Number.isFinite(value) ? String(value) : '');
    }
    // Only follow the value when it changes from outside this field.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const change = (raw: string) => {
    const text = sanitiseNumericText(raw, { allowNegative: false });
    setDraft(text);
    const parsed = parseNumericText(text);
    if (usable(parsed)) {
      commit(parsed);
      updateError(field, parsed);
    } else {
      updateError(field, parsed ?? 0);
    }
  };

  const blur = () => {
    const parsed = parseNumericText(draft);
    if (usable(parsed)) {
      setDraft(String(parsed));
      updateError(field, parsed);
      return;
    }
    const fallback = Number.isFinite(value) ? value : 0;
    setDraft(options.allowZero || fallback > 0 ? String(fallback) : '');
    updateError(field, fallback);
  };

  return { draft, change, blur };
};

export const InputSection: React.FC<InputSectionProps> = ({
  dimensions,
  setDimensions,
  density,
  setDensity,
  totalMeters,
  setTotalMeters
}) => {
  const { t } = useTranslation();
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = (field: string, value: number) => {
    if (field === 'totalMeters') {
      if (value < 0) return 'Non-negative / يجب أن يكون موجباً';
      return '';
    }
    if (isNaN(value) || value <= 0) return 'Required > 0 / مطلوب > 0';
    return '';
  };

  const updateError = (field: string, value: number) => {
    const errorMsg = validate(field, value);
    setErrors(prev => {
      const newErrors = { ...prev };
      if (errorMsg) newErrors[field] = errorMsg;
      else delete newErrors[field];
      return newErrors;
    });
  };

  /**
   * The thickness field keeps its own text while it is being edited. Clearing it
   * must not turn into a 0: an empty field stays empty, the calculation keeps the
   * last thickness that was actually typed, and the field says it is missing.
   */
  const [thicknessDraft, setThicknessDraft] = useState<string>(() =>
    Number.isFinite(dimensions.thickness) && dimensions.thickness > 0 ? String(dimensions.thickness) : ''
  );

  useEffect(() => {
    const parsed = parseNumericText(thicknessDraft);
    const current = dimensions.thickness;
    if (!Number.isFinite(current)) return;
    if (parsed === null || Math.abs(parsed - current) > 1e-9) {
      setThicknessDraft(current > 0 ? String(current) : '');
    }
    // Only follow the value when it changes from outside this field.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dimensions.thickness]);

  const handleThicknessChange = (raw: string) => {
    const text = sanitiseNumericText(raw, { allowNegative: false });
    setThicknessDraft(text);
    const parsed = parseNumericText(text);
    if (parsed !== null && parsed > 0) {
      setDimensions(prev => ({ ...prev, thickness: parsed }));
      updateError('thickness', parsed);
    } else {
      updateError('thickness', parsed ?? 0);
    }
  };

  const handleThicknessBlur = () => {
    const parsed = parseNumericText(thicknessDraft);
    if (parsed !== null && parsed > 0) {
      setThicknessDraft(String(parsed));
      updateError('thickness', parsed);
      return;
    }
    // Nothing usable typed: show the thickness the app is still using.
    const fallback =
      Number.isFinite(dimensions.thickness) && dimensions.thickness > 0 ? dimensions.thickness : 0;
    setThicknessDraft(fallback > 0 ? String(fallback) : '');
    updateError('thickness', fallback);
  };

  const densityDraft = useNumberDraft(density, setDensity, 'density', updateError);
  const widthDraft = useNumberDraft(
    dimensions.width,
    next => setDimensions(prev => ({ ...prev, width: next })),
    'width',
    updateError
  );
  const totalMetersDraft = useNumberDraft(totalMeters, setTotalMeters, 'totalMeters', updateError, {
    allowZero: true,
  });

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 sm:p-6 flex flex-col">
      <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
        <AlignLeft className="w-5 h-5 text-brand-600" />
        <h2 className="font-bold text-slate-800">{t(`Parameters / المدخلات`)}</h2>
      </div>

      <div className="space-y-6">
        
        <div className="space-y-5">
           {/* Density */}
           <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{t(`Target Density / الكثافة`)}</label>
                <span className="text-[10px] text-brand-600 font-bold bg-brand-50 px-1.5 rounded">KG/M³</span>
              </div>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Layers className="h-4 w-4 text-slate-400 group-focus-within:text-brand-500 transition-colors" />
                </div>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  value={densityDraft.draft}
                  onChange={(e) => densityDraft.change(e.target.value)}
                  onBlur={densityDraft.blur}
                  onWheel={(e) => e.currentTarget.blur()}
                  className="block w-full pl-10 pr-12 py-3 text-base border rounded-xl focus:ring-2 transition-all font-mono font-bold border-slate-200 focus:ring-brand-500 focus:border-transparent bg-slate-50/50 focus:bg-white text-slate-700"
                  placeholder="e.g. 40"
                />
              </div>
           </div>

           <div className="grid grid-cols-2 gap-3">
              {/* Thickness */}
               <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{t(`Thickness / السماكة`)}</label>
                    <span className="text-[9px] font-bold text-slate-400">MM</span>
                  </div>
                   <div className="relative group">
                    <input
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      autoComplete="off"
                      autoCorrect="off"
                      spellCheck={false}
                      value={thicknessDraft}
                      onChange={(e) => handleThicknessChange(e.target.value)}
                      onBlur={handleThicknessBlur}
                      onWheel={(e) => e.currentTarget.blur()}
                      className="block w-full p-3 text-sm border rounded-xl focus:ring-2 transition-all font-mono font-bold border-slate-200 focus:ring-brand-500 bg-slate-50/50 focus:bg-white text-slate-700"
                      placeholder="mm"
                    />
                   </div>
                </div>
                
                {/* Width */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{t(`Width / العرض`)}</label>
                    <span className="text-[9px] font-bold text-slate-400">M</span>
                  </div>
                   <div className="relative group">
                    <input
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      autoComplete="off"
                      autoCorrect="off"
                      spellCheck={false}
                      value={widthDraft.draft}
                      onChange={(e) => widthDraft.change(e.target.value)}
                      onBlur={widthDraft.blur}
                      onWheel={(e) => e.currentTarget.blur()}
                      className="block w-full p-3 text-sm border rounded-xl focus:ring-2 transition-all font-mono font-bold border-slate-200 focus:ring-brand-500 bg-slate-50/50 focus:bg-white text-slate-700"
                      placeholder="m"
                    />
                   </div>
                </div>
           </div>

            {/* Total Order Length */}
            <div className="pt-2">
              <div className="flex justify-between items-center mb-2">
                <label className="text-[10px] font-bold text-brand-600 uppercase tracking-widest">{t(`Order Length / طول الطلبية`)}</label>
                <span className="text-[10px] text-brand-600 font-bold bg-brand-50 px-1.5 rounded">{t(`Meters / متر`)}</span>
              </div>
               <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Calculator className={`h-5 w-5 ${errors.totalMeters ? 'text-red-400' : 'text-brand-400 group-focus-within:text-brand-600'} transition-colors`} />
                </div>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  value={totalMetersDraft.draft}
                  onChange={(e) => totalMetersDraft.change(e.target.value)}
                  onBlur={totalMetersDraft.blur}
                  onWheel={(e) => e.currentTarget.blur()}
                  className={`block w-full pl-11 pr-4 py-3.5 text-xl border-2 rounded-xl focus:ring-2 transition-all font-mono font-black ${
                    errors.totalMeters
                      ? 'border-red-100 bg-red-50 text-red-900'
                      : 'border-brand-50 focus:ring-brand-500 focus:border-brand-500 bg-brand-50/30 focus:bg-white text-brand-900'
                  }`}
                  placeholder="0"
                />
               </div>
               {errors.totalMeters ? (
                 <div className="flex items-center gap-1 mt-1 text-red-500 text-[10px] font-bold">
                   <AlertCircle className="w-3 h-3" />
                   <span>{t(errors.totalMeters)}</span>
                 </div>
               ) : (
                 <p className="text-[9px] text-slate-400 mt-2 font-medium">Calculates full project chemical requirements automatically.</p>
               )}
            </div>

        </div>
      </div>
    </div>
  );
};