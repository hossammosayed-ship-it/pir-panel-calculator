import React, { useMemo, useState } from 'react';
import { Disc3, Info } from 'lucide-react';
import { useTranslation } from '../hooks/useTranslation';
import { NumericField } from './NumericField';

/**
 * Remaining length on a coil, for the operator standing at the decoiler.
 *
 * The coil is mounted, so the outside diameter cannot be measured across it. What the
 * operator can measure is the radial build: the wound wall, from the edge of the eye out
 * to the outside edge. That is the primary input:
 *
 *   L = pi * b * (ID + b) / t
 *
 * where b is the wall, ID the inside diameter (the eye, 508 mm on the usual mill coil) and t the
 * sheet thickness. All in mm, the answer in metres.
 *
 * It is the same formula as the outside-diameter version: with OD = ID + 2b,
 *   pi * (OD^2 - ID^2) / (4t) = pi * b * (ID + b) / t
 * so the OD field stays as the alternative for when the coil is off the line.
 *
 * With the width and the steel density it also gives the remaining weight:
 *   W = L * width * t * density      (metres, metres, metres, kg/m3 -> kg)
 */
const Field: React.FC<{
  label: string;
  unit: string;
  value: number | null;
  onChange: (value: number | null) => void;
  hint?: string;
}> = ({ label, unit, value, onChange, hint }) => (
  <label className="block">
    <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
      {label}
    </span>
    <span className="flex items-center gap-2 rounded-xl border-2 border-slate-200 focus-within:border-brand-500 bg-white px-3 py-2">
      <NumericField
        value={value}
        onValueChange={onChange}
        className="flex-1 min-w-0 bg-transparent text-lg font-semibold text-slate-800 outline-none tabular-nums"
        placeholder="0"
      />
      <span className="text-xs text-slate-400 shrink-0">{unit}</span>
    </span>
    {hint && <span className="block text-[10px] text-slate-400 mt-1">{hint}</span>}
  </label>
);

export const CoilLength: React.FC = () => {
  const { t } = useTranslation();

  // 'wall' is what an operator can do with the coil on the decoiler.
  const [mode, setMode] = useState<'wall' | 'od'>('wall');
  const [wall, setWall] = useState<number | null>(100);
  const [outerDiameter, setOuterDiameter] = useState<number | null>(1500);
  const [innerDiameter, setInnerDiameter] = useState<number | null>(508);
  const [thickness, setThickness] = useState<number | null>(0.5);
  const [width, setWidth] = useState<number | null>(1000);
  const [density, setDensity] = useState<number | null>(7850);

  const result = useMemo(() => {
    const id = innerDiameter ?? 0;
    const th = thickness ?? 0;
    if (id <= 0 || th <= 0) return { error: 'empty' as const };

    let od: number;
    if (mode === 'wall') {
      const b = wall ?? 0;
      if (b <= 0) return { error: 'empty' as const };
      od = id + 2 * b;
    } else {
      od = outerDiameter ?? 0;
      if (od <= 0) return { error: 'empty' as const };
      if (od <= id) return { error: 'od' as const };
    }

    const lengthM = (Math.PI * (od * od - id * id)) / (4 * th) / 1000;
    const buildMm = (od - id) / 2;
    const wraps = buildMm / th;
    const weightKg =
      width && density && width > 0 && density > 0
        ? lengthM * (width / 1000) * (th / 1000) * density
        : null;

    return { error: null, lengthM, wraps, weightKg, od };
  }, [mode, wall, outerDiameter, innerDiameter, thickness, width, density]);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 sm:p-6">
        <div className="flex items-center gap-2 mb-1">
          <Disc3 className="w-5 h-5 text-brand-600" />
          <h2 className="font-bold text-slate-800">
            {t('Coil remaining length / فاضل كام في الكويل')}
          </h2>
        </div>
        <p className="text-xs text-slate-500 mb-4">
          {t('Measure the wound wall from the eye out to the outside edge and read the metres left. / قيس سُمك الكويل من العين للطرف الخارجي واقرا فاضل كام متر.')}
        </p>

        <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3">
          <p className="text-[11px] font-bold leading-relaxed text-amber-900">
            {t('Safety: measure only with the coil stopped and isolated under site procedure. Never reach near a coil mounted on a running line. / السلامة: قيس والكويل واقف ومعزول حسب إجراءات الموقع. متمدش إيدك جنب كويل راكب على خط شغال.')}
          </p>
        </div>

        {/* How the coil was measured */}
        <div className="inline-flex rounded-xl bg-slate-100 p-1 mb-5">
          <button
            onClick={() => setMode('wall')}
            className={`px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
              mode === 'wall' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500'
            }`}
          >
            {t('On the line: wall / على الخط: السُمك')}
          </button>
          <button
            onClick={() => setMode('od')}
            className={`px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
              mode === 'od' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500'
            }`}
          >
            {t('Off the line: OD / برة الخط: القطر')}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {mode === 'wall' ? (
            <Field
              label={t('Coil wall / سُمك الكويل')}
              unit="mm"
              value={wall}
              onChange={setWall}
              hint={t('from the eye to the outside / من العين للخارج')}
            />
          ) : (
            <Field
              label={t('Outside diameter / القطر الخارجي')}
              unit="mm"
              value={outerDiameter}
              onChange={setOuterDiameter}
              hint={t('across the coil / على الكويل')}
            />
          )}
          <Field
            label={t('Inside diameter / القطر الداخلي')}
            unit="mm"
            value={innerDiameter}
            onChange={setInnerDiameter}
            hint={t('the eye, 508-510 / العين')}
          />
          <Field
            label={t('Sheet thickness / سُمك الصاج')}
            unit="mm"
            value={thickness}
            onChange={setThickness}
            hint={t('0.5 = half a millimetre / نص مللي')}
          />
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={t('Coil width / عرض الكويل')} unit="mm" value={width} onChange={setWidth} />
          <Field
            label={t('Steel density / كثافة الصلب')}
            unit="kg/m³"
            value={density}
            onChange={setDensity}
          />
        </div>
        <p className="text-[11px] text-slate-400 mt-2">
          {t('Width and density are only used for the remaining weight. 7850 is steel. / العرض والكثافة للوزن بس، ٧٨٥٠ للصلب.')}
        </p>
      </div>

      {result.error === 'od' && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {t('The outside diameter must be bigger than the inside diameter. / القطر الخارجي لازم يكون أكبر من الداخلي.')}
        </div>
      )}
      {result.error === 'empty' && (
        <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-sm text-slate-600">
          {t('Fill in the wall, the inside diameter and the thickness. / اكتب سُمك الكويل والقطر الداخلي والتخانة.')}
        </div>
      )}

      {result.error === null && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-brand-700 text-white rounded-2xl shadow-sm p-5 sm:col-span-2">
            <div className="text-xs uppercase tracking-wider opacity-80">
              {t('Remaining length, geometric estimate / الطول الفاضل، تقدير هندسي')}
            </div>
            <div className="text-4xl sm:text-5xl font-bold mt-1 tabular-nums">
              {result.lengthM.toFixed(1)}
              <span className="text-lg font-medium ms-2 opacity-90">{t('m / متر')}</span>
            </div>
            <div className="text-xs opacity-80 mt-2 tabular-nums">
              {Math.round(result.lengthM * 1000).toLocaleString('en-US')} {t('mm / مم')}
            </div>
            <div className="mt-2 text-[11px] leading-snug opacity-80">
              {t('Assumes tightly packed wraps, so expect 1-2%. Not a measured stock balance and not a cutting commitment. / الحسبة على أساس اللف محكم، فممكن تفرق 1-2%. دي مش جرد مخزون مقاس ولا تعهد بالقص.')}
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
            <div className="text-xs uppercase tracking-wider text-slate-400">
              {t('Remaining weight / الوزن الفاضل')}
            </div>
            <div className="text-3xl font-bold mt-1 text-slate-800 tabular-nums">
              {result.weightKg === null ? '—' : Math.round(result.weightKg).toLocaleString('en-US')}
              <span className="text-base font-medium ms-1 text-slate-500">{t('kg / كجم')}</span>
            </div>
            <div className="text-xs text-slate-400 mt-2 tabular-nums">
              {t('wraps / لفة')}: {Math.floor(result.wraps).toLocaleString('en-US')}
            </div>
          </div>
        </div>
      )}

      <div className="flex items-start gap-2 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3">
        <Info className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
        <p className="text-[11px] leading-relaxed text-slate-500">
          {t('Length = pi x wall x (inside + wall) / thickness. Measure the wall at two or three places and take the smallest if the coil is not even. / الطول = باي × السُمك × (الداخلي + السُمك) ÷ التخانة. قيس السُمك في مكانين تلاتة وخد الأصغر لو الكويل مش مستوي.')}
        </p>
      </div>
    </div>
  );
};

export default CoilLength;