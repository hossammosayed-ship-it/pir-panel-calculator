import { useTranslation } from '../hooks/useTranslation';

import React, { useMemo, useRef, useState } from 'react';
import { NumericField } from './NumericField';
import { sanitiseNumericText } from '../utils/numericInput';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Scissors,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  MultiCuttingResult,
  MultiPlan,
  StockRow,
  TargetRow,
  optimiseCuttingMulti,
} from '../utils/cutting';
import { ImportReport, readCuttingWorkbook } from '../utils/cuttingImport';

const STORAGE_KEY = 'pir_cutting_state';

interface StoredState {
  rows: StockRow[];
  targets: TargetRow[];
  minOffcutMm: number;
  kerfMm: number;
}

const loadStored = (): Partial<StoredState> => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<StoredState> & {
      targetMm?: number;
      requested?: string;
    };
    if (!parsed || typeof parsed !== 'object') return {};
    // The screen used to hold one target length and one piece count. A state
    // saved then becomes the first row of the table, so nothing he typed is
    // lost when the app updates.
    if (!Array.isArray(parsed.targets)) {
      const lengthMm = Number(parsed.targetMm) || 0;
      const requested = Number(parsed.requested) || 0;
      parsed.targets = lengthMm > 0 ? [{ id: 'target-1', lengthMm, requested }] : [];
    }
    return parsed;
  } catch {
    return {};
  }
};

let rowCounter = 0;
const nextRowId = (): string => {
  rowCounter += 1;
  return `row-${Date.now().toString(36)}-${rowCounter}`;
};

/**
 * The cells take digits only: the phone keypad offers nothing else, and a
 * pasted "9,200" or "9 200" still lands as 9200.
 */
const parseDigits = (value: string, maxDigits: number): number => {
  const digits = sanitiseNumericText(value, { digitsOnly: true }).slice(0, maxDigits);
  return digits === '' ? 0 : Number(digits);
};

const mm = (value: number): string =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(value);

const metres = (valueMm: number): string => (valueMm / 1000).toFixed(2);

const pct = (value: number): string => `${value.toFixed(2)}%`;

/**
 * The cutting optimiser page: the stock lengths on the left, the plan on the
 * right.
 *
 * Everything numeric comes from utils/cutting.ts; this file only holds the
 * inputs, the table he can edit and the way the answer is read out. It never
 * recomputes a piece count or a percentage on its own, so the screen cannot
 * drift from the tested maths.
 */
export const CuttingOptimizer: React.FC = () => {
  const { t } = useTranslation();
  const stored = useMemo(loadStored, []);

  const [rows, setRows] = useState<StockRow[]>(() =>
    Array.isArray(stored.rows) ? (stored.rows as StockRow[]) : []
  );
  const [targets, setTargets] = useState<TargetRow[]>(() =>
    Array.isArray(stored.targets) ? (stored.targets as TargetRow[]) : []
  );
  const [minOffcutMm, setMinOffcutMm] = useState<number>(() => Number(stored.minOffcutMm) || 0);
  const [kerfMm, setKerfMm] = useState<number>(() => Number(stored.kerfMm) || 0);

  const [importReport, setImportReport] = useState<ImportReport | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // The plan is only computed when he presses Calculate, so the screen never
  // shows a number that quietly changed under the operator.
  const [run, setRun] = useState<{
    result: MultiCuttingResult;
    signature: string;
  } | null>(null);

  const signature = useMemo(
    () =>
      JSON.stringify({
        rows: rows.map((row) => [row.id, Number(row.lengthMm) || 0, Number(row.pcs) || 0]),
        targets: targets.map((target) => [
          target.id,
          Number(target.lengthMm) || 0,
          Number(target.requested) || 0,
        ]),
        minOffcutMm,
        kerfMm,
      }),
    [rows, targets, minOffcutMm, kerfMm]
  );

  const stale = run !== null && run.signature !== signature;
  const result: MultiCuttingResult | null = run ? run.result : null;

  const readyTargets = useMemo(
    () =>
      targets.filter(
        (target) => (Number(target.lengthMm) || 0) > 0 && (Number(target.requested) || 0) > 0
      ),
    [targets]
  );
  const askedPieces = useMemo(
    () => readyTargets.reduce((sum, target) => sum + (Number(target.requested) || 0), 0),
    [readyTargets]
  );

  const blockReason: string | null =
    rows.length === 0
      ? t('Add the stock rows first / ضيف صفوف المخزون الأول')
      : targets.length === 0
        ? t('Add the target lengths and how many pieces of each / ضيف المقاسات وعدد القطع المطلوب من كل واحد')
        : readyTargets.length === 0
          ? t('Enter a length and a count for at least one target / اكتب الطول والعدد لمقاس واحد على الأقل')
          : null;

  const handleCalculate = () => {
    if (blockReason) return;
    setRun({
      result: optimiseCuttingMulti({ rows, targets, minOffcutMm, kerfMm }),
      signature,
    });
    // On a phone the answer sits under the inputs; bring it into view so
    // pressing Calculate visibly does something.
    window.setTimeout(() => {
      document.getElementById('cutting-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleReset = () => {
    setRows([]);
    setTargets([]);
    setRun(null);
    setImportReport(null);
    setImportError(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // nothing to do; the in-memory reset already happened
    }
  };

  // What the table adds up to, so he can check it against the paper at a glance.
  const totals = useMemo(() => {
    let pieces = 0;
    let mmTotal = 0;
    for (const row of rows) {
      const pcs = Number(row.pcs) || 0;
      const length = Number(row.lengthMm) || 0;
      pieces += pcs;
      mmTotal += pcs * length;
    }
    return { pieces, mm: mmTotal };
  }, [rows]);

  const persist = (next: Partial<StoredState>) => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          rows,
          targets,
          minOffcutMm,
          kerfMm,
          ...next,
        })
      );
    } catch {
      // Storage is a convenience here; a full or blocked store must not stop
      // the calculation.
    }
  };

  const updateRows = (next: StockRow[]) => {
    setRows(next);
    persist({ rows: next });
  };

  const handleAddRow = () => {
    // Start empty, not at 1: a tap on the cell and a typed number must land as
    // that number, not append to a default.
    updateRows([...rows, { id: nextRowId(), lengthMm: 0, pcs: 0 }]);
  };

  const handleChangeRow = (id: string, patch: Partial<StockRow>) => {
    updateRows(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const handleRemoveRow = (id: string) => {
    updateRows(rows.filter((row) => row.id !== id));
  };

  const updateTargets = (next: TargetRow[]) => {
    setTargets(next);
    persist({ targets: next });
  };

  const handleAddTarget = () => {
    // Empty, not 1: a tap and a typed number must land as that number.
    updateTargets([...targets, { id: nextRowId(), lengthMm: 0, requested: 0 }]);
  };

  const handleChangeTarget = (id: string, patch: Partial<TargetRow>) => {
    updateTargets(targets.map((target) => (target.id === id ? { ...target, ...patch } : target)));
  };

  const handleRemoveTarget = (id: string) => {
    updateTargets(targets.filter((target) => target.id !== id));
  };

  const handleFile = async (file: File) => {
    setImportError(null);
    setImportReport(null);
    try {
      const isCsv = /\.csv$/i.test(file.name);
      const data = isCsv ? await file.text() : await file.arrayBuffer();
      const report = readCuttingWorkbook(data, file.name);
      setImportReport(report);
      if (report.rows.length > 0) {
        updateRows(
          report.rows.map((row) => ({
            id: nextRowId(),
            lengthMm: row.lengthMm,
            pcs: row.pcs,
            label: row.label,
          }))
        );
      }
    } catch (error) {
      setImportError(error instanceof Error ? error.message : String(error));
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  };


  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
      <div className="lg:col-span-4 space-y-6">
        {/* The targets: one row per length he needs pieces of */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Scissors className="w-5 h-5 text-brand-600" />
              <h2 className="font-semibold text-slate-800">{t('Targets / المقاسات')}</h2>
            </div>
            <span className="text-xs font-semibold text-slate-400">
              {targets.length} {t('rows / صف')}
            </span>
          </div>

          <div className="grid grid-cols-[1fr_5rem_2.5rem] gap-2 pb-1.5">
            <span className="text-right text-[10px] font-bold uppercase leading-tight tracking-wider text-slate-500">
              <span className="block">Length (mm)</span>
              <span className="block">الطول</span>
            </span>
            <span className="text-right text-[10px] font-bold uppercase leading-tight tracking-wider text-slate-500">
              <span className="block">Pieces</span>
              <span className="block">العدد</span>
            </span>
            <span />
          </div>

          <div className="space-y-1.5">
            {targets.map((target) => (
              <div key={target.id} className="grid grid-cols-[1fr_5rem_2.5rem] items-start gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  value={target.lengthMm || ''}
                  onChange={(e) =>
                    handleChangeTarget(target.id, { lengthMm: parseDigits(e.target.value, 6) })
                  }
                  placeholder="3030"
                  aria-label={t('Target length (mm) / الطول المطلوب')}
                  className="h-12 w-full rounded-lg border border-slate-200 bg-slate-50/60 px-2 text-right font-mono text-lg text-slate-800 outline-none transition-colors focus:border-brand-400 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  value={target.requested || ''}
                  onChange={(e) =>
                    handleChangeTarget(target.id, { requested: parseDigits(e.target.value, 5) })
                  }
                  placeholder="0"
                  aria-label={t('Pieces needed / عدد القطع')}
                  className="h-12 w-full rounded-lg border border-slate-200 bg-slate-50/60 px-2 text-right font-mono text-lg text-slate-800 outline-none transition-colors focus:border-brand-400 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
                />
                <button
                  onClick={() => handleRemoveTarget(target.id)}
                  aria-label={t('Remove target / امسح المقاس')}
                  className="flex h-12 items-center justify-center text-slate-300 transition-colors hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {targets.length === 0 && (
            <p className="py-4 text-[11px] text-slate-400">
              {t(
                'Add the lengths you need and how many pieces of each. / ضيف المقاسات اللي محتاجها وعدد القطع من كل واحد.'
              )}
            </p>
          )}

          <div className="mt-3 flex items-center gap-2">
            <button
              onClick={handleAddTarget}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 py-2.5 text-xs font-semibold text-slate-600 transition-all hover:border-brand-400 hover:bg-brand-50/40 hover:text-brand-700"
            >
              <Plus className="w-4 h-4" />
              {t('Add target / ضيف مقاس')}
            </button>
            {targets.length > 0 && (
              <button
                onClick={() => updateTargets([])}
                className="flex items-center gap-1 rounded-lg px-3 py-2.5 text-xs font-semibold text-slate-400 transition-colors hover:text-red-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t('Clear / امسح')}
              </button>
            )}
          </div>

          {readyTargets.length > 0 && (
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
              <span>
                {t('Total pieces asked / إجمالي القطع المطلوبة')}{' '}
                <span className="font-mono font-semibold text-slate-700">{mm(askedPieces)}</span>
              </span>
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-slate-100">
            <button
              onClick={() => setShowAdvanced((open) => !open)}
              className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700 transition-colors"
            >
              {showAdvanced ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              {t('Offcut and saw blade / الواقي والمنشار')}
            </button>

            {showAdvanced && (
              <div className="grid grid-cols-2 gap-4 pt-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    {t('Keepable offcut (optional) / أقل طول يستاهل (اختياري)')}
                  </label>
                  <div className="relative">
                    <NumericField
                      digitsOnly
                      value={minOffcutMm}
                      blankValue={0}
                      onValueChange={(value) => {
                        setMinOffcutMm(value ?? 0);
                        persist({ minOffcutMm: value ?? 0 });
                      }}
                      placeholder="0"
                      className="w-full p-2 pl-2 pr-8 border border-slate-200 rounded-lg font-mono text-xs focus:ring-2 focus:ring-brand-500 outline-none"
                    />
                    <span className="absolute right-2 top-2 text-[10px] text-slate-400 pointer-events-none">
                      mm
                    </span>
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    {t('Saw kerf / عرض المنشار')}
                  </label>
                  <div className="relative">
                    <NumericField
                      digitsOnly
                      value={kerfMm}
                      blankValue={0}
                      onValueChange={(value) => {
                        setKerfMm(value ?? 0);
                        persist({ kerfMm: value ?? 0 });
                      }}
                      placeholder="0"
                      className="w-full p-2 pl-2 pr-8 border border-slate-200 rounded-lg font-mono text-xs focus:ring-2 focus:ring-brand-500 outline-none"
                    />
                    <span className="absolute right-2 top-2 text-[10px] text-slate-400 pointer-events-none">
                      mm
                    </span>
                  </div>
                </div>
                <p className="col-span-2 text-[11px] text-slate-400 leading-relaxed">
                  {t(
                    'Optional, and left at 0 every remainder counts as scrap, which is the pessimistic reading. / اختياري، ولو سبتها صفر كل باقي بيتحسب هالك، وده التقدير المتحفظ.'
                  )}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Stock list */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4 pb-4 border-b border-slate-100">
            <h2 className="font-semibold text-slate-800">
              {t('Stock lengths / أطوال المخزون')}
            </h2>
            <span className="text-xs font-semibold text-slate-400">
              {rows.length} {t('rows / صف')}
            </span>
          </div>

          <div className="space-y-3">
            <div>
              <input
                ref={fileInput}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFile(file);
                }}
              />
              <button
                onClick={() => fileInput.current?.click()}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-dashed border-slate-300 text-slate-600 text-xs font-semibold hover:border-brand-400 hover:text-brand-700 hover:bg-brand-50/40 transition-all"
              >
                <Upload className="w-3.5 h-3.5" />
                {t('Read the report from Excel or CSV / اقرأ التقرير من إكسل أو CSV')}
              </button>
              <p className="mt-1 text-[11px] text-slate-400">
                {t('Columns: supplier, film, PCS, Length (ML optional) / الأعمدة: المورد، الفيلم، العدد، الطول (والأمتار اختياري)')}
              </p>

              {importError && (
                <p className="mt-2 text-[11px] text-red-700 bg-red-50 border border-red-200 rounded p-2">
                  {importError}
                </p>
              )}

              {importReport && (
                <div className="mt-2 text-[11px] bg-slate-50 border border-slate-200 rounded p-2 space-y-1">
                  <p className="font-semibold text-slate-700 flex items-center gap-1">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
                    {importReport.sheetName ?? t('sheet / شيت')}
                  </p>
                  <p className="text-slate-600">{t(importReport.message)}</p>
                  {importReport.mlColumnTotal !== null && (
                    <p className="text-slate-500">
                      {t('ML column sums to / عمود الأمتار بيجمع')} {importReport.mlColumnTotal} m
                      {importReport.mlMismatchRows.length > 0 && (
                        <span className="text-amber-700">
                          {' · '}
                          {importReport.mlMismatchRows.length}{' '}
                          {t('row(s) where ML ≠ PCS × Length / صف الأمتار فيه مش مطابق')}
                        </span>
                      )}
                    </p>
                  )}
                  {importReport.skipped.length > 0 && (
                    <ul className="text-slate-500 space-y-0.5">
                      {importReport.skipped.slice(0, 5).map((skip) => (
                        <li key={`${skip.row}-${skip.reason}`}>
                          {t('row / صف')} {skip.row}: {t(skipReasonLabel(skip.reason))}
                          {skip.detail ? ` (${skip.detail})` : ''}
                        </li>
                      ))}
                      {importReport.skipped.length > 5 && (
                        <li>
                          +{importReport.skipped.length - 5} {t('more / كمان')}
                        </li>
                      )}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* The rows: PCS then Length, one under another, big enough to tap */}
            <div className="pt-2 border-t border-slate-100">
              <div className="grid grid-cols-[5rem_1fr_2.5rem] gap-2 pb-1.5">
                <span className="text-right text-[10px] font-bold uppercase leading-tight tracking-wider text-slate-500">
                  <span className="block">PCS</span>
                  <span className="block">العدد</span>
                </span>
                <span className="text-right text-[10px] font-bold uppercase leading-tight tracking-wider text-slate-500">
                  <span className="block">Length (mm)</span>
                  <span className="block">الطول</span>
                </span>
                <span />
              </div>

              <div className="space-y-1.5">
                {rows.map((row) => (
                  <div key={row.id} className="grid grid-cols-[5rem_1fr_2.5rem] items-start gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete="off"
                      value={row.pcs || ''}
                      onChange={(e) => handleChangeRow(row.id, { pcs: parseDigits(e.target.value, 5) })}
                      placeholder="0"
                      aria-label={t('PCS / العدد')}
                      className="h-12 w-full rounded-lg border border-slate-200 bg-slate-50/60 px-2 text-right font-mono text-lg text-slate-800 outline-none transition-colors focus:border-brand-400 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
                    />
                    <div>
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        autoComplete="off"
                        value={row.lengthMm || ''}
                        onChange={(e) => handleChangeRow(row.id, { lengthMm: parseDigits(e.target.value, 6) })}
                        placeholder="0"
                        aria-label={t('Length (mm) / الطول')}
                        className="h-12 w-full rounded-lg border border-slate-200 bg-slate-50/60 px-2 text-right font-mono text-lg text-slate-800 outline-none transition-colors focus:border-brand-400 focus:bg-white focus:ring-2 focus:ring-brand-500/20"
                      />
                      {row.label && (
                        <span className="block truncate px-1 pt-0.5 text-[10px] text-slate-400">
                          {row.label}
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => handleRemoveRow(row.id)}
                      aria-label={t('Remove row / امسح الصف')}
                      className="flex h-12 items-center justify-center text-slate-300 transition-colors hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {rows.length === 0 && (
                <p className="py-4 text-[11px] text-slate-400">
                  {t(
                    'Read the report from Excel or CSV, or add a row and type it. / اقرأ التقرير من إكسل أو CSV، أو ضيف صف واكتبه.'
                  )}
                </p>
              )}

              <div className="mt-3 flex items-center gap-2">
                <button
                  onClick={handleAddRow}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 py-2.5 text-xs font-semibold text-slate-600 transition-all hover:border-brand-400 hover:bg-brand-50/40 hover:text-brand-700"
                >
                  <Plus className="w-4 h-4" />
                  {t('Add row / ضيف صف')}
                </button>
                {rows.length > 0 && (
                  <button
                    onClick={() => {
                      updateRows([]);
                      setImportReport(null);
                    }}
                    className="flex items-center gap-1 rounded-lg px-3 py-2.5 text-xs font-semibold text-slate-400 transition-colors hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t('Clear / امسح')}
                  </button>
                )}
              </div>

              {rows.length > 0 && (
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                  <span>
                    {t('Total pieces / إجمالي العدد')}{' '}
                    <span className="font-mono font-semibold text-slate-700">{mm(totals.pieces)}</span>
                  </span>
                  <span>
                    {t('Total length / إجمالي الطول')}{' '}
                    <span className="font-mono font-semibold text-slate-700">{metres(totals.mm)}</span> m
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Calculate and reset, the same pair as the calculator tab */}
        <div className="flex flex-col gap-3">
          <button
            onClick={handleCalculate}
            disabled={blockReason !== null}
            className={`w-full py-4 rounded-xl shadow-lg flex items-center justify-center gap-3 font-bold text-lg transition-all group ${
              blockReason !== null
                ? 'bg-slate-200 text-slate-400 shadow-none cursor-not-allowed'
                : 'bg-brand-600 hover:bg-brand-700 text-white shadow-brand-200 active:scale-[0.98]'
            }`}
          >
            <Calculator className="w-6 h-6 group-hover:rotate-12 transition-transform" />
            <span>
              {result
                ? t('Calculate again / احسب تاني')
                : t('Calculate Results / احسب النتائج')}
            </span>
          </button>
          {blockReason !== null && (
            <p className="text-center text-[11px] font-medium text-slate-400">{blockReason}</p>
          )}
          {result && (
            <button
              onClick={handleReset}
              className="w-full py-3 bg-white border border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-800 rounded-xl flex items-center justify-center gap-2 font-semibold transition-all active:scale-[0.98]"
            >
              <RotateCcw className="w-4 h-4" />
              {t('Reset / حساب جديد')}
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      <div id="cutting-results" className="lg:col-span-8 space-y-6">
        {!result ? (
          <div className="flex-1 w-full min-h-[400px] flex flex-col items-center justify-center bg-white rounded-xl border-2 border-dashed border-slate-200 text-slate-400 p-8 text-center">
            <div className="bg-slate-50 p-4 rounded-full mb-4">
              <Calculator className="w-8 h-8 text-slate-300" />
            </div>
            <h3 className="text-lg font-semibold text-slate-600 mb-2">
              {t('Ready to calculate / جاهز للحساب')}
            </h3>
            <p className="max-w-xs text-sm">
              {blockReason ??
                t('Check the two tables against the paper, then press Calculate. / راجع الجدولين على الورق وبعدها اضغط احسب.')}
            </p>
          </div>
        ) : (
          <div className={stale ? 'space-y-6 opacity-40 transition-opacity' : 'space-y-6'}>
            {stale && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>
                  {t(
                    'These numbers changed after this plan was calculated. Press Calculate again. / الأرقام دي اتغيرت بعد الحساب. اضغط احسب تاني.'
                  )}
                </span>
              </div>
            )}

            {result.status === 'invalid' || result.status === 'impossible' ? (
              <div className="bg-white rounded-xl border-2 border-dashed border-slate-200 p-8 text-center">
                <div className="bg-slate-50 p-4 rounded-full inline-flex mb-4">
                  <Scissors className="w-8 h-8 text-slate-300" />
                </div>
                <h3 className="text-lg font-semibold text-slate-600 mb-2">
                  {t('Give the targets and the stock / اكتب المقاسات والمخزون')}
                </h3>
                <ul className="text-sm text-slate-500 space-y-1">
                  {result.issues.map((issue) => (
                    <li key={issue.code}>{t(issue.message)}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <>
                <ResultHeadline result={result} />

                {result.issues.length > 0 && (
                  <div className="space-y-2">
                    {result.issues.map((issue) => (
                      <div
                        key={issue.code}
                        className={`flex items-start gap-2 rounded-lg border p-3 text-xs ${
                          issue.severity === 'error'
                            ? 'bg-red-50 border-red-200 text-red-800'
                            : 'bg-amber-50 border-amber-200 text-amber-800'
                        }`}
                      >
                        <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                        <span>{t(issue.message)}</span>
                      </div>
                    ))}
                  </div>
                )}

                <DeliveryTable result={result} />
                <CutOrderCard plan={result.plan} />
                <PlanDetails result={result} />
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

/** The two numbers he reads first: how much goes in the bin, and how many pieces he gets. */
const ResultHeadline: React.FC<{ result: MultiCuttingResult }> = ({ result }) => {
  const { t } = useTranslation();
  const short = result.status === 'short';
  const plan = result.plan;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="p-4 sm:p-6 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CheckCircle2 className={`w-5 h-5 ${short ? 'text-amber-500' : 'text-emerald-500'}`} />
          <h3 className="font-semibold text-slate-800">
            {short
              ? t('The stock cannot reach the whole order / المخزون مش كافي للطلب كله')
              : t('Best plan / أفضل خطة')}
          </h3>
        </div>
        {result.exact && !short && (
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2 py-0.5">
            {t('Least scrap / أقل هالك')}
          </span>
        )}
        {!result.exact && (
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-0.5">
            {t('Best fit / أفضل حل')}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 divide-x divide-slate-100">
        <div className="p-4 sm:p-6">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
            {t('Scrap / الهالك')}
          </p>
          <p className="text-4xl font-bold text-slate-800 font-mono">{pct(result.scrapPct)}</p>
          <p className="text-[11px] text-slate-500">
            {metres(plan?.scrapMm ?? 0)} m {t('in the bin / في الزبالة')}
          </p>
        </div>
        <div className="p-4 sm:p-6">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
            {t('Pieces / القطع')}
          </p>
          <p className="text-4xl font-bold text-slate-800 font-mono">{result.deliveredTotal}</p>
          <p className="text-[11px] text-slate-500">
            {t('of / من')} {result.requestedTotal} {t('asked / مطلوبة')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 px-4 sm:px-6 py-3 bg-slate-50/60 border-t border-slate-100 text-[11px] text-slate-500">
        <span>
          {t('Panels / ألواح')}{' '}
          <span className="font-mono font-semibold text-slate-700">{plan?.panels ?? 0}</span>
        </span>
        <span>
          {t('Stock used / مخزون')}{' '}
          <span className="font-mono font-semibold text-slate-700">{metres(plan?.stockMm ?? 0)}</span> m
        </span>
        <span>
          {t('Offcut kept / واقي')}{' '}
          <span className="font-mono font-semibold text-slate-700">{metres(plan?.offcutMm ?? 0)}</span> m
        </span>
      </div>
    </div>
  );
};

/** What the plan gives each target against what he asked for. */
const DeliveryTable: React.FC<{ result: MultiCuttingResult }> = ({ result }) => {
  const { t } = useTranslation();

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6">
      <h3 className="font-semibold text-slate-800 mb-1">
        {t('What each target gets / كل مقاس هياخد كام')}
      </h3>
      <p className="text-xs text-slate-400 mb-4">
        {t(
          'Pieces the plan delivers against the pieces you asked for. / القطع اللي الخطة بتديها مقابل اللي طلبته.'
        )}
      </p>
      <div className="overflow-x-auto -mx-1 px-1">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-[10px] uppercase tracking-wider text-slate-400">
              <th className="text-left font-bold py-2">{t('Length / الطول')}</th>
              <th className="text-right font-bold py-2">{t('Asked / مطلوب')}</th>
              <th className="text-right font-bold py-2">{t('Plan gives / الخطة بتدي')}</th>
              <th className="text-right font-bold py-2">{t('Short / ناقص')}</th>
            </tr>
          </thead>
          <tbody>
            {result.deliveries.map((delivery) => (
              <tr key={delivery.targetId} className="border-t border-slate-100">
                <td className="py-2 font-mono text-slate-800">{mm(delivery.lengthMm)}</td>
                <td className="py-2 text-right font-mono text-slate-600">{delivery.requested}</td>
                <td className="py-2 text-right font-mono text-slate-800">
                  {delivery.delivered}
                  {delivery.extra > 0 && (
                    <span className="text-[10px] text-amber-700"> (+{delivery.extra})</span>
                  )}
                </td>
                <td className="py-2 text-right font-mono">
                  {delivery.shortfall > 0 ? (
                    <span className="font-semibold text-red-600">{delivery.shortfall}</span>
                  ) : (
                    <span className="text-emerald-600">0</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/** Which stock length to cut first, and the split on each panel. */
const CutOrderCard: React.FC<{ plan: MultiPlan | null }> = ({ plan }) => {
  const { t } = useTranslation();
  if (!plan || plan.lines.length === 0) return null;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 sm:p-6">
      <h3 className="font-semibold text-slate-800 mb-1">
        {t('Cut in this order / اقص بالترتيب ده')}
      </h3>
      <p className="text-xs text-slate-400 mb-4">
        {t(
          'Each stock length, how many panels of it, and the split on every panel. / كل طول، كام لوح منه، والتقسيمة على كل لوح.'
        )}
      </p>
      <ol className="space-y-2">
        {plan.lines.map((line, index) => (
          <li
            key={`${line.rowId}-${line.lengthMm}-${index}`}
            className="flex flex-wrap items-baseline gap-x-2 gap-y-1 border-b border-slate-100 pb-2 last:border-0 last:pb-0"
          >
            <span className="w-4 text-[11px] font-bold text-slate-400">{index + 1}.</span>
            <span className="font-mono font-semibold text-slate-800">{mm(line.lengthMm)}</span>
            <span className="text-slate-500">
              × {line.panels} {t('panel(s) / لوح')}
            </span>
            <span className="text-slate-400">→</span>
            <span className="font-mono text-slate-700">
              {line.cuts.map((cut) => `${cut.count} × ${mm(cut.lengthMm)}`).join(' + ')}
            </span>
            <span className="text-[11px] text-slate-400">
              {line.remainderKind === 'none'
                ? t('no waste / من غير هالك')
                : line.remainderKind === 'offcut'
                  ? `${t('offcut / واقي')} ${mm(line.remainderMm)} mm`
                  : `${t('waste / هالك')} ${mm(line.remainderMm)} mm`}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
};

/** The working behind the two numbers, folded away until he wants it. */
const PlanDetails: React.FC<{ result: MultiCuttingResult }> = ({ result }) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const plan = result.plan;
  if (!plan || plan.lines.length === 0) return null;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200">
      <button
        onClick={() => setOpen((value) => !value)}
        className="w-full flex items-center justify-between gap-2 p-4 sm:p-6 text-left"
      >
        <span className="font-semibold text-slate-800">{t('Details / التفاصيل')}</span>
        {open ? (
          <ChevronDown className="w-4 h-4 text-slate-400" />
        ) : (
          <ChevronRight className="w-4 h-4 text-slate-400" />
        )}
      </button>

      {open && (
        <div className="px-4 pb-4 sm:px-6 sm:pb-6">
          <ul className="space-y-2">
            {plan.lines.map((line, index) => (
              <li
                key={`${line.rowId}-${line.lengthMm}-${index}`}
                className="border-b border-slate-100 pb-2 last:border-0 last:pb-0"
              >
                <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
                  <span className="w-4 text-[11px] font-bold text-slate-400">{index + 1}.</span>
                  <span className="font-mono font-semibold text-slate-800">{mm(line.lengthMm)}</span>
                  <span className="text-slate-500">
                    × {line.panels} {t('panel(s) / لوح')}
                  </span>
                  <span className="text-slate-400">→</span>
                  <span className="font-mono text-slate-700">
                    {line.cuts.map((cut) => `${cut.count} × ${mm(cut.lengthMm)}`).join(' + ')}
                  </span>
                </div>
                <div className="flex flex-wrap gap-x-3 pl-6 text-[11px] text-slate-500">
                  <span>
                    {t('Pieces / قطع')}{' '}
                    <span className="font-mono text-slate-700">{line.pieces}</span>
                  </span>
                  <span>
                    {t('Scrap / هالك')}{' '}
                    <span className="font-mono text-slate-700">{metres(line.scrapMm)} m</span>
                  </span>
                  <span>
                    {t('Offcut / واقي')}{' '}
                    <span className="font-mono text-slate-700">{metres(line.offcutMm)} m</span>
                  </span>
                  <span>
                    {t('Remainder / الباقي')}{' '}
                    <span className="font-mono text-slate-700">{mm(line.remainderMm)} mm</span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
            <span>
              {t('Panels used / ألواح مستخدمة')}{' '}
              <span className="font-mono font-semibold text-slate-700">{plan.panels}</span>
            </span>
            <span>
              {t('Stock used / مخزون مستخدم')}{' '}
              <span className="font-mono font-semibold text-slate-700">{metres(plan.stockMm)}</span> m
            </span>
            <span>
              {t('Scrap total / إجمالي الهالك')}{' '}
              <span className="font-mono font-semibold text-slate-700">{metres(plan.scrapMm)}</span> m
            </span>
            <span>
              {t('Offcut total / إجمالي الواقي')}{' '}
              <span className="font-mono font-semibold text-slate-700">{metres(plan.offcutMm)}</span> m
            </span>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
            {t(
              'Scrap is the remainder too short to keep, plus any piece cut beyond what you asked for. Offcut is a remainder long enough to keep. / الهالك هو الباقي الأقصر من إنه يتحفظ، زائد أي قطعة اتقصت زيادة عن المطلوب. الواقي هو باقي طويل ينفع يتحفظ.'
            )}
          </p>
        </div>
      )}
    </div>
  );
};

const skipReasonLabel = (reason: string): string => {
  switch (reason) {
    case 'length_not_number':
      return 'Length is not a number / الطول مش رقم';
    case 'length_too_short':
      return 'Length is too short to be a panel / الطول قصير أوي';
    case 'missing_pcs':
      return 'No PCS on this row / مفيش عدد في الصف';
    case 'pcs_not_number':
      return 'PCS is not a number / العدد مش رقم';
    case 'pcs_not_positive':
      return 'PCS must be a whole number above zero / العدد لازم يكون صحيح وأكبر من صفر';
    case 'not_two_numbers':
      return 'Not a length and a count / مش طول وعدد';
    default:
      return reason;
  }
};