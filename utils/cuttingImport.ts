/**
 * Reading the cutting report from a file instead of typing it.
 *
 * Pure mapping in `mapSheetRows` (no file, no browser, easy to test), and one
 * thin wrapper that turns a workbook into rows with `xlsx`, which the app
 * already depends on for the Excel export.
 *
 * The rule everywhere here: a row that cannot be read is reported with its row
 * number and left out. Nothing is filled in, defaulted or repaired, because a
 * silently repaired row is a wrong cutting plan that looks right.
 *
 * Columns are found by their header, not their position: the report's own
 * headers are "Coil supplier", "Protective film", "PCS", "Length" and "ML", and
 * Length and PCS are the only two that must be there.
 */

import { read, utils } from 'xlsx';
import { MIN_STOCK_LENGTH_MM } from './cutting';

export interface ImportedRow {
  /** Row number in the sheet, 1-based, for the summary. */
  row: number;
  lengthMm: number;
  pcs: number;
  label?: string;
}

export type SkipReason =
  | 'length_not_number'
  | 'length_too_short'
  | 'missing_pcs'
  | 'pcs_not_number'
  | 'pcs_not_positive';

export interface ImportSkip {
  row: number;
  reason: SkipReason;
  /** What the row held, for the summary line. */
  detail: string;
}

export interface ImportColumns {
  lengthMm: string | null;
  pcs: string | null;
  supplier: string | null;
  film: string | null;
  ml: string | null;
}

export interface ImportReport {
  /** True when at least one row was read. */
  ok: boolean;
  rows: ImportedRow[];
  skipped: ImportSkip[];
  columns: ImportColumns;
  sheetName: string | null;
  totalPcs: number;
  /** Total length in metres, the report's own ML column. */
  totalMl: number;
  /** Sum of the ML column when the sheet has one, else null. */
  mlColumnTotal: number | null;
  /** Rows where ML does not equal PCS x Length / 1000, when the sheet has ML. */
  mlMismatchRows: number[];
  /** Bilingual line for the screen: what was read and what was left out. */
  message: string;
}

const LENGTH_HEADER = /^(length|len|length\s*\(mm\)|الطول|طول)/i;
const PCS_HEADER = /^(pcs|pc|pieces|qty|quantity|count|عدد|العدد|كمية|الكمية)/i;
const SUPPLIER_HEADER = /(supplier|vendor|مورد)/i;
const FILM_HEADER = /(film|فيلم)/i;
const ML_HEADER = /^(ml|m\.l\.?|total\s*length|الأمتار|امتار)/i;

const HEADER_SCAN_ROWS = 20;

const toNumber = (value: unknown): number | null => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/\s/g, '').replace(',', '.');
  if (!/^-?\d+(?:\.\d+)?$/.test(cleaned)) return null;
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : null;
};

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value).trim());

const findHeaderRow = (matrix: unknown[][]): { rowIndex: number; columns: ImportColumns } | null => {
  const limit = Math.min(matrix.length, HEADER_SCAN_ROWS);
  for (let r = 0; r < limit; r += 1) {
    const row = matrix[r] ?? [];
    const columns: ImportColumns = { lengthMm: null, pcs: null, supplier: null, film: null, ml: null };
    row.forEach((cell, index) => {
      const header = text(cell);
      if (!header) return;
      if (!columns.lengthMm && LENGTH_HEADER.test(header)) columns.lengthMm = String(index);
      else if (!columns.pcs && PCS_HEADER.test(header)) columns.pcs = String(index);
      else if (!columns.supplier && SUPPLIER_HEADER.test(header)) columns.supplier = String(index);
      else if (!columns.film && FILM_HEADER.test(header)) columns.film = String(index);
      else if (!columns.ml && ML_HEADER.test(header)) columns.ml = String(index);
    });
    if (columns.lengthMm !== null && columns.pcs !== null) return { rowIndex: r, columns };
  }
  return null;
};

const emptyColumns: ImportColumns = { lengthMm: null, pcs: null, supplier: null, film: null, ml: null };

const messageFor = (report: Omit<ImportReport, 'message'>): string => {
  if (!report.ok && report.skipped.length === 0) {
    return 'No Length and PCS columns found in this sheet / مفيش أعمدة Length و PCS في الشيت ده';
  }
  // The two numbers that matter are stated first and always, even when the
  // second one is zero: how many rows came in, how many stayed out.
  const read = `Read ${report.rows.length} rows (${report.totalPcs} pieces, ${report.totalMl} m). Skipped ${report.skipped.length} row(s).`;
  const readAr = `اتقرأ ${report.rows.length} صف (${report.totalPcs} قطعة، ${report.totalMl} متر). واتستبعد ${report.skipped.length} صف.`;
  return `${read} / ${readAr}`;
};

/**
 * Turns the cells of one sheet into stock rows.
 *
 * The header row is found by name, so a report with a title block above the
 * table (many printed reports have one) reads the same as a bare table. Every row under the
 * header is read; a row with no length and no PCS is treated as blank and not
 * reported, because reports have blank separator rows in them.
 */
export const mapSheetRows = (matrix: unknown[][], sheetName: string | null = null): ImportReport => {
  const header = findHeaderRow(matrix);
  const rows: ImportedRow[] = [];
  const skipped: ImportSkip[] = [];
  const mlMismatchRows: number[] = [];
  let mlColumnTotal = 0;
  let hasMl = false;

  if (!header) {
    return {
      ok: false,
      rows,
      skipped,
      columns: emptyColumns,
      sheetName,
      totalPcs: 0,
      totalMl: 0,
      mlColumnTotal: null,
      mlMismatchRows,
      message: messageFor({
        ok: false,
        rows,
        skipped,
        columns: emptyColumns,
        sheetName,
        totalPcs: 0,
        totalMl: 0,
        mlColumnTotal: null,
        mlMismatchRows,
      }),
    };
  }

  const { rowIndex, columns } = header;
  const at = (row: unknown[], column: string | null): unknown => (column === null ? null : row[Number(column)]);

  for (let r = rowIndex + 1; r < matrix.length; r += 1) {
    const row = matrix[r] ?? [];
    const rowNumber = r + 1;
    const rawLength = at(row, columns.lengthMm);
    const rawPcs = at(row, columns.pcs);
    const rawMl = at(row, columns.ml);

    if (text(rawLength) === '' && text(rawPcs) === '') continue;

    const lengthMm = toNumber(rawLength);
    const pcs = toNumber(rawPcs);

    if (lengthMm === null) {
      skipped.push({ row: rowNumber, reason: 'length_not_number', detail: text(rawLength) });
      continue;
    }
    if (lengthMm < MIN_STOCK_LENGTH_MM) {
      skipped.push({ row: rowNumber, reason: 'length_too_short', detail: text(rawLength) });
      continue;
    }
    if (text(rawPcs) === '') {
      // A row with a length and no count is the report's own totals line: the
      // piece total lands in the Length column. It is named, not silently eaten.
      skipped.push({ row: rowNumber, reason: 'missing_pcs', detail: text(rawLength) });
      continue;
    }
    if (pcs === null) {
      skipped.push({ row: rowNumber, reason: 'pcs_not_number', detail: text(rawPcs) });
      continue;
    }
    if (pcs <= 0 || !Number.isInteger(pcs)) {
      skipped.push({ row: rowNumber, reason: 'pcs_not_positive', detail: text(rawPcs) });
      continue;
    }

    const supplier = text(at(row, columns.supplier));
    const film = text(at(row, columns.film));
    const label = [supplier, film].filter(Boolean).join(' · ') || undefined;

    rows.push({ row: rowNumber, lengthMm, pcs, label });

    const ml = toNumber(rawMl);
    if (ml !== null) {
      hasMl = true;
      mlColumnTotal += ml;
      if (Math.abs(ml - (pcs * lengthMm) / 1000) > 0.05) mlMismatchRows.push(rowNumber);
    }
  }

  const totalPcs = rows.reduce((sum, row) => sum + row.pcs, 0);
  const totalMl = Math.round(rows.reduce((sum, row) => sum + (row.pcs * row.lengthMm) / 1000, 0) * 100) / 100;

  const base = {
    ok: rows.length > 0,
    rows,
    skipped,
    columns,
    sheetName,
    totalPcs,
    totalMl,
    mlColumnTotal: hasMl ? Math.round(mlColumnTotal * 100) / 100 : null,
    mlMismatchRows,
  };

  return { ...base, message: messageFor(base) };
};

/**
 * Reads a workbook or CSV the user picked.
 *
 * Only the first sheet is read: a second sheet would need a sheet picker, and
 * guessing which one is the cutting report is exactly the kind of guess this
 * module refuses to make. CSV arrives as text, xlsx as bytes.
 */
export const readCuttingWorkbook = (
  data: ArrayBuffer | Uint8Array | string,
  fileName = ''
): ImportReport => {
  const isText = typeof data === 'string' || /\.csv$/i.test(fileName);
  const workbook = isText
    ? read(typeof data === 'string' ? data : new TextDecoder().decode(data), { type: 'string' })
    : read(data, { type: 'array' });

  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    return {
      ok: false,
      rows: [],
      skipped: [],
      columns: emptyColumns,
      sheetName: null,
      totalPcs: 0,
      totalMl: 0,
      mlColumnTotal: null,
      mlMismatchRows: [],
      message: 'This file has no sheet to read / الملف ده مفيهوش شيت يتقرأ',
    };
  }

  const sheet = workbook.Sheets[sheetName];
  const matrix = utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, blankrows: false });
  return mapSheetRows(matrix, sheetName);
};