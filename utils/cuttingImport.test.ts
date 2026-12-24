/**
 * The import has one job: read the report he already has, and say plainly what
 * it could not read. These tests use a synthetic sheet with the paper's layout -
 * title block, blank separator rows, the ML column - and then the rows that
 * should be refused. No real production sheet is committed here.
 */

import { describe, expect, it } from 'vitest';
import { mapSheetRows, readCuttingWorkbook } from './cuttingImport';

/** The sheet as cells, laid out like the paper: a title block, then the table. */
const REPORT_CELLS: unknown[][] = [
  ['Organization', 'Report No.', 1],
  ['Item2', '', ''],
  ['Sheet1 Up', '', ''],
  ['Coil supplier', 'Protective film', 'PCS', 'Length', '', '', 'NOTE', 'ML'],
  ['NORTH COIL', 'Plain', 4, 9200, '', '', '', 36.8],
  ['NORTH COIL', 'Plain', 4, 9050, '', '', '', 36.2],
  ['NORTH COIL', 'Plain', 4, 8900, '', '', '', 35.6],
  ['NORTH COIL', 'Plain', 4, 8750, '', '', '', 35.0],
  ['NORTH COIL', 'Plain', 4, 8600, '', '', '', 34.4],
  ['NORTH COIL', 'Plain', 4, 8450, '', '', '', 33.8],
  ['NORTH COIL', 'Plain', 4, 8300, '', '', '', 33.2],
  ['NORTH COIL', 'Plain', 4, 8150, '', '', '', 32.6],
  ['NORTH COIL', 'Plain', 4, 8000, '', '', '', 32.0],
  ['NORTH COIL', 'Plain', 4, 7850, '', '', '', 31.4],
  ['NORTH COIL', 'Plain', 4, 7700, '', '', '', 30.8],
  ['NORTH COIL', 'Plain', 4, 7550, '', '', '', 30.2],
  ['NORTH COIL', 'Plain', 240, 7400, '', '', '', 1776.0],
  ['NORTH COIL', 'Plain', 7, 7250, '', '', '', 50.75],
  ['NORTH COIL', 'Plain', 40, 7100, '', '', '', 284.0],
  ['NORTH COIL', 'Plain', 4, 6950, '', '', '', 27.8],
  ['NORTH COIL', 'Plain', 4, 6800, '', '', '', 27.2],
  ['NORTH COIL', 'Plain', 4, 6650, '', '', '', 26.6],
  ['NORTH COIL', 'Plain', 4, 6350, '', '', '', 25.4],
  ['NORTH COIL', 'Plain', 4, 6200, '', '', '', 24.8],
  ['NORTH COIL', 'Plain', 4, 6050, '', '', '', 24.2],
  ['NORTH COIL', 'Plain', 4, 5900, '', '', '', 23.6],
  ['NORTH COIL', 'Plain', 4, 5750, '', '', '', 23.0],
  ['NORTH COIL', 'Plain', 4, 5600, '', '', '', 22.4],
  ['NORTH COIL', 'Plain', 4, 5450, '', '', '', 21.8],
  ['NORTH COIL', 'Plain', 4, 5300, '', '', '', 21.2],
  ['NORTH COIL', 'Plain', 4, 5150, '', '', '', 20.6],
  ['NORTH COIL', 'Plain', 56, 4900, '', '', '', 274.4],
  ['', '', '', '', '', '', '', ''],
  ['ORION COIL', 'Laminated', 27, 4750, '', '', '', 128.25],
  ['ORION COIL', 'Laminated', 24, 4600, '', '', '', 110.4],
  ['ORION COIL', 'Laminated', 16, 4450, '', '', '', 71.2],
  ['ORION COIL', 'Laminated', 24, 4300, 'Grade 2', 2, '', 103.2],
  ['ORION COIL', 'Laminated', 12, 4150, 'Grade 2', 2, '', 49.8],
  ['ORION COIL', 'Laminated', 12, 3950, 'Grade 2', 2, '', 47.4],
  ['ORION COIL', 'Laminated', 6, 3850, 'Grade 2', 2, '', 23.1],
  ['ORION COIL', 'Laminated', 12, 3700, 'Grade 2', 2, '', 44.4],
  ['', '', '', '', '', '', '', ''],
  ['NORTH COIL', 'Plain', 4, 3550, '', '', '', 14.2],
  ['NORTH COIL', 'Plain', 2, 2950, '', '', '', 5.9],
  ['NORTH COIL', 'Plain', 80, 2800, '', '', '', 224.0],
  ['NORTH COIL', 'Plain', 80, 3030, '', '', '', 242.4],
  ['', '', '', 738, '', '', '', 4140],
];

describe('reading the report sheet', () => {
  const report = mapSheetRows(REPORT_CELLS, 'Report 1');

  it('finds the table under the title block and reads every row', () => {
    expect(report.ok).toBe(true);
    expect(report.rows).toHaveLength(40);
    expect(report.columns.lengthMm).toBe('3');
    expect(report.columns.pcs).toBe('2');
    expect(report.columns.supplier).toBe('0');
    expect(report.columns.film).toBe('1');
    expect(report.columns.ml).toBe('7');
  });

  it('lands on the totals printed on the sheet: 738 pieces and 4140 m', () => {
    expect(report.totalPcs).toBe(738);
    expect(report.totalMl).toBe(4140);
    expect(report.mlColumnTotal).toBe(4140);
    expect(report.mlMismatchRows).toEqual([]);
    // Only the sheet's own totals line is left out, and it is named.
    expect(report.skipped).toEqual([{ row: 47, reason: 'missing_pcs', detail: '738' }]);
  });

  it('keeps the supplier and film as a label and nothing else', () => {
    expect(report.rows[0]).toEqual({
      row: 5,
      lengthMm: 9200,
      pcs: 4,
      label: 'NORTH COIL · Plain',
    });
    const fr = report.rows.find((row) => row.lengthMm === 3850 && row.pcs === 6);
    expect(fr?.label).toBe('ORION COIL · Laminated');
  });

  it('says in one line what it read', () => {
    expect(report.message).toContain('Read 40 rows');
    expect(report.message).toContain('Skipped 1 row');
    expect(report.message).toContain('738');
    expect(report.message).toContain('4140');
  });

  it('ignores the totals row, which has no PCS', () => {
    expect(report.rows.some((row) => row.lengthMm === 738)).toBe(false);
  });
});

describe('rows it refuses, and says why', () => {
  it('leaves out a length that is not a number, a length too short to be a panel, and a bad count', () => {
    const report = mapSheetRows([
      ['Coil supplier', 'PCS', 'Length'],
      ['NORTH COIL', 4, 9200],
      ['NORTH COIL', 4, 'ten thousand'],
      ['NORTH COIL', 4, 4],
      ['NORTH COIL', 'lots', 6600],
      ['NORTH COIL', 0, 6600],
      ['NORTH COIL', 2.5, 6600],
    ]);

    expect(report.rows).toHaveLength(1);
    expect(report.rows[0].lengthMm).toBe(9200);
    expect(report.skipped.map((skip) => [skip.row, skip.reason])).toEqual([
      [3, 'length_not_number'],
      [4, 'length_too_short'],
      [5, 'pcs_not_number'],
      [6, 'pcs_not_positive'],
      [7, 'pcs_not_positive'],
    ]);
    expect(report.message).toContain('Skipped 5 row(s)');
  });

  it('refuses a sheet with no Length or PCS column instead of guessing which column is which', () => {
    const report = mapSheetRows([
      ['Supplier', 'Film', 'Qty (m)'],
      ['NORTH COIL', 'Plain', 42.2],
    ]);
    expect(report.ok).toBe(false);
    expect(report.rows).toHaveLength(0);
    expect(report.message).toContain('No Length and PCS columns');
  });

  it('does not quietly drop a length of 0 or a negative one', () => {
    const report = mapSheetRows([
      ['PCS', 'Length'],
      [4, 0],
      [4, -1000],
    ]);
    expect(report.rows).toHaveLength(0);
    expect(report.skipped.map((skip) => skip.reason)).toEqual([
      'length_too_short',
      'length_too_short',
    ]);
  });

  it('flags rows whose ML does not match PCS x Length', () => {
    const report = mapSheetRows([
      ['PCS', 'Length', 'ML'],
      [4, 9200, 36.8],
      [4, 9200, 99.9],
    ]);
    expect(report.mlMismatchRows).toEqual([3]);
    expect(report.mlColumnTotal).toBe(136.7);
  });

  it('reads a column with a comma decimal, as a sheet exported in Arabic often has', () => {
    const report = mapSheetRows([
      ['PCS', 'Length'],
      ['4', '10,55'],
    ]);
    // 10,55 is not a millimetre length: it is refused, not read as 1055 mm.
    expect(report.rows).toHaveLength(0);
    expect(report.skipped[0].reason).toBe('length_too_short');
  });
});

describe('the workbook and CSV wrapper', () => {
  it('reads a CSV file with the report columns', () => {
    const csv = [
      'Coil supplier,Protective film,PCS,Length,ML',
      'NORTH COIL,Plain,4,9200,36.8',
      'NORTH COIL,Plain,240,5900,1416',
    ].join('\n');

    const report = readCuttingWorkbook(csv, 'cutting.csv');
    expect(report.ok).toBe(true);
    expect(report.rows).toHaveLength(2);
    expect(report.totalPcs).toBe(244);
    expect(report.totalMl).toBe(1452.8);
    expect(report.mlMismatchRows).toEqual([]);
  });

  it('says so when the file has nothing it can read', () => {
    const report = readCuttingWorkbook('hello,world\n1,2', 'notes.csv');
    expect(report.ok).toBe(false);
    expect(report.message).toContain('No Length and PCS columns');
  });
});