import { useTranslation } from '../hooks/useTranslation';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  FolderOpen,
  Layers,
  MoveHorizontal,
  Ruler,
  Save,
  Thermometer,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { NumericField } from './NumericField';

/**
 * The Double Belt page.
 *
 * The operator picks the panel first - Roof, Wall or Wall Hidden Fix, then the
 * thickness that type comes in, then the nominal panel width - and the numbers
 * saved against that exact combination come back: the right and left widths
 * first, and the rest of the sheet with them.
 *
 * The nominal width is the panel the line is running. It is not the two measured
 * double belt widths and it never fills them in: right and left are typed by the
 * operator and saved per profile like the temperatures and the side block.
 *
 * Nothing here is calculated and nothing is sent to the machine: the app does not
 * set temperatures, widths or heights.
 */

const STORAGE_KEY = 'pir_double_belt_profiles_v2';
const OLD_STORAGE_KEY = 'pir_double_belt_profiles';

export interface PanelType {
  id: string;
  en: string;
  ar: string;
  thicknesses: number[];
  /** Nominal panel width, metres. */
  widths: number[];
}

/** The types and the thicknesses he listed. Roof runs one width only. */
export const PANEL_TYPES: PanelType[] = [
  {
    id: 'roof',
    en: 'Roof',
    ar: 'سقف',
    thicknesses: [30, 40, 50, 60, 80, 100],
    widths: [1],
  },
  {
    id: 'wall',
    en: 'Wall',
    ar: 'حائط',
    thicknesses: [30, 40, 50, 60, 80, 100, 120, 150, 200],
    widths: [1, 1.05, 1.1, 1.18],
  },
  {
    id: 'wall-hidden-fix',
    en: 'Wall Hidden Fix',
    ar: 'حائط هيدن فيكس',
    thicknesses: [30, 40, 50, 60, 80, 100],
    widths: [1, 1.05, 1.1, 1.18],
  },
];

export interface DoubleBeltProfile {
  type: string;
  thickness: number;
  nominalWidth: number;
  /** What he calls this sheet. Optional; the type/thickness/width is the identity. */
  displayName?: string;
  upperTemp: number | null;
  downTemp: number | null;
  widthRight: number | null;
  widthLeft: number | null;
  /** Side block height, right of the line, mm. */
  sideBlockRight?: number | null;
  /** Side block height, left of the line, mm. */
  sideBlockLeft?: number | null;
  /**
   * The single side block height saved before the height was split into right and
   * left. Kept exactly as it was: this screen never writes it and never copies it
   * into either side, so an older sheet keeps its record and shows both sides
   * empty until the operator types them.
   */
  sideBlock?: number | null;
  savedAt: string;
}

interface Numbers {
  upperTemp: number | null;
  downTemp: number | null;
  widthRight: number | null;
  widthLeft: number | null;
  sideBlockRight: number | null;
  sideBlockLeft: number | null;
}

const emptyNumbers = (): Numbers => ({
  upperTemp: null,
  downTemp: null,
  widthRight: null,
  widthLeft: null,
  sideBlockRight: null,
  sideBlockLeft: null,
});

const profileKey = (type: string, thickness: number | null, nominalWidth: number | null) =>
  `${type}|${thickness ?? ''}|${nominalWidth ?? ''}`;

const loadProfiles = (): DoubleBeltProfile[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DoubleBeltProfile[]) : [];
  } catch {
    return [];
  }
};

const storeProfiles = (profiles: DoubleBeltProfile[]) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
};

/** Sheets saved by the earlier version of this page, which had no type or width. */
interface OldProfile {
  name?: string;
  thickness?: number | null;
}

const loadOldProfiles = (): OldProfile[] => {
  try {
    const raw = localStorage.getItem(OLD_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OldProfile[]) : [];
  } catch {
    return [];
  }
};

const SheetRow: React.FC<{ label: string; value: number | null; unit: string; strong?: boolean }> = ({
  label,
  value,
  unit,
  strong,
}) => (
  <div className="flex items-center justify-between gap-3 py-2 border-b border-slate-100 last:border-0">
    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{label}</span>
    <span className={`font-mono ${strong ? 'text-base font-bold text-brand-700' : 'text-sm font-semibold text-slate-800'}`}>
      {value === null || !Number.isFinite(value) ? '—' : `${value}`}
      {value === null || !Number.isFinite(value) ? '' : <span className="text-[11px] text-slate-400 ml-1">{unit}</span>}
    </span>
  </div>
);

export const DoubleBelt: React.FC = () => {
  const { t } = useTranslation();
  const [profiles, setProfiles] = useState<DoubleBeltProfile[]>(() => loadProfiles());
  const [oldProfiles, setOldProfiles] = useState<OldProfile[]>(() => loadOldProfiles());
  const [typeId, setTypeId] = useState<string>('');
  const [thickness, setThickness] = useState<number | null>(null);
  const [nominalWidth, setNominalWidth] = useState<number | null>(null);
  const [displayName, setDisplayName] = useState<string>('');
  const [numbers, setNumbers] = useState<Numbers>(() => emptyNumbers());

  const type = useMemo(() => PANEL_TYPES.find((item) => item.id === typeId) ?? null, [typeId]);
  const key = profileKey(typeId, thickness, nominalWidth);
  const saved = useMemo(
    () => profiles.find((profile) => profileKey(profile.type, profile.thickness, profile.nominalWidth) === key) ?? null,
    [profiles, key]
  );

  const patch = (values: Partial<Numbers>) => setNumbers((current) => ({ ...current, ...values }));

  /** Pick a type, a thickness and a width; the sheet for that combination comes back. */
  const applySelection = (nextTypeId: string, nextThickness: number | null, nextWidth: number | null) => {
    const nextType = PANEL_TYPES.find((item) => item.id === nextTypeId) ?? null;
    const safeThickness =
      nextType && nextThickness !== null && nextType.thicknesses.includes(nextThickness) ? nextThickness : null;
    const safeWidth = nextType && nextWidth !== null && nextType.widths.includes(nextWidth) ? nextWidth : null;

    const found =
      nextType && safeThickness !== null && safeWidth !== null
        ? profiles.find(
            (profile) =>
              profileKey(profile.type, profile.thickness, profile.nominalWidth) ===
              profileKey(nextTypeId, safeThickness, safeWidth)
          )
        : undefined;
    const matchName = found?.displayName ?? '';

    setTypeId(nextTypeId);
    setThickness(safeThickness);
    setNominalWidth(safeWidth);
    setDisplayName(matchName);

    if (found) {
      setNumbers({
        upperTemp: found.upperTemp,
        downTemp: found.downTemp,
        widthRight: found.widthRight,
        widthLeft: found.widthLeft,
        sideBlockRight: found.sideBlockRight ?? null,
        sideBlockLeft: found.sideBlockLeft ?? null,
      });
    } else {
      setNumbers(emptyNumbers());
    }
  };

  const handleSave = () => {
    if (!type || thickness === null || nominalWidth === null) {
      toast.error(t('Pick the type, the thickness and the width first / اختار النوع والسُمك والعرض الأول'));
      return;
    }
    const existing = profiles.find(
      (profile) => profileKey(profile.type, profile.thickness, profile.nominalWidth) === key
    );
    const entry: DoubleBeltProfile = {
      type: typeId,
      thickness,
      nominalWidth,
      displayName: displayName.trim() || undefined,
      ...numbers,
      // The single height an older sheet was saved with stays on the record; it is
      // not copied into either side.
      ...(existing && existing.sideBlock !== undefined ? { sideBlock: existing.sideBlock } : {}),
      savedAt: new Date().toISOString(),
    };
    const next = [...profiles.filter((profile) => profileKey(profile.type, profile.thickness, profile.nominalWidth) !== key), entry];
    setProfiles(next);
    storeProfiles(next);
    toast.success(t('Profile saved / البروفايل اتحفظ'));
  };

  const handleDelete = () => {
    if (!saved) return;
    const next = profiles.filter(
      (profile) => profileKey(profile.type, profile.thickness, profile.nominalWidth) !== key
    );
    setProfiles(next);
    storeProfiles(next);
    setNumbers(emptyNumbers());
    setDisplayName('');
    toast.success(t('Profile deleted / البروفايل اتمسح'));
  };

  const handleClearNumbers = () => setNumbers(emptyNumbers());

  const typeLabel = (item: PanelType) => `${item.en} / ${item.ar}`;
  /** The single height an older sheet carries, shown as a record, never as a side. */
  const previousSideBlock = saved?.sideBlock ?? null;
  const selectedNumbers =
    thickness !== null && nominalWidth !== null ? `${thickness} mm · ${nominalWidth.toFixed(2)} m` : '';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">

      {/* Selection and inputs */}
      <div className="lg:col-span-6 space-y-6">

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6">
          <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
            <Layers className="w-5 h-5 text-brand-600" />
            <h2 className="font-semibold text-slate-800">{t('Panel / البانل')}</h2>
          </div>

          <div className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                {t('Type / النوع')}
              </label>
              <select
                value={typeId}
                onChange={(event) => applySelection(event.target.value, null, null)}
                className="block w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-500 text-sm bg-white"
              >
                <option value="">{t('Choose the type / اختار النوع')}</option>
                {PANEL_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {typeLabel(item)}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  {t('Thickness / السُمك')}
                </label>
                <select
                  value={thickness === null ? '' : String(thickness)}
                  onChange={(event) =>
                    applySelection(typeId, event.target.value === '' ? null : Number(event.target.value), nominalWidth)
                  }
                  disabled={!type}
                  className="block w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-500 text-sm bg-white disabled:bg-slate-50 disabled:text-slate-400"
                >
                  <option value="">{t('Thickness / السُمك')}</option>
                  {(type?.thicknesses ?? []).map((value) => (
                    <option key={value} value={value}>
                      {value} mm
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  {t('Panel width / عرض البانل')}
                </label>
                <select
                  value={nominalWidth === null ? '' : String(nominalWidth)}
                  onChange={(event) =>
                    applySelection(typeId, thickness, event.target.value === '' ? null : Number(event.target.value))
                  }
                  disabled={!type}
                  className="block w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-500 text-sm bg-white disabled:bg-slate-50 disabled:text-slate-400"
                >
                  <option value="">{t('Width / العرض')}</option>
                  {(type?.widths ?? []).map((value) => (
                    <option key={value} value={value}>
                      {value.toFixed(2)} m
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                {t('Sheet name (optional) / اسم الورقة (اختياري)')}
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder={t('e.g. white roof order / مثال: طلبية سقف أبيض')}
                className="block w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-500 text-sm"
              />
            </div>

            <div>
              <div className="relative">
                <FolderOpen className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <select
                  value=""
                  onChange={(event) => {
                    const chosen = profiles.find(
                      (profile) =>
                        profileKey(profile.type, profile.thickness, profile.nominalWidth) === event.target.value
                    );
                    if (chosen) applySelection(chosen.type, chosen.thickness, chosen.nominalWidth);
                  }}
                  aria-label={t('Load a saved sheet / تحميل ورقة محفوظة')}
                  className="block w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500 text-sm bg-white text-slate-700"
                >
                  <option value="">
                    {profiles.length > 0
                      ? t('Load a saved sheet / تحميل ورقة محفوظة')
                      : t('No saved sheet yet / مفيش ورقة محفوظة')}
                  </option>
                  {profiles.length > 0 && (
                    <optgroup label={t('Saved sheets / الورق المحفوظ')}>
                      {profiles.map((profile) => {
                        const profileKeyValue = profileKey(profile.type, profile.thickness, profile.nominalWidth);
                        const profileType = PANEL_TYPES.find((item) => item.id === profile.type);
                        return (
                          <option key={profileKeyValue} value={profileKeyValue}>
                            {`${profile.displayName || (profileType ? typeLabel(profileType) : profile.type)} · ${profile.thickness} mm · ${profile.nominalWidth.toFixed(2)} m`}
                          </option>
                        );
                      })}
                    </optgroup>
                  )}
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6">
          <div className="flex items-center gap-2 mb-6 pb-4 border-b border-slate-100">
            <Thermometer className="w-5 h-5 text-red-500" />
            <h2 className="font-semibold text-slate-800">{t('Double Belt / الدبل بيلت')}</h2>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                {t('Double Belt Upper / دبل بيلت علوي')}
              </label>
              <div className="relative">
                <NumericField
                  value={numbers.upperTemp}
                  onValueChange={(value) => patch({ upperTemp: value })}
                  allowNegative={false}
                  placeholder="—"
                  className="block w-full pl-3 pr-10 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-red-400 font-mono text-sm text-center"
                />
                <span className="absolute right-2 top-2.5 text-xs text-slate-400 bg-slate-50 px-1.5 rounded">°C</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                {t('Double Belt Down / دبل بيلت سفلي')}
              </label>
              <div className="relative">
                <NumericField
                  value={numbers.downTemp}
                  onValueChange={(value) => patch({ downTemp: value })}
                  allowNegative={false}
                  placeholder="—"
                  className="block w-full pl-3 pr-10 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-red-400 font-mono text-sm text-center"
                />
                <span className="absolute right-2 top-2.5 text-xs text-slate-400 bg-slate-50 px-1.5 rounded">°C</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                {t('Double Belt Width Right / عرض يمين')}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <MoveHorizontal className="h-4 w-4 text-slate-400" />
                </div>
                <NumericField
                  value={numbers.widthRight}
                  onValueChange={(value) => patch({ widthRight: value })}
                  allowNegative={false}
                  placeholder="—"
                  className="block w-full pl-10 pr-12 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-500 font-mono text-sm"
                />
                <span className="absolute right-3 top-2.5 text-xs text-slate-400 bg-slate-50 px-1.5 rounded">mm</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                {t('Double Belt Width Left / عرض شمال')}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <MoveHorizontal className="h-4 w-4 text-slate-400" />
                </div>
                <NumericField
                  value={numbers.widthLeft}
                  onValueChange={(value) => patch({ widthLeft: value })}
                  allowNegative={false}
                  placeholder="—"
                  className="block w-full pl-10 pr-12 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-500 font-mono text-sm"
                />
                <span className="absolute right-3 top-2.5 text-xs text-slate-400 bg-slate-50 px-1.5 rounded">mm</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                {t('Side Block Height Right / ارتفاع السايد بلوك يمين')}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Layers className="h-4 w-4 text-slate-400" />
                </div>
                <NumericField
                  value={numbers.sideBlockRight}
                  onValueChange={(value) => patch({ sideBlockRight: value })}
                  allowNegative={false}
                  placeholder="—"
                  className="block w-full pl-10 pr-12 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-500 font-mono text-sm"
                />
                <span className="absolute right-3 top-2.5 text-xs text-slate-400 bg-slate-50 px-1.5 rounded">mm</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                {t('Side Block Height Left / ارتفاع السايد بلوك شمال')}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Layers className="h-4 w-4 text-slate-400" />
                </div>
                <NumericField
                  value={numbers.sideBlockLeft}
                  onValueChange={(value) => patch({ sideBlockLeft: value })}
                  allowNegative={false}
                  placeholder="—"
                  className="block w-full pl-10 pr-12 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-brand-500 font-mono text-sm"
                />
                <span className="absolute right-3 top-2.5 text-xs text-slate-400 bg-slate-50 px-1.5 rounded">mm</span>
              </div>
            </div>

            {previousSideBlock !== null && (
              <div className="col-span-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wide">
                    {t('Previous single height / الارتفاع القديم')}
                  </span>
                  <span dir="ltr" className="font-mono text-sm font-semibold text-amber-900">
                    {previousSideBlock} mm
                  </span>
                </div>
                <p className="text-[11px] text-amber-800 mt-1 leading-relaxed">
                  {t(
                    'Saved before the height was split into right and left, so it is not used for either side. / محفوظ من قبل ما الارتفاع يتقسم يمين وشمال، فمش مستخدم لأي ناحية.'
                  )}
                </p>
              </div>
            )}
          </div>

          {saved && (
            <div className="mt-5 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <p className="text-[11px] text-amber-900 leading-relaxed">
                {t('This combination already has a saved sheet')}
                {saved.displayName ? ` "${saved.displayName}"` : ''}
                {', '}
                {t('saved')} {new Date(saved.savedAt).toLocaleString()}.
                {' '}
                {t('Saving replaces its numbers. / الحفظ هيستبدل أرقامه.')}
              </p>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 mt-6">
            <button
              type="button"
              onClick={handleSave}
              disabled={!type || thickness === null || nominalWidth === null}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-brand-600 text-white text-sm font-semibold hover:bg-brand-700 disabled:opacity-40 disabled:hover:bg-brand-600 transition-colors"
            >
              <Save className="w-4 h-4" />
              {saved ? t('Update / تحديث') : t('Save / احفظ')}
            </button>
            <button
              type="button"
              onClick={handleClearNumbers}
              className="px-4 py-2.5 rounded-lg border border-slate-200 text-slate-600 text-sm font-semibold hover:bg-slate-50 transition-colors"
            >
              {t('Clear / امسح')}
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={!saved}
              className="px-4 py-2.5 rounded-lg border border-slate-200 text-slate-600 text-sm font-semibold hover:bg-red-50 hover:text-red-600 disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-slate-600 transition-colors flex items-center justify-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              {t('Delete / امسح')}
            </button>
          </div>
        </div>
      </div>

      {/* Sheet and saved profiles */}
      <div className="lg:col-span-6 space-y-6">

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4 pb-4 border-b border-slate-100">
            <h2 className="font-semibold text-slate-800">{t('The sheet / الورقة')}</h2>
            {type ? (
              <span className="flex items-center gap-2">
                {displayName.trim() && (
                  <span className="text-[11px] font-semibold text-slate-700 bg-slate-100 px-2 py-1 rounded max-w-[160px] truncate">
                    {displayName.trim()}
                  </span>
                )}
                <span className="text-[11px] font-semibold text-brand-600 bg-brand-50 px-2 py-1 rounded">
                  {typeLabel(type)}
                </span>
                {selectedNumbers && (
                  <span dir="ltr" className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-1 rounded">
                    {selectedNumbers}
                  </span>
                )}
              </span>
            ) : (
              <span className="text-[11px] font-semibold text-slate-400 bg-slate-100 px-2 py-1 rounded">
                {t('No panel chosen / مفيش بانل مختار')}
              </span>
            )}
          </div>

          <SheetRow label={t('Width right / عرض يمين')} value={numbers.widthRight} unit="mm" strong />
          <SheetRow label={t('Width left / عرض شمال')} value={numbers.widthLeft} unit="mm" strong />
          <SheetRow label={t('Double Belt Upper / دبل بيلت علوي')} value={numbers.upperTemp} unit="°C" />
          <SheetRow label={t('Double Belt Down / دبل بيلت سفلي')} value={numbers.downTemp} unit="°C" />
          <SheetRow label={t('Side block height right / ارتفاع السايد بلوك يمين')} value={numbers.sideBlockRight} unit="mm" />
          <SheetRow label={t('Side block height left / ارتفاع السايد بلوك شمال')} value={numbers.sideBlockLeft} unit="mm" />
          {previousSideBlock !== null && (
            <SheetRow label={t('Previous single height / الارتفاع القديم')} value={previousSideBlock} unit="mm" />
          )}

          <p className="text-[11px] text-slate-400 mt-4 leading-relaxed">
            {t(
              'These are the numbers you type. The app does not set or calculate anything from them. / دي الأرقام اللي بتكتبها. التطبيق مش بيحسب منها حاجة ومش بيظبط الماكينة.'
            )}
          </p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6">
          <div className="flex items-center gap-2 mb-4 pb-4 border-b border-slate-100">
            <FolderOpen className="w-5 h-5 text-slate-500" />
            <h2 className="font-semibold text-slate-800">{t('Saved profiles / البروفايلات المحفوظة')}</h2>
          </div>

          {profiles.length === 0 ? (
            <p className="text-sm text-slate-400">{t('No profile saved yet. / مفيش بروفايل محفوظ لسه.')}</p>
          ) : (
            <ul className="space-y-2">
              {profiles.map((profile) => {
                const profileType = PANEL_TYPES.find((item) => item.id === profile.type);
                const profileKeyValue = profileKey(profile.type, profile.thickness, profile.nominalWidth);
                return (
                  <li key={profileKeyValue}>
                    <button
                      type="button"
                      onClick={() => applySelection(profile.type, profile.thickness, profile.nominalWidth)}
                      className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors ${
                        key === profileKeyValue ? 'border-brand-400 bg-brand-50/60' : 'border-slate-200 hover:border-brand-300'
                      }`}
                    >
                      <span className="block text-sm font-semibold text-slate-800">
                        {profile.displayName || (profileType ? typeLabel(profileType) : profile.type)}
                      </span>
                      {profile.displayName && (
                        <span className="block text-[11px] text-slate-500">
                          {profileType ? typeLabel(profileType) : profile.type}
                        </span>
                      )}
                      <span dir="ltr" className="block text-[11px] text-slate-400 font-mono">
                        {profile.thickness} mm · {profile.nominalWidth.toFixed(2)} m · R {profile.widthRight ?? '—'} / L{' '}
                        {profile.widthLeft ?? '—'} mm · {profile.upperTemp ?? '—'}/{profile.downTemp ?? '—'} °C · block R{' '}
                        {profile.sideBlockRight ?? '—'} / L {profile.sideBlockLeft ?? '—'} mm
                        {profile.sideBlock !== undefined && profile.sideBlock !== null
                          ? ` · previous single height ${profile.sideBlock} mm`
                          : ''}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {oldProfiles.length > 0 && (
          <div className="bg-amber-50 rounded-xl border border-amber-200 p-4 sm:p-6">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <h2 className="font-semibold text-amber-900 text-sm">
                  {t('Sheets saved before the type and width existed / ورق محفوظ من قبل ما النوع والعرض يتحددوا')}
                </h2>
                <p className="text-[11px] text-amber-800 mt-1 leading-relaxed">
                  {t(
                    'These were saved by the earlier version of this page and have no Roof/Wall type or panel width, so they are not loaded here. They are kept as they are until you delete them.'
                  )}
                </p>
                <ul className="mt-2 space-y-1">
                  {oldProfiles.map((profile, index) => (
                    <li key={index} className="text-[11px] font-mono text-amber-900">
                      {profile.name ?? t('No name')}
                      {profile.thickness === null || profile.thickness === undefined ? '' : ` · ${profile.thickness} mm`}
                    </li>
                  ))}
                </ul>
                <p className="text-[11px] text-amber-800 mt-2 leading-relaxed">
                  {t(
                    'Nothing here is deleted or changed. / مفيش حاجة هنا بتتمسح ولا بتتغير.'
                  )}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};